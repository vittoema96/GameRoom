import { GameError } from '../../errors.js';
import { integer } from '../../input.js';
import { Stakes, winnings } from '../../stakes.js';
import { sliceAt, SLICES, SLOTS, TURN } from './wheel.js';

const PLACE_MS = 30_000;
/** La ruota gira, si ferma ed escono i risultati. Il giro vero e proprio dura SPIN_MS, in public/games/ruota/spin.js. */
export const REVEAL_MS = 12_000;
const LOOK_MS = 14_000;
/** Se non punta nessuno la ruota resta ferma: basta leggerlo. */
const EMPTY_REVEAL_MS = 1500;
const EMPTY_LOOK_MS = 5000;

/** Quanto si guadagna o si perde. before sono i punti che si avevano: la bancarotta li toglie tutti. */
export const gain = (bet, value, before) => (value === null ? -before : winnings(bet, value));

/**
 * O la va o la spacca, il finale della serata. BET: ognuno punta in segreto o passa. PLACE: si
 * scoprono le puntate e chi gioca mette il segnalino, mentre chi passa guarda. SPIN: un giro solo per tutti.
 */
export class Ruota extends Stakes {
  static INFO = { name: 'O la va o la spacca', tagline: 'Un giro di ruota per ribaltare la serata', minPlayers: 1, closing: true };

  static PHASES = [['BET', 'Puntate'], ['PLACE', 'Segnalini'], ['SPIN', 'Ruota'], ['FINAL', 'Fine']];
  static TOGETHER = ['BET', 'PLACE'];
  static SHOWS = ['SPIN'];

  static estimateMs(s, n, quick) { return quick ? 10_000 + 8000 + REVEAL_MS + 5000 : this.BET_MS + PLACE_MS + REVEAL_MS + LOOK_MS; }

  constructor(room, settings) {
    super(room, settings);
    /** Il posto del segnalino di chi ha puntato, per id. */
    this.slots = {};
    /** Di quanto gira la ruota, da 0 a TURN: si decide solo quando parte. */
    this.turn = null;
    /** Chi ha puntato, dal guadagno più alto: { id, bet, slot, slice, gain }. */
    this.results = [];
  }

  // ---------------------------------------------------------------- azioni

  play(p, body) { return body.type === 'place' ? this.place(p, integer(body.slot)) : super.play(p, body); }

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

  advance() {
    if (this.phase === 'BET') this.#closeBets();
    else if (this.phase === 'PLACE') this.#spin();
    else this.finish();
  }

  #closeBets() {
    if (!this.closeBets()) {
      this.enter('SPIN', EMPTY_REVEAL_MS + EMPTY_LOOK_MS, EMPTY_REVEAL_MS);
      return;
    }
    this.enter('PLACE', PLACE_MS);
    this.awaitOnly(id => this.bets[id]);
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

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'BET') this.bets[p.id] ??= this.botBet(p.id);
    if (this.phase === 'PLACE' && this.bets[p.id]) this.slots[p.id] ??= this.#freeSlot();
  }

  // ---------------------------------------------------------------- viste

  phaseView(me) { return this.phase === 'BET' ? Object.assign(this.screenPhase(), this.betView(me)) : this.screenPhase(); }

  screenPhase() {
    if (this.over) return {};
    const v = { slices: SLICES, turnSize: TURN, slots: SLOTS };
    if (this.phase === 'BET') return v;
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
