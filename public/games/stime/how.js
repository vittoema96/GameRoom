import { box, disc, INK, line, man, MINT, place, ROSE, scene, shape, SKY, SUN, text } from '/figures.js';

const BACK = '#ffe3ef';
const CANDIES = [[-12, 20, ROSE], [2, 22, SUN], [14, 19, MINT], [-6, 8, SKY], [8, 7, ROSE], [-14, 6, SUN], [16, 5, SKY], [0, -5, MINT], [-11, -7, ROSE], [12, -8, SUN]];
const jar = place(42, 58, 1.1, `${CANDIES.map(([x, y, color]) => `<circle cx="${x}" cy="${y}" r="7" fill="${color}" stroke="${INK}" stroke-width="2"/>`).join('')}
  <path d="M-15 -24H15Q24 -18 24 -8V22Q24 31 15 31H-15Q-24 31 -24 22V-8Q-24 -18 -15 -24Z" fill="#fff" fill-opacity=".35" stroke="${INK}" stroke-width="3"/>${box(-18, -34, 36, 10, '#b8124f', 4)}`);
const card = (x, words, fill = '#fff', ink = INK) => box(x - 21, 14, 42, 30, fill, 6) + text(x, 35, words === '?' ? 20 : 15, words, ink);

export const how = [
  ['Esce una domanda', 'La risposta è sempre un numero',
    scene(BACK, jar, shape('M84 18H150V68H100L84 80Z', '#fff'), text(117, 38, 13, 'Quante'), text(117, 56, 13, 'sono?'))],
  ['Scrivi la tua stima', 'In segreto: gli altri non la vedono',
    scene(BACK, card(28, '?', '#45092b', '#fff'), card(80, '250'), card(132, '?', '#45092b', '#fff'), man(28, 76, MINT, 'smile', .95), man(80, 76, SUN, 'smile', .95), man(132, 76, SKY, 'smile', .95))],
  ['Più ti avvicini, più punti fai', w => `Fino a ${w.near} punti${w.podio === '0' ? '' : `, più ${w.podio} al primo posto`}`,
    scene(BACK, line('M10 84H150', INK, 4), line('M104 84V20', INK, 3.5), shape('M104 16H142L134 27L142 38H104Z', '#0a6462'), text(119, 32, 13, '312', '#fff'), man(84, 62, SUN, 'smile', .85), man(26, 62, SKY, 'sad', .85), line('M44 94H100M49 90L44 94L49 98M95 90L100 94L95 98', '#b8124f', 2.5), disc(104, 84, 5, '#0a6462'))],
];
