/** Azione rifiutata: il messaggio è mostrato al giocatore. 409 vuol dire «non adesso». */
export class GameError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}
