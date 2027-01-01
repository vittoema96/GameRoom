import { h } from '/dom.js';
import { request } from '/net.js';

/** L'invito in una stanza: indirizzo e QR, uguali sul telefono e sullo schermo comune. */

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

/**
 * "localhost" su un altro telefono sarebbe il telefono stesso: serve l'indirizzo di rete del computer. Se il server non lo sa
 * resta un QR di prova, che vale solo qui.
 */
async function publicOrigin() {
  if (!LOCAL.includes(location.hostname)) return location.origin;
  try { return (await request('GET', '/api/lan')).url ?? location.origin; } catch { return location.origin; }
}

/** { url, short, local, canvas }: short è l'indirizzo da leggere, local è vero se vale solo su questo computer. */
export async function invitation(code) {
  const origin = await publicOrigin();
  const url = `${origin}/?room=${code}`;
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const canvas = h('canvas', { width: n + 8, height: n + 8, role: 'img', 'aria-label': `Codice QR per entrare: ${url}` });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, n + 8, n + 8);
  ctx.fillStyle = '#17130f';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(c + 4, r + 4, 1, 1);
  return { url, short: url.replace(/^https?:\/\//, ''), local: LOCAL.includes(new URL(origin).hostname), canvas };
}
