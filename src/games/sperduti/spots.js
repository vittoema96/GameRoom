import { TOWNS } from './towns.js';

/**
 * I posti di Sperduti, pescati a caso ogni volta. Il giro (plan) decide i paesi; per ognuno si sceglie un centro abitato, ci si sposta un po'
 * a caso e si chiede a Google la foto ufficiale di Street View più vicina.
 */

/** È la ricerca che usa la mappa di Google nelle pagine web: senza chiave, ma non documentata, quindi può cambiare. Riceve solo le coordinate. */
const SEARCH = 'https://maps.googleapis.com/$rpc/google.internal.maps.mapsjs.v1.MapsJsInternalService/SingleImageSearch';
const TIMEOUT_MS = 4000;
const RADIUS_M = 800;
/** Foto attorno al punto. Su una strada dritta e isolata sono una ventina: di più vuol dire che c'è un incrocio, quindi un paese. */
const MIN_NEARBY = 24;
/** Le foto più piccole sono quelle dei primi anni, sfocate. */
const MIN_HEIGHT = 6656;

/** Quanto spesso esce ogni continente. */
const CONTINENTS = { Europa: 3, Asia: 3, 'Nord America': 2, 'Sud America': 2, Africa: 2, Oceania: 1 };

const KM_PER_DEGREE = 111.2;
const NAMES = new Intl.DisplayNames(['it'], { type: 'region' });
/** I nomi ufficiali che nessuno usa. */
const SHORT = { HK: 'Hong Kong' };
export const countryName = code => SHORT[code] ?? NAMES.of(code);

/** Un numero a caso da 0 a 1, dal caso della partita. */
const share = rnd => rnd.int(1_000_000) / 1_000_000;

/** Una voce di list, con probabilità proporzionale a weigh(voce). */
function weighted(list, weigh, rnd) {
  let left = share(rnd) * list.reduce((sum, x) => sum + weigh(x), 0);
  return list.find(x => (left -= weigh(x)) < 0) ?? list.at(-1);
}

/** I paesi di una partita: mai due volte lo stesso, e mai lo stesso continente due volte di fila. */
export function plan(rounds, rnd) {
  const used = new Set();
  let last = null;
  return Array.from({ length: rounds }, () => {
    const open = Object.keys(CONTINENTS).filter(c => c !== last && Object.keys(TOWNS[c]).some(code => !used.has(code)));
    last = weighted(open, c => CONTINENTS[c], rnd);
    const code = weighted(Object.keys(TOWNS[last]).filter(c => !used.has(c)), c => TOWNS[last][c].weight, rnd);
    used.add(code);
    return code;
  });
}

const listOf = code => Object.values(TOWNS).find(countries => code in countries)[code].towns.split(';').map(row => {
  const [name, lat, lng, thousands] = row.split('|');
  return { name, lat: Number(lat), lng: Number(lng), thousands: Number(thousands) };
});

/** Un punto a caso in un centro abitato del paese: metà delle volte una città da almeno 100.000 abitanti, se c'è. Più è grande, più ci si allontana dal centro. */
export function somewhere(code, rnd) {
  const towns = listOf(code);
  const cities = towns.filter(t => t.thousands >= 100);
  const small = towns.filter(t => t.thousands < 100);
  const list = cities.length && (rnd.coin() || !small.length) ? cities : small;
  const town = list[rnd.int(list.length)];
  const km = Math.min(3, 0.15 * Math.sqrt(town.thousands)) * Math.sqrt(share(rnd));
  const angle = 2 * Math.PI * share(rnd);
  return {
    town: town.name, lat: town.lat + (km * Math.sin(angle)) / KM_PER_DEGREE,
    lng: town.lng + (km * Math.cos(angle)) / KM_PER_DEGREE / Math.cos((town.lat * Math.PI) / 180),
  };
}

const request = ({ lat, lng }) => JSON.stringify([
  ['apiv3', null, null, null, 'US', null, null, null, null, null, [[false]]], [[null, null, lat, lng], RADIUS_M],
  // L'ultimo elenco chiede solo le foto ufficiali, senza quelle degli utenti.
  [null, ['it', 'IT'], null, null, null, null, null, null, [2], null, [[[2, true, 2]]]], [[1, 2, 3, 4, 8, 6]],
]);

/** Il posto descritto da una risposta di Google, o null se non va bene: nessuna foto, un interno, un altro paese, una strada isolata, una foto sfocata. */
export function read(answer, code, town) {
  const photo = answer?.[1];
  const [, place] = photo?.[5]?.[0] ?? [];
  const [, , lat, lng] = place?.[0] ?? [];
  const pano = photo?.[1]?.[1];
  if (!/^[\w-]{22}$/.test(pano) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (place[4] !== code || !(photo[2]?.[2]?.[0] >= MIN_HEIGHT) || !(photo[5][0][3]?.[0]?.length >= MIN_NEARBY)) return null;
  // Prima la via, se c'è, poi il comune: «Napoli, Campania». Senza due righe non si sa se è una via.
  const lines = photo[3]?.[2] ?? [];
  const city = lines.length > 1 ? lines.at(-1)?.[0]?.split?.(',')[0] : null;
  const see = Math.round(place[2]?.[0] ?? 0) % 360;
  return { pano, lat, lng, see, city: /^\p{Script=Latin}/u.test(city ?? '') ? city.slice(0, 60) : town, country: countryName(code) };
}

/** Un tentativo: il posto, o null se lì non c'è niente di buono. Lancia un errore se Google non risponde come previsto. */
export async function search(code, rnd, fetch) {
  const from = somewhere(code, rnd);
  const response = await fetch(SEARCH, { method: 'POST', headers: { 'Content-Type': 'application/json+protobuf' }, body: request(from), signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Street View: ${response.status}`);
  const answer = await response.json();
  // [[5, …]] è «nessuna foto», e [[0], …] una foto. Tutto il resto vuol dire che il servizio è cambiato.
  if (![0, 5].includes(answer?.[0]?.[0])) throw new Error('Street View: risposta sconosciuta');
  return read(answer, code, from.town);
}
