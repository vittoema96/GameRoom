import { bubble, disc, INK, line, man, MINT, place, scene, SKY, SUN } from '/figures.js';

const BACK = '#5a5a62';
/** Un pezzo di tavolozza: dal verde al viola, dal chiaro allo scuro. */
const cells = (x, y, columns, rows, size) => Array.from({ length: columns * rows }, (_, k) => {
  const [c, r] = [k % columns, Math.floor(k / columns)];
  return `<rect x="${x + c * size}" y="${y + r * size}" width="${size - 1.5}" height="${size - 1.5}" rx="2" fill="hsl(${130 + (c * 170) / (columns - 1)} 72% ${74 - (r * 40) / (rows - 1)}%)"/>`;
}).join('');
const target = (x, y, size) => `<rect x="${x - 1}" y="${y - 1}" width="${size + .5}" height="${size + .5}" rx="3" fill="none" stroke="${INK}" stroke-width="6"/><rect x="${x - 1}" y="${y - 1}" width="${size + .5}" height="${size + .5}" rx="3" fill="none" stroke="#fff" stroke-width="3.5"/>`;
const dot = (x, y, color) => disc(x, y, 7, color, 3);
const head = (x, y, color, mood) => place(x, y, .85, man(0, 0, color, mood));

export const how = [
  ['Scegli un colore in segreto', 'Descrivilo con una parola',
    scene(BACK, cells(8, 11, 5, 5, 17), target(42, 45, 17), bubble(104, 20, 50, 'mare'), head(129, 74, SUN, 'smile'))],
  ['Gli altri lo cercano', 'Se c\'è un secondo indizio, possono correggersi',
    scene(BACK, cells(8, 11, 5, 5, 17), dot(34, 37, MINT), dot(68, 70, SKY), head(122, 32, MINT, 'smile'), head(136, 78, SKY, 'oh'), line('M100 36L50 37M112 78L82 72', '#fff', 2.5))],
  ['Più vicini, più punti', w => `Fino a ${w.near} a chi cerca${w.podio === '0' ? '' : `, più ${w.podio} al primo posto`}. Chi dà l'indizio fino a ${w.giving}`,
    scene(BACK, cells(8, 2, 9, 6, 17), target(76, 36, 17), dot(68, 62, MINT), dot(136, 78, SKY), line('M80 52L74 56', '#fff', 3), line('M96 54L128 73', '#fff', 3))],
];

export const note = 'Spegni True Tone e luce notturna: cambiano i colori';
