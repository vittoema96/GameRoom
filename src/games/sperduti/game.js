import { distance, REVEAL_MS, wrap } from '../../../public/games/sperduti/geo.js';
import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { setting } from '../../settings.js';
import { orderPoints } from '../stime/game.js';
import { PLACES } from './places.js';
import { plan, search } from './spots.js';

/** Punti in palio a posto per l'ordine, e altrettanti per la distanza, in una partita di rounds posti. */
export const stakeFor = rounds => tens(MAX_POINTS / 2 / rounds);

/** Punti per la distanza: il 95% a 100 km, il 78% a 500, il 37% a 2000, l'8% a 5000. */
export const closePoints = (km, stake) => tens(stake * Math.exp(-km / 2000));

/** Dopo tante ricerche andate male, in tutta la partita, si gioca con i posti di riserva. */
const MAX_FAILED = 4;
/** Dopo tante foto non adatte di fila si passa al posto dopo. */
const MAX_POOR = 20;

/** Sperduti. Ogni posto: GUESS (tutti si guardano intorno e puntano sulla mappa) e RESULT. */
export class Sperduti extends Game {
  static INFO = { name: 'Sperduti', tagline: 'Indovina dove sei finito', minPlayers: 3 };
  /** I posti di riserva, per quando Google non risponde. Di solito si pescano a caso: vedi spots.js. */
  static POOL = PLACES;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Posti', '', 1, 5, 1, 15),
    GUESS_SECONDS: setting('Tempi', 'Per puntare sulla mappa', 's', 5, 75, 30, 180),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 12, 6, 30),
  };

  static PHASES = [['GUESS', 'Posto'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['GUESS'];
  static SHOWS = ['RESULT'];
  static THROWS = ['GUESS'];

  static lengths() { return { short: { ROUNDS: 3 }, medium: { ROUNDS: 5 }, long: { ROUNDS: 8 } }; }

  static QUICK = { GUESS_SECONDS: 40, RESULT_SECONDS: 4 };

  static estimateMs(s) {
    return s.ROUNDS * (1000 * (s.GUESS_SECONDS + s.RESULT_SECONDS) + REVEAL_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** I paesi della partita, un codice per posto. */
    this.countries = [];
    /** I posti trovati, nello stesso ordine: null dove si userà uno di riserva. */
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
    if (!this.countries.length) this.countries = plan(this.settings.ROUNDS, this.rnd);
    return async fetch => ({ at: this.found.length, spot: await search(this.countries[this.found.length], this.rnd, fetch) });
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

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextRound();
  }

  advance() {
    if (this.phase === 'GUESS') {
      this.#score();
      this.enter('RESULT', REVEAL_MS + this.settings.RESULT_SECONDS * 1000, REVEAL_MS);
    } else if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #nextRound() {
    this.round++;
    while (this.found.length < this.round) this.found.push(null);
    const spot = this.found[this.round - 1];
    if (spot) this.shown = null;
    this.spots.push(spot ?? PLACES[this.pickFresh()]);
    this.guesses = {};
    this.results = [];
    this.enter('GUESS', this.settings.GUESS_SECONDS * 1000);
  }

  #score() {
    const stake = stakeFor(this.settings.ROUNDS);
    const rows = this.players.filter(({ id }) => id in this.guesses).map(({ id }) => ({ id, ...this.guesses[id], km: distance(this.guesses[id], this.spot) }));
    this.results = rows.map(row => {
      const place = rows.filter(other => other.km < row.km).length;
      return { ...row, place, order: orderPoints(place, this.players.length, stake), close: closePoints(row.km, stake) };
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
    // Qualcuno ci va vicino, qualcuno sbaglia continente.
    const reach = 3 + this.rnd.int(45);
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
    if (this.phase === 'FINAL') return { spots: this.spots.map(({ id, ...spot }) => spot) };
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
