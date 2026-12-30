import { teeShape } from '/art.js';
import { h } from '/dom.js';
import { dye, picture } from '/drawing.js';

/** Corpo della scritta rispetto alla larghezza del riquadro: poca differenza tra uno slogan corto e uno lungo. */
const MAX_SIZE = 0.18;
const MIN_SIZE = 0.12;

/** Il corpo più grande, entro quei limiti, con cui il testo sta nel riquadro. */
function fit(el) {
  const box = el.parentElement;
  if (!box.clientWidth) return;
  const largest = (wrap, high) => {
    let low = 4;
    el.style.overflowWrap = wrap;
    for (let k = 0; k < 9; k++) {
      const mid = (low + high) / 2;
      el.style.fontSize = `${mid}px`;
      if (el.scrollWidth <= box.clientWidth && el.offsetHeight <= box.clientHeight) low = mid;
      else high = mid;
    }
    return low;
  };
  let size = largest('normal', box.clientWidth * MAX_SIZE);
  // Una parola lunghissima si spezza, invece di rimpicciolire tutta la scritta.
  if (size < box.clientWidth * MIN_SIZE) size = largest('anywhere', box.clientWidth * MIN_SIZE);
  el.style.fontSize = `${size}px`;
}

/** Maglietta stampata: disegno e slogan possono mancare mentre la si compone. */
export function shirt(room, { drawing, slogan, fabric }) {
  const text = h('span', {}, slogan ?? '');
  const el = h('div.shirt', { role: 'img', 'aria-label': `Maglietta: ${slogan ?? 'senza slogan'}` },
    teeShape(),
    h('div.print', {}, drawing ? picture(room, drawing) : h('div.blank-print')),
    h('div.slogan', {}, text));
  new ResizeObserver(() => fit(text)).observe(el);
  document.fonts.ready.then(() => fit(text));
  return dye(el, fabric ?? 0);
}
