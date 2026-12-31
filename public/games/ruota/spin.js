/** Il giro della ruota: dipende solo da dove si ferma e dal tempo passato, quindi è uguale su tutti i telefoni. */

/** Prima passa il cartello, poi la ruota parte e rallenta per tutto il tempo. */
export const LEAD_MS = 1400;
export const SPIN_MS = 9000;
export const LANDED_MS = LEAD_MS + SPIN_MS;
const LAPS = 6;

/** Di quanto è girata la ruota dopo ms. turn è dove si ferma, size un giro intero. */
export function turned(ms, turn, size) {
  const x = Math.max(0, Math.min(1, (ms - LEAD_MS) / SPIN_MS));
  return (turn + LAPS * size) * (1 - (1 - x) ** 3.4);
}

/** Lo spicchio davanti a un posto: lo stesso conto di sliceAt in src/games/ruota/wheel.js. */
export function facing({ slices, turnSize, slots }, slot, turn) {
  const at = ((((slot * turnSize) / slots - turn) % turnSize) + turnSize) % turnSize;
  return slices.findIndex(s => at < s.start + s.size);
}
