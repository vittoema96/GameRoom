import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { podium, prizes, stakeFor } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { REVIEWS } from './reviews.js';

/** Quanto dura la rivelazione, prima del tempo per guardare il risultato: i voti, le tre sbagliate e quella giusta. */
export const COUNT_MS = 7000;

/** Una Stella. Ogni recensione: GUESS (di che cosa parla? Quattro risposte uguali per tutti) e RESULT. */
export class Stella extends Game {
  static INFO = { name: 'Una Stella', tagline: 'Di che cosa si lamentano?', minPlayers: 1 };
  static POOL = REVIEWS;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Recensioni', '', 1, 8, 3, 25),
    GUESS_SECONDS: setting('Tempi', 'Per scegliere', 's', 5, 20, 10, 90),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 10, 6, 30),
  };

  static PHASES = [['GUESS', 'Scelta'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['GUESS'];
  static SHOWS = ['RESULT'];

  static lengths() { return { short: { ROUNDS: 5 }, medium: { ROUNDS: 8 }, long: { ROUNDS: 12 } }; }

  /** A chi indovina circa tre quarti dei punti di una recensione. Il resto è il podio dei più veloci. Da soli non c'è un podio. */
  static worth({ ROUNDS }, n) {
    const stake = stakeFor(ROUNDS);
    const fast = n > 1 ? Math.max(100, Math.round(stake / 400) * 100) : 0;
    return { right: Math.max(stake - fast, 50), podio: prizes(n, fast) };
  }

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
    /** Quando ha scelto ognuno, dall'inizio della recensione: cambiando idea conta l'ultima scelta. */
    this.times = {};
    /** I punti di chi ha indovinato, per id: { right, fast }. */
    this.gains = {};
    this.points = {};
  }

  get review() { return REVIEWS[this.asked.at(-1)]; }
  get #elapsed() { return this.phaseMs - this.remaining; }
  get #right() { return this.options.indexOf(this.review.answer); }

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
    if (this.votes[p.id] !== option) this.times[p.id] = this.#elapsed;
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
      this.#score();
      this.event(`Risposta ${this.review.answer}`);
      this.enter('RESULT', COUNT_MS + this.settings.RESULT_SECONDS * 1000, COUNT_MS);
    } else if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #score() {
    const { length } = this.players;
    const { right, podio } = Stella.worth(this.settings, length);
    const winners = this.players.filter(({ id }) => this.votes[id] === this.#right);
    for (const { id } of winners) {
      const place = winners.filter(other => this.times[other.id] < this.times[id]).length;
      this.gains[id] = { right, fast: podium(place, length, podio[0] ?? 0) };
      this.points[id] += right + this.gains[id].fast;
    }
  }

  #nextRound() {
    this.round++;
    this.asked.push(this.pickFresh());
    this.options = shuffle([this.review.answer, ...this.review.wrong], this.rnd);
    Object.assign(this, { votes: {}, times: {}, gains: {} });
    this.enter('GUESS', this.settings.GUESS_SECONDS * 1000);
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'GUESS') {
      this.times[p.id] ??= this.#elapsed;
      this.votes[p.id] ??= this.rnd.int(this.options.length);
    }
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
    const v = Object.assign(this.screenPhase(), { myVote: this.votes[me.id] ?? null });
    if (this.phase === 'RESULT') v.gain = this.gains[me.id] ?? null;
    return v;
  }

  screenPhase() {
    if (this.over) return {};
    const { text, stars, about, url } = this.review;
    const v = { round: this.round, rounds: this.settings.ROUNDS, text, stars, options: this.options };
    if (this.phase === 'GUESS') return v;
    const right = this.#right;
    const voters = this.options.map((_, k) => this.players.filter(({ id }) => this.votes[id] === k).map(({ id }) => this.nameOf(id)));
    // Le sbagliate cadono dalla meno votata, quella giusta resta per ultima.
    const order = [...voters.keys()].filter(k => k !== right).sort((a, b) => voters[a].length - voters[b].length);
    const missing = this.players.filter(({ id, left }) => !left && !(id in this.votes)).map(({ id }) => this.nameOf(id));
    // Chi ha indovinato e sta sul podio dei più veloci, dal primo: il nome e i punti in più.
    const fast = Object.entries(this.gains).filter(([, g]) => g.fast).sort(([, a], [, b]) => b.fast - a.fast).map(([id, g]) => ({ name: this.nameOf(id), points: g.fast }));
    return Object.assign(v, { right, order, voters, missing, fast, about, url });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, review: this.review?.text, answer: this.review?.answer };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], vote: this.votes[p.id] ?? null };
  }
}
