import { svg } from '/art.js';

/** Il cronometro corre, le cifre svaniscono e un dito preme il pulsante rosso quando gli pare. */
export const cover = () => svg('0 0 240 190', 'stopwatch', `
  <g class="press"><rect class="red" x="104" y="6" width="32" height="20" rx="6"/></g>
  <rect class="neck" x="112" y="24" width="16" height="14"/>
  <path class="line" d="M172 46l11-11M177 29l12 12"/>
  <circle class="case" cx="120" cy="108" r="74"/>
  <circle class="face" cx="120" cy="108" r="58"/>
  <path class="line marks" d="M120 58v8M120 150v8M70 108h8M162 108h8"/>
  <g class="digits"><text class="n0" x="120" y="121">1,00</text><text class="n1" x="120" y="121">2,00</text><text class="n2" x="120" y="121">3,00</text></g>
  <text class="what" x="120" y="126">?</text>`);
