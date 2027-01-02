/** Grafica vettoriale dell'app: icone, maglietta e la compagnia della Game Room. Solo costanti, mai testo dei giocatori. */

const NS = 'http://www.w3.org/2000/svg';

export function svg(viewBox, className, content) {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('class', className);
  el.innerHTML = content;
  return el;
}

const ICONS = {
  pen: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13 7l4 4"/>',
  eraser: '<path d="M8 20l-5-5L14 4l7 7-9 9z"/><path d="M8 10l7 7M8 20h13"/>',
  tee: '<path d="M8 4L3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3c-1 3-7 3-8 0z"/>',
  bulb: '<path d="M9 17c0-3-3-4-3-8a6 6 0 0112 0c0 4-3 5-3 8zM10 21h4"/>',
  undo: '<path d="M9 5L4 10l5 5"/><path d="M4 10h10a5 5 0 010 10h-3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9c1.5 2 1.5 4 0 6M18.5 6.5c3 3.5 3 7.5 0 11"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  noMusic: '<path d="M9 18V6l11-2v12M3 3l18 18"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  speech: '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>',
  crown: '<path d="M4 18h16l1-11-5 4-4-7-4 7-5-4z"/>',
  up: '<path d="M12 20V5M5 12l7-7 7 7"/>',
  minus: '<path d="M4 12h16"/>',
  sliders: '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="3"/><circle cx="9" cy="17" r="3"/>',
  check: '<path d="M4 13l5 5L20 6"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18h2"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01"/>',
  grip: '<path d="M5 8h14M5 12h14M5 16h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
  buzz: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4 8v8M20 8v8"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.7a2.6 2.6 0 115 .8c-.5 1.4-2.5 1.5-2.5 3.2M12 16.8h.01"/>',
  door: '<path d="M13 4H5v16h8M10 12h11M17 8l4 4-4 4"/>',
  timer: '<circle cx="12" cy="14" r="7.5"/><path d="M12 14V10M9.5 2.5h5M12 2.5v4"/>',
  tomato: '<path d="M12 8c-5-3-9 0-9 5a9 8 0 0018 0c0-5-4-8-9-5z"/><path d="M12 8l-4-3M12 8l4-3M12 8V3"/>',
  tv: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  expand: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  shrink: '<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
};

export const icon = name => svg('0 0 24 24', 'icon', ICONS[name]);

const TEE = 'M35 5 L20 10 L2 31 L14 43 L20 38 L20 96 Q50 99 80 96 L80 38 L86 43 L98 31 L80 10 L65 5 Q50 17 35 5 Z';

export const teeShape = () => svg('-2 1 104 101', 'tee',
  `<path class="fabric" d="${TEE}"/><path class="folds" d="M36 7 Q50 22 64 7 M20 38 L22 28 M80 38 L78 28"/>`);

/** La compagnia della Game Room: pedina, dado e carta che saltano sul tavolo uno dopo l'altro. */
export const company = () => svg('0 0 260 172', 'company', `
  <g class="shade"><ellipse cx="50" cy="160" rx="34" ry="6"/><ellipse cx="130" cy="160" rx="46" ry="7"/><ellipse cx="212" cy="160" rx="34" ry="6"/></g>
  <g class="hop">
    <path class="pawn" d="M50 88C48 118 40 132 24 144Q18 156 30 156L70 156Q82 156 76 144C60 132 52 118 50 88Z"/>
    <circle class="pawn" cx="50" cy="70" r="25"/>
    <circle class="eye" cx="43" cy="68" r="4"/><circle class="eye" cx="59" cy="68" r="4"/><path class="smile" d="M44 79Q51 85 58 79"/>
  </g>
  <g class="hop second-hop"><g class="roll">
    <rect class="die" x="86" y="68" width="88" height="88" rx="20"/>
    <circle class="eye" cx="112" cy="98" r="8"/><circle class="eye" cx="148" cy="98" r="8"/><path class="smile" d="M110 124Q130 142 150 124"/>
  </g></g>
  <g class="hop third-hop"><g transform="rotate(8 212 108)">
    <rect class="playing" x="180" y="60" width="64" height="94" rx="10"/>
    <path class="star" d="M212 72L217 83L229 84L220 92L223 104L212 98L201 104L204 92L195 84L207 83Z"/>
    <circle class="eye" cx="203" cy="118" r="4"/><circle class="eye" cx="221" cy="118" r="4"/><path class="smile" d="M204 130Q212 137 220 130"/>
  </g></g>`);

/** Lo scoppio dietro al verdetto. */
export function burst() {
  const points = Array.from({ length: 32 }, (_, k) => {
    const r = k % 2 ? 38 : 49;
    const a = (k * Math.PI) / 16;
    return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
  });
  return svg('0 0 100 100', 'burst', `<polygon points="${points.join(' ')}"/>`);
}

/** La corona di chi vince. */
export const crown = () => svg('0 0 64 40', 'crown', '<path d="M4 36L8 8L22 22L32 4L42 22L56 8L60 36Z"/><circle cx="32" cy="27" r="4.5"/>');

/** Il finale a sorpresa: un pacco che non vede l'ora. */
export const surprise = () => svg('0 0 64 64', 'surprise', '<path d="M8 26H56V38H8ZM13 38H51V58H13ZM32 26V58"/><path d="M32 26C14 24 16 8 24 10C30 12 32 20 32 26C32 20 34 12 40 10C48 8 50 24 32 26Z"/>');
