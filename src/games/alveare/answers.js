/**
 * Raggruppa risposte scritte a mano. Meglio lasciarne separate due uguali, che l'host può unire, che metterne insieme due diverse, che
 * nessuno può dividere: per questo «pesce» e «pesca» qui non sono la stessa cosa.
 */

/** Parole che da sole non dicono niente: «la macchina», «una mia macchina» e «avere una macchina» sono la stessa risposta. */
const SMALL = new Set(('il lo la i gli le un uno una l d di da a in con su per dei degli delle del dello della dell dal dallo dalla dagli dai dalle '
  + 'nel nello nella negli nei nelle sul sullo sulla sugli sui sulle al allo alla agli ai alle all col coi e ed o che troppo troppa troppi troppe '
  + 'mio mia miei mie tuo tua tuoi tue suo sua suoi sue essere avere fare poter potere saper sapere andare').split(' '));

/** Le parole che contano, in minuscolo e senza accenti. */
export function words(text) {
  const all = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
  const full = all.filter(w => !SMALL.has(w));
  return full.length ? full : all;
}

/** Come finisce il plurale, secondo come finisce il singolare. Vale la prima riga che va bene, così «pesca» fa «pesche» e mai «pesce». */
const PLURALS = [
  ['cia', 'ce', 'cie'], ['gia', 'ge', 'gie'], ['ista', 'isti', 'iste'], ['ma', 'me', 'mi'], ['ca', 'che'], ['ga', 'ghe'], ['a', 'e'],
  ['io', 'i'], ['co', 'chi', 'ci'], ['go', 'ghi', 'gi'], ['o', 'i'], ['e', 'i'],
];

function plurals(w) {
  const [end, ...others] = PLURALS.find(([last]) => w.endsWith(last)) ?? [''];
  return others.map(other => w.slice(0, -end.length) + other);
}

const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) > 2 && (plurals(a).includes(b) || plurals(b).includes(a)));
const sameWords = (a, b) => a.length === b.length && a.every((w, k) => sameWord(w, b[k]));

/** Sotto questa lunghezza una lettera diversa di solito è un'altra parola: «patto» e «piatto». */
const MIN_TYPO = 6;

/** Una lettera in più, in meno, diversa o scambiata con la vicina. Mai la prima, né solo l'ultima: «cognato» non è «cognata». */
function typo(a, b) {
  if (Math.min(a.length, b.length) < MIN_TYPO || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  if (a.length === b.length && k === a.length - 1) return false;
  const rest = (s, skip) => s.slice(k + skip);
  return rest(a, 1) === rest(b, 1) || rest(a, 1) === rest(b, 0) || rest(a, 0) === rest(b, 1)
    || (a[k] === b[k + 1] && a[k + 1] === b[k] && rest(a, 2) === rest(b, 2));
}

const whole = (a, b) => sameWords(a, b) || a.join('') === b.join('');
/** Una risposta più lunga che comincia o finisce con l'altra: «gelato al cioccolato» e «cioccolato». */
const inside = (long, short) => long.length > short.length && (sameWords(long.slice(0, short.length), short) || sameWords(long.slice(-short.length), short));

/** Le prove, dalla più sicura: la prima che trova una risposta sola decide. */
const TESTS = [whole, (a, b) => typo(a.join(''), b.join('')), inside];

/** La posizione in answers, [nome, ...altri modi di dirlo], di quello che si è scritto, o -1. */
function known(text, answers) {
  const mine = words(text);
  for (const test of TESTS) {
    const found = [...answers.keys()].filter(k => answers[k].some(other => test(mine, words(other))));
    if (found.length === 1) return found[0];
    if (found.length) return -1;
  }
  return -1;
}

const capital = text => text[0].toUpperCase() + text.slice(1);

/**
 * I gruppi di risposte uguali: { label, members }, dove texts è { id: testo } e answers le risposte previste. Quelle mai previste
 * si confrontano tra loro.
 */
export function group(texts, answers) {
  const groups = [];
  for (const [id, text] of Object.entries(texts)) {
    const k = known(text, answers);
    const twin = groups.find(g => (k >= 0 ? g.k === k : g.k < 0 && (TESTS.some(test => test(words(text), g.words)) || inside(g.words, words(text)))));
    if (twin) twin.members.push(id);
    else groups.push({ k, words: words(text), label: k >= 0 ? answers[k][0] : capital(text), members: [id] });
  }
  return groups.map(({ label, members }) => ({ label, members }));
}

/** Vero se il nome del gruppo non dice già quello che uno ha scritto. */
export const differs = (text, label) => !whole(words(text), words(label));
