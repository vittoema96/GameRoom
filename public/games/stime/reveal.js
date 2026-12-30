/**
 * La rivelazione di Stime: la scala della barra e il percorso della lancetta. Dipende solo dai numeri e dal tempo passato, quindi
 * tutti vedono la stessa cosa e chi ricarica riprende da dove sono gli altri.
 */

/** Le tappe, in millesimi. La lancetta si ferma a LAND_MS; il resto di COUNT_MS serve per guardare il numero da solo. */
const SWEEP = [1300, 2200, 3000];
const FIRST = [3700, 4400];
const SECOND = [5000, 5700];
export const LAND_MS = 7600;
/** I momenti in cui la lancetta esita, con l'indice della tappa. */
export const HOLDS = [FIRST, SECOND];

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smooth = t => t * t * (3 - 2 * t);
const median = sorted => sorted[(sorted.length - 1) >> 1];

/** Gli estremi che contengono questi numeri, con un po' d'aria. */
function around(values) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const air = (high - low || high || 1) * 0.14;
  return [Math.max(0, low - air), high + air];
}

/** Dove cade un numero sulla scala, da 0 a 1. Quelli fuori restano sul bordo. */
export const place = (value, [low, high]) => clamp((value - low) / (high - low), 0, 1);

/** La lancetta che esce dalla barra rimbalza sul bordo. */
const bounce = x => clamp(x < 0 ? -x / 2 : x > 1 ? 1 - (x - 1) / 2 : x, 0, 1);

/** values sono le stime. */
export function reveal(values, answer) {
  const sorted = [...values].sort((a, b) => a - b);
  const byDistance = [...values].sort((a, b) => Math.abs(a - answer) - Math.abs(b - answer));
  // La prima scala dipende solo dalle stime, per non far capire dov'è la risposta. Una stima enorme non deve schiacciare le altre.
  const first = around(sorted.length ? sorted.filter(v => v <= 4 * median(sorted)) : [0, 2 * answer]);
  // L'ultima contiene la risposta, la stima migliore e quelle che non sono lontanissime.
  const last = around([answer, ...byDistance.filter((v, k) => k === 0 || v <= 3 * answer)]);
  const target = place(answer, last);

  // Le due esitazioni: su una stima qualunque, poi dall'altra parte della risposta. Il miglior piazzato può capitare come gli altri.
  const shown = sorted.filter(v => v <= last[1]);
  const pick = list => list[(answer + values.length) % list.length];
  const one = shown.length ? pick(shown) : null;
  const across = one === null ? [] : shown.filter(v => (one < answer ? v > answer : v < answer));
  const two = across.length ? pick(across) : null;
  const xOne = one === null ? 0.7 : place(one, last);
  const xTwo = two === null ? bounce(target + (xOne < target ? 0.24 : -0.24)) : place(two, last);

  const path = [[0, 0], [SWEEP[0], 0], [SWEEP[1], 0.97], [SWEEP[2], 0.06], [FIRST[0], xOne], [FIRST[1], xOne], [SECOND[0], xTwo], [SECOND[1], xTwo]];

  return {
    /** Le stime su cui la lancetta esita, una per HOLDS; null se lì non c'è nessuno. */
    stops: [one, two],
    first,
    last,
    /** La scala cambia durante le due corse da un capo all'altro. */
    scale(ms) {
      const t = smooth(clamp((ms - SWEEP[0]) / (SWEEP[2] - SWEEP[0]), 0, 1));
      return [0, 1].map(k => first[k] + (last[k] - first[k]) * t);
    },
    /** Dove sta la lancetta, da 0 a 1. */
    needle(ms) {
      if (ms >= LAND_MS) return target;
      const from = path.findLastIndex(([at]) => at <= ms);
      const [at, x] = path[Math.max(0, from)];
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
    },
  };
}
