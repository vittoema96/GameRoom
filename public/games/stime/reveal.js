import { bounce, clamp, needle, smooth, SWEEP } from '../../needle.js';

/** La rivelazione di Stime: la scala della barra e dove esita la lancetta. Dipende solo dai numeri e dal tempo passato. */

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
    /** Dove sta la lancetta a ogni momento, da 0 a 1. */
    needle: needle(target, xOne, xTwo),
  };
}
