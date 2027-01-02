import { disc, INK, line, MINT, pin, place, scene, shape, SUN, text } from '/figures.js';

const SEA = '#9fd8ee';
const LAND = '#f3e2a9';
const RED = '#c81e12';
const map = `<path d="M0 30Q24 14 46 26T88 20T118 40T160 34V78Q140 74 124 86T84 84T46 92T0 80Z" fill="${LAND}" stroke="${INK}" stroke-width="2.5"/>${line('M20 34Q40 54 70 46T130 62', '#d9a441', 3)}${line('M76 24Q70 54 84 82', '#d9a441', 3)}`;
/** La puntina della copertina, che non sa dov'è. */
const lost = (x, y, scale) => place(x, y, scale, `${line('M-5 24V32M5 24V32')}${shape('M0 26C-5 12 -19 6 -19 -9A19 19 0 0 1 19 -9C19 6 5 12 0 26Z', RED, 3)}<circle cx="-7" cy="-10" r="5.5" fill="#fff"/><circle cx="7" cy="-10" r="5.5" fill="#fff"/><circle cx="-6" cy="-10" r="2.2" fill="${INK}"/><circle cx="8" cy="-10" r="2.2" fill="${INK}"/>${line('M-4 3Q0 -1 4 3', '#fff', 2.5)}`);

export const how = [
  ['Siete tutti nello stesso posto', 'Chissà dove nel mondo: guardati intorno e cammina',
    scene('#bfe6f7', `<path d="M0 64L30 38L56 62L84 34L122 64H160V106H0Z" fill="#8fc98a" stroke="${INK}" stroke-width="2.5"/><path d="M62 106L76 64H84L104 106Z" fill="#8d8a95" stroke="${INK}" stroke-width="2.5"/>`, line('M81 98V92M80 82V78', '#fff', 3),
      line('M128 96V28', INK, 5), shape('M104 26H144L154 36L144 46H104Z', '#fff3dd'), text(126, 41, 13, 'BOH'), lost(34, 64, 1))],
  ['Punta sulla mappa dove credi di essere', 'Prima che scada il tempo',
    scene(SEA, map, pin(84, 74, RED, 1.9), line('M58 82Q84 96 110 82', INK, 2.5))],
  ['Più ti avvicini, più punti fai', w => `Fino a ${w.near} punti${w.podio === '0' ? '' : `, più ${w.podio} al primo posto`}`,
    scene(SEA, map, `<path d="M100 66L68 58M100 66L26 74" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>`, line('M100 66V24'), shape('M100 22H130L123 31L130 40H100Z', RED), disc(100, 66, 4.5, '#fff', 2.5), pin(66, 58, MINT, 1.1), pin(24, 74, SUN, 1.1))],
];
