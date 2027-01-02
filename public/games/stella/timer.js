import { svg } from '/art.js';

/** Il timer: le stelle spariscono una dopo l'altra davanti al cliente arrabbiato. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<circle cx="15" cy="15" r="13" fill="#f4512f" stroke="#18203a" stroke-width="2.4"/><path d="M7 9l6 3M23 9l-6 3" stroke="#18203a" stroke-width="2.4" stroke-linecap="round"/><circle cx="11" cy="14" r="1.7" fill="#18203a"/><circle cx="19" cy="14" r="1.7" fill="#18203a"/><path d="M8 23q1-5 7-5t7 5Z" fill="#18203a"/>`),
};
