import { h } from '/dom.js';
import { act, confirmBar, draftSaver, endBar, header, me, ranking, roster, screen, tint, toast, view, who } from '/room.js';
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

  key: v => [v.phase, v.round, v.step].join('/'),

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

/** Prima si vede chi l'ha scelta, dopo un attimo che cos'era. Chi rientra a metà riprende da dove sono gli altri. */
const SUSPENSE_MS = 2400;

function revealScreen() {
  const { truth, option, voters, authors, points, gain, url } = view;
  const card = sentence();
  card.fill(option);
  card.el.classList.add('told');
  const picked = h('div.bug-picked', {}, h('h2', {}, voters.length ? (voters.length === 1 ? 'L\'ha scelta' : 'L\'hanno scelta') : 'Non l\'ha scelta nessuno'),
    h('div.bug-names', {}, voters.map((name, k) => {
      const el = who(name);
      el.style.animationDelay = `${Math.min(1.6, k * .25)}s`;
      return el;
    })));
  const verdict = h(`div.bug-verdict${truth ? '.truth' : ''}`, { hidden: true }, h('b.bug-stamp', {}, truth ? 'Verità!' : 'Bugia!'));
  if (truth) {
    const { points: total } = view.ranking.find(r => r.id === view.me);
    const place = view.ranking.findIndex(r => r.points === total) + 1;
    verdict.append(...[
      voters.length ? h('p', {}, voters.length === 1 ? `+${points} punti a chi ha indovinato` : `+${points} punti a testa`) : null,
      h('a.bug-link', { href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Leggi la fonte'),
      h(`p.bug-gain${gain ? '' : '.none'}`, {}, gain ? `Con questa frase: +${gain} punti` : 'Niente punti con questa frase'),
      h('p.hint', {}, `Sei al ${place}º posto con ${total} punti`)].filter(Boolean));
  } else if (authors.length) {
    verdict.append(h('p', {}, authors.length === 1 ? 'L\'ha scritta' : 'L\'hanno scritta'), h('div.bug-names', {}, authors.map(who)),
      h('p.bug-points', {}, `+${points} punti${authors.length > 1 ? ' a testa' : ''}`));
  } else {
    verdict.append(h('p', {}, 'Questa l\'ha inventata il gioco: niente punti per nessuno.'));
  }
  const left = SUSPENSE_MS - (view.totalMs - view.remainingMs);
  const timer = setTimeout(() => {
    verdict.hidden = false;
    card.el.classList.add(truth ? 'true' : 'false');
  }, Math.max(0, left));
  return {
    el: h('section.bug-reveal', {}, header(title()), card.el, picked, verdict),
    close: () => clearTimeout(timer),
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
