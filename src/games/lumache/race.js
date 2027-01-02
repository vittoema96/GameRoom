/**
 * Le lumache, dalla favorita alla brocca: chance su TOTAL è la probabilità di arrivare prima, pays per quanto si moltiplica la puntata
 * se vince. Con la seconda e la terza arrivata ci si riprende una parte della puntata: vedi BACK. Le probabilità sono scelte perché tutte rendano in media quasi uguale.
 */
export const SNAILS = [
  { name: 'Saetta', pays: 2, chance: 320 },
  { name: "Bava d'Oro", pays: 3, chance: 225 },
  { name: 'Con Calma', pays: 4, chance: 180 },
  { name: 'Gino', pays: 5, chance: 145 },
  { name: 'Ultima Spiaggia', pays: 6, chance: 130 },
];
/** Quanto si riprende della puntata con la seconda e con la terza. */
export const BACK = [1, 0.5];
export const TOTAL = SNAILS.reduce((sum, s) => sum + s.chance, 0);

/** Quanto ci mette la prima, dopo il via. */
export const RACE_MS = 27_000;
/** Quanto arriva dopo ognuna rispetto a quella davanti, al minimo e al massimo: le prime due quasi insieme. */
const GAPS = [[250, 900], [500, 1400], [300, 1100], [300, 1100]];
/** L'ultima arriva al più tardi dopo questo tempo. */
export const LAST_MS = RACE_MS + GAPS.reduce((sum, [, max]) => sum + max, 0);
/** In quanti tratti si divide la corsa: in ognuno una lumaca va a una velocità diversa, e così ci si sorpassa. */
const LEGS = 8;

/** L'ordine di arrivo: prima si estrae chi vince, poi la seconda tra le altre, e così via, sempre con le stesse proporzioni. */
export function finishOrder(rnd) {
  const left = SNAILS.map((_, k) => k);
  const order = [];
  while (left.length) {
    let ball = rnd.int(left.reduce((sum, k) => sum + SNAILS[k].chance, 0));
    const at = left.findIndex(k => (ball -= SNAILS[k].chance) < 0);
    order.push(...left.splice(at, 1));
  }
  return order;
}

/** La corsa: per ogni lumaca quando arriva e a che punto è, da 0 a 1000, alla fine di ogni tratto. Il disegno è in public/games/lumache/track.js. */
export function race(rnd) {
  const order = finishOrder(rnd);
  const runs = [];
  let at = RACE_MS;
  order.forEach((k, place) => {
    if (place) at += GAPS[place - 1][0] + rnd.int(GAPS[place - 1][1] - GAPS[place - 1][0]);
    const paces = Array.from({ length: LEGS }, () => 10 + rnd.int(181));
    const sum = paces.reduce((a, b) => a + b);
    let run = 0;
    runs[k] = { ms: at, marks: paces.map(pace => Math.round(((run += pace) * 1000) / sum)) };
  });
  return { order, runs };
}
