import { CommonModule, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, TemplateRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { StatusCheckDaily, StatusCheckDailyRun, StatusCheckRunFilter, StatusRecognitionIssues } from '../../interfaces/status-check-daily';
import { AgolCommunication, StatusCheckDailyService } from '../../services/status-check-daily.service';
import { StatusCheckRunDetailDialogComponent } from '../../dialogs/status-check-run-detail/status-check-run-detail-dialog.component';
import { RecipientService } from '../../services/recipient.service';
import { HistoricRecipientStatusDialogComponent } from '../../dialogs/historic-recipient-status/historic-recipient-status-dialog.component';
import { GetDettaglioDestinatario } from '../../interfaces/GetDettaglioDestinatario';
import { SendsService } from '../../services/sends.service';
import { SendDialogComponent } from '../../dialogs/send-dialog/send-dialog.component';
import { StaleLiveCheckDialogComponent, LiveCheckProgress, LiveCheckResult } from '../../dialogs/stale-live-check/stale-live-check-dialog.component';

interface StaleSection {
  title: string;
  description: string;
  manualOnly: boolean;
  open: boolean;
  pageIndex: number;
  loading: boolean;
  exporting: boolean;
  data?: StatusRecognitionIssues;
  request?: Subscription;
  actionMessage?: string;
  actionError?: string;
  loadError?: string;
}

@Component({
  standalone: true,
  selector: 'app-status-check-daily',
  imports: [CommonModule, FormsModule, MatCardModule, MatButtonModule, MatTableModule, MatPaginatorModule, MatDialogModule, MatTooltipModule, DatePipe, RouterLink, StaleLiveCheckDialogComponent],
  templateUrl: './status-check-daily.component.html',
  styleUrl: './status-check-daily.component.scss'
})
export class StatusCheckDailyComponent implements OnInit, OnDestroy {
  readonly productColumns = ['product', 'batches', 'requested', 'changed', 'finalStates', 'duplicates', 'noOutcomes', 'failed'];
  readonly runColumns = ['startedAt', 'product', 'userName', 'requestedCount', 'returnedCount', 'statusChangedCount', 'finalStateCount', 'outcome'];
  readonly staleColumns = ['product', 'code', 'requestId', 'recipientName', 'userName', 'message', 'lastStatusAt', 'maximumDays', 'elapsedDays', 'actions'];
  readonly communicationColumns = ['objectType', 'shipmentCode', 'trackingCode', 'recipientName', 'userName', 'latestMessage', 'shipmentDate', 'status'];
  communications: AgolCommunication[] = [];
  communicationsTotal = 0;
  communicationsPage = 0;
  communicationsPageSize = 20;
  communicationsError = '';
  communicationsLoaded = false;
  communicationsPanelOpen = true;
  deposited: AgolCommunication[] = [];
  depositedTotal = 0;
  depositedPage = 0;
  depositedPageSize = 20;
  depositedLoaded = false;
  depositedError = '';
  depositedPanelOpen = true;
  readonly depositedColumns = ['shipmentCode', 'recipientName', 'userName', 'trackingCode', 'latestOutcomeAt', 'shipmentDate', 'notification', 'actions'];
  depositedActionMessage = '';
  depositedActionError = '';
  depositedUpdatingId?: number;
  data?: StatusCheckDaily;
  loading = true;
  error = '';
  selectedDate = this.toInputDate(new Date());
  pageIndex = 0;
  pageSize = 20;
  runFilter?: StatusCheckRunFilter;
  batchPanelOpen = true;
  readonly staleSections: StaleSection[] = [
    { title: 'Spedizioni oltre soglia', description: 'Soglia di 14 giorni per ROL, MOL e AGOL, 21 giorni per LOL, TOL, COL1 e COL4.', manualOnly: false, open: true, pageIndex: 0, loading: false, exporting: false },
    { title: 'Stati non aggiornati', description: 'Spedizioni ferme da almeno 45 giorni. Aggiornamento manuale singolo o massivo.', manualOnly: true, open: true, pageIndex: 0, loading: false, exporting: false }
  ];
  readonly stalePageSize = 20;
  retryingShipmentId?: number;
  liveCheck?: LiveCheckProgress;
  liveCheckRunning = false;
  liveCheckStopRequested = false;
  liveCheckError = '';
  private destroyed = false;
  private liveCheckDialog?: MatDialogRef<unknown>;
  private refreshTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly api: StatusCheckDailyService,
    private readonly dialog: MatDialog,
    private readonly recipientService: RecipientService,
    private readonly sendsService: SendsService
  ) {}
  ngOnInit(): void {
    this.load();
    this.refreshTimer = setInterval(() => this.load(true), 60000);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.liveCheckDialog?.close();
    this.staleSections.forEach(section => section.request?.unsubscribe());
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  load(silent = false): void {
    if (!silent) {
      this.loading = true;
      this.error = '';
    }
    this.api.get(this.selectedDate, this.pageIndex, this.pageSize, this.runFilter).subscribe({
      next: value => { if (this.staleSections[0].data) value.staleShipmentsCount = this.staleSections[0].data.totalCount; this.data = value; this.loading = false; },
      error: () => {
        this.loading = false;
        if (!silent) this.error = 'Impossibile leggere il riepilogo. Verificare che lo script SQL e le automazioni aggiornate siano pubblicati.';
      }
    });
    this.loadStale();
    this.loadCommunications();
    this.loadDeposited();
  }

  onDateChange(): void {
    this.pageIndex = 0;
    this.load();
  }

  loadCommunications(): void {
    this.api.getAgolCommunications(this.communicationsPage, this.communicationsPageSize).subscribe({
      next: result => { this.communications = result.data; this.communicationsTotal = result.totalCount; this.communicationsError = ''; this.communicationsLoaded = true; },
      error: () => { this.communicationsError = 'Impossibile caricare le comunicazioni AGOL. Verificare API e script SQL.'; this.communicationsLoaded = true; }
    });
  }

  onCommunicationsPage(event: PageEvent): void { this.communicationsPage = event.pageIndex; this.communicationsPageSize = event.pageSize; this.loadCommunications(); }

  loadDeposited(): void {
    this.api.getAgolDeposited(this.depositedPage, this.depositedPageSize).subscribe({
      next: result => { this.deposited = result.data; this.depositedTotal = result.totalCount; this.depositedError = ''; this.depositedLoaded = true; },
      error: () => { this.depositedError = 'Impossibile caricare gli atti in giacenza.'; this.depositedLoaded = true; }
    });
  }
  onDepositedPage(event: PageEvent): void { this.depositedPage = event.pageIndex; this.depositedPageSize = event.pageSize; this.loadDeposited(); }
  get depositedTotalPages(): number { return Math.max(1, Math.ceil(this.depositedTotal / this.depositedPageSize)); }
  get depositedPageNumbers(): number[] {
    const first = Math.max(1, Math.min(this.depositedPage - 1, this.depositedTotalPages - 4));
    return Array.from({ length: Math.min(this.depositedTotalPages, first + 4) - first + 1 }, (_, i) => first + i);
  }
  goToDepositedPage(page: number): void {
    const target = Math.min(Math.max(1, page), this.depositedTotalPages) - 1;
    if (target === this.depositedPage) return;
    this.depositedPage = target;
    this.loadDeposited();
  }

  openDepositedDetail(row: AgolCommunication): void {
    this.depositedActionError = '';
    this.sendsService.getSend(row.recipientId).subscribe({
      next: data => this.dialog.open(SendDialogComponent, { data, width: '960px', maxWidth: '94vw', maxHeight: '92vh', panelClass: 'send-detail-dialog', autoFocus: false }),
      error: () => { this.depositedActionError = 'Impossibile aprire il dettaglio della spedizione.'; }
    });
  }

  canUpdateDeposited(row: AgolCommunication): boolean {
    const sentAt = Date.parse(row.shipmentDate);
    return Number.isFinite(sentAt) && sentAt >= Date.now() - 90 * 24 * 60 * 60 * 1000;
  }

  updateDeposited(row: AgolCommunication): void {
    if (this.depositedUpdatingId || !this.canUpdateDeposited(row)) return;
    this.depositedUpdatingId = row.recipientId;
    this.depositedActionMessage = '';
    this.depositedActionError = '';
    this.recipientService.retryStatusByProduct(row.recipientId, 'AGOL').subscribe({
      next: response => {
        this.depositedUpdatingId = undefined;
        if (response.state >= 400) {
          this.depositedActionError = typeof response.message === 'string' ? response.message : 'Poste non ha accettato il controllo.';
          return;
        }
        this.depositedActionMessage = typeof response.message === 'string' && response.message ? `Risposta Poste: ${response.message}` : 'Controllo Poste completato.';
        this.load(true);
      },
      error: error => { this.depositedUpdatingId = undefined; this.depositedActionError = error?.error?.message || 'Impossibile verificare lo stato presso Poste.'; }
    });
  }

  get communicationsTotalPages(): number { return Math.max(1, Math.ceil(this.communicationsTotal / this.communicationsPageSize)); }
  get communicationsPageNumbers(): number[] {
    const first = Math.max(1, Math.min(this.communicationsPage - 1, this.communicationsTotalPages - 4));
    const last = Math.min(this.communicationsTotalPages, first + 4);
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
  }
  goToCommunicationsPage(page: number): void {
    const target = Math.min(Math.max(1, page), this.communicationsTotalPages) - 1;
    if (target === this.communicationsPage) return;
    this.communicationsPage = target;
    this.loadCommunications();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.load(true);
  }

  get runTotalPages(): number {
    if (!this.data) return 1;
    return Math.max(1, Math.ceil(this.data.totalRuns / this.data.pageSize));
  }

  get runPageNumbers(): number[] {
    const current = (this.data?.pageIndex ?? 0) + 1;
    const first = Math.max(1, Math.min(current - 2, this.runTotalPages - 4));
    const last = Math.min(this.runTotalPages, first + 4);
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
  }

  goToRunPage(page: number): void {
    const target = Math.min(Math.max(1, page), this.runTotalPages) - 1;
    if (target === this.pageIndex || this.loading) return;
    this.pageIndex = target;
    this.load(true);
  }

  staleTotalPages(section: StaleSection): number {
    return Math.max(1, Math.ceil((section.data?.totalCount ?? 0) / this.stalePageSize));
  }

  stalePageNumbers(section: StaleSection): number[] {
    const current = section.pageIndex + 1;
    const total = this.staleTotalPages(section);
    const first = Math.max(1, Math.min(current - 2, total - 4));
    const last = Math.min(total, first + 4);
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
  }

  goToStalePage(section: StaleSection, page: number): void {
    const target = Math.min(Math.max(1, page), this.staleTotalPages(section)) - 1;
    if (target === section.pageIndex || section.loading) return;
    section.pageIndex = target;
    this.loadStale(section);
  }

  loadStale(section?: StaleSection): void {
    if (!section) {
      this.staleSections.forEach(item => this.loadStale(item));
      return;
    }
    section.request?.unsubscribe();
    section.loading = true;
    section.loadError = '';
    section.request = this.api.getStale(section.pageIndex, this.stalePageSize, section.manualOnly).subscribe({
      next: value => {
        section.loading = false;
        const lastPage = Math.max(0, Math.ceil(value.totalCount / value.pageSize) - 1);
        if (value.pageIndex > lastPage) {
          section.pageIndex = lastPage;
          this.loadStale(section);
          return;
        }
        section.data = value;
        if (this.data && !section.manualOnly) this.data.staleShipmentsCount = value.totalCount;
      },
      error: () => {
        section.loading = false;
        section.loadError = 'Impossibile caricare le spedizioni.';
      }
    });
  }

  exportStale(section: StaleSection): void {
    if (section.exporting) return;
    section.exporting = true;
    this.api.exportStale(section.manualOnly).subscribe({
      next: file => {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = section.manualOnly ? 'spedizioni-stati-non-aggiornati.csv' : 'spedizioni-da-inviare-a-poste.csv';
        anchor.click();
        URL.revokeObjectURL(url);
        section.exporting = false;
      },
      error: () => { section.exporting = false; }
    });
  }

  async checkAllStaleShipments(progressDialog: TemplateRef<unknown>, section: StaleSection): Promise<void> {
    if (this.liveCheckRunning || this.retryingShipmentId) return;

    this.liveCheckError = '';
    this.liveCheck = undefined;
    this.liveCheckRunning = true;
    this.liveCheckStopRequested = false;
    const dialogRef = this.dialog.open(progressDialog, {
      width: '670px',
      maxWidth: 'calc(100vw - 28px)',
      panelClass: 'status-run-detail-dialog',
      ariaLabel: 'Aggiornamento spedizioni oltre soglia',
      disableClose: true
    });
    this.liveCheckDialog = dialogRef;
    dialogRef.afterClosed().subscribe(() => {
      if (this.liveCheckDialog === dialogRef) this.liveCheckDialog = undefined;
      if (this.liveCheckRunning) this.liveCheckStopRequested = true;
    });
    try {
      const { targets, unsupported, outsideWindow } = await firstValueFrom(this.api.getStaleLiveCheckTargets(section.manualOnly));
      if (this.destroyed) return;

      const progress: LiveCheckProgress = {
        total: targets.length,
        unsupported,
        outsideWindow,
        failed: 0,
        results: []
      };
      this.liveCheck = progress;

      for (const target of targets) {
        if (this.destroyed || this.liveCheckStopRequested) break;
        progress.current = target;
        let result: LiveCheckResult;
        try {
          const response = await firstValueFrom(
            this.recipientService.statusRetrive({ id: target.id, type: target.product })
          );
          const failed = response.state >= 400;
          result = {
            shipment: target,
            message: response.message?.trim() || (failed ? 'Richiesta rifiutata.' : 'Nessun esito restituito da Poste.'),
            failed
          };
        } catch (error) {
          const message = error instanceof HttpErrorResponse ? error.error?.message : undefined;
          result = {
            shipment: target,
            message: typeof message === 'string' && message.trim() ? message : 'Impossibile recuperare lo stato da Poste.',
            failed: true
          };
        }
        result.checkedAt = new Date();
        progress.results.push(result);
        if (result.failed) progress.failed++;
        if (progress.results.length % 10 === 0 && !this.destroyed) this.loadStale();
      }
      progress.current = undefined;
    } catch {
      this.liveCheckError = 'Impossibile caricare le spedizioni da aggiornare.';
    } finally {
      this.liveCheckRunning = false;
      dialogRef.disableClose = false;
      if (!this.destroyed) this.loadStale();
    }
  }

  retryShipment(shipment: { id: number; product: string; canRetry: boolean }, section: StaleSection): void {
    if (!shipment.canRetry || this.retryingShipmentId || this.liveCheckRunning) return;
    this.retryingShipmentId = shipment.id;
    section.actionMessage = '';
    section.actionError = '';
    this.recipientService.statusRetrive({ id: shipment.id, type: shipment.product }).subscribe({
      next: response => {
        this.retryingShipmentId = undefined;
        if (response.state >= 400) {
          section.actionError = typeof response.message === 'string' ? response.message : 'Poste non ha accettato la richiesta di aggiornamento.';
          return;
        }
        section.actionMessage = response.message || 'Nessun esito restituito da Poste.';
        this.loadStale();
      },
      error: error => {
        this.retryingShipmentId = undefined;
        section.actionError = error?.error?.message || 'Impossibile contattare Poste per aggiornare lo stato.';
      }
    });
  }

  openShipmentDetail(shipment: { id: number }): void {
    this.recipientService.getDettaglioDestinatario(shipment.id).subscribe({
      next: (detail: GetDettaglioDestinatario) => this.dialog.open(HistoricRecipientStatusDialogComponent, {
        data: detail,
        width: '680px',
        maxWidth: '94vw',
        maxHeight: '90vh',
        panelClass: 'send-history-dialog',
        autoFocus: false
      })
    });
  }

  toggleRunFilter(filter: StatusCheckRunFilter): void {
    this.runFilter = this.runFilter === filter ? undefined : filter;
    this.pageIndex = 0;
    this.load(true);
  }

  clearRunFilter(): void {
    if (!this.runFilter) return;
    this.runFilter = undefined;
    this.pageIndex = 0;
    this.load(true);
  }

  outcomeLabel(run: StatusCheckDailyRun): string {
    return run.outcome === 'completed' ? 'Completata' : run.outcome === 'no_outcomes' ? 'Nessun esito' : run.outcome === 'retry_pending' ? 'Reinvio in attesa' : run.outcome === 'retried' ? 'Rinviata' : 'Non riuscita';
  }

  openRunDetail(run: StatusCheckDailyRun): void {
    const dialogRef = this.dialog.open(StatusCheckRunDetailDialogComponent, {
      data: run,
      width: '670px',
      maxWidth: 'calc(100vw - 28px)',
      panelClass: 'status-run-detail-dialog',
      autoFocus: false
    });
    dialogRef.afterClosed().subscribe(retried => { if (retried) this.load(true); });
  }

  private toInputDate(date: Date): string {
    const year = date.getFullYear(); const month = String(date.getMonth() + 1).padStart(2, '0'); const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
