import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DATE_LOCALE, MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FeathericonsModule } from '../../icons/feathericons/feathericons.module';
import { ConfirmDialogComponent } from '../../confirm-dialog/confirm-dialog.component';
import { ReceiptManagementItem, ReceiptManagementPage, ReceiptReview } from '../../interfaces/receipt-management';
import { ReceiptManagementService } from '../../services/receipt-management.service';

@Component({
  selector: 'app-receipt-management',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatCardModule, MatDatepickerModule, MatNativeDateModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatTooltipModule, FeathericonsModule],
  templateUrl: './receipt-management.component.html',
  styleUrl: './receipt-management.component.scss',
  providers: [{ provide: MAT_DATE_LOCALE, useValue: 'it-IT' }]
})
export class ReceiptManagementComponent implements OnInit, OnDestroy {
  data?: ReceiptManagementPage;
  source = '';
  status = '';
  search = '';
  dateFrom: Date | null = null;
  dateTo: Date | null = null;
  pageIndex = 0;
  readonly pageSize = 25;
  loading = true;
  actionKey = '';
  error = '';
  message = '';
  selectedOcr: ReceiptManagementItem | null = null;
  selectedReview: ReceiptManagementItem | null = null;
  reviewForm: ReceiptReview = { isReviewed: false };
  private refreshTimer?: ReturnType<typeof setInterval>;

  constructor(private readonly api: ReceiptManagementService, private readonly dialog: MatDialog) {}

  ngOnInit(): void {
    this.load();
    this.refreshTimer = setInterval(() => this.load(true), 15000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil((this.data?.totalCount ?? 0) / this.pageSize));
  }

  get pageNumbers(): number[] {
    const start = Math.max(1, Math.min(this.pageIndex + 1 - 2, this.totalPages - 4));
    const end = Math.min(this.totalPages, start + 4);
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }

  load(silent = false): void {
    if (!silent) this.loading = true;
    this.error = '';
    this.api.get({ source: this.source, status: this.status, search: this.search, dateFrom: this.formatFilterDate(this.dateFrom), dateTo: this.formatFilterDate(this.dateTo), pageIndex: this.pageIndex, pageSize: this.pageSize }).subscribe({
      next: value => {
        this.data = value;
        if (this.pageIndex >= this.totalPages) this.pageIndex = this.totalPages - 1;
        this.loading = false;
      },
      error: response => {
        this.loading = false;
        this.error = response?.error?.title || 'Impossibile leggere i documenti di ritorno.';
      }
    });
  }

  applyFilters(): void {
    this.pageIndex = 0;
    this.load();
  }

  clearFilters(): void {
    this.source = '';
    this.status = '';
    this.search = '';
    this.dateFrom = null;
    this.dateTo = null;
    this.applyFilters();
  }

