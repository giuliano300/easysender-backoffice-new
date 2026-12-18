import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { CapUpdatesStatus } from '../../interfaces/cap-updates';
import { CapUpdatesService } from '../../services/cap-updates.service';
import { ApplyMunicipalitySanitizationCsvItem, MunicipalityReviewStatus, MunicipalitySanitizationCsvCandidate, MunicipalitySanitizationCsvPreview, MunicipalitySanitizationReview, MunicipalitySanitizationReviewPage, MunicipalitySanitizationStatus } from '../../interfaces/municipality-sanitizations';
import { MunicipalitySanitizationsService } from '../../services/municipality-sanitizations.service';
import { MunicipalityManualAddDialogComponent, MunicipalityManualAddDialogResult } from '../../dialogs/municipality-manual-add/municipality-manual-add-dialog.component';
import { MunicipalityReviewDialogComponent, MunicipalityReviewDialogResult } from '../../dialogs/municipality-review/municipality-review-dialog.component';
type SelectableMunicipalityCandidate = MunicipalitySanitizationCsvCandidate & { selected: boolean; isManual: boolean };

@Component({ standalone: true, selector: 'app-cap-updates', imports: [CommonModule, FormsModule, ReactiveFormsModule, MatButtonModule, MatCardModule, MatDialogModule, DatePipe], templateUrl: './cap-updates.component.html', styleUrl: './cap-updates.component.scss' })
export class CapUpdatesComponent implements OnInit, OnDestroy {
  data?: CapUpdatesStatus; loading = true; saving = false; message = ''; error = ''; private timer?: ReturnType<typeof setInterval>;
  municipalityData?: MunicipalitySanitizationStatus;
  csvPreview?: MunicipalitySanitizationCsvPreview;
  csvCandidates: SelectableMunicipalityCandidate[] = [];
  csvLoading = false;
  csvSaving = false;
  candidatePage = 1;
  activeRulesPage = 1;
  municipalityVersionsPage = 1;
  recentRunsPage = 1;
  readonly tablePageSize = 10;
  reviewData?: MunicipalitySanitizationReviewPage;
  reviewStatus: MunicipalityReviewStatus = 'pending';
  reviewPage = 1;
  reviewLoading = false;
  form;
  constructor(
    private readonly fb: FormBuilder,
    private readonly api: CapUpdatesService,
    private readonly municipalityApi: MunicipalitySanitizationsService,
    private readonly dialog: MatDialog
  ) {
    this.form = this.fb.group({ enabled: [true], checkIntervalHours: [168], sourceUrl: ['https://www.poste.it/cap/'], archiveRoot: ['B:\\EasySenderFiles\\cap-updates'], frontendCapFile: [''], backofficeCapFile: [''] });
  }
  ngOnInit(): void { this.load(); this.loadReviews(); this.timer = setInterval(() => this.load(true), 10000); }
  ngOnDestroy(): void { if (this.timer) clearInterval(this.timer); }
  load(silent = false): void {
    if (!silent) this.loading = true;
    this.api.get().subscribe({ next: value => { this.data = value; this.recentRunsPage = Math.min(this.recentRunsPage, this.recentRunsPageCount); if (!this.form.dirty) this.form.patchValue(value.configuration, { emitEvent: false }); this.loading = false; }, error: () => { this.loading = false; this.error = 'Impossibile leggere il sistema CAP. Verificare script SQL e API.'; } });
    this.municipalityApi.get().subscribe({ next: value => { this.municipalityData = value; this.activeRulesPage = Math.min(this.activeRulesPage, this.activeRulesPageCount); this.municipalityVersionsPage = Math.min(this.municipalityVersionsPage, this.municipalityVersionsPageCount); }, error: () => this.error = 'Impossibile leggere le bonifiche comuni. Verificare lo script SQL.' });
  }
  save(): void { this.saving = true; this.error = ''; this.api.save(this.form.getRawValue() as any).subscribe({ next: () => { this.saving = false; this.form.markAsPristine(); this.message = 'Configurazione salvata.'; this.load(true); }, error: e => { this.saving = false; this.error = e?.error || 'Configurazione non valida.'; } }); }
  check(): void { this.api.checkNow().subscribe({ next: () => { this.message = 'Controllo richiesto: il servizio lo eseguirà entro un minuto.'; this.load(true); }, error: e => this.error = e?.error || 'Richiesta non riuscita.' }); }
  apply(): void { this.api.apply().subscribe({ next: () => { this.message = 'Applicazione richiesta: il servizio creerà prima una copia .backup dei file CAP.'; this.load(true); }, error: e => this.error = e?.error || 'Applicazione non riuscita.' }); }
  deleteCapCorrection(id: number): void {
    if (!window.confirm('Eliminare questa bonifica CAP? Le prossime spedizioni non verranno più corrette automaticamente.')) return;
    this.api.deleteOperatorCorrection(id).subscribe({
      next: () => { this.message = 'Bonifica CAP eliminata.'; this.load(true); },
      error: e => this.error = e?.error || 'Eliminazione della bonifica CAP non riuscita.'
    });
  }
  rollback(id: number): void {
    if (!window.confirm(`Ripristinare i file precedenti alla versione ${id}? Anche lo stato attuale verrà salvato come nuova versione.`)) return;
    this.api.rollback(id).subscribe({ next: () => { this.message = 'Rollback richiesto: il servizio ripristinerà i file entro un minuto.'; this.load(true); }, error: e => this.error = e?.error || 'Rollback non riuscito.' });
  }
  rollbackMunicipality(id: number): void {
    if (!window.confirm(`Annullare la bonifica della versione ${id}?`)) return;
    this.municipalityApi.rollback(id).subscribe({
      next: () => { this.message = 'Bonifica annullata.'; this.load(true); },
      error: e => this.error = e?.error || 'Rollback della bonifica non riuscito.'
    });
  }

