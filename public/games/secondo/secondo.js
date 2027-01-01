import { h } from '/dom.js';
import { act, finalScreen, header, number, progress, roster, score, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { cover } from './cover.js';
import { music } from './music.js';
import { END_MS, sweep } from './reveal.js';

/** Le schermate di Al Secondo. Le regole stanno in src/games/secondo. */
export const secondo = {
  cover,
  music,
  // Un ritmo regolare aiuterebbe a contare.
  quiet: ['PLAY'],
  how: [
    ['timer', 'Escono dei secondi, per esempio 17, e parte un cronometro'],
    ['hidden', 'Dopo 3 secondi sparisce: continua a contare a mente'],
    ['stop', 'Fermalo quando credi che il tempo sia passato. Più sei vicino più punti fai, e conta anche battere gli altri'],
  ],

  nickname: many => (many ? 'Orologi svizzeri' : 'Orologio svizzero'),

  screens: { PLAY: playScreen, RESULT: resultScreen, FINAL: historyScreen },

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({ PLAY: [`Round ${v.round}`, `Conta fino a ${v.target}`] })[v.phase],

  summary: ({ ROUNDS, MIN_SECONDS: a, MAX_SECONDS: b }) => `${ROUNDS} round, ${a === b ? a : `da ${Math.min(a, b)} a ${Math.max(a, b)}`} secondi`,
};

const title = () => `Round ${view.round} di ${view.rounds}`;
/** Secondi e centesimi: 17,04. Per difetto, come un cronometro vero. */
const seconds = ms => {
  const cents = Math.floor(ms / 10);
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;
};
/** Quanto manca o avanza: −1,20 o +0,35. */
const gap = (ms, target) => (ms === target * 1000 ? 'esatto' : `${ms < target * 1000 ? '−' : '+'}${seconds(Math.abs(ms - target * 1000))}`);

/** Le cifre del cronometro, ognuna nella sua casella perché non ballino. */
function digits() {
  const el = h('b.sec-digits');
  let shown = '';
  return {
    el,
    set(text) {
      if (text === shown) return;
      if (text.length !== shown.length) el.replaceChildren(...[...text].map(c => h(c === ',' ? 'i.comma' : 'i')));
      shown = text;
      [...text].forEach((c, k) => { if (el.children[k].textContent !== c) el.children[k].textContent = c; });
    },
  };
}

// ------------------------------------------------------------------ il cronometro

/**
 * Tutto si misura qui, dall'istante in cui il cronometro parte su questo telefono a quello del tocco: la rete non conta. Finché
 * non ci si ferma niente sullo schermo si muove a ritmo, e non si vede chi si è già fermato.
 */
function playScreen() {
  const { round, target, leadMs, visibleMs } = view;
  let start = performance.now() - (view.totalMs - view.remainingMs) + leadMs;
  // Con lo schermo bloccato performance.now() può fermarsi, l'orologio del telefono no: al ritorno si recupera la differenza.
  const wall = () => Date.now() - performance.now();
  let base = wall();
  const resync = () => {
    if (document.hidden) return;
    const lost = wall() - base;
    base += lost;
    if (lost > 100) start -= lost;
  };
  document.addEventListener('visibilitychange', resync);

  const others = roster();
  const watch = digits();
  const display = h('div.sec-watch', {}, watch.el);
  const button = h('button.sec-stop', {
    type: 'button', disabled: true,
    // Conta quando il dito tocca, non quando si alza. click resta per tastiera e lettori di schermo.
    onpointerdown: e => { if (!e.button) halt(e.timeStamp); },
    onclick: e => halt(e.timeStamp),
    oncontextmenu: e => e.preventDefault(),
  }, 'Stop');
  const note = h('p.sec-note', { 'aria-live': 'polite' });
  const waiting = h('p.hint');
  const after = h('div.sec-after', { hidden: true }, waiting, others.el);
  let mine = view.stopped;
  let frame = 0;
  let count = 0;

  const halt = stamp => {
    if (mine !== null) return;
    const now = performance.now();
    // L'istante vero del tocco, se il browser lo dà sullo stesso orologio: la pagina può accorgersene un po' dopo.
    const ms = Math.round((stamp <= now && now - stamp < 1000 ? stamp : now) - start);
    if (ms < visibleMs) return;
    mine = Math.round(ms / 10) * 10;
    cancelAnimationFrame(frame);
    act('stop', { round, ms });
    // Niente suono: chi è vicino capirebbe che qualcuno si è già fermato.
    buzz(60);
    showMine();
  };
  const showMine = () => {
    watch.set(seconds(mine));
    display.className = 'sec-watch back';
    button.disabled = true;
    button.hidden = true;
    note.textContent = mine === target * 1000 ? 'Esatto al centesimo!' : `${seconds(Math.abs(mine - target * 1000))} secondi ${mine < target * 1000 ? 'troppo presto' : 'troppo tardi'}`;
    after.hidden = false;
  };
  const step = () => {
    const ms = performance.now() - start;
    if (ms < 0) {
      const left = Math.ceil(-ms / 1000);
      if (left !== count && left <= 3) play('tick');
      count = left;
      watch.set('0,00');
      note.textContent = left <= 3 ? `Si parte tra ${left}` : 'Preparati';
    } else if (ms < visibleMs) {
      watch.set(seconds(ms));
      note.textContent = 'Segui il ritmo, poi sparisce';
    } else {
      // Continua a correre mentre svanisce: fermarlo sul 3 confonderebbe.
      watch.set(seconds(ms));
      display.classList.add('gone');
      button.disabled = false;
      note.textContent = 'Continua a contare';
      if (ms > visibleMs + 700) return;
    }
    frame = requestAnimationFrame(step);
  };
  // Chi rientra a metà non deve rivedere il cronometro.
  if (mine !== null) showMine();
  else {
    if (performance.now() - start > visibleMs) display.classList.add('gone', 'late');
    step();
  }
  return {
    el: h('section.sec-play', {}, header(title(), false),
      h('div.sec-target', {}, h('p', {}, 'Ferma il cronometro a'), h('strong', {}, String(target)), h('p', {}, 'secondi')),
      display, note, h('div.sec-pad', {}, button), after),
    update() {
      others.update();
      waiting.textContent = progress('fermato il cronometro');
    },
    close() {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resync);
    },
  };
}

