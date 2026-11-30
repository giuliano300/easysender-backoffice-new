import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface CapChangeConfirmDialogData {
  label: string;
  municipality: string;
  province: string;
  oldCap: string;
  newCap: string;
}

@Component({
  selector: 'app-cap-change-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule],
  templateUrl: './cap-change-confirm-dialog.component.html',
  styleUrl: './cap-change-confirm-dialog.component.scss'
})
export class CapChangeConfirmDialogComponent {
  constructor(
    public readonly dialogRef: MatDialogRef<CapChangeConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public readonly data: CapChangeConfirmDialogData
  ) {}

  close(approved: boolean): void {
    this.dialogRef.close(approved);
  }
}
