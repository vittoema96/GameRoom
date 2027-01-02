import { h } from '/dom.js';
import { act, header, me, number, progress, roster, screen, tint, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { betScreen, betTv, nobody, nobodyTv, outcomes, outcomesTv, signed } from '/stakes.js';
import { footer, heading, squeeze, table } from '/tv-parts.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';
import { facing, LANDED_MS, turned } from './spin.js';
import { dot, drawWheel, kind, slotAt, times, token } from './wheel.js';

/** Le schermate della ruota finale. Le regole stanno in src/games/ruota. */
export const ruota = {
  cover,
  timer,
  music,
  finale,
  // Mentre gira si sentono solo gli scatti.
  quiet: ['SPIN'],
  how,

  nickname: () => 'Fortuna sfacciata',

  screens: { BET: () => betScreen({ scene: drawWheel(view.slices, view.turnSize), ends: bet => [['Con ×3', view.points + bet * 2], ['Con ×0', view.points - bet], ['Col nero', 0]] }), PLACE: placeScreen, SPIN: () => spinScreen() },
  tv: { BET: () => betTv(h('div.ruo-tv-wheel', {}, drawWheel(view.slices, view.turnSize))), PLACE: tvPlace, SPIN: () => spinScreen(true) },

  key: v => v.phase,

  announce: v => ({
    BET: ['Quanto rischi?', 'I punti sono quelli veri'],
    PLACE: ['Puntate scoperte', 'Ora i segnalini'],
    SPIN: v.results?.length ? ['Si gira!', 'O la va o la spacca'] : undefined,
  })[v.phase],
};

// ------------------------------------------------------------------ i segnalini

function placeScreen() {
  const { slots } = view;
  const mine = view.bets.find(b => b.id === view.me);
  const wheel = drawWheel(view.slices, view.turnSize);
  const dots = wheel.querySelector('.dots');
  const tokens = wheel.querySelector('.tokens');
  const status = h('p.stk-note', { 'aria-live': 'polite' });
  const waiting = h('p.hint');
  const others = roster(p => view.bets.some(b => b.id === p.id), '', () => '');
  const bets = h('ul.ruo-bets', { 'aria-label': 'Le puntate' }, view.bets.map(b => h('li', {}, who(b.name), h('b', {}, number(b.bet)))));
  /** Il posto appena toccato si vede subito, senza aspettare il server. */
  let wanted = null;

  const put = slot => {
    if (screen.expired || view.bets.some(b => b.slot === slot && b.id !== view.me)) return;
    wanted = slot;
    paint();
    buzz(20);
    act('place', { slot }).then(() => { wanted = null; if (screen?.el === el) paint(); });
  };
  if (mine) {
    wheel.classList.add('open');
    // Col dito non serve il bordo di chi usa la tastiera.
    wheel.addEventListener('mousedown', e => e.preventDefault());
    wheel.addEventListener('click', e => {
      const near = slotAt(e, wheel, slots);
      const free = slot => !view.bets.some(b => b.slot === slot && b.id !== view.me);
      // Il più vicino tra quelli liberi.
      for (let k = 0; k < slots; k++) {
        const slot = (near + Math.ceil(k / 2) * (k % 2 ? 1 : -1) + slots) % slots;
        if (free(slot)) { put(slot); return; }
      }
    });
    // Con la tastiera il segnalino si sposta con le frecce.
    wheel.removeAttribute('aria-hidden');
    wheel.setAttribute('role', 'button');
    wheel.setAttribute('tabindex', '0');
    wheel.setAttribute('aria-label', 'Ruota: tocca il bordo, o usa le frecce, per mettere il segnalino');
    wheel.addEventListener('keydown', e => {
      const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Enter: 0, ' ': 0 }[e.key];
      if (delta === undefined) return;
      e.preventDefault();
      const taken = new Set(view.bets.filter(b => b.id !== view.me).map(b => b.slot));
      let slot = view.bets.find(b => b.id === view.me).slot ?? slots - Math.abs(delta);
      do slot = (slot + (delta || 1) + slots) % slots; while (taken.has(slot));
      put(slot);
    });
  }
  const paint = () => {
    const placed = view.bets.map(b => (b.id === view.me && wanted !== null ? { ...b, slot: wanted } : b)).filter(b => b.slot !== null);
    const taken = new Set(placed.map(b => b.slot));
    dots.replaceChildren(...(mine ? Array.from({ length: slots }, (_, k) => k).filter(k => !taken.has(k)).map(k => dot(k, slots)) : []));
    tokens.replaceChildren(...placed.map(b => token({ ...b, slots, mine: b.id === view.me, paint: tint })));
  };
  const el = h('section.ruo-place', {}, header(mine ? 'Metti il segnalino' : 'Le puntate', !!mine),
    status, wheel, bets, waiting, others.el);
  return {
    el,
    update() {
      const { done } = me();
      paint();
      status.textContent = mine ? (done ? 'Finché non sono pronti tutti puoi spostarlo.' : 'Tocca il bordo della ruota, dove ti ispira.')
        : 'Questo giro lo guardi: chi rischia sta mettendo il segnalino.';
      waiting.textContent = progress('messo il segnalino', p => view.bets.some(b => b.id === p.id));
      others.update();
    },
  };
}

