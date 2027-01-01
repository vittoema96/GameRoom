/** I segni di un tentativo, uno per lettera: "o" al posto giusto, "x" in un altro posto, "-" assente. */

/** Cosa si sa di ogni lettera dopo questi tentativi: il segno migliore che ha avuto, "o", "x" o "-". */
export function known(rows) {
  const best = {};
  for (const { word, marks } of rows) {
    [...word].forEach((c, k) => { if (!best[c] || '-xo'.indexOf(marks[k]) > '-xo'.indexOf(best[c])) best[c] = marks[k]; });
  }
  return best;
}

export const KIND = { o: 'cin-right', x: 'cin-near', '-': 'cin-none' };
export const SPOKEN = { o: 'posto giusto', x: 'altro posto', '-': 'non c\'è' };
