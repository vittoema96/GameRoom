import { h } from '/dom.js';
import { act, finalScreen, header, progress, roster, score, screen, view, who } from '/room.js';
import { play } from '/sound.js';
import { avatar, cover } from './cover.js';
import { finale, music } from './music.js';

/** Le schermate di Una Stella. Le regole stanno in src/games/stella. */
export const stella = {
  cover,
  music,
  finale,
  how: [
    ['speech', 'Leggi una recensione vera e assurda'],
    ['help', 'Scegli tra quattro risposte di che cosa parla'],
    ['crown', 'Fai punti se indovini'],
  ],

  nickname: many => (many ? 'Clienti dell\'anno' : 'Cliente dell\'anno'),

  screens: { GUESS: guessScreen, RESULT: resultScreen, FINAL: reviewsScreen },

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({ GUESS: [`Recensione ${v.round}`, 'Di che cosa parla?'] })[v.phase],

  summary: ({ ROUNDS }) => (ROUNDS === 1 ? '1 recensione' : `${ROUNDS} recensioni`),
};

const title = () => `Recensione ${view.round} di ${view.rounds}`;

/** La faccia di chi scrive, secondo le stelle che ha dato; 0 se non si sa. */
const mood = n => (!n ? 'calm' : n < 3 ? 'angry' : n > 3 ? 'happy' : 'calm');

/** La recensione come su un sito. Il soggetto resta coperto fino a name(risposta); se non si sa quante stelle ha, non se ne parla. */
function card() {
  const { stars, text } = view;
  const subject = h('b.one-hidden', { 'aria-label': 'Nascosto' });
  const photo = h('span.one-photo', { 'aria-hidden': 'true' }, '?');
  const el = h('article.one-card', {},
    h('div.one-subject', {}, photo, h('p', {}, h('small', {}, 'Recensione di'), subject)),
    h('div.one-author', {}, avatar(mood(stars)), h('span', {}, 'Cliente anonimo'),
      stars ? h('span.one-rating', { role: 'img', 'aria-label': stars === 1 ? '1 stella su 5' : `${stars} stelle su 5` }, '★'.repeat(stars), h('i', {}, '★'.repeat(5 - stars))) : null),
    h('p.one-text', {}, text));
  return {
    el,
    name(answer) {
      subject.removeAttribute('aria-label');
      subject.textContent = answer;
      photo.textContent = '★';
      el.classList.add('known');
    },
  };
}

// ------------------------------------------------------------------ scegliere

function guessScreen() {
  const { round, options } = view;
  let choice = view.myVote;
  const others = roster();
  const count = h('p.hint', { 'aria-live': 'polite' });
  const buttons = options.map((text, k) => h('button.one-option', {
    type: 'button',
    onclick: () => {
      choice = k;
      paint();
      act('vote', { round, option: k }, { quiet: true });
    },
  }, text));
  const paint = () => {
    buttons.forEach((button, k) => {
      button.disabled = !!screen?.expired;
      button.setAttribute('aria-pressed', String(choice === k));
    });
    others.update();
    count.textContent = screen?.expired ? 'Tempo scaduto!' : choice === null ? 'Di che cosa parla?' : `${progress()}. Puoi ancora cambiare`;
  };
  return { el: h('section.one-guess', {}, header(title()), others.el, card().el, count, h('div.one-options', {}, buttons)), update: paint };
}

// ------------------------------------------------------------------ risultato

/** Prima tutti i voti, poi cadono le tre sbagliate e per ultima resta quella giusta. Sta tutto dentro COUNT_MS. */
const VOTES_MS = 700;
const FALL_MS = [2200, 3500, 4800];
const TRUTH_MS = 6500;

function resultScreen() {
  const { options, right, order, voters, missing, myVote } = view;
  const past = view.totalMs - view.remainingMs;
  const review = card();
  const note = h('div.one-note', { 'aria-live': 'polite' }, h('p', {}, 'Che cosa avete scelto?'));
  const rows = options.map((text, k) => {
    const names = h('div.one-voters');
    return { el: h(`li.one-row${k === myVote ? '.one-mine' : ''}`, {}, h('span', {}, text), names), names };
  });
  const showVotes = () => rows.forEach(({ names }, k) => names.replaceChildren(...(voters[k].length ? voters[k].map(who) : [h('small', {}, 'Nessuno')])));
  const finish = () => {
    rows[right].el.classList.add('right');
    review.name(options[right]);
    note.replaceChildren(score(view.gain, { none: myVote === null ? 'Non hai risposto' : 'Niente punti' }));
    link.hidden = false;
  };
  const link = h('p.one-source', { hidden: true }, missing.length ? h('span', {}, 'Senza risposta: ', missing.map(who)) : null,
    h('a', { href: view.url, target: '_blank', rel: 'noopener noreferrer' }, `Fonte: ${view.about}`));
  // Chi rientra a metà vede subito quello che è già successo, senza suoni.
  const steps = [
    [VOTES_MS, showVotes, 'pop'],
    ...order.map((k, n) => [FALL_MS[n], () => rows[k].el.classList.add('wrong'), 'wrong']),
    [FALL_MS[2] + 400, () => {}, 'roll'],
    [TRUTH_MS, finish, view.gain ? 'right' : 'hit'],
  ];
  const timers = [];
  for (const [ms, run, sound] of steps) {
    if (past >= ms) run();
    else timers.push(setTimeout(() => { run(); play(sound); }, ms - past));
  }
  return {
    el: h('section.one-result', {}, header(title(), false), review.el, note, h('ul.one-options', {}, rows.map(r => r.el)), link),
    close: () => timers.forEach(clearTimeout),
  };
}

// ------------------------------------------------------------------ classifica

function reviewsScreen() {
  return finalScreen(h('details.facts', {}, h('summary', {}, 'Tutte vere: ecco le fonti'), h('ul', {}, view.reviews.map(r => h('li', {}, h('p', {}, `«${r.text}» `, h('b', {}, r.answer)),
    h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.about))))));
}
