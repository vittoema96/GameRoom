import { h } from '/dom.js';
import { act, confirmBar, draftSaver, finalScreen, header, me, number, progress, roster, score, screen, tint, toast, view, who } from '/room.js';
import { play } from '/sound.js';
import { footer, heading, squeeze } from '/tv-parts.js';
import { tvScreens } from './tv.js';

/**
 * Le schermate comuni a Impostore e Falso d'Autore, che hanno le stesse regole (src/games/impostore/base.js). Cambiano le
 * parole usate (terms), il turno e quello che si vede di ognuno mentre si vota: vedi game().
 */

export const plural = (n, one, many) => (n === 1 ? one : many);

/** La domanda del voto, secondo quanti ne restano da trovare. */
export const whoIs = (terms, hidden) => plural(hidden, `Chi è ${terms.the}?`, `Chi sono ${terms.theMany}?`);

/** Quanti impostori restano da trovare e quanti sbagli sono ancora concessi. */
export function stakes(terms) {
  const { hidden, mistakesLeft } = view;
  return h('p.imp-stakes', {}, h('span', {}, `${hidden} ${plural(hidden, terms.one, terms.many)} da trovare`),
    h('span', {}, mistakesLeft > 1 ? `Potete sbagliare ${mistakesLeft - 1} ${plural(mistakesLeft - 1, 'volta', 'volte')}` : 'Non potete sbagliare'));
}

/**
 * La propria parola, coperta: si scopre toccandola e si richiude da sola, perché chi è vicino non la veda. Da coperta è
 * uguale per tutti.
 */
const PEEK_MS = 3000;

export function peek(terms) {
  const { role } = view;
  let timer = 0;
  const label = h('small');
  const text = h('b');
  const button = h('button.imp-peek', { type: 'button', onclick: () => (timer ? hide() : reveal()) }, label, text);
  const hide = () => {
    clearTimeout(timer);
    timer = 0;
    button.classList.remove('open');
    label.textContent = 'La tua parola';
    text.textContent = 'Tocca per rivederla';
  };
  const reveal = () => {
    timer = setTimeout(hide, PEEK_MS);
    button.classList.add('open');
    label.textContent = role.impostor ? `Sei ${view.impostors > 1 ? terms.a : terms.the}. Indizio` : 'La parola';
    text.textContent = role.text;
  };
  hide();
  return button;
}

const watching = () => (view.watching ? h('p.imp-watching', {}, 'Sei fuori: guardi e non aiuti nessuno.') : null);
export const word = () => `Parola ${view.round} di ${view.rounds}`;

