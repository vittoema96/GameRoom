/**
 * I punti, uguali in tutti i giochi. Contando tutti i round un gioco mette in palio circa GAME_POINTS a testa, perché la classifica totale
 * somma i punti così come sono: con più round ognuno vale meno, e il totale resta questo.
 */
export const GAME_POINTS = 6000;

/** Tutti i punti che si vedono sono multipli di questo, anche quelli che vengono da una formula. */
export const STEP = 25;
export const rounded = points => Math.round(points / STEP) * STEP;

/** Quanto vale un round, in una partita di rounds round: sempre centinaia tonde. */
export const stakeFor = rounds => Math.max(100, Math.round(GAME_POINTS / rounds / 100) * 100);

/**
 * Il podio, uguale in tutti i giochi: tutto il premio al primo posto, metà al secondo, un quarto al terzo. L'ultimo non ci sale mai, quindi
 * in 3 i posti sono due e da soli nessuno. place parte da 0, e a pari merito si ha lo stesso posto.
 */
export const podium = (place, players, prize) => (place < Math.min(3, players - 1) ? rounded(prize / 2 ** place) : 0);
/** I premi del podio, per le regole. */
export const prizes = (players, prize) => [0, 1, 2].map(place => podium(place, players, prize)).filter(Boolean);

/**
 * Quanto vale un round nei giochi in cui vince chi ci va più vicino: metà per la vicinanza e metà al primo posto. Da soli non c'è un podio, e
 * tutto viene dalla vicinanza.
 */
export function nearAndPodium(rounds, players) {
  const stake = stakeFor(rounds);
  return players > 1 ? { near: stake / 2, podio: stake / 2 } : { near: stake, podio: 0 };
}
