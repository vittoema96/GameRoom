import { svg } from '/art.js';

/** Il timer: la tavolozza si consuma un colore alla volta, da destra. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<path d="M15 29C7 19 5 15 5 11.500a10 10 0 0 1 20 0C25 15 23 19 15 29Z" fill="#fff" stroke="#1d1d1f" stroke-width="2.4"/><circle cx="15" cy="11.5" r="4" fill="#1d1d1f"/>`),
};
