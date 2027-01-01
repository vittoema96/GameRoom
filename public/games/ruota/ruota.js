import { h } from '/dom.js';
import { act, confirmBar, header, me, number, progress, roster, screen, tint, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { cover } from './cover.js';
import { finale, music } from './music.js';
import { facing, LANDED_MS, turned } from './spin.js';
import { dot, drawWheel, kind, slotAt, times, token } from './wheel.js';

/** Le schermate della ruota finale. Le regole stanno in src/games/ruota. */
export const ruota = {
  cover,
  music,
  finale,
  // Mentre gira si sentono solo gli scatti.
  quiet: ['SPIN'],
  how: [
    ['hidden', 'Punta in segreto fino a un quarto dei punti del primo, oppure salta'],
    ['dice', 'Metti il segnalino attorno alla ruota: un giro solo, uguale per tutti'],
    ['up', 'La puntata si moltiplica per quello che ti capita: da ×0 a ×3'],
    ['trash', 'Occhio allo spicchio nero: è la bancarotta, e azzera tutti i tuoi punti della serata'],
  ],

  nickname: () => 'Fortuna sfacciata',

  screens: { BET: betScreen, PLACE: placeScreen, SPIN: spinScreen },

  key: v => v.phase,

  announce: v => ({
    BET: ['Quanto rischi?', 'I punti sono quelli veri'],
    PLACE: ['Puntate scoperte', 'Ora i segnalini'],
    SPIN: v.results?.length ? ['Si gira!', 'O la va o la spacca'] : undefined,
  })[v.phase],
};

/** Di quanto si muove la puntata. */
const STEP = 50;
const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${number(Math.abs(n))}`;

// ------------------------------------------------------------------ le puntate

function betScreen() {
  const { totals, cap, floor } = view;
  const broke = cap === 0;
  const all = cap === totals.find(r => r.id === view.me).points;
  let bet = view.bet || Math.max(floor, Math.round(cap / 2 / STEP) * STEP);
  const place = row => totals.findIndex(r => r.points === row.points) + 1;
  const list = h('ol.ruo-totals', { 'aria-label': 'Classifica fin qui' }, totals.map(r =>
    h(`li${r.id === view.me ? '.ruo-own' : ''}`, {}, h('i', {}, String(place(r))), who(r.name), h('b', {}, number(r.points)))));

  const amount = h('output.ruo-amount');
  // L'ultimo scatto è tutto quello che si può, anche se non è un multiplo di STEP.
  const last = Math.ceil(cap / STEP);
  const slider = h('input.ruo-slider', { type: 'range', min: 1, max: Math.max(1, last), step: 1, 'aria-label': 'Quanto punti', oninput: () => set(Math.min(cap, slider.value * STEP)) });
  const set = next => {
    bet = Math.max(floor, Math.min(cap, next));
    slider.value = Math.ceil(bet / STEP);
    slider.setAttribute('aria-valuetext', `${number(bet)} punti`);
    amount.textContent = number(bet);
  };
  const quick = (text, points) => h('button.small', { type: 'button', onclick: () => set(points) }, text);
  const picker = h('div.ruo-picker', {}, amount, slider, h('div.ruo-quick', {},
    quick('Poco', Math.round(cap / 5 / STEP) * STEP), quick('Metà', Math.round(cap / 2 / STEP) * STEP), quick(all ? 'Tutto' : 'Massimo', cap)));
  const chosen = h('p.ruo-chosen', { 'aria-live': 'polite' });
  const bar = confirmBar('Punta', () => act('bet', { points: bet }), () => act('rethink'),
    { verb: 'deciso', extras: h('button.second', { type: 'button', onclick: () => act('bet', { points: 0 }) }, 'Salto') });
  const waiting = h('p.hint');
  set(bet);
  return {
    el: h('section.ruo-bet', {}, header('Quanto rischi?', !broke), h('p.ruo-note', {}, broke ? 'La classifica fin qui. Le puntate restano segrete finché non hanno deciso tutti.'
      : `Punti in segreto, al massimo ${number(cap)}: ${all ? 'tutto quello che hai' : 'un quarto dei punti di chi è in testa'}.`), list,
      h('div.ruo-desk', {}, broke ? [h('p.ruo-chosen', {}, 'Non hai punti da rischiare: questo giro lo guardi.'), waiting] : [picker, chosen, bar.el])),
    update() {
      const { done } = me();
      picker.hidden = done || screen?.expired;
      chosen.textContent = done ? (view.bet ? `Hai puntato ${number(view.bet)}` : 'Salti il turno') : screen?.expired ? 'Senza una puntata si salta' : 'Se scade il tempo, salti.';
      waiting.textContent = progress('deciso');
      bar.update(done);
    },
  };
}

// ------------------------------------------------------------------ i segnalini

function placeScreen() {
  const { slots } = view;
  const mine = view.bets.find(b => b.id === view.me);
  const wheel = drawWheel(view.slices, view.turnSize);
  const dots = wheel.querySelector('.dots');
  const tokens = wheel.querySelector('.tokens');
  const status = h('p.ruo-note', { 'aria-live': 'polite' });
  const waiting = h('p.hint');
  const others = roster(p => view.bets.some(b => b.id === p.id));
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

function spinScreen() {
  const { results, turn, slices, slots, turnSize } = view;
  if (!results.length) {
    return { el: h('section.ruo-spin', {}, header('Nessuno rischia', false), h('div.ruo-empty', {}, cover(), h('h2', {}, 'Avete saltato tutti'), h('p', {}, 'La ruota resta ferma e la classifica non cambia.'))) };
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
  wheel.querySelector('.tokens').append(...results.map(r => token({ ...r, slots, mine: r === watched, paint: tint })));
  const title = header('La ruota gira', false);
  const outcome = h('div.ruo-outcome', { 'aria-live': 'polite' }, h('p', {}, mine ? `Hai puntato ${number(mine.bet)}` : ['Al centro, la sorte di ', who(watched.name)]));
  const list = h('ol.ruo-results', { hidden: true }, results.map(r => h(`li${r.id === view.me ? '.ruo-own' : ''}`, {}, who(r.name),
    h(`b.ruo-times.${kind(slices[r.slice].value)}`, {}, times(slices[r.slice].value)), h('span', {}, h('strong', {}, signed(r.gain)), h('small', {}, `puntati ${number(r.bet)}`)))));
  let slice = null;
  let ticked = 0;
  const turnTo = (amount, quiet) => {
    disc.setAttribute('transform', `rotate(${((amount % turnSize) * 360) / turnSize} 180 180)`);
    const next = facing(view, watched.slot, amount);
    if (next === slice) return;
    slice = next;
    const { value } = slices[slice];
    now.textContent = value === null ? '☠' : times(value);
    hub.setAttribute('class', `hub ${kind(value)}`);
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
    return [h('p', {}, 'Hai saltato: i tuoi punti non cambiano')];
  };
  const finish = quiet => {
    turnTo(turn, true);
    wheel.classList.add('landed');
    title.querySelector('h1').textContent = 'La ruota si è fermata';
    outcome.replaceChildren(...text());
    list.hidden = false;
    if (quiet) return;
    play(mine?.gain > 0 ? 'right' : mine?.gain < 0 ? 'wrong' : 'hit');
    buzz(mine && slices[mine.slice].value === null ? [300, 100, 300, 100, 600] : 120);
  };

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
    el: h('section.ruo-spin', {}, title, wheel, outcome, list),
    close() { cancelAnimationFrame(frame); clearTimeout(stop); },
  };
}
