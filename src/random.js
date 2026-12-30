/** Il caso, passato a Room da fuori: i test ne usano uno ripetibile. */
export const chance = {
  /** Intero da 0 a n-1. */
  int: n => Math.floor(Math.random() * n),
  /** Intero da -n a n. */
  jitter: n => Math.floor(Math.random() * (2 * n + 1)) - n,
  coin: () => Math.random() < 0.5,
  id: () => crypto.randomUUID(),
};

/** Mescola l'array sul posto. */
export function shuffle(list, rnd) {
  for (let i = list.length; i > 1; i--) {
    const j = rnd.int(i);
    [list[i - 1], list[j]] = [list[j], list[i - 1]];
  }
  return list;
}
