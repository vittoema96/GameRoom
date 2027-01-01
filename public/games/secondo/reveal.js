/** La rivelazione di Al Secondo: il cronometro riparte e arriva all'ultimo tempo. Dipende solo dai numeri e dal tempo passato. */

/** Il cronometro corre fino a poco prima del primo tempo, poi rallenta tra i giocatori e si ferma a END_MS. */
export const RUSH_MS = 1200;
export const END_MS = 5600;

/** times e goals sono liste di millesimi: gli stop di tutti e i tempi giusti. Restituisce cosa segna il cronometro a un certo momento della rivelazione. */
export function sweep(times, goals) {
  const first = Math.min(...goals, ...times);
  const last = Math.max(...goals, ...times);
  const from = Math.max(0, first - Math.max(500, (last - first) * 0.15));
  return at => {
    if (at <= 0) return 0;
    if (at < RUSH_MS) return from * (at / RUSH_MS);
    return at >= END_MS ? last : from + (last - from) * ((at - RUSH_MS) / (END_MS - RUSH_MS));
  };
}
