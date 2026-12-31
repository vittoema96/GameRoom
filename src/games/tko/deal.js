/**
 * Distribuzione dei pezzi: tutti ricevono lo stesso numero di slogan e di disegni, mai i propri.
 * Funzioni pure: rnd è il caso di random.js. L'autore di un pezzo del gioco è null.
 */
import { shuffle } from '../../random.js';

const MIN_SLOGANS = 3;
export const HAND_DRAWINGS = 3;

/** Quanti pezzi ha scritto ogni autore, escluso il gioco. */
function countByAuthor(items) {
  const counts = new Map();
  for (const { author } of items) if (author !== null) counts.set(author, (counts.get(author) ?? 0) + 1);
  return counts;
}

/**
 * Slogan a testa: quanti bastano a distribuirli tutti in parti uguali, almeno 3. Chi ne ha scritti moltissimi alza il
 * numero, perché i suoi devono stare tutti nelle mani degli altri.
 */
export function slogansEach(written, playerCount) {
  const mostByOne = Math.max(0, ...countByAuthor(written).values());
  return Math.max(MIN_SLOGANS, Math.ceil(written.length / playerCount), Math.ceil(mostByOne / (playerCount - 1)));
}

/**
 * Mischia e distribuisce. Il pool deve essere un multiplo dei giocatori e nessuno può averne scritto più di quanti ne
 * stanno nelle mani altrui. Un pezzo finito al suo autore si scambia con uno a caso di un altro: con quelle due
 * condizioni lo scambio esiste sempre.
 */
export function dealEvenly(pool, players, rnd) {
  const each = pool.length / players.length;
  const most = Math.max(0, ...countByAuthor(pool).values());
  if (!Number.isInteger(each) || most > each * (players.length - 1)) throw new Error('Pool non distribuibile');
  const cards = shuffle([...pool], rnd);
  const owner = k => players[Math.floor(k / each)];
  for (let k = 0; k < cards.length; k++) {
    const me = owner(k);
    if (cards[k].author !== me) continue;
    const swaps = [];
    for (let j = 0; j < cards.length; j++) if (owner(j) !== me && cards[j].author !== me) swaps.push(j);
    const j = swaps[rnd.int(swaps.length)];
    [cards[k], cards[j]] = [cards[j], cards[k]];
  }
  return new Map(players.map((p, n) => [p, cards.slice(n * each, (n + 1) * each)]));
}

/** Aggiunge pezzi al pool finché non è pieno, saltando quelli di chi ne ha già most: di più non starebbero nelle mani degli altri. */
function fill(pool, extras, size, most) {
  const counts = countByAuthor(pool);
  for (const e of extras) {
    const already = counts.get(e.author) ?? 0;
    if (pool.length === size || already === most) continue;
    if (e.author !== null) counts.set(e.author, already + 1);
    pool.push(e);
  }
}

/** Se gli slogan scritti non bastano si aggiungono quelli dell'archivio, poi quelli del gioco: makeSlogan() ne crea uno, con author null. */
export function dealSlogans(written, archive, players, makeSlogan, rnd) {
  const pool = [...written];
  const each = slogansEach(written, players.length);
  const size = each * players.length;
  fill(pool, archive, size, each * (players.length - 1));
  while (pool.length < size) pool.push(makeSlogan());
  return dealEvenly(pool, players, rnd);
}

/**
 * Sempre 3 disegni a testa. Se quelli nuovi non bastano si aggiungono gli avanzi del round precedente (round 2), poi
 * quelli dell'archivio, poi quelli del gioco. makeDrawing() crea un disegno del gioco, con author null.
 */
export function dealDrawings(drawn, spare, archive, players, makeDrawing, rnd) {
  const size = HAND_DRAWINGS * players.length;
  if (drawn.length > size) throw new Error('Al massimo 3 disegni a testa');
  const most = HAND_DRAWINGS * (players.length - 1);
  const pool = [...drawn];
  fill(pool, shuffle([...spare], rnd), size, most);
  fill(pool, archive, size, most);
  while (pool.length < size) pool.push(makeDrawing());
  return dealEvenly(pool, players, rnd);
}

/** Un disegno dell'archivio in più a testa, o null se non ce n'è per tutti. */
export function dealExtra(archive, players, rnd) {
  const pool = [];
  fill(pool, archive, players.length, players.length - 1);
  return pool.length === players.length ? dealEvenly(pool, players, rnd) : null;
}
