import { Component, ViewChild } from '@angular/core';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { MatPaginator, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ConfirmDialogComponent } from '../../../confirm-dialog/confirm-dialog.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FeathericonsModule } from '../../../icons/feathericons/feathericons.module';
import { MatFormField, MatFormFieldModule, MatLabel } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Sends } from '../../../interfaces/Sends';
import { SendsService } from '../../../services/sends.service';
import { UtilsService } from '../../../services/utils.service';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { CommonModule } from '@angular/common';
import { CurrentState, MassiveActions, MassiveActionsLabel, ProductTypes } from '../../../interfaces/enum';
import { SendDialogComponent } from '../../../dialogs/send-dialog/send-dialog.component';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, MatNativeDateModule } from '@angular/material/core';
import { MAT_DATE_FORMATS } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { CompleteUser } from '../../../interfaces/CompleteUser';
import { UsersService } from '../../../services/users.service';
import { HistoricRecipientStatusDialogComponent } from '../../../dialogs/historic-recipient-status/historic-recipient-status-dialog.component';
import { RecipientService } from '../../../services/recipient.service';
import { GetDettaglioDestinatario } from '../../../interfaces/GetDettaglioDestinatario';
import { SendUpdateDialogComponent } from '../../../dialogs/send-update-dialog/send-update-dialog.component';
import { MatProgressBar } from "@angular/material/progress-bar";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";
import { SelectionModel } from '@angular/cdk/collections';
import { catchError, concatMap, firstValueFrom, forkJoin, from, Observable, of, tap } from 'rxjs';
import { StatusResponses } from '../../../interfaces/StatusResponses';
import { CsvExportService } from '../../../services/csv-export.service';
import { BulkStatusUpdateDialogData, BulkStatusUpdateResultDialogComponent } from '../../../dialogs/bulk-status-update-result/bulk-status-update-result-dialog.component';

export const IT_DATE_FORMATS = {
  parse: {
    dateInput: 'DD/MM/YYYY',
  },
  display: {
    dateInput: 'DD/MM/YYYY',
    monthYearLabel: 'MMMM YYYY',
    dateA11yLabel: 'LL',
    monthYearA11yLabel: 'MMMM YYYY',
  },
};
@Component({
  standalone: true,
  selector: 'app-sends',
  imports: [
    MatCardModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatMenuModule,
    MatPaginatorModule,
    MatTableModule,
    MatCheckboxModule,
    FeathericonsModule,
    MatFormField,
    MatLabel,
    ReactiveFormsModule,
    MatInputModule,
    MatTooltipModule,
    CommonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatNativeDateModule,
    MatSelectModule,
    MatAutocompleteModule,
    MatProgressBar,
    MatProgressSpinnerModule
],
  templateUrl: './sends.component.html',
  styleUrl: './sends.component.scss',
  providers: [
    { provide: MAT_DATE_LOCALE, useValue: 'it-IT' },
    { provide: MAT_DATE_FORMATS, useValue: IT_DATE_FORMATS }
  ]
})
export class SendsComponent {

  readonly massiveActions = MassiveActions;

  displayedColumns: string[] = ['select', 'id', 'type', 'date', 'sender', 'recipient', 'currentState', 'code', 'arScan', 'message', 'ctrl', 'edit', 'report', 'delete', 'deleteOperation'];

  sends: Sends[] = [];

  form: FormGroup;

  firstLoading: boolean = false;
  bulkActionError = '';
  bulkActionMessage = '';

  pageIndex = 0;
  pageSize = 20;
  pageSizeOptions: number[] = [20, 50, 100, 200, 500];
  totalRecords: number = 0;
  operationIdFilter: number | null = null;

  actions = Object.values(MassiveActions)
    .filter(v => typeof v === 'number')
    .map(v => ({
      id: v as MassiveActions,
      name: MassiveActionsLabel[v as MassiveActions]
    }));
  
