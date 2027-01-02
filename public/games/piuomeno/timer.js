import { svg } from '/art.js';

/** Il timer: il percento corre sulla sua barra, blu e rossa come i cartelli. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<circle cx="15" cy="15" r="13" fill="#fffdff" stroke="#1d1442" stroke-width="2.5"/><path d="M20 7L10 23" stroke="#1d1442" stroke-width="2.5" stroke-linecap="round"/><circle cx="10" cy="11" r="3" fill="#1d1442"/><circle cx="20" cy="19" r="3" fill="#1d1442"/>`),
};
