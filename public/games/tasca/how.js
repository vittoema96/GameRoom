import { arrow, INK, line, man, MINT, place, scene, shape, SKY, SUN, text } from '/figures.js';

const BACK = '#5b3f92';
const WALL = '#8c6bd0';
/** Una casa: con qualcuno alla finestra è sorvegliata, altrimenti è buia e con la porta aperta. */
const house = (x, y, scale, owner) => place(x, y, scale, `${shape('M-34 -6H34V40H-34Z', WALL)}${shape('M-42 -4L0 -38L42 -4Z', '#ff7d6b')}
  <path d="M-26 4H2V30H-26Z" fill="${owner ? '#ffe98a' : '#22133f'}" stroke="${INK}" stroke-width="2.5"/>${owner ? man(-12, 20, owner, 'sly', .6) : ''}
  <path d="M10 8H27V40H10Z" fill="${owner ? '#5a3a1e' : '#22133f'}" stroke="${INK}" stroke-width="2.5"/>${owner ? '' : shape('M27 8L38 4V44L27 40Z', '#8a5a2b')}`);
const sack = (x, y, scale) => place(x, y, scale, `${shape('M-4 -12C-20 -2 -18 18 0 18C18 18 20 -2 4 -12L8 -20H-8Z', '#d9a866')}${text(0, 9, 14, '+')}`);
/** Un ladro. caught: ha le mani in alto. */
const thief = (x, y, scale, color, caught) => place(x, y, scale, `${caught ? line('M-16 6L-27 -12M16 6L27 -12', INK, 5) : ''}${man(0, 0, color, caught ? 'oh' : 'smile')}<rect x="-17" y="-8" width="34" height="11" fill="${INK}"/>
  <circle cx="-6" cy="-2.5" r="3" fill="#fff"/><circle cx="6" cy="-2.5" r="3" fill="#fff"/>${shape('M-18 -9Q-18 -27 0 -27Q18 -27 18 -9Z', '#3a3550')}`);

export const how = [
  ['Rubi, o fai la guardia?', 'Ogni notte scegli in segreto. Le notti sono due',
    scene(BACK, '<path d="M84 8A10 10 0 1 0 92 22A9 9 0 0 1 84 8Z" fill="#ffe98a"/>', thief(32, 66, 1.05, SUN), text(66, 74, 20, 'o', '#ffe98a'), house(117, 58, .88, MINT))],
  ['Casa vuota: il bottino è tuo', 'Chi ci abita è fuori a rubare. In più ladri si divide',
    scene(BACK, house(44, 58, .92), arrow(88, 66, 14, '#ffe98a'), sack(140, 76, 1), thief(122, 62, .95, SUN))],
  ['Casa sorvegliata: paghi tu', 'A chi ci abita, una multa grande quanto il bottino',
    scene(BACK, house(44, 58, .92, SKY), thief(124, 68, 1, SUN, true), text(124, 28, 20, '−600', '#ffb3a8'))],
];
