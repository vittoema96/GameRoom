import { shuffle } from '../../random.js';
import { SPARE } from './spare.js';
import { MONUMENTS, ZONES } from './zones.js';

/**
 * I posti di Sperduti, cercati a caso ogni volta: una categoria, un posto, una zona con abbastanza negozi e locali attorno (zones.js), un punto lì
 * dentro, e si chiede a Google la foto ufficiale più vicina. Vanno bene solo le foto senza il nome di una via scritto sull'asfalto: il riquadro di
 * Google non permette di toglierlo.
 */

/** È la ricerca che usa la mappa di Google nelle pagine web: senza chiave, ma non documentata, quindi può cambiare. Riceve solo le coordinate. */
const SEARCH = 'https://maps.googleapis.com/$rpc/google.internal.maps.mapsjs.v1.MapsJsInternalService/SingleImageSearch';
const TIMEOUT_MS = 4000;
/** Le foto più piccole sono quelle dei primi anni, sfocate. */
const MIN_HEIGHT = 6656;

/** Fin dove Google cerca la foto, in metri: poco, per restare nella zona scelta. Un monumento si vede anche da più lontano. */
const RADIUS_M = { monumenti: 300 };
const NEAR_M = 45;
/** Quanto ci si sposta al massimo dal monumento, in metri. */
const AROUND_M = 250;
/** Il passo delle zone, in metri. */
const STEP_M = 55;
const M_PER_DEGREE = 111_200;
/** Foto che servono attorno, per poter camminare. */
const MIN_NEARBY = 4;

const NAMES = new Intl.DisplayNames(['it'], { type: 'region' });
/** I nomi ufficiali che nessuno usa. */
const SHORT = { HK: 'Hong Kong' };
export const countryName = code => SHORT[code] ?? NAMES.of(code);

const pick = (list, rnd) => list[rnd.int(list.length)];

/**
 * Le categorie di una partita, una per posto. Ogni cinque posti: una città famosa, un monumento, due cittadine qualsiasi e uno tra quartiere popolare,
 * cittadina del Nord e natura, che ha meno indizi e quindi esce al massimo una volta.
 */
export function plan(rounds, rnd) {
  const kinds = [];
  while (kinds.length < rounds) kinds.push(...shuffle(['citta', 'monumenti', 'cittadine', 'cittadine', pick(['quartieri', 'nord', 'natura'], rnd)], rnd));
  return kinds.slice(0, rounds);
}

const rows = text => text.trim().split('\n').map(row => row.split('|'));
const entry = (kind, [name, code, lat, lng, zones]) => ({ kind, name, code, lat: Number(lat), lng: Number(lng), zones });
const PLACES = Object.fromEntries([...Object.entries(ZONES), ['monumenti', MONUMENTS]].map(([kind, text]) => [kind, rows(text).map(row => entry(kind, row))]));

/** I caratteri delle zone: il primo vale -45 passi, l'ultimo 44. */
const SIGNS = Array.from({ length: 94 }, (_, k) => String.fromCharCode(33 + k)).filter(c => !'$\\`|'.includes(c)).join('');
const steps = sign => SIGNS.indexOf(sign) - 45;

/** Una voce a caso con un nome che non è in used. */
const fresh = (list, rnd, used) => pick(list.filter(({ name }) => !used.includes(name)), rnd);

/** Da dove parte una ricerca: { kind, name, code, at }. at è il punto da cercare. */
export function somewhere(kind, rnd, used = []) {
  const { zones, lat, lng, ...start } = fresh(PLACES[kind], rnd, used);
  let north = rnd.jitter(AROUND_M);
  let east = rnd.jitter(AROUND_M);
  if (zones) {
    const k = 2 * rnd.int(zones.length / 2);
    north = steps(zones[k]) * STEP_M + rnd.jitter(STEP_M >> 1);
    east = steps(zones[k + 1]) * STEP_M + rnd.jitter(STEP_M >> 1);
  }
  return { ...start, at: { lat: lat + north / M_PER_DEGREE, lng: lng + east / M_PER_DEGREE / Math.cos((lat * Math.PI) / 180) } };
}

