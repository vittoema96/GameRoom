import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { setting } from '../../settings.js';

/** Quanto si leggono i tempi da indovinare, prima che il cronometro parta. */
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
/** Oltre una volta e mezza l'ultimo tempo, in secondi, non si aspetta più nessuno. */
export const limitMs = last => last * 1500;
/** I tempi da indovinare vanno di quarto in quarto di secondo, e tra uno e l'altro ce ne sono almeno sei: un secondo e mezzo. */
const STEP_MS = 250;
const APART = 6;
/** Il primo round ha 2 tempi, perché ci si prenda la mano; dalla metà in poi si arriva a most. */
export const stopsIn = (round, rounds, most) => Math.min(most, round <= rounds / 2 ? 2 : 3);

/**
 * Punti per la vicinanza: stake si divide tra i tempi del round, e ognuno paga in proporzione a quanto era lungo. Tutti solo al centesimo.
 * goals e times sono in millesimi, nello stesso ordine; i tempi mai fermati mancano in fondo.
 */
export function closePoints(times, goals, stake) {
  if (times.length === goals.length && goals.every((goal, k) => times[k] === goal)) return stake;
  const each = goals.map((goal, k) => (k < times.length ? Math.max(0, 1 - Math.abs(times[k] - goal) / (goal * TOO_FAR)) : 0));
  return Math.min(stake - 10, tens((stake * each.reduce((a, b) => a + b, 0)) / goals.length));
}

/** L'errore di tutto il round, in millesimi. Un tempo mai fermato conta per intero, come se ci si fosse fermati a zero. */
export const missBy = (times, goals) => goals.reduce((sum, goal, k) => sum + Math.abs((times[k] ?? 0) - goal), 0);

/** Punti per l'ordine: tutti al più vicino, a scalare in parti uguali fino a zero per l'ultimo dei players posti. place parte da 0. Da soli non c'è un ordine. */
export const orderPoints = (place, players, stake) => (players > 1 ? tens((stake * (players - 1 - place)) / (players - 1)) : 0);

/** Al Secondo. Ogni round: PLAY (il cronometro parte una volta, sparisce, e ognuno preme a ogni tempo richiesto) e RESULT. */
export class Secondo extends Game {
  static INFO = { name: 'Al Secondo', tagline: "Hai l'orologio in testa?", minPlayers: 1 };

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Round', '', 1, 5, 3, 20),
    STOPS: setting('Partita', 'Tempi per round, al massimo', '', 1, 3, 1, 3),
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

  /** Al minimo ci si ferma tutti intorno all'ultimo tempo, che con 2 o 3 a caso sta in media verso l'estremo più alto. */
  static estimateMs(s, n, quick) {
    const [low, high] = range(s);
    return s.ROUNDS * (LEAD_MS + (quick ? 1000 * (low + ((high - low) * s.STOPS) / (s.STOPS + 1)) : limitMs(high)) + REVEAL_MS + 1000 * s.RESULT_SECONDS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** I tempi da indovinare in questo round, in millesimi e in ordine. */
    this.goals = [];
    /** Quando ha premuto ognuno, per id: una lista di millesimi arrotondati al centesimo di secondo, il primo per il primo tempo. Chi non ha premuto non c'è. */
    this.times = {};
    this.points = {};
    /** Chi si è fermato in questo round, dal più vicino: { id, times, miss, place, order, close }. miss è l'errore in tutto, place parte da 0 ed è uguale a pari errore. */
    this.results = [];
    /** I più precisi di ogni round finito: { goals, best: [{ id, miss }] }. */
    this.history = [];
  }

  /** Quanto si aspetta al massimo dopo la partenza. */
  get #limit() { return limitMs(this.goals.at(-1) / 1000); }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (body.type !== 'stop') return false;
    // round evita che un tocco in ritardo finisca nel round successivo.
    if (integer(body.round) !== this.round) throw new GameError('Questo round è già finito');
    return this.halt(p, integer(body.index), integer(body.ms));
  }

