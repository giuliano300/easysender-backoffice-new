import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface MunicipalityChangeConfirmDialogData {
  label: string;
  sourceMunicipality: string;
  sanitizedMunicipality: string;
  province: string;
  zipCode: string;
}

@Component({
  selector: 'app-municipality-change-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule],
  templateUrl: './municipality-change-confirm-dialog.component.html',
  styleUrl: '../cap-change-confirm/cap-change-confirm-dialog.component.scss'
})
export class MunicipalityChangeConfirmDialogComponent {
  constructor(
    public readonly dialogRef: MatDialogRef<MunicipalityChangeConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public readonly data: MunicipalityChangeConfirmDialogData
  ) {}

  close(approved: boolean): void { this.dialogRef.close(approved); }
}
