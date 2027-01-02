import { svg } from '/art.js';

/** Il timer: la scia della lumaca. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<g transform="translate(-9 -4) scale(.75)"><path d="M4 40C10 30 40 36 46 30C48 24 47 18 50 14C56 10 62 16 60 24C58 34 52 41 42 41Z" fill="#f3dcae" stroke="#2c3a12" stroke-width="3" stroke-linejoin="round"/><path d="M52 14L50 4M57 15L60 5" stroke="#2c3a12" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="20" r="16" fill="#ff8fa3" stroke="#2c3a12" stroke-width="3"/><path d="M26 20a4 4 0 014 4a8 8 0 01-12-5a10 10 0 0118-5" fill="none" stroke="#2c3a12" stroke-width="3" stroke-linecap="round"/></g>`),
};
