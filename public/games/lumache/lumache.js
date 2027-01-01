import { h } from '/dom.js';
import { header, number, view } from '/room.js';
import { buzz, play } from '/sound.js';
import { betScreen, myOutcome, nobody, outcomes } from '/stakes.js';
import { basic, footer, heading } from '/tv-parts.js';
import { cover } from './cover.js';
import { finale, music } from './music.js';
import { portrait, track } from './track.js';

/** Le schermate del Gran Premio delle Lumache. Le regole stanno in src/games/lumache. */
export const lumache = {
  cover,
  music,
  finale,
  how: [
    ['hidden', 'Punta su una lumaca, fino a un ottavo dei punti del primo, oppure salta'],
    ['up', 'Se vince, la favorita paga ×3 e la brocca ×8'],
    ['check', 'Se arriva seconda ti riprendi la puntata'],
    ['trash', 'Dalla terza in giù la perdi'],
  ],

  nickname: tanti => (tanti ? 'Fiuto per le lumache' : 'Fiuto da lumaca'),

  screens: { BET: () => betScreen({ title: 'Su chi punti?', share: 'un ottavo', more: picker() }), RACE: raceScreen },
  tv: { RACE: tvRace },

  key: v => v.phase,

  announce: v => ({
    BET: ['Scommettete!', 'I punti sono quelli veri'],
    RACE: v.race ? ['Ai posti!', 'Con calma'] : undefined,
  })[v.phase],
};

/** Le lumache tra cui scegliere, dalla favorita. */
function picker() {
  let chosen = view.snail;
  const buttons = view.snails.map(({ name, pays }, k) => h('button.lum-pick', { type: 'button', onclick: () => { chosen = k; paint(); } }, portrait(k), h('span', {}, name), h('b', {}, `×${number(pays)}`)));
  const paint = () => buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === chosen)));
  paint();
  return {
    el: h('div.lum-picks', { role: 'group', 'aria-label': 'Le lumache' }, buttons),
    missing: 'Scegli una lumaca',
    value: () => (chosen === null ? null : { snail: chosen }),
    text: () => (view.snail === null ? '' : ` su ${view.snails[view.snail].name}`),
  };
}

function raceScreen() {
  const { results, snails, race } = view;
  if (!race) return nobody(cover, 'Le lumache restano a dormire');
  const mine = results.find(r => r.id === view.me);
  const title = header('La corsa', false);
  const note = h('div.stk-note', { 'aria-live': 'polite' }, mine ? `Hai ${number(mine.bet)} punti su ${snails[mine.snail].name}` : 'Questa corsa la guardi');
  const list = outcomes(results);
  list.hidden = true;
  const run = track(view, { mine: mine?.snail, end: quiet => {
    title.querySelector('h1').textContent = `Vince ${snails[race.order[0]].name}`;
    note.replaceChildren(myOutcome(results));
    list.hidden = false;
    if (quiet || !mine) return;
    play(mine.gain > 0 ? 'right' : mine.gain < 0 ? 'wrong' : 'pop');
    buzz(120);
  } });
  return { el: h('section', {}, title, note, run.el, list), close: run.close };
}

function tvRace() {
  const { race, snails } = view;
  if (!race) return basic({ big: 'Avete saltato tutti', text: () => 'Le lumache restano a dormire' });
  const title = heading('La corsa');
  const foot = footer();
  const run = track(view, { end: () => { title.querySelector('h1').textContent = `Vince ${snails[race.order[0]].name}`; } });
  return { el: h('section.lum-tv', {}, title, run.el, foot.el), update: foot.update, close: run.close };
}
