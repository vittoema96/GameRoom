import { h } from '/dom.js';
import { act, finalScreen, header, me, number, progress, roster, score, screen, toast, view, who } from '/room.js';
import { buzz, play } from '/sound.js';
import { cover } from './cover.js';
import { keyboard } from './keyboard.js';
import { KIND, SPOKEN } from './marks.js';
import { finale, music } from './music.js';

const LETTERS = 5;

/** Le schermate di Cinquina. Le regole stanno in src/games/cinquina. */
export const cinquina = {
  cover,
  music,
  finale,
  // Chi ha finito non vede più il tempo, ma la musica è la stessa per tutti.
  tense: ['GUESS'],
  how: [
    ['pen', 'Trova la parola di 5 lettere, uguale per tutti: hai 6 tentativi'],
    ['check', 'Casella verde: la lettera è al posto giusto. Tondo giallo: c\'è, ma in un altro posto'],
    ['timer', 'Più punti se ci arrivi prima e con meno tentativi. Valgono anche le lettere trovate'],
    ['bulb', 'Niente plurali né verbi coniugati. Gli accenti non contano'],
  ],

  nickname: many => (many ? 'Vocabolari viventi' : 'Vocabolario vivente'),

  screens: { GUESS: guessScreen, RESULT: resultScreen, FINAL: historyScreen },

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({ GUESS: [`Parola ${v.round}`, 'Cinque lettere'] })[v.phase],

  summary: ({ ROUNDS, GUESS_SECONDS: s }) => `${ROUNDS === 1 ? '1 parola' : `${ROUNDS} parole`}, ${s % 60 ? `${s} secondi` : s === 60 ? '1 minuto' : `${s / 60} minuti`} al massimo per ognuna`,
};

const title = () => `Parola ${view.round} di ${view.rounds}`;
const tries = n => (n === 1 ? '1 tentativo' : `${n} tentativi`);

