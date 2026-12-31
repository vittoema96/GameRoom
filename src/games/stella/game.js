import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { REVIEWS } from './reviews.js';

/** Punti a chi indovina, in una partita di rounds recensioni. */
export const stakeFor = rounds => tens(MAX_POINTS / rounds);
/** Quanto dura la rivelazione, prima del tempo per guardare il risultato: i voti, le tre sbagliate e quella giusta. */
export const COUNT_MS = 7000;

/** Una Stella. Ogni recensione: GUESS (di che cosa parla? Quattro risposte uguali per tutti) e RESULT. */
export class Stella extends Game {
  static INFO = { name: 'Una Stella', tagline: 'Di che cosa si lamentano?', minPlayers: 3 };
  static POOL = REVIEWS;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Recensioni', '', 1, 8, 3, 25),
    GUESS_SECONDS: setting('Tempi', 'Per scegliere', 's', 5, 20, 10, 90),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 10, 6, 30),
  };

  static PHASES = [['GUESS', 'Scelta'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['GUESS'];
  static SHOWS = ['RESULT'];
  static THROWS = ['GUESS'];

  static lengths() { return { short: { ROUNDS: 5 }, medium: { ROUNDS: 8 }, long: { ROUNDS: 12 } }; }

  static QUICK = { GUESS_SECONDS: 10, RESULT_SECONDS: 3 };

  static estimateMs(s) {
    return s.ROUNDS * (1000 * (s.GUESS_SECONDS + s.RESULT_SECONDS) + COUNT_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Posizioni in REVIEWS delle recensioni giocate, l'ultima è quella in corso. */
    this.asked = [];
    /** Le quattro risposte nell'ordine in cui le vedono tutti. */
    this.options = [];
    /** La posizione in options scelta da ognuno, per id. */
    this.votes = {};
    this.points = {};
  }

  get review() { return REVIEWS[this.asked.at(-1)]; }
  get #right() { return this.options.indexOf(this.review.answer); }
  get #stake() { return stakeFor(this.settings.ROUNDS); }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (body.type !== 'vote') return false;
    // round evita che un tocco in ritardo finisca nella recensione successiva.
    if (integer(body.round) !== this.round) throw new GameError('Questa recensione è già finita');
    return this.vote(p, integer(body.option));
  }

  /** Si può cambiare idea finché non hanno scelto tutti. */
  vote(p, option) {
    this.requirePhase('GUESS');
    if (this.options[option] === undefined) throw new GameError('Risposta non valida', 400);
    this.votes[p.id] = option;
    this.changed();
    this.setDone(p, true);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextRound();
  }

  advance() {
    if (this.phase === 'GUESS') {
      const right = this.#right;
      for (const { id } of this.players) if (this.votes[id] === right) this.points[id] += this.#stake;
      this.event(`Risposta ${this.review.answer}`);
      this.enter('RESULT', COUNT_MS + this.settings.RESULT_SECONDS * 1000, COUNT_MS);
    } else if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #nextRound() {
    this.round++;
    this.asked.push(this.pickFresh());
    this.options = shuffle([this.review.answer, ...this.review.wrong], this.rnd);
    this.votes = {};
    this.enter('GUESS', this.settings.GUESS_SECONDS * 1000);
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'GUESS') this.votes[p.id] ??= this.rnd.int(this.options.length);
  }

  /** Le fasi si ripetono a ogni recensione: sono passate solo nell'ultima. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  phaseView(me) {
    if (this.phase === 'FINAL') {
      return { reviews: this.asked.map(k => REVIEWS[k]).map(({ text, answer, about, url }) => ({ text, answer, about, url })) };
    }
    const { text, stars, about, url } = this.review;
    const v = { round: this.round, rounds: this.settings.ROUNDS, text, options: this.options, myVote: this.votes[me.id] ?? null };
    if (this.phase === 'GUESS') return v;
    const right = this.#right;
    const voters = this.options.map((_, k) => this.players.filter(({ id }) => this.votes[id] === k).map(({ id }) => this.nameOf(id)));
    // Le sbagliate cadono dalla meno votata, quella giusta resta per ultima.
    const order = [...voters.keys()].filter(k => k !== right).sort((a, b) => voters[a].length - voters[b].length);
    const missing = this.players.filter(({ id, left }) => !left && !(id in this.votes)).map(({ id }) => this.nameOf(id));
    return Object.assign(v, { right, order, voters, missing, stars, about, url, gain: v.myVote === right ? this.#stake : 0, ranking: this.ranking() });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, review: this.review?.text, answer: this.review?.answer };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], vote: this.votes[p.id] ?? null };
  }
}