  previewMunicipalitiesCsv(): void {
    const manualCandidates = this.csvCandidates.filter(candidate => candidate.isManual);
    this.csvLoading = true;
    this.error = '';
    this.message = '';
    this.municipalityApi.previewCsv().subscribe({
      next: value => {
        this.csvLoading = false;
        this.csvPreview = value;
        this.csvCandidates = [
          ...value.candidates.map(candidate => ({ ...candidate, selected: true, isManual: false })),
          ...manualCandidates
        ];
        this.candidatePage = 1;
        this.message = value.candidates.length
          ? `Analisi completata: ${value.candidates.length} bonifiche nuove da verificare.`
          : 'Analisi completata: nessuna nuova bonifica da inserire.';
      },
      error: e => {
        this.csvLoading = false;
        this.error = e?.error || 'Analisi del file dei comuni non riuscita.';
      }
    });
  }

  toggleAllMunicipalities(selected: boolean): void {
    this.csvCandidates.forEach(candidate => candidate.selected = selected);
  }

  get selectedMunicipalityCount(): number {
    return this.csvCandidates.filter(candidate => candidate.selected).length;
  }

  openManualMunicipalityDialog(): void {
    this.dialog.open<MunicipalityManualAddDialogComponent, void, MunicipalityManualAddDialogResult>(MunicipalityManualAddDialogComponent, {
      width: '560px',
      maxWidth: '95vw',
      disableClose: true
    }).afterClosed().subscribe(value => {
      if (!value) return;
      if (!this.csvPreview) {
        this.csvPreview = { fileName: 'Inserimento manuale', totalRows: 0, alreadyRegisteredCount: 0, candidates: [] };
      }
      this.csvCandidates.push({
        ...value,
        occurrences: 0,
        selected: true,
        isManual: true
      });
      this.candidatePage = this.candidatePageCount;
      this.message = `${value.sourceMunicipality} aggiunto al riepilogo. Premi Inserisci selezionate per salvarlo.`;
    });
  }

  get pagedMunicipalityCandidates(): SelectableMunicipalityCandidate[] {
    return this.paginate(this.csvCandidates, this.candidatePage);
  }

  get candidatePageCount(): number {
    return this.pageCount(this.csvCandidates.length);
  }

  get pagedActiveRules() {
    return this.paginate(this.municipalityData?.activeRules || [], this.activeRulesPage);
  }

  get activeRulesPageCount(): number {
    return this.pageCount(this.municipalityData?.activeRules.length || 0);
  }

  get pagedMunicipalityVersions() {
    return this.paginate(this.municipalityData?.recentVersions || [], this.municipalityVersionsPage);
  }

