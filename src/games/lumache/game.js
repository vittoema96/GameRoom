import { GameError } from '../../errors.js';
import { integer } from '../../input.js';
import { Stakes, winnings } from '../../stakes.js';
import { LAST_MS, race, SNAILS } from './race.js';

/** Prima del via si vede chi ha puntato su chi. Lo stesso valore sta in public/games/lumache/track.js. */
export const LEAD_MS = 5000;
export const REVEAL_MS = LEAD_MS + LAST_MS + 1200;
const LOOK_MS = 12_000;
/** Se non punta nessuno non si corre: basta leggerlo. */
const EMPTY_REVEAL_MS = 1500;
const EMPTY_LOOK_MS = 5000;

/** Gran Premio delle Lumache. BET: si sceglie una lumaca e quanto puntare, in segreto. RACE: la corsa, uguale per tutti, e i risultati. */
export class Lumache extends Stakes {
  static INFO = { name: 'Gran Premio delle Lumache', tagline: 'Punta sulla lumaca giusta e sgolati', minPlayers: 1, closing: true };

  static PHASES = [['BET', 'Puntate'], ['RACE', 'Corsa'], ['FINAL', 'Fine']];
  static TOGETHER = ['BET'];
  static SHOWS = ['RACE'];
  static BET_MS = 45_000;
  /** La brocca paga otto volte: si rischia la metà che alla ruota. */
  static SHARE = 8;

  static estimateMs(s, n, quick) { return quick ? 12_000 + REVEAL_MS + 4000 : this.BET_MS + REVEAL_MS + LOOK_MS; }

  constructor(room, settings) {
    super(room, settings);
    /** La lumaca di chi ha puntato, per id. */
    this.snails = {};
    /** L'ordine di arrivo e l'andamento di ognuna: si decide solo al via. */
    this.race = null;
  }

  play(p, body) { return body.type === 'bet' ? this.bet(p, integer(body.points), body.snail) : super.play(p, body); }

  bet(p, points, snail) {
    this.requirePhase('BET');
    if (points !== 0 && !SNAILS[integer(snail)]) throw new GameError('Scegli una lumaca', 400);
    const before = this.snails[p.id];
    // Prima di super: se erano tutti pronti si parte subito.
    this.snails[p.id] = points ? integer(snail) : undefined;
    try { super.bet(p, points); } catch (e) { this.snails[p.id] = before; throw e; }
  }

  advance() {
    if (this.phase === 'BET') this.#race();
    else this.finish();
  }

  #race() {
    if (!this.closeBets()) {
      this.enter('RACE', EMPTY_REVEAL_MS + EMPTY_LOOK_MS, EMPTY_REVEAL_MS);
      return;
    }
    this.race = race(this.rnd);
    for (const { id } of this.bettors) this.points[id] = winnings(this.bets[id], this.#times(id));
    this.enter('RACE', REVEAL_MS + LOOK_MS, REVEAL_MS);
  }

  #times(id) {
    const place = this.race.order.indexOf(this.snails[id]);
    return place === 0 ? SNAILS[this.snails[id]].pays : place === 1 ? 1 : 0;
  }

  autofill(p) {
    if (this.phase !== 'BET' || this.bets[p.id] !== undefined) return;
    this.bets[p.id] = this.botBet(p.id);
    if (this.bets[p.id]) this.snails[p.id] = this.rnd.int(SNAILS.length);
  }

  phaseView(me) {
    return this.phase === 'BET' ? Object.assign(this.betView(me), { snails: this.#snails(), snail: this.snails[me.id] ?? null }) : this.screenPhase();
  }

  #snails() { return SNAILS.map(({ name, pays }) => ({ name, pays })); }

  /** Durante le puntate lo schermo comune mostra le lumache, non chi ha puntato. */
  screenPhase() {
    if (this.over) return {};
    const snails = this.#snails();
    if (this.phase === 'BET') return { snails };
    return {
      snails, race: this.race,
      results: this.bettors.map(({ id }) => ({ id, name: this.nameOf(id), bet: this.bets[id], snail: this.snails[id], times: this.#times(id), gain: this.points[id] })).sort((a, b) => b.gain - a.gain),
    };
  }

  debugView() { return { order: this.race?.order ?? null }; }
  debugPlayer(p) { return { bet: this.bets[p.id] ?? null, snail: this.snails[p.id] ?? null, points: this.points[p.id] }; }
}
