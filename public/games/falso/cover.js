import { svg } from '/art.js';

/** Il falsario: un capolavoro famoso, un pennello, un paio di baffi di troppo. */
export const cover = () => svg('0 0 240 190', 'forger', `
  <rect class="gilt" x="46" y="8" width="136" height="174" rx="8"/><rect class="bead" x="55" y="17" width="118" height="156" rx="4"/>
  <rect class="sky" x="64" y="26" width="100" height="138"/>
  <path class="hills" d="M64 88Q78 72 92 84T122 78T150 86T164 78V164H64Z"/>
  <path class="hair" d="M114 44C86 44 80 70 82 98Q82 118 76 130H152Q146 118 146 98C148 70 142 44 114 44Z"/>
  <path class="dress" d="M64 164Q68 128 100 124H128Q160 128 164 164Z"/>
  <path class="flesh" d="M100 112V126Q114 138 128 126V112Z"/>
  <path class="flesh" d="M114 52C96 52 92 68 93 86C94 106 104 118 114 118C124 118 134 106 135 86C136 68 132 52 114 52Z"/>
  <g class="look"><path class="fine" d="M99 80Q104 76 109 80M119 80Q124 76 129 80"/><circle class="ink" cx="104" cy="82" r="2.6"/><circle class="ink" cx="124" cy="82" r="2.6"/></g>
  <path class="fine" d="M114 82V94Q110 97 113 98M106 107Q114 111 123 105"/>
  <path class="stache" pathLength="100" d="M114 101Q104 96 96 101Q86 106 84 94"/><path class="stache second" pathLength="100" d="M114 101Q124 96 132 101Q142 106 144 94"/>
  <g class="brush"><path class="stick" d="M8 10L48 -30"/><path class="ferrule" d="M4 14L12 6"/><path class="tip" d="M-2 2Q-6 12 0 0Q8 -4 12 4Q8 14 0 16Z" transform="translate(-4 4)"/></g>`);
