import { svg } from '/art.js';

/** Il percento con le gambe: i due cerchi sono gli occhi, che seguono il cartello alzato. */
export const cover = () => svg('0 0 240 190', 'percent', `
  <path class="line" d="M100 148L96 178L84 178M140 148L144 178L156 178"/>
  <path class="line" d="M66 112Q42 112 34 88M174 112Q198 112 206 88"/>
  <g class="bob">
    <circle class="body" cx="120" cy="94" r="62"/>
    <path class="slash" d="M150 58L92 132"/>
    <circle class="eyeball" cx="93" cy="74" r="20"/><circle class="eyeball" cx="147" cy="112" r="20"/>
    <g class="pupils"><circle class="ink" cx="93" cy="74" r="8"/><circle class="ink" cx="147" cy="112" r="8"/></g>
  </g>
  <g class="sign-less"><circle class="less" cx="32" cy="60" r="27"/><path class="mark" d="M20 60H44"/></g>
  <g class="sign-more"><circle class="more" cx="208" cy="60" r="27"/><path class="mark" d="M196 60H220M208 48V72"/></g>`);
