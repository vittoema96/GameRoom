import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { string } from '../../input.js';
import { STEP } from '../../points.js';
import { limitFor } from '../../stakes.js';

export const NIGHTS = 2;
/** Chi resta a casa. */
const GUARD = 'guard';

const NIGHT_MS = 30_000;
const LEAD_MS = 1600;
/** Le case si scoprono una alla volta, e in tante più in fretta. */
const HOUSES_MS = 12_000;
const HOUSE_MS = [700, 2400];
const REST_MS = 1800;
const LOOK_MS = 10_000;

/** Quando si scopre ogni casa. */
export function steps(count) {
  const each = Math.max(HOUSE_MS[0], Math.min(HOUSE_MS[1], HOUSES_MS / count));
  return Array.from({ length: count }, (_, k) => Math.round(LEAD_MS + k * each));
}
const revealMs = count => LEAD_MS + (count ? steps(count).at(-1) - LEAD_MS + REST_MS : 0);

/** Quanto tocca a ognuno dividendo points in n: a passi di STEP, così quello che uno perde lo prendono gli altri. */
const split = (points, n) => Math.floor(points / n / STEP) * STEP;

/**
 * Mani in Tasca. NIGHT: ognuno sceglie in segreto chi derubare, o resta a casa di guardia. DAWN: si scopre tutto, e i punti passano di
 * mano. Chi è fuori a rubare lascia la casa vuota. Due notti, e la somma dei punti di tutti non cambia mai.
 */
export class Tasca extends Game {
  static INFO = { name: 'Mani in Tasca', tagline: 'Ruba i punti agli altri, o fai la guardia ai tuoi', minPlayers: 3, closing: true };

  static PHASES = [['NIGHT', 'Notte'], ['DAWN', 'Alba'], ['FINAL', 'Fine']];
  static TOGETHER = ['NIGHT'];
  static SHOWS = ['DAWN'];

  static estimateMs(s, n, quick) {
    return NIGHTS * (quick ? 9000 + revealMs(Math.ceil(n / 2)) + 4000 : NIGHT_MS + revealMs(n) + LOOK_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    this.before = {};
    this.points = {};
    /** Il bottino massimo di una casa. */
    this.loot = 0;
    /** La scelta di questa notte, per id: GUARD o l'id di chi si deruba. */
    this.plans = {};
    /**
     * Le notti passate: { houses, change }. Una casa è { id, guarded, thieves, total, shares }, col bottino o la multa, e quanto ne tocca a
     * ogni ladro; change è quanto è cambiato ognuno.
     */
    this.nights = [];
  }

  /** I punti di uno in questo momento. */
  pointsOf(id) { return this.before[id] + this.points[id]; }
  /** Chi può essere derubato: chi è ancora in partita e ha qualcosa. */
  targetsOf(id) { return this.players.filter(t => t.id !== id && !t.left && this.pointsOf(t.id) > 0); }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    switch (body.type) {
      case 'plan': return this.plan(p, string(body.who));
      case 'rethink': return this.rethink(p);
      default: return false;
    }
  }

  plan(p, who) {
    this.requirePhase('NIGHT');
    if (who !== GUARD && !this.targetsOf(p.id).some(t => t.id === who)) throw new GameError('Scegli qualcun altro', 400);
    this.plans[p.id] = who;
    this.setDone(p, true);
  }

