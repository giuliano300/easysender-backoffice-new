import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { UtilsService } from '../../services/utils.service';
import { Sends } from '../../interfaces/Sends';
import { NgFor, NgIf } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RecipientService } from '../../services/recipient.service';
import { UpdateRecipient } from '../../interfaces/UpdateRecipient';
import { ProductTypes } from '../../interfaces/enum';
import { CapUpdatesService } from '../../services/cap-updates.service';
import { EvaluateOperatorCapChange } from '../../interfaces/cap-updates';
import { forkJoin } from 'rxjs';
import { CapChangeConfirmDialogComponent } from '../cap-change-confirm/cap-change-confirm-dialog.component';
import { MunicipalitySanitizationsService } from '../../services/municipality-sanitizations.service';
import { EvaluateMunicipalitySanitization } from '../../interfaces/municipality-sanitizations';
import { MunicipalityChangeConfirmDialogComponent } from '../municipality-change-confirm/municipality-change-confirm-dialog.component';

@Component({
  selector: 'app-send-dialog',
  imports: [MatDialogModule, NgIf, NgFor, ReactiveFormsModule],
  templateUrl: './send-update-dialog.component.html',
  styleUrl: './send-update-dialog.component.scss'
})
export class SendUpdateDialogComponent {
  
  form!: FormGroup;

  selectedFile: File | null = null;

  saving = false;
  saveError = '';

  attachedFile?: string | null;

  productTypes = Object.entries(ProductTypes)
    .filter(([, value]) => typeof value === 'number')
    .map(([name, value]) => ({ id: value as number, name: name.toUpperCase() }));

  fieldLabels: { [key: string]: string } = {
    zipCodeSender: 'CAP',
    citySender: 'Città',
    provinceSender: 'Provincia',
    stateSender: 'Stato',
    zipCodeSenderAR: 'CAP',
    citySenderAR: 'Città',
    provinceSenderAR: 'Provincia',
    stateSenderAR: 'Stato',
    zipCode: 'CAP',
    city: 'Città',
    province: 'Provincia',
    state: 'Stato'
  };

  fieldIcons: { [key: string]: string } = {
    zipCodeSender: 'code',
    citySender: 'map-pin',
    provinceSender: 'map',
    stateSender: 'flag',    
    zipCodeSenderAR: 'code',
    citySenderAR: 'map-pin',
    provinceSenderAR: 'map',
    stateSenderAR: 'flag',
    zipCode: 'code',
    city: 'map-pin',
    province: 'map',
    state: 'flag'

  };  

