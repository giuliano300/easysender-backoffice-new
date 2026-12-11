import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import { ConfirmDialogComponent } from '../../confirm-dialog/confirm-dialog.component';
import { PosteErrorOccurrence, PosteErrorRecoveryDashboard, PosteErrorRule, PosteRecoveryJob, SavePosteErrorRule } from '../../interfaces/poste-error-recovery';
import { PosteErrorRecoveryService } from '../../services/poste-error-recovery.service';

@Component({
  selector: 'app-poste-errors', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './poste-errors.component.html', styleUrl: './poste-errors.component.scss'
})
export class PosteErrorsComponent implements OnInit, OnDestroy {
  @ViewChild('ruleEditor') private ruleEditor?: ElementRef<HTMLElement>;

  data?: PosteErrorRecoveryDashboard; loading = true; saving = false; error = ''; message = '';
  selectedOccurrence?: PosteErrorOccurrence; editingRuleId?: number; creatingRule = false;
  selectedProducts: string[] = []; private editingOriginalProduct?: string;
  verificationNotes: Record<string, string> = {};
  readonly excludingIds = new Set<number>();
  ruleSearch = ''; ruleProductFilter = '*'; ruleFunctionFilter = '*';
  activeView: 'unclassified' | 'active' | 'final' | 'history' = 'unclassified';
  showAdvanced = false;
  readonly historyPageSize = 10;
  historyPage = 1;
  readonly products = ['ROL', 'LOL', 'MOL', 'COL', 'AGOL', 'VOL', 'TOL'];
  readonly functions = ['*', 'invio', 'valorizza', 'conferma', 'recupera-stato', 'recupera-servizio', 'recupera-documento-finale'];
  readonly restartStates = [
    { value: 0, label: 'In attesa (0)' },
    { value: 9, label: 'Accettato online (9)' },
    { value: 11, label: 'Documento validato (11)' },
    { value: 1, label: 'Presa in carico Postel (1)' },
    { value: 2, label: 'In lavorazione (2)' }
  ];
  form: SavePosteErrorRule = this.emptyRule(); private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly recovery: PosteErrorRecoveryService, private readonly dialog: MatDialog) {}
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
      x.ruleId != null &&
      ['recovered', 'completed'].includes(x.status) &&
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
  get activeRules(): PosteErrorRule[] { return this.data?.rules.filter(x => x.isActive) ?? []; }
  get filteredActiveRules(): PosteErrorRule[] {
    const search = this.ruleSearch.trim().toLocaleLowerCase();
    return this.activeRules.filter(rule => {
      const productMatches = this.ruleProductFilter === '*' || (rule.product ?? '*') === this.ruleProductFilter;
      const functionMatches = this.ruleFunctionFilter === '*' || (rule.function ?? '*') === this.ruleFunctionFilter;
      const searchMatches = !search || [rule.name, rule.product, rule.function, rule.errorCode, rule.errorPattern]
        .some(value => value?.toLocaleLowerCase().includes(search));
      return productMatches && functionMatches && searchMatches;
    });
  }
  get hasRuleFilters(): boolean {
    return !!this.ruleSearch.trim() || this.ruleProductFilter !== '*' || this.ruleFunctionFilter !== '*';
  }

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
    this.selectedOccurrence = row; this.editingRuleId = undefined; this.creatingRule = false;
    this.selectedProducts = this.products.includes(row.product) ? [row.product] : [];
    this.editingOriginalProduct = undefined; this.message = ''; this.error = '';
    this.showAdvanced = false;
    this.form = { ...this.emptyRule(), name: `${row.product} · ${row.function} · ${row.errorMessage.slice(0, 60)}`,
      product: row.product, function: row.function, errorCode: row.errorCode ?? null, errorPattern: row.errorMessage,
      restartState: this.suggestedRestartState(row.product, row.function) };
    this.revealRuleEditor();
  }
  save(): void {
    if (this.saving) return;
    if (!this.selectedProducts.length) { this.error = 'Seleziona almeno un prodotto.'; return; }
    this.saving = true; this.error = ''; this.message = '';
    const orderedProducts = this.editingOriginalProduct && this.selectedProducts.includes(this.editingOriginalProduct)
      ? [this.editingOriginalProduct, ...this.selectedProducts.filter(x => x !== this.editingOriginalProduct)]
      : [...this.selectedProducts];
    const requests = orderedProducts.map((product, index) => {
      const payload: SavePosteErrorRule = {
        ...this.form,
        product,
        restartState: this.form.restartState ?? this.suggestedRestartState(product, this.form.restartFunction || this.form.function || ''),
        finalState: 7,
        name: orderedProducts.length > 1 ? `${this.form.name} · ${product}` : this.form.name
      };
      return this.editingRuleId && index === 0
        ? this.recovery.updateRule(this.editingRuleId, payload)
        : this.recovery.createRule(payload);
    });
    forkJoin(requests).subscribe({
      next: rules => {
        forkJoin(rules.map(rule => this.recovery.applyRuleToExisting(rule.id))).subscribe({
          next: results => {
            const applied = results.reduce((total, result) => total + result.applied, 0);
            const ruleText = rules.length > 1 ? `${rules.length} regole salvate.` : 'Regola salvata.';
            const recoveryText = applied
              ? ` ${applied} errori presenti sono stati spostati nel recupero definito.`
              : ' Nessun errore presente corrisponde alla regola.';
            this.afterSave(ruleText + recoveryText);
          },
          error: e => {
            this.saving = false;
            this.error = e?.error || 'Regola salvata, ma non applicata agli errori presenti.';
            this.load(true);
          }
        });
      }, error: e => { this.saving = false; this.error = e?.error || 'Regola non salvata.'; }
    });
  }
  edit(rule: PosteErrorRule): void {
    this.selectedOccurrence = undefined; this.editingRuleId = rule.id; this.creatingRule = false;
    this.selectedProducts = rule.product ? [rule.product] : [...this.products];
    this.editingOriginalProduct = rule.product || undefined; this.message = ''; this.error = '';
    this.showAdvanced = true;
    this.form = { name: rule.name, product: rule.product || '*', function: rule.function || '*', errorCode: rule.errorCode,
      errorPattern: rule.errorPattern, matchMode: rule.matchMode, classification: rule.classification,
      recoveryAction: rule.recoveryAction, restartFunction: rule.restartFunction,
      restartState: rule.restartState, finalState: 7, maxAttempts: rule.maxAttempts,
      delaySeconds: rule.delaySeconds, requiresVerification: rule.requiresVerification,
      allowsRiskyReplay: rule.allowsRiskyReplay, isActive: rule.isActive };
    this.revealRuleEditor();
  }
  newRule(): void {
    this.selectedOccurrence = undefined; this.editingRuleId = undefined; this.creatingRule = true;
    this.selectedProducts = []; this.editingOriginalProduct = undefined;
    this.message = ''; this.error = ''; this.showAdvanced = true;
    this.activeView = 'unclassified'; this.form = this.emptyRule();
    this.revealRuleEditor();
  }
  duplicate(rule: PosteErrorRule): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '430px', maxWidth: '95vw',
      data: {
        eyebrow: 'COMPORTAMENTO AUTOMATICO',
        title: 'Duplicare questa regola?',
        message: `Verrà creata una copia modificabile di “${rule.name}”. La regola originale resterà invariata.`,
        confirmLabel: 'Duplica regola',
        confirmIcon: 'ri-file-copy-line'
      }
    }).afterClosed().subscribe(confirmed => {
      if (!confirmed) return;
      this.selectedOccurrence = undefined; this.editingRuleId = undefined; this.creatingRule = true;
      this.selectedProducts = rule.product ? [rule.product] : [...this.products];
      this.editingOriginalProduct = undefined; this.message = ''; this.error = '';
      this.showAdvanced = true; this.activeView = 'unclassified';
      this.form = { name: `${rule.name} - copia`, product: rule.product || '*', function: rule.function || '*',
        errorCode: rule.errorCode, errorPattern: rule.errorPattern, matchMode: rule.matchMode,
        classification: rule.classification, recoveryAction: rule.recoveryAction,
        restartFunction: rule.restartFunction, restartState: rule.restartState, finalState: 7, maxAttempts: rule.maxAttempts,
        delaySeconds: rule.delaySeconds, requiresVerification: rule.requiresVerification,
        allowsRiskyReplay: rule.allowsRiskyReplay, isActive: rule.isActive };
      this.revealRuleEditor();
    });
  }
  deleteRule(rule: PosteErrorRule): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '430px', maxWidth: '95vw',
      data: {
        eyebrow: 'COMPORTAMENTO AUTOMATICO',
        title: 'Eliminare questa regola?',
        message: `“${rule.name}” non verrà più applicata ai nuovi errori. Lo storico resterà disponibile.`,
        confirmLabel: 'Elimina regola',
        confirmIcon: 'ri-delete-bin-line'
      }
    }).afterClosed().subscribe(confirmed => {
      if (!confirmed) return;
      this.error = ''; this.message = '';
      this.recovery.deleteRule(rule.id).subscribe({
        next: () => {
          if (this.editingRuleId === rule.id) this.reset();
          this.message = 'Regola eliminata.';
          this.load(true);
        },
        error: e => this.error = e?.error || 'Non è stato possibile eliminare la regola.'
      });
    });
  }
  clearRuleFilters(): void {
    this.ruleSearch = ''; this.ruleProductFilter = '*'; this.ruleFunctionFilter = '*';
  }
  toggleProduct(product: string): void {
    this.selectedProducts = this.selectedProducts.includes(product)
      ? this.selectedProducts.filter(value => value !== product)
      : [...this.selectedProducts, product];
  }
  onFunctionChanged(value: string): void {
    this.form.function = value;
    if (value !== '*' && this.selectedProducts.length === 1)
      this.form.restartState = this.suggestedRestartState(this.selectedProducts[0], value);
  }
  needsRestartState(): boolean {
    return this.form.classification === 'temporary' && this.form.recoveryAction !== 'final_error';
  }
  isProductSelected(product: string): boolean { return this.selectedProducts.includes(product); }
  verify(job: PosteRecoveryJob, outcome: string): void {
    this.error = ''; this.message = '';
    this.recovery.verify(job.id, outcome, this.verificationNotes[job.id] || '').subscribe({
      next: () => { this.message = outcome === 'executed' ? 'Operazione già eseguita: nessun reinvio.' : 'Verifica registrata e piano aggiornato.'; this.load(true); },
      error: e => this.error = e?.error || 'Verifica non registrata.'
    });
  }
  markCustomerError(row: PosteErrorOccurrence): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '430px', maxWidth: '95vw',
      data: {
        eyebrow: 'ERRORE CLIENTE',
        title: 'Confermare errore cliente?',
        message: 'Il recovery pendente verrà annullato e la regola, se presente, non genererà altri tentativi.',
        confirmLabel: 'Conferma errore cliente',
        confirmIcon: 'ri-user-unfollow-line'
      }
    }).afterClosed().subscribe(confirmed => {
      if (!confirmed) return;
      this.error = ''; this.message = '';
      this.recovery.markCustomerError(row.id, true, 'Classificato dal backoffice come errore cliente.').subscribe({
        next: () => { this.message = 'Classificazione annullata: errore registrato come errore cliente.'; this.reset(); this.load(true); },
        error: e => this.error = e?.error || 'Non è stato possibile annullare la classificazione.'
      });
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
  reset(): void {
    this.selectedOccurrence = undefined; this.editingRuleId = undefined; this.creatingRule = false;
    this.selectedProducts = []; this.editingOriginalProduct = undefined;
    this.showAdvanced = false; this.form = this.emptyRule();
  }
  statusLabel(value: string): string { return ({ unclassified: 'Da classificare', customer_error: 'Errore cliente', verification_required: 'Verifica obbligatoria', pending: 'In attesa', recovery_running: 'In recupero', recovered: 'Recuperato', final_error: 'Errore finale', manual_review: 'Controllo manuale', completed: 'Completato', cancelled: 'Annullato', failed: 'Fallito', dispatched: 'Inviato' } as Record<string,string>)[value] ?? value; }
  private afterSave(text: string): void { this.saving = false; this.message = text; this.reset(); this.load(true); }
  private revealRuleEditor(): void {
    setTimeout(() => this.ruleEditor?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  private suggestedRestartState(product: string, fn: string): number {
    switch ((fn || '').toLocaleLowerCase()) {
      case 'invio': return 0;
      case 'valorizza': case 'recupera-stato': return 9;
      case 'conferma': return ['ROL', 'LOL'].includes(product.toLocaleUpperCase()) ? 11 : 1;
      case 'recupera-servizio': return 1;
      case 'recupera-documento-finale': return 2;
      default: return 0;
    }
  }
  private emptyRule(): SavePosteErrorRule { return { name: '', product: '*', function: '*', errorCode: null, errorPattern: '', matchMode: 'exact', classification: 'temporary', recoveryAction: 'retry_same_step', restartFunction: null, restartState: null, finalState: 7, maxAttempts: 3, delaySeconds: 60, requiresVerification: false, allowsRiskyReplay: false, isActive: true }; }
}
