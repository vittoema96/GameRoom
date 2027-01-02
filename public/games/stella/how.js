import { box, INK, line, place, scene, shape, text, tick } from '/figures.js';

const BACK = '#dde6f7';
const star = (x, y, scale, full) => place(x, y, scale, shape('M0 -15L4.4 -5L15 -4.4L6.8 2.6L9.6 13L0 7.2L-9.6 13L-6.8 2.6L-15 -4.4L-4.4 -5Z', full ? '#ffc42e' : '#fff', 3));
const critic = (x, y, scale) => place(x, y, scale, `<circle r="20" fill="#ff5a45" stroke="${INK}" stroke-width="3"/>${line('M-12 -10L-4 -5M12 -10L4 -5')}<circle cx="-6" cy="-1" r="2.6" fill="${INK}"/><circle cx="6" cy="-1" r="2.6" fill="${INK}"/>${shape('M-9 12Q0 1 9 12Z', INK, 2)}`);
const ANSWERS = [[8, 12, 'Hotel'], [84, 12, 'Spiaggia'], [8, 58, 'Zoo'], [84, 58, 'Cinema']];

export const how = [
  ['Leggi una recensione assurda', 'È vera: qualcuno l\'ha scritta sul serio',
    scene(BACK, box(8, 8, 144, 90, '#fff', 8), critic(34, 36, .95), ...[0, 1, 2, 3, 4].map(k => star(70 + k * 17, 30, .52, !k)), text(80, 82, 15, '«Troppa sabbia»'))],
  ['Indovina di che cosa parla', 'Scegli tra quattro risposte',
    scene(BACK, ...ANSWERS.map(([x, y, words]) => box(x, y, 68, 36, '#fff', 8) + text(x + 34, y + 23, 13, words)))],
  ['Fai punti se indovini', w => `${w.right} punti${w.podio.length ? `, più ${w.podio[0]} alla risposta giusta più veloce` : ''}`,
    scene(BACK, box(20, 44, 120, 42, '#8fe3b4', 10), text(74, 71, 19, 'Spiaggia'), tick(128, 46, '#178a52'), star(36, 30, .9, true), star(64, 22, .7, true), star(90, 30, .55, true))],
];