  private formatFilterDate(value: Date | null): string {
    if (!value) return '';
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  goToPage(page: number): void {
    const target = Math.max(1, Math.min(page, this.totalPages));
    if (target === this.pageIndex + 1) return;
    this.pageIndex = target - 1;
    this.load();
  }

  retry(item: ReceiptManagementItem): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '470px', maxWidth: '92vw', panelClass: 'confirm-action-dialog',
      data: { eyebrow: 'RIPROVA IMPORTAZIONE', title: 'Rimettere il file in lavorazione?',
        message: item.fileName, confirmLabel: 'Riprova import', confirmIcon: 'ri-restart-line' }
    }).afterClosed().subscribe(confirmed => { if (confirmed) this.runAction(item, 'retry'); });
  }

  ignore(item: ReceiptManagementItem): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '470px', maxWidth: '92vw', panelClass: 'confirm-action-dialog',
      data: { eyebrow: 'NON ASSEGNATO', title: 'Ignorare questo file?',
        message: `${item.fileName}. Se ha più di 7 giorni il servizio lo sposterà in non-assegnate.`,
        confirmLabel: 'Ignora file', confirmIcon: 'ri-inbox-unarchive-line' }
    }).afterClosed().subscribe(confirmed => { if (confirmed) this.runAction(item, 'ignore'); });
  }

  requestOcr(item: ReceiptManagementItem): void {
    if (!item.matchedEntityId) return;
    this.dialog.open(ConfirmDialogComponent, {
      width: '470px', maxWidth: '92vw', panelClass: 'confirm-action-dialog',
      data: { eyebrow: 'LETTURA SCANSIONE', title: 'Rilanciare la lettura OCR?',
        message: `${item.fileName}. Il documento verrà riletto dal relativo servizio senza modificare l’associazione.`,
        confirmLabel: 'Rilancia OCR', confirmIcon: 'ri-scan-2-line' }
    }).afterClosed().subscribe(confirmed => { if (confirmed) this.executeOcr(item); });
  }

  private executeOcr(item: ReceiptManagementItem): void {
    const key = `${item.source}-${item.id}`;
    this.actionKey = key;
    this.error = '';
    this.api.requestOcr(item.source, item.id).subscribe({
      next: () => { this.actionKey = ''; this.message = 'OCR richiesto: il servizio lo eseguirà nel prossimo ciclo.'; this.load(true); },
      error: response => { this.actionKey = ''; this.error = response?.error || 'Richiesta OCR non riuscita.'; }
    });
  }

  openOcr(item: ReceiptManagementItem): void { this.selectedOcr = item; }
  closeOcr(): void { this.selectedOcr = null; }

  openReview(item: ReceiptManagementItem): void {
    this.selectedReview = item;
    this.reviewForm = {
      ocrSender: item.ocrSender ?? '', ocrRecipient: item.ocrRecipient ?? '',
      ocrDocumentDate: item.ocrDocumentDate?.slice(0, 10) ?? '', ocrReferenceCode: item.ocrReferenceCode ?? '',
      ocrOutcomeReason: item.ocrOutcomeReason ?? '', ocrConfidence: item.ocrConfidence,
      isReviewed: item.isReviewed, operatorNotes: item.operatorNotes ?? ''
    };
  }
  closeReview(): void { this.selectedReview = null; }
  saveReview(): void {
    if (!this.selectedReview) return;
    if (this.reviewForm.ocrConfidence != null && (this.reviewForm.ocrConfidence < 0 || this.reviewForm.ocrConfidence > 100)) {
      this.error = 'La confidenza OCR deve essere compresa tra 0 e 100.'; return;
    }
    const item = this.selectedReview;
    this.actionKey = `${item.source}-${item.id}`;
    this.api.review(item.source, item.id, this.reviewForm).subscribe({
      next: () => { this.actionKey = ''; this.message = 'Dati di verifica salvati.'; this.closeReview(); this.load(true); },
      error: response => { this.actionKey = ''; this.error = response?.error || 'Salvataggio della verifica non riuscito.'; }
    });
  }

  ocrLabel(status?: string | null): string {
    if (!status) return 'Non letto';
    return ({ requested: 'Richiesto', pending: 'Da leggere', completed: 'Letto', unreadable: 'Non leggibile', error: 'Errore' } as Record<string, string>)[status] ?? status;
  }

  statusLabel(status: string): string {
    return ({ imported: 'Importato', stored: 'Salvato', ignored: 'Non assegnato', ambiguous: 'Ambiguo', error: 'Errore' } as Record<string, string>)[status] ?? status;
  }

  formatBytes(value: number): string {
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
    return `${(value / 1024 / 1024).toFixed(1)} MB`;
  }

  trackItem(_: number, item: ReceiptManagementItem): string {
    return `${item.source}-${item.id}`;
  }

  private runAction(item: ReceiptManagementItem, action: 'retry' | 'ignore'): void {
    const key = `${item.source}-${item.id}`;
    this.actionKey = key;
    this.error = '';
    this.message = '';
    const request = action === 'retry' ? this.api.retry(item.source, item.id) : this.api.ignore(item.source, item.id);
    request.subscribe({
      next: () => {
        this.actionKey = '';
        this.message = action === 'retry' ? 'Riesecuzione richiesta.' : 'File marcato come non assegnato.';
        this.load(true);
      },
      error: response => {
        this.actionKey = '';
        this.error = response?.error || 'Operazione non riuscita.';
      }
    });
  }
}
