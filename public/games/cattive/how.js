import { arrow, box, INK, line, man, MINT, place, scene, shape, SKY, SUN, text } from '/figures.js';

const BACK = '#8d2340';
const BONE = '#fbeccd';
const card = (x, y, turn, content, fill = BONE) => `<g transform="translate(${x} ${y}) rotate(${turn})">${box(-19, -27, 38, 54, fill, 6, 2.5)}${content}</g>`;
const lines = line('M-10 -14H10M-10 -5H10M-10 4H3', INK, 2.5);
/** Il diavoletto della copertina. */
const devil = (x, y, scale) => place(x, y, scale, `${shape('M-16 -24Q-24 -30 -22 -40Q-14 -32 -6 -30ZM16 -24Q24 -30 22 -40Q14 -32 6 -30Z', '#ff5a45')}${box(-20, -28, 40, 56, BONE, 7)}${line('M-13 -12L-4 -8M13 -12L4 -8')}
  <circle cx="-8" cy="-3" r="3" fill="${INK}"/><circle cx="8" cy="-3" r="3" fill="${INK}"/>${shape('M-12 7Q0 14 13 5Q10 18 0 18Q-9 18 -12 7Z', '#ff5a45', 2)}`);

/** In lobby il sottotitolo non si vede: l'avviso deve stare anche qui. */
export const note = 'Ci sono sesso, morte, religione e politica, senza rispetto per nessuno';

export const how = [
  ['Completa la frase con una carta', 'Ne hai 6. Una volta a partita puoi scriverne una tu',
    scene(BACK, box(8, 10, 64, 84, INK, 8), line('M18 26H60M18 38H50', BONE, 3), `<rect x="17" y="52" width="46" height="30" rx="5" fill="none" stroke="${BONE}" stroke-width="2.5" stroke-dasharray="5 4"/>`,
      card(98, 62, -16, lines), card(140, 64, 16, lines), card(119, 52, 0, lines), line('M94 24Q82 24 76 50M70 43L76 52L83 45', '#ffbf47', 4))],
  ['Votate quella che fa più ridere', w => `Si leggono senza nomi. Al podio ${w.podio.join(', ')} punti`,
    scene(BACK, card(28, 36, 0, lines), card(80, 36, 0, lines, '#ffbf47'), card(132, 36, 0, lines), man(54, 86, SUN, 'smile', .72), man(80, 86, MINT, 'smile', .72), man(106, 86, SKY, 'smile', .72))],
  ['Occhio a Rando Cardissiano', 'Gioca carte a caso. Se vince da solo, in quel turno nessuno fa punti',
    scene(BACK, devil(40, 64, 1.15), place(92, 62, 1, `<g transform="rotate(-10)">${box(-15, -15, 30, 30, '#fff', 7)}${[[-7, -7], [7, 7], [0, 0]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${INK}"/>`).join('')}</g>`), text(138, 74, 34, '0', '#ffbf47', true), arrow(114, 62, 8, BONE))],
];