  constructor(
    public dialogRef: MatDialogRef<SendUpdateDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    public utils: UtilsService,
    private fb: FormBuilder,
    private recipientService: RecipientService,
    private capUpdates: CapUpdatesService,
    private municipalitySanitizations: MunicipalitySanitizationsService,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      id: [{value: this.data?.id || '',  disabled: true}],
      insertDate: [{value: this.data?.insertDate || '',  disabled: true}],
      userComplete: [{value: this.data?.userComplete || '',  disabled: true}],
      senderComplete: [{value: this.data?.senderComplete || '',  disabled: true}],
      recipient: [this.data?.recipient || '', Validators.required],
      codice: [this.data?.codice || ''],
      requestId: [{value: this.data?.requestId || '',  disabled: true}],
      currentState: [{value: this.data?.currentState || '',  disabled: true}],
      stato: [{value: this.data?.stato || '',  disabled: true}],
      productType: [this.data?.productType ?? null, Validators.required],

      sender: [this.data?.sender || '', Validators.required],
      complementNameSender: [this.data?.complementNameSender || ''],
      complementAddressSender: [this.data?.complementAddressSender || ''],
      addressSender: [this.data?.addressSender || '', Validators.required],
      zipCodeSender: [this.data?.zipCodeSender || '', Validators.required],
      citySender: [this.data?.citySender || '', Validators.required],
      provinceSender: [this.data?.provinceSender || '', Validators.required],
      stateSender: [this.data?.stateSender || '', Validators.required],

      senderAR: [this.data?.senderAR || ''],
      addressSenderAR: [this.data?.addressSenderAR || ''],
      complementNameSenderAR: [this.data?.complementNameSenderAR || ''],
      complementAddressSenderAR: [this.data?.complementAddressSenderAR || ''],
      zipCodeSenderAR: [this.data?.zipCodeSenderAR || ''],
      citySenderAR: [this.data?.citySenderAR || ''],
      provinceSenderAR: [this.data?.provinceSenderAR || ''],
      stateSenderAR: [this.data?.stateSenderAR || ''],

      complementName: [this.data?.complementName || ''],
      address: [this.data?.address || '', Validators.required],
      complementAddress: [this.data?.complementAddress || ''],
      zipCode: [this.data?.zipCode || '', Validators.required],
      city: [this.data?.city || '', Validators.required],
      province: [this.data?.province || '', Validators.required],
      state: [this.data?.state || '', Validators.required],
      fileName: [{value: this.data?.fileName || '',  disabled: true}],

      bulletinNumeroContoCorrente: [this.data?.bulletin?.numeroContoCorrente || ''],
      bulletinIntestatoA: [this.data?.bulletin?.intestatoA || ''],
      bulletinImportoEuro: [this.data?.bulletin?.importoEuro || ''],
      bulletinEseguitoDaNominativo: [this.data?.bulletin?.eseguitoDaNominativo || ''],
      bulletinEseguitoDaIndirizzo: [this.data?.bulletin?.eseguitoDaIndirizzo || ''],
      bulletinEseguitoDaLocalita: [this.data?.bulletin?.eseguitoDaLocalita || ''],
      bulletinEseguitoDaCap: [this.data?.bulletin?.eseguitoDaCap || ''],
      bulletinCodiceCliente: [this.data?.bulletin?.codiceCliente || ''],
      bulletinAnnoDiRiferimento: [this.data?.bulletin?.annoDiRiferimento || ''],
      bulletinIban: [this.data?.bulletin?.iban || ''],
      bulletinCausale: [this.data?.bulletin?.causale || '']
    });

    this.attachedFile = this.data.attacchedFile;
  }

  onCancel(): void {
    this.dialogRef.close(false); // L'utente ha annullato
  }

  onSave(){
    if (this.form.invalid) {
        console.warn('Form non valido', this.form.errors);
        this.form.markAllAsTouched(); // evidenzia gli errori nei campi
        return;
      }

    this.saving = true;

    // Estrarre i valori del form e mappare sull’interfaccia
      const raw = this.form.getRawValue();
      const recipientUpdate: UpdateRecipient = {
        id: raw.id,
        productType: Number(raw.productType),
        recipient: raw.recipient,

        sender: raw.sender,
        complementNameSender: raw.complementNameSender,
        addressSender: raw.addressSender,
        complementAddressSender: raw.complementAddressSender,
        zipCodeSender: raw.zipCodeSender,
        citySender: raw.citySender,
        provinceSender: raw.provinceSender,
        stateSender: raw.stateSender,

        senderAR: raw.senderAR,
        complementNameSenderAR: raw.complementNameSenderAR,
        addressSenderAR: raw.addressSenderAR,
        complementAddressSenderAR: raw.complementAddressSenderAR,
        zipCodeSenderAR: raw.zipCodeSenderAR,
        citySenderAR: raw.citySenderAR,
        provinceSenderAR: raw.provinceSenderAR,
        stateSenderAR: raw.stateSenderAR,

        complementName: raw.complementName,
        address: raw.address,
        complementAddress: raw.complementAddress,
        zipCode: raw.zipCode,
        city: raw.city,
        province: raw.province,
        state: raw.state,
        fileName: raw.fileName,
        attachedFile: this.attachedFile!,
        bulletin: this.hasBulletin() ? {
          id: this.data?.bulletin?.id,
          numeroContoCorrente: raw.bulletinNumeroContoCorrente,
          intestatoA: raw.bulletinIntestatoA,
          importoEuro: raw.bulletinImportoEuro,
          eseguitoDaNominativo: raw.bulletinEseguitoDaNominativo,
          eseguitoDaIndirizzo: raw.bulletinEseguitoDaIndirizzo,
          eseguitoDaLocalita: raw.bulletinEseguitoDaLocalita,
          eseguitoDaCap: raw.bulletinEseguitoDaCap,
          codiceCliente: raw.bulletinCodiceCliente,
          annoDiRiferimento: raw.bulletinAnnoDiRiferimento,
          iban: raw.bulletinIban,
          causale: raw.bulletinCausale
        } : null
      };

      this.evaluateMunicipalityChanges(raw, recipientUpdate);
  }

  private evaluateMunicipalityChanges(raw: any, recipientUpdate: UpdateRecipient): void {
    const candidates: EvaluateMunicipalitySanitization[] = [
      { sourceMunicipality: this.data?.city, sanitizedMunicipality: raw.city, province: raw.province, sourceZipCode: this.data?.zipCode, zipCode: raw.zipCode, context: `Spedizione ${raw.id} - destinatario` },
      { sourceMunicipality: this.data?.citySender, sanitizedMunicipality: raw.citySender, province: raw.provinceSender, sourceZipCode: this.data?.zipCodeSender, zipCode: raw.zipCodeSender, context: `Spedizione ${raw.id} - mittente` },
      { sourceMunicipality: this.data?.citySenderAR, sanitizedMunicipality: raw.citySenderAR, province: raw.provinceSenderAR, sourceZipCode: this.data?.zipCodeSenderAR, zipCode: raw.zipCodeSenderAR, context: `Spedizione ${raw.id} - mittente AR` }
    ].filter(change => !!change.sourceMunicipality && !!change.sanitizedMunicipality && !!change.province
      && /^\d{5}$/.test(change.sourceZipCode || '') && /^\d{5}$/.test(change.zipCode || '')
      && this.normalizeMunicipality(change.sourceMunicipality) !== this.normalizeMunicipality(change.sanitizedMunicipality));

    if (!candidates.length) {
      this.evaluateCapChanges(raw, recipientUpdate);
      return;
    }

    forkJoin(candidates.map(change => this.municipalitySanitizations.evaluate(change))).subscribe({
      next: evaluations => {
        const pending = candidates.filter((_, index) => evaluations[index].requiresConfirmation);
        this.confirmMunicipalityCandidates(pending, raw, recipientUpdate);
      },
      error: () => this.municipalityCheckFailed()
    });
  }

  private confirmMunicipalityCandidates(
    candidates: EvaluateMunicipalitySanitization[],
    raw: any,
    recipientUpdate: UpdateRecipient,
    index = 0,
    approved: EvaluateMunicipalitySanitization[] = []
  ): void {
    if (index >= candidates.length) {
      this.processApprovedMunicipalityChanges(approved, raw, recipientUpdate);
      return;
    }

    const change = candidates[index];
    this.dialog.open(MunicipalityChangeConfirmDialogComponent, {
      width: '520px',
      maxWidth: 'calc(100vw - 28px)',
      disableClose: true,
      panelClass: 'cap-change-confirm-dialog',
      data: {
        label: change.context?.includes('mittente AR') ? 'Mittente AR' : change.context?.includes('mittente') ? 'Mittente' : 'Destinatario',
        sourceMunicipality: change.sourceMunicipality,
        sanitizedMunicipality: change.sanitizedMunicipality,
        province: change.province,
        zipCode: change.zipCode
      }
    }).afterClosed().subscribe(result => {
      if (result === true) approved.push(change);
      this.confirmMunicipalityCandidates(candidates, raw, recipientUpdate, index + 1, approved);
    });
  }

  private processApprovedMunicipalityChanges(
    approved: EvaluateMunicipalitySanitization[],
    raw: any,
    recipientUpdate: UpdateRecipient
  ): void {
    if (!approved.length) {
      this.evaluateCapChanges(raw, recipientUpdate);
      return;
    }

    forkJoin(approved.map(change => this.municipalitySanitizations.apply(change))).subscribe({
      complete: () => this.evaluateCapChanges(raw, recipientUpdate),
      error: () => this.municipalityCheckFailed()
    });
  }

  private municipalityCheckFailed(): void {
    this.saving = false;
    this.saveError = 'Impossibile verificare la bonifica del comune con il backend. La spedizione non è stata salvata.';
  }

  private normalizeMunicipality(value: string): string {
    return (value || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('it-IT');
  }

  private evaluateCapChanges(raw: any, recipientUpdate: UpdateRecipient): void {
    const candidates: EvaluateOperatorCapChange[] = [
      { municipality: raw.city, province: raw.province, oldCap: this.data?.zipCode, newCap: raw.zipCode, context: `Spedizione ${raw.id} - destinatario` },
      { municipality: raw.citySender, province: raw.provinceSender, oldCap: this.data?.zipCodeSender, newCap: raw.zipCodeSender, context: `Spedizione ${raw.id} - mittente` },
      { municipality: raw.citySenderAR, province: raw.provinceSenderAR, oldCap: this.data?.zipCodeSenderAR, newCap: raw.zipCodeSenderAR, context: `Spedizione ${raw.id} - mittente AR` }
    ].filter(change => !!change.municipality && !!change.province && /^\d{5}$/.test(change.newCap || '') && change.oldCap !== change.newCap);

    if (!candidates.length) {
      this.saveRecipient(recipientUpdate);
      return;
    }

    forkJoin(candidates.map(change => this.capUpdates.validateOperatorChange(change))).subscribe({
      next: validations => {
        const invalid = validations.find(result => !result.isValid);
        if (invalid) {
          this.capCheckFailed(invalid.error || 'Il CAP inserito non può essere utilizzato.');
          return;
        }
        this.confirmCapCandidates(candidates, recipientUpdate);
      },
      error: () => this.capCheckFailed()
    });
  }

  private confirmCapCandidates(candidates: EvaluateOperatorCapChange[], recipientUpdate: UpdateRecipient, index = 0, approved: EvaluateOperatorCapChange[] = []): void {
    if (index >= candidates.length) {
      this.processApprovedCapChanges(approved, recipientUpdate);
      return;
    }
    const change = candidates[index];
    this.dialog.open(CapChangeConfirmDialogComponent, {
      width: '520px',
      maxWidth: 'calc(100vw - 28px)',
      disableClose: true,
      panelClass: 'cap-change-confirm-dialog',
      data: {
        label: change.context?.includes('mittente AR') ? 'Mittente AR' : change.context?.includes('mittente') ? 'Mittente' : 'Destinatario',
        municipality: change.municipality,
        province: change.province,
        oldCap: change.oldCap || '',
        newCap: change.newCap
      }
    }).afterClosed().subscribe(result => {
      if (result === true) approved.push(change);
      this.confirmCapCandidates(candidates, recipientUpdate, index + 1, approved);
    });
  }

  private processApprovedCapChanges(approvedCandidates: EvaluateOperatorCapChange[], recipientUpdate: UpdateRecipient): void {
    if (!approvedCandidates.length) {
      this.saveRecipient(recipientUpdate);
      return;
    }
    forkJoin(approvedCandidates.map(change => this.capUpdates.evaluateOperatorChange(change))).subscribe({
      next: results => {
        const confirmations = results
          .filter(proposal => proposal.requiresConfirmation && !!proposal.proposalId)
          .map(proposal => this.capUpdates.confirmOperatorProposal(proposal.proposalId!, true));
        if (!confirmations.length) {
          this.saveRecipient(recipientUpdate);
          return;
        }
        forkJoin(confirmations).subscribe({
          complete: () => this.saveRecipient(recipientUpdate),
          error: () => this.capCheckFailed()
        });
      },
      error: () => this.capCheckFailed()
    });
  }

  private capCheckFailed(message?: string): void {
    this.saving = false;
    this.saveError = message || 'Impossibile verificare la modifica CAP con il backend. La spedizione non è stata salvata: riprova quando il servizio è disponibile.';
  }

  private saveRecipient(recipientUpdate: UpdateRecipient): void {
      this.recipientService.UpdateAndResend(recipientUpdate).subscribe({
        next: (response) => {
          if (!response) {
            this.saving = false;
            this.saveError = 'Modifica non eseguita. Verifica lo stato della spedizione prima di riprovare.';
            return;
          }
          console.log('Salvataggio riuscito:', response);
          this.dialogRef.close(true);
        },
        error: (error) => {
          console.error('Errore durante il salvataggio:', error);
          this.saving = false;
          this.saveError = 'Impossibile salvare la spedizione. Riprova dopo aver verificato lo stato.';
        }
      });
  }

  downloadFile(element: Sends, type: string) {
    const encoder = new TextEncoder();
    let file = element.attacchedFile;
    if(type == "fileConvertito")
      file = encoder.encode(element.pathFile);
    
  if (!file || !file) return;

    const link = document.createElement('a');
    link.href = `data:application/pdf;base64,${file}`;
    link.download = element.fileName;
    link.click();
  }


  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
      console.log('File selezionato:', this.selectedFile);
      // Se vuoi aggiornare il form:
      // Leggi il file come base64
      const reader = new FileReader();
      reader.readAsDataURL(this.selectedFile);
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1]; // rimuove il prefisso data:mime
        // Aggiorna il form: nome file + contenuto base64
        this.form.patchValue({
          fileName: this.selectedFile!.name,
        });    
        this.attachedFile = base64String;
      }
    }
  }

  hasBulletin(): boolean {
    return this.data?.haveBulletins === true || !!this.data?.bulletin;
  }

  get visibleCapChanges(): { label: string; municipality: string; oldCap: string; newCap: string }[] {
    if (!this.form) return [];
    const value = this.form.getRawValue();
    return [
      { label: 'Destinatario', municipality: value.city, oldCap: this.data?.zipCode || '', newCap: value.zipCode || '' },
      { label: 'Mittente', municipality: value.citySender, oldCap: this.data?.zipCodeSender || '', newCap: value.zipCodeSender || '' },
      { label: 'Mittente AR', municipality: value.citySenderAR, oldCap: this.data?.zipCodeSenderAR || '', newCap: value.zipCodeSenderAR || '' }
    ].filter(change => /^\d{5}$/.test(change.newCap) && change.oldCap !== change.newCap);
  }

  private base64ToUint8Array(base64: string): Uint8Array {
    const binaryString = atob(base64); // decode base64
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
  }
}
