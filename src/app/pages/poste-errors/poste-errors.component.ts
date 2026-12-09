import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PosteErrorOccurrence, PosteErrorRecoveryDashboard, PosteErrorRule, PosteRecoveryJob, SavePosteErrorRule } from '../../interfaces/poste-error-recovery';
import { PosteErrorRecoveryService } from '../../services/poste-error-recovery.service';

@Component({
  selector: 'app-poste-errors', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './poste-errors.component.html', styleUrl: './poste-errors.component.scss'
})
export class PosteErrorsComponent implements OnInit, OnDestroy {
  data?: PosteErrorRecoveryDashboard; loading = true; saving = false; error = ''; message = '';
  selectedOccurrence?: PosteErrorOccurrence; editingRuleId?: number; verificationNotes: Record<string, string> = {};
  readonly excludingIds = new Set<number>();
  activeView: 'unclassified' | 'active' | 'final' | 'history' = 'unclassified';
  showAdvanced = false;
  showRules = false;
  readonly historyPageSize = 10;
  historyPage = 1;
  readonly products = ['*', 'ROL', 'LOL', 'MOL', 'COL', 'AGOL', 'VOL', 'TOL'];
  readonly functions = ['*', 'invio', 'valorizza', 'conferma', 'recupera-stato', 'recupera-servizio', 'recupera-documento-finale'];
  form: SavePosteErrorRule = this.emptyRule(); private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly recovery: PosteErrorRecoveryService) {}
  ngOnInit(): void { this.load(); this.timer = setInterval(() => this.load(true), 10000); }
  ngOnDestroy(): void { if (this.timer) clearInterval(this.timer); }
  get unclassified(): PosteErrorOccurrence[] {
    return this.data?.occurrences.filter(x => x.status === 'unclassified' && !this.isFinalError(x)) ?? [];
  }
  get activeJobs(): PosteRecoveryJob[] {
    return this.data?.jobs.filter(x => ['pending', 'dispatched', 'verification_required', 'manual_review'].includes(x.status)) ?? [];
  }
  get finalErrors(): PosteErrorOccurrence[] {
    return this.data?.occurrences.filter(x => this.isFinalError(x) && !['customer_error', 'cancelled', 'recovered', 'completed'].includes(x.status)) ?? [];
  }
  get recentClassified(): PosteErrorOccurrence[] {
    return this.data?.occurrences.filter(x =>
      !['unclassified', 'pending', 'dispatched', 'verification_required', 'manual_review', 'final_error', 'failed'].includes(x.status) &&
      !this.isFinalConversionAfterRetry(x)
    ).slice(0, 50) ?? [];
  }
  get pagedRecentClassified(): PosteErrorOccurrence[] {
    const start = (this.historyPage - 1) * this.historyPageSize;
    return this.recentClassified.slice(start, start + this.historyPageSize);
  }
  get historyPageCount(): number { return Math.max(1, Math.ceil(this.recentClassified.length / this.historyPageSize)); }
  get historyPages(): number[] { return Array.from({ length: this.historyPageCount }, (_, index) => index + 1); }
  get historyRangeStart(): number { return this.recentClassified.length ? (this.historyPage - 1) * this.historyPageSize + 1 : 0; }
  get historyRangeEnd(): number { return Math.min(this.historyPage * this.historyPageSize, this.recentClassified.length); }
  get verificationJobs(): PosteRecoveryJob[] { return this.data?.jobs.filter(x => x.status === 'verification_required') ?? []; }

  load(silent = false): void {
    if (!silent) this.loading = true;
    this.recovery.dashboard().subscribe({
      next: value => {
        this.data = value; this.loading = false;
        if (this.historyPage > this.historyPageCount) this.historyPage = this.historyPageCount;
      },
      error: () => { this.loading = false; this.error = 'Impossibile leggere le regole. Verificare che lo script SQL del 03/12/2026 sia installato.'; }
    });
  }
  classify(row: PosteErrorOccurrence): void {
    this.selectedOccurrence = row; this.editingRuleId = undefined; this.message = ''; this.error = '';
    this.showAdvanced = false;
    this.form = { ...this.emptyRule(), name: `${row.product} · ${row.function} · ${row.errorMessage.slice(0, 60)}`,
      product: row.product, function: row.function, errorCode: row.errorCode ?? null, errorPattern: row.errorMessage };
  }
  save(): void {
    if (this.saving) return; this.saving = true; this.error = ''; this.message = '';
    const request = this.editingRuleId ? this.recovery.updateRule(this.editingRuleId, this.form) : this.recovery.createRule(this.form);
    request.subscribe({
      next: rule => {
        if (!this.selectedOccurrence) { this.afterSave('Regola salvata.'); return; }
        this.recovery.applyRule(this.selectedOccurrence.id, rule.id).subscribe({
          next: () => this.afterSave('Regola salvata e applicata all’errore corrente.'),
          error: e => { this.saving = false; this.error = e?.error || 'Regola salvata, ma non applicata alla ricorrenza.'; this.load(true); }
        });
      }, error: e => { this.saving = false; this.error = e?.error || 'Regola non salvata.'; }
    });
  }
  edit(rule: PosteErrorRule): void {
    this.selectedOccurrence = undefined; this.editingRuleId = rule.id; this.message = ''; this.error = '';
    this.showRules = true; this.showAdvanced = true;
    this.form = { name: rule.name, product: rule.product || '*', function: rule.function || '*', errorCode: rule.errorCode,
      errorPattern: rule.errorPattern, matchMode: rule.matchMode, classification: rule.classification,
      recoveryAction: rule.recoveryAction, restartFunction: rule.restartFunction, maxAttempts: rule.maxAttempts,
      delaySeconds: rule.delaySeconds, requiresVerification: rule.requiresVerification,
      allowsRiskyReplay: rule.allowsRiskyReplay, isActive: rule.isActive };
  }
  verify(job: PosteRecoveryJob, outcome: string): void {
    this.error = ''; this.message = '';
    this.recovery.verify(job.id, outcome, this.verificationNotes[job.id] || '').subscribe({
      next: () => { this.message = outcome === 'executed' ? 'Operazione già eseguita: nessun reinvio.' : 'Verifica registrata e piano aggiornato.'; this.load(true); },
      error: e => this.error = e?.error || 'Verifica non registrata.'
    });
  }
  markCustomerError(row: PosteErrorOccurrence): void {
    if (!confirm('Confermi che è un normale errore del cliente? Il recovery pendente verrà annullato e la regola, se presente, non genererà altri tentativi.')) return;
    this.error = ''; this.message = '';
    this.recovery.markCustomerError(row.id, true, 'Classificato dal backoffice come errore cliente.').subscribe({
      next: () => { this.message = 'Classificazione annullata: errore registrato come errore cliente.'; this.reset(); this.load(true); },
      error: e => this.error = e?.error || 'Non è stato possibile annullare la classificazione.'
    });
  }
  excludeUnclassified(row: PosteErrorOccurrence, event: Event): void {
    event.stopPropagation();
    if (this.excludingIds.has(row.id)) return;
    this.excludingIds.add(row.id); this.error = ''; this.message = '';
    this.recovery.markCustomerError(row.id, false, 'Escluso rapidamente dal backoffice: normale errore cliente.').subscribe({
      next: () => {
        this.excludingIds.delete(row.id);
        if (this.selectedOccurrence?.id === row.id) this.reset();
        this.message = 'Errore escluso dai recuperi automatici.';
        this.load(true);
      },
      error: e => {
        this.excludingIds.delete(row.id);
        this.error = e?.error || 'Non è stato possibile escludere l’errore.';
      }
    });
  }
  goToHistoryPage(page: number): void {
    this.historyPage = Math.min(Math.max(page, 1), this.historyPageCount);
  }
  historyStatusClass(status: string): string {
    if (status === 'customer_error' || status === 'cancelled') return 'is-neutral';
    if (status === 'recovered' || status === 'completed') return 'is-success';
    if (status === 'verification_required' || status === 'manual_review' || status === 'pending') return 'is-warning';
    if (status === 'final_error' || status === 'failed') return 'is-danger';
    return 'is-info';
  }
  selectView(view: 'unclassified' | 'active' | 'final' | 'history'): void {
    this.activeView = view;
    if (view !== 'unclassified') this.reset();
  }
  isFinalError(row: PosteErrorOccurrence): boolean {
    return ['final_error', 'failed'].includes(row.status) || this.isFinalConversionAfterRetry(row);
  }
  isFinalConversionAfterRetry(row: PosteErrorOccurrence): boolean {
    return row.errorMessage.toLocaleLowerCase().includes('errore conversione finale poste dopo reinvio automatico');
  }
  reset(): void { this.selectedOccurrence = undefined; this.editingRuleId = undefined; this.showAdvanced = false; this.form = this.emptyRule(); }
  statusLabel(value: string): string { return ({ unclassified: 'Da classificare', customer_error: 'Errore cliente', verification_required: 'Verifica obbligatoria', pending: 'In attesa', recovery_running: 'In recupero', recovered: 'Recuperato', final_error: 'Errore finale', manual_review: 'Controllo manuale', completed: 'Completato', cancelled: 'Annullato', failed: 'Fallito', dispatched: 'Inviato' } as Record<string,string>)[value] ?? value; }
  private afterSave(text: string): void { this.saving = false; this.message = text; this.reset(); this.load(true); }
  private emptyRule(): SavePosteErrorRule { return { name: '', product: '*', function: '*', errorCode: null, errorPattern: '', matchMode: 'exact', classification: 'temporary', recoveryAction: 'retry_same_step', restartFunction: null, maxAttempts: 3, delaySeconds: 60, requiresVerification: false, allowsRiskyReplay: false, isActive: true }; }
}
