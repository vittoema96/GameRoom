import { h } from '/dom.js';
import { header, number, view } from '/room.js';
import { buzz, play } from '/sound.js';
import { betScreen, betTv, myOutcome, nobody, nobodyTv, outcomes, outcomesTv } from '/stakes.js';
import { footer, heading, squeeze } from '/tv-parts.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';
import { portrait, track } from './track.js';

/** Le schermate del Gran Premio delle Lumache. Le regole stanno in src/games/lumache. */
export const lumache = {
  cover,
  timer,
  music,
  finale,
  how,

  nickname: tanti => (tanti ? 'Fiuto per le lumache' : 'Fiuto da lumaca'),

  screens: { BET: betting, RACE: raceScreen },
  tv: { BET: tvBet, RACE: tvRace },

  key: v => v.phase,

  announce: v => ({
    BET: ['Scommettete!', 'I punti sono quelli veri'],
    RACE: v.race ? ['Ai posti!', 'Con calma'] : undefined,
  })[v.phase],
};

function betting() {
  const more = picker();
  return betScreen({ title: 'Su chi punti?', more, ends: more.ends });
}

/** Le lumache tra cui scegliere, dalla favorita. */
function picker() {
  let chosen = view.snail;
  const buttons = view.snails.map(({ name, pays }, k) => h('button.lum-pick', { type: 'button', onclick: () => { chosen = k; paint(); self.onChange?.(); } }, portrait(k), h('span', {}, name), h('b', {}, `×${number(pays)}`)));
  const paint = () => buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === chosen)));
  paint();
  const self = {
    el: h('div.lum-picks', { role: 'group', 'aria-label': 'Le lumache' }, buttons),
    /** Dopo la puntata restano a vista, con la propria in evidenza. */
    lock(on) {
      if (on) { chosen = view.snail; paint(); }
      for (const b of buttons) b.disabled = on;
    },
    missing: 'Scegli una lumaca',
    value: () => (chosen === null ? null : { snail: chosen }),
    text: () => (view.snail === null ? '' : ` su ${view.snails[view.snail].name}`),
    ends: bet => [[chosen === null ? 'Se vince' : `Se vince ${view.snails[chosen].name}`, chosen === null ? null : view.points + bet * (view.snails[chosen].pays - 1)], ['Fuori dal podio', view.points - bet]],
  };
  return self;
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

function tvBet() {
  return betTv(h('ul.lum-tv-picks', {}, view.snails.map(({ name, pays }, k) => h('li', {}, portrait(k), h('span', {}, name), h('b', {}, `×${number(pays)}`)))), 'Su chi puntate?');
}

function tvRace() {
  const { race, snails, results } = view;
  if (!race) return nobodyTv('Le lumache restano a dormire');
  const title = heading('La corsa');
  const foot = footer();
  const body = h('div.tv-body');
  const run = track(view, { end: () => {
    title.querySelector('h1').textContent = `Vince ${snails[race.order[0]].name}`;
    body.classList.add('tv-sides');
    body.append(outcomesTv(results));
    squeeze(el, '.tv-body');
  } });
  body.prepend(run.el);
  const el = h('section.lum-tv', {}, title, body, foot.el);
  squeeze(el, '.tv-body');
  return { el, update: foot.update, close: run.close };
}
