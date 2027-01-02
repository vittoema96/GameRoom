import { svg } from '/art.js';

/** Il contorno di una cella con la punta in alto. */
const cell = (x, y, r) => `M${[0, 1, 2, 3, 4, 5].map(k => {
  const a = (k * Math.PI) / 3 - Math.PI / 2;
  return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
}).join('L')}Z`;

const face = (x, y) => `<g class="same"><circle cx="${x - 9}" cy="${y - 4}" r="4.5"/><circle cx="${x + 9}" cy="${y - 4}" r="4.5"/><path d="M${x - 9} ${y + 9}Q${x} ${y + 16} ${x + 9} ${y + 9}"/></g>`;

const BEE = `<g class="bee">
  <g class="wings"><ellipse cx="106" cy="74" rx="11" ry="18" transform="rotate(-28 106 74)"/><ellipse cx="134" cy="74" rx="11" ry="18" transform="rotate(28 134 74)"/></g>
  <ellipse class="body" cx="120" cy="104" rx="27" ry="24"/>
  <path class="stripe" d="M99 117Q120 127 141 117M106 124Q120 130 134 124"/>
  <circle class="eye" cx="110" cy="98" r="8"/><circle class="eye" cx="130" cy="98" r="8"/><circle class="ink" cx="112" cy="100" r="3.5"/><circle class="ink" cx="128" cy="100" r="3.5"/>
  <path class="line" d="M114 112Q120 107 126 112M108 82Q104 70 96 70M132 82Q136 70 144 70"/>
</g>`;

/** Il Fuco da solo, lo stesso della copertina. */
export const droneArt = () => svg('86 48 68 84', 'hive hive-drone', BEE);

/** Sei celle che pensano la stessa cosa nello stesso momento, e il fuco nel mezzo che ogni volta viene cacciato. */
export const cover = () => {
  const around = [[86, 42], [154, 42], [188, 100], [154, 158], [86, 158], [52, 100]];
  return svg('0 -4 240 208', 'hive', `
    <path class="hole" d="${cell(120, 100, 37)}"/>
    ${around.map(([x, y]) => `<path class="wax" d="${cell(x, y, 37)}"/>${face(x, y)}`).join('')}
    ${BEE}`);
};
