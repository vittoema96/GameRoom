import { svg } from '/art.js';

export const COLORS = ['#ff8fa3', '#ffd34d', '#7fe08a', '#7cc8ff', '#c9a2ff'];

/** Una lumaca rivolta a destra, in un riquadro di 64x44. */
export const snail = color => `<path class="slug" d="M4 40C10 30 40 36 46 30C48 24 47 18 50 14C56 10 62 16 60 24C58 34 52 41 42 41Z"/>
  <path class="horn" d="M52 14L50 4M57 15L60 5"/><circle class="tip" cx="50" cy="4" r="2.5"/><circle class="tip" cx="60" cy="5" r="2.5"/><circle class="tip" cx="55" cy="21" r="1.8"/>
  <circle class="shell" cx="26" cy="20" r="16" fill="${color}"/><path class="whorl" d="M26 20a4 4 0 014 4a8 8 0 01-12-5a10 10 0 0118-5"/>`;

/** Tre lumache in volata, a modo loro. */
export const cover = () => svg('0 0 240 196', 'derby', `
  <path class="lane" d="M10 70H230M10 124H230M10 178H230"/><path class="post" d="M206 14V178"/><path class="flag" d="M206 14H236V40H206Z"/>
  ${[2, 0, 3].map((k, lane) => `<g transform="translate(10 ${12 + lane * 54}) scale(1.3)"><g class="racer r${lane}">${snail(COLORS[k])}</g></g>`).join('')}`);
