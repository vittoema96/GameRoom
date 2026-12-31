import { GameError } from '../../errors.js';
import { parseSheet, SIZE } from '../../sheet.js';
import { ImpostorGame } from '../impostore/base.js';
import { WORDS } from './words.js';

export const MAX_STROKES = 3;
/** Numeri di un turno intero: basta per 30 secondi di disegno, e il quadro resta leggero da mandare a tutti. */
const MAX_NUMBERS = 6000;

const LABELS = { IMPOSTORS: 'Falsari', MISTAKES: 'Pittori eliminati per perdere', GUESS_SECONDS: "Per l'ultima occasione del falsario" };

/** Falso d'Autore: come Impostore, ma a ogni turno si aggiunge un dettaglio a un quadro solo, di tutti. */
export class Falso extends ImpostorGame {
  static INFO = { name: "Falso d'Autore", tagline: 'Un quadro, tanti pittori, qualche falso', minPlayers: 3 };
  static WORDS = WORDS;
  /** Le stesse impostazioni di Impostore, con i nomi di questo gioco. */
  static SETTINGS = Object.fromEntries(Object.entries(ImpostorGame.SETTINGS).map(([key, s]) => [key, { ...s, label: LABELS[key] ?? s.label }]));

  /** Disegnare prende un po' di più che scrivere una parola. */
  static QUICK = { ...ImpostorGame.QUICK, TURN_SECONDS: 10 };

  constructor(room, settings) {
    super(room, settings);
    /** I dettagli del quadro in corso: { id, piece }, con piece null se non ha disegnato niente. I tratti stanno in pieces. */
    this.marks = [];
    /** I quadri finiti: { word, winner, culprits, marks }. */
    this.gallery = [];
  }

  clearBoard() { this.marks = []; }

  closeBoard() {
    this.gallery.push({ word: this.secret.word, winner: this.winner, culprits: this.impostors.map(id => this.nameOf(id)), marks: this.#marksView() });
  }

  takeTurn(p, body, done) {
    let left = MAX_NUMBERS;
    const strokes = parseSheet(0, body.strokes).strokes.slice(0, MAX_STROKES).map(({ w, p: points }) => {
      const kept = points.slice(0, left);
      left -= kept.length;
      // Il colore è quello del giocatore, lo mette il telefono.
      return { c: 0, w, p: kept };
    }).filter(s => s.p.length);
    if (done && !strokes.length) throw new GameError('Aggiungi almeno un tratto');
    this.drafts.set(p.id, { strokes });
    // Gli altri lo vedono mentre nasce.
    this.changed();
  }

  closeTurn(id) {
    const sheet = this.drafts.get(id);
    let piece = null;
    if (sheet?.strokes.length) {
      piece = this.rnd.id();
      this.pieces.set(piece, sheet);
    }
    this.marks.push({ id, piece });
  }

  /** Uno scarabocchio a caso: un cerchio, un'onda o uno zig zag. */
  autoTurn(p) {
    if (this.drafts.get(p.id)?.strokes.length) return;
    const { rnd } = this;
    const [x, y] = [250 + rnd.int(500), 250 + rnd.int(500)];
    const r = 60 + rnd.int(140);
    const kind = rnd.int(3);
    const at = Array.from({ length: 25 }, (_, k) => {
      const t = k / 24;
      if (kind === 0) return [x + r * Math.cos(t * 2 * Math.PI), y + r * Math.sin(t * 2 * Math.PI)];
      if (kind === 1) return [x + r * 2 * (t - .5), y + r * .4 * Math.sin(t * 4 * Math.PI)];
      return [x + r * 2 * (t - .5), y + (k % 2 ? r * .4 : -r * .4)];
    });
    this.drafts.set(p.id, { strokes: [{ c: 0, w: 1, p: at.flat().map(n => Math.max(0, Math.min(SIZE, Math.round(n)))) }] });
  }

  #marksView() { return this.marks.map(({ id, piece }) => ({ name: this.nameOf(id), piece })); }

  boardView() { return { marks: this.#marksView() }; }

  turnView(mine, withDraft) {
    const strokes = this.drafts.get(this.turn)?.strokes ?? [];
    const v = { maxStrokes: MAX_STROKES, maxNumbers: MAX_NUMBERS };
    if (withDraft) v.draft = strokes;
    // Chi disegna ha già i suoi tratti sul telefono.
    if (!mine) v.live = strokes;
    return v;
  }

  finalView() { return { gallery: this.gallery }; }
}