  /**
   * ms è il tempo misurato dal telefono: la rete non c'entra, e arriva qui anche in ritardo. Non ci si ripensa. Il tocco numero index, da 0,
   * vale per il tempo numero index.
   */
  halt(p, index, ms) {
    this.requirePhase('PLAY');
    const mine = this.times[p.id] ?? [];
    const kept = Math.round(ms / 10) * 10;
    // La risposta si era persa per strada e il telefono ha riprovato.
    if (index < mine.length && mine[index] === kept) return;
    if (index !== mine.length || index >= this.goals.length) throw new GameError('Ti sei già fermato');
    const passed = this.phaseMs - this.remaining - LEAD_MS;
    if (ms < VISIBLE_MS || ms > passed + CLOCK_SLACK_MS || kept <= (mine.at(-1) ?? 0)) throw new GameError('Tempo non valido', 400);
    if (ms > this.#limit) throw new GameError('Tempo scaduto');
    this.times[p.id] = [...mine, kept];
    if (index === this.goals.length - 1) this.setDone(p, true);
  }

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
    this.goals = this.#pickGoals();
    this.times = {};
    this.results = [];
    this.enter('PLAY', LEAD_MS + this.#limit);
    const startsAt = this.endsAt - this.#limit;
    for (const p of this.players) {
      // I bot contano troppo in fretta o troppo piano, fino al 15%, e a ogni tempo sbagliano ancora un po'. Finiscono al loro ultimo tempo, come gli altri.
      const pace = 1000 + this.rnd.jitter(75) + this.rnd.jitter(75);
      p.game.plan = this.goals.map(goal => Math.max(VISIBLE_MS, Math.round((goal * (pace + this.rnd.jitter(25))) / 10_000) * 10)).sort((a, b) => a - b);
      p.game.botAt = startsAt + p.game.plan.at(-1);
    }
  }

  /** Tempi a caso tra i due estremi, in ordine e abbastanza lontani. Se gli estremi sono troppo vicini ce ne stanno di meno. */
  #pickGoals() {
    const { ROUNDS, STOPS } = this.settings;
    const [low, high] = range(this.settings).map(s => (s * 1000) / STEP_MS);
    const count = Math.min(stopsIn(this.round, ROUNDS, STOPS), Math.floor((high - low) / APART) + 1);
    const room = high - low - (count - 1) * APART;
    return Array.from({ length: count }, () => this.rnd.int(room + 1)).sort((a, b) => a - b).map((at, k) => (low + at + k * APART) * STEP_MS);
  }

  #score() {
    const { goals } = this;
    const stake = stakeFor(this.settings.ROUNDS);
    // Chi gioca da solo prende dalla vicinanza tutti i punti del round.
    const closeStake = this.players.length > 1 ? stake : 2 * stake;
    const rows = this.players.filter(({ id }) => id in this.times)
      .map(({ id }) => ({ id, times: this.times[id], miss: missBy(this.times[id], goals) }));
    this.results = rows.map(({ id, times, miss }) => {
      const place = rows.filter(other => other.miss < miss).length;
      return { id, times, miss, place, order: orderPoints(place, this.players.length, stake), close: closePoints(times, goals, closeStake) };
    }).sort((a, b) => a.place - b.place);
    for (const { id, order, close } of this.results) this.points[id] += order + close;
    this.history.push({ goals, best: this.results.filter(r => r.place === 0).map(({ id, miss }) => ({ id, miss })) });
    this.event(`Round ${this.round}: ${goals.map(goal => goal / 1000).join(', ')} secondi`);
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase !== 'PLAY') return;
    const mine = this.times[p.id] ?? [];
    // Dopo l'ultimo tocco già fatto, anche se quello previsto era prima.
    for (let k = mine.length; k < this.goals.length; k++) mine.push(Math.max(p.game.plan[k], (mine.at(-1) ?? 0) + 10));
    this.times[p.id] = mine;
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
      return { history: this.history.map(({ goals, best }) => ({ goals, best: best.map(({ id, miss }) => ({ name: this.nameOf(id), miss })) })) };
    }
    const v = { round: this.round, rounds: this.settings.ROUNDS, goals: this.goals };
    if (this.phase === 'PLAY') return Object.assign(v, { leadMs: LEAD_MS, visibleMs: VISIBLE_MS, stopped: this.times[me.id] ?? [] });
    const results = this.results.map(({ id, ...row }) => ({ ...row, name: this.nameOf(id), mine: id === me.id }));
    const missing = this.players.filter(({ id, left }) => !left && !(id in this.times)).map(({ id }) => this.nameOf(id));
    return Object.assign(v, { results, missing, ranking: this.ranking() });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, goals: this.goals };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], times: this.times[p.id] ?? null };
  }
}

/** I due estremi, anche se l'host li ha messi al contrario. */
const range = ({ MIN_SECONDS: a, MAX_SECONDS: b }) => [Math.min(a, b), Math.max(a, b)];
