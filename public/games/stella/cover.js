import { svg } from '/art.js';

const STAR = 'M0 -15L4.4 -5 15 -4.4 6.8 2.6 9.6 13 0 7.2 -9.6 13 -6.8 2.6 -15 -4.4 -4.4 -5Z';

/** Una recensione appena pubblicata: il cliente sbraita dalla foto del profilo, e delle sue cinque stelle ne resta una sola. */
export const cover = () => svg('0 0 240 190', 'critic', `
  <rect class="page" x="30" y="6" width="204" height="150" rx="14"/>
  <path class="bar" d="M30 32V20Q30 6 44 6H220Q234 6 234 20V32Z"/>
  <circle class="dot" cx="48" cy="19" r="4"/><circle class="dot" cx="62" cy="19" r="4"/><circle class="dot" cx="76" cy="19" r="4"/>
  <g class="stars">${[0, 1, 2, 3, 4].map(k => `<g transform="translate(${62 + k * 36} 56)"><path class="empty" d="${STAR}"/><path class="s${k}" d="${STAR}"/></g>`).join('')}</g>
  <path class="text t1" d="M142 88H216"/><path class="text t2" d="M152 108H216"/><path class="text t3" d="M152 128H196"/>
  <g class="rage">
    <circle class="face" cx="78" cy="128" r="56"/>
    <path class="line" d="M43 102L67 114M113 102L89 114"/>
    <circle class="eye" cx="59" cy="123" r="6"/><circle class="eye" cx="97" cy="123" r="6"/>
    <path class="mouth" d="M50 160Q56 138 78 138Q100 138 106 160Q78 168 50 160Z"/>
    <path class="teeth" d="M61 145Q78 137 95 145L93 150H63Z"/>
  </g>`);

const MOODS = {
  angry: '<path d="M9 13l7 4M31 13l-7 4"/><path d="M13 30q7-7 14 0"/>',
  calm: '<path d="M13 28h14"/>',
  happy: '<path d="M12 25q8 9 16 0"/>',
};

/** La foto del profilo di chi ha scritto la recensione: angry, calm o happy. */
export const avatar = mood => svg('0 0 40 40', `one-avatar ${mood}`, `<circle cx="20" cy="20" r="19"/><g>${MOODS[mood]}<path d="M14 20h.01M26 20h.01"/></g>`);
