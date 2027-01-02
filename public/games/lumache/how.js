import { box, coins, disc, INK, line, man, place, scene, shape, SUN, text } from '/figures.js';

const BACK = '#b6da6a';
const [PINK, BLUE, GREEN] = ['#ff8fa3', '#7cc8ff', '#7fe08a'];
const snail = (x, y, scale, shell) => place(x, y, scale, `${shape('M4 40C10 30 40 36 46 30C48 24 47 18 50 14C56 10 62 16 60 24C58 34 52 41 42 41Z', '#f6dfae', 3)}${line('M52 14L50 4M57 15L60 5', INK, 2.5)}<circle cx="55" cy="21" r="2" fill="${INK}"/>
  ${disc(26, 20, 16, shell)}${line('M26 20a4 4 0 014 4a8 8 0 01-12-5a10 10 0 0118-5', INK, 2.5)}`);
const lane = y => line(`M6 ${y}H154`, '#7ea63a', 3);

export const how = [
  ['Punta su una lumaca', 'In segreto, oppure passa',
    scene(BACK, man(30, 66, SUN), coins(68, 84, 2), snail(84, 42, 1.1, PINK), line('M84 30L96 42M96 33V42H87', INK, 3.5), lane(98))],
  ['Se vince, moltiplichi la puntata', '×2 la più forte, ×6 la più scarsa',
    scene(BACK, lane(51), lane(99), snail(44, 6, 1, BLUE), snail(6, 54, 1, PINK), line('M116 4V99', INK, 3), text(138, 36, 21, '×2'), text(138, 86, 27, '×6', '#9c2a14'))],
  ['Seconda: riprendi la puntata', 'Con la terza ne riprendi metà, poi la perdi',
    scene(BACK, box(56, 52, 48, 60, '#fff', 3), box(8, 68, 48, 44, '#fff', 3), box(104, 82, 48, 30, '#fff', 3), text(80, 84, 21, '1'), text(32, 95, 19, '2'), text(128, 101, 15, '3'),
      snail(56, 16, .85, GREEN), snail(8, 32, .85, BLUE), snail(104, 46, .85, PINK))],
];
