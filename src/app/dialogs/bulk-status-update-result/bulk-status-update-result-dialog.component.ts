import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

export interface BulkStatusUpdateResult {
  id: number;
  product: string;
  recipient: string;
  status: 'pending' | 'processing' | 'success' | 'error';
  message: string;
}

export interface BulkStatusUpdateDialogData {
  processing: boolean;
  results: BulkStatusUpdateResult[];
}

@Component({
  selector: 'app-bulk-status-update-result-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule],
  templateUrl: './bulk-status-update-result-dialog.component.html',
  styleUrl: './bulk-status-update-result-dialog.component.scss'
})
export class BulkStatusUpdateResultDialogComponent {
  constructor(
    @Inject(MAT_DIALOG_DATA) public readonly data: BulkStatusUpdateDialogData,
    private readonly dialogRef: MatDialogRef<BulkStatusUpdateResultDialogComponent>
  ) {}

  get successfulCount(): number {
    return this.data.results.filter(result => result.status === 'success').length;
  }

  get failedCount(): number {
    return this.data.results.filter(result => result.status === 'error').length;
  }

  get completedCount(): number {
    return this.successfulCount + this.failedCount;
  }

  formatMessage(message: string): string {
    let formatted = message || '';
    for (let index = 0; index < 3; index++) {
      formatted = formatted
        .replace(/&amp;/gi, '&')
        .replace(/&lt;br\s*\/?&gt;/gi, '\n')
        .replace(/&#0*60;br\s*\/?&#0*62;/gi, '\n')
        .replace(/&#x0*3c;br\s*\/?&#x0*3e;/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n');
    }
    return formatted.trim();
  }

  close(): void {
    if (this.data.processing) return;
    this.dialogRef.close();
  }
}