  rethink(p) {
    this.requirePhase('NIGHT');
    delete this.plans[p.id];
    this.setDone(p, false);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const { id } of this.players) {
      this.before[id] = this.earned[id] ?? 0;
      this.points[id] = 0;
    }
    // Il bottino di una casa, ogni notte: quanto si può puntare negli altri finali.
    this.loot = limitFor(Math.max(...Object.values(this.before)));
    this.#night();
  }

  #night() {
    this.plans = {};
    this.enter('NIGHT', NIGHT_MS);
  }

  advance() {
    if (this.phase === 'NIGHT') this.#dawn();
    else if (this.nights.length < NIGHTS) this.#night();
    else this.finish();
  }

  #dawn() {
    // Chi non sceglie, o non c'è, resta a casa.
    for (const { id } of this.players) this.plans[id] ??= GUARD;
    const change = Object.fromEntries(this.players.map(({ id }) => [id, 0]));
    const visited = this.players.map(({ id }) => ({ id, guarded: this.plans[id] === GUARD, thieves: this.players.filter(p => this.plans[p.id] === id).map(p => p.id) }))
      .filter(h => h.thieves.length);
    const had = Object.fromEntries(this.players.map(({ id }) => [id, this.pointsOf(id)]));
    // Prima le multe e poi i furti, su quello che resta: nessuno va mai sotto zero.
    const paid = {};
    for (const h of visited.filter(h => h.guarded)) {
      const fine = split(this.loot, h.thieves.length);
      // Chi ha meno della multa paga quello che ha.
      for (const id of h.thieves) { paid[id] = Math.min(fine, had[id]); change[id] -= paid[id]; }
      h.shares = h.thieves.map(id => paid[id]);
      h.total = h.shares.reduce((a, b) => a + b, 0);
      change[h.id] += h.total;
    }
    for (const h of visited.filter(h => !h.guarded)) {
      const each = split(Math.min(this.loot, had[h.id] - (paid[h.id] ?? 0)), h.thieves.length);
      h.shares = h.thieves.map(() => each);
      h.total = each * h.thieves.length;
      for (const id of h.thieves) change[id] += each;
      change[h.id] -= h.total;
    }
    for (const { id } of this.players) this.points[id] += change[id];
    // L'ultima è la casa più affollata. Mai per punti: l'ordine svelerebbe la classifica.
    visited.sort((a, b) => a.thieves.length - b.thieves.length);
    this.nights.push({ houses: visited, change });
    const reveal = revealMs(visited.length);
    this.enter('DAWN', reveal + LOOK_MS, reveal);
  }

  /** Quanto cambia il totale di ognuno, mai sotto zero. */
  standings() { return this.players.map(({ id }) => ({ id, points: this.points[id] })); }

  // ---------------------------------------------------------------- bot e debug

  /** Un bot su tre fa la guardia, gli altri rubano, più volentieri ai ricchi. */
  autofill(p) {
    if (this.phase !== 'NIGHT' || this.plans[p.id] !== undefined) return;
    const targets = this.targetsOf(p.id).sort((a, b) => this.pointsOf(b.id) - this.pointsOf(a.id));
    this.plans[p.id] = !targets.length || !this.rnd.int(3) ? GUARD : targets[Math.min(this.rnd.int(targets.length), this.rnd.int(targets.length))].id;
  }

  // ---------------------------------------------------------------- viste

  phaseView(me) {
    const v = this.screenPhase();
    if (!this.over) v.points = this.pointsOf(me.id);
    return this.phase === 'NIGHT' ? Object.assign(v, { plan: this.plans[me.id] ?? null, targets: this.targetsOf(me.id).map(t => t.id) }) : v;
  }

  /** I piani restano segreti fino all'alba, e i punti di ognuno fino alla classifica totale. */
  screenPhase() {
    if (this.over) return {};
    const v = { night: this.phase === 'NIGHT' ? this.nights.length + 1 : this.nights.length, nights: NIGHTS, loot: this.loot };
    const people = this.players.map(({ id }) => ({ id, name: this.nameOf(id) }));
    if (this.phase === 'NIGHT') return Object.assign(v, { people });
    const { houses, change } = this.nights.at(-1);
    return Object.assign(v, {
      people: people.map(p => ({ ...p, change: change[p.id] })).sort((a, b) => b.change - a.change),
      houses: houses.map(h => ({ ...h, name: this.nameOf(h.id), thieves: h.thieves.map(id => this.nameOf(id)) })),
      steps: steps(houses.length),
    });
  }

  debugPlayer(p) { return { plan: this.plans[p.id] ?? null, points: this.points[p.id] }; }
}
