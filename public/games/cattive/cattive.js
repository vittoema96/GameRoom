import { h } from '/dom.js';
import { act, confirmBar, draftSaver, finalScreen, header, me, number, progress, roster, score, screen, toast, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { cover } from './cover.js';
import { finale, music } from './music.js';
import { tv } from './tv.js';

/** Le schermate di Carte Cattive. Le regole stanno in src/games/cattive. */
export const cattive = {
  cover,
  music,
  finale,
  how: [
    ['pen', 'Completa la frase con una delle tue 6 carte. Una volta a partita puoi scriverne una tu'],
    ['crown', 'Si leggono tutte senza nomi, poi si vota quella che fa più ridere'],
    ['dice', 'Rando Cardissiano gioca a caso. Se vince da solo, disonore: zero punti per tutti in quel turno'],
    ['hidden', 'Non per persone sensibili: sesso, morte, religione e politica, senza rispetto per nessuno'],
  ],

  nickname: many => (many ? 'Fanno morire dal ridere' : 'Fa morire dal ridere'),

  screens: { PICK: pickScreen, SHOW: showScreen, VOTE: voteScreen, RESULT: resultScreen, FINAL: historyScreen },
  tv,

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({ PICK: [`Turno ${v.round}`, 'Fai ridere gli altri'], VOTE: ['Si vota!', 'Quale fa più ridere?'] })[v.phase],

  summary: ({ ROUNDS }) => (ROUNDS === 1 ? '1 turno' : `${ROUNDS} turni`),
};

export const title = () => `Turno ${view.round} di ${view.rounds}`;

/** In testa alla frase o dopo un punto interrogativo la carta comincia un periodo, quindi vuole la maiuscola. */
const fitting = (before, card) => (/(^|[?!.]\s*)$/.test(before) ? card.charAt(0).toUpperCase() + card.slice(1) : card);

/** La frase con il buco, che fill(carta) riempie; vuota se la carta non c'è. */
export function sentence(text, card = '') {
  const [before, after] = text.split('____');
  const gap = h('span.cat-gap');
  const el = h('p.cat-text', {}, before, gap, after);
  const fill = next => {
    gap.textContent = next && fitting(before, next);
    gap.classList.toggle('empty', !next);
  };
  fill(card);
  return { el, fill };
}

// ------------------------------------------------------------------ scegliere la carta

function pickScreen() {
  const { round, hand, blank, draft } = view;
  /** L'id della carta toccata, 'blank' per quella bianca o null. */
  let choice = draft ? draft.card ?? 'blank' : null;
  const others = roster(undefined, 'scelto');
  const phrase = sentence(view.text);
  const input = h('input', {
    id: 'cat-blank', type: 'text', value: draft?.text ?? '', maxlength: view.maxLength, autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'done',
    placeholder: 'Scrivi la tua carta',
    oninput: () => { if (me().done) send(false); saver.touch(); paint(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirm(); } },
  });
  const count = h('small');
  const editor = h('div.cat-write', { hidden: true }, h('div', {}, h('label', { for: 'cat-blank' }, 'La tua carta bianca'), count), input);
  const send = done => act('pick', () => ({ round, card: choice === 'blank' ? null : choice, text: input.value, done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const choose = next => {
    if (screen?.expired) return;
    choice = next;
    saver.cancel();
    send(false);
    paint();
    if (next !== 'blank') return;
    // Il campo sta in cima, sotto la frase: in tanti la pagina può essere già scesa.
    window.scrollTo(0, 0);
    input.focus();
  };
  const cards = [
    ...hand.map(({ id, text }) => ({ id, el: h('button.cat-card', { type: 'button', onclick: () => choose(id) }, text) })),
    ...(blank ? [{ id: 'blank', el: h('button.cat-card.cat-white', { type: 'button', onclick: () => choose('blank') }, h('b', {}, 'Carta bianca'), h('small', {}, 'La scrivi tu, una volta a partita')) }] : []),
  ];
  // La frase ha già il suo punto in fondo: quello scritto a mano lo toglie anche il server.
  const chosen = () => (choice === 'blank' ? input.value.trim().replace(/[\s.]+$/, '') : hand.find(c => c.id === choice)?.text ?? '');
  const confirm = () => {
    if (!chosen()) { toast(choice === 'blank' ? 'Scrivi prima la tua carta' : 'Scegli prima una carta'); return; }
    input.blur();
    saver.cancel();
    send(true);
  };
  const bar = confirmBar('Gioco questa', confirm, () => send(false), { verb: 'scelto' });
  const paint = () => {
    const closed = !!screen?.expired;
    phrase.fill(chosen());
    editor.hidden = choice !== 'blank';
    input.disabled = closed;
    count.textContent = `${input.value.length}/${view.maxLength}`;
    for (const { id, el } of cards) {
      el.setAttribute('aria-pressed', String(id === choice));
      el.disabled = closed;
    }
    bar.update(me().done, !!chosen());
  };
  return {
    el: h('section.cat-pick', {}, h('div.cat-top', {}, header(title()), others.el, h('div.cat-phrase', {}, phrase.el)), editor,
      h('div.cat-hand', { role: 'group', 'aria-label': 'Le tue carte' }, cards.map(c => c.el)), bar.el),
    update() { others.update(); paint(); },
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

// ------------------------------------------------------------------ lettura

/** Le frasi completate a tutto schermo. Il momento lo dà il timer: chi rientra a metà vede quella che stanno leggendo gli altri. */
export function reading() {
  const { cards, each, text } = view;
  const pages = Array.from({ length: Math.ceil(cards.length / each) }, (_, k) => cards.slice(k * each, (k + 1) * each));
  const time = view.totalMs / pages.length;
  const stage = h('div.cat-stage', { 'aria-live': 'polite' });
  const dots = h('div.cat-dots', { 'aria-hidden': 'true' }, pages.map(() => h('i')));
  const past = () => view.totalMs - view.remainingMs;
  let timers = [];
  let shown = -1;
  const turn = k => {
    if (k === shown) return;
    shown = k;
    stage.replaceChildren(...pages[k].map(card => h('div.cat-phrase', {}, sentence(text, card).el)));
    stage.classList.toggle('many', pages[k].length > 1);
    [...dots.children].forEach((dot, n) => dot.classList.toggle('on', n <= k));
    play('pop');
  };
  return {
    stage, dots,
    // In pausa, o se il tempo cambia, si riparte da dove dice il server.
    update() {
      timers.forEach(clearTimeout);
      timers = [];
      const at = past();
      turn(Math.min(pages.length - 1, Math.floor(at / time)));
      if (!view.paused) for (let k = shown + 1; k < pages.length; k++) timers.push(setTimeout(turn, k * time - at, k));
    },
    close: () => timers.forEach(clearTimeout),
  };
}

function showScreen() {
  const { stage, dots, update, close } = reading();
  return { el: h('section.cat-show', {}, header(title(), false), stage, dots), update, close };
}

// ------------------------------------------------------------------ voto

function voteScreen() {
  const { round, cards, mine, text } = view;
  let choice = view.myVote;
  const phrase = sentence(text);
  const others = roster(undefined, 'votato');
  const count = h('p.hint', { 'aria-live': 'polite' });
  const buttons = cards.map((card, k) => h(`button.cat-card${k === mine ? '.cat-own' : ''}`, {
    type: 'button',
    onclick: () => {
      choice = k;
      paint();
      act('vote', { round, option: k }, { quiet: true });
    },
  }, h('span', {}, card), k === mine ? h('small', {}, 'La tua') : null));
  const paint = () => {
    phrase.fill(choice === null ? '' : cards[choice]);
    buttons.forEach((button, k) => {
      button.disabled = k === mine || !!screen?.expired;
      button.setAttribute('aria-pressed', String(choice === k));
    });
    others.update();
    count.textContent = screen?.expired ? 'Tempo scaduto!' : choice === null ? 'Tocca quella che fa più ridere' : `${progress('votato')}. Puoi ancora cambiare`;
  };
  return {
    el: h('section.cat-vote', {}, h('div.cat-top', {}, header(title()), others.el, h('div.cat-phrase', {}, phrase.el), count), h(`div.cat-options${buttons.length >= 8 ? '.many' : ''}`, {}, buttons)),
    update: paint,
  };
}

// ------------------------------------------------------------------ risultato

/** Prima la carta più votata, poi di chi è, poi tutte le altre. */
export const WINNER_MS = 1300;
export const AUTHOR_MS = 2900;
export const END_MS = 5000;

const author = card => (card.rando ? h('span.cat-rando', {}, card.name) : who(card.name));
const voted = n => (n === 1 ? '1 voto' : `${n} voti`);

/** Di chi sono le carte più votate. */
export const credit = (best, shame) => [best.length > 1 ? 'A pari merito: ' : shame ? 'L\'ha giocata ' : 'È di ', ...best.flatMap(c => [author(c), ' ']),
  `con ${voted(best[0].votes)}${best.length > 1 ? ' a testa' : ''}`];

/** Le altre carte, dalla più votata. */
export const ranked = (board, best) => [...board].sort((a, b) => b.votes - a.votes).map(c => h(`li${c.mine ? '.cat-mine' : ''}${best.includes(c) ? '.best' : ''}`, {},
  h('p', {}, c.text), h('div', {}, author(c), h('span', {}, voted(c.votes)), c.points ? h('b', {}, `+${number(c.points)}`) : null)));

function resultScreen() {
  const { round, board, winners, shame, text, totalMs, remainingMs } = view;
  const past = totalMs - remainingMs;
  const best = winners.map(k => board[k]);
  const lead = h('p.cat-lead', { 'aria-live': 'polite' }, best.length > 1 ? 'Le più votate sono…' : 'La più votata è…');
  const stage = h('div.cat-winner');
  const under = h('div.cat-after', { hidden: true });
  let timers = [];

  let told = 0;
  /** Una volta sola: rifacendole ripartirebbero le animazioni. */
  const winner = () => {
    if (told > 0) return;
    told = 1;
    if (best.length === 1) stage.replaceChildren(h('div.cat-phrase', {}, sentence(text, best[0].text).el));
    else if (best.length) stage.replaceChildren(h('div.cat-phrase', {}, sentence(text).el), ...best.map(c => h('div.cat-card', {}, h('span', {}, c.text))));
    else lead.textContent = 'Nessuno ha votato';
  };
  const authors = () => {
    if (!best.length || told > 1) return;
    told = 2;
    lead.replaceChildren(...credit(best, shame));
    lead.classList.add('told');
  };

  /** Le altre carte, oppure la propria mano per cambiarne una. */
  let open = false;
  const others = h('ul.cat-board', {}, ranked(board, best));
  const hand = h('div.cat-hand', { role: 'group', 'aria-label': 'Le tue carte' });
  const flip = h('button.small.cat-flip', { type: 'button', onclick: () => { open = !open; paint(); } });
  let dealt = '';
  const paint = () => {
    if (!view.hand) { flip.hidden = hand.hidden = true; return; }
    const done = view.swapped !== null;
    flip.textContent = open ? 'Torna alle carte giocate' : done ? 'Carta cambiata. Guarda la tua mano' : 'Cambia una carta della tua mano';
    others.hidden = open;
    hand.hidden = !open;
    const key = view.hand.map(c => c.id).join();
    if (key === dealt) return;
    dealt = key;
    hand.replaceChildren(h('p.hint', {}, done ? 'Ecco la tua carta nuova' : 'Tocca quella da buttare: ne puoi cambiare una a turno'), ...view.hand.map(({ id, text: card }) => h(`button.cat-card${id === view.swapped ? '.cat-new' : ''}`, {
      type: 'button', disabled: done, onclick: () => act('swap', { round, card: id }),
    }, card)));
  };
  under.append(flip, others, hand);

  const finish = () => {
    winner();
    authors();
    stage.classList.add('small');
    under.before(score(view.gain, { none: shame ? 'Disonore: zero punti per tutti' : 'Niente punti' }));
    under.hidden = false;
  };
  const el = h('section.cat-result', {}, header(title(), false), lead, stage, under);
  /** Tutto lo schermo, finché non si vede il resto. */
  const disgrace = () => {
    const sign = h('div.cat-shame', { role: 'alert' }, h('b', {}, 'Disonore su tutti'), h('p', {}, `${board[winners[0]].name} ha pescato a caso e vi ha battuti.`), h('p', {}, 'Questo turno non fa punti nessuno.'));
    el.append(sign);
    timers.push(setTimeout(() => sign.remove(), Math.max(0, END_MS - (performance.now() - from) - past)));
  };
  const from = performance.now();
  const at = (ms, run, sound) => {
    if (past >= ms) run();
    else timers.push(setTimeout(() => { run(); if (sound) play(sound); }, ms - past));
  };
  if (past < 500) play('roll');
  if (past < END_MS) {
    at(WINNER_MS, winner, best.length ? 'hit' : null);
    at(AUTHOR_MS, () => {
      authors();
      if (shame) { disgrace(); buzz([200, 100, 400]); }
    }, shame ? 'wrong' : best.some(c => c.mine) ? 'right' : 'pop');
  }
  at(END_MS, finish);
  return { el, update: paint, close: () => timers.forEach(clearTimeout) };
}

// ------------------------------------------------------------------ classifica

function historyScreen() {
  return finalScreen(view.history.length ? h('details.facts', {}, h('summary', {}, 'Le carte vincenti, turno per turno'), h('ul', {}, view.history.map(({ text, winners }) =>
    h('li.cat-story', {}, winners.map(w => h('div', {}, sentence(text, w.text).el, author(w))))))) : null);
}
