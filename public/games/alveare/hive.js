import { h } from '/dom.js';
import { number, tint, view, who } from '/room.js';
import { play } from '/sound.js';

/** L'alveare e la rivelazione, uguali sui telefoni e sullo schermo comune. */

export const title = () => `Domanda ${view.round} di ${view.rounds}`;
export const card = () => h('p.hive-card', {}, view.text);

/** Chi sono i Fuchi in questo momento, o niente. */
export const droneList = () => (view.drones.length ? h('p.hive-drones', {}, h('b', {}, view.drones.length > 1 ? 'Fuchi' : 'Fuco'), view.drones.map(who)) : null);

/** I momenti della rivelazione: escono i Fuchi, si scoprono gli altri gruppi e per ultimo l'alveare. Sta tutto dentro COUNT_MS. */
const OUT_MS = 1700;
const OTHERS_MS = 3100;
const ROLL_MS = 4400;
const HIVE_MS = 5700;

/** Righe alternate di celle, una più corta dell'altra: quante ne servono per n. */
function rows(n) {
  let wide = 2;
  while (wide * 2 - 1 < n && wide < 7) wide++;
  const sizes = [];
  for (let left = n; left > 0;) {
    const size = Math.min(left, sizes.length % 2 ? wide - 1 : wide);
    sizes.push(size);
    left -= size;
  }
  return sizes;
}

/** Una cella per risposta, con l'iniziale e il colore di chi l'ha scritta. Le uguali stanno vicine. */
function comb() {
  const cells = view.groups.flatMap(g => g.members.map(m => ({ el: tint(h('i', {}, m.name[0].toUpperCase()), m.name), out: view.loners.includes(m.name), hive: g.hive })));
  cells.forEach(({ el }, k) => { el.style.setProperty('--k', k); });
  let from = 0;
  const el = h('div.hive-comb', { 'aria-hidden': 'true' }, rows(cells.length).map(size => h('div', {}, cells.slice(from, from += size).map(c => c.el))));
  return { el, cells };
}

const person = ({ name, said, drone }) => h('span.hive-person', {}, who(name), said ? h('small', {}, `«${said}»`) : null, drone ? h('small.hive-half', {}, 'Fuco: metà punti') : null);
const size = n => (n === 1 ? '1 risposta' : `${n} risposte`);

/** L'alveare con i gruppi sotto. show(livello) scopre fin lì: 1 i Fuchi, 2 gli altri gruppi, 3 tutto. */
function board() {
  const { groups, loners, missing, stake } = view;
  const hives = groups.filter(g => g.hive);
  const agree = hives.length > 0;
  const { el: top, cells } = comb();
  const winners = hives.map(g => h('li.hive-group.hive-win', {}, h('p', {}, h('b', {}, g.label), h('small', {}, size(g.members.length))), h('div', {}, g.members.map(person)), h('strong', {}, `+${number(stake)} a testa`)));
  const others = groups.filter(g => !g.hive && (g.members.length > 1 || !agree))
    .map(g => h('li.hive-group', {}, h('p', {}, h('b', {}, g.label), h('small', {}, size(g.members.length))), h('div', {}, g.members.map(m => person({ ...m, drone: false })))));
  const alone = groups.filter(g => agree && g.members.length === 1);
  const out = loners.length ? h('li.hive-group.hive-out', {}, h('p', {}, h('b', {}, loners.length > 1 ? 'Fuchi, fuori dall\'alveare' : 'Fuco, fuori dall\'alveare')),
    h('div', {}, alone.map(g => h('span.hive-person', {}, who(g.members[0].name), h('small', {}, g.members[0].said ?? g.label))),
      missing.map(name => h('span.hive-person', {}, who(name), h('small', {}, 'nessuna risposta'))))) : null;
  const silent = !agree && missing.length ? h('li.hive-group', {}, h('p', {}, h('b', {}, 'Senza risposta')), h('div', {}, missing.map(name => h('span.hive-person', {}, who(name))))) : null;
  const list = h('ul.hive-groups', {}, winners, others, silent, out);
  return {
    top, list, agree,
    show(level) {
      cells.forEach(({ el, out: gone, hive }) => {
        el.classList.toggle('gone', gone && level >= 1);
        el.classList.toggle('open', (hive && level >= 3) || (!hive && !gone && level >= 2));
        el.classList.toggle('gold', hive && level >= 3);
      });
      out?.classList.toggle('covered', level < 1);
      for (const li of [...others, silent].filter(Boolean)) li.classList.toggle('covered', level < 2);
      for (const li of winners) li.classList.toggle('covered', level < 3);
    },
  };
}

/** La rivelazione a tempo. Chi rientra a metà vede subito quello che è già successo, senza suoni. done() alla fine e a ogni unione dell'host. */
export function reveal({ note, done = () => {} }) {
  const top = h('div');
  const list = h('div');
  const signature = () => JSON.stringify(view.groups);
  const past = view.totalMs - view.remainingMs;
  let shown = '';
  let level = 0;
  let now;
  const build = () => {
    shown = signature();
    now = board();
    // Dopo un'unione l'alveare cambia e basta: le celle non tornano a volare.
    now.top.classList.toggle('settled', level === 3);
    top.replaceChildren(now.top);
    list.replaceChildren(now.list);
    now.show(level);
  };
  const reach = next => {
    level = next;
    now.show(level);
    if (level === 3) done();
  };
  build();
  const { loners, groups } = view;
  const others = now.agree && groups.some(g => !g.hive && g.members.length > 1);
  if (!loners.length) now.show(0);
  note.textContent = 'Che cosa pensa l\'alveare?';
  const steps = [
    [OUT_MS, () => reach(1), loners.length ? 'wrong' : null],
    [OTHERS_MS, () => reach(now.agree ? 2 : 1), others ? 'pop' : null],
    [ROLL_MS, () => {}, 'roll'],
    [HIVE_MS, () => reach(3), now.agree ? 'right' : 'hit'],
  ];
  const timers = [];
  for (const [ms, run, sound] of steps) {
    if (past >= ms) run();
    else timers.push(setTimeout(() => { run(); if (sound) play(sound); }, ms - past));
  }
  return {
    top, list,
    update() {
      if (signature() === shown) return;
      build();
      if (level === 3) { done(); play('pop'); }
    },
    close: () => timers.forEach(clearTimeout),
  };
}
