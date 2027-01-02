import { svg } from '/art.js';

/** Il timer: le lampadine della ruota si spengono, col gettone in fondo. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<rect x="3" y="3" width="24" height="24" rx="8" fill="#35c98f" stroke="#0b1033" stroke-width="2.4"/><circle cx="11" cy="13" r="2" fill="#0b1033"/><circle cx="19" cy="13" r="2" fill="#0b1033"/><ellipse cx="15" cy="20" rx="2.5" ry="3" fill="#0b1033"/>`),
};
