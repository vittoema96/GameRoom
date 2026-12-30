import { svg } from '/art.js';

const WOOL = [[62, 118, 27], [80, 86, 26], [108, 70, 25], [140, 72, 26], [165, 92, 26], [178, 122, 26], [160, 146, 24], [120, 152, 26], [82, 146, 24]];
const puffs = cls => WOOL.map(([x, y, r]) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/>`).join('');

/** L'impostore: una pecora qualunque, che ogni tanto alza la maschera. Sotto c'è un lupo. */
export const cover = () => svg('0 0 240 190', 'wolf', `
  <path class="leg" d="M94 162V184M146 162V184"/>
  ${puffs('outline')}${puffs('wool')}<ellipse class="wool" cx="120" cy="112" rx="58" ry="42"/>
  <g class="beast">
    <path class="fur" d="M84 98L78 52L104 74Q120 68 136 74L162 52L156 98Q158 122 138 138L120 152L102 138Q82 122 84 98Z"/>
    <path class="inner" d="M87 66L89 82L98 76ZM153 66L151 82L142 76Z"/>
    <path class="eye" d="M92 98L112 106Q100 116 92 98ZM148 98L128 106Q140 116 148 98Z"/>
    <circle class="ink" cx="103" cy="106" r="3"/><circle class="ink" cx="137" cy="106" r="3"/>
    <path class="mouth" d="M100 124Q120 134 140 124Q134 146 120 148Q106 146 100 124Z"/>
    <path class="tooth" d="M106 127L110 136L114 129ZM126 129L130 136L134 127Z"/>
    <path class="ink" d="M112 114H128L120 123Z"/>
  </g>
  <g class="mask">
    <path class="face" d="M84 92Q62 82 56 98Q66 112 86 106ZM156 92Q178 82 184 98Q174 112 154 106Z"/>
    <path class="face" d="M120 66C146 66 158 84 156 106C154 134 138 152 120 152C102 152 86 134 84 106C82 84 94 66 120 66Z"/>
    <circle class="tuft" cx="102" cy="70" r="13"/><circle class="tuft" cx="138" cy="70" r="13"/><circle class="tuft" cx="120" cy="62" r="16"/>
    <circle class="ink" cx="104" cy="102" r="5.5"/><circle class="ink" cx="136" cy="102" r="5.5"/>
    <path class="line" d="M114 124L120 129L126 124M120 129V135M110 137Q120 145 130 137"/>
  </g>`);
