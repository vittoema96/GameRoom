import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { setting } from '../../settings.js';

/** Quanto si legge il tempo da indovinare, prima che il cronometro parta. */
export const LEAD_MS = 5000;
/** Quanto resta visibile il cronometro. Prima non ci si può fermare. */
export const VISIBLE_MS = 3000;
/** Quanto dura la rivelazione, prima del tempo per guardare il risultato. */
export const REVEAL_MS = 6500;
/** Sbagliando di questa parte del tempo richiesto, o di più, la vicinanza non dà punti. */
export const TOO_FAR = 0.2;
/** Il telefono parte sempre dopo il server: un tempo più lungo di quello passato qui è inventato. Il margine è per gli orologi. */
const CLOCK_SLACK_MS = 300;

/** Punti in palio a round per l'ordine, e altrettanti per la vicinanza. */
export const stakeFor = rounds => tens(MAX_POINTS / 2 / rounds);
/** Oltre una volta e mezza il tempo richiesto non si aspetta più nessuno. */
export const limitMs = target => target * 1500;

/** Punti per la vicinanza, in proporzione al tempo richiesto: tutti solo al centesimo. */
export function closePoints(ms, target, stake) {
  const far = Math.abs(ms - target * 1000);
  if (!far) return stake;
  return Math.max(0, Math.min(stake - 10, tens(stake * (1 - far / (target * 1000 * TOO_FAR)))));
}

/** Punti per l'ordine: tutti al più vicino, a scalare in parti uguali fino a zero per l'ultimo dei players posti. place parte da 0. Da soli non c'è un ordine. */
export const orderPoints = (place, players, stake) => (players > 1 ? tens((stake * (players - 1 - place)) / (players - 1)) : 0);

