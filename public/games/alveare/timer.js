import { svg } from '/art.js';

/** Il timer: il miele cola via, e l'ape lo insegue. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<ellipse cx="11" cy="7" rx="5.5" ry="6.5" fill="#dff4ff"/><ellipse cx="18" cy="7" rx="5.5" ry="6.5" fill="#dff4ff"/><ellipse cx="15" cy="18" rx="12.5" ry="8.5" fill="#ffc42e" stroke="#2a1703" stroke-width="2.4"/><path d="M11 10.500v15M17.5 10v16" stroke="#2a1703" stroke-width="3.4"/><circle cx="23.5" cy="17" r="1.7" fill="#2a1703"/>`),
};
