import { svg } from '/art.js';

/** Un ladro col sacco passa davanti a una casa, e la finestra si accende. */
export const cover = () => svg('0 0 240 196', 'heist', `
  <circle class="moon" cx="34" cy="36" r="20"/>
  <path class="house" d="M122 84L174 42L226 84V176H122Z"/><path class="window" d="M150 96H198V130H150Z"/><path class="line" d="M174 96V130M150 113H198"/>
  <g class="thief"><path class="sack" d="M20 120C0 130 0 172 32 172C60 172 58 130 40 120L46 110H14Z"/>
  <rect class="body" x="46" y="112" width="46" height="60" rx="18"/><rect class="mask" x="46" y="124" width="46" height="15"/><circle class="eye" cx="62" cy="131" r="4"/><circle class="eye" cx="79" cy="131" r="4"/></g>
  <path class="line" d="M8 176H232"/>`);
