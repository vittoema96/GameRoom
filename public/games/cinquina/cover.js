import { svg } from '/art.js';

/** La parola che si compone, una lettera per tondino: NONNA, perché la tombola è sua. */
const WORD = [...'NONNA'];

/** Dal sacchetto della tombola saltano fuori cinque tondini, che cadono sulla cartella e diventano verdi. */
export const cover = () => svg('0 0 240 190', 'tombola', `
  <g class="bag"><path class="cloth" d="M100 72C58 66 54 8 120 8C186 8 182 66 140 72L154 94Q120 104 86 94Z"/><path class="mouth" d="M86 94Q120 84 154 94Q120 104 86 94Z"/>
    <path class="tie" d="M99 73Q120 80 141 73"/><circle class="eye" cx="107" cy="36" r="5"/><circle class="eye" cx="133" cy="36" r="5"/><path class="smile" d="M109 47Q120 57 131 47"/></g>
  <rect class="ticket" x="8" y="128" width="224" height="54" rx="9"/>
  ${WORD.map((c, k) => `<g class="spot n${k}"><rect class="hole" x="${15 + k * 42}" y="134" width="42" height="42"/>
    <g class="disc"><circle class="coin" cx="${36 + k * 42}" cy="155" r="18"/></g><rect class="full" x="${15 + k * 42}" y="134" width="42" height="42"/>
    <text x="${36 + k * 42}" y="164">${c}</text></g>`).join('')}`);
