import { h } from '/dom.js';
import { act, confirmBar, draftSaver, finalScreen, header, me, number, parts, progress, roster, score, screen, toast, view, who } from '/room.js';
import { play } from '/sound.js';
import { palette } from './board.js';
import { cover } from './cover.js';
import { how, note } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';
import { apart, COLORS } from './palette.js';
import { tv } from './tv.js';

/** Le schermate di Sfumature. Le regole stanno in src/games/sfumature. */
export const sfumature = {
  cover,
  timer,
  music,
  finale,
  // Il tempo lo vede solo chi ha qualcosa da fare, ma la musica è la stessa per tutti.
  tense: ['WRITE', 'PLACE', 'HINT', 'AIM'],
  how,
  note,

  nickname: many => (many ? "Occhi d'artista" : "Occhio d'artista"),

  screens: { WRITE: writeScreen, PLACE: turnScreen, HINT: turnScreen, AIM: turnScreen, RESULT: resultScreen, FINAL: collectionScreen },
  tv,

  key: v => [v.phase, v.lap, v.beatNo].join('/'),

  announce: v => ({
    WRITE: [v.laps > 1 ? `Giro ${v.lap}` : 'Scegli!', 'Un colore, una parola'],
    PLACE: v.mine ? ['Tocca a te!', 'Cercano il tuo colore'] : [`«${v.word}»`, 'Che colore è?'],
    AIM: v.mine ? undefined : ['Ultima puntina', 'Spostala, o lasciala lì'],
  })[v.phase],

  summary: ({ ROUNDS, CUES }) => `${ROUNDS === 1 ? '1 colore' : `${ROUNDS} colori`} a testa, ${CUES === 1 ? '1 indizio' : '2 indizi'}`,
};

/** Un campioncino del colorificio: il colore sopra, l'etichetta sotto. Senza cell è ancora da scoprire. */
function chip(cell, ...label) {
  const block = h('i', { 'aria-hidden': 'true' }, '?');
  const el = h('div.sfu-chip', {}, block, h('div', {}, label));
  const reveal = found => {
    block.textContent = '';
    block.style.background = COLORS[found];
    el.classList.add('known');
  };
  if (cell !== null) reveal(cell);
  return { el, reveal };
}

/** Il campioncino del colore in corso, con gli indizi dati finora. */
export const clue = (cell, more = null) => chip(cell, h('small', {}, 'Indizio di ', who(view.author)), h('b', {}, view.word), view.hint ? h('span', {}, view.hint) : null, more);
export const title = () => `Colore ${view.turn} di ${view.turns}`;

// ------------------------------------------------------------------ scegliere il colore e scrivere la parola

