import { svg } from '/art.js';

/** Le caramelle nel barattolo: posizione e colore, dal fondo. Cadono in quest'ordine. */
const CANDIES = [
  [86, 156, 1], [112, 159, 2], [138, 156, 3], [161, 158, 4], [98, 136, 3], [125, 138, 4], [150, 136, 1],
  [82, 118, 4], [110, 116, 1], [137, 116, 2], [162, 115, 3], [96, 96, 2], [123, 95, 3], [149, 95, 4],
];

/** Il barattolo si riempie di caramelle mentre il cartellino spara numeri a caso. */
export const cover = () => svg('0 0 240 190', 'jar', `
  ${CANDIES.map(([x, y, color], k) => `<g class="candy d${k}"><circle class="c${color}" cx="${x}" cy="${y}" r="14"/><path class="shine" d="M${x - 7} ${y - 3}a8 8 0 016-6"/></g>`).join('')}
  <path class="glass" d="M82 40H164V54C182 62 184 76 184 90V156Q184 178 162 178H84Q62 178 62 156V90C62 76 64 62 82 54Z"/>
  <path class="line glare" d="M75 92V140"/>
  <rect class="lid" x="74" y="20" width="98" height="22" rx="8"/>
  <g class="tag"><path class="paper" d="M166 104H226Q232 104 232 110V142Q232 148 226 148H166L150 126Z"/>
    <text class="n0" x="196" y="135">12</text><text class="n1" x="196" y="135">9000</text><text class="n2" x="196" y="135">347</text><text class="n3" x="196" y="135">???</text></g>`);
