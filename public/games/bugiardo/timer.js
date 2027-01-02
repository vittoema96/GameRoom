import { svg } from '/art.js';

/** Il timer: il naso si accorcia verso la faccia, che resta ferma. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<path d="M6 8.5H15A6.5 6.5 0 0 1 15 21.5H6" fill="#ffd83d" stroke="#14213d" stroke-width="3"/>`),
  base: () => svg('0 0 30 30', '', `<circle cx="15" cy="15" r="13" fill="#ffd83d" stroke="#14213d" stroke-width="3"/><circle cx="18" cy="11" r="3" fill="#14213d"/><path d="M8 21q5 3 9-.5" fill="none" stroke="#14213d" stroke-width="2.5" stroke-linecap="round"/>`),
};
