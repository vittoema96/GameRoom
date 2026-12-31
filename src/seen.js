/**
 * Le domande già viste. Ogni telefono tiene il conto delle sue e lo manda quando entra; qui si sceglie quella che i presenti hanno
 * visto meno. Una storia è { gioco: { codice: [quante volte, quando l'ultima] } }, con quando in minuti.
 */

/** Oltre non si conta: un telefono manomesso non deve pesare più di tutti gli altri insieme. */
const MAX_TIMES = 99;

const codes = new WeakMap();

/** Il codice di ogni elemento di una lista: il suo id o, se non ce l'ha, uno ricavato dal testo. Cambiare l'ordine non rovina i conti. */
export function codesOf(list) {
  if (!codes.has(list)) codes.set(list, list.map(item => String(item.id ?? hash(item.word ?? item.text ?? item))));
  return codes.get(list);
}

/** FNV-1a a 32 bit. */
function hash(text) {
  let h = 0x811c9dc5;
  for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193);
  return (h >>> 0).toString(36);
}

/** Quello che manda un telefono, ripulito: solo i giochi e i codici che esistono. pools è { gioco: lista }. */
export function parseHistory(raw, pools) {
  const history = {};
  for (const [game, list] of Object.entries(pools)) {
    if (!raw || !Object.hasOwn(raw, game) || !raw[game]) continue;
    const known = new Set(codesOf(list));
    history[game] = Object.fromEntries(Object.entries(raw[game]).filter(([code, entry]) => known.has(code) && Array.isArray(entry)
      && entry.length === 2 && entry.every(n => Number.isSafeInteger(n) && n > 0)).map(([code, [times, at]]) => [code, [Math.min(MAX_TIMES, times), at]]));
  }
  return history;
}

/** Due storie della stessa persona. Raccontano in parte le stesse volte, quindi vale il conto più alto e non la somma. */
export function merge(a = {}, b = {}) {
  const both = { ...a };
  for (const [game, entries] of Object.entries(b)) {
    both[game] = { ...a[game] };
    for (const [code, [times, at]] of Object.entries(entries)) {
      const [t, last] = both[game][code] ?? [0, 0];
      both[game][code] = [Math.max(t, times), Math.max(last, at)];
    }
  }
  return both;
}

/**
 * La posizione in list dell'elemento visto meno volte, sommando tutte le storie. A pari merito quello visto più tempo fa, poi a caso.
 */
export function leastSeen(list, game, histories, rnd) {
  let best = [];
  let least = [Infinity, 0];
  codesOf(list).forEach((code, k) => {
    let times = 0;
    let last = 0;
    for (const history of histories) {
      const entry = history[game]?.[code];
      if (!entry) continue;
      times += entry[0];
      last = Math.max(last, entry[1]);
    }
    const order = times - least[0] || last - least[1];
    if (order < 0) { best = []; least = [times, last]; }
    if (order <= 0) best.push(k);
  });
  return best[rnd.int(best.length)];
}
