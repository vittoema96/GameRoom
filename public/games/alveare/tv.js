import { h } from '/dom.js';
import { progress, view } from '/room.js';
import { fit, footer, heading } from '/tv-parts.js';
import { card, droneList, reveal, title } from './hive.js';

/** Mente Alveare sullo schermo comune: la domanda in grande, poi l'alveare e i gruppi, coi tempi dei telefoni. */
export const tv = { WRITE: writeScreen, RESULT: resultScreen };

function writeScreen() {
  const foot = footer(progress);
  const el = h('section.hive-tv.hive-tv-write', {}, heading(title()), h('div.hive-tv-stage', {}, card(), h('p.hive-note', {}, 'Scrivete quello che scriveranno tutti'), droneList()), foot.el);
  requestAnimationFrame(() => fit(el));
  return { el, update: foot.update };
}

function resultScreen() {
  const note = h('p.hive-note', { 'aria-live': 'polite' });
  const show = reveal({
    note,
    done() {
      const hives = view.groups.filter(g => g.hive).length;
      note.textContent = !hives ? 'Nessun alveare: ognuno pensa per conto suo' : hives > 1 ? 'Pari merito: vincono tutti' : 'L\'alveare ha parlato';
    },
  });
  const el = h('section.hive-tv.hive-tv-result', {}, heading(title()), card(), h('div.hive-tv-sides', {}, h('div', {}, show.top, note), show.list));
  const squeeze = () => fit(el, '.hive-tv-sides, .hive-tv-sides > *');
  requestAnimationFrame(squeeze);
  return { el, update() { show.update(); if (el.isConnected) squeeze(); }, close: show.close };
}
