import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer } from '../../input.js';
import { tens } from '../../points.js';
import { sliceAt, SLICES, SLOTS, TURN } from './wheel.js';

export const MIN_BET = 50;
/**
 * Quanto si può puntare al massimo, uguale per tutti: un quarto dei punti di chi è in testa, arrotondato a 50. Così conta allo stesso
 * modo dopo un gioco o dopo sei, e chi è indietro può rischiare in proporzione di più.
 */
export const limitFor = most => Math.max(MIN_BET, Math.round(most / 4 / MIN_BET) * MIN_BET);

const BET_MS = 40_000;
const PLACE_MS = 30_000;
/** La ruota gira, si ferma ed escono i risultati. Il giro vero e proprio dura SPIN_MS, in public/games/ruota/spin.js. */
export const REVEAL_MS = 12_000;
const LOOK_MS = 14_000;
/** Se non punta nessuno la ruota resta ferma: basta leggerlo. */
const EMPTY_REVEAL_MS = 1500;
const EMPTY_LOOK_MS = 5000;

/** Quanto si guadagna o si perde. before sono i punti che si avevano: la bancarotta li toglie tutti. */
export function gain(bet, value, before) {
  if (value === null) return -before;
  return (Number.isInteger(value) ? bet * value : tens(bet * value)) - bet;
}

/**
 * O la va o la spacca, il finale della serata. BET: la classifica fatta fin qui, e ognuno punta in segreto o salta. PLACE: si
 * scoprono le puntate e chi gioca mette il segnalino, mentre chi salta guarda. SPIN: un giro solo per tutti.
 */
export class Ruota extends Game {
  static INFO = { name: 'O la va o la spacca', tagline: 'Un giro di ruota per ribaltare la serata', minPlayers: 1, closing: true };

  static PHASES = [['BET', 'Puntate'], ['PLACE', 'Segnalini'], ['SPIN', 'Ruota'], ['FINAL', 'Fine']];
  static TOGETHER = ['BET', 'PLACE'];
  static SHOWS = ['SPIN'];

  static estimateMs(s, n, quick) { return quick ? 10_000 + 8000 + REVEAL_MS + 5000 : BET_MS + PLACE_MS + REVEAL_MS + LOOK_MS; }

  constructor(room, settings) {
    super(room, settings);
    /** I punti di ognuno prima della ruota, per id. */
    this.before = {};
    /** Le puntate, per id: 0 se si salta. Chi non ha deciso non c'è, e allo scadere salta. */
    this.bets = {};
    /** Il posto del segnalino di chi ha puntato, per id. */
    this.slots = {};
    /** Di quanto gira la ruota, da 0 a TURN: si decide solo quando parte. */
    this.turn = null;
    /** Chi ha puntato, dal guadagno più alto: { id, bet, slot, slice, gain }. */
    this.results = [];
    this.points = {};
  }

