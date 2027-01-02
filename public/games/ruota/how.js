import { box, disc, INK, line, MINT, ROSE, scene, SKY, SUN, text, wager } from '/figures.js';

const BACK = '#3a48a8';
const SLICES = ['#ff8a5c', '#2f3b94', '#ffc94d', '#7fe3ff', '#3fbf8a', '#2f3b94', '#ff8a5c', '#ffc94d', '#3fbf8a', '#7fe3ff', '#c9a2ff', '#111'];
const at = (x, y, r, degrees) => `${(x + r * Math.cos((degrees - 90) * Math.PI / 180)).toFixed(1)} ${(y + r * Math.sin((degrees - 90) * Math.PI / 180)).toFixed(1)}`;
const wheel = (x, y, r, turn) => `${SLICES.map((fill, k) => `<path d="M${x} ${y}L${at(x, y, r, turn + k * 30)}A${r} ${r} 0 0 1 ${at(x, y, r, turn + k * 30 + 30)}Z" fill="${fill}" stroke="${INK}" stroke-width="2"/>`).join('')}${disc(x, y, r, 'none')}${disc(x, y, r * .28, '#ffe6a6')}`;
const token = (x, y, color) => box(x - 8, y - 8, 16, 16, color, 5, 2.5);

export const how = [
  ['Punta una parte dei tuoi punti', 'In segreto, oppure passa', wager(BACK, SUN)],
  ['Metti il segnalino sulla ruota', 'Gira una volta sola, per tutti',
    scene(BACK, wheel(80, 53, 36, 10), token(80, 10, SUN), token(122, 40, ROSE), token(40, 78, MINT), token(38, 30, SKY), line('M128 72A52 52 0 0 1 110 94M120 94H108V83', '#ffe6a6', 4))],
  ['Lo spicchio moltiplica la puntata', 'Da ×0 a ×3. Col nero perdi tutti i punti della serata',
    scene(BACK, wheel(62, 128, 84, -60), token(38, 32, SUN), text(38, 64, 19, '×3', INK), token(84, 32, ROSE), box(104, 30, 48, 54, '#111', 8), text(128, 52, 14, 'punti', '#ff8f80'), text(128, 73, 21, '0', '#fff'))],
];
