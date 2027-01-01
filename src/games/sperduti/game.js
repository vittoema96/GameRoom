import { distance, REVEAL_MS, revealMs, wrap, ZOOM_MS } from '../../../public/games/sperduti/geo.js';
import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { setting } from '../../settings.js';
import { orderPoints } from '../stime/game.js';
import { plan, search, spare } from './spots.js';

/** Punti in palio a posto per l'ordine, e altrettanti per la distanza, in una partita di rounds posti. */
export const stakeFor = rounds => tens(MAX_POINTS / 2 / rounds);

/** Punti per la distanza: il 95% a 100 km, il 78% a 500, il 37% a 2000, l'8% a 5000. */
export const closePoints = (km, stake) => tens(stake * Math.exp(-km / 2000));

/** Dopo tante richieste andate male, in tutta la partita, si usano quelle di riserva senza più chiedere. */
const MAX_FAILED = 4;
/** Dopo tante foto non adatte di fila se ne usa una di riserva. */
const MAX_POOR = 40;

/** Sperduti. Ogni posto: GUESS (tutti si guardano intorno e puntano sulla mappa) e RESULT. */
export class Sperduti extends Game {
  static INFO = { name: 'Sperduti', tagline: 'Indovina dove sei finito', minPlayers: 1 };

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Posti', '', 1, 5, 1, 15),
    GUESS_SECONDS: setting('Tempi', 'Per puntare sulla mappa', 's', 5, 75, 30, 180),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 12, 6, 30),
  };

  static PHASES = [['GUESS', 'Posto'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['GUESS'];
  static SHOWS = ['RESULT'];

  static lengths() { return { short: { ROUNDS: 3 }, medium: { ROUNDS: 5 }, long: { ROUNDS: 8 } }; }

  static QUICK = { GUESS_SECONDS: 40, RESULT_SECONDS: 4 };

  static estimateMs(s) {
    return s.ROUNDS * (1000 * (s.GUESS_SECONDS + s.RESULT_SECONDS) + REVEAL_MS + ZOOM_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Le categorie della partita, una per posto. Mai dirle mentre si cerca: sarebbero un indizio. */
    this.kinds = [];
    /** I posti trovati, nello stesso ordine: null dove se ne userà uno di riserva. */
    this.found = [];
    this.failed = 0;
    this.poor = 0;
    /** I posti giocati: l'ultimo è quello in corso. */
    this.spots = [];
    /** Dove ha puntato ognuno, { lat, lng }, per id. Chi non ha puntato non c'è. */
    this.guesses = {};
    this.points = {};
    /** Chi ha puntato, dal più vicino: { id, lat, lng, km, place, order, close }. place parte da 0 ed è uguale a pari distanza. */
    this.results = [];
  }

  get spot() { return this.spots.at(-1); }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (body.type !== 'guess') return false;
    // round evita che un tocco in ritardo finisca nel posto successivo.
    if (integer(body.round) !== this.round) throw new GameError('Questo posto è già finito');
    return this.guess(p, body.at, body.done === true);
  }

  /** Senza done è una bozza, o qualcuno che ci ripensa: vale lo stesso se scade il tempo. at è null se la mappa non è stata toccata. */
  guess(p, at, done) {
    this.requirePhase('GUESS');
    if (at === null) {
      if (done) throw new GameError('Prima punta un posto sulla mappa');
      delete this.guesses[p.id];
    } else {
      if (!Number.isFinite(at?.lat) || !Number.isFinite(at.lng) || Math.abs(at.lat) > 90) throw new GameError('Posto non valido', 400);
      this.guesses[p.id] = { lat: at.lat, lng: wrap(at.lng) };
    }
    this.setDone(p, done);
  }

  // ---------------------------------------------------------------- posti

  /** Si cerca già durante la presentazione, un posto alla volta. */
  errand() {
    if (this.over || this.failed >= MAX_FAILED || this.found.length >= this.settings.ROUNDS) return null;
    if (!this.kinds.length) this.kinds = plan(this.settings.ROUNDS, this.rnd);
    const at = this.found.length;
    return async fetch => ({ at, spot: await search(this.kinds[at], this.rnd, fetch, this.#used()) });
  }

  deliver(result) {
    if (!result) { this.failed++; return; }
    // Nel frattempo il posto può essere cominciato con uno di riserva.
    if (result.at !== this.found.length) return;
    if (result.spot || ++this.poor >= MAX_POOR) {
      this.found.push(result.spot);
      this.poor = 0;
      this.changed();
    }
  }

  /** I nomi già usciti, da non ripetere. */
  #used() { return [...this.spots, ...this.found].map(spot => spot?.from); }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    if (!this.kinds.length) this.kinds = plan(this.settings.ROUNDS, this.rnd);
    this.#nextRound();
  }

  advance() {
    if (this.phase === 'GUESS') {
      this.#score();
      const reveal = revealMs(this.results);
      this.enter('RESULT', reveal + this.settings.RESULT_SECONDS * 1000, reveal);
    } else if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #nextRound() {
    this.round++;
    while (this.found.length < this.round) this.found.push(null);
    this.spots.push(this.found[this.round - 1] ?? spare(this.kinds[this.round - 1], this.rnd, this.#used()));
    this.guesses = {};
    this.results = [];
    this.enter('GUESS', this.settings.GUESS_SECONDS * 1000);
  }

  #score() {
    const stake = stakeFor(this.settings.ROUNDS);
    // Chi gioca da solo prende dalla distanza tutti i punti del posto.
    const closeStake = this.players.length > 1 ? stake : 2 * stake;
    const rows = this.players.filter(({ id }) => id in this.guesses).map(({ id }) => ({ id, ...this.guesses[id], km: distance(this.guesses[id], this.spot) }));
    this.results = rows.map(row => {
      const place = rows.filter(other => other.km < row.km).length;
      return { ...row, place, order: orderPoints(place, this.players.length, stake), close: closePoints(row.km, closeStake) };
    }).sort((a, b) => a.place - b.place);
    for (const { id, order, close } of this.results) this.points[id] += order + close;
    this.event(`Era ${this.spot.city}`);
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase !== 'GUESS') return;
    // Uno su quattro ci va vicinissimo, gli altri possono anche sbagliare continente.
    const reach = this.rnd.int(4) ? 3 + this.rnd.int(45) : 0.5;
    this.guesses[p.id] ??= {
      lat: Math.max(-50, Math.min(68, this.spot.lat + (reach * this.rnd.jitter(100)) / 200)), lng: wrap(this.spot.lng + (reach * this.rnd.jitter(100)) / 100),
    };
  }

  /** Le fasi si ripetono a ogni posto: sono passate solo nell'ultimo. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  phaseView(me, withDrafts) {
    if (this.phase === 'FINAL') return { spots: this.spots.map(({ id, from, ...spot }) => spot) };
    const { pano = null, lat, lng, see, city, country } = this.spot;
    // Le coordinate servono a Street View, quindi al telefono arrivano: chi sa cercarle può barare. Il nome invece no.
    const v = { round: this.round, rounds: this.settings.ROUNDS, spot: { pano, lat, lng, see } };
    if (this.phase === 'GUESS') {
      if (withDrafts) v.draft = this.guesses[me.id] ?? null;
      return v;
    }
    Object.assign(v.spot, { city, country });
    const results = this.results.map(({ id, ...row }) => ({ ...row, name: this.nameOf(id), mine: id === me.id }));
    const missing = this.players.filter(({ id, left }) => !left && !(id in this.guesses)).map(({ id }) => this.nameOf(id));
    return Object.assign(v, { results, missing, ranking: this.ranking() });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, spot: this.spot };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], guess: this.guesses[p.id] ?? null };
  }
}