  get municipalityVersionsPageCount(): number {
    return this.pageCount(this.municipalityData?.recentVersions.length || 0);
  }

  get pagedRecentRuns() {
    return this.paginate(this.data?.recentRuns || [], this.recentRunsPage);
  }

  get recentRunsPageCount(): number {
    return this.pageCount(this.data?.recentRuns.length || 0);
  }

  get reviewPageCount(): number {
    return Math.max(1, Math.ceil((this.reviewData?.totalCount || 0) / (this.reviewData?.pageSize || 20)));
  }

  loadReviews(): void {
    this.reviewLoading = true;
    this.municipalityApi.getReviews(this.reviewStatus, this.reviewPage).subscribe({
      next: value => {
        this.reviewData = value;
        this.reviewLoading = false;
      },
      error: e => {
        this.reviewLoading = false;
        this.error = e?.error || 'Impossibile leggere i controlli delle bonifiche automatiche.';
      }
    });
  }

  selectReviewStatus(status: MunicipalityReviewStatus): void {
    this.reviewStatus = status;
    this.reviewPage = 1;
    this.loadReviews();
  }

  changeReviewPage(page: number): void {
    if (page < 1 || page > this.reviewPageCount || page === this.reviewPage) return;
    this.reviewPage = page;
    this.loadReviews();
  }

  openMunicipalityReview(review: MunicipalitySanitizationReview): void {
    this.dialog.open<MunicipalityReviewDialogComponent, MunicipalitySanitizationReview, MunicipalityReviewDialogResult>(MunicipalityReviewDialogComponent, {
      width: '620px',
      maxWidth: '95vw',
      disableClose: true,
      data: review
    }).afterClosed().subscribe(value => {
      if (!value) return;
      this.municipalityApi.evaluateReview(review.id, value.status, value.note).subscribe({
        next: () => {
          this.message = value.status === 'correct' ? 'Correzione confermata come corretta.' : 'Correzione segnalata come errata.';
          this.loadReviews();
        },
        error: e => this.error = e?.error || 'Valutazione della correzione non riuscita.'
      });
    });
  }

  reviewStatusLabel(status: string): string {
    return status === 'correct' ? 'Corretta' : status === 'incorrect' ? 'Errata' : 'Da verificare';
  }

  reviewContextLabel(context: string): string {
    const labels: Record<string, string> = {
      new_shipment: 'Nuovo invio',
      new_recipient: 'Nuovo destinatario',
      recipient_update: 'Modifica',
      recipient_resend: 'Reinvio'
    };
    return labels[context] || context;
  }

  applyMunicipalitiesCsv(): void {
    const selected = this.csvCandidates.filter(candidate => candidate.selected);
    if (!selected.length || !this.csvPreview) return;
    if (!window.confirm(`Inserire ${selected.length} nuove bonifiche selezionate?`)) return;

    const items: ApplyMunicipalitySanitizationCsvItem[] = selected.map(candidate => ({
      sourceMunicipality: candidate.sourceMunicipality,
      sanitizedMunicipality: candidate.sanitizedMunicipality,
      province: candidate.province,
      sourceZipCode: candidate.sourceZipCode,
      isManual: candidate.isManual
    }));
    this.csvSaving = true;
    this.error = '';
    this.municipalityApi.applyCsv(this.csvPreview.fileName, items).subscribe({
      next: value => {
        this.csvSaving = false;
        this.message = `Inserite ${value.insertedCount} bonifiche.${value.alreadyRegisteredCount ? ` ${value.alreadyRegisteredCount} erano già presenti.` : ''}`;
        this.error = value.errors.length ? value.errors.join(' ') : '';
        this.csvPreview = undefined;
        this.csvCandidates = [];
        this.load(true);
      },
      error: e => {
        this.csvSaving = false;
        this.error = e?.error || 'Inserimento delle bonifiche non riuscito.';
      }
    });
  }

  private paginate<T>(values: T[], page: number): T[] {
    const start = (page - 1) * this.tablePageSize;
    return values.slice(start, start + this.tablePageSize);
  }

  private pageCount(length: number): number {
    return Math.max(1, Math.ceil(length / this.tablePageSize));
  }
}
