import { box, bubble, INK, line, place, scene, text } from '/figures.js';

const BACK = '#ffe7c9';
const WOOL = [[-17, 2, 8], [-12, -9, 8.5], [0, -14, 9], [12, -9, 8.5], [17, 2, 8], [12, 12, 8], [0, 15, 8], [-12, 12, 8]];
const wool = `${WOOL.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 2.6}" fill="${INK}"/>`).join('')}<ellipse cy="2" rx="17" ry="14" fill="#fff6e6"/>${WOOL.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff6e6"/>`).join('')}`;
/** Una pecora. Quella furba è l'impostore. */
const sheep = (x, y, scale, sly) => place(x, y, scale, `${wool}<path d="M-10 -3Q-20 -6 -18 2Q-14 5 -9 3ZM10 -3Q20 -6 18 2Q14 5 9 3Z" fill="#e9c9a4" stroke="${INK}" stroke-width="2"/>
  <ellipse cy="1" rx="11" ry="12.5" fill="#e9c9a4" stroke="${INK}" stroke-width="2.5"/><circle cx="-4.5" cy="-1" r="2" fill="${INK}"/><circle cx="4.5" cy="-1" r="2" fill="${INK}"/>
  ${line(sly ? 'M-4 7Q1 8 5 4M-8 -6L-2 -4M8 -6L2 -4' : 'M-4 6Q0 9 4 6', INK, 2)}`);
const wolf = place(119, 56, 1.25, `${wool}<path d="M-13 -6L-14 -22L-5 -13Q0 -15 5 -13L14 -22L13 -6Q13 6 0 14Q-13 6 -13 -6Z" fill="#5b5668" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M-9 -5L-2 -2Q-6 2 -9 -5ZM9 -5L2 -2Q6 2 9 -5Z" fill="#ffd84a"/>${line('M-6 5Q0 9 6 5', '#fff', 2.5)}`);

export const how = [
  ['Tutti sanno la parola, tranne chi è impostore', 'Chi è impostore ha solo un indizio',
    scene(BACK, ...[6, 58].map(x => box(x, 6, 44, 48, '#fff', 7) + text(x + 22, 35, 11.5, 'PIZZA')), box(110, 6, 44, 48, INK, 7), text(132, 41, 28, '?', '#ffb03a'),
      sheep(28, 80, .84), sheep(80, 80, .84), sheep(132, 80, .84, true))],
  ['A turno, una parola collegata', 'Fai capire che la sai, senza regalarla',
    scene(BACK, bubble(5, 10, 46, 'forno'), bubble(56, 10, 48, 'Napoli'), bubble(109, 10, 46, 'festa?', '#ffcf8a'), sheep(28, 74, .85), sheep(80, 74, .85), sheep(132, 74, .85, true))],
  ['Votate chi mandare fuori', w => `Trovate tutti gli impostori e fate ${w.win} punti a testa. Troppi errori, e perdete`,
    scene(BACK, line('M50 50L80 50M62 82L86 70M74 43L82 50L75 57M78 66L87 69L83 78', '#a3202f', 4), sheep(25, 38, .85), sheep(40, 80, .85), wolf)],
];
