/**
 * Distribuzione dei pezzi: tutti ricevono lo stesso numero di slogan e di disegni, mai i propri.
 * Funzioni pure: rnd è il caso di random.js. L'autore di un pezzo del gioco è null.
 */
import { shuffle } from '../../random.js';

const MIN_SLOGANS = 3;
const HAND_DRAWINGS = 3;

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

/** makeSlogan() crea uno slogan del gioco, con author null. */
export function dealSlogans(written, players, makeSlogan, rnd) {
  const pool = [...written];
  const size = slogansEach(written, players.length) * players.length;
  while (pool.length < size) pool.push(makeSlogan());
  return dealEvenly(pool, players, rnd);
}

/**
 * Sempre 3 disegni a testa. Se quelli nuovi non bastano (round 2) si aggiungono gli avanzi del round precedente, poi
 * quelli del gioco. makeDrawing() crea un disegno del gioco, con author null.
 */
export function dealDrawings(drawn, spare, players, makeDrawing, rnd) {
  const size = HAND_DRAWINGS * players.length;
  if (drawn.length > size) throw new Error('Al massimo 3 disegni a testa');
  const most = HAND_DRAWINGS * (players.length - 1);
  const counts = countByAuthor(drawn);
  const pool = [...drawn];
  for (const d of shuffle([...spare], rnd)) {
    const already = counts.get(d.author) ?? 0;
    if (pool.length === size || already === most) continue;
    counts.set(d.author, already + 1);
    pool.push(d);
  }
  while (pool.length < size) pool.push(makeDrawing());
  return dealEvenly(pool, players, rnd);
}
