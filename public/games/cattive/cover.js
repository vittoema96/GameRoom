import { svg } from '/art.js';

/** Una carta con le corna che fa l'occhiolino, con la coda che spunta da dietro e un bollino che avvisa. */
export const cover = () => svg('0 0 240 190', 'devil', `
  <path class="tail" d="M158 150C190 176 224 158 212 126C205 108 186 116 192 98"/>
  <path class="tip" d="M192 98L178 96L196 72L208 100Z"/>
  <rect class="back" x="70" y="42" width="92" height="132" rx="13" transform="rotate(12 116 108)"/>
  <g class="body">
    <path class="horn" d="M78 52C64 44 58 28 62 12C72 26 86 30 100 36Z"/><path class="horn" d="M142 52C156 44 162 28 158 12C148 26 134 30 120 36Z"/>
    <rect class="front" x="64" y="36" width="92" height="136" rx="13"/>
    <path class="line" d="M78 74L98 82M142 74L122 82"/>
    <circle class="ink" cx="91" cy="96" r="7"/>
    <g class="open"><circle class="ink" cx="129" cy="96" r="7"/></g><path class="line wink" d="M119 98Q129 90 139 98"/>
    <path class="mouth" d="M82 122Q110 134 140 116Q134 152 108 150Q88 148 82 122Z"/>
    <path class="fang" d="M92 126L97 138L103 128ZM119 127L126 137L130 122Z"/>
  </g>
  <g class="warning"><circle cx="38" cy="142" r="27"/><text x="38" y="155">!</text></g>`);