/** Un posto con una foto già trovata, per quando Google non risponde. */
export function spare(kind, rnd, used = []) {
  const { name, code, photos } = fresh(rows(SPARE[kind]).map(([n, c, p]) => ({ kind, name: n, code: c, photos: p.split(';') })), rnd, used);
  const [lat, lng, see, pano] = pick(photos, rnd).split(',');
  return { pano, lat: Number(lat), lng: Number(lng), see: Number(see), city: name, country: countryName(code), from: name };
}

const request = ({ kind, at }) => JSON.stringify([
  ['apiv3', null, null, null, 'US', null, null, null, null, null, [[false]]], [[null, null, at.lat, at.lng], RADIUS_M[kind] ?? NEAR_M],
  // L'ultimo elenco chiede solo le foto ufficiali, senza quelle degli utenti.
  [null, ['it', 'IT'], null, null, null, null, null, null, [2], null, [[[2, true, 2]]]], [[1, 2, 3, 4, 8, 6]],
]);

/** Il nome da rivelare. Le foto sono senza via, quindi l'ultima riga è il comune: «Napoli, Campania». */
function title({ kind, name }, lines) {
  const line = lines?.at?.(-1)?.[0]?.split?.(',')[0] ?? '';
  const town = /^\p{Script=Latin}/u.test(line) ? line.slice(0, 60) : null;
  if (kind === 'cittadine') return town ?? name;
  // «Etna, Nicolosi», ma non «Parigi, Parigi». Per città, quartieri e cittadine del Nord basta il nome.
  return !town || ['citta', 'quartieri', 'nord'].includes(kind) || name.includes(town) || town.includes(name) ? name : `${name}, ${town}`;
}

/** Il posto descritto da una risposta di Google, o null se non va bene: nessuna foto, un interno, un altro paese, il nome di una via, una foto sfocata. */
export function read(answer, start) {
  const photo = answer?.[1];
  const scene = photo?.[5]?.[0];
  const place = scene?.[1];
  const [, , lat, lng] = place?.[0] ?? [];
  const pano = photo?.[1]?.[1];
  if (!/^[\w-]{22}$/.test(pano) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  // Gli interni: di negozi e uffici, o con il nome di un piano.
  if (photo[6]?.[5]?.[2] === 'innerspace' || place[3]?.[2]) return null;
  // Le foto fatte a piedi non dicono il paese.
  const code = place[4] ?? start.code;
  if (!code || (start.code && code !== start.code) || !(photo[2]?.[2]?.[0] >= MIN_HEIGHT)) return null;
  const around = scene[3]?.[0] ?? [];
  if (around.length < MIN_NEARBY) return null;
  // Il nome scritto sull'asfalto, qui e nelle foto attorno.
  if (scene[12] || around.some(other => other?.[3])) return null;
  const see = Math.round(place[2]?.[0] ?? 0) % 360;
  return { pano, lat, lng, see, city: title(start, photo[3]?.[2]), country: countryName(code), from: start.name };
}

/** Un tentativo: il posto, o null se lì non c'è niente di buono. Lancia un errore se Google non risponde come previsto. */
export async function search(kind, rnd, fetch, used) {
  const start = somewhere(kind, rnd, used);
  const response = await fetch(SEARCH, { method: 'POST', headers: { 'Content-Type': 'application/json+protobuf' }, body: request(start), signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Street View: ${response.status}`);
  const answer = await response.json();
  // [[5, …]] è «nessuna foto», e [[0], …] una foto. Tutto il resto vuol dire che il servizio è cambiato.
  if (![0, 5].includes(answer?.[0]?.[0])) throw new Error('Street View: risposta sconosciuta');
  return read(answer, start);
}
