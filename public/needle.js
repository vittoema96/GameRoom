/**
 * Il percorso di una lancetta che tiene sulle spine: due corse da un capo all'altro, due esitazioni e una molla che si ferma
 * sulla risposta. Dipende solo dal tempo passato, quindi tutti vedono la stessa cosa e chi ricarica riprende da dove sono gli altri.
 */

/** Le tappe, in millesimi. La lancetta si ferma a LAND_MS. */
export const SWEEP = [1300, 2200, 3000];
const FIRST = [3700, 4400];
const SECOND = [5000, 5700];
export const LAND_MS = 7600;
/** I momenti in cui la lancetta esita, con l'indice della tappa. */
export const HOLDS = [FIRST, SECOND];

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const smooth = t => t * t * (3 - 2 * t);

/** La lancetta che esce dalla barra rimbalza sul bordo. */
export const bounce = x => clamp(x < 0 ? -x / 2 : x > 1 ? 1 - (x - 1) / 2 : x, 0, 1);

/** Dove sta la lancetta a ogni momento, da 0 a 1: esita su one e poi su two, e si ferma su target. */
export function needle(target, one, two) {
  const path = [[0, 0], [SWEEP[0], 0], [SWEEP[1], 0.97], [SWEEP[2], 0.06], [FIRST[0], one], [FIRST[1], one], [SECOND[0], two], [SECOND[1], two]];
  return ms => {
    if (ms >= LAND_MS) return target;
    const from = Math.max(0, path.filter(([at]) => at <= ms).length - 1);
    const [at, x] = path[from];
    if (from === path.length - 1) {
      // Una molla che si ferma sulla risposta: oscilla sempre di meno, e gli ultimi passaggi sono piccolissimi.
      const t = (ms - at) / (LAND_MS - at);
      const turn = 2 * Math.PI * 3.25 * t;
      const kick = x < target ? 0.3 : -0.3;
      return bounce(target + Math.exp(-4.2 * t) * (1 - t ** 4) * ((x - target) * Math.cos(turn) + kick * Math.sin(turn)));
    }
    const [until, next] = path[from + 1];
    // Mentre esita trema.
    if (next === x) return from ? clamp(x + 0.007 * Math.sin(ms / 26), 0, 1) : x;
    return x + (next - x) * smooth((ms - at) / (until - at));
  };
}
