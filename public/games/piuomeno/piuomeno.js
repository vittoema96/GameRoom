import { icon } from '/art.js';
import { h } from '/dom.js';
import { clamp, HOLDS, LAND_MS, needle } from '/needle.js';
import { act, draftSaver, finalScreen, header, number, progress, roster, score, screen, toast, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';
import { tv } from './tv.js';

/** Le schermate di Più o Meno. Le regole stanno in src/games/piuomeno. */
export const piuomeno = {
  cover,
  timer,
  music,
  finale,
  // Il tempo lo vede solo chi deve rispondere, ma la musica è la stessa per tutti.
  tense: ['PICK', 'GUESS'],
  how,

  nickname: many => (many ? 'Istituti di sondaggi viventi' : 'Istituto di sondaggi vivente'),

  screens: {
    PICK: () => (mine() ? pickScreen() : waitScreen()),
    GUESS: () => (mine() ? watchScreen() : betScreen()),
    RESULT: resultScreen,
    FINAL: () => finalScreen(),
  },
  tv,

  key: v => [v.phase, v.turn].join('/'),

  /** Il cartello non copre il turno di chi sceglie: a chi tocca lo dice la schermata intera. */
  announce: v => ({
    PICK: v.picker === v.me ? ['Tocca a te!', 'Scegli la percentuale'] : [`Turno ${v.turn}`, `Sceglie ${v.pickerName}`],
    GUESS: v.picker === v.me ? undefined : [`${v.pick}%`, 'Di più o di meno?'],
  })[v.phase],

  summary: ({ ROUNDS }) => (ROUNDS === 1 ? 'Un turno a testa' : `${ROUNDS} turni a testa`),
};

const mine = () => view.picker === view.me;
const picker = () => view.players.find(p => p.id === view.picker) ?? { id: view.picker, name: view.pickerName };

const LABELS = { [-2]: 'Molto di meno', [-1]: 'Di meno', 1: 'Di più', 2: 'Molto di più' };

export const turnLabel = () => `Turno ${view.turn} di ${view.turns}`;
/** Con più turni a testa: a che giro si è. In ogni giro scelgono tutti una volta. */
export const lapLabel = () => (view.laps > 1 ? h('p.hint', {}, `Giro ${view.lap} di ${view.laps}: scelgono tutti una volta`) : null);
export const question = () => h('div.pom-question', {}, h('small', {}, view.topic), h('p', {}, view.question),
  h('small.pom-source', {}, `${view.source}. ${view.about}`));

const TENS = Array.from({ length: 11 }, (_, k) => k * 10);

/**
 * Il metro da 0 a 100 con la percentuale scelta e le quattro zone, degli stessi colori dei pulsanti. I numeri sotto sono i
 * punti in cui comincia «molto». La lancetta c'è solo nel risultato: move(valore) la sposta.
 */
export function meter(needle = false) {
  const { pick, much } = view;
  const low = Math.max(0, pick - much);
  const high = Math.min(100, pick + much);
  const zone = (name, from, to) => (to > from ? h(`i.${name}`, { style: `left:${from}%;width:${to - from}%` }) : null);
  const limit = value => h('small', { style: `left:${value}%` }, String(value));
  const hand = needle ? h('u.pom-hand') : null;
  return {
    el: h('div.pom-meter', { role: 'img', 'aria-label': `Ha detto ${pick}%. Molto di meno fino a ${low}%, molto di più da ${high}%` },
      h('b.pom-flag', { style: `left:${pick}%` }, h('span', { style: `transform:translateX(${-pick}%)` }, `${pick}%`)),
      h('div.pom-zones', {}, zone('less.much', 0, low), zone('less', low, pick), zone('more', pick, high), zone('more.much', high, 100),
        TENS.slice(1, -1).map(t => h('s', { style: `left:${t}%` })), h('u.pom-pin', { style: `left:${pick}%` }), hand),
      h('div.pom-limits', { 'aria-hidden': 'true' }, low > 0 ? limit(low) : null, high < 100 ? limit(high) : null,
        low > 10 ? limit(0) : null, high < 90 ? limit(100) : null)),
    move(value) { hand.style.left = `${value}%`; },
  };
}

// ------------------------------------------------------------------ scelta della percentuale

/** Il turno di chi sceglie: colori invertiti, vibrazione e il titolo che lo dice. */
function pickScreen() {
  const { turn } = view;
  let value = view.draft ?? null;
  buzz([200, 100, 200, 100, 400]);

  const send = done => act('pick', () => ({ turn, value, done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const counter = h('output.pom-number', { for: 'pom-slider' });
  const slider = h('input.pom-slider', {
    id: 'pom-slider', type: 'range', min: '0', max: '100', step: '1', value: value ?? 50, 'aria-label': 'La tua percentuale',
    oninput: () => set(Number(slider.value)),
    // Anche chi vuole proprio 50 deve toccare lo slider: altrimenti non si sa se ha scelto.
    onpointerup: () => set(Number(slider.value)),
  });
  const set = next => {
    const before = value;
    value = Math.max(0, Math.min(100, next));
    // Uno scatto a ogni tacca, dove il telefono vibra.
    if (before !== null && Math.trunc(before / 10) !== Math.trunc(value / 10)) buzz(8);
    slider.value = value;
    saver.touch();
    paint();
  };
  const nudge = (name, delta, label) => h('button.square', { type: 'button', 'aria-label': label, onclick: () => set((value ?? 50) + delta) }, icon(name));
  const less = nudge('minus', -1, 'Uno in meno');
  const more = nudge('plus', 1, 'Uno in più');
  const confirm = h('button.big', {
    type: 'button',
    onclick: () => {
      if (value === null) { toast('Muovi prima lo slider'); return; }
      saver.cancel();
      send(true);
    },
  });
  const paint = () => {
    const closed = !!screen?.expired;
    counter.textContent = value === null ? '?' : `${value}%`;
    slider.style.setProperty('--value', value ?? 50);
    slider.classList.toggle('untouched', value === null);
    slider.disabled = less.disabled = more.disabled = confirm.disabled = closed;
    confirm.textContent = closed ? 'Tempo scaduto!' : value === null ? 'Muovi lo slider' : `Confermo ${value}%`;
    confirm.classList.toggle('unready', value === null);
  };
  paint();
  return {
    el: h('section.pom-mine', {}, header('Tocca a te!'), question(),
      h('div.pom-pick', {}, counter,
        h('div.pom-ruler', {}, slider, h('div.pom-ticks', { 'aria-hidden': 'true' }, TENS.map(t => h('i', { style: `left:${t}%` }, String(t))))),
        h('div.pom-fine', {}, less, h('span', {}, 'Uno alla volta'), more)),
      h('footer', {}, confirm)),
    update: paint,
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

/** Tutti gli altri: niente da toccare, e si vede chi sta scegliendo. */
function waitScreen() {
  const p = picker();
  return {
    el: h('section.pom-wait', {}, header(turnLabel(), false),
      view.skipped ? h('p.hint', {}, `${view.skipped} non ha scelto in tempo: turno saltato.`) : null,
      question(),
      h('div.pom-who', {}, h('h2', {}, 'Sta scegliendo'), who(p.name), h('p', {}, 'Tu aspetta: tra poco dirai se è di più o di meno.')), lapLabel()),
  };
}

// ------------------------------------------------------------------ più o meno

export const chosen = (...said) => h('div.pom-chosen', {}, h('span', {}, ...said), h('b', {}, `${view.pick}%`));

/** Chi deve rispondere: tutti tranne chi ha scelto la percentuale. */
const guessing = p => p.id !== view.picker;
export const answered = () => progress('risposto', guessing);

function watchScreen() {
  const others = roster(guessing);
  const count = h('p.hint', { 'aria-live': 'polite' });
  return {
    el: h('section.pom-watch', {}, header(turnLabel(), false), others.el, question(), chosen('Hai detto'), meter().el,
      h('div.pom-who', {}, h('h2', {}, 'Ora tocca agli altri'), h('p', {}, 'Stanno decidendo se la risposta vera è di più o di meno.')), count),
    update() { others.update(); count.textContent = answered(); },
  };
}

function betScreen() {
  const { turn, blocked, stakes } = view;
  let bet = view.myBet;
  const others = roster(guessing);
  const count = h('p.hint', { 'aria-live': 'polite' });
  const buttons = [2, 1, -1, -2].map(b => h(`button.pom-bet.${b > 0 ? 'more' : 'less'}${Math.abs(b) === 2 ? '.much' : ''}`, {
    type: 'button',
    onclick: () => {
      bet = b;
      paint();
      act('bet', { turn, bet: b }, { quiet: true });
    },
  }, h('b', {}, LABELS[b]),
  h('span', {}, blocked.includes(b) ? 'Impossibile' : Math.abs(b) === 2 ? `Almeno ${view.much} in ${b > 0 ? 'più' : 'meno'}: ${number(stakes[1])} punti` : `${number(stakes[0])} punti`)));
  const paint = () => {
    buttons.forEach((button, k) => {
      const b = [2, 1, -1, -2][k];
      button.disabled = blocked.includes(b) || !!screen?.expired;
      button.setAttribute('aria-pressed', String(bet === b));
    });
    others.update();
    count.textContent = screen?.expired ? 'Tempo scaduto!' : bet === null ? answered() : `${answered()}. Puoi ancora cambiare`;
  };
  return {
    el: h('section.pom-bets', {}, header(turnLabel()), others.el, question(), chosen(who(view.pickerName), ' dice'), meter().el, h('p.pom-ask', {}, 'La risposta vera è…'), h('div.pom-buttons', {}, buttons), count),
    update: paint,
  };
}

// ------------------------------------------------------------------ risultato

/** Qui non c'è niente da guardare prima che la lancetta parta: si comincia un secondo più avanti. */
const HEAD_START_MS = 1000;

/**
 * La lancetta esita da una parte e dall'altra di quello che ha detto chi sceglie, in un ordine che non dice niente sulla risposta.
 * sides sono i due segni, 1 per «di più».
 */
function suspense(pick, answer, turn) {
  const first = (pick + turn) % 2 ? 1 : -1;
  const sides = [first, -first];
  // Vicino a un capo del metro da quella parte non c'è posto: si resta tra la percentuale e il bordo.
  const spots = sides.map((side, k) => clamp(pick + side * (k ? 11 : 17), pick / 2, (100 + pick) / 2) / 100);
  return { sides, at: needle(answer / 100, ...spots) };
}

/**
 * La rivelazione, uguale sui telefoni e sullo schermo comune: la lancetta corre, esita e si ferma sulla risposta, poi parte onLand(vero se è
 * appena successo). Chi rientra a metà riprende da dove sono gli altri.
 */
export function swing(onLand) {
  const { answer, pick, turn } = view;
  const started = performance.now() - (view.totalMs - view.remainingMs) - HEAD_START_MS;
  const show = suspense(pick, answer, turn);
  const counter = h('b.pom-number.pom-spin', {}, '0%');
  const doubt = h('p.pom-doubt', { 'aria-hidden': 'true' });
  const gauge = meter(true);
  let frame = 0;
  let notch = -1;
  let hold = -1;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step = () => {
    const ms = still ? LAND_MS : performance.now() - started;
    const moving = ms < LAND_MS;
    const value = moving ? show.at(ms) * 100 : answer;
    counter.textContent = `${Math.round(value)}%`;
    gauge.move(value);
    if (Math.floor(value / 10) !== notch) {
      notch = Math.floor(value / 10);
      if (moving) play('notch');
    }
    const held = HOLDS.findIndex(([from, to]) => ms >= from && ms < to);
    if (held !== hold) {
      hold = held;
      doubt.textContent = held < 0 ? '' : show.sides[held] > 0 ? 'Di più?' : 'Di meno?';
      if (held === 1) play('roll');
    }
    if (moving) { frame = requestAnimationFrame(step); return; }
    counter.classList.add('landed');
    gauge.el.classList.add('landed');
    doubt.hidden = true;
    onLand(frame > 0);
  };
  return { parts: [h('p.pom-lead', {}, 'La risposta vera è…'), counter, gauge.el, doubt], start: step, close: () => cancelAnimationFrame(frame) };
}

/** Chi ha detto cosa e quanto ha preso, e se la percentuale era esatta. */
export function verdicts() {
  const { answer, pick, pickPoints, bets } = view;
  const row = ({ bet, points, players }) => h(`li${points ? '.right' : ''}${players.some(p => p.id === view.me) ? '.pom-own' : ''}`, {},
    h('b', {}, LABELS[bet]), h('span', {}, players.map(p => who(p.name))), h('em', {}, points ? `+${number(points)}` : '0'));
  return [h('ul.pom-rows', {},
    h(`li.picker${pickPoints ? '.right' : ''}${mine() ? '.pom-own' : ''}`, {}, h('b', {}, `Ha detto ${pick}%`), h('span', {}, who(view.pickerName)), h('em', {}, pickPoints ? `+${number(pickPoints)}` : '0')),
    bets.filter(b => b.players.length).sort((a, b) => b.points - a.points).map(row)),
  answer === pick ? h('p.hint', {}, 'Percentuale esatta: gli altri restano a zero!') : null];
}

function resultScreen() {
  const { pickPoints, bets } = view;
  const own = mine() ? pickPoints : bets.find(b => b.players.some(p => p.id === view.me))?.points;
  const outcome = h('div.pom-outcome', { hidden: true }, score(own, { none: own === undefined ? 'Non hai risposto' : 'Niente punti' }), verdicts());
  const show = swing(fresh => {
    outcome.hidden = false;
    if (!fresh) return;
    buzz(120);
    play(own ? 'right' : own === 0 ? 'wrong' : 'hit');
  });
  show.start();
  return { el: h('section.pom-result', {}, header(turnLabel(), false), question(), show.parts, outcome), close: show.close };
}