  productTypeList = Object.entries(ProductTypes)
    .filter(([key, value]) => typeof value === 'number')
    .map(([key, value]) => ({
      id: value,
      name: key.toUpperCase()
  }));

  currentState: any = [
    {id: null, name : "Tutti gli stati"},
    {id: -1, name : "Tutti gli errori"},
    {id: 0, name : "In attesa"},
    {id: 1, name : "Presa in carico"},
    {id: 2, name : "In lavorazione"},
    {id: 9, name : "Accettato on line"},
    {id: 11, name : "Documento validato / In conversione finale"},
    {id: 5, name : "Errore submit"},
    {id: 6, name : "Errore validazione"},
    {id: 7, name : "Errore confirm"},
    {id: 100, name : "Errore generico"},
    {id: 999, name : "Errore non gestito"}
  ];

  reassignableStates = [
    { id: CurrentState.inAttesa, name: 'In attesa (cs 0)' },
    { id: CurrentState.accettatoOnline, name: 'Accettato online (cs 9)' },
    { id: CurrentState.documentoValidato, name: 'Doc validato / In conversione(MOL e COL) (cs 11)' },
    { id: CurrentState.presaInCarico, name: 'Presa in carico (cs 1)' },
    { id: CurrentState.inlavorazione, name: 'In lavorazione (cs 2)' }
  ];

  users: CompleteUser[] = [];

  dataSource = new MatTableDataSource<any>([]);

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  isFiltered: boolean = false;
  dashboardProductTypes: number[] | null = null;
  exportingCsv = false;

  waitingThresholds = [
    { id: 10, name: 'Da almeno 10 minuti' },
    { id: 20, name: 'Da almeno 20 minuti' },
    { id: 30, name: 'Da almeno 30 minuti' },
    { id: 60, name: 'Da almeno 1 ora' },
    { id: 180, name: 'Da almeno 3 ore' },
    { id: 360, name: 'Da almeno 6 ore' },
    { id: 720, name: 'Da almeno 12 ore' },
    { id: 1440, name: 'Da almeno 24 ore' }
  ];

  intervalId: any;

  date = new Date();
  daysToAdd = 1;
  newDate = new Date(this.date);

  selection = new SelectionModel<any>(true, []); // true = multiselect

  constructor(
      private dialog: MatDialog, 
      private router: Router,
      private route: ActivatedRoute,
      private fb: FormBuilder,
      private sendService: SendsService,
      public utils: UtilsService,
      private usersService: UsersService,      
      private recipientService: RecipientService,
      private csvExport: CsvExportService
  ) 
  {
    this.newDate.setDate(this.newDate.getDate() + this.daysToAdd);

    this.form = this.fb.group({
      start: [new Date()],
      end: [new Date()],
      sendType: [null],
      currentState: [null],
      recipientName: [''],
      code: [''],
      codePresence: [null],
      waitingMinutes: [null],
      userId: [null],
      userSearch: [''],
      massiveAction: [null],
      targetState: [null],
      reassignmentMessage: ['']
    });
  }
  

