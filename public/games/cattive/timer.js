import { svg } from '/art.js';

/** Il timer: una miccia, con la fiamma. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<path d="M15 1q9 8 9 17a9 9.5 0 0 1-18 0q0-5 4-8 1 4 3 4 2-5 2-13Z" fill="#ff5a45" stroke="#33040f" stroke-width="2" stroke-linejoin="round"/><path d="M15 14q5 4 5 8a5 5 0 0 1-10 0q0-4 5-8Z" fill="#ffbf47"/>`),
};
