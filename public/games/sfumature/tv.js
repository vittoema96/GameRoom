import { h } from '/dom.js';
import { number, progress, view, who } from '/room.js';
import { absent, basic, footer, heading, squeeze, table } from '/tv-parts.js';
import { palette } from './board.js';
import { clue, reveal, sum, title } from './sfumature.js';

/** Sfumature sullo schermo comune: tavolozza e indizi in grande. Il colore e le puntine arrivano solo col risultato. */
export const tv = { WRITE: writeScreen, PLACE: aimScreen, HINT: aimScreen, AIM: aimScreen, RESULT: resultScreen };

function writeScreen() {
  return basic({ title: view.laps > 1 ? `Giro ${view.lap} di ${view.laps}` : 'Sfumature', big: 'Un colore, una parola', text: () => 'Scegliete un colore in segreto e scrivete a cosa vi fa pensare' });
}

/** La tavolozza a sinistra, com'è sui telefoni; a destra il resto. */
function stage(board, side, foot) {
  const el = h('section.sfu-tv', {}, heading(title()), h('div.sfu-tv-stage', {}, board.el, side), foot.el);
  squeeze(el, '.sfu-tv-side');
  return el;
}

function aimScreen() {
  const guessing = p => p.name !== view.author;
  const say = { PLACE: ['Che colore è?'], HINT: [who(view.author), ' scrive un altro indizio'], AIM: ['Ultima puntina: spostatela, o lasciatela lì'] }[view.phase];
  const foot = footer(() => (view.phase === 'HINT' ? '' : progress('puntato', guessing)));
  return { el: stage(palette(), h('div.sfu-tv-side', {}, clue(null).el, h('p.sfu-tv-say', {}, say)), foot), update: foot.update };
}

function resultScreen() {
  const { results, missing, giverGain, author } = view;
  const board = palette();
  const card = clue(null);
  const say = h('p.sfu-tv-say', {}, 'Il colore era…');
  const side = h('div.sfu-tv-side', {}, card.el, say);
  const foot = footer(undefined, false);
  const el = stage(board, side, foot);
  const close = reveal(board, card, () => {
    say.remove();
    side.append(...[table([{ name: author, text: 'per gli indizi', points: giverGain },
      ...results.map(r => ({ name: r.name, points: sum(r), more: r.near || r.podio ? `vicinanza ${number(r.near)}${r.podio ? ` · podio ${number(r.podio)}` : ''}` : null }))]), absent('Senza puntina: ', missing)].filter(Boolean));
    squeeze(el, '.sfu-tv-side');
  });
  return { el, update: foot.update, close };
}
