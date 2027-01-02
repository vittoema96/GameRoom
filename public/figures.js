/**
 * I pezzi con cui si disegnano le figure delle regole, in un riquadro di 160x106. Ogni gioco ha le sue tre in games/<gioco>/how.js.
 * Solo attributi SVG: la CSP non fa passare gli attributi style.
 */

export const INK = '#1b1526';
/** I colori dei personaggi, tra quelli dei giocatori. */
export const [SUN, MINT, ROSE, SKY] = ['#ffd36e', '#8fe3b4', '#ffb0cd', '#9fd0ff'];

const place = (x, y, scale, content) => `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;

/** Una figura, con il suo sfondo. */
export const scene = (back, ...parts) => `<rect width="160" height="106" fill="${back}"/>${parts.join('')}`;

/** Una linea, di base d'inchiostro. */
export const line = (d, color = INK, width = 3.5) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Una forma piena col bordo d'inchiostro. */
export const shape = (d, fill, width = 2.5) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
export const box = (x, y, w, h, fill = '#fff', r = 8, width = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`;
export const disc = (x, y, r, fill, width = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`;
/** Una scritta centrata in x. Con logo ha il carattere dei titoli del gioco. */
export const text = (x, y, size, words, fill = INK, logo = false) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${logo ? ' class="logo-type"' : ''}>${words}</text>`;
/** Un fumetto con la coda verso il basso. */
export const bubble = (x, y, w, words, fill = '#fff') => {
  const at = x + w / 2;
  return `${shape(`M${at - 5} ${y + 21}L${at} ${y + 30}L${at + 6} ${y + 21}`, fill)}${box(x, y, w, 22, fill, 8, 2.5)}${line(`M${at - 3} ${y + 21}H${at + 4}`, fill, 3)}${text(at, y + 15.5, 12, words)}`;
};
/** Una freccia verso destra. */
export const arrow = (x, y, w, color = INK) => line(`M${x} ${y}H${x + w}M${x + w - 6} ${y - 6}L${x + w} ${y}L${x + w - 6} ${y + 6}`, color, 4);
export const tick = (x, y, color = '#178a52') => `${disc(x, y, 10, color, 2.5)}${line(`M${x - 4.5} ${y}L${x - 1} ${y + 4}L${x + 5} ${y - 4}`, '#fff', 3)}`;
export const cross = (x, y, color = '#d4302a') => `${disc(x, y, 10, color, 2.5)}${line(`M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x + 4} ${y - 4}L${x - 4} ${y + 4}`, '#fff', 3)}`;
export const crown = (x, y, scale = 1) => place(x, y, scale, shape('M-13 8L-15 -8L-7 -1L0 -11L7 -1L15 -8L13 8Z', '#ffc42e'));
/** Una pila di gettoni, da y in su. */
export const coins = (x, y, count) => Array.from({ length: count }, (_, k) => `<ellipse cx="${x}" cy="${y - k * 9}" rx="19" ry="8" fill="${SUN}" stroke="${INK}" stroke-width="3"/>`).join('');
/** La puntata dei finali. */
export const wager = (back, color) => scene(back, man(36, 64, color), arrow(58, 64, 15, '#fff'), coins(104, 84, 4), text(104, 38, 20, '600', '#fff'));

const MOUTHS = { smile: 'M-6 7Q0 13 6 7', oh: 'M-3 9a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', sly: 'M-6 9Q1 10 7 5', sad: 'M-6 11Q0 5 6 11' };
const frown = line('M-10 -8L-3 -5M10 -8L3 -5', INK, 2.5);
/** Un giocatore. mood: smile, oh, sly o sad. */
export const man = (x, y, color, mood = 'smile', scale = 1) => place(x, y, scale, `${box(-17, -19, 34, 40, color, 13)}
  <circle cx="-6" cy="-2" r="2.6" fill="${INK}"/><circle cx="6" cy="-2" r="2.6" fill="${INK}"/>${line(MOUTHS[mood], INK, 2.5)}${mood === 'sly' ? frown : ''}`);

/** Un cronometro, con una scritta sul quadrante. */
export const stopwatch = (x, y, scale, words, ink = '#14261d') => place(x, y, scale, `${box(-5, -36, 10, 9, '#d4222c', 3, 2.5)}${disc(0, 0, 28, ink, 2)}<circle r="21" fill="none" stroke="#c3f04a" stroke-width="1.5"/>${text(0, 6, 17, words, '#fff')}`);

/** Un segnaposto da mappa, con la punta in x, y. */
export const pin = (x, y, color, scale = 1) => place(x, y, scale, `${shape('M0 0C-3 -9 -11 -12 -11 -21A11 11 0 0 1 11 -21C11 -12 3 -9 0 0Z', color)}<circle cy="-21" r="4" fill="#fff"/>`);

export { place };
