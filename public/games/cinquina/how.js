import { box, crown, scene, stopwatch, text } from '/figures.js';

const BACK = '#c4efe7';
const [GREEN, YELLOW, GREY] = ['#1f8a4c', '#ffd23f', '#a9b3b0'];
const tile = (x, y, size, letter, fill = '#fff') => box(x, y, size, size, fill, fill === YELLOW ? size / 2 : 4, 2.5) + (letter ? text(x + size / 2, y + size * .7, size * .62, letter, fill === GREEN ? '#fff' : undefined) : '');
const row = (x, y, size, word, fills = []) => [0, 1, 2, 3, 4].map(k => tile(x + k * (size + 4), y, size, word?.[k], fills[k])).join('');

export const how = [
  ['Trova la parola di 5 lettere', 'È uguale per tutti, e hai 6 tentativi',
    scene(BACK, row(20, 10, 21, 'PENNA', [GREY, GREY, GREEN, GREEN, GREEN]), row(20, 36, 21, 'DONNA', [GREY, GREEN, GREEN, GREEN, GREEN]), row(20, 62, 21), `<g opacity=".5">${row(20, 88, 21)}</g>`)],
  ['I colori ti guidano', 'Verde: posto giusto. Giallo: altro posto. Grigio: non c\'è',
    scene(BACK, tile(8, 32, 42, 'N', GREEN), tile(59, 32, 42, 'O', YELLOW), tile(110, 32, 42, 'P', GREY))],
  ['Prima la trovi, più punti fai', w => `Fino a ${w.podio} per la velocità, ${w.letter} a lettera, ${w.spare} a tentativo avanzato`,
    scene(BACK, row(14, 70, 23, 'NONNA', Array(5).fill(GREEN)), crown(112, 46, 1.3), stopwatch(48, 38, .85, '12'))],
];

export const note = 'Mai plurali né verbi coniugati. Gli accenti non contano';
