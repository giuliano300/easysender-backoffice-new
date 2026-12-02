import { Component } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface MunicipalityManualAddDialogResult {
  sourceMunicipality: string;
  sanitizedMunicipality: string;
  sourceZipCode: string;
  province: string;
}

@Component({
  selector: 'app-municipality-manual-add-dialog',
  standalone: true,
  imports: [NgIf, ReactiveFormsModule, MatDialogModule],
  templateUrl: './municipality-manual-add-dialog.component.html',
  styleUrl: './municipality-manual-add-dialog.component.scss'
})
export class MunicipalityManualAddDialogComponent {
  readonly form;

  constructor(
    fb: FormBuilder,
    private readonly dialogRef: MatDialogRef<MunicipalityManualAddDialogComponent>
  ) {
    this.form = fb.nonNullable.group({
      sourceMunicipality: ['', [Validators.required, Validators.maxLength(100)]],
      sanitizedMunicipality: ['', [Validators.required, Validators.maxLength(100)]],
      sourceZipCode: ['', [Validators.required, Validators.pattern(/^\d{5}$/)]],
      province: ['', [Validators.required, Validators.pattern(/^[A-Za-z]{2}$/)]]
    });
  }

  suggestSanitizedMunicipality(): void {
    if (this.form.controls.sanitizedMunicipality.value.trim()) return;
    const source = this.form.controls.sourceMunicipality.value.trim();
    const sanitized = source.normalize('NFD').replace(/[\u0300-\u036f]+/g, "'").normalize('NFC');
    this.form.controls.sanitizedMunicipality.setValue(sanitized);
  }

  cancel(): void {
    this.dialogRef.close();
  }

  confirm(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    this.dialogRef.close({
      sourceMunicipality: value.sourceMunicipality.trim(),
      sanitizedMunicipality: value.sanitizedMunicipality.trim(),
      sourceZipCode: value.sourceZipCode.trim(),
      province: value.province.trim().toUpperCase()
    } satisfies MunicipalityManualAddDialogResult);
  }
}
