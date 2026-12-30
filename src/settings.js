/**
 * Impostazioni di un gioco, modificabili dall'host in lobby. needs nasconde quelle che al momento non servono: per
 * esempio { ROUNDS: 2 } la mostra solo con almeno 2 round. initial vale se il gioco non dice altro in lengths() o usual().
 */
export const setting = (group, label, unit, step, initial, min, max, needs) => ({ group, label, unit, step, initial, min, max, needs });

/** Le durate tra cui sceglie l'host, uguali per tutti i giochi: ognuno dice in lengths() cosa cambia. */
export const LENGTHS = ['short', 'medium', 'long'];

export const defaults = settings => Object.fromEntries(Object.entries(settings).map(([key, s]) => [key, s.initial]));
