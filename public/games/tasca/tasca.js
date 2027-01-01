import { icon } from '/art.js';
import { h } from '/dom.js';
import { act, confirmBar, header, me, number, screen, toast, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { signed } from '/stakes.js';
import { fit, footer, heading } from '/tv-parts.js';
import { cover } from './cover.js';
import { finale, music } from './music.js';

/** Le schermate di Mani in Tasca. Le regole stanno in src/games/tasca. */
export const tasca = {
  cover,
  music,
  finale,
  how: [
    ['hidden', 'Ogni notte scegli in segreto: derubi qualcuno o fai la guardia a casa tua'],
    ['up', 'Se la vittima è fuori a rubare, il bottino è tuo; in più ladri si divide'],
    ['trash', 'Se invece fa la guardia, sei tu a pagare la multa a lei'],
    ['dice', 'Due notti, e i punti passano di mano davvero'],
  ],

  nickname: tanti => (tanti ? 'Mani di velluto' : 'Mano di velluto'),

  screens: { NIGHT: nightScreen, DAWN: dawnScreen },
  tv: { DAWN: tvDawn },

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
  const row = t => choice(t.id, who(t.name), h('b', {}, number(t.points)));
  const own = view.totals.find(t => t.id === view.me);
  const guard = choice(GUARD, icon('check'), h('span', {}, 'Resto a casa di guardia'));
  const list = h('div.tas-list', {}, view.totals.filter(t => view.targets.includes(t.id)).map(row));
  const status = h('p.stk-chosen', { 'aria-live': 'polite' });
  const desk = h('div', {}, guard, h('h2.tas-or', {}, 'Oppure derubo'), list);
  const bar = confirmBar('Confermo', () => (plan ? act('plan', { who: plan }) : toast('Scegli cosa fare')), () => act('rethink'), { verb: 'deciso' });
  paint();
  return {
    el: h('section.tas-night', {}, header(`Notte ${view.night} di ${view.nights}`),
      h('p.stk-note', {}, `Hai ${number(own.points)} punti. In ogni casa si rubano al massimo ${number(view.loot)} punti, e la multa è uguale.`), desk, status, bar.el),
    update() {
      const { done } = me();
      desk.hidden = done || !!screen?.expired;
      const name = view.totals.find(t => t.id === view.plan)?.name;
      status.replaceChildren(...(done ? (name ? ['Vai a derubare ', who(name)] : ['Resti a casa di guardia']) : ['Chi non sceglie in tempo fa la guardia']));
      bar.update(done);
    },
  };
}

/** Le case visitate, che si aprono una alla volta coi tempi del server. Uguale sui telefoni e sullo schermo comune. */
function street(onOpen, onEnd) {
  const { houses, steps } = view;
  const past = view.totalMs - view.remainingMs;
  const timers = [];
  const cards = houses.map(({ name, guarded, thieves, total }) => {
    const many = thieves.length > 1;
    const verdict = guarded ? `Era in casa! ${many ? `I ladri pagano ${number(total)} punti` : `Multa di ${number(total)} punti`}`
      : `Casa vuota: ${number(total)} punti rubati${many ? `, ${number(total / thieves.length)} a testa` : ''}`;
    return h(`li.tas-house.shut${guarded ? '.guarded' : '.robbed'}`, {}, h('div', {}, h('small', {}, 'A casa di'), who(name)),
      h('div.tas-thieves', {}, h('small', {}, 'Visita notturna di'), thieves.map(t => who(t))), h('b.tas-verdict', {}, verdict));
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
      at(houses.length ? steps.at(-1) + 1200 : 1000, onEnd);
    },
    close: () => timers.forEach(clearTimeout),
  };
}

const quietNight = () => (view.houses.length ? null : h('p.stk-note', {}, 'Notte tranquilla: nessuno è andato a rubare.'));

function totalsList() {
  return h('ol.stk-totals', { 'aria-label': 'Classifica dopo questa notte' }, view.totals.map(t => h(`li${t.id === view.me ? '.stk-own' : ''}`, {},
    h('i', {}, String(view.totals.findIndex(x => x.points === t.points) + 1)), who(t.name), h('small.tas-change', {}, t.change ? signed(t.change) : ''), h('b', {}, number(t.points)))));
}

function dawnScreen() {
  const { change } = view.totals.find(t => t.id === view.me);
  const result = h('div.stk-note', { 'aria-live': 'polite' }, 'Chi era in giro stanotte?');
  const totals = totalsList();
  totals.hidden = true;
  const scene = street(card => card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), quiet => {
    result.replaceChildren(h(`p.gain${change > 0 ? '' : '.none'}`, {}, change ? `${signed(change)} punti` : 'I tuoi punti non cambiano'));
    totals.hidden = false;
    if (quiet) return;
    play(change > 0 ? 'right' : change < 0 ? 'wrong' : 'pop');
    buzz(120);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  const el = h('section.tas-dawn', {}, header(`Alba ${view.night} di ${view.nights}`, false), result, quietNight(), totals, scene.el);
  // Dopo che la schermata è in pagina.
  const begin = setTimeout(scene.start, 0);
  return { el, close() { clearTimeout(begin); scene.close(); } };
}

function tvDawn() {
  const foot = footer();
  const scene = street(null, () => {});
  const el = h('section.tas-tv', {}, heading(`Alba ${view.night} di ${view.nights}`), quietNight(), scene.el, foot.el);
  const begin = setTimeout(() => { scene.start(); fit(el, '.tas-street'); }, 0);
  return { el, update: foot.update, close() { clearTimeout(begin); scene.close(); } };
}
