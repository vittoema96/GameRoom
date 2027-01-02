import { box, INK, line, man, place, ROSE, scene, shape, SKY, text } from '/figures.js';

const BACK = '#d5eeff';
const YOLK = '#ffd23f';
/** Il bugiardo, col naso lungo quanto la bugia. */
const liar = (x, y, scale, nose) => place(x, y, scale, `<ellipse rx="19" ry="24" fill="${YOLK}" stroke="${INK}" stroke-width="3"/><circle cx="-5" cy="-8" r="5.5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="9" cy="-8" r="5.5" fill="#fff" stroke="${INK}" stroke-width="2"/>
  <circle cx="-3.5" cy="-8" r="2" fill="${INK}"/><circle cx="10.5" cy="-8" r="2" fill="${INK}"/>${line(`M4 2H${nose}`, INK, 10)}${line(`M4 2H${nose}`, YOLK, 5)}${line('M-4 13Q3 17 9 12', INK, 2.5)}`);
const words = (x, y, w, fill) => `${box(x, y, w, 22, fill, 6, 2.5)}${line(`M${x + 9} ${y + 11}H${x + w - 12}`, INK, 3)}`;

export const how = [
  ['Completa la frase con una bugia', 'È una frase vera a cui manca un pezzo',
    scene(BACK, box(8, 8, 144, 34, '#fff', 8), text(43, 30, 14, 'I gatti'), box(74, 14, 68, 22, '#ffe08a', 5, 2), text(108, 30, 13, '?'), liar(40, 76, .95, 42), text(118, 82, 14, 'bla bla'))],
  ['Trova la verità tra le bugie', 'Di vera ce n\'è una sola',
    scene(BACK, words(10, 10, 92, '#fff'), words(10, 41, 92, '#8fe3b4'), words(10, 72, 92, '#fff'),
      place(122, 50, 1, `${line('M12 14L26 30', INK, 8)}<circle r="17" fill="#fff" fill-opacity=".7" stroke="${INK}" stroke-width="4"/>${line('M-7 0L-2 6L8 -6', '#178a52', 4)}`))],
  ['Punti se la trovi, o se ti credono', w => `${w.truth} per la verità, ${w.lie} per ogni persona che ti crede`,
    scene(BACK, liar(26, 54, 1, 48), man(104, 62, ROSE, 'oh', .95), man(140, 62, SKY, 'oh', .95), shape('M88 14H154V34H128L122 42L116 34H88Z', '#fff'), text(121, 29, 13, 'è vero!'))],
];
