/** Confronto tra risposte scritte a mano: contano le parole piene, non articoli, preposizioni, accenti o desinenze. */

const SMALL = new Set(('il lo la i gli le un uno una l d di da a in con su per dei degli delle del dello della dell dal dallo dalla dagli dai dalle '
  + 'nel nello nella negli nei nelle sul sullo sulla sugli sui sulle al allo alla agli ai alle col coi e').split(' '));

function words(text) {
  const all = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
  const full = all.filter(w => !SMALL.has(w));
  // Singolare e plurale, maschile e femminile valgono uguale: "rana" e "le rane".
  return (full.length ? full : all).map(w => w.replace(/(?<=..)[aeiou]+$/, ''));
}

/** Vero se tra due parole c'è al massimo un errore di battitura: una lettera in più, in meno o diversa. */
function nearly(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  const rest = (s, skip) => s.slice(k + skip);
  return rest(a, 1) === rest(b, 1) || rest(a, 1) === rest(b, 0) || rest(a, 0) === rest(b, 1);
}

/** Due risposte che a leggerle sono la stessa cosa. */
export function same(one, other) {
  const a = words(one);
  const b = words(other);
  return a.length === b.length && a.every((w, k) => nearly(w, b[k]));
}

/**
 * Chi scrive "un ragno" quando la verità è "un ragno morto" ha indovinato, e così chi aggiunge un dettaglio: basta che la
 * parola principale sia la stessa e che manchi al massimo metà delle altre.
 */
export function guessed(text, answer) {
  if (same(text, answer)) return true;
  const a = words(text);
  const b = words(answer);
  if (!a.length || !nearly(a[0], b[0])) return false;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.every(w => long.some(x => nearly(w, x))) && a.length * 2 >= b.length;
}
