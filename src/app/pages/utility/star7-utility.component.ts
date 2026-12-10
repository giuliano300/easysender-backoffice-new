import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Star7Job } from '../../interfaces/star7-utility';
import { Star7UtilityService } from '../../services/star7-utility.service';

@Component({
  standalone: true,
  selector: 'app-star7-utility',
  imports: [CommonModule, FormsModule, RouterLink, MatButtonModule, MatCardModule,
    MatDatepickerModule, MatFormFieldModule, MatInputModule, MatNativeDateModule, MatProgressBarModule],
  templateUrl: './star7-utility.component.html',
  styleUrl: './star7-utility.component.scss'
})
export class Star7UtilityComponent implements OnInit, OnDestroy {
  private readonly activeJobKey = 'star7UtilityActiveJobId';
  private readonly downloadedJobKey = 'star7UtilityDownloadedJobId';
  startDate = this.shiftMonths(new Date(), -1);
  endDate = new Date();
  batchSize = 20;
  job?: Star7Job;
  starting = false;
  cancelling = false;
  resetting = false;
  downloading = false;
  error = '';
  private pollTimer?: ReturnType<typeof setTimeout>;
  private downloadedJobId?: string;

  constructor(private readonly api: Star7UtilityService) {}

  ngOnInit(): void {
    const activeJobId = localStorage.getItem(this.activeJobKey);
    if (!activeJobId) return;

    this.api.get(activeJobId).subscribe({
      next: job => {
        this.job = job;
        this.downloadedJobId = localStorage.getItem(this.downloadedJobKey) || undefined;
        if (this.running) this.schedulePoll(200);
      },
      error: () => localStorage.removeItem(this.activeJobKey)
    });
  }

  get running(): boolean { return this.job?.state === 'queued' || this.job?.state === 'running'; }
  get progress(): number {
    if (!this.job?.total) return this.running ? 4 : 0;
    return Math.min(100, Math.round((this.job.completed / this.job.total) * 100));
  }
  get progressLabel(): string { return `${this.progress}%`; }

  generate(): void {
    if (this.starting || this.running) return;
    this.error = '';
    if (!this.startDate || !this.endDate || this.startDate > this.endDate) {
      this.error = 'Controlla l’intervallo: la data iniziale deve precedere quella finale.';
      return;
    }

    this.starting = true;
    this.job = undefined;
    const batchSize = Math.trunc(Number(this.batchSize));
    if (!Number.isFinite(batchSize) || batchSize < 1 || batchSize > 50) {
      this.starting = false;
      this.error = 'Le spedizioni per blocco devono essere comprese tra 1 e 50.';
      return;
    }

    this.api.start(this.toApiDate(this.startDate), this.toApiDate(this.endDate), batchSize).subscribe({
      next: job => {
        this.starting = false;
        this.job = job;
        localStorage.setItem(this.activeJobKey, job.id);
        localStorage.removeItem(this.downloadedJobKey);
        this.downloadedJobId = undefined;
        this.schedulePoll();
      },
      error: response => {
        this.starting = false;
        this.error = response?.error?.message || 'Impossibile avviare la generazione del CSV.';
      }
    });
  }

  cancel(): void {
    if (!this.job || !this.running || this.cancelling) return;
    this.cancelling = true;
    this.api.cancel(this.job.id).subscribe({
      next: () => { this.cancelling = false; this.schedulePoll(200); },
      error: () => { this.cancelling = false; this.error = 'Impossibile annullare il processo.'; }
    });
  }

  reset(): void {
    if (this.starting || this.cancelling || this.resetting) return;

    if (this.job && this.running) {
      this.resetting = true;
      this.api.cancel(this.job.id).subscribe({
        next: () => this.clearState(),
        error: () => {
          this.resetting = false;
          this.error = 'Impossibile annullare e azzerare il processo.';
        }
      });
      return;
    }

    this.clearState();
  }

  download(): void {
    if (!this.job || this.job.state !== 'completed' || this.downloading) return;
    this.downloading = true;
    this.api.download(this.job.id).subscribe({
      next: file => {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = this.job?.fileName || 'Star7.csv';
        anchor.click();
        URL.revokeObjectURL(url);
        this.downloading = false;
        this.downloadedJobId = this.job?.id;
        if (this.job?.id) localStorage.setItem(this.downloadedJobKey, this.job.id);
      },
      error: () => { this.downloading = false; this.error = 'Il file non è più disponibile. Genera un nuovo CSV.'; }
    });
  }

  ngOnDestroy(): void { if (this.pollTimer) clearTimeout(this.pollTimer); }

  private schedulePoll(delay = 800): void {
    if (!this.job || !this.running) return;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = setTimeout(() => this.poll(), delay);
  }

  private poll(): void {
    if (!this.job) return;
    this.api.get(this.job.id).subscribe({
      next: job => {
        this.job = job;
        localStorage.setItem(this.activeJobKey, job.id);
        if (this.running) this.schedulePoll();
        else if (job.state === 'completed' && this.downloadedJobId !== job.id) this.download();
      },
      error: () => { this.error = 'Connessione con il processo interrotta.'; }
    });
  }

  private clearState(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = undefined;
    }

    this.job = undefined;
    this.error = '';
    this.cancelling = false;
    this.resetting = false;
    this.downloading = false;
    this.downloadedJobId = undefined;
    this.startDate = this.shiftMonths(new Date(), -1);
    this.endDate = new Date();
    this.batchSize = 20;
    localStorage.removeItem(this.activeJobKey);
    localStorage.removeItem(this.downloadedJobKey);
  }

  private toApiDate(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private shiftMonths(value: Date, months: number): Date {
    const result = new Date(value);
    result.setMonth(result.getMonth() + months);
    return result;
  }
}