  ngOnInit(): void {
    const token = localStorage.getItem('authToken');
    if (!token) 
      this.router.navigate(['/']);

    const requestedStateParam = this.route.snapshot.queryParamMap.get('currentState');
    const requestedStart = this.parseQueryDate(this.route.snapshot.queryParamMap.get('startDate'));
    const requestedEnd = this.parseQueryDate(this.route.snapshot.queryParamMap.get('endDate'));
    const allDates = this.route.snapshot.queryParamMap.get('allDates') === 'true';
    const requestedProductTypes = this.route.snapshot.queryParamMap.get('productTypes');
    const legacyAcceptedByPoste = this.route.snapshot.queryParamMap.get('acceptedByPoste') === 'true';
    const operationId = Number(this.route.snapshot.queryParamMap.get('operationId'));
    this.operationIdFilter = Number.isInteger(operationId) && operationId > 0 ? operationId : null;
    this.dashboardProductTypes = legacyAcceptedByPoste
      ? [1, 4, 5, 6, 8, 9]
      : requestedProductTypes
      ? requestedProductTypes.split(',').map(value => Number(value)).filter(Number.isInteger)
      : null;
    if (allDates) {
      this.form.patchValue({ start: null, end: null });
    } else if (requestedStart && requestedEnd) {
      this.form.patchValue({ start: requestedStart, end: requestedEnd });
    }
    const requestedState = legacyAcceptedByPoste
      ? 1
      : requestedStateParam === null ? null : Number(requestedStateParam);
    if (requestedState !== null && Number.isInteger(requestedState) && this.currentState.some((state: any) => state.id === requestedState)) {
      this.form.patchValue({ currentState: requestedState });
      if (requestedState === -1) {
        if (!requestedStart || !requestedEnd) {
          this.applyDashboardErrorPeriod(this.route.snapshot.queryParamMap.get('errorPeriod'));
        }
      }
      this.isFiltered = true;
    }
    if (allDates || (requestedStart && requestedEnd) || this.dashboardProductTypes?.length) {
      this.isFiltered = true;
    }

    this.refreshSends();
    this.intervalId = setInterval(() => {
      if (!this.firstLoading && !this.selection.hasValue() && this.dialog.openDialogs.length === 0) {
        this.refreshSends();
      }
    }, 30000); 

    this.getUsers();
  }

  ngOnDestroy(): void {
    clearInterval(this.intervalId);
  }

  get filteredUsers(): CompleteUser[] {
    const search = String(this.form.get('userSearch')?.value ?? '').trim().toLocaleLowerCase('it-IT');
    if (!search) return this.users.slice(0, 50);

    return this.users
      .filter(item => item.user.businessName?.toLocaleLowerCase('it-IT').includes(search))
      .slice(0, 50);
  }

  selectUser(user: CompleteUser): void {
    this.form.patchValue({ userId: user.user.id, userSearch: user.user.businessName }, { emitEvent: false });
  }

  displayUser(user: CompleteUser | string | null): string {
    return typeof user === 'string' ? user : user?.user.businessName ?? '';
  }

  userOptionLabel(user: CompleteUser): string {
    if (user.user.parentId > 0) return `${user.user.businessName} · Sottoutenza`;
    if (user.user.accountOwnerId) return `${user.user.businessName} · Utenza collegata`;
    return user.user.businessName;
  }

  clearSelectedUser(): void {
    this.form.patchValue({ userId: null }, { emitEvent: false });
  }

  private buildCurrentFilters(includeTotalCounts = false): any {
    const currentStateValue = this.form.value.currentState;
    const currentState = currentStateValue === null || currentStateValue === ''
      ? undefined
      : Number(currentStateValue);

    return {
      pageIndex: this.pageIndex,
      pageSize: this.pageSize,
      ...(includeTotalCounts && { totalCounts: this.totalRecords }),
      userId: this.form.value.userId ?? undefined,
      operationId: this.operationIdFilter ?? undefined,
      startDate: this.form.value.start ? new Date(this.form.value.start) : undefined,
      endDate: this.form.value.end ? new Date(this.form.value.end) : undefined,
      sendType: this.form.value.sendType ?? undefined,
      currentState,
      productTypes: this.dashboardProductTypes ?? undefined,
      recipientName: this.form.value.recipientName?.trim() || undefined,
      code: this.form.value.code?.trim() || undefined,
      noCod: this.form.value.codePresence ?? undefined,
      waitingMinutes: this.form.value.waitingMinutes ?? undefined
    };
  }

  private refreshSends(includeTotalCounts = false): void {
    this.getSends(this.buildCurrentFilters(includeTotalCounts));
  }

  private applyDashboardErrorPeriod(period: string | null): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(today);
    let start: Date | null = null;

