import { GameError } from '../../errors.js';
import { integer } from '../../input.js';
import { Stakes, winnings } from '../../stakes.js';

/** Le lastre di ogni fila: se ne rompe una, che si decide solo quando hanno scelto tutti. */
export const PLATES = 3;
/** Per quanto si moltiplica la puntata dopo ogni salto. Dopo l'ultimo si è dall'altra parte. */
export const PAYS = [1.5, 2.5, 4];

const JUMP_MS = 16_000;
/** Si salta, le lastre tremano e una si rompe: i tempi stanno in public/games/lastre/bridge.js. */
export const REVEAL_MS = 5600;
const LOOK_MS = 4000;
const END_REVEAL_MS = 1500;
const END_LOOK_MS = 12_000;
const EMPTY_LOOK_MS = 5000;

/**
 * Lastre di Vetro. BET: si punta o si salta. JUMP: ognuno sceglie in segreto una lastra, o dal secondo salto si ferma e incassa. FALL:
 * si vede chi è dove, e una lastra si rompe. Dopo tre salti, o quando non resta nessuno, END.
 */
export class Lastre extends Stakes {
  static INFO = { name: 'Lastre di Vetro', tagline: 'Un salto ancora, o ti fermi e incassi?', minPlayers: 1, closing: true };

  static PHASES = [['BET', 'Puntate'], ['JUMP', 'Salto'], ['FALL', null], ['END', 'Risultati'], ['FINAL', 'Fine']];
  static TOGETHER = ['BET', 'JUMP'];
  static SHOWS = ['FALL', 'END'];
  /** In tre salti si può quadruplicare e spesso si cade: si rischia meno che alla ruota. */
  static SHARE = 6;

  static estimateMs(s, n, quick) {
    return quick ? 10_000 + PAYS.length * (5000 + REVEAL_MS + 1500) + END_REVEAL_MS + 4000
      : this.BET_MS + PAYS.length * (JUMP_MS + REVEAL_MS + LOOK_MS) + END_REVEAL_MS + END_LOOK_MS;
  }

  constructor(room, settings) {
    super(room, settings);
    /** Le file già saltate: { broken, picks }, con la lastra di ognuno per id. */
    this.rows = [];
    /** Chi è ancora sul ponte, per id. */
    this.walking = [];
    /** La scelta di questo salto, per id: il numero della lastra, o null se ci si ferma. */
    this.choices = {};
    /** Com'è andata a chi non è più sul ponte, per id: { fell, jumps }, con i salti riusciti. */
    this.ends = {};
  }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    switch (body.type) {
      case 'jump': return this.choose(p, integer(body.plate));
      case 'halt': return this.choose(p, null);
      default: return super.play(p, body);
    }
  }

  /** Finché non hanno deciso tutti si può cambiare. */
  choose(p, plate) {
    this.requirePhase('JUMP');
    if (!this.walking.includes(p.id)) throw new GameError('Non sei sul ponte', 400);
    if (plate === null ? !this.rows.length : plate < 0 || plate >= PLATES) throw new GameError('Scelta non valida', 400);
    this.choices[p.id] = plate;
    this.changed();
    this.setDone(p, true);
  }

  // ---------------------------------------------------------------- fasi

  advance() {
    if (this.phase === 'BET') {
      if (this.closeBets()) {
        this.walking = this.bettors.map(p => p.id);
        this.#jump();
      } else this.#end();
    } else if (this.phase === 'JUMP') this.#fall();
    else if (this.phase === 'FALL') {
      if (this.walking.length && this.rows.length < PAYS.length) this.#jump();
      else this.#end();
    } else this.finish();
  }

  #jump() {
    this.choices = {};
    this.enter('JUMP', JUMP_MS);
    this.awaitOnly(id => this.walking.includes(id));
  }

  #fall() {
    // La puntata è già confermata, quindi il primo salto si fa comunque; dopo, chi non decide si ferma con quello che ha.
    for (const id of this.walking) this.choices[id] ??= this.rows.length ? null : this.rnd.int(PLATES);
    for (const id of this.walking.filter(id => this.choices[id] === null)) this.#leave(id, false);
    if (!this.walking.length) {
      this.#end();
      return;
    }
    const broken = this.rnd.int(PLATES);
    const picks = Object.fromEntries(this.walking.map(id => [id, this.choices[id]]));
    for (const id of this.walking.filter(id => picks[id] === broken)) this.#leave(id, true);
    this.rows.push({ broken, picks });
    this.enter('FALL', REVEAL_MS + LOOK_MS, REVEAL_MS);
  }

  #leave(id, fell) {
    this.walking = this.walking.filter(x => x !== id);
    this.ends[id] = { fell, jumps: this.rows.length };
    this.points[id] = winnings(this.bets[id], this.#times(id));
  }

  /** Per quanto si moltiplica la puntata di chi non è più sul ponte. */
  #times(id) {
    const { fell, jumps } = this.ends[id];
    return fell ? 0 : PAYS[jumps - 1] ?? 1;
  }

  #end() {
    this.settle();
    const any = Object.keys(this.ends).length > 0;
    this.enter('END', END_REVEAL_MS + (any ? END_LOOK_MS : EMPTY_LOOK_MS), END_REVEAL_MS);
  }

  /** Chi è ancora sul ponte incassa per i salti già riusciti. */
  settle() { for (const id of this.walking) this.#leave(id, false); }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'BET') this.bets[p.id] ??= this.botBet(p.id);
    if (this.phase === 'JUMP' && this.walking.includes(p.id) && this.choices[p.id] === undefined) {
      this.choices[p.id] = this.rows.length && !this.rnd.int(3) ? null : this.rnd.int(PLATES);
    }
  }

  // ---------------------------------------------------------------- viste

  phaseView(me) {
    if (this.phase === 'BET') return this.betView(me);
    const v = this.screenPhase();
    // undefined sparisce dal messaggio: vuol dire che non ha ancora scelto.
    return this.phase === 'JUMP' ? Object.assign(v, { choice: this.choices[me.id] }) : v;
  }

  /** Il ponte lo vedono tutti; le scelte del salto in corso no. */
  screenPhase() {
    if (this.phase === 'BET' || this.over) return {};
    if (this.phase === 'END') {
      return {
        results: Object.keys(this.ends).map(id => ({ id, name: this.nameOf(id), bet: this.bets[id], times: this.#times(id), gain: this.points[id], ...this.ends[id] }))
          .sort((a, b) => b.gain - a.gain),
      };
    }
    return {
      pays: PAYS,
      plates: PLATES,
      rows: this.rows.map(({ broken, picks }) => ({ broken, picks: Object.entries(picks).map(([id, plate]) => ({ id, name: this.nameOf(id), plate })) })),
      people: this.bettors.map(({ id }) => ({ id, name: this.nameOf(id), bet: this.bets[id], end: this.ends[id] ?? null, gain: this.points[id] })),
    };
  }

  debugPlayer(p) { return { bet: this.bets[p.id] ?? null, choice: this.choices[p.id], points: this.points[p.id] }; }
}
