import { load } from '/drawing.js';
import { act } from '/room.js';
import { toggle } from '/sound.js';

/**
 * L'archivio di T-KO su questo telefono: i disegni e gli slogan delle magliette che hanno vinto, anche degli altri, e chi li ha fatti.
 * Entrando in partita il telefono dice cosa ha; se la stanza chiede un disegno glielo manda. Le regole stanno in
 * src/games/tko/archive.js.
 *
 * { drawings: [{ id, by, fabric, strokes, times }], slogans: [{ text, by, times }] }, dal più vecchio.
 */
const STORE = 'game-room-tko-archive';
const PHONE = 'game-room-phone';
const SHARE = 'game-room-tko-share';
const MAX_DRAWINGS = 100;
const MAX_SLOGANS = 1000;
/** Quanti slogan si offrono a partita: quelli tornati meno volte. */
const OFFERED = 60;
/** I browser danno circa 5 MB a sito, e qualcuno conta due byte a carattere: così resta spazio per il resto. */
const MAX_CHARS = 1_200_000;

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };

/** Le coordinate come differenze dal punto prima, un carattere l'una: in JSON un disegno occuperebbe quattro volte tanto. */
const BASE = 0x500;
export const pack = strokes => strokes.map(({ c, w, p }) => [c, w, p.map((n, k) => String.fromCharCode(BASE + n - (p[k - 2] ?? 0))).join('')]);
export const unpack = strokes => strokes.map(([c, w, text]) => {
  const p = [];
  for (let k = 0; k < text.length; k++) p.push(text.charCodeAt(k) - BASE + (p[k - 2] ?? 0));
  return { c, w, p };
});

export function archive() {
  try {
    const { drawings, slogans } = JSON.parse(read(STORE));
    if (Array.isArray(drawings) && Array.isArray(slogans)) return { drawings, slogans };
  } catch { /* vuoto o rovinato */ }
  return { drawings: [], slogans: [] };
}

/** Oltre i limiti escono i più vecchi. */
function save({ drawings, slogans }) {
  const kept = { drawings: drawings.slice(-MAX_DRAWINGS), slogans: slogans.slice(-MAX_SLOGANS) };
  let text = JSON.stringify(kept);
  while (kept.drawings.length && (text.length > MAX_CHARS || !write(STORE, text))) {
    kept.drawings.splice(0, Math.ceil(kept.drawings.length / 10));
    text = JSON.stringify(kept);
  }
  if (!kept.drawings.length) write(STORE, text);
}

/** Un id a caso che resta su questo telefono: serve solo a non dare a qualcuno i suoi pezzi. */
function phoneId() {
  let id = read(PHONE);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
    write(PHONE, id);
  }
  return id;
}

let sharing = read(SHARE) !== '0';

export const shareToggle = () => toggle(() => sharing, () => ['tee', 'I miei pezzi possono tornare in altre partite'], () => {
  sharing = !sharing;
  write(SHARE, sharing ? '1' : '0');
  act('sharing', { on: sharing }, { quiet: true });
});

const key = text => text.toLowerCase();

function catalog() {
  const { drawings, slogans } = archive();
  const least = [...slogans].sort((a, b) => a.times - b.times).slice(0, OFFERED);
  return { phone: phoneId(), share: sharing, drawings: drawings.map(({ id, by, times }) => ({ id, by, times })), slogans: least };
}

function lend(id) {
  const drawing = archive().drawings.find(d => d.id === id);
  return drawing && act('lend', { id, fabric: drawing.fabric, strokes: unpack(drawing.strokes) }, { quiet: true });
}

/** Segna quante volte sono tornati i pezzi che ha già, e aggiunge quelli nuovi. */
async function keep(room, { drawings, slogans, used }) {
  const known = new Set(archive().drawings.map(d => d.id));
  const sheets = await Promise.all(drawings.filter(d => !known.has(d.id)).map(async ({ id, piece, by, fabric }) => (
    { id, by, fabric, strokes: pack((await load(room, piece)).strokes), times: 0 })));
  // Si rilegge adesso: mentre si scaricavano i disegni l'archivio può essere cambiato.
  const all = archive();
  const before = JSON.stringify(all);
  for (const d of sheets) if (!all.drawings.some(x => x.id === d.id)) all.drawings.push(d);
  for (const { text, by } of slogans) if (!all.slogans.some(x => key(x.text) === key(text))) all.slogans.push({ text, by, times: 0 });
  for (const d of all.drawings) d.times = Math.max(d.times, used.drawings[d.id] ?? 0);
  for (const s of all.slogans) s.times = Math.max(s.times, used.slogans[key(s.text)] ?? 0);
  if (JSON.stringify(all) !== before) save(all);
}

/** Le richieste in corso: la vista cambia spesso, e ognuna si fa una volta sola. */
const busy = new Set();
async function once(name, run) {
  if (busy.has(name)) return;
  busy.add(name);
  try { await run(); } catch { /* si riprova alla prossima vista */ } finally { busy.delete(name); }
}

/** L'ultimo elenco conservato per intero: in finale la vista cambia spesso, l'elenco no. */
let kept = '';

/** A ogni vista: risponde alla stanza e conserva quello che ha vinto. */
export function sync(view) {
  const { code } = view;
  if (view.askCatalog) once('catalog', () => act('catalog', catalog, { quiet: true }));
  for (const id of view.lend ?? []) once(`lend ${id}`, () => lend(id));
  if (!view.archive) return;
  const list = JSON.stringify([code, view.archive]);
  if (list !== kept) once(list, async () => { await keep(code, view.archive); kept = list; });
}
