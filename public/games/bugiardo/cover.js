import { svg } from '/art.js';

/** Il bugiardo: più parla e più gli si allunga il naso, mentre dietro la schiena tiene le dita incrociate. */
export const cover = () => svg('0 0 240 190', 'liar', `
  <g class="behind" transform="translate(0 26)">
    <path class="ink-line" d="M80 130Q30 134 32 100"/><path class="skin-line" d="M80 130Q30 134 32 100"/>
    <g class="fingers">
      <path class="ink-line" d="M25 82L36 48"/><path class="skin-line" d="M25 82L36 48"/>
      <path class="ink-line" d="M39 82L26 48"/><path class="skin-line" d="M39 82L26 48"/>
      <rect class="skin" x="13" y="74" width="38" height="34" rx="14"/>
      <path class="line thin" d="M20 88Q28 94 36 86"/>
    </g>
  </g>
  <path class="line" d="M86 164V182H74M130 164V182H142"/>
  <path class="skin" d="M108 18C152 18 172 48 172 92C172 142 150 168 108 168C66 168 46 142 46 92C46 48 64 18 108 18Z"/>
  <path class="line" d="M84 38Q94 30 104 36M126 36Q138 30 146 40"/>
  <circle class="eyeball" cx="96" cy="62" r="15"/><circle class="eyeball" cx="138" cy="62" r="15"/>
  <g class="glance"><circle class="ink" cx="96" cy="62" r="6"/><circle class="ink" cx="138" cy="62" r="6"/></g>
  <ellipse class="mouth" cx="118" cy="128" rx="19" ry="14"/>
  <path class="ink-line nose" pathLength="100" d="M118 92H226"/><path class="skin-line nose" pathLength="100" d="M118 92H226"/>`);
