import { arrow, box, crown, INK, line, place, scene, shape, text } from '/figures.js';

const BACK = '#fff0bd';
const tee = (x, y, scale, color, content) => place(x, y, scale, `${shape('M-10 -27L-19 -24L-34 -8L-24 3L-19 -2V28H19V-2L24 3L34 -8L19 -24L10 -27Q0 -19 -10 -27Z', color, 3)}${content}`);
/** Un gatto disegnato male. */
const cat = (x, y, scale) => place(x, y, scale, `${line('M-11 8V-4L-13 -14L-5 -9H5L13 -14L11 -4V8Q0 15 -11 8Z', INK, 2.5)}<circle cx="-4" cy="0" r="1.8" fill="${INK}"/><circle cx="5" cy="-1" r="2.6" fill="${INK}"/>${line('M-3 6L3 6M-14 4L-20 2M14 4L20 2', INK, 2)}`);
const slogan = (x, y, w, words, color = '#dc2b27') => box(x, y, w, 18, color, 3, 2.5) + text(x + w / 2, y + 13, 10.5, words, '#fff');
const glove = (x, y, flip) => place(x, y, 1, `<g transform="scale(${flip ? -1 : 1} 1)">${shape('M-11 -4Q-12 -15 0 -15Q13 -15 12 -3Q11 4 5 5V11H-9Z', '#dc2b27')}${line('M-9 6H5', '#fff', 3)}</g>`);

export const how = [
  ['Disegna e scrivi slogan assurdi', 'Quello che ti pare: più è scemo, meglio è',
    scene(BACK, box(12, 12, 66, 66, '#fff', 5), cat(45, 46, 1.6), place(84, 62, 1, `${line('M-14 16L8 -10', INK, 10)}${line('M-14 16L8 -10', '#ffb03a', 5)}`), slogan(92, 24, 58, 'ABBASSO'), slogan(84, 84, 66, 'I LUNEDÌ', '#1f50cc'))],
  ['Componi una maglietta', 'Con un disegno e uno slogan degli altri',
    scene(BACK, box(8, 10, 42, 42, '#fff', 4), cat(29, 32, 1), slogan(4, 70, 50, 'GRAZIE', '#1f50cc'), arrow(60, 54, 18), tee(118, 52, 1.2, '#8fe3b4', `${cat(0, -6, .8)}${box(-16, 9, 32, 12, '#1f50cc', 2, 2)}${text(0, 18.5, 7.5, 'GRAZIE', '#fff')}`))],
  ['Votate: due magliette alla volta', 'Chi vince resta sul ring. Fa punti anche chi ha disegnato o scritto',
    scene(BACK, line('M0 84H160M0 94H160', '#dc2b27', 3), crown(37, 15), tee(37, 60, .9, '#9fd0ff', cat(0, 0, .9)), tee(123, 60, .9, '#ffb0cd', line('M-8 8L0 -10L8 8M-12 0H12', INK, 3)), glove(69, 44, false), glove(91, 44, true), text(80, 78, 15, 'VS', INK, true))],
];
