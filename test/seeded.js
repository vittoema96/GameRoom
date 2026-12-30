/** Caso ripetibile: stesso seme, stessa partita. */
export function seeded(seed) {
  let ids = 0;
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const int = n => Math.floor(next() * n);
  return { int, jitter: n => int(2 * n + 1) - n, coin: () => next() < 0.5, id: () => `id${ids++}` };
}
