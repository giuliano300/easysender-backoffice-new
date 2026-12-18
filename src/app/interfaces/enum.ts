export enum CurrentState {
  inAttesa = 0,
  presaInCarico = 1,
  inlavorazione = 2,

  // STATI TEMPORANEI
  accettatoOnline = 9,
  documentoValidato = 11,

  // ERRORI
  erroreSubmit = 5,
  erroreValidazione = 6,
  erroreConfirm = 7,
  erroreGenerico = 100
}

export enum ProductTypes{
  Rol = 1,
  lol = 2,
  tol = 3,
  mol = 4, 
  col4 = 5,
  agolB = 6, 
  vol = 7,
  col1 = 8,
  agolM = 9
}

export enum Options
{
  hidePrice = 1,
  rr = 2,
  Ged = 3,
  GedPoste = 4
}

export enum UserTypes
{
    Administrator = 1,
    Visualizzatore = 2,
    Inseritore = 3
}

export enum MassiveActions
{
    AssignCodeMOLCOL = 0,
    SaveAndSend = 1,
    MarkAsSent = 2,
    ReassignState = 3,
    UpdateStatus = 4,
}

export const MassiveActionsLabel: Record<MassiveActions, string> = {
    [MassiveActions.AssignCodeMOLCOL]: 'Assegna codice MOL/COL',
    [MassiveActions.SaveAndSend]: 'Salva e invia',
    [MassiveActions.MarkAsSent]: 'Segna come inviato',
    [MassiveActions.ReassignState]: 'Sposta in uno stato',
    [MassiveActions.UpdateStatus]: 'Aggiorna stato spedizioni'
};
