import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { rounded, STEP } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { QUESTIONS } from './questions.js';

/** Le quattro scommesse: il segno è la direzione, 2 vuol dire «molto». */
export const BETS = [-2, -1, 1, 2];
/** Punti di una partita per le percentuali scelte, tutte esatte. */
export const PICK_POOL = 2000;
/** I punti di una percentuale scalano fino a zero a questa distanza. */
export const PICK_RANGE = 30;
/** Punti di una partita indovinando sempre «molto»: si dividono tra i turni degli altri, così in tanti non pesano di più. */
export const BET_POOL = 4000;

/** Quando la lancetta si è fermata, dall'inizio del risultato: vedi LAND_MS e HEAD_START_MS nelle pagine. */
export const REVEAL_MS = 7000;

const MAX_ROUNDS = 5;
/** Fino a qui si è in pochi, e si fa qualche turno a testa in più. */
const FEW = 5;

/** Quanto valgono la percentuale esatta e una scommessa giusta, normale o «molto», con count giocatori e rounds turni a testa. */
export function stakesFor(count, rounds) {
  const one = Math.max(STEP, rounded(BET_POOL / 2 / (count - 1) / rounds));
  return { pick: rounded(PICK_POOL / rounds), bets: [one, 2 * one] };
}

/** Punti di chi ha scelto: in proporzione alla distanza, arrotondati a STEP. */
export function pickPoints(pick, answer, stake) {
  const distance = Math.abs(pick - answer);
  return Math.max(0, rounded((stake * (PICK_RANGE - distance)) / PICK_RANGE));
}

/** «Di più» è giusto anche quando era molto di più. Se la percentuale era esatta sbagliano tutti. */
export function betPoints(bet, pick, answer, much, stakes) {
  const distance = (answer - pick) * Math.sign(bet);
  if (Math.abs(bet) === 2) return distance >= much ? stakes[1] : 0;
  return distance > 0 ? stakes[0] : 0;
}

/** Una scommessa che non può essere giusta non si può fare: con 90, «Molto di più» sarebbe oltre 100. */
export function possible(bet, pick, much) {
  const room = bet > 0 ? 100 - pick : pick;
  return room >= (Math.abs(bet) === 2 ? much : 1);
}

/**
 * Più o Meno. Ogni turno: PICK (uno sceglie la percentuale), GUESS (gli altri scommettono se la risposta vera è più alta
 * o più bassa), RESULT. Si va avanti da soli finché ognuno ha scelto ROUNDS volte.
 */