/** Da millesimi a "48 s" o "2:05". */
const clockTime = ms => {
  const s = Math.floor(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Una cartella in piccolo: un tentativo per riga. Senza word si vedono solo i colori. */
const mini = rows => h('div.cin-mini', { role: 'img', 'aria-label': tries(rows.length) },
  rows.map(({ word, marks }) => h('div', {}, [...marks].map((mark, k) => h(`i.${KIND[mark]}`, {}, word ? word[k].toUpperCase() : null)))));

// ------------------------------------------------------------------ cercare la parola

function guessScreen() {
  const { round } = view;
  const total = view.tries;
  let typed = '';
  let sending = false;
  /** I tentativi già disegnati: quelli nuovi si scoprono una lettera alla volta. */
  let drawn = view.rows.length;
  const others = roster(undefined, 'finito');
  const cells = Array.from({ length: total }, () => Array.from({ length: LETTERS }, () => h('i')));
  const lines = cells.map(row => h('div.cin-row', {}, row));
  const ticket = h('div.cin-ticket', { role: 'group', 'aria-label': 'I tuoi tentativi' }, lines);
  // I lettori di schermo leggono qui com'è andato l'ultimo tentativo.
  const spoken = h('p.cin-spoken', { 'aria-live': 'polite' });
  const outcome = h('p.cin-outcome');
  const waiting = h('p.hint');
  const watching = h('ul.cin-others');
  const after = h('div.cin-after', { hidden: true }, outcome, waiting, watching);
  const time = header(title());
  const open = () => !me().done && !sending && !screen?.expired;

  const send = async () => {
    if (!open()) return;
    if (typed.length < LETTERS) { refuse(); toast(`Servono ${LETTERS} lettere`); return; }
    const row = view.rows.length;
    const word = typed;
    sending = true;
    await act('guess', { round, row, word });
    sending = false;
    // La vista nuova arriva prima della risposta: se la riga manca, la parola è stata rifiutata.
    if (view?.round === round && view.phase === 'GUESS' && view.rows.length === row) refuse();
  };
  const refuse = () => {
    buzz(40);
    const line = lines[view.rows.length];
    line?.classList.remove('cin-no');
    void line?.offsetWidth;
    line?.classList.add('cin-no');
  };
  const keys = keyboard({
    onLetter(c) { if (open() && typed.length < LETTERS) { typed += c; paint(); } },
    onErase() { if (open() && typed) { typed = typed.slice(0, -1); paint(); } },
    onSend: send,
  });

  const paint = () => {
    const { rows } = view;
    cells.forEach((row, n) => row.forEach((cell, k) => {
      const mark = rows[n]?.marks[k];
      const letter = (rows[n]?.word ?? (n === rows.length ? typed : ''))[k] ?? '';
      cell.textContent = letter.toUpperCase();
      cell.className = mark ? KIND[mark] : letter ? 'cin-typed' : '';
      cell.style.setProperty('--k', k);
    }));
    lines.forEach((line, n) => {
      // Finito, le righe vuote lasciano il posto agli altri.
      line.hidden = me().done && n >= rows.length;
      line.classList.toggle('cin-now', n === rows.length && !me().done);
    });
    keys.update(rows, typed.length === LETTERS);
  };
  const reveal = () => {
    const { rows } = view;
    if (rows.length === drawn) return;
    drawn = rows.length;
    typed = '';
    const { word, marks } = rows.at(-1);
    lines[drawn - 1].classList.add('cin-fresh');
    spoken.textContent = [...word].map((c, k) => `${c}: ${SPOKEN[marks[k]]}`).join(', ');
    if (view.solved) { play('right'); buzz(120); } else play(marks === '-----' ? 'wrong' : 'pop');
  };
  return {
    el: h('section.cin-guess', {}, time, others.el, ticket, spoken, keys.el, after),
    update() {
      const { done } = me();
      reveal();
      paint();
      others.update();
      keys.el.hidden = done;
      after.hidden = !done;
      time.querySelector('.clock')?.classList.toggle('cin-off', done);
      if (!done) return;
      outcome.textContent = view.solved ? `Trovata in ${tries(view.rows.length)}!` : 'Tentativi finiti: la parola si scopre tra poco';
      waiting.textContent = progress('finito');
      watching.replaceChildren(...(view.others ?? []).map(o => h('li', {}, who(o.name), mini(o.marks.map(marks => ({ marks }))))));
    },
    close: () => keys.close(),
  };
}

// ------------------------------------------------------------------ risultato

/** Ogni quanto si scopre una lettera: l'ultima arriva prima di REVEAL_MS. */
const LETTER_MS = 450;
const LEAD_MS = 600;

function resultScreen() {
  const { word, results, missing } = view;
  const past = view.totalMs - view.remainingMs;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cells = [...word].map(() => h('i'));
  const answer = h('div.cin-ticket.cin-answer', { role: 'img', 'aria-label': `La parola era ${word}` }, h('div.cin-row', {}, cells));
  const own = results.find(r => r.mine);
  const sum = r => r.found + r.tries + r.speed;
  const note = h('div.cin-note', { 'aria-live': 'polite' }, h('p', {}, 'La parola era…'));
  // Le tre voci hanno un nome: numeri nudi non direbbero da dove vengono i punti.
  const detail = r => [['lettere', r.found], ['tentativi', r.tries], ['velocità', r.speed]].filter(([, n]) => n).map(([name, n]) => h('span', {}, `${name} ${number(n)}`));
  const list = h('ol.cin-list', { hidden: true }, results.map(r => h(`li${r.mine ? '.cin-own' : ''}`, {}, mini(r.rows),
    h('div', {}, who(r.name), h('p', {}, r.solved ? `${tries(r.rows.length)} in ${clockTime(r.ms)}` : 'Non trovata'), h('small', {}, detail(r))),
    h('b', {}, `+${number(sum(r))}`))),
  missing.length ? h('li.cin-missing', {}, 'Senza tentativi: ', missing.map(who)) : null);
  const show = k => { cells[k].textContent = word[k].toUpperCase(); cells[k].className = 'cin-right'; };
  const finish = () => {
    note.replaceChildren(score(own ? sum(own) : 0, { none: own ? 'Niente punti' : 'Non hai provato' }));
    list.hidden = false;
  };
  // Chi rientra a metà trova già scoperto quello che si è perso.
  const timers = [...cells.map((_, k) => [LEAD_MS + k * LETTER_MS, () => show(k), 'pop']), [LEAD_MS + LETTERS * LETTER_MS, finish, own?.solved ? 'right' : 'hit']].map(([at, run, sound]) => {
    if (still || at <= past) { run(); return 0; }
    return setTimeout(() => { run(); play(sound); }, at - past);
  });
  return {
    el: h('section.cin-result', {}, header(title(), false), answer, note, list),
    close: () => timers.forEach(clearTimeout),
  };
}

// ------------------------------------------------------------------ classifica

function historyScreen() {
  const { history } = view;
  return finalScreen(history.length ? h('details.facts', {}, h('summary', {}, 'Le parole, e chi le ha trovate per primo'), h('ul', {}, history.map(({ word, solvers: [first] }) =>
    h('li.cin-past', {}, h('b', {}, word.toUpperCase()), first ? h('span', {}, who(first.name), ` in ${tries(first.tries)}`) : h('span', {}, 'Nessuno'))))) : null);
}