function writeScreen() {
  const { lap, options, maxLength, draft } = view;
  let pick = draft?.pick ?? null;
  const others = roster(undefined, 'scritto');
  const input = h('input', {
    id: 'sfu-word', type: 'text', maxlength: maxLength, autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'done', placeholder: 'Una parola sola', value: draft?.text ?? '',
    oninput: () => { saver.touch(); paint(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirm(); } },
  });
  const buttons = options.map(cell => h('button.sfu-option', {
    type: 'button', style: `background:${COLORS[cell]}`, 'aria-label': `Colore ${options.indexOf(cell) + 1}`,
    onclick: () => { pick = cell; saver.touch(); paint(); },
  }));
  const send = done => act('cue', () => ({ lap, pick, text: input.value.trim(), done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const confirm = () => {
    if (pick === null) { toast('Scegli prima un colore'); return; }
    if (!input.value.trim()) { toast('Scrivi una parola'); return; }
    input.blur();
    saver.cancel();
    send(true);
  };
  const bar = confirmBar('È questa', confirm, () => send(false), { verb: 'scritto' });
  const paint = () => {
    const closed = me().done || !!screen?.expired;
    input.disabled = closed;
    buttons.forEach((button, k) => {
      button.disabled = closed;
      button.setAttribute('aria-pressed', String(options[k] === pick));
    });
    bar.update(me().done, pick !== null && !!input.value.trim());
  };
  return {
    el: h('section.sfu-write', {}, header(view.laps > 1 ? `Il tuo colore, giro ${lap}` : 'Il tuo colore'), others.el,
      h('p.hint', {}, 'Scegline uno, senza farlo vedere'), h('div.sfu-options', {}, buttons),
      h('div.sfu-field', {}, h('label', { for: 'sfu-word' }, 'A cosa ti fa pensare?'), input, h('small', {}, 'Niente nomi di colori comuni, né chiaro o scuro')), bar.el),
    update() { others.update(); paint(); },
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

// ------------------------------------------------------------------ puntare, e dare il secondo indizio

function turnScreen() {
  if (view.mine) return view.phase === 'HINT' ? hintScreen() : watchScreen();
  return view.phase === 'HINT' ? waitScreen() : aimScreen();
}

const guessing = p => p.name !== view.author;
const theirs = () => view.others.filter(o => o.cell !== null);

/** Perché si punta di nuovo. Chi non aveva puntato, o non ha avuto l'indizio, non deve cercare quello che non c'è. */
const again = () => (view.myPins[0] === null ? 'Ultima occasione: metti la puntina' : `${view.hint ? 'Nuovo indizio' : 'Nessun nuovo indizio'}: sposta la puntina o lasciala lì`);

function aimScreen() {
  const { beatNo, phase } = view;
  const shot = phase === 'AIM' ? 1 : 0;
  let cell = view.myPins[shot];
  const others = roster(guessing, 'puntato');
  const send = done => act('pin', () => ({ turn: beatNo, shot, cell, done }), { quiet: !done });
  const board = palette({
    onPick(next, settled) {
      const moved = next !== cell;
      cell = next;
      if (settled) send(false);
      if (moved || settled) paint();
    },
  });
  const bar = confirmBar('Punta qui', () => (cell === null ? toast('Tocca prima un colore') : send(true)), () => send(false), { verb: 'puntato', involved: guessing });
  const paint = () => {
    board.enable(!me().done && !screen?.expired);
    const first = view.myPins[0];
    board.pins([
      shot && first !== null && first !== cell ? { cell: first, label: '1', kind: 'sfu-old' } : null,
      cell === null ? null : { cell, name: me().name, kind: 'sfu-mine' },
    ].filter(Boolean));
    bar.update(me().done, cell !== null);
  };
  return {
    el: h('section.sfu-aim', {}, header(title()), others.el, clue(null).el, board.el, shot ? h('p.hint.sfu-wait', {}, again()) : null, bar.el),
    update() { others.update(); paint(); },
    // Un dito ancora giù conta.
    expire: () => board.enable(false),
  };
}

/** Chi aspetta il secondo indizio rivede la sua puntina. */
function waitScreen() {
  const board = palette();
  const [cell] = view.myPins;
  board.pins(cell === null ? [] : [{ cell, name: me().name, kind: 'sfu-mine' }]);
  return { el: h('section.sfu-aim', {}, header(title(), false), clue(null).el, board.el, h('p.hint.sfu-wait', {}, who(view.author), ' vede dove siete e scrive un altro indizio')) };
}

/** Chi ha dato l'indizio guarda le puntine arrivare. */
function watchScreen() {
  const others = roster(guessing, 'puntato');
  const board = palette();
  board.target(view.cell);
  const count = h('p.hint.sfu-wait', { 'aria-live': 'polite' });
  return {
    el: h('section.sfu-aim', {}, header(title(), false), others.el, clue(view.cell).el, board.el, count),
    update() {
      others.update();
      board.pins(theirs());
      count.textContent = `${progress('puntato', guessing)}. Faccia da poker!`;
    },
  };
}

function hintScreen() {
  const { beatNo, maxLength, draft, cell } = view;
  const board = palette();
  board.target(cell);
  board.pins(theirs());
  const input = h('input', {
    id: 'sfu-hint', type: 'text', maxlength: maxLength, autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send', placeholder: 'Una o due parole', value: draft ?? '',
    oninput: () => { saver.touch(); paint(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirm(); } },
  });
  const send = done => act('hint', () => ({ turn: beatNo, text: input.value.trim(), done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const confirm = () => {
    if (!input.value.trim()) { toast('Scrivi un indizio'); return; }
    saver.cancel();
    send(true);
  };
  const go = h('button.small', { type: 'button', onclick: confirm }, 'Invia');
  const paint = () => {
    input.disabled = go.disabled = me().done || !!screen?.expired;
  };
  return {
    // Il campo sta in alto: con la tastiera aperta si vede ancora un pezzo di tavolozza.
    el: h('section.sfu-aim', {}, header(title()), clue(cell).el,
      h('div.sfu-field', {}, h('label', { for: 'sfu-hint' }, 'Aiutali ad arrivare al tuo colore'), h('div.sfu-send', {}, input, go)), board.el),
    update: paint,
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

// ------------------------------------------------------------------ risultato

/** La tavolozza si spegne dai colori più lontani fino a lasciare solo quello giusto. Sta tutto dentro COUNT_MS. */
const SHRINK_MS = [900, 3600];
const WIDEST = 0.75;

/** Fa partire la rivelazione su una tavolozza; done arriva alla fine. Restituisce come fermarla. */
export function reveal(board, card, done) {
  const { cell, results } = view;
  const endAt = performance.now() + view.remainingMs;
  const past = () => view.totalMs - (endAt - performance.now());
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  board.pins(results.filter(r => r.pins.at(-1) !== null).map(r => ({ cell: r.pins.at(-1), name: r.name, kind: r.mine ? 'sfu-mine' : undefined })));
  let frame = 0;
  const finish = () => {
    board.light(other => other === cell);
    board.target(cell);
    card.reveal(cell);
    done();
  };
  const step = () => {
    const at = Math.min(1, Math.max(0, (past() - SHRINK_MS[0]) / (SHRINK_MS[1] - SHRINK_MS[0])));
    const limit = WIDEST * (1 - at) ** 1.6;
    if (at > 0) board.light(other => apart(other, cell) <= limit);
    frame = requestAnimationFrame(step);
  };
  const left = still ? 0 : SHRINK_MS[1] - past();
  if (left > 0) {
    frame = requestAnimationFrame(step);
    play('roll');
  }
  // La fine la decide il timer e non i fotogrammi, che in secondo piano non arrivano.
  const stop = setTimeout(() => {
    cancelAnimationFrame(frame);
    finish();
    if (left > 0) play(results.some(r => r.mine && r === results[0]) ? 'right' : 'hit');
  }, Math.max(0, left));
  return () => { cancelAnimationFrame(frame); clearTimeout(stop); };
}

export const sum = r => r.near + r.podio;

function resultScreen() {
  const { results, missing, mine, giverGain, author } = view;
  const board = palette();
  const card = clue(null);
  const note = h('div.sfu-note', { 'aria-live': 'polite' }, h('p', {}, 'Il colore era…'));
  const most = Math.max(...results.map(sum));
  const row = (name, own, points, detail, split) => h(`li${own ? '.sfu-own' : ''}`, {}, who(name), detail ? h('small', {}, detail) : null, h('b', {}, `+${number(points)}`), split);
  const list = h('ul.sfu-list', { hidden: true },
    row(author, mine, giverGain, 'per gli indizi'),
    results.map(r => row(r.name, r.mine, sum(r), null, parts([['vicinanza', r.near], ['podio', r.podio]], most))),
    missing.length ? h('li.sfu-missing', {}, 'Senza puntina: ', missing.map(who)) : null);
  const close = reveal(board, card, () => {
    const own = results.find(r => r.mine);
    note.replaceChildren(score(mine ? giverGain : own ? sum(own) : 0, { none: mine || own ? 'Niente punti' : 'Non hai puntato' }));
    list.hidden = false;
  });
  return { el: h('section.sfu-result', {}, header(title(), false), card.el, board.el, note, list), close };
}

// ------------------------------------------------------------------ classifica

/** Il campionario della serata: tutti i colori giocati, coi nomi che gli avete dato. */
function collectionScreen() {
  const { samples } = view;
  return finalScreen(samples.length ? h('div.sfu-collection', {}, h('h2', {}, 'Il vostro campionario'),
    h('div', {}, samples.map(c => chip(c.cell, h('b', {}, c.word), c.hint ? h('span', {}, c.hint) : null, h('small', {}, 'di ', who(c.name))).el))) : null);
}
