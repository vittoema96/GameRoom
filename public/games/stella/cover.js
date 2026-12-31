import { svg } from '/art.js';

const STAR = 'M0 -15L4.4 -5 15 -4.4 6.8 2.6 9.6 13 0 7.2 -9.6 13 -6.8 2.6 -15 -4.4 -4.4 -5Z';

/** Il cliente furioso: sbraita, diventa rosso, e delle sue cinque stelle ne resta in piedi una sola. */
export const cover = () => svg('0 0 240 190', 'critic', `
  <g class="stars">${[0, 1, 2, 3, 4].map(k => `<g transform="translate(${48 + k * 36} 24)"><path class="s${k}" d="${STAR}"/></g>`).join('')}</g>
  <g class="rage">
    <path class="steam left" d="M58 92Q44 86 46 74M56 106Q38 106 34 94"/>
    <path class="steam right" d="M182 92Q196 86 194 74M184 106Q202 106 206 94"/>
    <circle class="face" cx="120" cy="116" r="60"/>
    <path class="line" d="M82 88L108 101M158 88L132 101"/>
    <circle class="eye" cx="99" cy="110" r="6.5"/><circle class="eye" cx="141" cy="110" r="6.5"/>
    <path class="mouth" d="M90 149Q96 126 120 126Q144 126 150 149Q120 158 90 149Z"/>
    <path class="teeth" d="M101 133Q120 125 139 133L137 139H103Z"/>
  </g>`);
