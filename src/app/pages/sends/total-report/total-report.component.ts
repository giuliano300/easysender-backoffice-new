import { Component } from '@angular/core';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FeathericonsModule } from '../../../icons/feathericons/feathericons.module';
import { MatFormField, MatFormFieldModule, MatLabel } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Sends } from '../../../interfaces/Sends';
import { SendsService } from '../../../services/sends.service';
import { UtilsService } from '../../../services/utils.service';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CommonModule } from '@angular/common';
import { CurrentState, ProductTypes } from '../../../interfaces/enum';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, MatNativeDateModule } from '@angular/material/core';
import { MAT_DATE_FORMATS } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { CompleteUser } from '../../../interfaces/CompleteUser';
import { UsersService } from '../../../services/users.service';
import { Reports } from '../../../interfaces/Reports';
import { TotalReport } from '../../../interfaces/TotalReport';
import { MatProgressBar } from "@angular/material/progress-bar";
import { CsvExportService } from '../../../services/csv-export.service';
import { EwtMarginRule } from '../../../interfaces/EwtMarginRule';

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
    MatTableModule,
    MatCheckboxModule,
    FeathericonsModule,
    MatFormField,
    MatLabel,
    ReactiveFormsModule,
    FormsModule,
    MatInputModule,
    MatTooltipModule,
    CommonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatNativeDateModule,
    MatSelectModule,
    MatProgressBar
],
  templateUrl: './total-report.component.html',
  styleUrl: './total-report.component.scss',
  providers: [
    { provide: MAT_DATE_LOCALE, useValue: 'it-IT' },
    { provide: MAT_DATE_FORMATS, useValue: IT_DATE_FORMATS }
  ]
})
export class TotalReportComponent {

  displayedColumns: string[] = ['userComplete', 'rol', 'rolPrice', 'lol', 'lolPrice', 'tol', 'tolPrice', 'mol', 'molPrice', 'col', 'colPrice', 
    'vol', 'volPrice', 'agol', 'agolPrice', 'sends'];

  reports: TotalReport[] = [];

  form: FormGroup;

  firstLoading: boolean = false;  

  date = new Date();
  daysToAdd = 1;
  newDate = new Date(this.date);


  productTypeList = Object.entries(ProductTypes)
    .filter(([key, value]) => typeof value === 'number')
    .map(([key, value]) => ({
      id: value,
      name: key.toUpperCase()
  }));

  currentState: any = [
    {id: 0, name : "In attesa"},
    {id: 1, name : "Presa in carico"},
    {id: 2, name : "In lavorazione"},
    {id: 9, name : "Accettato on line"},
    {id: 11, name : "Documento validato"},
    {id: 5, name : "Errore submit"},
    {id: 6, name : "Errore validazione"},
    {id: 7, name : "Errore confirm"},
    {id: 100, name : "Errore generico"},
  ];

  users: CompleteUser[] = [];
  marginRules: EwtMarginRule[] = [
    this.defaultMarginRule('ROL'),
    this.defaultMarginRule('LOL'),
    this.defaultMarginRule('TOL'),
    this.defaultMarginRule('MOL'),
    this.defaultMarginRule('COL'),
    this.defaultMarginRule('VOL'),
    this.defaultMarginRule('AGOL', 'fixed', 1)
  ];
  marginRulesLoading = false;
  marginSavingProduct = '';
  marginMessage = '';
  marginError = '';

  totaleInvii: number = 0;

  costoTotale: number = 0;
  get clientiTotali(): number { return this.reports.length; }
  get prodottiAttivi(): number {
    const products: Array<keyof TotalReport> = ['rol', 'lol', 'tol', 'mol', 'col', 'vol', 'agol'];
    return products.filter(product => this.reports.some(row => (Number(row[product]) || 0) > 0)).length;
  }
  get ewtProfitTotal(): number {
    return this.marginRules.reduce((total, rule) => total + this.profitForRule(rule), 0);
  }

  isTextTruncated(element: HTMLElement): boolean {
    return element.scrollWidth > element.clientWidth;
  }

  dataSource = new MatTableDataSource<TotalReport>(this.reports);

  isFiltered: boolean = false;


  constructor(
      private dialog: MatDialog, 
      private router: Router,
      private fb: FormBuilder,
      private sendService: SendsService,
      public utils: UtilsService,
      private usersService: UsersService,
      private csvExport: CsvExportService
  ) 
  {
    this.newDate.setDate(this.newDate.getDate() + this.daysToAdd);

    this.form = this.fb.group({
      start: [new Date()],
      end: [new Date()],
      userId: [null]
    });
  }

  ngOnInit(): void {
    const token = localStorage.getItem('authToken');
    if (!token) 
      this.router.navigate(['/']);

    const startRaw = this.form.value.start;
    const endRaw = this.newDate;

    const startDate = startRaw ? new Date(startRaw) : new Date();
    const endDate = endRaw ? new Date(endRaw) : new Date();

    let params = {
      startDate: startDate,
      endDate: endDate,
    };

    this.getTotalReports(params);

    this.getUsers();
    this.loadMarginRules();
  }

  loadMarginRules(): void {
    this.marginRulesLoading = true;
    this.marginError = '';
    this.sendService.getEwtMarginRules().subscribe({
      next: rules => {
        const byProduct = new Map(rules.map(rule => [rule.productCode.toUpperCase(), rule]));
        this.marginRules = this.marginRules.map(defaultRule => {
          const saved = byProduct.get(defaultRule.productCode);
          return saved ? { ...saved, productCode: saved.productCode.toUpperCase(), configured: true } : defaultRule;
        });
        this.marginRulesLoading = false;
      },
      error: () => {
        this.marginRulesLoading = false;
        this.marginError = 'Configurazione margini non disponibile. Esegui lo script database e pubblica il backend aggiornato.';
      }
    });
  }

