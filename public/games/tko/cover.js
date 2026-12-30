import { svg } from '/art.js';

/** La maglietta pugile. Le parti animate dal CSS sono .glove-left e .glove-right. */
export const cover = () => svg('0 0 240 190', 'mascot', `
  <g class="line">
    <path d="M62 88 Q34 100 32 78 M178 88 Q206 100 208 78"/>
  </g>
  <path class="fabric" d="M94 28 L70 36 L44 72 L66 92 L74 86 L74 172 Q120 178 166 172 L166 86 L174 92 L196 72 L170 36 L146 28 Q120 48 94 28 Z"/>
  <path class="line thin" d="M95 31 Q120 56 145 31"/>
  <path class="line" d="M90 84 L108 92 M150 84 L132 92"/>
  <circle class="ink" cx="102" cy="103" r="6"/><circle class="ink" cx="138" cy="103" r="6"/>
  <path class="line" d="M104 130 Q120 120 136 130"/>
  <g transform="rotate(-18 152 122)"><rect class="tape" x="140" y="116" width="24" height="11" rx="3"/><path class="line thin" d="M149 119v5M155 119v5"/></g>
  <g class="glove-left">
    <path class="glove" d="M14 62 Q4 28 32 20 Q62 14 62 42 Q62 58 50 66 L48 78 L20 78 Z"/>
    <path class="line thin" d="M56 40 Q40 36 38 50"/><rect class="tape" x="16" y="72" width="35" height="13" rx="4"/>
  </g>
  <g class="glove-right">
    <path class="glove" d="M226 62 Q236 28 208 20 Q178 14 178 42 Q178 58 190 66 L192 78 L220 78 Z"/>
    <path class="line thin" d="M184 40 Q200 36 202 50"/><rect class="tape" x="189" y="72" width="35" height="13" rx="4"/>
  </g>`);
