import { h } from '/dom.js';
import { act, confirmBar, draftSaver, endBar, header, me, ranking, roster, screen, tint, toast, view, who } from '/room.js';
import { play } from '/sound.js';
import { cover } from './cover.js';

/** Le schermate di Bugiardo. Le regole stanno in src/games/bugiardo. */
export const bugiardo = {
  cover,
  how: [
    ['pen', 'Completa una frase vera con una bugia'],
    ['speech', 'Trova la verità tra le bugie degli altri'],
    ['crown', 'Fai punti se la trovi e se qualcuno ti crede'],
  ],

  screens: { WRITE: writeScreen, VOTE: voteScreen, REVEAL: revealScreen, FINAL: finalScreen },

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({
    WRITE: [`Frase ${v.round}`, 'Inventa una bugia credibile'],
    VOTE: ['Chi mente?', 'Una sola risposta è vera'],
  })[v.phase],

  summary: ({ ROUNDS }) => `${ROUNDS} frasi`,
};

const title = () => `Frase ${view.round} di ${view.rounds}`;

/** La frase, con lo spazio vuoto riempito da fill(testo). */
function sentence() {
  const [before, after] = view.text.split('___');
  const gap = h('span.bug-gap');
  const source = h('small.bug-source', { hidden: !view.about }, view.about ?? '');
  return {
    el: h('div.bug-card', {}, h('small', {}, view.topic), h('p', {}, before, gap, after), source),
    fill(text) {
      gap.textContent = text;
      gap.classList.toggle('empty', !text);
    },
  };
}

// ------------------------------------------------------------------ scrivere la bugia

