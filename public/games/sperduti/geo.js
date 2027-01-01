/** Conti sulla sfera e tempi della rivelazione, uguali per il server e per i telefoni. */

/** Quanto dura la rivelazione sulla mappa: le puntine, il posto vero, le linee. Poi escono i punti. */
export const REVEAL_MS = 6500;
/** Quanto dura in più se qualcuno è andato vicino, e la mappa si stringe lì. */
export const ZOOM_MS = 3500;

/** Entro quanti chilometri si è andati abbastanza vicini da meritare lo zoom. */
const CLOSE_KM = 200;

/** Chi si vede nello zoom: i più vicini, dal primo. Chi è molto più lontano del primo resta fuori, se no il primo finirebbe sopra al posto. */
export const closest = results => results.filter(({ km }) => km <= Math.min(CLOSE_KM, Math.max(5, 4 * results[0].km)));
/** Quanto dura la rivelazione di questi risultati, in ordine di distanza. */
export const revealMs = results => REVEAL_MS + (closest(results).length ? ZOOM_MS : 0);

const RAD = Math.PI / 180;
const EARTH_KM = 6371;

/** La longitudine tra -180 e 180. */
export const wrap = lng => ((lng + 180) % 360 + 360) % 360 - 180;
/** La longitudine più vicina a around, anche oltre i 180 gradi: così una linea sul Pacifico non attraversa tutta la mappa. */
export const near = (lng, around) => around + wrap(lng - around);

/** Distanza in linea d'aria, sulla sfera: rispetto all'ellissoide sbaglia al massimo dello 0,5%. */
export function distance(a, b) {
  const h = Math.sin((b.lat - a.lat) * RAD / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((b.lng - a.lng) * RAD / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Il percorso più breve tra due punti, in [lng, lat]. */
export function arc(a, b, steps = 48) {
  const vector = p => [Math.cos(p.lat * RAD) * Math.cos(p.lng * RAD), Math.cos(p.lat * RAD) * Math.sin(p.lng * RAD), Math.sin(p.lat * RAD)];
  const angle = distance(a, b) / EARTH_KM;
  // Punti coincidenti o agli antipodi: il percorso non è definito, basta una linea.
  if (Math.sin(angle) < 1e-6) return [[a.lng, a.lat], [b.lng, b.lat]];
  const [from, to] = [vector(a), vector(b)];
  return Array.from({ length: steps + 1 }, (_, k) => {
    const f = Math.sin((1 - k / steps) * angle) / Math.sin(angle);
    const g = Math.sin((k / steps) * angle) / Math.sin(angle);
    const [x, y, z] = from.map((v, i) => f * v + g * to[i]);
    return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
  });
}