  saveMarginRule(rule: EwtMarginRule): void {
    if (this.marginSavingProduct || rule.value < 0) return;
    this.marginSavingProduct = rule.productCode;
    this.marginMessage = '';
    this.marginError = '';
    this.sendService.saveEwtMarginRule(rule).subscribe({
      next: saved => {
        Object.assign(rule, saved, { configured: true });
        this.marginSavingProduct = '';
        this.marginMessage = `Regola ${rule.productCode} salvata.`;
      },
      error: error => {
        this.marginSavingProduct = '';
        this.marginError = error?.error?.message || `Impossibile salvare la regola ${rule.productCode}.`;
      }
    });
  }

  deleteMarginRule(rule: EwtMarginRule): void {
    if (!rule.configured || this.marginSavingProduct) return;
    this.marginSavingProduct = rule.productCode;
    this.marginMessage = '';
    this.marginError = '';
    this.sendService.deleteEwtMarginRule(rule.productCode).subscribe({
      next: () => {
        Object.assign(rule, this.defaultMarginRule(rule.productCode, rule.productCode === 'AGOL' ? 'fixed' : 'percentage', 0), { isActive: false });
        this.marginSavingProduct = '';
        this.marginMessage = `Regola ${rule.productCode} eliminata.`;
      },
      error: () => {
        this.marginSavingProduct = '';
        this.marginError = `Impossibile eliminare la regola ${rule.productCode}.`;
      }
    });
  }

  updateMarginValue(rule: EwtMarginRule, value: string): void {
    rule.value = Math.max(0, Number(value) || 0);
  }

  profitForRule(rule: EwtMarginRule): number {
    if (!rule.isActive || !rule.configured) return 0;
    const key = rule.productCode.toLowerCase();
    const countKey = key as keyof TotalReport;
    const priceKey = `${key}Price` as keyof TotalReport;
    const count = this.reports.reduce((sum, row) => sum + (Number(row[countKey]) || 0), 0);
    const netAmount = this.reports.reduce((sum, row) => sum + (Number(row[priceKey]) || 0), 0);
    return rule.calculationType === 'fixed' ? count * rule.value : netAmount * rule.value / 100;
  }

  private defaultMarginRule(productCode: string, calculationType: 'percentage' | 'fixed' = 'percentage', value = 4): EwtMarginRule {
    return { productCode, calculationType, value, netOfVat: true, isActive: true, configured: true };
  }


    getUsers() {
      this.usersService.getUsers("").subscribe({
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

  onSubmit(){
    const userId = this.form.value.userId ?? '';
    const startRaw = this.form.value.start;
    const endRaw = this.form.value.end;

    const startDate = startRaw ? new Date(startRaw) : new Date();
    const endDate = endRaw ? new Date(endRaw) : new Date();

    let params = {
      userId: userId,
      startDate: startDate,
      endDate: endDate,
    };
    this.getTotalReports(params);
    this.isFiltered = true;
  }

  filterRemove(){
    this.form.patchValue({
      start: new Date(),
      end: new Date(),
      sendType: '',
      currentState: '',
      userId:  ''
    });
    const startRaw = this.form.value.start;
    const endRaw = this.form.value.end;

    const startDate = startRaw ? new Date(startRaw) : new Date();
    const endDate = endRaw ? new Date(endRaw) : new Date();

    let params = {
      startDate: startDate,
      endDate: endDate,
    };

    this.getTotalReports(params);

    this.isFiltered = false;
  }

  exportFilteredReports(): void {
    this.csvExport.download('report-generale-filtrato', this.reports, [
      { header: 'Utente', value: row => row.userComplete },
      { header: 'ROL', value: row => row.rol }, { header: 'Costo ROL', value: row => row.rolPrice },
      { header: 'LOL', value: row => row.lol }, { header: 'Costo LOL', value: row => row.lolPrice },
      { header: 'TOL', value: row => row.tol }, { header: 'Costo TOL', value: row => row.tolPrice },
      { header: 'MOL', value: row => row.mol }, { header: 'Costo MOL', value: row => row.molPrice },
      { header: 'COL', value: row => row.col }, { header: 'Costo COL', value: row => row.colPrice },
      { header: 'VOL', value: row => row.vol }, { header: 'Costo VOL', value: row => row.volPrice },
      { header: 'AGOL', value: row => row.agol }, { header: 'Costo AGOL', value: row => row.agolPrice },
      { header: 'Totale invii', value: row => row.sends }
    ]);
  }

  getTotalReports(filter: any = "") {
    this.firstLoading = true;
    this.sendService.getTotalReport(filter).subscribe({
      next: (data: TotalReport[]) => {
        this.reports = data;
        this.dataSource = new MatTableDataSource<TotalReport>(this.reports);

        this.firstLoading = false;

        // Totali
        this.totaleInvii = this.reports.reduce((sum, r) => sum + r.sends, 0);
        this.costoTotale = this.reports.reduce((sum, r) => sum + r.rolPrice + r.lolPrice+ r.molPrice + r.colPrice + r.tolPrice + r.volPrice + r.agolPrice, 0);
      },
      error: (error) => {
        if (error.status === 404) {
          this.reports = [];
          this.dataSource = new MatTableDataSource<TotalReport>(this.reports);
          this.totaleInvii = 0;
          this.costoTotale = 0;
        }
      }
    });
  }

}
