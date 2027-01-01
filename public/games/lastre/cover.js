import { svg } from '/art.js';

/** Uno salta da una lastra all'altra, e quella di mezzo cede. */
export const cover = () => svg('0 0 240 196', 'icefall', `
  <path class="rope" d="M14 120C80 150 160 150 226 120M14 156C80 186 160 186 226 156"/>
  <path class="pane" d="M22 124L74 138V166L22 160Z"/>
  <g class="crack"><path class="pane" d="M92 142L120 145L112 172L92 170Z"/><path class="pane" d="M124 145L148 142V170L116 172Z"/></g>
  <path class="pane" d="M166 138L218 124V160L166 166Z"/>
  <g class="jumper"><rect x="28" y="78" width="40" height="44" rx="14"/><circle cx="41" cy="95" r="4"/><circle cx="56" cy="95" r="4"/><ellipse cx="48" cy="108" rx="5" ry="6"/></g>`);
