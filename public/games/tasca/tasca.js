import { h } from '/dom.js';
import { act, confirmBar, header, me, number, progress, screen, toast, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { signed } from '/stakes.js';
import { absent, footer, heading, squeeze, table } from '/tv-parts.js';
import { house, moon, thief } from './art.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';

/** Le schermate di Mani in Tasca. Le regole stanno in src/games/tasca. */
export const tasca = {
  cover,
  timer,
  music,
  finale,
  how,

  nickname: tanti => (tanti ? 'Mani di velluto' : 'Mano di velluto'),

  screens: { NIGHT: nightScreen, DAWN: dawnScreen },
  tv: { NIGHT: tvNight, DAWN: tvDawn },

  key: v => `${v.phase}/${v.night}`,

  announce: v => ({
    NIGHT: [v.night === v.nights ? 'Ultima notte' : 'Scende la notte', 'Rubi o fai la guardia?'],
    DAWN: ['È l\'alba!', 'Vediamo chi era in giro'],
  })[v.phase],
};

const GUARD = 'guard';

function nightScreen() {
  let plan = view.plan;
  const choices = [];
  const choice = (id, ...content) => {
    const el = h('button.tas-choice', { type: 'button', onclick: () => { plan = id; paint(); } }, content);
    choices.push([id, el]);
    return el;
  };
  const paint = () => choices.forEach(([id, el]) => el.setAttribute('aria-pressed', String(id === plan)));
  const row = t => choice(t.id, house(t.name), who(t.name), thief(me().name));
  const guard = choice(GUARD, house(me().name, ' lit'), h('span', {}, h('b', {}, 'Resto di guardia'), h('small', {}, 'Chi viene da me paga la multa')));
  const list = h(`div.tas-list${view.targets.length > 8 ? '.many' : ''}`, {}, view.people.filter(t => view.targets.includes(t.id)).map(row));
  const status = h('p.stk-chosen', { 'aria-live': 'polite' });
  const desk = h('div', {}, guard, h('h2.tas-or', {}, 'Oppure vado a rubare da'), list);
  const bar = confirmBar('Confermo', () => (plan ? act('plan', { who: plan }) : toast('Scegli cosa fare')), () => act('rethink'), { verb: 'deciso' });
  paint();
  return {
    el: h('section.tas-night', {}, header(`Notte ${view.night} di ${view.nights}`),
      h('p.stk-note', {}, `Hai ${number(view.points)} punti. In ogni casa si rubano al massimo ${number(view.loot)} punti, e la multa è uguale.`), desk, status, bar.el),
    update() {
      const { done } = me();
      // Dopo la scelta la via resta, con la casa scelta in evidenza.
      const shut = done || !!screen?.expired;
      if (shut) { plan = view.plan ?? GUARD; paint(); }
      for (const [, el] of choices) el.disabled = shut;
      const name = view.people.find(t => t.id === view.plan)?.name;
      status.replaceChildren(...(done ? (name ? ['Vai a derubare ', who(name)] : ['Resti a casa di guardia']) : ['Chi non sceglie in tempo fa la guardia']));
      bar.update(done);
    },
  };
}

/** Un personaggio, col nome e i punti presi o persi. */
const figure = (kind, art, name, points) => h(`div.tas-${kind}`, {}, art, who(name), h(`b.tas-points${points < 0 ? '.minus' : ''}`, {}, points ? signed(points) : '0'));

/**
 * Le case visitate. All'inizio è buio: si vedono le case e quante sagome ci girano attorno. Coi tempi del server si accendono una alla
 * volta, e si scopre chi erano i ladri e se il padrone era in casa. Uguale sui telefoni e sullo schermo comune.
 */
function street(onOpen, onEnd, rest = 1200) {
  const { houses, steps } = view;
  const past = view.totalMs - view.remainingMs;
  const timers = [];
  const cards = houses.map(({ name, guarded, thieves, shares, total }) => {
    // Chi non era in casa era a rubare da qualcun altro.
    const away = guarded ? null : houses.find(x => x.thieves.includes(name));
    return h(`li.tas-scene.shut${guarded ? '.guarded' : '.robbed'}${thieves.length > 3 ? '.crowd' : ''}${[name, ...thieves].includes(me()?.name) ? '.stk-own' : ''}`, {},
      figure('owner', house(name), name, guarded ? total : -total),
      h('div.tas-gang', {}, thieves.map((t, k) => figure('thief', thief(t, !guarded && total > 0, guarded), t, guarded ? -shares[k] : shares[k]))),
      h('b.tas-stamp', {}, guarded ? 'In trappola!' : total ? 'Colpo riuscito!' : 'Casa vuota!'),
      h('p.tas-why', {}, guarded ? [who(name), ' era di guardia'] : away ? [who(name), ' era a rubare da ', who(away.name)] : 'In casa non c\'era nessuno'));
  });
  const at = (ms, run) => { if (past >= ms) run(true); else timers.push(setTimeout(run, ms - past, false)); };
  const el = h('ul.tas-street', {}, cards);
  return {
    el,
    start() {
      steps.forEach((ms, k) => at(ms, quiet => {
        cards[k].classList.remove('shut');
        if (quiet) return;
        play(houses[k].guarded ? 'hit' : 'pop');
        onOpen?.(cards[k]);
      }));
      at(houses.length ? steps.at(-1) + rest : 1000, onEnd);
    },
    close: () => timers.forEach(clearTimeout),
  };
}

/** Chi è rimasto di guardia e non ha visto nessuno. */
function unvisited() {
  const seen = new Set(view.houses.flatMap(x => [x.name, ...x.thieves]));
  return absent('Di guardia, e non è passato nessuno: ', view.houses.length ? view.people.filter(t => !seen.has(t.name)).map(t => t.name) : []);
}

const quietNight = () => (view.houses.length ? null : h('p.stk-note', {}, 'Notte tranquilla: nessuno è andato a rubare.'));

/** Quanto ha preso o perso ognuno stanotte. I totali no: si scoprono alla fine della serata. */
const changesList = () => h('ol.stk-results.tas-changes', { 'aria-label': 'Com\'è andata stanotte' }, view.people.filter(p => p.change).map(p =>
  h(`li${p.id === view.me ? '.stk-own' : ''}`, {}, who(p.name), h('b', {}, signed(p.change)))));

function dawnScreen() {
  const { change } = view.people.find(p => p.id === view.me);
  const result = h('div.stk-note', { 'aria-live': 'polite' }, 'Chi c\'è là fuori?');
  const changes = changesList();
  const calm = unvisited();
  changes.hidden = true;
  if (calm) calm.hidden = true;
  const scene = street(card => card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), quiet => {
    result.replaceChildren(h(`p.gain${change > 0 ? '' : '.none'}`, {}, change ? `${signed(change)} punti` : 'I tuoi punti non cambiano'), h('p', {}, `Ora ne hai ${number(view.points)}`));
    changes.hidden = false;
    if (calm) calm.hidden = false;
    if (quiet) return;
    play(change > 0 ? 'right' : change < 0 ? 'wrong' : 'pop');
    buzz(120);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  const el = h('section.tas-dawn', {}, header(`Alba ${view.night} di ${view.nights}`, false), result, quietNight(), changes, scene.el, calm);
  // Dopo che la schermata è in pagina.
  const begin = setTimeout(scene.start, 0);
  return { el, close() { clearTimeout(begin); scene.close(); } };
}

const changesTv = () => table(view.people.filter(p => p.change).map(p => ({ name: p.name, points: signed(p.change) })));

function tvNight() {
  const foot = footer(() => progress('deciso'));
  const el = h('section.tas-tv', {}, heading(`Notte ${view.night} di ${view.nights}`), h('p.tv-lead', {}, `Chi derubate, o restate di guardia? In ogni casa si rubano al massimo ${number(view.loot)} punti, e la multa è uguale.`),
    h(`ul.tas-village${view.people.length > 10 ? '.many' : view.people.length > 5 ? '.some' : ''}`, {}, view.people.map(p => h('li', {}, house(p.name), who(p.name)))), moon(), foot.el);
  squeeze(el, '.tas-village');
  return { el, update: foot.update };
}

function tvDawn() {
  const foot = footer(undefined, false);
  const body = h('div.tv-body');
  // Case e riepilogo uno accanto all'altro, se in tanti, sarebbero illeggibili: le case lasciano il posto, dopo un attimo in più per l'ultima.
  const many = view.houses.length > 4 || view.people.filter(p => p.change).length > 8;
  const scene = street(null, () => {
    if (many) {
      scene.el.remove();
      // Il riepilogo da solo può tornare grande.
      delete el.dataset.scale;
    } else if (view.houses.length) body.classList.add('tv-sides');
    if (view.houses.length) body.append(h('div.tas-after', {}, changesTv(), unvisited()));
    squeeze(el, '.tv-body, .tas-street');
  }, many ? 3000 : undefined);
  if (view.houses.length) body.append(scene.el);
  const el = h('section.tas-tv', {}, heading(`Alba ${view.night} di ${view.nights}`), quietNight(), body, foot.el);
  squeeze(el, '.tv-body, .tas-street');
  const begin = setTimeout(scene.start, 0);
  return { el, update: foot.update, close() { clearTimeout(begin); scene.close(); } };
}
