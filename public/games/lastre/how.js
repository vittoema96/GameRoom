import { box, INK, line, man, MINT, scene, text, wager } from '/figures.js';

const BACK = '#24506a';
const JUMPER = '#ffbd86';
const ICE = '#8ff2ff';
const pane = (x, y) => `${box(x, y, 42, 22, ICE, 4, 2.5)}${line(`M${x + 7} ${y + 16}L${x + 17} ${y + 6}`, '#fff', 3)}`;
const broken = (x, y) => `<path d="M${x} ${y}H${x + 16}L${x + 9} ${y + 15}L${x} ${y + 20}ZM${x + 42} ${y}H${x + 27}L${x + 33} ${y + 11}L${x + 42} ${y + 19}ZM${x + 14} ${y + 27}L${x + 25} ${y + 20}L${x + 23} ${y + 34}ZM${x + 28} ${y + 36}L${x + 37} ${y + 29}L${x + 35} ${y + 41}Z" fill="${ICE}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;

export const how = [
  ['Punta una parte dei tuoi punti', 'In segreto, oppure passa', wager(BACK, JUMPER)],
  ['Scegli una lastra su tre', 'Una si rompe: se ci sei sopra, perdi la puntata',
    scene(BACK, pane(8, 62), broken(59, 62), pane(110, 62), man(29, 40, MINT), man(131, 40, JUMPER), line('M68 46L80 54L92 46', '#ff9aa6', 4), text(80, 36, 21, 'crac!', '#ffb3bc'))],
  ['Più salti, più vinci', 'Dal secondo salto puoi fermarti e incassare',
    scene(BACK, pane(8, 76), pane(59, 56), pane(110, 36), man(29, 57, JUMPER, 'smile', .75), text(29, 32, 14, '×1,5', '#fff'), text(80, 46, 17, '×2,5', '#fff'), text(131, 26, 21, '×4', '#ffd36e'))],
];