/** Un campo per una parola sola, con la bozza salvata mentre si scrive. send(testo, done) la manda. */
export function wordField({ id, label, placeholder, button, maxLength, draft, send, empty }) {
  const input = h('input', {
    id, type: 'text', value: draft ?? '', maxlength: maxLength, autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'send', placeholder,
    oninput: () => { saver.touch(); paint(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirm(); } },
  });
  const saver = draftSaver(() => send(input.value, false));
  const confirm = () => {
    if (!input.value.trim()) { toast(empty); return; }
    saver.cancel();
    send(input.value.trim(), true);
  };
  const go = h('button.big', { type: 'button', onclick: confirm }, button);
  const paint = () => {
    const closed = me().done || !!screen?.expired;
    input.disabled = closed;
    go.disabled = closed;
    go.textContent = screen?.expired ? 'Tempo scaduto!' : button;
    go.classList.toggle('unready', closed || !input.value.trim());
  };
  return {
    el: h('div.imp-field', {}, h('label', { for: id }, label), input, go),
    update: paint,
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

// ------------------------------------------------------------------ la propria parola

function roleScreen(terms) {
  const { role, impostors } = view;
  const others = roster(undefined, 'guardato');
  let seen = me().done;
  const back = h('div.imp-secret', { hidden: true });
  if (role.impostor) {
    back.append(h('b.imp-badge', {}, `Sei ${impostors > 1 ? terms.a : terms.the}!`), h('small', {}, 'Il tuo indizio'), h('strong', {}, role.text),
      h('p', {}, impostors > 1 ? `Gli altri sanno la parola, tranne ${impostors - 1} ${plural(impostors - 1, terms.one, terms.many)} come te. Fai finta di niente.` : 'Tutti gli altri sanno la parola. Fai finta di niente.'));
  } else {
    back.append(h('small', {}, 'La parola è'), h('strong', {}, role.text), h('p', {}, terms.advice(impostors > 1)));
  }
  const front = h('div.imp-front', {}, h('b', {}, 'Tocca per scoprire'), h('span', {}, 'Non farla vedere a nessuno'));
  const card = h('button.imp-card', { type: 'button', onclick: () => { seen = true; card.classList.toggle('open'); paint(); } }, front, back);
  const bar = confirmBar('Ho visto', () => {
    if (!seen) { toast('Prima guarda la tua parola'); return; }
    card.classList.remove('open');
    act('seen');
  }, () => {}, { verb: 'guardato' });
  bar.el.querySelector('.small').remove();
  const paint = () => {
    const open = card.classList.contains('open');
    front.hidden = open;
    back.hidden = !open;
    bar.update(me().done, seen);
  };
  return {
    el: h('section.imp-role', {}, header(word()), others.el,
      h('p.imp-count', {}, impostors === 1 ? `Tra voi c'è ${terms.a}` : `Tra voi ci sono ${impostors} ${terms.many}`), card, bar.el),
    update() { others.update(); paint(); },
  };
}

// ------------------------------------------------------------------ voto

function voteScreen(terms, evidence) {
  const { ballot, candidates, runoff } = view;
  let choice = view.myVote;
  const proof = evidence();
  // Chi è stato eliminato non vota.
  const votes = p => !view.out.some(o => o.name === p.name);
  const others = roster(votes);
  const count = h('p.hint', { 'aria-live': 'polite' });
  const buttons = candidates.map(({ id, name }) => {
    const mine = id === view.me;
    return tint(h('button.imp-suspect', {
      type: 'button',
      onclick: () => {
        choice = id;
        proof.focus?.(name);
        paint();
        act('accuse', { player: id, ballot }, { quiet: true });
      },
    }, h('b', {}, mine ? `${name} (tu)` : name), proof.of?.(name)), name);
  });
  const paint = () => {
    buttons.forEach((button, k) => {
      const { id } = candidates[k];
      button.disabled = view.watching || id === view.me || !!screen?.expired;
      button.setAttribute('aria-pressed', String(choice === id));
    });
    others.update();
    count.textContent = screen?.expired ? 'Tempo scaduto!' : view.watching ? 'Chi è fuori non vota'
      : choice === null ? 'Parlatene, poi tocca chi sospetti' : `${progress('risposto', votes)}. Puoi ancora cambiare`;
  };
  if (choice !== null) proof.focus?.(candidates.find(c => c.id === choice)?.name);
  return {
    el: h('section.imp-vote', {}, h('div.imp-top', {}, header(runoff ? 'Spareggio' : whoIs(terms, view.hidden), !view.watching), others.el, count), stakes(terms), peek(terms),
      proof.el, h('div.imp-suspects', {}, buttons)),
    update: paint,
  };
}

// ------------------------------------------------------------------ verdetto

/** Prima i voti, dopo un attimo chi era. Chi rientra a metà riprende da dove sono gli altri. */
const SUSPENSE_MS = 3600;
const ROLL_MS = 1200;

/** Uguale sui telefoni e, con tv, sullo schermo comune. */
export function verdictScreen(terms, tv = false) {
  const { name, itsMe, caught, coin, tally } = view;
  const voted = tally.filter(t => t.voters.length);
  // In tanti i voti si sparpagliano: l'esito deve restare a vista.
  const rows = voted.slice(0, 4);
  const rest = voted.slice(4).map(t => t.name);
  const list = h('ul.imp-tally', {}, rows.map((t, k) => {
    const li = h(`li${t.name === name ? '.top' : ''}`, {}, h('div', {}, who(t.name), h('b', {}, plural(t.voters.length, '1 voto', `${t.voters.length} voti`))), h('small', {}, `da ${new Intl.ListFormat('it').format(t.voters)}`));
    li.style.animationDelay = `${Math.min(1.2, k * .2)}s`;
    return li;
  }));
  const stamp = h(`b.imp-stamp${caught ? '.caught' : ''}`, { hidden: true }, caught ? `Era ${terms.a}!` : terms.wasGood);
  const after = h('p.hint', { hidden: true }, caught ? (itsMe ? 'Hai ancora un\'occasione: indovina la parola' : `${name} sta provando a indovinare la parola…`)
    : view.mistakesLeft > 0 ? `${plural(view.hidden, `${terms.The} è ancora tra voi`, `Ci sono ancora ${view.hidden} ${terms.many} tra voi`)}` : 'Era l\'ultimo errore possibile');
  const left = SUSPENSE_MS - (view.totalMs - view.remainingMs);
  const drums = left > ROLL_MS ? setTimeout(play, left - ROLL_MS, 'roll') : 0;
  const timer = setTimeout(() => {
    stamp.hidden = after.hidden = false;
    if (tv) squeeze(el);
    if (left > 0) play(caught ? 'right' : 'wrong');
  }, Math.max(0, left));
  const foot = tv ? footer() : null;
  const el = h(`section.imp-verdict${tv ? '.imp-tv' : ''}`, {}, tv ? heading('Il verdetto') : header('Il verdetto', false), h('div.imp-votes', {}, rows.length ? list : h('p.hint', {}, 'Non ha votato nessuno'), rest.length ? h('p.imp-rest', {}, `Voti anche a ${new Intl.ListFormat('it').format(rest)}`) : null),
    h('div.imp-out', {}, h('p', {}, coin ? 'Ancora pari: la monetina dice' : 'Esce'), tint(h('h1', {}, name), name), stamp, after), foot?.el);
  if (tv) squeeze(el);
  return {
    el,
    update: foot?.update,
    close: () => { clearTimeout(drums); clearTimeout(timer); },
  };
}

// ------------------------------------------------------------------ ultima occasione

function guessScreen(terms) {
  const { itsMe, name, maxLength, draft } = view;
  const title = header('Ultima occasione', itsMe);
  if (!itsMe) {
    return { el: h('section.imp-guess', {}, title, h('div.imp-out', {}, tint(h('h1', {}, name), name), h('p', {}, 'sta provando a indovinare la parola.'), h('p.hint', {}, 'Com\'è andata si scopre alla fine.'))) };
  }
  const field = wordField({
    id: 'imp-guess', label: 'Qual era la parola segreta?', placeholder: 'Prova a indovinare', button: 'È questa', maxLength, draft, empty: 'Scrivi una parola',
    send: (text, done) => act('guess', { text, done }, { quiet: !done }),
  });
  return { ...field, el: h('section.imp-guess', {}, title, h('p.imp-hint', {}, 'Il tuo indizio era ', h('b', {}, view.role.text)), field.el, h('p.hint', {}, `Se la indovini prendi ${number(view.guessPoints)} punti.`)) };
}

// ------------------------------------------------------------------ risultato

function resultScreen(terms, evidence) {
  const { winner, word: secret, hint, culprits, won, guesses, guessPoints, gain, why } = view;
  const bad = winner === 'impostors';
  return {
    el: h(`section.imp-result${bad ? '.bad' : ''}`, {}, header(word(), false),
      h('h2.imp-winner', {}, bad ? plural(culprits.length, `Vince ${terms.the}!`, `Vincono ${terms.theMany}!`) : `Vincono ${terms.theGood}!`),
      score(gain, { lead: won ? 'Hai vinto! ' : '', none: 'Niente punti con questa parola', from: [['vittoria', why.win], [plural(why.hits, '1 voto giusto', `${why.hits} voti giusti`), why.vote], ['parola', why.guess]], least: won ? 2 : 1 }),
      h('div.imp-secret.told', {}, h('small', {}, 'La parola era'), h('strong', {}, secret), h('p', {}, `Indizio: ${hint}`)),
      h('div.imp-culprits', {}, h('span', {}, plural(culprits.length, `${terms.The} era`, `${terms.TheMany} erano`)), culprits.map(who)),
      guesses.map(g => h(`p.imp-try${g.right ? '.right' : ''}`, {}, who(g.name), g.right ? ` ha indovinato la parola: +${number(guessPoints)}` : ` ha tentato con «${g.text}»`)),
      evidence().el),
  };
}

/**
 * Un gioco di questa famiglia. turn è la schermata del turno; evidence() dà quello che si è visto finora, { el, of(nome),
 * focus(nome) }: of è cosa mostrare sotto ogni sospettato, focus mette in risalto il suo lavoro. scene() è lo stesso per lo schermo comune: vedi tv.js. nickname e extra vanno nella schermata finale.
 */
export function game({ cover, timer, music, finale, how, terms, turn, evidence, nickname, extra, banner, scene }) {
  return {
    cover,
    timer,
    music,
    finale,
    // Il tempo lo vede solo chi ha qualcosa da fare, ma la musica è la stessa per tutti.
    tense: ['TURN', 'VOTE', 'GUESS'],
    how,
    nickname: () => nickname,
    screens: {
      ROLE: () => roleScreen(terms),
      TURN: turn,
      VOTE: () => voteScreen(terms, evidence),
      VERDICT: () => verdictScreen(terms),
      GUESS: () => guessScreen(terms),
      RESULT: () => resultScreen(terms, evidence),
      FINAL: () => finalScreen(extra?.() ?? null),
    },
    tv: tvScreens(terms, scene),
    key: v => [v.phase, v.round, v.phase === 'TURN' ? v.turn : v.ballot].join('/'),
    announce: v => ({
      ROLE: [`Parola ${v.round}`, 'Guardala senza farla vedere'],
      TURN: v.mine ? ['Tocca a te!', banner] : undefined,
      VOTE: v.runoff ? ['Spareggio!', 'Si rivota tra chi è in testa'] : ['Al voto!', whoIs(terms, v.hidden)],
    })[v.phase],
    summary: ({ ROUNDS }) => plural(ROUNDS, '1 parola', `${ROUNDS} parole`),
  };
}

/** A che giro si è. Dopo un voto se ne fa uno solo. */
export const lapTitle = () => (view.laps > 1 ? `Giro ${view.lap} di ${view.laps}` : view.again ? 'Un altro giro' : 'Un giro solo');

/** Di chi è il turno, in grande, e il giro: una casella a testa col colore di ognuno. Anche sullo schermo comune, dove nessuna è la propria. */
export function stage(doing) {
  const { line, at, turnOf } = view;
  const own = me()?.name;
  return h('div.imp-stage', {}, h('div.imp-now', {}, who(turnOf), h('p', {}, doing, h('span.imp-dots', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')))),
    h('ol.imp-lap', { role: 'img', 'aria-label': `Turno ${at + 1} di ${line.length}` }, line.map((name, k) => tint(h(`li${k < at ? '.did' : k === at ? '.now' : ''}`, {}, name === own ? 'tu' : ''), name))));
}

/** In testa al turno: di chi è, a che punto è il giro e la propria parola. */
export function turnTop(terms) {
  const { mine } = view;
  return [header(mine ? 'Tocca a te' : lapTitle(), mine), mine ? null : stage(terms.doing), peek(terms), watching()];
}
