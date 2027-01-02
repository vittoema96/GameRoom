import { box, disc, INK, line, man, scene, shape, stopwatch, SUN, text } from '/figures.js';

const BACK = '#e6fbb0';
const RED = '#d4222c';

export const how = [
  ['Escono 2 o 3 tempi', 'Per esempio 9,5 e 15 secondi',
    scene(BACK, stopwatch(42, 62, 1.15, '0'), box(88, 12, 58, 36, '#fff', 8), text(117, 38, 22, '9,5', INK, true), box(88, 58, 58, 36, '#fff', 8), text(117, 84, 22, '15', INK, true))],
  ['Parte il cronometro, e sparisce', 'Dopo 3 secondi continua a contare a mente',
    scene(BACK, `<g opacity=".4">${stopwatch(40, 62, 1.15, '?')}</g>`, man(118, 80, SUN, 'oh', 1), disc(98, 52, 3.5, '#fff', 2), box(76, 12, 74, 30, '#fff', 14, 2.5), text(113, 32, 14, '4… 5…'))],
  ['Premi Stop a ogni tempo', w => `In ordine, senza ripartire da zero. Fino a ${w.near} punti per la vicinanza${w.podio === '0' ? '' : `, più ${w.podio} al primo posto`}`,
    scene(BACK, line('M12 86H148', INK, 4), line('M78 76V96M128 76V96', INK, 4), text(78, 70, 13, '9,5'), text(128, 70, 13, '15'), shape('M52 86L46 74H58Z', RED, 2), shape('M122 86L116 74H128Z', RED, 2),
      box(20, 36, 56, 14, INK, 7), box(24, 12, 48, 32, RED, 12), text(48, 33, 14, 'STOP', '#fff'))],
];
