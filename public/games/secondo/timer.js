import { svg } from '/art.js';

/** Il timer: le tacche di un quadrante, e il cronometro che le mangia. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<rect x="12" y="0" width="6" height="6" rx="2" fill="#d4222c" stroke="#14261d" stroke-width="2"/><circle cx="15" cy="17" r="11.5" fill="#14261d" stroke="#14261d" stroke-width="2"/><circle cx="15" cy="17" r="8.5" fill="#f9ffe9"/><path d="M15 17V11M15 17l4 2" stroke="#d4222c" stroke-width="2.4" stroke-linecap="round"/>`),
};
