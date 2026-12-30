/**
 * Quanti punti può fare al massimo una persona in un gioco intero, circa, contando tutti i round. È uguale per tutti i giochi,
 * perché la classifica totale somma i punti così come sono. Con più round ognuno vale meno, e il massimo resta questo.
 */
export const MAX_POINTS = 7000;

/** Arrotonda alla decina, come tutti i punti che si vedono. */
export const tens = points => Math.round(points / 10) * 10;
