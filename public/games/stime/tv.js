import { h } from '/dom.js';
import { progress, view, who } from '/room.js';
import { play } from '/sound.js';
import { footer, heading, squeeze } from '/tv-parts.js';
import { card, jar, row, spin, title } from './stime.js';

/** Stime sullo schermo comune: la domanda in grande, poi la lancetta tra le stime di tutti, coi tempi dei telefoni. */
export const tv = { GUESS: guessScreen, RESULT: resultScreen };

function guessScreen() {
  const foot = footer(progress);
  const el = h('section.sti-tv', {}, heading(title()), h('div.sti-tv-stage', {}, card(), jar(), h('p.sti-tv-say', {}, 'Quanto fa? Scrivete un numero')), foot.el);
  squeeze(el);
  return { el, update: foot.update };
}

function resultScreen() {
  const { results, missing } = view;
  const show = spin(() => {
    list.classList.add('ranked');
    list.replaceChildren(...results.map(r => row(r, 0)));
    show.note.replaceChildren(...(missing.length ? ['Senza stima: ', ...missing.map(who)] : results.length ? [] : ['Non ha risposto nessuno']));
    squeeze(el, '.sti-tv-sides');
  });
  const list = h(`ol.sti-list${results.length > 8 ? '.many' : ''}`, {}, show.pins.map(r => row(r)));
  const el = h('section.sti-tv', {}, heading(title()), card(), h('div.sti-tv-sides', {}, h('div', {}, show.meter, show.note), list));
  squeeze(el, '.sti-tv-sides');
  show.start(fresh => { if (fresh) play('hit'); });
  return { el, close: show.close };
}
