import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { setting } from '../../settings.js';
import { QUESTIONS } from './questions.js';

export const MAX_GUESS = 999_999_999_999;
/** Punti in palio a domanda per l'ordine, e altrettanti per la distanza, in una partita di rounds domande. */
export const stakeFor = rounds => tens(MAX_POINTS / 2 / rounds);
/** Quanto dura la rivelazione sulla barra, prima del tempo per guardare il risultato. */
export const COUNT_MS = 8000;

/** Punti per la distanza: tutti solo se è esatta, a scalare fino a zero quando si sbaglia di quanto vale la risposta (il doppio, o zero). */
export function closePoints(guess, answer, stake) {
  if (guess === answer) return stake;
  return Math.max(0, Math.min(stake - 10, tens(stake * (1 - Math.abs(guess - answer) / answer))));
}

/** Punti per l'ordine: tutti alla stima più vicina, a scalare in parti uguali fino a zero per l'ultimo dei players posti. place parte da 0. Da soli non c'è un ordine. */
export const orderPoints = (place, players, stake) => (players > 1 ? tens((stake * (players - 1 - place)) / (players - 1)) : 0);

/** Stime. Ogni domanda: GUESS (tutti scrivono un numero in segreto) e RESULT. */
export class Stime extends Game {
  static INFO = { name: 'Stime', tagline: 'Spara un numero', minPlayers: 1 };
  static POOL = QUESTIONS;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Domande', '', 1, 9, 3, 25),
    GUESS_SECONDS: setting('Tempi', 'Per scrivere la stima', 's', 5, 40, 10, 120),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 12, 6, 30),
  };

  static PHASES = [['GUESS', 'Stima'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['GUESS'];
  static SHOWS = ['RESULT'];

  static lengths() { return { short: { ROUNDS: 5 }, medium: { ROUNDS: 9 }, long: { ROUNDS: 14 } }; }

  static QUICK = { GUESS_SECONDS: 10, RESULT_SECONDS: 4 };

  static estimateMs(s) {
    return s.ROUNDS * (1000 * (s.GUESS_SECONDS + s.RESULT_SECONDS) + COUNT_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Posizioni in QUESTIONS delle domande giocate, l'ultima è quella in corso. */
    this.asked = [];
    /** Il numero scritto da ognuno, per id. Chi non ha scritto niente non c'è. */
    this.guesses = {};
    this.points = {};
    /** Chi ha risposto a questa domanda, dal più vicino: { id, value, place, order, close }. place parte da 0 ed è uguale a pari distanza. */
    this.results = [];
  }

  get question() { return QUESTIONS[this.asked.at(-1)]; }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (body.type !== 'guess') return false;
    // round evita che un tocco in ritardo finisca nella domanda successiva.
    if (integer(body.round) !== this.round) throw new GameError('Questa domanda è già finita');
    return this.guess(p, body.value, body.done === true);
  }

  /** Senza done è una bozza, o qualcuno che ci ripensa: vale lo stesso se scade il tempo. value è null se non c'è scritto niente. */
  guess(p, value, done) {
    this.requirePhase('GUESS');
    if (value === null) {
      if (done) throw new GameError('Scrivi un numero');
      delete this.guesses[p.id];
    } else {
      if (!Number.isInteger(value) || value < 0 || value > MAX_GUESS) throw new GameError('Numero non valido', 400);
      this.guesses[p.id] = value;
    }
    this.setDone(p, done);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextRound();
  }

  advance() {
    if (this.phase === 'GUESS') {
      this.#score();
      this.enter('RESULT', COUNT_MS + this.settings.RESULT_SECONDS * 1000, COUNT_MS);
    } else if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #nextRound() {
    this.round++;
    this.asked.push(this.pickFresh());
    this.guesses = {};
    this.results = [];
    this.enter('GUESS', this.settings.GUESS_SECONDS * 1000);
  }

  #score() {
    const { answer } = this.question;
    const stake = stakeFor(this.settings.ROUNDS);
    // Chi gioca da solo prende dalla distanza tutti i punti della domanda.
    const closeStake = this.players.length > 1 ? stake : 2 * stake;
    const rows = this.players.filter(({ id }) => id in this.guesses)
      .map(({ id }) => ({ id, value: this.guesses[id], far: Math.abs(this.guesses[id] - answer) }));
    this.results = rows.map(row => {
      const place = rows.filter(other => other.far < row.far).length;
      return { id: row.id, value: row.value, place, order: orderPoints(place, this.players.length, stake), close: closePoints(row.value, answer, closeStake) };
    }).sort((a, b) => a.place - b.place);
    for (const { id, order, close } of this.results) this.points[id] += order + close;
    this.event(`Risposta ${answer}`);
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase !== 'GUESS') return;
    // Da un sesto a sei volte la risposta, con due cifre significative come farebbe una persona.
    const wild = this.question.answer * 6 ** (this.rnd.jitter(100) / 100);
    this.guesses[p.id] ??= Math.min(MAX_GUESS, Math.max(1, Math.round(Number(wild.toPrecision(2)))));
  }

  /** Le fasi si ripetono a ogni domanda: sono passate solo nell'ultima. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  phaseView(me, withDrafts) {
    if (this.phase === 'FINAL') {
      return { questions: this.asked.map(k => QUESTIONS[k]).map(({ text, answer, unit, about, url }) => ({ text, answer, unit, about, url })) };
    }
    const v = this.screenPhase();
    if (this.phase === 'GUESS') {
      if (withDrafts) v.draft = this.guesses[me.id] ?? null;
    } else this.results.forEach(({ id }, k) => { v.results[k].mine = id === me.id; });
    return v;
  }

  screenPhase() {
    if (this.phase === 'FINAL') return {};
    const { topic, text, unit, about, answer, url } = this.question;
    const v = { round: this.round, rounds: this.settings.ROUNDS, topic, text, unit, about };
    if (this.phase === 'GUESS') return v;
    const results = this.results.map(({ id, ...row }) => ({ ...row, name: this.nameOf(id) }));
    const missing = this.players.filter(({ id, left }) => !left && !(id in this.guesses)).map(({ id }) => this.nameOf(id));
    return Object.assign(v, { answer, url, results, missing, ranking: this.ranking() });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, question: this.question?.text, answer: this.question?.answer };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], guess: this.guesses[p.id] ?? null };
  }
}
