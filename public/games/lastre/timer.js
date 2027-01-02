import { svg } from '/art.js';

/** Il timer: le lastre cedono una dopo l'altra dietro a chi salta. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<rect x="5" y="2" width="20" height="23" rx="7" fill="#ffbd86" stroke="#0b1822" stroke-width="2.4"/><circle cx="11.5" cy="11" r="2" fill="#0b1822"/><circle cx="19" cy="11" r="2" fill="#0b1822"/><ellipse cx="15" cy="18" rx="2.4" ry="3" fill="#0b1822"/>`),
};
