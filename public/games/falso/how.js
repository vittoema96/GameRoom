import { box, INK, line, man, MINT, place, ROSE, scene, shape, SUN, text } from '/figures.js';

const BACK = '#e6cf9d';
const beret = color => `${shape('M-19 -14Q-20 -28 0 -28Q22 -28 19 -14Q0 -19 -19 -14Z', color)}${line('M1 -28V-32')}`;
const stache = line('M0 4Q-5 0 -8 4Q-12 7 -14 2M0 4Q5 0 8 4Q12 7 14 2', INK, 3);
/** Un pittore col basco; chi è falsario ha i baffi finti. */
const painter = (x, y, color, scale = 1, fake = false) => place(x, y, scale, `${man(0, 0, color, fake ? 'sly' : 'smile')}${fake ? stache : ''}${beret(fake ? INK : '#b5271d')}`);
const frame = (x, y, w, h, content) => `${box(x, y, w, h, '#c9952c', 4)}<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" fill="#fffaf0"/>${content}`;
/** Un faro, che si costruisce un tratto alla volta. */
const tower = (x, y, scale) => place(x, y, scale, `${shape('M-8 22L-5 -6H5L8 22Z', '#fff', 2)}${shape('M-7 12H7L6 3H-6Z', '#b5271d', 2)}${shape('M-5 -6V-14L0 -19L5 -14V-6Z', '#ffcf5c', 2)}`);
const rays = (x, y, scale, color) => place(x, y, scale, line('M9 -12L21 -16M9 -8L21 -5', color, 3));

export const how = [
  ['Tutti sanno cosa dipingere, tranne chi è falsario', 'Chi è falsario ha solo un indizio',
    scene(BACK, ...[6, 58].map(x => box(x, 5, 44, 42, '#fffaf0', 6) + text(x + 22, 31, 13, 'FARO')), box(110, 5, 44, 42, INK, 6), text(132, 36, 27, '?', '#ffcf5c'),
      painter(28, 82, SUN, .8), painter(80, 82, MINT, .8), painter(132, 82, ROSE, .8, true))],
  ['A turno, un dettaglio al quadro', 'Al massimo 3 tratti, senza svelare troppo',
    scene(BACK, frame(8, 10, 92, 86, tower(50, 58, 1.35) + rays(50, 58, 1.35, '#d9952b') + line('M18 86Q28 80 38 86T58 86T78 86T90 86', '#2f6fb3', 3)),
      line('M126 50L96 38', '#8a5a2b', 5), line('M96 38L88 35', '#b5271d', 6), painter(132, 68, MINT, .95))],
  ['Votate chi mandare fuori', w => `Trovate tutti i falsari e fate ${w.win} punti a testa. Troppi errori, e perdete`,
    scene(BACK, line('M50 42L82 50M58 82L84 72M74 42L83 50L73 56M76 68L85 71L80 80', '#b5271d', 4), painter(26, 40, SUN, .78), painter(36, 86, MINT, .78), painter(120, 64, ROSE, 1.35, true))],
];
