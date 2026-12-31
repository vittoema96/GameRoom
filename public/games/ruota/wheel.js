import { svg } from '/art.js';

/** Il disegno della ruota, in un quadrato di 360. I segnalini stanno fermi sul bordo, gira solo il gruppo .disc. */
const C = 180;
const RIM = 142;
/** Dove stanno i segnalini: a questa distanza dal centro in quaranta ci stanno senza toccarsi. */
const RING = 163;

export const times = value => (value === null ? 'Bancarotta' : `×${{ 0.5: '½', 0.25: '¼' }[value] ?? value}`);
/** Il colore di uno spicchio: vedi style.css. */
export const kind = value => (value === null ? 'bust' : `m${String(value * 100)}`);

const point = (degrees, r) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`;
};

const skull = '<path class="bone" d="M-8-3a8 8 0 0116 0c0 3-1 5-3 6v4h-10v-4c-2-1-3-3-3-6z"/><circle cx="-3" cy="-2" r="2"/><circle cx="3" cy="-2" r="2"/>';

/** slices sono gli spicchi, { value, start, size }, e size quanto fa un giro intero. */
export function drawWheel(slices, size, className = 'ruo-wheel') {
  const deg = n => (n * 360) / size;
  const parts = slices.map(({ value, start, size: width }) => {
    const [from, to] = [deg(start), deg(start + width)];
    const middle = (from + to) / 2;
    const label = value === null ? `<g class="skull" transform="translate(${C} ${C - RIM + 21}) scale(1.4)">${skull}</g>`
      : `<text x="${C}" y="${C - RIM + 27}">${times(value)}</text>`;
    return [`<path class="${kind(value)}" d="M${C} ${C}L${point(from, RIM)}A${RIM} ${RIM} 0 0 1 ${point(to, RIM)}Z"/>`,
      `<g class="label ${kind(value)}" transform="rotate(${middle.toFixed(2)} ${C} ${C})">${label}</g>`];
  });
  return svg('0 0 360 360', className, `<circle class="track" cx="${C}" cy="${C}" r="${RING}"/>
    <g class="disc">${parts.map(p => p[0]).join('')}${parts.map(p => p[1]).join('')}<circle class="rim" cx="${C}" cy="${C}" r="${RIM}"/></g>
    <g class="dots"></g><g class="tokens"></g>
    <circle class="hub" cx="${C}" cy="${C}" r="44"/><text class="now" x="${C}" y="${C}"></text>`);
}

const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attributes, ...children) => {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  el.append(...children);
  return el;
};

/** Un segnalino col colore e le prime due lettere di chi l'ha messo. paint lo colora, vedi tint in room.js. */
export function token({ name, slot, slots, mine, paint }) {
  const [x, y] = point((slot * 360) / slots, RING).split(' ').map(Number);
  // Le lettere restano dritte, la punta guarda la ruota.
  const letters = make('text', { x, y: y + 0.5 }, [...name].slice(0, 2).join(''));
  const el = make('g', { class: `token${mine ? ' followed' : ''}` },
    make('path', { class: 'tip', d: 'M-6 0L6 0L0 9Z', transform: `translate(${point((slot * 360) / slots, RING - 10)}) rotate(${(slot * 360) / slots})` }),
    make('rect', { x: x - 11.5, y: y - 11.5, width: 23, height: 23, rx: 7 }), letters);
  return paint(el, name);
}

/** I posti liberi, da toccare. */
export const dot = (slot, slots) => {
  const [cx, cy] = point((slot * 360) / slots, RING).split(' ');
  return make('circle', { cx, cy, r: 4 });
};

/** Il posto più vicino a un tocco. */
export function slotAt(event, el, slots) {
  const box = el.getBoundingClientRect();
  const angle = Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY);
  return Math.round((((angle / (2 * Math.PI)) + 1) % 1) * slots) % slots;
}
