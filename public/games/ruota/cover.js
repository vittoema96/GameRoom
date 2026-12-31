import { svg } from '/art.js';

const COLORS = ['m300', 'm0', 'm200', 'm50', 'm100', 'm200', 'm25', 'm300', 'm50', 'm200', 'm100', 'bust'];
const at = (degrees, r) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return `${(120 + r * Math.cos(a)).toFixed(1)} ${(98 + r * Math.sin(a)).toFixed(1)}`;
};

/** La ruota corre, rallenta e si ferma, mentre i gettoni attorno trattengono il fiato. */
export const cover = () => svg('0 0 240 196', 'roulette', `
  <path class="stand" d="M92 150L70 190H170L148 150Z"/>
  <g class="wheel">${COLORS.map((c, k) => `<path class="${c}" d="M120 98L${at(k * 30, 76)}A76 76 0 0 1 ${at(k * 30 + 30, 76)}Z"/>`).join('')}</g>
  <circle class="edge" cx="120" cy="98" r="76"/>
  <circle class="hub" cx="120" cy="98" r="24"/>
  <circle class="eye" cx="112" cy="94" r="4"/><circle class="eye" cx="128" cy="94" r="4"/><ellipse class="eye mouth" cx="120" cy="106" rx="5" ry="6"/>
  <g class="chip one"><rect x="184" y="26" width="28" height="28" rx="9"/></g>
  <g class="chip two"><rect x="22" y="66" width="28" height="28" rx="9"/></g>
  <g class="chip three"><rect x="190" y="112" width="28" height="28" rx="9"/></g>`);
