import { svg } from '/art.js';

/** Il timer: il filo di lana si riavvolge nel gomitolo. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<circle cx="15" cy="15" r="13" fill="#fff0d9" stroke="#6d0f1c" stroke-width="2"/><path d="M4 11q11-7 21 3M3 18q12-8 24 1M8 25q8-9 17-3M9 4q-4 11 3 23M19 3q6 12-2 24" fill="none" stroke="#c39a74" stroke-width="1.8"/>`),
};
