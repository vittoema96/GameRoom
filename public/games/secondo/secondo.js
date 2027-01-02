import { h } from '/dom.js';
import { act, finalScreen, header, number, parts, progress, roster, score, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { absent, footer, heading, squeeze } from '/tv-parts.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { music } from './music.js';
import { timer } from './timer.js';
import { END_MS, sweep } from './reveal.js';

/** Le schermate di Al Secondo. Le regole stanno in src/games/secondo. */
export const secondo = {
  cover,
  timer,
  music,
  // Un ritmo regolare aiuterebbe a contare.
  quiet: ['PLAY'],
  how,

  nickname: many => (many ? 'Orologi svizzeri' : 'Orologio svizzero'),

  screens: { PLAY: playScreen, RESULT: () => resultScreen(), FINAL: historyScreen },
  tv: { PLAY: tvPlay, RESULT: () => resultScreen(true) },

  key: v => [v.phase, v.round].join('/'),

  announce: v => (v.phase === 'PLAY' ? [`Round ${v.round}`, v.goals.length > 1 ? `${v.goals.length} tempi da indovinare` : `Conta fino a ${plain(v.goals[0])}`] : undefined),

  summary: ({ ROUNDS, STOPS, MIN_SECONDS: a, MAX_SECONDS: b }) => `${ROUNDS} round${STOPS > 1 ? `, fino a ${STOPS} tempi` : ''}, ${a === b ? a : `da ${Math.min(a, b)} a ${Math.max(a, b)}`} secondi`,
};

const title = () => `Round ${view.round} di ${view.rounds}`;
/** Secondi e centesimi: 17,04. Per difetto, come un cronometro vero. */
const seconds = ms => {
  const cents = Math.floor(ms / 10);
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;
};
/** Un tempo da indovinare, senza zeri di troppo: 15, 9,5 o 13,25. */
const plain = ms => (ms / 1000).toLocaleString('it-IT');
/** Quanto manca o avanza: −1,20 o +0,35. */
const gap = (ms, goal) => (ms === goal ? 'esatto' : `${ms < goal ? '−' : '+'}${seconds(Math.abs(ms - goal))}`);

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

const DOUBLE_MS = 400;

/**
 * Tutto si misura qui, dall'istante in cui il cronometro parte su questo telefono a quello del tocco: la rete non conta. Il
 * cronometro parte una volta sola, e ogni tocco vale per il tempo che viene dopo. Finché non si sono fermati tutti i tempi niente sullo
 * schermo si muove a ritmo, non si vede chi ha già finito, e non si sa com'è andata.
 */
function playScreen() {
  const { round, goals, leadMs, visibleMs } = view;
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

  const others = roster(undefined, '', () => '');
  const watch = digits();
  const display = h('div.sec-watch', {}, watch.el);
  const button = h('button.sec-stop', {
    type: 'button', disabled: true,
    // Conta quando il dito tocca, non quando si alza. click resta per tastiera e lettori di schermo.
    onpointerdown: e => { if (!e.button) { touched = true; halt(e.timeStamp); } },
    onclick: e => { if (!touched) halt(e.timeStamp); touched = false; },
    oncontextmenu: e => e.preventDefault(),
  }, 'Stop');
  const note = h('p.sec-note', { 'aria-live': 'polite' });
  const waiting = h('p.hint');
  const after = h('div.sec-after', { hidden: true }, waiting, others.el);
  const cells = goals.map(goal => ({ goal, did: h('small'), el: h('li', {}, h('strong', {}, plain(goal))) }));
  for (const { el, did } of cells) el.append(did);
  const sheet = h(`ol.sec-goals.of${goals.length}`, {}, cells.map(c => c.el));
  const mine = [...view.stopped];
  const finished = () => mine.length === goals.length;
  /** Il clic che segue un tocco non è un altro tocco. */
  let touched = false;
  let frame = 0;
  let count = 0;

  const halt = stamp => {
    if (finished()) return;
    const now = performance.now();
    // L'istante vero del tocco, se il browser lo dà sullo stesso orologio: la pagina può accorgersene un po' dopo.
    const ms = Math.round((stamp <= now && now - stamp < 1000 ? stamp : now) - start);
    // Due tocchi così vicini sono un doppio tocco per sbaglio.
    if (ms < visibleMs || ms - (mine.at(-1) ?? 0) < DOUBLE_MS) return;
    act('stop', { round, index: mine.length, ms });
    mine.push(Math.round(ms / 10) * 10);
    // Niente suono: chi è vicino capirebbe che qualcuno si è già fermato.
    buzz(60);
    if (finished()) showMine();
    else paintGoals();
  };
  /** Quale tempo tocca adesso. Quelli già fermati hanno solo la spunta. */
  const paintGoals = () => cells.forEach(({ el, did }, k) => {
    el.classList.toggle('now', k === mine.length);
    el.classList.toggle('did', k < mine.length);
    did.textContent = k < mine.length ? 'fatto' : goals.length > 1 ? `${k + 1}º Stop` : '';
  });
  const showMine = () => {
    cancelAnimationFrame(frame);
    paintGoals();
    cells.forEach(({ goal, el, did }, k) => { el.className = 'ended'; did.textContent = goals.length > 1 ? gap(mine[k], goal) : ''; });
    watch.set(seconds(mine.at(-1)));
    display.className = 'sec-watch back';
    button.disabled = true;
    button.hidden = true;
    const miss = goals.reduce((sum, goal, k) => sum + Math.abs(mine[k] - goal), 0);
    note.textContent = !miss ? 'Esatto al centesimo!' : goals.length > 1 ? `${seconds(miss)} secondi di errore in tutto`
      : `${seconds(miss)} secondi ${mine[0] < goals[0] ? 'troppo presto' : 'troppo tardi'}`;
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
  paintGoals();
  if (finished()) showMine();
  else {
    if (performance.now() - start > visibleMs) display.classList.add('gone', 'late');
    step();
  }
  return {
    el: h('section.sec-play', {}, header(title(), false),
      h('div.sec-target', {}, h('p', {}, goals.length > 1 ? `Premi Stop ${goals.length} volte` : 'Ferma il cronometro a'), sheet, h('p', {}, 'secondi')),
      display, note, h('div.sec-pad', {}, button), after),
    update() {
      others.update();
      waiting.textContent = progress('finito');
    },
    close() {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resync);
    },
  };
}

// ------------------------------------------------------------------ risultato

/**
 * Il cronometro riparte: a ogni tempo giusto si accende la sua casella in cima, e gli stop di ognuno compaiono quando li aveva fatti. Poi le
 * righe si riordinano dall'errore più piccolo. Con tv è per lo schermo comune.
 */
function resultScreen(tv = false) {
  const { goals, results, missing } = view;
  // Da soli non c'è un ordine: i punti sono solo per la vicinanza.
  const split = results[0]?.order > 0;
  const many = goals.length > 1;
  const endAt = performance.now() + view.remainingMs;
  const past = () => view.totalMs - (endAt - performance.now());
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reading = sweep(results.flatMap(r => r.times), goals);
  const watch = digits();
  const display = h('div.sec-watch', {}, watch.el);
  const note = h('div.sec-outcome', { 'aria-live': 'polite' }, h('p', {}, many ? 'Bisognava fermarsi a questi tempi' : 'Bisognava fermarsi qui'));
  const heads = goals.map(goal => ({ ms: goal, el: h('li', {}, h('strong', {}, plain(goal))) }));
  const sheet = h(`ol.sec-goals.of${goals.length}`, {}, heads.map(x => x.el));
  const steps = [...heads];
  const cells = (r, hidden) => h('ol.sec-times', {}, goals.map((goal, k) => {
    const ms = r.times[k];
    const el = h('li', {}, ms === undefined ? '—' : [h('b', {}, seconds(ms)), h('small', {}, gap(ms, goal))]);
    if (hidden && ms !== undefined) { el.classList.add('wait'); steps.push({ ms, el }); }
    return el;
  }));
  const row = (r, miss = null, points = null, most = 0) => h(`li${r.mine ? '.sec-own' : ''}${r.place === 0 && points ? '.best' : ''}`, {},
    h('div.sec-head', {}, points ? h('i', {}, `${r.place + 1}º`) : null, who(r.name), miss, points), cells(r, !points),
    points && split ? parts([['vicinanza', r.close], ['podio', r.order]], most) : null);
  // La propria riga per prima: le altre, in tanti, non stanno tutte sullo schermo.
  const list = h(`ol.sec-list${results.length > 8 ? '.many' : ''}`, {}, [...results].sort((a, b) => b.mine - a.mine || a.name.localeCompare(b.name)).map(r => row(r)));
  let frame = 0;

  const finish = () => {
    display.hidden = true;
    for (const x of heads) x.el.classList.add('now');
    const mine = results.find(r => r.mine);
    note.replaceChildren(tv ? absent('Senza stop: ', missing) ?? '' : score(mine ? mine.order + mine.close : 0, { none: mine ? 'Niente punti' : 'Non ti sei fermato' }));
    const most = Math.max(...results.map(r => r.order + r.close));
    list.replaceChildren(...results.map(r => row(r, many ? h('span.sec-miss', {}, `errore ${seconds(r.miss)}`) : null,
        h('span.sec-points', {}, h('strong', {}, `+${number(r.order + r.close)}`)), most)),
      ...(missing.length && !tv ? [h('li.sec-missing', {}, 'Senza stop: ', missing.map(who))] : []));
    if (tv) squeeze(el, '.sec-tv-body');
  };
  const foot = tv ? footer(undefined, false) : null;
  const el = tv ? h('section.sec-tv', {}, heading(title()), h('div.sec-tv-top', {}, display, sheet), note, h('div.sec-tv-body', {}, list), foot.el)
    : h('section.sec-result', {}, header(title(), false), display, sheet, note, list);
  if (tv) squeeze(el, '.sec-tv-body');
  const step = () => {
    const now = reading(past());
    watch.set(seconds(now));
    for (const s of steps) {
      if (now < s.ms || s.seen) continue;
      s.seen = true;
      const head = heads.includes(s);
      s.el.classList.add(head ? 'now' : 'in');
      play(head ? 'hit' : 'pop');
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
    el,
    update: foot?.update,
    close() { cancelAnimationFrame(frame); clearTimeout(stop); },
  };
}

// ------------------------------------------------------------------ schermo comune

/** I tempi da indovinare e nient'altro: niente che si muova o dica quanto è passato, né chi ha già finito. */
function tvPlay() {
  const { goals } = view;
  const foot = footer();
  const el = h('section.sec-tv', {}, heading(title()), h('div.sec-tv-goals', {}, h('p', {}, goals.length > 1 ? `Premete Stop ${goals.length} volte` : 'Fermate il cronometro a'),
    h(`ol.sec-goals.of${goals.length}`, {}, goals.map(goal => h('li', {}, h('strong', {}, plain(goal))))), h('p', {}, 'secondi'), h('p.sec-tv-say', {}, 'Si conta a mente, guardando il telefono')), foot.el);
  squeeze(el);
  return { el, update: foot.update };
}

// ------------------------------------------------------------------ classifica

function historyScreen() {
  const rounds = view.history.filter(r => r.best.length);
  return finalScreen(rounds.length ? h('details.facts', {}, h('summary', {}, 'I più precisi, round per round'), h('ul', {}, rounds.map(({ goals, best }) =>
      h('li.sec-round', {}, h('b', {}, goals.map(plain).join(' · ')), best.map(({ name, miss }) => h('span', {}, who(name), miss ? ` errore ${seconds(miss)}` : ' esatto')))))) : null);
}
