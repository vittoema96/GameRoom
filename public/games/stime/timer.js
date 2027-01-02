import { svg } from '/art.js';

/** Il timer: le caramelle tornano nel barattolo una alla volta. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<path d="M7 9h16q4 3 4 8v6q0 6-5 6H8q-5 0-5-6v-6q0-5 4-8Z" fill="#fff8fb" stroke="#45092b" stroke-width="2.4"/><circle cx="10" cy="23" r="4" fill="#ff8a95"/><circle cx="19" cy="23" r="4" fill="#8f9bff"/><circle cx="14.5" cy="17" r="4" fill="#ffd76a"/><path d="M5 2h20v7H5Z" fill="#b8124f" stroke="#45092b" stroke-width="2.4" stroke-linejoin="round"/>`),
};
