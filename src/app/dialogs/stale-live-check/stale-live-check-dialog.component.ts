import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { StaleLiveCheckTarget } from '../../services/status-check-daily.service';

export interface LiveCheckResult {
  shipment: StaleLiveCheckTarget;
  message: string;
  failed: boolean;
  checkedAt?: Date;
}

export interface LiveCheckProgress {
  total: number;
  unsupported: number;
  outsideWindow: number;
  current?: StaleLiveCheckTarget;
  failed: number;
  results: LiveCheckResult[];
}

@Component({
  selector: 'app-stale-live-check-dialog',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule],
  templateUrl: './stale-live-check-dialog.component.html',
  styleUrls: [
    '../status-check-run-detail/status-check-run-detail-dialog.component.scss',
    './stale-live-check-dialog.component.scss'
  ]
})
export class StaleLiveCheckDialogComponent {
  @Input() progress?: LiveCheckProgress;
  @Input() running = false;
  @Input() stopping = false;
  @Input() error = '';
  @Output() readonly stop = new EventEmitter<void>();

  page = 0;
  readonly pageSize = 10;

  get resultCount(): number { return this.progress?.results.length ?? 0; }

  get visibleResults(): LiveCheckResult[] {
    const end = this.resultCount - this.page * this.pageSize;
    return this.progress?.results.slice(Math.max(0, end - this.pageSize), end).reverse() ?? [];
  }
}
