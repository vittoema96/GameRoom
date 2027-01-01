/**
 * Richieste al minuto da uno stesso indirizzo. In venti sullo stesso Wi-Fi si è un indirizzo solo, e chi perde la rete ritenta
 * ogni 4 secondi: connessioni e disegni devono restare larghi.
 *
 * Si conta in memoria, quindi ogni copia del server che Cloudflare tiene accesa ha il suo conteggio: è un freno, non un
 * tetto esatto. I "ratelimits" di Cloudflare non si usano perché non è certo che sul piano gratuito blocchino davvero.
 */
const PER_MINUTE = { 'POST create': 10, 'POST join': 60, 'POST watch': 30, 'GET socket': 600, 'GET piece': 1500 };
const MINUTE = 60_000;

const counts = new Map();
let window = 0;

/** false se questo indirizzo ha già fatto troppe richieste di questo tipo nel minuto in corso. */
export function allowed(route, ip) {
  const limit = PER_MINUTE[route];
  if (!limit) return true;
  const minute = Math.floor(Date.now() / MINUTE);
  if (minute !== window) {
    window = minute;
    counts.clear();
  }
  const key = `${route} ${network(ip)}`;
  const count = (counts.get(key) ?? 0) + 1;
  counts.set(key, count);
  return count <= limit;
}

/** Un IPv6 vale per la sua rete (/64): dentro la propria chiunque può cambiare indirizzo quanto vuole. */
export function network(ip) {
  if (!ip?.includes(':')) return ip ?? '';
  const [head, tail] = ip.split('::').map(part => part.split(':').filter(Boolean));
  const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map(g => parseInt(g, 16).toString(16)).join(':');
}
