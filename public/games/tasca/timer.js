import { svg } from '/art.js';

/** Il timer: il fascio della torcia si accorcia, col ladro che prova a starne fuori. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<rect x="5" y="3" width="21" height="25" rx="8" fill="#efe6ff" stroke="#150a2b" stroke-width="2.4"/><path d="M5 10h21v8H5Z" fill="#150a2b"/><circle cx="12" cy="14" r="2" fill="#fff"/><circle cx="20" cy="14" r="2" fill="#fff"/>`),
  base: () => svg('0 0 30 30', '', `<path d="M0 10h16l8-4v18l-8-4H0Z" fill="#8a5fd0" stroke="#150a2b" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 7v16" stroke="#ffe27a" stroke-width="4"/>`),
};