function writeScreen() {
  const { round } = view;
  let { right } = view;
  const others = roster();
  const card = sentence();
  const input = h('input', {
    id: 'bug-lie', type: 'text', value: view.draft ?? '', maxlength: view.maxLength, autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'done',
    placeholder: 'Scrivi una bugia credibile',
    oninput: () => { saver.touch(); paint(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirm(); } },
  });
  const count = h('small');
  const truth = h('div.bug-right', { role: 'alert' });
  const send = done => act('lie', () => ({ round, text: input.value, done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const confirm = () => {
    if (!input.value.trim()) { toast('Scrivi prima la tua bugia'); return; }
    input.blur();
    saver.cancel();
    send(true);
  };
  const bar = confirmBar('Confermo la bugia', confirm, () => send(false));
  const paint = () => {
    const { done } = me();
    card.fill(input.value.trim());
    truth.hidden = done || !right;
    input.disabled = done || !!screen?.expired;
    count.textContent = `${input.value.length}/${view.maxLength}`;
    bar.update(done, !!input.value.trim());
  };
  const tell = () => {
    truth.replaceChildren(h('b', {}, 'È la risposta giusta!'), h('span', {}, 'Ora scrivine un\'altra, falsa, per ingannare gli altri.'));
  };
  if (right) tell();
  card.fill(input.value.trim());
  return {
    el: h('section.bug-write', {}, header(title()), others.el, card.el, truth,
      h('div', {}, h('div.bug-label', {}, h('label', { for: 'bug-lie' }, 'La tua bugia'), count), input), bar.el),
    update() {
      others.update();
      if (view.right > right) {
        ({ right } = view);
        tell();
        saver.cancel();
        input.value = '';
        paint();
        navigator.vibrate?.([80, 60, 80]);
        input.focus();
        return;
      }
      paint();
    },
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

// ------------------------------------------------------------------ trovare la verità

function voteScreen() {
  const { round, options, mine } = view;
  let choice = view.myVote;
  const card = sentence();
  const count = h('p.hint', { 'aria-live': 'polite' });
  const buttons = options.map((text, k) => h(`button.bug-option${k === mine ? '.bug-own' : ''}`, {
    type: 'button',
    onclick: () => {
      choice = k;
      paint();
      act('vote', { round, option: k }, { quiet: true });
    },
  }, h('span', {}, text), k === mine ? h('small', {}, 'La tua bugia') : null));
  const paint = () => {
    card.fill(choice === null ? '' : options[choice]);
    buttons.forEach((button, k) => {
      button.disabled = k === mine || !!screen?.expired;
      button.setAttribute('aria-pressed', String(choice === k));
    });
    const online = view.players.filter(p => p.connected);
    count.textContent = screen?.expired ? 'Tempo scaduto!' : choice === null ? 'Tocca quella che secondo te è vera'
      : `Hanno scelto ${online.filter(p => p.done).length} su ${online.length}. Puoi ancora cambiare`;
  };
  return {
    el: h('section.bug-vote', {}, h('div.bug-top', {}, header(title()), card.el, count), h('div.bug-options', {}, buttons)),
    update: paint,
  };
}

// ------------------------------------------------------------------ rivelazione

/** Una risposta si illumina, poi si vede chi l'ha scelta e infine che cos'era. Chi rientra a metà riprende da dove sono gli altri. */
const VOTERS_MS = 1000;
const VERDICT_MS = 2600;
const SETTLE_MS = [150, 800];

/** La lista resta quella tra cui si è scelto: quello che si svela rimane scritto sulla sua riga. */
function revealScreen() {
  const card = sentence();
  const note = h('div.bug-note', { 'aria-live': 'polite' });
  const rows = view.board.map(({ text, mine }) => {
    const story = h('div.bug-story');
    const badge = h('small', {}, mine ? 'La tua bugia' : '');
    return { el: h('li.bug-row', {}, h('div', {}, h('span', {}, text), badge), story), story, badge };
  });
  const top = h('div.bug-top', {}, header(title()), card.el, note);
  let step = -1;
  /** La riga da tenere in vista, tra quelle illuminate. */
  let aimed = 0;
  let timers = [];

  const names = (label, list) => h('p', {}, h('i', {}, label), list.map(who));
  const showVoters = k => {
    const { voters, truth } = view.board[k];
    rows[k].story.replaceChildren(voters.length ? names(voters.length > 1 ? 'L\'hanno scelta' : 'L\'ha scelta', voters) : h('p', {}, h('i', {}, truth ? 'Non l\'ha trovata nessuno' : 'Non ci è cascato nessuno')));
  };
  const showVerdict = k => {
    const { truth, authors, voters, points } = view.board[k];
    showVoters(k);
    rows[k].el.classList.add(truth ? 'true' : 'false');
    rows[k].badge.textContent = truth ? 'Verità!' : 'Bugia!';
    if (!truth) rows[k].story.append(authors.length ? names(authors.length > 1 ? 'L\'hanno scritta' : 'L\'ha scritta', authors) : h('p', {}, h('i', {}, 'L\'ha inventata il gioco')));
    if (voters.length && (truth || authors.length)) rows[k].story.append(h('b', {}, `+${points}${(truth ? voters : authors).length > 1 ? ' a testa' : ''}`));
  };
  const finish = () => {
    rows.forEach((_, k) => showVerdict(k));
    const [truth] = view.current;
    card.fill(view.board[truth].text);
    card.el.classList.add('true');
    const { points } = view.ranking.find(r => r.id === view.me);
    const place = view.ranking.findIndex(r => r.points === points) + 1;
    rows[truth].story.append(h('a', { href: view.url, target: '_blank', rel: 'noopener noreferrer' }, `Fonte: ${view.about}`));
    note.replaceChildren(h(`p.bug-gain${view.gain ? '' : '.none'}`, {}, view.gain ? `+${view.gain} punti` : 'Niente punti'), h('p', {}, `Sei al ${place}º posto con ${points}`));
  };

  /** Porta in vista la riga illuminata, sotto la frase che resta in alto. */
  const focus = behavior => {
    const { el } = rows[aimed];
    el.style.scrollMarginTop = `${top.offsetHeight + 12}px`;
    el.scrollIntoView({ block: 'nearest', behavior });
  };
  const light = () => {
    timers.forEach(clearTimeout);
    ({ step } = view);
    const { current, board } = view;
    const last = !!view.ranking;
    const past = view.totalMs - view.remainingMs;
    const together = current.length > 1;
    board.forEach((row, k) => { if (!current.includes(k) && row.voters && !last) showVerdict(k); });
    rows.forEach(({ el }, k) => el.classList.toggle('lit', current.includes(k)));
    if (!together) card.fill(board[current[0]].text);
    note.replaceChildren(h('p', {}, last ? 'E la verità è…' : together ? 'In ognuna è cascata una persona sola' : 'Vero o falso?'));
    [aimed] = current;
    focus(past < 1000 ? 'smooth' : 'auto');
    const at = (ms, run) => setTimeout(run, Math.max(0, ms - past));
    // La riga cresce e deve restare tutta in vista. Se la pagina si allunga ancora lo scorrimento si ferma prima: si ripete.
    const settle = ms => SETTLE_MS.map(wait => at(ms + wait, () => focus('smooth')));
    timers = [
      at(VOTERS_MS, () => { current.forEach(showVoters); if (past < VOTERS_MS) play('pop'); }), ...settle(VOTERS_MS),
      at(VERDICT_MS, () => {
        if (last) finish();
        else current.forEach(showVerdict);
        if (past < VERDICT_MS) play(last ? 'right' : 'wrong');
      }), ...settle(VERDICT_MS),
    ];
    if (last && past < 500) play('roll');
    // Quelle svelate insieme possono non stare tutte sullo schermo: si scorrono una dopo l'altra.
    const each = (view.totalMs - VERDICT_MS - 1500) / current.length;
    current.slice(1).forEach((k, n) => timers.push(at(VERDICT_MS + 1000 + (n + 1) * each, () => { aimed = k; focus('smooth'); })));
  };
  return {
    el: h('section.bug-reveal', {}, top, h('ul.bug-board', {}, rows.map(r => r.el))),
    update() { if (view.step !== step) light(); },
    close: () => timers.forEach(clearTimeout),
  };
}

// ------------------------------------------------------------------ classifica

function finalScreen() {
  const [{ points }] = view.standings;
  const winners = view.standings.filter(r => r.points === points);
  const end = endBar();
  return {
    el: h('section.final', {}, h('p.title', {}, points ? (winners.length > 1 ? 'I più bugiardi, a pari punti' : 'Il più bugiardo') : 'Nessuno ha fatto punti'),
      points ? h('div.podium', {}, winners.map(w => tint(h('h1', {}, w.name), w.name))) : null, ranking(view.standings),
      h('details.bug-facts', {}, h('summary', {}, 'Tutto vero: ecco le fonti'), h('ul', {}, view.facts.map(({ text, answer, about, url }) => {
        const [before, after] = text.split('___');
        return h('li', {}, h('p', {}, before, h('b', {}, answer), after), h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, about));
      }))), end.el),
    update: end.update,
  };
}
