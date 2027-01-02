import { arrow, box, INK, line, man, MINT, place, ROSE, scene, SKY, text } from '/figures.js';

const BACK = '#efe9ff';
const [MORE, LESS] = ['#3a35d6', '#d8341d'];
const percent = place(34, 62, 1.1, `${line('M-6 20V29M7 20V29', INK, 3)}<circle r="21" fill="#fff" stroke="${INK}" stroke-width="3"/>${line('M9 -12L-9 12', INK, 4)}
  <circle cx="-9" cy="-6" r="6.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="9" cy="6" r="6.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
  <circle cx="-8" cy="-6" r="2.5" fill="${INK}"/><circle cx="10" cy="6" r="2.5" fill="${INK}"/>`);
const sign = (x, more) => `${line(`M${x} 40V58`)}<circle cx="${x}" cy="26" r="16" fill="${more ? MORE : LESS}" stroke="${INK}" stroke-width="3"/>${line(`M${x - 8} 26H${x + 8}${more ? `M${x} 18V34` : ''}`, '#fff', 4.5)}`;

/** Le regole in tre figure: titolo, dettaglio, disegno. */
export const how = [
  ['Uno dà una percentuale', w => `Più si avvicina a quella vera, più punti fa: fino a ${w.pick}`,
    scene(BACK, line('M56 60L72 54'), percent, box(70, 22, 80, 46, '#fff', 10), text(110, 54, 27, '40%', INK, true))],
  ['Gli altri: di più o di meno?', w => `Se è giusto ${w.bet} punti. «Molto» ${w.much}, ma la differenza dev'essere almeno ${w.gap}`,
    scene(BACK, man(28, 80, MINT), man(80, 80, ROSE), man(132, 80, SKY), sign(28, true), sign(80, false), sign(132, true))],
  ['Punti a chi ha ragione', 'Se la percentuale era esatta, gli altri restano a zero',
    scene(BACK, box(12, 60, 136, 14, '#fff', 7), '<rect x="13.5" y="61.5" width="54" height="11" rx="5.5" fill="#b9a6fb"/>', line('M68 50V84M98 46V84'),
      text(54, 42, 15, '40%'), box(78, 12, 58, 30, MORE), text(107, 33, 17, '62%', '#fff'), arrow(70, 94, 24, MORE))],
];