export class PiuOMeno extends Game {
  static INFO = { name: 'Più o Meno', tagline: 'Indovina la percentuale', minPlayers: 2 };
  static POOL = QUESTIONS;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Turni a testa', '', 1, 1, 1, MAX_ROUNDS),
    MUCH: setting('Partita', '«Molto» vale da una distanza di', '', 5, 15, 5, 30),
    PICK_SECONDS: setting('Tempi', 'Per scegliere la percentuale', 's', 5, 30, 10, 120),
    GUESS_SECONDS: setting('Tempi', 'Per dire più o meno', 's', 5, 20, 5, 120),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 16, 11, 30),
  };

  static PHASES = [['PICK', 'Percentuale'], ['GUESS', 'Più o meno'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['GUESS'];
  static SHOWS = ['RESULT'];

  static lengths(n) {
    const few = n <= FEW;
    return { short: { ROUNDS: 1 }, medium: { ROUNDS: few ? 2 : 1 }, long: { ROUNDS: few ? 3 : 2 } };
  }

  static worth({ ROUNDS, MUCH }, n) {
    const { pick, bets } = stakesFor(Math.max(2, n), ROUNDS);
    return { pick, bet: bets[0], much: bets[1], gap: MUCH };
  }

  /** Nel risultato ci sono anche i 7 secondi della lancetta (REVEAL_MS). */
  static QUICK = { PICK_SECONDS: 8, GUESS_SECONDS: 6, RESULT_SECONDS: 11 };

  static estimateMs(s, n) {
    return 1000 * n * s.ROUNDS * (s.PICK_SECONDS + s.GUESS_SECONDS + s.RESULT_SECONDS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Id dei giocatori nell'ordine in cui scelgono, un turno dopo l'altro. */
    this.order = [];
    /** Si conta da 1. */
    this.turn = 0;
    this.question = null;
    this.picker = null;
    /** Percentuale scelta: null finché lo slider non è stato toccato. */
    this.pick = null;
    /** Chi ha scommesso cosa in questo turno, per id. */
    this.bets = {};
    this.points = {};
    /** Quanto valgono percentuali e scommesse: dipende da quanti si comincia. */
    this.stakes = null;
    /** Nome di chi non ha scelto in tempo nel turno appena saltato. */
    this.skipped = null;
  }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    // turn evita che un tocco in ritardo finisca nel turno successivo.
    const current = () => {
      if (integer(body.turn) !== this.turn) throw new GameError('Questo turno è già finito');
    };
    switch (body.type) {
      case 'pick': current(); return this.choosePick(p, integer(body.value), body.done === true);
      case 'bet': current(); return this.bet(p, integer(body.bet));
      default: return false;
    }
  }

  /** Senza done è una bozza: gli altri non la vedono, e vale se scade il tempo. */
  choosePick(p, value, done) {
    this.requirePhase('PICK');
    this.#requirePicker(p);
    if (value < 0 || value > 100) throw new GameError('Percentuale non valida', 400);
    this.pick = value;
    if (done) this.setDone(p, true);
  }

  bet(p, bet) {
    this.requirePhase('GUESS');
    if (p.id === this.picker) throw new GameError('In questo turno scommettono gli altri', 403);
    if (!BETS.includes(bet) || !possible(bet, this.pick, this.settings.MUCH)) throw new GameError('Scommessa non valida', 400);
    this.bets[p.id] = bet;
    this.changed();
    this.setDone(p, true);
  }

  #requirePicker(p) {
    if (p.id !== this.picker) throw new GameError('In questo turno sceglie un altro', 403);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    const once = shuffle(this.players.map(p => p.id), this.rnd);
    this.order = Array.from({ length: this.settings.ROUNDS }, () => once).flat();
    for (const p of this.players) this.points[p.id] = 0;
    this.stakes = stakesFor(this.players.length, this.settings.ROUNDS);
    this.#nextTurn();
  }

  advance() {
    switch (this.phase) {
      case 'PICK':
        if (this.pick === null) {
          this.skipped = this.nameOf(this.picker);
          this.event(`${this.skipped} non ha scelto: turno saltato`);
          this.#nextTurn();
        } else {
          this.skipped = null;
          this.enter('GUESS', this.settings.GUESS_SECONDS * 1000);
          this.#find(this.picker).game.done = true;
        }
        break;
      case 'GUESS':
        this.#score();
        this.enter('RESULT', this.settings.RESULT_SECONDS * 1000, REVEAL_MS);
        break;
      case 'RESULT':
        this.#nextTurn();
        break;
    }
  }

  #find(id) { return this.players.find(p => p.id === id); }

  #nextTurn() {
    // Chi è uscito perde il turno; chi è senza connessione lo cede al primo collegato e sceglie dopo.
    const left = this.order.slice(this.turn).filter(id => !this.#find(id).left);
    if (!left.length) {
      this.order.length = this.turn;
      this.finish();
      return;
    }
    const ready = Math.max(0, left.findIndex(id => this.#find(id).connected));
    const [picker] = left.splice(ready, 1);
    this.order = [...this.order.slice(0, this.turn), picker, ...left];
    this.picker = picker;
    this.turn++;
    this.question = this.pickFresh();
    this.pick = null;
    this.bets = {};
    this.enter('PICK', this.settings.PICK_SECONDS * 1000);
    // Qui lavora uno solo: gli altri non sono in ritardo.
    for (const p of this.players) p.game.done = p.id !== this.picker;
  }

  #score() {
    const { answer } = QUESTIONS[this.question];
    const gain = (id, points) => { this.points[id] += points; };
    gain(this.picker, pickPoints(this.pick, answer, this.stakes.pick));
    for (const [id, bet] of Object.entries(this.bets)) gain(id, betPoints(bet, this.pick, answer, this.settings.MUCH, this.stakes.bets));
    this.event(`Risposta ${answer}%, ${this.nameOf(this.picker)} ha detto ${this.pick}%`);
  }

  /** Mentre uno sceglie si aspetta solo lui, anche se perde un attimo la connessione. */
  advanceIfAllDone() {
    if (this.phase !== 'PICK') {
      super.advanceIfAllDone();
      return;
    }
    const picker = this.#find(this.picker);
    if (!this.paused && (picker.game.done || picker.left)) {
      if (!picker.game.done) this.pick = null;
      this.advance();
    }
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    const { answer } = QUESTIONS[this.question];
    if (this.phase === 'PICK' && p.id === this.picker) {
      this.pick ??= Math.max(0, Math.min(100, answer + this.rnd.jitter(35)));
    } else if (this.phase === 'GUESS' && p.id !== this.picker) {
      const allowed = BETS.filter(bet => possible(bet, this.pick, this.settings.MUCH));
      this.bets[p.id] ??= allowed[this.rnd.int(allowed.length)];
    }
  }

  /** Le fasi si ripetono a ogni turno: sono passate solo nell'ultimo. */
  passed(target) {
    return super.passed(target) && this.turn === this.order.length;
  }

  // ---------------------------------------------------------------- viste

  phaseView(me, withDrafts) {
    const v = this.screenPhase();
    if (this.phase === 'PICK' && withDrafts && me.id === this.picker) v.draft = this.pick;
    if (this.phase === 'GUESS') v.myBet = this.bets[me.id] ?? null;
    return v;
  }

  screenPhase() {
    if (this.phase === 'FINAL') return {};
    const { topic, text, about, source } = QUESTIONS[this.question];
    const v = {
      turn: this.turn, turns: this.order.length, picker: this.picker, pickerName: this.nameOf(this.picker), topic, question: text, about, source,
      much: this.settings.MUCH,
      /** Il giro in corso: in ognuno scelgono tutti una volta. */
      lap: this.order.slice(0, this.turn).filter(id => id === this.picker).length, laps: this.settings.ROUNDS,
    };
    if (this.phase === 'PICK') return Object.assign(v, { skipped: this.skipped });
    v.pick = this.pick;
    if (this.phase === 'GUESS') {
      v.stakes = this.stakes.bets;
      v.blocked = BETS.filter(bet => !possible(bet, this.pick, this.settings.MUCH));
      return v;
    }
    return Object.assign(v, this.#outcome());
  }

  #outcome() {
    const { answer } = QUESTIONS[this.question];
    const { MUCH } = this.settings;
    return {
      answer,
      pickPoints: pickPoints(this.pick, answer, this.stakes.pick),
      bets: BETS.map(bet => ({
        bet,
        points: betPoints(bet, this.pick, answer, MUCH, this.stakes.bets),
        players: Object.keys(this.bets).filter(id => this.bets[id] === bet).map(id => ({ id, name: this.nameOf(id) })),
      })),
    };
  }

  debugView() {
    const q = QUESTIONS[this.question];
    return { turn: this.turn, turns: this.order.length, picker: this.nameOf(this.picker), pick: this.pick, question: q?.text, answer: q?.answer };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], bet: this.bets[p.id] ?? null };
  }
}