// ------------------------------------------------------------------ risultato

/** Il cronometro riparte e ognuno compare quando si era fermato, con la riga del tempo giusto in mezzo; poi si riordina dal più vicino. */
function resultScreen() {
  const { target, results, missing } = view;
  // Da soli non c'è un ordine: i punti sono solo per la vicinanza.
  const split = results[0]?.order > 0;
  const goal = target * 1000;
  const endAt = performance.now() + view.remainingMs;
  const past = () => view.totalMs - (endAt - performance.now());
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reading = sweep(results.map(r => r.ms), goal);
  const watch = digits();
  const display = h('div.sec-watch', {}, watch.el);
  const note = h('div.sec-outcome', { 'aria-live': 'polite' }, h('p', {}, `Bisognava fermarsi a ${target} secondi`));
  const row = (r, ...points) => h(`li${r.mine ? '.sec-own' : ''}${r.place === 0 && points.length ? '.best' : ''}`, {}, points.length ? h('i', {}, `${r.place + 1}º`) : null, who(r.name),
    h('span.sec-time', {}, h('b', {}, seconds(r.ms)), h('small', {}, gap(r.ms, target))), points);
  const line = { ms: goal, el: h('li.sec-line', {}, h('b', {}, `${target},00`)) };
  const steps = [...results.map(r => ({ ...r, el: row(r) })), line].sort((a, b) => a.ms - b.ms);
  const list = h('ol.sec-list', {}, steps.map(s => s.el));
  const follow = steps.length > 8;
  if (follow) display.classList.add('pinned');
  let frame = 0;

  const finish = () => {
    if (display.classList.contains('pinned')) window.scrollTo(0, 0);
    display.classList.remove('pinned');
    watch.set(seconds(goal));
    display.classList.add('landed');
    const mine = results.find(r => r.mine);
    note.replaceChildren(score(mine ? mine.order + mine.close : 0, { none: mine ? 'Niente punti' : 'Non ti sei fermato' }));
    list.replaceChildren(h('li.sec-legend', { hidden: !split }, 'Punti: posto + vicinanza'),
      ...results.map(r => row(r, h('span.sec-points', {}, h('strong', {}, `+${number(r.order + r.close)}`), split ? h('small', {}, `${number(r.order)} + ${number(r.close)}`) : null))),
      ...(missing.length ? [h('li.sec-missing', {}, 'Senza stop: ', missing.map(who))] : []));
    list.classList.add('ranked');
  };
  const step = () => {
    const now = reading(past());
    watch.set(seconds(now));
    for (const s of steps) {
      if (now < s.ms || s.el.classList.contains('in')) continue;
      s.el.classList.add('in');
      play(s === line ? 'hit' : 'pop');
      if (s === line) display.classList.add('passed');
      // In tanti la lista non sta sullo schermo: la si segue, col cronometro fermo in cima.
      if (follow) s.el.scrollIntoView({ block: 'nearest' });
    }
    frame = requestAnimationFrame(step);
  };
  const left = still ? 0 : END_MS + 400 - past();
  if (left > 0) step();
  // Si chiude col timer e non coi fotogrammi, che in secondo piano non arrivano.
  const stop = setTimeout(() => {
    cancelAnimationFrame(frame);
    finish();
    if (left > 0) {
      buzz(120);
      if (results.some(r => r.mine && r.place === 0)) play('right');
    }
  }, Math.max(0, left));
  return {
    el: h('section.sec-result', {}, header(title(), false), display, note, list),
    close() { cancelAnimationFrame(frame); clearTimeout(stop); },
  };
}

// ------------------------------------------------------------------ classifica

function historyScreen() {
  const rounds = view.history.filter(r => r.best.length);
  return finalScreen(rounds.length ? h('details.facts', {}, h('summary', {}, 'I più precisi, round per round'), h('ul', {}, rounds.map(({ target, best }) =>
      h('li.sec-round', {}, h('b', {}, `${target} s`), best.map(({ name, ms }) => h('span', {}, who(name), ' ', seconds(ms))))))) : null);
}
