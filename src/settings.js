/**
 * Impostazioni di un gioco, modificabili dall'host in lobby. needs nasconde quelle che al momento non servono: per
 * esempio { ROUNDS: 2 } la mostra solo con almeno 2 round.
 */
export const setting = (group, label, unit, step, initial, min, max, needs) => ({ group, label, unit, step, initial, min, max, needs });

export const defaults = settings => Object.fromEntries(Object.entries(settings).map(([key, s]) => [key, s.initial]));