/** Al Secondo. Ogni round: PLAY (il cronometro parte, sparisce, e ognuno lo ferma quando crede) e RESULT. */
export class Secondo extends Game {
  static INFO = { name: 'Al Secondo', tagline: "Hai l'orologio in testa?", minPlayers: 1 };

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Round', '', 1, 5, 3, 20),
    MIN_SECONDS: setting('Tempo da indovinare', 'Almeno', 's', 1, 8, 5, 30),
    MAX_SECONDS: setting('Tempo da indovinare', 'Al massimo', 's', 1, 30, 10, 60),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 8, 5, 30),
  };

  static PHASES = [['PLAY', 'Cronometro'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['PLAY'];
  static SHOWS = ['RESULT'];
  static BLIND = ['PLAY'];

  static lengths() { return { short: { ROUNDS: 3 }, medium: { ROUNDS: 5 }, long: { ROUNDS: 8 } }; }

  static QUICK = { RESULT_SECONDS: 3 };

  /** Al minimo ci si ferma tutti intorno al tempo giusto, che in media sta a metà tra i due estremi. */
  static estimateMs(s, n, quick) {
    const [low, high] = range(s);
    return s.ROUNDS * (LEAD_MS + (quick ? 500 * (low + high) : limitMs(high)) + REVEAL_MS + 1000 * s.RESULT_SECONDS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** I secondi da indovinare di ogni round, l'ultimo è quello in corso. */
    this.targets = [];
    /** Quando si è fermato ognuno, in millesimi arrotondati al centesimo di secondo, per id. Chi non ha premuto non c'è. */
    this.times = {};
    this.points = {};
    /** Chi si è fermato in questo round, dal più vicino: { id, ms, place, order, close }. place parte da 0 ed è uguale a pari distanza. */
    this.results = [];
    /** I più precisi di ogni round finito: { target, best: [{ id, ms }] }. */
    this.history = [];
  }

  get target() { return this.targets.at(-1); }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (body.type !== 'stop') return false;
    // round evita che un tocco in ritardo finisca nel round successivo.
    if (integer(body.round) !== this.round) throw new GameError('Questo round è già finito');
    return this.halt(p, integer(body.ms));
  }

  /** ms è il tempo misurato dal telefono: la rete non c'entra, e arriva qui anche in ritardo. Non ci si ripensa. */
  halt(p, ms) {
    this.requirePhase('PLAY');
    if (p.id in this.times) throw new GameError('Ti sei già fermato');
    const passed = this.phaseMs - this.remaining - LEAD_MS;
    if (ms < VISIBLE_MS || ms > passed + CLOCK_SLACK_MS) throw new GameError('Tempo non valido', 400);
    if (ms > limitMs(this.target)) throw new GameError('Tempo scaduto');
    this.#stopAt(p, ms);
    this.setDone(p, true);
  }

  #stopAt(p, ms) { this.times[p.id] = Math.round(ms / 10) * 10; }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextRound();
  }

  advance() {
    if (this.phase === 'PLAY') {
      this.#score();
      this.enter('RESULT', REVEAL_MS + this.settings.RESULT_SECONDS * 1000, REVEAL_MS);
    } else if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #nextRound() {
    this.round++;
    this.targets.push(this.#pickTarget());
    this.times = {};
    this.results = [];
    this.enter('PLAY', LEAD_MS + limitMs(this.target));
    const startsAt = this.endsAt - limitMs(this.target);
    for (const p of this.players) {
      // Fino al 20% di errore, più spesso poco. I bot si fermano al loro tempo, come gli altri.
      p.game.plan = Math.max(VISIBLE_MS, Math.round(this.target * (1000 + this.rnd.jitter(100) + this.rnd.jitter(100))));
      p.game.botAt = startsAt + p.game.plan;
    }
  }

  /** Un tempo a caso, mai uguale nella stessa partita finché ce ne sono altri. */
  #pickTarget() {
    const [low, high] = range(this.settings);
    const all = Array.from({ length: high - low + 1 }, (_, k) => low + k);
    const uses = n => this.targets.filter(t => t === n).length;
    const least = Math.min(...all.map(uses));
    const free = all.filter(n => uses(n) === least);
    return free[this.rnd.int(free.length)];
  }

  #score() {
    const { target } = this;
    const stake = stakeFor(this.settings.ROUNDS);
    // Chi gioca da solo prende dalla vicinanza tutti i punti del round.
    const closeStake = this.players.length > 1 ? stake : 2 * stake;
    const rows = this.players.filter(({ id }) => id in this.times)
      .map(({ id }) => ({ id, ms: this.times[id], far: Math.abs(this.times[id] - target * 1000) }));
    this.results = rows.map(({ id, ms, far }) => {
      const place = rows.filter(other => other.far < far).length;
      return { id, ms, place, order: orderPoints(place, this.players.length, stake), close: closePoints(ms, target, closeStake) };
    }).sort((a, b) => a.place - b.place);
    for (const { id, order, close } of this.results) this.points[id] += order + close;
    this.history.push({ target, best: this.results.filter(r => r.place === 0).map(({ id, ms }) => ({ id, ms })) });
    this.event(`Round ${this.round}: ${target} secondi`);
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'PLAY' && !(p.id in this.times)) this.#stopAt(p, p.game.plan);
  }

  /** Le fasi si ripetono a ogni round: sono passate solo nell'ultimo. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  /** Chi non si è ancora fermato non deve avere altri orologi sotto gli occhi. */
  counting(p) { return this.phase === 'PLAY' && !p.game.done; }

  /** Sapere che qualcuno si è già fermato è un indizio: lo vede solo chi si è fermato a sua volta. */
  playerView(p, me) {
    return { done: p.game.done && (this.phase !== 'PLAY' || !me || me.game.done) };
  }

  phaseView(me) {
    if (this.phase === 'FINAL') {
      return { history: this.history.map(({ target, best }) => ({ target, best: best.map(({ id, ms }) => ({ name: this.nameOf(id), ms })) })) };
    }
    const v = { round: this.round, rounds: this.settings.ROUNDS, target: this.target };
    if (this.phase === 'PLAY') return Object.assign(v, { leadMs: LEAD_MS, visibleMs: VISIBLE_MS, stopped: this.times[me.id] ?? null });
    const results = this.results.map(({ id, ...row }) => ({ ...row, name: this.nameOf(id), mine: id === me.id }));
    const missing = this.players.filter(({ id, left }) => !left && !(id in this.times)).map(({ id }) => this.nameOf(id));
    return Object.assign(v, { results, missing, ranking: this.ranking() });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, target: this.target };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], ms: this.times[p.id] ?? null };
  }
}

/** I due estremi, anche se l'host li ha messi al contrario. */
const range = ({ MIN_SECONDS: a, MAX_SECONDS: b }) => [Math.min(a, b), Math.max(a, b)];
