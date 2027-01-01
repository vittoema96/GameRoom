import { GameError } from './errors.js';
import { Game } from './game.js';
import { integer } from './input.js';
import { tens } from './points.js';

export const MIN_BET = 50;
/**
 * Quanto si può rischiare al massimo, uguale per tutti: una parte dei punti di chi è in testa, arrotondata a 50. Così conta allo stesso
 * modo dopo un gioco o dopo sei, e chi è indietro può rischiare in proporzione di più.
 */
export const limitFor = (most, share) => Math.max(MIN_BET, Math.round(most / share / MIN_BET) * MIN_BET);

/** Quanto si guadagna o si perde moltiplicando la puntata. */
export const winnings = (bet, times) => (Number.isInteger(times) ? bet * times : tens(bet * times)) - bet;

/**
 * La base dei finali in cui si punta: la prima fase è BET, con la classifica fatta fin qui, e ognuno punta in segreto o salta. Chi non
 * decide in tempo salta: nessuno rischia punti senza averlo confermato. Le schermate comuni stanno in public/stakes.js.
 */
export class Stakes extends Game {
  /** Si punta al massimo una parte dei punti di chi è in testa: uno diviso SHARE. */
  static SHARE = 4;
  static BET_MS = 40_000;

  constructor(room, settings) {
    super(room, settings);
    /** I punti di ognuno prima del finale, per id. */
    this.before = {};
    /** Le puntate, per id: 0 se si salta. Chi non ha deciso non c'è. */
    this.bets = {};
    /** Quanto cambia il totale di ognuno, per id. */
    this.points = {};
  }

  get bettors() { return this.players.filter(p => this.bets[p.id]); }
  /** Il massimo per uno: mai più dei punti che ha. */
  capOf(id) { return Math.min(limitFor(Math.max(...Object.values(this.before)), this.constructor.SHARE), this.before[id]); }

  play(p, body) {
    switch (body.type) {
      case 'bet': return this.bet(p, integer(body.points));
      case 'rethink': return this.rethink(p);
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

  start() {
    for (const { id } of this.players) {
      this.before[id] = this.earned[id] ?? 0;
      this.points[id] = 0;
    }
    this.enter('BET', this.constructor.BET_MS);
    // Chi non ha punti non ha niente da decidere.
    for (const p of this.players) if (!this.before[p.id]) this.bets[p.id] = 0;
    this.awaitOnly(id => this.before[id]);
  }

  /** In questa fase si aspetta solo chi c'entra: gli altri guardano. */
  awaitOnly(involved) { for (const p of this.players) if (!involved(p.id)) p.game.done = true; }

  /** Chiude le puntate e dice se qualcuno rischia. */
  closeBets() {
    for (const { id } of this.players) this.bets[id] ??= 0;
    return this.bettors.length > 0;
  }

  /** Quanto cambia il totale di ognuno: qui i punti possono essere negativi, ma mai più di quelli che si avevano. */
  standings() { return this.players.map(({ id }) => ({ id, points: this.points[id] })); }

  /** Un bot su quattro salta, gli altri puntano da un quinto a tutto. */
  botBet(id) {
    const cap = this.capOf(id);
    if (!cap || !this.rnd.int(4)) return 0;
    const bet = Math.round((cap * (20 + this.rnd.int(81))) / 100 / MIN_BET) * MIN_BET;
    return Math.min(cap, Math.max(MIN_BET, bet));
  }

  /** La fase BET, per chi guarda. */
  betView(me) {
    const cap = this.capOf(me.id);
    return {
      totals: this.players.map(({ id }) => ({ id, name: this.nameOf(id), points: this.before[id] })).sort((a, b) => b.points - a.points),
      cap, floor: Math.min(MIN_BET, cap), bet: this.bets[me.id] ?? null,
    };
  }
}
