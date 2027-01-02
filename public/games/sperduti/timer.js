import { svg } from '/art.js';

/** Il timer: la strada tratteggiata, col segnaposto. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<path d="M15 29C6 18 4 15 4 11.500a11 11 0 0 1 22 0C26 15 24 18 15 29Z" fill="#c81e12" stroke="#3b1d14" stroke-width="2.4"/><circle cx="15" cy="11.5" r="4.2" fill="#fff3dd"/>`),
};
