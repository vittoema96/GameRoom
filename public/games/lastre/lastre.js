import { h } from '/dom.js';
import { act, header, me, number, progress, roster, screen, view, who } from '/room.js';
import { play } from '/sound.js';
import { betScreen, betTv, myOutcome, nobody, nobodyTv, outcomes, outcomesTv } from '/stakes.js';
import { footer, heading, squeeze } from '/tv-parts.js';
import { drawBridge } from './bridge.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';

/** Le schermate di Lastre di Vetro. Le regole stanno in src/games/lastre. */
export const lastre = {
  cover,
  timer,
  music,
  finale,
  how,

  nickname: tanti => (tanti ? 'Piedi di piuma' : 'Piede di piuma'),

  screens: { BET: () => betScreen({ scene: drawBridge(view).el, ends: bet => [['Se arrivi in fondo', view.points + bet * (view.pays.at(-1) - 1)], ['Se cadi', view.points - bet]] }), JUMP: jumpScreen, FALL: fallScreen, END: endScreen },
  tv: { BET: () => betTv(drawBridge(view).el), JUMP: tvJump, FALL: tvFall, END: tvEnd },

  key: v => `${v.phase}/${v.rows?.length ?? 0}`,

  announce: v => ({
    BET: ['Quanto rischi?', 'I punti sono quelli veri'],
    JUMP: [`Salto ${(v.rows?.length ?? 0) + 1}`, v.rows?.length ? 'O ti fermi qui' : 'Scegli bene'],
  })[v.phase],
};

const mine = () => view.people.find(p => p.id === view.me);
/** Chi è ancora sul ponte, e com'è andata agli altri. */
function crowd() {
  const group = (label, list) => (list.length ? h('p.las-group', {}, h('b', {}, label), list.map(p => who(p.name))) : null);
  const { people } = view;
  return h('div.las-groups', {}, group('Sul ponte', people.filter(p => !p.end)), group('In salvo', people.filter(p => p.end && !p.end.fell)), group('Di sotto', people.filter(p => p.end?.fell)));
}

function jumpScreen() {
  const jump = view.rows.length;
  const walking = id => view.people.some(p => p.id === id && !p.end);
  const self = mine();
  const on = self && !self.end;
  const send = (type, payload) => { if (!screen.expired) act(type, payload); };
  const bridge = drawBridge(view, { pick: on ? plate => send('jump', { plate }) : null });
  const banked = jump ? Math.round(self?.bet * view.pays[jump - 1] / 10) * 10 : 0;
  const halt = on && jump ? h('button.big', { type: 'button', onclick: () => send('halt') }, `Mi fermo e incasso ${number(banked)}`) : null;
  const note = h('p.stk-note', { 'aria-live': 'polite' });
  const waiting = h('p.hint');
  const others = roster(p => walking(p.id), '', () => '');
  return {
    el: h('section.las-screen', {}, header(on ? `Salto ${jump + 1} di ${view.pays.length}` : 'Sul ponte', on), note, bridge.el, halt, jump ? crowd() : null, waiting, others.el),
    update() {
      const { choice } = view;
      bridge.choose(choice);
      halt?.setAttribute('aria-pressed', String(choice === null));
      halt?.classList.toggle('unready', choice !== null && choice !== undefined);
      note.textContent = !on ? 'Tu guardi: chi è sul ponte sta scegliendo.' : me().done ? (choice === null ? 'Ti fermi qui. Finché non hanno scelto tutti puoi cambiare idea.' : 'Scelta fatta. Finché non hanno scelto tutti puoi cambiarla.')
        : jump ? 'Tocca una lastra, o fermati. Se scade il tempo, ti fermi.' : 'Tocca una lastra. Se scade il tempo, salti a caso.';
      waiting.textContent = progress('scelto', p => walking(p.id));
      others.update();
    },
  };
}

function fallScreen() {
  const title = header('Chi cade?', false);
  const note = h('div.stk-note', { 'aria-live': 'polite' });
  const people = h('div');
  const bridge = drawBridge(view, { falling: true, past: view.totalMs - view.remainingMs, done: quiet => {
    const self = mine();
    const now = self?.end?.jumps === view.rows.length - 1;
    const { picks, broken } = view.rows.at(-1);
    const fell = picks.filter(p => p.plate === broken);
    title.querySelector('h1').textContent = fell.length ? 'Crac!' : 'Lastra vuota';
    note.textContent = self?.end?.fell && now ? `Sei di sotto: −${number(self.bet)} punti` : self && !self.end ? `Sei in piedi: ora vale ×${number(view.pays[view.rows.length - 1])}` : fell.length ? '' : 'Non c\'era sopra nessuno';
    people.replaceChildren(crowd());
    if (!quiet && self && picks.some(p => p.id === self.id)) play(self.end?.fell ? 'wrong' : 'right');
  } });
  return { el: h('section.las-screen', {}, title, note, bridge.el, people), close: bridge.close };
}

function endScreen() {
  const { results } = view;
  if (!results.length) return nobody(cover, 'Il ponte resta intero');
  return { el: h('section.las-screen', {}, header('Com\'è andata', false), h('div.stk-note', {}, myOutcome(results)), outcomes(results)) };
}

// ------------------------------------------------------------------ schermo comune

function tvJump() {
  const walking = p => view.people.some(x => x.id === p.id && !x.end);
  const foot = footer(() => progress('scelto', walking));
  const el = h('section.las-tv', {}, heading(`Salto ${view.rows.length + 1} di ${view.pays.length}`), h('p.tv-lead', {}, 'Scegliete una lastra: una si romperà'), drawBridge(view).el, view.rows.length ? crowd() : null, foot.el);
  squeeze(el);
  return { el, update: foot.update };
}

function tvFall() {
  const people = h('div');
  const foot = footer();
  const bridge = drawBridge(view, { falling: true, past: view.totalMs - view.remainingMs, done: () => { people.replaceChildren(crowd()); requestAnimationFrame(() => squeeze(el)); } });
  const el = h('section.las-tv', {}, heading('Chi cade?'), bridge.el, people, foot.el);
  squeeze(el);
  return { el, update: foot.update, close: bridge.close };
}

function tvEnd() {
  const { results } = view;
  if (!results.length) return nobodyTv('Il ponte resta intero');
  const foot = footer();
  const el = h('section.las-tv', {}, heading('Com\'è andata'), h('div.tv-body', {}, outcomesTv(results)), foot.el);
  squeeze(el, '.tv-body');
  return { el, update: foot.update };
}
