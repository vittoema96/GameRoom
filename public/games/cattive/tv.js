import { h } from '/dom.js';
import { progress, view } from '/room.js';
import { play } from '/sound.js';
import { fit, footer, heading } from '/tv-parts.js';
import { AUTHOR_MS, credit, END_MS, ranked, reading, sentence, title, WINNER_MS } from './cattive.js';

/** Carte Cattive sullo schermo comune: la frase, la lettura, le carte da votare e chi ha vinto, coi tempi dei telefoni. */
export const tv = { PICK: pickScreen, SHOW: showScreen, VOTE: voteScreen, RESULT: resultScreen };

const phrase = card => h('div.cat-phrase', {}, sentence(view.text, card).el);

function pickScreen() {
  const foot = footer(() => progress('scelto'));
  const el = h('section.cat-tv', {}, heading(title()), h('div.cat-stage', {}, phrase(), h('p.cat-tv-say', {}, 'Scegliete la carta che fa più ridere')), foot.el);
  requestAnimationFrame(() => fit(el));
  return { el, update: foot.update };
}

function showScreen() {
  const { stage, dots, update, close } = reading();
  const el = h('section.cat-tv', {}, heading(title()), stage, dots);
  return { el, update, close };
}

/** In tanti le carte sono di più e si rimpiccioliscono, così stanno tutte. */
const size = n => (n > 12 ? '.crowd' : n > 6 ? '.many' : '');

function voteScreen() {
  const foot = footer(() => progress('votato'));
  const el = h('section.cat-tv', {}, heading(title()), phrase(), h(`ul.cat-tv-cards${size(view.cards.length)}`, {}, view.cards.map(text => h('li', {}, text))), foot.el);
  requestAnimationFrame(() => fit(el, '.cat-tv-cards li'));
  return { el, update: foot.update };
}

function resultScreen() {
  const { board, winners, shame, totalMs, remainingMs } = view;
  const past = totalMs - remainingMs;
  const best = winners.map(k => board[k]);
  const lead = h('p.cat-tv-say', { 'aria-live': 'polite' }, best.length > 1 ? 'Le più votate sono…' : 'La più votata è…');
  const stage = h('div.cat-stage');
  const el = h('section.cat-tv', {}, heading(title()), lead, stage);
  const squeeze = () => { if (el.isConnected) fit(el, '.cat-stage'); };
  const steps = [
    [WINNER_MS, best.length ? 'hit' : null, () => {
      if (!best.length) lead.textContent = 'Nessuno ha votato';
      else if (best.length === 1) stage.replaceChildren(phrase(best[0].text));
      else stage.replaceChildren(phrase(), h('ul.cat-tv-cards', {}, best.map(c => h('li', {}, c.text))));
    }],
    [AUTHOR_MS, shame ? 'wrong' : 'pop', () => {
      if (best.length) lead.replaceChildren(...credit(best, shame));
    }],
    [END_MS, null, () => {
      if (shame) lead.append(h('b.cat-tv-shame', {}, 'Disonore su tutti: zero punti'));
      stage.append(h(`ul.cat-board${board.length > 12 ? '.crowd' : ''}`, {}, ranked(board, best).filter(li => !li.classList.contains('best') || best.length > 1)));
      el.classList.add('cat-tv-all');
    }],
  ];
  const timers = [];
  for (const [ms, sound, run] of steps) {
    if (past >= ms) run();
    else timers.push(setTimeout(() => { run(); if (sound) play(sound); squeeze(); }, ms - past));
  }
  if (past < 500) play('roll');
  requestAnimationFrame(squeeze);
  return { el, close: () => timers.forEach(clearTimeout) };
}
