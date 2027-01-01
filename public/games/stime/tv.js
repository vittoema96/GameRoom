import { h } from '/dom.js';
import { progress, view, who } from '/room.js';
import { play } from '/sound.js';
import { fit, footer, heading } from '/tv-parts.js';
import { card, row, spin, title } from './stime.js';

/** Stime sullo schermo comune: la domanda in grande, poi la lancetta tra le stime di tutti, coi tempi dei telefoni. */
export const tv = { GUESS: guessScreen, RESULT: resultScreen };

function guessScreen() {
  const foot = footer(progress);
  const el = h('section.sti-tv', {}, heading(title()), h('div.sti-tv-stage', {}, card(), h('p.sti-tv-say', {}, 'Quanto fa? Scrivete un numero')), foot.el);
  requestAnimationFrame(() => fit(el));
  return { el, update: foot.update };
}

function resultScreen() {
  const { results, missing } = view;
  const show = spin(() => {
    list.classList.add('ranked');
    list.replaceChildren(...results.map(r => row(r, false)));
    show.note.replaceChildren(...(missing.length ? ['Senza stima: ', ...missing.map(who)] : results.length ? [] : ['Non ha risposto nessuno']));
    squeeze();
  });
  const list = h(`ol.sti-list${results.length > 8 ? '.many' : ''}`, {}, show.pins.map(r => row(r)));
  const el = h('section.sti-tv', {}, heading(title()), card(), h('div.sti-tv-sides', {}, h('div', {}, show.meter, show.note), list));
  const squeeze = () => { if (el.isConnected) fit(el, '.sti-tv-sides'); };
  requestAnimationFrame(squeeze);
  show.start(fresh => { if (fresh) play('hit'); });
  return { el, close: show.close };
}