  get bettors() { return this.players.filter(p => this.bets[p.id]); }
  /** Il massimo per uno: mai più dei punti che ha. */
  capOf(id) { return Math.min(limitFor(Math.max(...Object.values(this.before))), this.before[id]); }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    switch (body.type) {
      case 'bet': return this.bet(p, integer(body.points));
      case 'rethink': return this.rethink(p);
      case 'place': return this.place(p, integer(body.slot));
      default: return false;
    }
  }

  /** Punta, o salta con 0. */
  bet(p, points) {
    this.requirePhase('BET');
    const cap = this.capOf(p.id);
    if (points !== 0 && (points < Math.min(MIN_BET, cap) || points > cap)) throw new GameError('Puntata non valida', 400);
    this.bets[p.id] = points;
    this.setDone(p, true);
  }

  rethink(p) {
    this.requirePhase('BET');
    delete this.bets[p.id];
    this.setDone(p, false);
  }

  /** Un segnalino per posto. Finché non hanno deciso tutti si può spostare. */
  place(p, slot) {
    this.requirePhase('PLACE');
    if (!this.bets[p.id] || slot < 0 || slot >= SLOTS) throw new GameError('Posto non valido', 400);
    if (Object.entries(this.slots).some(([id, taken]) => taken === slot && id !== p.id)) throw new GameError('Posto già preso: scegline un altro');
    this.slots[p.id] = slot;
    this.changed();
    this.setDone(p, true);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const { id } of this.players) {
      this.before[id] = this.earned[id] ?? 0;
      this.points[id] = 0;
    }
    this.enter('BET', BET_MS);
    // Chi non ha punti non ha niente da decidere.
    for (const p of this.players) if (!this.before[p.id]) this.#wait(p);
  }

  #wait(p) {
    this.bets[p.id] ??= 0;
    p.game.done = true;
  }

  advance() {
    if (this.phase === 'BET') this.#closeBets();
    else if (this.phase === 'PLACE') this.#spin();
    else this.finish();
  }

  #closeBets() {
    for (const { id } of this.players) this.bets[id] ??= 0;
    if (!this.bettors.length) {
      this.enter('SPIN', EMPTY_REVEAL_MS + EMPTY_LOOK_MS, EMPTY_REVEAL_MS);
      return;
    }
    this.enter('PLACE', PLACE_MS);
    // Chi salta guarda: non lo si aspetta.
    for (const p of this.players) if (!this.bets[p.id]) this.#wait(p);
  }

  #spin() {
    for (const { id } of this.bettors) this.slots[id] ??= this.#freeSlot();
    this.turn = this.rnd.int(TURN);
    this.results = this.bettors.map(({ id }) => {
      const bet = this.bets[id];
      const slot = this.slots[id];
      const slice = sliceAt(slot, this.turn);
      return { id, bet, slot, slice, gain: gain(bet, SLICES[slice].value, this.before[id]) };
    }).sort((a, b) => b.gain - a.gain);
    for (const r of this.results) this.points[r.id] = r.gain;
    this.enter('SPIN', REVEAL_MS + LOOK_MS, REVEAL_MS);
    this.event(`La ruota: ${this.results.map(r => `${this.nameOf(r.id)} ${r.gain}`).join(', ')}`);
  }

  #freeSlot() {
    const taken = Object.values(this.slots);
    const free = Array.from({ length: SLOTS }, (_, k) => k).filter(k => !taken.includes(k));
    return free[this.rnd.int(free.length)];
  }

  /** Quanto cambia il totale di ognuno: qui i punti possono essere negativi, ma mai più di quelli che si avevano. */
  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'BET') this.bets[p.id] ??= this.#botBet(this.capOf(p.id));
    if (this.phase === 'PLACE' && this.bets[p.id]) this.slots[p.id] ??= this.#freeSlot();
  }

  /** Un bot su quattro salta, gli altri puntano da un quinto a tutto. */
  #botBet(cap) {
    if (!cap || !this.rnd.int(4)) return 0;
    const bet = Math.round((cap * (20 + this.rnd.int(81))) / 100 / MIN_BET) * MIN_BET;
    return Math.min(cap, Math.max(MIN_BET, bet));
  }

  // ---------------------------------------------------------------- viste

  phaseView(me) {
    const total = ({ id }) => ({ id, name: this.nameOf(id), points: this.before[id] });
    if (this.phase === 'BET') {
      const cap = this.capOf(me.id);
      return {
        totals: this.players.map(total).sort((a, b) => b.points - a.points),
        cap, floor: Math.min(MIN_BET, cap), bet: this.bets[me.id] ?? null,
      };
    }
    const v = { slices: SLICES, turnSize: TURN, slots: SLOTS };
    if (this.phase === 'PLACE') {
      return Object.assign(v, { bets: this.bettors.map(({ id }) => ({ id, name: this.nameOf(id), bet: this.bets[id], slot: this.slots[id] ?? null })).sort((a, b) => b.bet - a.bet) });
    }
    return Object.assign(v, {
      turn: this.turn,
      results: this.results.map(r => ({ ...r, name: this.nameOf(r.id) })),
    });
  }

  debugView() { return { turn: this.turn }; }

  debugPlayer(p) {
    return { bet: this.bets[p.id] ?? null, slot: this.slots[p.id] ?? null, points: this.points[p.id] };
  }
}