// ------------------------------------------------------------------ il giro

/** Uguale sui telefoni e, con tv, sullo schermo comune: lì non c'è una sorte propria. */
function spinScreen(tv = false) {
  const { results, turn, slices, slots, turnSize } = view;
  if (!results.length) {
    return tv ? nobodyTv('La ruota resta ferma') : nobody(cover, 'La ruota resta ferma');
  }
  const endAt = performance.now() + view.remainingMs;
  const past = () => view.totalMs - (endAt - performance.now());
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mine = results.find(r => r.id === view.me);
  /** Il segnalino da seguire: il proprio, o quello di chi rischia di più. results è in ordine di guadagno: il primo svelerebbe il finale. */
  const watched = mine ?? [...results].sort((a, b) => b.bet - a.bet || a.slot - b.slot)[0];

  const wheel = drawWheel(slices, turnSize);
  const disc = wheel.querySelector('.disc');
  const now = wheel.querySelector('.now');
  const hub = wheel.querySelector('.hub');
  wheel.querySelector('.tokens').append(...results.map(r => token({ ...r, slots, mine: !tv && r === watched, paint: tint })));
  // Sullo schermo di tutti il centro non segue nessuno.
  if (tv) now.textContent = '';
  const title = tv ? heading('La ruota gira') : header('La ruota gira', false);
  const outcome = h('div.ruo-outcome', { 'aria-live': 'polite' }, h('p', {}, mine ? `Hai puntato ${number(mine.bet)}` : tv ? null : ['Al centro, la sorte di ', who(watched.name)]));
  const list = (tv ? outcomesTv : outcomes)(results, r => h(`b.ruo-times.${kind(slices[r.slice].value)}`, {}, times(slices[r.slice].value)));
  list.hidden = true;
  let slice = null;
  let ticked = 0;
  const turnTo = (amount, quiet) => {
    disc.setAttribute('transform', `rotate(${((amount % turnSize) * 360) / turnSize} 180 180)`);
    const next = facing(view, watched.slot, amount);
    if (next === slice) return;
    slice = next;
    const { value } = slices[slice];
    if (!tv) {
      now.textContent = value === null ? '☠' : times(value);
      hub.setAttribute('class', `hub ${kind(value)}`);
    }
    const at = performance.now();
    // All'inizio gli spicchi passano troppo in fretta per sentirli tutti.
    if (!quiet && at - ticked > 60) { ticked = at; play('notch'); }
  };

  const text = () => {
    if (mine) {
      const { value } = slices[mine.slice];
      if (value === null) return [h('h2', {}, 'Bancarotta!'), h('p', {}, `Hai perso tutto: ${signed(mine.gain)} punti`)];
      return [h(`p.gain${mine.gain > 0 ? '' : '.none'}`, {}, mine.gain ? `${signed(mine.gain)} punti` : 'Pari: ti riprendi la puntata')];
    }
    return [h('p', {}, 'Non hai puntato: i tuoi punti non cambiano')];
  };
  const finish = quiet => {
    turnTo(turn, true);
    wheel.classList.add('landed');
    title.querySelector('h1').textContent = 'La ruota si è fermata';
    outcome.replaceChildren(...(tv ? [] : text()));
    list.hidden = false;
    body.classList.add('tv-sides');
    if (tv) squeeze(el, '.tv-body');
    if (quiet) return;
    play(mine?.gain > 0 ? 'right' : mine?.gain < 0 ? 'wrong' : 'hit');
    buzz(mine && slices[mine.slice].value === null ? [300, 100, 300, 100, 600] : 120);
  };

  const body = h('div.tv-body', {}, h('div.ruo-tv-wheel', {}, wheel, outcome), list);
  const foot = tv ? footer() : null;
  const el = tv ? h('section.ruo-tv', {}, title, body, foot.el) : h('section.ruo-spin', {}, title, wheel, outcome, list);
  let frame = 0;
  const left = still ? 0 : LANDED_MS - past();
  const step = () => {
    turnTo(turned(past(), turn, turnSize), past() < 0);
    frame = requestAnimationFrame(step);
  };
  if (left > 0) step();
  // Si chiude col timer e non coi fotogrammi, che in secondo piano non arrivano.
  const stop = setTimeout(() => {
    cancelAnimationFrame(frame);
    finish(left <= 0);
  }, Math.max(0, left));
  return {
    el,
    update: foot?.update,
    close() { cancelAnimationFrame(frame); clearTimeout(stop); },
  };
}

// ------------------------------------------------------------------ schermo comune

function tvPlace() {
  const { slots } = view;
  const wheel = drawWheel(view.slices, view.turnSize);
  const foot = footer(() => progress('messo il segnalino', p => view.bets.some(b => b.id === p.id)));
  const el = h('section.ruo-tv', {}, heading('Dove mettete il segnalino?'), h('div.tv-body.tv-sides', {}, h('div.ruo-tv-wheel', {}, wheel),
    table(view.bets.map(b => ({ name: b.name, points: number(b.bet) })))), foot.el);
  squeeze(el, '.tv-body');
  return {
    el,
    update() {
      wheel.querySelector('.tokens').replaceChildren(...view.bets.filter(b => b.slot !== null).map(b => token({ ...b, slots, mine: false, paint: tint })));
      foot.update();
    },
  };
}
