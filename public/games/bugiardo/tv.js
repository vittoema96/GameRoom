import { h } from '/dom.js';
import { number, progress, view, who } from '/room.js';
import { play } from '/sound.js';
import { fit, footer, heading } from '/tv-parts.js';
import { sentence, title, VERDICT_MS, VOTERS_MS } from './bugiardo.js';

/** Bugiardo sullo schermo comune: la frase in grande, poi le risposte, poi chi ha ingannato chi. */
export const tv = { WRITE: writeScreen, VOTE: voteScreen, REVEAL: revealScreen };

function writeScreen() {
  const card = sentence();
  card.fill('');
  const foot = footer(progress);
  const el = h('section.bug-tv.bug-tv-write', {}, heading(title()), h('div.bug-tv-stage', {}, card.el, h('p.bug-tv-say', {}, 'Scrivete una bugia credibile')), foot.el);
  requestAnimationFrame(() => fit(el));
  return { el, update: foot.update };
}

/** In tanti le risposte sono di più e si rimpiccioliscono, così stanno tutte. */
const size = n => (n > 12 ? '.crowd' : n > 6 ? '.many' : '');

function voteScreen() {
  const card = sentence();
  card.fill('');
  const foot = footer(progress);
  const el = h('section.bug-tv', {}, heading(title()), card.el, h(`ul.bug-tv-options${size(view.options.length)}`, {}, view.options.map(text => h('li', {}, text))), foot.el);
  requestAnimationFrame(() => fit(el, '.bug-tv-options li'));
  return { el, update: foot.update };
}

/** Coi tempi dei telefoni: la risposta, chi l'ha scelta, che cos'era. In fondo restano tutte, colorate man mano che si scoprono. */
function revealScreen() {
  // Se la fonte direbbe la risposta, sulla frase non c'è: la si scrive alla fine.
  const sourced = !!view.about;
  const card = sentence();
  const note = h('p.bug-tv-say', { 'aria-live': 'polite' });
  const stage = h('div.bug-tv-stage');
  const chips = view.board.map(({ text }) => h('li', {}, text));
  const el = h('section.bug-tv.bug-tv-reveal', {}, heading(title()), card.el, note, stage, h(`ul.bug-tv-chips${size(chips.length)}`, {}, chips));
  let step = -1;
  let timers = [];

  const names = (label, list) => h('p', {}, h('i', {}, label), list.map(who));
  const panel = k => {
    const voters = h('div');
    const verdict = h('div');
    const badge = h('small');
    const el = h('article.bug-tv-answer', {}, h('header', {}, h('b', {}, view.board[k].text), badge), voters, verdict);
    return {
      el,
      vote() {
        const { voters: list, truth } = view.board[k];
        voters.replaceChildren(list.length ? names(list.length > 1 ? 'L\'hanno scelta' : 'L\'ha scelta', list) : h('p', {}, h('i', {}, truth ? 'Non l\'ha trovata nessuno' : 'Non ci è cascato nessuno')));
      },
      judge() {
        const { truth, authors, voters: list, points } = view.board[k];
        el.classList.add(truth ? 'true' : 'false');
        badge.textContent = truth ? 'Verità!' : 'Bugia!';
        const won = list.length && (truth || authors.length) ? h('strong', {}, `+${number(points)}${(truth ? list : authors).length > 1 ? ' a testa' : ''}`) : null;
        verdict.replaceChildren(...[truth ? h('p.bug-tv-source', {}, sourced ? '' : view.about)
          : authors.length ? names(authors.length > 1 ? 'L\'hanno scritta' : 'L\'ha scritta', authors) : h('p', {}, h('i', {}, 'L\'ha inventata il gioco')), won].filter(Boolean));
      },
    };
  };
  const paint = (k, shown) => chips[k].classList.add(shown.truth ? 'true' : 'false');

  const light = () => {
    timers.forEach(clearTimeout);
    ({ step } = view);
    const { current, board } = view;
    const last = !!view.ranking;
    const past = view.totalMs - view.remainingMs;
    const together = current.length > 1;
    board.forEach((row, k) => { if (row.voters && !current.includes(k) && !last) paint(k, row); });
    chips.forEach((chip, k) => chip.classList.toggle('lit', current.includes(k)));
    card.fill(together ? '' : board[current[0]].text);
    note.textContent = last ? 'E la verità è…' : together ? 'In ognuna è cascata una persona sola' : 'Vero o falso?';
    const panels = current.map(panel);
    stage.className = `bug-tv-stage${together ? ' together' : ''}${current.length > 6 ? ' many' : ''}`;
    stage.replaceChildren(...panels.map(p => p.el));
    const at = (ms, run) => setTimeout(run, Math.max(0, ms - past));
    timers = [
      at(VOTERS_MS, () => { panels.forEach(p => p.vote()); fit(el); if (past < VOTERS_MS) play('pop'); }),
      at(VERDICT_MS, () => {
        panels.forEach(p => p.judge());
        if (last) { board.forEach((row, k) => paint(k, row)); card.el.classList.add('true'); note.textContent = ''; } else current.forEach(k => paint(k, board[k]));
        fit(el);
        if (past < VERDICT_MS) play(last ? 'right' : 'wrong');
      }),
    ];
    if (last && past < 500) play('roll');
    delete el.dataset.scale;
    requestAnimationFrame(() => fit(el));
  };
  return {
    el,
    update() { if (view.step !== step) light(); },
    close: () => timers.forEach(clearTimeout),
  };
}
