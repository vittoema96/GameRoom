import { svg } from '/art.js';
import { COLORS, COLUMNS } from './palette.js';

/** Le righe della tavolozza usate nella mazzetta, una per striscia. */
const STRIPS = [0, 3, 6, 11, 16, 18, 25];
const SHADES = [3, 6, 9];

/** La mazzetta del colorificio si apre a ventaglio, e quella davanti non sa più che colore è. */
export const cover = () => svg('0 0 240 190', 'swatches', `
  ${STRIPS.map((row, k) => `<g class="strip s${k}"><rect class="back" x="93" y="22" width="54" height="152" rx="8"/>
    ${SHADES.map((column, n) => `<rect x="99" y="${28 + n * 32}" width="42" height="28" rx="3" fill="${COLORS[row * COLUMNS + column]}"/>`).join('')}</g>`).join('')}
  <g class="front"><rect class="back" x="88" y="62" width="64" height="116" rx="9"/><rect class="unknown" x="95" y="69" width="50" height="62" rx="4"/>
    <circle class="eye" cx="110" cy="97" r="5"/><circle class="eye" cx="130" cy="97" r="5"/><path class="mouth" d="M112 115Q120 108 128 115"/>
    <path class="caption" d="M98 145H142M98 158H126"/></g>`);
