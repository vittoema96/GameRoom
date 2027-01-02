import { svg } from '/art.js';

/** Il timer: una pennellata, col pennello in fondo. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<g transform="rotate(38 8 22)"><path d="M2 22q0-7 6-9 6 2 6 9-3 5-6 5-3 0-6-5Z" fill="#b5271d" stroke="#2c1a10" stroke-width="2"/><path d="M5 13h6v-6H5Z" fill="#c8942a" stroke="#2c1a10" stroke-width="2"/><path d="M5.5 7h5L9.5-10h-3Z" fill="#2c1a10"/></g>`),
};
