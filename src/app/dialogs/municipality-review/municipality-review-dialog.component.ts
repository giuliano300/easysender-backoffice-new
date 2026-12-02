import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIf } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MunicipalitySanitizationReview } from '../../interfaces/municipality-sanitizations';

export interface MunicipalityReviewDialogResult {
  status: 'correct' | 'incorrect';
  note: string | null;
}

@Component({
  selector: 'app-municipality-review-dialog',
  standalone: true,
  imports: [NgIf, FormsModule, MatDialogModule],
  templateUrl: './municipality-review-dialog.component.html',
  styleUrl: './municipality-review-dialog.component.scss'
})
export class MunicipalityReviewDialogComponent {
  note = '';
  error = '';

  constructor(
    private readonly dialogRef: MatDialogRef<MunicipalityReviewDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public readonly data: MunicipalitySanitizationReview
  ) {
    this.note = data.reviewNote || '';
  }

  cancel(): void { this.dialogRef.close(); }

  evaluate(status: 'correct' | 'incorrect'): void {
    const note = this.note.trim();
    if (status === 'incorrect' && !note) {
      this.error = 'Per una correzione errata è obbligatorio indicare il motivo.';
      return;
    }
    this.dialogRef.close({ status, note: note || null } satisfies MunicipalityReviewDialogResult);
  }
}
