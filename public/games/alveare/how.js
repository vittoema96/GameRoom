import { bubble, INK, line, place, scene, text } from '/figures.js';

const BACK = '#a5691a';
const HEX = 'M0 -20L17.3 -10V10L0 20L-17.3 10V-10Z';
/** Una cella dell'alveare con la faccia. */
const cell = (x, y, scale = 1, fill = '#ffd76a') => place(x, y, scale, `<path d="${HEX}" fill="${fill}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="-6" cy="-3" r="2.5" fill="${INK}"/><circle cx="6" cy="-3" r="2.5" fill="${INK}"/>${line('M-5 5Q0 10 5 5', INK, 2.5)}`);
/** Il fuco, cacciato dall'alveare. */
const drone = (x, y, scale) => place(x, y, scale, `<ellipse cx="-9" cy="-19" rx="7" ry="12" fill="#fff" fill-opacity=".85" stroke="${INK}" stroke-width="2" transform="rotate(-24 -9 -19)"/><ellipse cx="9" cy="-19" rx="7" ry="12" fill="#fff" fill-opacity=".85" stroke="${INK}" stroke-width="2" transform="rotate(24 9 -19)"/>
  <ellipse rx="20" ry="17" fill="#9fc4d8" stroke="${INK}" stroke-width="3"/>${line('M-13 9Q0 15 13 9M-6 -16Q-7 -27 -13 -28M6 -16Q7 -27 13 -28', INK, 3)}<circle cx="-7" cy="-3" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="7" cy="-3" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="-6" cy="-2" r="2" fill="${INK}"/><circle cx="6" cy="-2" r="2" fill="${INK}"/>${line('M-3 6Q0 3 3 6', INK, 2)}`);

export const how = [
  ['Scrivi quello che scriveranno gli altri', 'Non la risposta che daresti tu',
    scene(BACK, bubble(5, 12, 46, 'pizza'), bubble(57, 12, 46, 'pizza'), bubble(109, 12, 46, 'pizza'), cell(28, 74, 1.15), cell(80, 74, 1.15), cell(132, 74, 1.15))],
  ['Fa punti il gruppo più numeroso', w => `${w.first} punti a testa, ${w.second} al secondo gruppo`,
    scene(BACK, text(50, 21, 14, 'pizza', '#ffe7ab'), cell(30, 46), cell(67, 46), cell(48, 80), cell(85, 80), text(130, 21, 14, 'pasta', '#ffe7ab'), cell(130, 52, .9, '#c9a877'), text(130, 94, 17, '0', '#ffe7ab'))],
  ['Se resti da solo diventi un Fuco', 'La tua prossima vincita vale metà',
    scene(BACK, cell(20, 36, .88), cell(51, 36, .88), cell(35, 63, .88), `<path d="M62 64Q76 72 92 60" fill="none" stroke="#ffe7ab" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>`, drone(122, 48, 1.2), text(122, 96, 19, '½', '#ffe7ab'))],
];
