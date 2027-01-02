import { svg } from '/art.js';

/** Il timer: i tondini della tombola tornano nel sacchetto. Il filo è in style.css. */
export const timer = {
  tip: () => svg('0 0 30 30', '', `<path d="M11 21C2 20 2 5 15 5s13 15 4 16l3 7q-7 3-14 0Z" fill="#c8281e" stroke="#12302f" stroke-width="2.4" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.6" fill="#12302f"/><circle cx="18" cy="12" r="1.6" fill="#12302f"/><path d="M12 16q3 2 6 0" fill="none" stroke="#12302f" stroke-width="1.8" stroke-linecap="round"/>`),
};
