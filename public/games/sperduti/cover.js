import { svg } from '/art.js';

const board = (n, y, text, right) => `<g class="b${n}"><path class="line paper" d="${right ? `M86 ${y}H152L170 ${y + 17}L152 ${y + 34}H86Z` : `M134 ${y}H68L50 ${y + 17}L68 ${y + 34}H134Z`}"/><text x="${right ? 122 : 98}" y="${y + 25}">${text}</text></g>`;

/** Il cartello non sa dove mandarti, e la puntina, con la mappa in mano, nemmeno. */
export const cover = () => svg('0 0 260 220', 'spe-lost', `
  <ellipse class="ground" cx="136" cy="208" rx="104" ry="9"/>
  <rect class="line pole" x="103" y="14" width="14" height="192" rx="4"/>
  ${board(1, 24, 'BOH', true)}${board(2, 66, 'MAH', false)}${board(3, 108, 'QUI?', true)}
  <g class="walker"><path class="line legs" d="M196 206l-2-22M212 206l2-22"/>
    <path class="line body" d="M204 192C196 168 168 158 168 128a36 36 0 0172 0c0 30-28 40-36 64z"/>
    <circle class="line white" cx="191" cy="124" r="11"/><circle class="line white" cx="217" cy="124" r="11"/>
    <g class="eyes"><circle cx="191" cy="124" r="4.5"/><circle cx="217" cy="124" r="4.5"/></g>
    <path class="line mouth" d="M196 146q4-6 8 0t8 0"/>
    <path class="line sweat" d="M238 88c6 8 6 14 0 14s-6-6 0-14z"/>
    <g class="chart"><path class="line paper" d="M170 160l22-6 22 6 22-6v32l-22 6-22-6-22 6z"/><path class="line folds" d="M192 155v31M214 160v31"/><path class="line trail" d="M176 180q10-14 20-6t30-10"/></g></g>
  <g class="marks"><text x="172" y="84">?</text><text x="232" y="74">?</text></g>`);
