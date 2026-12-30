import { icon } from '/art.js';
import { h } from '/dom.js';
import { act, clock, draftSaver, endBar, ranking, screen, tint, toast, view, who } from '/room.js';
import { cover } from './cover.js';

/** Le schermate di Più o Meno. Le regole stanno in src/games/piuomeno. */
export const piuomeno = {
  cover,
  how: [
    ['sliders', 'A turno uno spara una percentuale'],
    ['plus', 'Gli altri dicono: di più o di meno?'],
    ['crown', 'Più ci vai vicino, più punti fai'],
  ],

  screens: {
    PICK: () => (mine() ? pickScreen() : waitScreen()),
    GUESS: () => (mine() ? watchScreen() : betScreen()),
    RESULT: resultScreen,
    FINAL: finalScreen,
  },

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

function top(title) {
  return h('header', {}, h('h1', {}, title), clock());
}

const turnLabel = () => `Turno ${view.turn} di ${view.turns}`;
const question = () => h('div.pom-question', {}, h('small', {}, view.topic), h('p', {}, view.question),
  h('small.pom-source', {}, `${view.source}. ${view.about}`));

// ------------------------------------------------------------------ scelta della percentuale

/** Il turno di chi sceglie: colori invertiti, vibrazione e il titolo che lo dice. */
function pickScreen() {
  const { turn } = view;
  let value = view.draft ?? null;
  navigator.vibrate?.([200, 100, 200, 100, 400]);

  const send = done => act('pick', () => ({ turn, value, done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const number = h('output.pom-number', { for: 'pom-slider' });
  const slider = h('input.pom-slider', {
    id: 'pom-slider', type: 'range', min: '0', max: '100', step: '1', value: value ?? 50, 'aria-label': 'La tua percentuale',
    oninput: () => set(Number(slider.value)),
    // Anche chi vuole proprio 50 deve toccare lo slider: altrimenti non si sa se ha scelto.
    onpointerup: () => set(Number(slider.value)),
  });
  const set = next => {
    value = Math.max(0, Math.min(100, next));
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
    number.textContent = value === null ? '?' : `${value}%`;
    slider.style.setProperty('--value', `${value ?? 50}%`);
    slider.classList.toggle('untouched', value === null);
    slider.disabled = less.disabled = more.disabled = confirm.disabled = closed;
    confirm.textContent = closed ? 'Tempo scaduto!' : value === null ? 'Muovi lo slider' : `Confermo ${value}%`;
    confirm.classList.toggle('unready', value === null);
  };
  paint();
  return {
    el: h('section.pom-mine', {}, top('Tocca a te!'), question(),
      h('div.pom-pick', {}, number, slider, h('div.pom-fine', {}, less, h('span', {}, 'Uno alla volta'), more)),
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
    el: h('section.pom-wait', {}, top(turnLabel()),
      view.skipped ? h('p.hint', {}, `${view.skipped} non ha scelto in tempo: turno saltato.`) : null,
      question(),
      h('div.pom-who', {}, h('h2', {}, 'Sta scegliendo'), who(p.name), h('p', {}, 'Tu aspetta: tra poco dirai se è di più o di meno.'))),
  };
}

// ------------------------------------------------------------------ più o meno

const chosen = (...said) => h('div.pom-chosen', {}, h('span', {}, ...said), h('b', {}, `${view.pick}%`));

function answered() {
  const others = view.players.filter(p => p.id !== view.picker && p.connected);
  return `Hanno risposto ${others.filter(p => p.done).length} su ${others.length}`;
}

function watchScreen() {
  const count = h('p.hint', { 'aria-live': 'polite' });
  return {
    el: h('section.pom-watch', {}, top(turnLabel()), question(), chosen('Hai detto'),
      h('div.pom-who', {}, h('h2', {}, 'Ora tocca agli altri'), h('p', {}, 'Stanno decidendo se la risposta vera è di più o di meno.')), count),
    update() { count.textContent = answered(); },
  };
}

function betScreen() {
  const { turn, blocked } = view;
  let bet = view.myBet;
  const count = h('p.hint', { 'aria-live': 'polite' });
  const buttons = [2, 1, -1, -2].map(b => h(`button.pom-bet.${b > 0 ? 'more' : 'less'}${Math.abs(b) === 2 ? '.much' : ''}`, {
    type: 'button',
    onclick: () => {
      bet = b;
      paint();
      act('bet', { turn, bet: b }, { quiet: true });
    },
  }, h('b', {}, LABELS[b]),
  h('span', {}, blocked.includes(b) ? 'Impossibile' : Math.abs(b) === 2 ? `Almeno ${view.much} in ${b > 0 ? 'più' : 'meno'}: 200 punti` : '100 punti')));
  const paint = () => {
    buttons.forEach((button, k) => {
      const b = [2, 1, -1, -2][k];
      button.disabled = blocked.includes(b) || !!screen?.expired;
      button.setAttribute('aria-pressed', String(bet === b));
    });
    count.textContent = screen?.expired ? 'Tempo scaduto!' : bet === null ? 'La risposta vera è…' : `${answered()}. Puoi ancora cambiare`;
  };
  return {
    el: h('section.pom-bets', {}, top(turnLabel()), question(), chosen(who(view.pickerName), ' dice'), h('div.pom-buttons', {}, buttons), count),
    update: paint,
  };
}

// ------------------------------------------------------------------ risultato

const COUNT_MS = 2200;

/** Il numero sale fino alla risposta, poi si vede chi ha indovinato. Chi rientra a metà riprende da dove sono gli altri. */
function resultScreen() {
  const { answer, pick, pickPoints, bets } = view;
  const started = performance.now() - (view.totalMs - view.remainingMs);
  const number = h('b.pom-number', {}, '0%');
  const fill = h('i');
  const row = ({ bet, points, players }) => h(`li${points ? '.right' : ''}`, {},
    h('b', {}, LABELS[bet]), h('span', {}, players.map(p => who(p.name))), h('em', {}, points ? `+${points}` : '0'));
  const own = mine() ? pickPoints : bets.find(b => b.players.some(p => p.id === view.me))?.points;
  const { points } = view.ranking.find(r => r.id === view.me);
  const place = view.ranking.findIndex(r => r.points === points) + 1;
  const outcome = h('div.pom-outcome', { hidden: true },
    h(`p.pom-gain${own ? '' : '.none'}`, {}, own === undefined ? 'Non hai risposto' : own ? `+${own} punti` : 'Niente punti'),
    h('ul.pom-rows', {},
      h(`li.picker${pickPoints ? '.right' : ''}`, {}, h('b', {}, `Ha detto ${pick}%`), h('span', {}, who(view.pickerName)), h('em', {}, pickPoints ? `+${pickPoints}` : '0')),
      bets.filter(b => b.players.length).sort((a, b) => b.points - a.points).map(row)),
    answer === pick ? h('p.hint', {}, 'Percentuale esatta: gli altri restano a zero!') : null,
    h('p.hint', {}, `Sei al ${place}º posto con ${points} punti`));
  let frame = 0;
  const step = () => {
    const t = Math.min(1, (performance.now() - started) / COUNT_MS);
    const value = Math.round(answer * (1 - (1 - t) ** 3));
    number.textContent = `${value}%`;
    fill.style.width = `${value}%`;
    if (t < 1) frame = requestAnimationFrame(step);
    else outcome.hidden = false;
  };
  step();
  return {
    el: h('section.pom-result', {}, top('Risposta vera'), question(), number,
      h('div.pom-track', { 'aria-hidden': 'true' }, fill, h('u', { style: `left:${pick}%` }, h('span', {}, `${pick}%`))),
      outcome),
    close: () => cancelAnimationFrame(frame),
  };
}

// ------------------------------------------------------------------ classifica

function finalScreen() {
  const [{ points }] = view.standings;
  const winners = view.standings.filter(r => r.points === points);
  const end = endBar();
  return {
    el: h('section.final', {}, h('p.title', {}, points ? (winners.length > 1 ? 'Vincono a pari punti' : 'Vince') : 'Nessuno ha fatto punti'),
      points ? h('div.podium', {}, winners.map(w => tint(h('h1', {}, w.name), w.name))) : null, ranking(view.standings), end.el),
    update: end.update,
  };
}