    switch (period) {
      case 'today':
        start = new Date(today);
        break;
      case 'week':
        start = new Date(today);
        start.setDate(start.getDate() - 6);
        break;
      case 'month':
        start = new Date(today.getFullYear(), today.getMonth(), 1);
        break;
      case 'previous-month':
        start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        end.setDate(0);
        break;
      default:
        this.form.patchValue({ start: null, end: null });
        return;
    }

    this.form.patchValue({ start, end });
  }

  private parseQueryDate(value: string | null): Date | null {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
  }


    getUsers() {
      this.usersService.getUsers("", undefined, true).subscribe({
        next: (data: CompleteUser[]) => {
            this.users = data;
        },
        error: (error) => {
          if (error.status === 404) {
            console.log(error);
          }
        }
      });
    }
  
  

  getRecipientHtml(element: any): string {
    const name = "<span class='primary-color-span'>" + this.utils.capitalizeFirstLetter(element.namesComplete || '') + "</span>";
    const requestId = element.requestId ? `<br><strong>IdRichiesta:</strong> ${element.requestId}` : '';
    return `${name}${requestId}`;
  }

  getTooltipContent(content: Sends): string {
    const str = content.namesComplete + " - IdRichiesta : " + content.requestId; 
    return str.replace(/<br\s*\/?>/gi, '\n');
  }

  onSubmit(){
    this.pageIndex = 0;
    if (this.paginator) {
      this.paginator.pageIndex = 0;
    }
    this.refreshSends();
    this.isFiltered = true;
  }

  filterRemove(){
    this.form.patchValue({
      start: new Date(),
      end: new Date(),
      sendType: '',
      currentState: '',
      recipientName: '',
      code: '',
      codePresence: null,
      waitingMinutes: null,
      userId:  '',
      userSearch: ''
    });
    this.dashboardProductTypes = null;
    this.pageIndex = 0;
    if (this.paginator) {
      this.paginator.pageIndex = 0;
    }
    this.refreshSends();

    this.isFiltered = false;
  }

  async exportFilteredSends(): Promise<void> {
    if (this.exportingCsv) return;

    this.exportingCsv = true;
    try {
      const filters = { ...this.buildCurrentFilters(false), pageIndex: 0, pageSize: 500 };
      const firstPage = await firstValueFrom(this.sendService.getSends(filters));
      const rows = [...firstPage.data];

      for (let pageIndex = 1; rows.length < firstPage.totalCount; pageIndex++) {
        const page = await firstValueFrom(this.sendService.getSends({ ...filters, pageIndex }));
        if (!page.data.length) break;
        rows.push(...page.data);
      }

      this.csvExport.download('invii-filtrati', rows, [
        { header: 'ID', value: row => row.id },
        { header: 'Tipo', value: row => row.type },
        { header: 'Data invio', value: row => this.utils.getDateFormatted(row.insertDate) },
        { header: 'Utente', value: row => row.userComplete },
        { header: 'Mittente', value: row => row.senderComplete || row.sender },
        { header: 'Destinatario', value: row => row.recipient || row.namesComplete },
        { header: 'Stato corrente', value: row => row.currentState },
        { header: 'Codice spedizione', value: row => row.codice },
        { header: 'Scansione AR', value: row => row.hasArScan ? 'Sì' : 'No' },
        { header: 'Messaggio', value: row => row.stato || row.state }
      ]);
    } finally {
      this.exportingCsv = false;
    }
  }

  getSends(filter: any = "") {
    this.firstLoading = true;
    this.selection.clear();
    this.sendService.getSends(filter).subscribe({
      next: (response: { data: Sends[]; totalCount: number }) => {

          this.sends = response.data.map(c => ({
            ...c, 
            action: {
                ctrl: 'ri-restart-line',
                det: 'ri-menu-search-line',
                edit: 'ri-edit-line',
                delete: 'ri-delete-bin-line',
                deleteOperation: 'ri-folder-reduce-line'
            }
          })
        )
        this.dataSource.data = this.sends;
        this.totalRecords = response.totalCount;
        //console.log(response.totalCount);
        this.firstLoading = false;
      },
      error: (error) => {
        if (error.status === 404) {
          this.sends = [];
          this.dataSource = new MatTableDataSource<Sends>(this.sends);
        }
        this.firstLoading = false;
      }
    });
  }

  downloadArScan(send: Sends): void {
    if (!send.hasArScan || send.arScanLoading) {
      return;
    }

    send.arScanLoading = true;
    this.sendService.downloadArScan(send.id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `AR-${send.codice || send.id}.pdf`;
        link.click();
        window.URL.revokeObjectURL(url);
      },
      complete: () => send.arScanLoading = false,
      error: () => send.arScanLoading = false
    });
  }

  getWaitingDuration(waitingMinutes: number | null | undefined): string {
    const elapsedMinutes = Math.max(0, waitingMinutes ?? 0);
    const days = Math.floor(elapsedMinutes / 1440);
    const hours = Math.floor((elapsedMinutes % 1440) / 60);
    const minutes = elapsedMinutes % 60;

    if (days > 0) return `Da ${days}g ${hours}h`;
    if (hours > 0) return `Da ${hours}h ${minutes}m`;
    return `Da ${minutes} min`;
  }

  unlockPendingSend(send: Sends): void {
    if (send.unblocking || !send.canUnlock || send.currentStateInt === 2) return;

    send.unblocking = true;
    this.sendService.unlockPendingSend(send.id).subscribe({
      next: () => this.refreshSends(),
      error: error => {
        console.error('Errore durante lo sblocco della spedizione:', error);
        send.unblocking = false;
      }
    });
  }

  reportSend(send: Sends): void {
    if (send.reporting || this.isBackofficeActionLocked(send)) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '470px',
      maxWidth: '92vw',
      panelClass: 'confirm-action-dialog',
      data: {
        eyebrow: 'SEGNALAZIONE SPEDIZIONE',
        title: 'Segnalare la spedizione?',
        message: 'La spedizione verrà rimossa dalle viste operative del backoffice e resa disponibile al cliente nella sezione Segnalazioni.',
        confirmLabel: 'Segnala',
        confirmIcon: 'ri-flag-2-line'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (!confirmed) return;

      send.reporting = true;
      this.sendService.reportSend(send.id).subscribe({
        next: () => this.refreshSends(),
        error: error => {
          console.error('Errore durante la segnalazione della spedizione:', error);
          send.reporting = false;
        }
      });
    });
  }


  onPaginateChange(event: PageEvent) {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;

    this.refreshSends(true);
  }
  
  UpdateItem(item:Sends){
      if (this.isEditLocked(item)) {
        return;
      }

     this.sendService.getSend(item.id).subscribe({
      next: (data: Sends) => {

        const dialogRef = this.dialog.open(SendUpdateDialogComponent, {
          data: data,
          width: '960px',
          maxWidth: '94vw',
          maxHeight: '92vh',
          panelClass: 'send-update-dialog'
        });
         // 👇 Quando il dialog viene chiuso
        dialogRef.afterClosed().subscribe(result => {
          if (result)
            this.onSubmit();
        });

      }
    });
  }


  DeleteItem(item:Sends){
    if (this.isBackofficeActionLocked(item)) {
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '470px',
      maxWidth: '92vw',
      panelClass: 'confirm-action-dialog',
      data: {
        eyebrow: 'ELIMINA SPEDIZIONE',
        title: 'Eliminare questa spedizione?',
        message: 'Saranno eliminati anche gli eventuali record PosteCallClaims. Se è l’ultimo invio dell’operazione, verrà eliminata anche l’operazione.',
        confirmLabel: 'Elimina spedizione'
      }
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (result) {
        this.sendService.deleteSend(item.id).subscribe({
          next: () => this.getSends()
        });
      } 
      else 
      {
        console.log("Close");
      }
    });
  }

  DeleteOperation(item: Sends) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '470px',
      maxWidth: '92vw',
      panelClass: 'confirm-action-dialog',
      data: {
        eyebrow: 'ELIMINA OPERAZIONE',
        title: 'Eliminare tutta l’operazione?',
        message: 'Saranno eliminati tutti gli invii dell’operazione, i mittenti e gli eventuali record PosteCallClaims. L’azione è irreversibile.',
        confirmLabel: 'Elimina operazione',
        confirmIcon: 'ri-folder-reduce-line'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result)
        this.sendService.deleteOperation(item.operationId).subscribe({
          next: () => this.getSends()
        });
    });
  }

  getRowClass(row: Sends): string {
    const blueInProgressProducts = [
      ProductTypes.Rol,
      ProductTypes.lol,
      ProductTypes.mol,
      ProductTypes.col4,
      ProductTypes.col1,
      ProductTypes.agolB,
      ProductTypes.agolM
    ];
    const isBlueInProgress =
      (row.currentStateInt === CurrentState.inlavorazione && blueInProgressProducts.includes(row.productType)) ||
      (row.currentStateInt === CurrentState.presaInCarico && [ProductTypes.tol, ProductTypes.vol].includes(row.productType));

    if (isBlueInProgress) {
      return 'row-processing';
    }

    switch (row.currentStateInt) {
      case CurrentState.inAttesa:
      case CurrentState.presaInCarico:
      case CurrentState.inlavorazione:
        return 'row-base';
      case CurrentState.accettatoOnline:
      case CurrentState.documentoValidato:
        return 'row-info';
      case CurrentState.erroreConfirm:
        return 'row-error-confirm';
      default:
        // Ogni stato non operativo viene trattato visivamente come anomalia,
        // anche se verranno aggiunti nuovi codici di errore in futuro.
        return 'row-error';
    }
  }

  
  gotoDetails(send: Sends){
    this.sendService.getSend(send.id).subscribe({
      next: (data: Sends) => {

        const dialogRef = this.dialog.open(SendDialogComponent, {
          data: data,
          width: '960px',
          maxWidth: '94vw',
          maxHeight: '92vh',
          panelClass: 'send-details-dialog'
        });
      }
    });

  }


  checkStatus(send: any){
    send.loading = true;
    var response = this.recipientService.statusRetrive(send).subscribe({
      next: (res) => {
        this.onSubmit();
      },
      error: (err) => {
        console.error("Errore durante l'aggiornamento dello stato:", err);
      },
      complete: () => {
        send.loading = false; 
      }
    });
  }


  assignCode(send: any): Observable<StatusResponses> {
    return this.recipientService.AssignCode(send).pipe(
      tap((res: StatusResponses) => {
        send.stato = res.message;
        if(res.message === "Presa in carico Poste"){
          send.currentState = "In lavorazione";
          send.codice = "in aggiornamento";
          send.currentStateInt = CurrentState.inlavorazione;
          this.getRowClass(send);
        }
      })
    );
  }  
  
  saveAndSend(params: any): Observable<StatusResponses> {
    return this.recipientService.SaveAndSend(params).pipe(
      tap({
        next: (res) => {
          this.onSubmit();
        },
        error: (err) => {
          console.error("Errore durante il salvataggio e l'invio:", err);
        },
        complete: () => {
        }
      })
    );
  }

  getStati(send: Sends){
    this.recipientService.getDettaglioDestinatario(send.id).subscribe({
      next: (data: GetDettaglioDestinatario) => {

        const dialogRef = this.dialog.open(HistoricRecipientStatusDialogComponent, {
          data: data,
          width: '680px',
          maxWidth: '94vw',
          maxHeight: '90vh',
          panelClass: 'send-history-dialog'
        });
      }
    });

  }

  openSendFromRow(event: MouseEvent, send: Sends): void {
    const target = event.target as Element | null;
    if (target?.closest('button, input, a, .mat-mdc-checkbox, .cursor-pointer')) {
      return;
    }

    this.gotoDetails(send);
  }

  isBackofficeActionLocked(send: Sends): boolean {
    return send.currentStateInt === CurrentState.inlavorazione;
  }

  isFinalConversionUnresolved(send: Sends): boolean {
    return [ProductTypes.mol, ProductTypes.col4, ProductTypes.col1, ProductTypes.agolB, ProductTypes.agolM].includes(send.productType)
      && send.currentStateInt === CurrentState.documentoValidato;
  }

  isEditLocked(send: Sends): boolean { return this.isBackofficeActionLocked(send); }

  backofficeActionTooltip(send: Sends, action: string): string {
    return this.isBackofficeActionLocked(send)
      ? 'Spedizione già presa in carico: azione non disponibile'
      : action;
  }

  isTruncated(element: HTMLElement): boolean {
    return element.offsetWidth < element.scrollWidth;
  }

  formatStatusMessage(message: string | null | undefined): string {
    let formatted = message || '';
    for (let index = 0; index < 3; index++) {
      formatted = formatted
        .replace(/&amp;/gi, '&')
        .replace(/&lt;br\s*\/?&gt;/gi, ' ')
        .replace(/&#0*60;br\s*\/?&#0*62;/gi, ' ')
        .replace(/&#x0*3c;br\s*\/?&#x0*3e;/gi, ' ')
        .replace(/<br\s*\/?>/gi, ' ');
    }
    return formatted.replace(/\s+/g, ' ').trim();
  }

  assign(){
    const action = this.form.value.massiveAction;
    const selectedRows = this.selection.selected;
    this.bulkActionError = '';
    this.bulkActionMessage = '';
    if(action === null || action === undefined)
      return;

    if (selectedRows.length === 0) {
      this.bulkActionError = 'Seleziona almeno una spedizione nella tabella.';
      return;
    }

    if (action === MassiveActions.ReassignState) {
      const targetState = this.form.value.targetState;
      if (targetState === null || targetState === undefined) {
        this.bulkActionError = 'Seleziona lo stato di destinazione.';
        return;
      }

      const stateName = this.reassignableStates.find((state: any) => state.id === Number(targetState))?.name;
      this.dialog.open(ConfirmDialogComponent, {
        width: '500px',
        maxWidth: '92vw',
        panelClass: 'confirm-action-dialog',
        data: {
          eyebrow: 'RIASSEGNAZIONE SPEDIZIONI',
          title: `Spostare ${selectedRows.length} spedizion${selectedRows.length === 1 ? 'e' : 'i'}?`,
          message: `Lo stato diventerà “${stateName}”, Valid sarà impostato a 1 e verranno annullate le code e i PosteCallClaims di questo passo e di tutti quelli successivi.`,
          confirmLabel: 'Sposta spedizioni',
          confirmIcon: 'ri-arrow-left-right-line'
        }
      }).afterClosed().subscribe(confirmed => {
        if (confirmed) this.executeStateReassignment(selectedRows, Number(targetState));
      });
      return;
    }

    if (action === MassiveActions.UpdateStatus) {
      this.executeSequentialStatusUpdate(selectedRows);
      return;
    }

    this.firstLoading = true;

    //ASSEGNA CODICE MOL/COL
    if(action === MassiveActions.AssignCodeMOLCOL)
    {
      const requests = selectedRows.map(row => this.assignCode(row));

      forkJoin(requests).subscribe({
        next: () => {
          // tutte completate
          this.onSubmit();
          console.log("Assegnazione completata per tutte le righe selezionate.");
        },
        error: (err) => {
          console.error(err);
          this.firstLoading = false;
        },
        complete: () => {
          this.firstLoading = false;
        }
      });
    }

    //SALVA E SPEDISCI
    if(action === MassiveActions.SaveAndSend){
      if (selectedRows.some(row => this.isFinalConversionUnresolved(row))) {
        this.firstLoading = false;
        this.bulkActionError = 'Una spedizione selezionata è in conversione finale: verifica la richiesta Poste prima di reinviare.';
        return;
      }
      let params = {
       ids: selectedRows.map((r: any) => r.id)
      };
      
      this.saveAndSend(params).subscribe({
        next: (success) => {
          if (success) this.onSubmit();
          else this.bulkActionError = 'Reinvio non eseguito. Verifica lo stato delle spedizioni selezionate.';
          this.firstLoading = false;
        },
        error: () => { this.bulkActionError = 'Impossibile eseguire il reinvio.'; this.firstLoading = false; },
        complete: () => {
          this.firstLoading = false;
        }
      });
    }
    
  }

  private executeSequentialStatusUpdate(selectedRows: Sends[]): void {
    this.firstLoading = true;

    const dialogData: BulkStatusUpdateDialogData = {
      processing: true,
      results: selectedRows.map(send => ({
        id: send.id,
        product: send.type,
        recipient: send.namesComplete || send.recipient || '—',
        status: 'pending',
        message: 'In attesa'
      }))
    };

    const dialogRef = this.dialog.open(BulkStatusUpdateResultDialogComponent, {
      data: dialogData,
      width: '760px',
      maxWidth: '94vw',
      maxHeight: '90vh',
      panelClass: 'bulk-status-result-dialog',
      disableClose: true
    });
    dialogRef.afterClosed().subscribe(() => this.onSubmit());

    from(selectedRows).pipe(
      concatMap((send, index) => {
        const result = dialogData.results[index];
        result.status = 'processing';
        result.message = 'Aggiornamento in corso…';

        return this.recipientService.statusRetrive(send).pipe(
          tap(response => {
            result.status = response.state === 400 ? 'error' : 'success';
            result.message = response.message || (result.status === 'success' ? 'Aggiornamento completato.' : 'Impossibile aggiornare lo stato.');
          }),
          catchError(error => {
            result.status = 'error';
            result.message = error?.error?.message || error?.message || 'Impossibile aggiornare lo stato.';
            return of(null);
          })
        );
      })
    ).subscribe({
      complete: () => {
        dialogData.processing = false;
        const successful = dialogData.results.filter(result => result.status === 'success').length;
        const failed = dialogData.results.length - successful;

        this.bulkActionMessage = successful
          ? `${successful} spedizion${successful === 1 ? 'e aggiornata' : 'i aggiornate'}.`
          : '';
        this.bulkActionError = failed
          ? `${failed} spedizion${failed === 1 ? 'e non aggiornata' : 'i non aggiornate'}. Consulta il dettaglio.`
          : '';
        this.firstLoading = false;
      },
      error: () => {
        dialogData.processing = false;
        this.firstLoading = false;
        this.bulkActionError = 'Impossibile completare l’aggiornamento degli stati.';
      }
    });
  }

  private executeStateReassignment(selectedRows: any[], targetState: number): void {
    this.firstLoading = true;
    this.sendService.reassignState(
      selectedRows.map(row => row.id),
      targetState,
      this.form.value.reassignmentMessage?.trim() || undefined
    ).subscribe({
      next: result => {
        this.bulkActionMessage = `${result.updatedCount} spedizion${result.updatedCount === 1 ? 'e riassegnata' : 'i riassegnate'} allo stato ${result.stateLabel}.`;
        this.form.patchValue({ targetState: null, reassignmentMessage: '' });
        this.onSubmit();
      },
      error: error => {
        this.bulkActionError = error?.error?.message || error?.error || 'Impossibile riassegnare le spedizioni selezionate.';
        this.firstLoading = false;
      },
      complete: () => this.firstLoading = false
    });
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.dataSource.data.length;
    return numSelected === numRows;
  }

  masterToggle() {
      this.isAllSelected()
          ? this.selection.clear()
          : this.dataSource.data.forEach(row => this.selection.select(row));
  }
}
