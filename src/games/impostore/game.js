import { GameError } from '../../errors.js';
import { tidy } from '../../input.js';
import { ImpostorGame } from './base.js';
import { plain, reveals } from './match.js';
import { WORDS } from './words.js';

export const MAX_CLUE = 20;
const ONE_WORD = /^[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*$/u;

/** Impostore: a ogni turno si scrive una parola che tutti vedono. */
export class Impostore extends ImpostorGame {
  static INFO = { name: 'Impostore', tagline: 'Tutti sanno la parola. Quasi tutti', minPlayers: 3, maxPlayers: 20 };
  static WORDS = WORDS;

  constructor(room, settings) {
    super(room, settings);
    /** Le parole dette, in ordine: { id, text }, con text null se il tempo è scaduto. */
    this.said = [];
    this.typed = '';
  }

  clearBoard() {
    this.said = [];
    this.typed = '';
  }

  takeTurn(p, body, done) {
    const text = tidy(body.text);
    if (text.length > MAX_CLUE) throw new GameError(`Massimo ${MAX_CLUE} caratteri`);
    const problem = done && this.#problem(p.id, text);
    if (problem) throw new GameError(problem);
    this.typed = text;
  }

  #problem(id, text) {
    if (!text) return 'Scrivi una parola';
    if (!ONE_WORD.test(text)) return 'Una parola sola';
    if (this.said.some(s => s.text && plain(s.text) === plain(text))) return 'Questa parola è già stata detta';
    // Un impostore non va avvisato: saprebbe di averla indovinata.
    if (!this.isImpostor(id) && reveals(text, this.secret.word)) return 'Troppo facile: è quasi la parola segreta';
    return null;
  }

  closeTurn(id) {
    this.said.push({ id, text: this.#problem(id, this.typed) ? null : this.typed });
    this.typed = '';
  }

  autoTurn(p) {
    if (this.typed && !this.#problem(p.id, this.typed)) return;
    const source = this.isImpostor(p.id) ? WORDS[this.rnd.int(WORDS.length)] : this.secret;
    const free = source.clues.filter(text => !this.#problem(p.id, text));
    // In tanti le parole pronte finiscono: si pesca da altre.
    for (let k = 0; !free.length && k < 50; k++) {
      const { clues } = WORDS[this.rnd.int(WORDS.length)];
      const text = clues[this.rnd.int(clues.length)];
      if (!this.#problem(p.id, text)) free.push(text);
    }
    this.typed = free.length ? free[this.rnd.int(free.length)] : '';
  }

  boardView() {
    return { said: this.said.map(({ id, text }) => ({ name: this.nameOf(id), text })) };
  }

  turnView(mine, withDraft) {
    const v = { maxLength: MAX_CLUE };
    if (withDraft) v.draft = this.typed;
    return v;
  }
}
