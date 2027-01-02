import { burst, icon } from '/art.js';
import { h } from '/dom.js';
import { dye, Pad, picture } from '/drawing.js';
import { act, clock, confirmBar, cutShort, draftSaver, endBar, header, me, progress, ranking, readyBar, roster, score, screen, tint, toast, view, who } from '/room.js';
import { play } from '/sound.js';
import { shareToggle, sync } from './archive.js';
import { cover } from './cover.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { shirt } from './shirt.js';
import { tv } from './tv.js';

/** Le schermate di T-KO. Le regole stanno in src/games/tko. */
export const tko = {
  cover,
  music,
  finale,
  how,

  /** L'archivio risponde alla stanza a ogni vista, e nel menu si può restarne fuori. */
  sync,
  option: shareToggle,

  /** Nella classifica totale: qui la fine del gioco è delle magliette. */
  nickname: () => 'Stilista da KO',

  screens: {
    DRAW: drawScreen, SLOGANS: sloganScreen, MATCH: matchScreen, LOOK: voteScreen, VOTE: voteScreen, RESULT: resultScreen,
    BREAK: breakScreen, FINAL: finalScreen,
  },
  tv,

  /** Il voto si apre sulla stessa schermata in cui si guardano le magliette, senza ridisegnarla. */
  key: v => [v.phase === 'LOOK' ? 'VOTE' : v.phase, v.next, v.gameRound, v.round, v.match?.index, v.match?.stage].join('/'),

  announce: v => ({
    DRAW: v.round === 1 && v.gameRounds > 1
      ? [`Round ${v.gameRound}`, v.rounds === 1 ? 'Un disegno a testa' : `${v.rounds} disegni a testa`]
      : [`Disegno ${v.round}`, 'Disegna!'],
    SLOGANS: ['Slogan!', 'Scrivine quanti ne vuoi'],
    MATCH: ['Spogliatoio', v.shirts === 1 ? 'Componi la maglietta' : 'Componi le magliette'],
    LOOK: { semifinal: ['Semifinale', 'Chi vince va in finale'], final: ['Finale!', 'Chi vince è la campionessa'] }[v.match?.stage],
  })[v.phase],

  /** Riassunto delle impostazioni, per la lobby. */
  summary({ ROUNDS, FIRST_DRAWINGS, SECOND_DRAWINGS }) {
    const drawings = [FIRST_DRAWINGS, SECOND_DRAWINGS].slice(0, ROUNDS).join(' + ');
    return `${ROUNDS} round, ${drawings} ${drawings === '1' ? 'disegno' : 'disegni'}`;
  },
};

// ------------------------------------------------------------------ disegno

let ideas = null;

/** Suggerimenti in ordine casuale, senza ripetizioni finché non sono finiti. */
async function nextIdea() {
  if (!ideas?.length) {
    const res = await fetch('/games/tko/suggerimenti.txt');
    if (!res.ok) throw new Error('Suggerimenti non disponibili');
    ideas = (await res.text()).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    for (let k = ideas.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [ideas[k], ideas[j]] = [ideas[j], ideas[k]];
    }
  }
  return ideas.pop();
}

function ideaBar() {
  const text = h('p', { 'aria-live': 'polite' }, 'Sei a corto di idee?');
  const button = h('button.small', {
    type: 'button',
    onclick: async () => {
      try {
        text.textContent = await nextIdea();
        button.lastChild.textContent = 'Un\'altra';
      } catch { toast('Suggerimenti non disponibili'); }
    },
  }, icon('bulb'), h('span', {}, 'Idea'));
  return h('div.idea', {}, text, button);
}

function drawScreen() {
  const round = view.round;
  const send = (done, quiet) => act('draw', () => ({ round, ...pad.sheet, done }), { quiet });
  const saver = draftSaver(send);
  const pad = new Pad(view.draft ?? { fabric: 0, strokes: [] }, () => { saver.touch(); refresh(); });
  const tool = (name, label, run) =>
    h('button.square', { type: 'button', 'aria-label': label, title: label, onclick: run }, icon(name));
  const bar = confirmBar('Ho finito', () => {
    if (pad.blank) { toast('Il foglio è ancora vuoto'); return; }
    saver.cancel();
    send(true);
  }, () => send(false), { verb: 'finito', extras: [tool('undo', 'Annulla l\'ultimo tratto', () => pad.undo()), tool('trash', 'Cancella tutto', () => pad.clear())] });
  const others = roster(undefined, 'finito');
  const el = h('section.draw', {}, header(view.rounds === 1 ? 'Un disegno' : `Disegno ${round} di ${view.rounds}`), others.el,
    ideaBar(), pad.sheetView(), pad.toolbar(), bar.el);
  const refresh = () => {
    const closed = me().done || !!screen?.expired;
    pad.lock(closed);
    el.classList.toggle('closed', closed);
    bar.update(me().done, !pad.blank);
    others.update();
  };
  return { el, update: refresh, expire: () => saver.flush(), close: () => saver.cancel() };
}

// ------------------------------------------------------------------ pausa: si riparte quando sono tutti pronti

/** Cosa è finito e cosa comincia, uguale sullo schermo comune. */
export const between = () => ({
  SLOGANS: ['Disegni finiti!', 'Ora si scrivono gli slogan'],
  MATCH: ['Slogan finiti!', `Ora ognuno compone ${view.shirts === 1 ? 'la sua maglietta' : 'le sue magliette'} con disegni e slogan degli altri`],
  LOOK: ['Magliette pronte!', 'Ora si sale sul ring: vince la più votata'],
})[view.next];

function breakScreen() {
  if (view.next === 'DRAW' || view.next === 'FINALS') return podiumScreen();
  const { next, code } = view;
  const [title, text] = between();
  const work = {
    SLOGANS: () => h('div.mine', {}, view.myDrawings.map(d => dye(h('div.thumb', {}, picture(code, d.id)), d.fabric))),
    MATCH: () => h('p.total', {}, h('b', {}, String(view.written)), 'slogan in tutto'),
    LOOK: () => h('div.mine', {}, view.myShirts.map(s => shirt(code, s))),
  }[next];
  const bar = readyBar();
  return {
    el: h('section.break', {}, h('h1', {}, title), work(), h('p.hint', {}, text), bar.list, bar.el),
    update: bar.update,
  };
}

// ------------------------------------------------------------------ slogan

function sloganScreen() {
  let texts = [...(view.draft?.texts ?? [])];
  // Qui nessuno finisce prima: si vede quanto state scrivendo.
  const others = roster(() => false, '', () => {
    const written = view.players.reduce((sum, p) => sum + (p.count ?? 0), 0);
    return written === 1 ? '1 slogan scritto finora' : `${written} slogan scritti finora`;
  });
  const input = h('textarea', {
    id: 'slogan', value: view.draft?.typed ?? '', rows: 2, maxLength: view.maxLength, enterkeyhint: 'enter', autocapitalize: 'characters', placeholder: 'Una frase, un motto o anche solo una parola',
    oninput: () => { saver.touch(); refresh(); },
    onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); add(); } },
  });
  const list = h('ol.written');
  const count = h('h2');
  const typed = () => input.value.trim();
  /** La frase ancora nella casella viaggia a parte: vale se scade il tempo, ma non è ancora aggiunta. */
  const send = (_, quiet) => act('slogans', () => ({ texts, typed: typed() }), { quiet });
  const saver = draftSaver(send);
  /** Una frase aggiunta o tolta parte subito, così gli altri vedono il contatore cambiare. */
  const commit = () => {
    saver.cancel();
    send(false);
    paint();
  };
  const add = () => {
    if (!typed()) { toast('Scrivi qualcosa prima'); input.focus(); return; }
    if (texts.some(t => t.toLowerCase() === typed().toLowerCase())) { toast('Questo l\'hai già scritto'); return; }
    texts.push(typed());
    input.value = '';
    input.focus();
    commit();
  };
  const remove = text => {
    texts = texts.filter(t => t !== text);
    commit();
  };
  const paint = () => {
    list.replaceChildren(...[...texts].reverse().map(t => h('li', {}, h('span', {}, t),
      h('button.remove', { type: 'button', 'aria-label': `Togli: ${t}`, onclick: () => remove(t) }, icon('close')))));
    refresh();
  };
  const plus = h('button.big', { type: 'button', onclick: add }, 'Aggiungi');
  const el = h('section.slogans', {}, header('Scrivi slogan'), others.el,
    h('div', {}, h('label', { for: 'slogan' }, 'Scrivine quanti ne vuoi'), h('div.compose', {}, input, plus)),
    count, list);
  const refresh = () => {
    const closed = !!screen?.expired;
    input.disabled = plus.disabled = closed;
    plus.textContent = closed ? 'Tempo scaduto!' : 'Aggiungi';
    plus.classList.toggle('unready', !typed());
    el.classList.toggle('closed', closed);
    count.textContent = texts.length ? `I tuoi slogan: ${texts.length}` : '';
    others.update();
  };
  paint();
  return { el, neverDone: true, update: refresh, expire: () => saver.flush(), close: () => saver.cancel() };
}

// ------------------------------------------------------------------ abbinamento

function matchScreen() {
  const { shirts: total, handDrawings, handSlogans, code } = view;
  const made = Array.from({ length: total }, (_, k) => {
    const saved = view.draft?.[k];
    return { d: saved?.[0] ?? null, s: saved?.[1] ?? null };
  });
  let active = 0;
  const others = roster(undefined, 'finito');
  const complete = m => m.d !== null && m.s !== null;
  const send = (done, quiet) => act('match', () => ({ pairs: made.filter(complete).map(m => [m.d, m.s]), done }), { quiet });
  const saver = draftSaver(send);
  const preview = h('div.preview');
  const tabs = h('div.tabs', { hidden: total === 1 });

  /** Un pezzo già usato su un'altra maglietta si sposta su questa. */
  const pick = (part, k) => {
    for (const m of made) if (m[part] === k) m[part] = null;
    made[active][part] = k;
    saver.touch();
    paint();
    refresh();
  };
  const choice = (spec, part, k, label, ...content) =>
    h(spec, { type: 'button', 'aria-label': label, onclick: () => pick(part, k) }, ...content);
  const drawingButtons = handDrawings.map((d, k) => dye(choice('button.thumb', 'd', k, `Disegno ${k + 1}`, picture(code, d.id)), d.fabric));
  const sloganButtons = handSlogans.map((text, k) => choice('button.phrase', 's', k, text, text));

  const paint = () => {
    const m = made[active];
    preview.replaceChildren(shirt(code, { drawing: handDrawings[m.d]?.id, fabric: handDrawings[m.d]?.fabric, slogan: handSlogans[m.s] }));
    for (const [buttons, part] of [[drawingButtons, 'd'], [sloganButtons, 's']]) {
      buttons.forEach((b, k) => {
        b.setAttribute('aria-pressed', String(m[part] === k));
        b.classList.toggle('used', made.some(o => o !== m && o[part] === k));
      });
    }
    tabs.replaceChildren(...made.map((o, k) => h('button', {
      type: 'button', 'aria-pressed': String(k === active), onclick: () => { active = k; paint(); },
    }, `Maglietta ${k + 1}${complete(o) ? ' ✓' : ''}`)));
  };
  const bar = confirmBar(total === 1 ? 'Manda sul ring' : 'Manda tutte sul ring', () => {
    const missing = made.findIndex(m => !complete(m));
    if (missing >= 0) {
      active = missing;
      paint();
      toast(made[missing].d === null ? 'Scegli un disegno' : 'Scegli uno slogan');
      return;
    }
    saver.cancel();
    send(true);
  }, () => send(false), { verb: 'finito' });
  const el = h('section.match', {}, header(total === 1 ? 'Crea la maglietta' : 'Crea le magliette'), others.el,
    tabs, preview, h('div.thumbs', {}, drawingButtons), h('div.phrases', {}, sloganButtons), bar.el);
  const refresh = () => {
    el.classList.toggle('closed', me().done || !!screen?.expired);
    bar.update(me().done, made.every(complete));
    others.update();
  };
  paint();
  return { el, update: refresh, expire: () => saver.flush(), close: () => saver.cancel() };
}

// ------------------------------------------------------------------ ring: voto e risultato

export function duelTitle() {
  const { index, total, stage } = view.match;
  return { semifinal: `Semifinale ${index}`, final: 'Finale' }[stage] ?? (index === total ? 'Ultima sfida' : `Sfida ${index} di ${total}`);
}

function band(note) {
  const { stage } = view.match;
  return h('div.band', {}, h('div', {}, h('h1', {}, duelTitle()),
    h('p', {}, stage ? 'Le migliori dei due round' : view.gameRounds > 1 ? `Round ${view.gameRound} di ${view.gameRounds}` : 'Chi vince resta')), clock(), note);
}

const inARow = n => (n === 1 ? '1 vittoria' : `${n} vittorie di fila`);

/** Chi è in carica porta sul ring il numero di vittorie di fila. */
export const streakTag = n => (n ? h('p.streak', {}, icon('crown'), inARow(n)) : null);

export const CORNERS = [['red', 'rosso'], ['blue', 'blu']];

/** I credits come l'etichetta cucita dentro la maglietta. */
function label(s) {
  const row = (sign, role, name) => h('div', {}, icon(sign), h('dt', {}, role), h('dd', {}, who(name)));
  return h('dl.label', {}, row('pen', s.oldDrawing ? 'Disegno d\'archivio' : 'Disegno', s.artist), row('speech', s.oldSlogan ? 'Slogan d\'archivio' : 'Slogan', s.writer), row('tee', 'Maglietta', s.maker));
}

/** Prima si guardano (LOOK), poi si vota (VOTE). */
function voteScreen() {
  const { index } = view.match;
  const note = h('p');
  const corners = CORNERS.map(([color, name], side) => h(`button.corner.${color}`, {
    type: 'button', 'aria-label': `Vota l'angolo ${name}: ${view.match[color].slogan}`,
    onclick: () => act('vote', { match: index, side }, { quiet: true }),
  }, shirt(view.code, view.match[color]), h('span.vote', {}, 'Vota'), streakTag(view.match.streaks[side])));
  corners.forEach((c, side) => c.classList.toggle('reigning', view.match.streaks[side] > 0));
  const el = h('section.ring', {}, corners[0], band(note), corners[1]);
  return {
    el,
    // Sul ring c'è un solo conto alla rovescia: quello per votare.
    still: () => (view.phase === 'LOOK' ? 'VS' : null),
    update() {
      const m = view.match;
      const looking = view.phase === 'LOOK';
      el.classList.toggle('looking', looking);
      corners.forEach((c, side) => {
        c.disabled = looking || !!screen?.expired;
        c.setAttribute('aria-pressed', String(m.myVote === side));
        c.querySelector('.vote').textContent = m.myVote === side ? 'Votata!' : 'Vota';
      });
      note.textContent = looking ? 'Guardale bene' : m.myVote === null ? 'Tocca la migliore' : progress();
    },
  };
}

/** I votanti uno alla volta, una pausa prima dell'ultimo, poi il verdetto e gli autori. Chi rientra a metà riprende da dove sono gli altri. */
export function resultScreen() {
  const m = view.match;
  const elapsed = view.totalMs - view.remainingMs;
  const lastAt = Math.max(0, m.ballots.length - 1) * m.revealMs;
  const verdictAt = lastAt + m.suspenseMs + (m.ballots.length ? 900 : 0);
  const note = h('p', {}, 'Chi ha votato cosa?');
  // Senza nemmeno un voto è un KO tecnico, da cui il nome del gioco.
  const stamp = m.coinFlip ? 'Monetina' : Math.min(m.redVotes, m.blueVotes) === 0 ? 'T-KO!' : 'Ai punti';
  const sides = CORNERS.map(([color], side) => {
    const s = m[color];
    const count = h('b', {}, '0');
    const names = h('ul.names', { 'aria-label': 'Votanti' });
    const el = h(`div.corner.${color}`, {}, shirt(view.code, s), h('div.side', {}, h('div.verdict', {}, count, names), label(s)), streakTag(m.streaks[side]));
    return { el, count, names };
  });
  const show = ballot => {
    const { names, count } = sides[ballot.side];
    names.append(tint(h('li', {}, ballot.name), ballot.name));
    if (live) play('pop');
    count.textContent = names.children.length;
  };
  const suspense = () => {
    ring.classList.add('suspense');
    if (live) play('roll');
    // L'ultimo voto conta solo se può ancora cambiare l'esito.
    const lead = m.ballots.slice(0, -1).reduce((sum, b) => sum + (b.side ? -1 : 1), 0);
    const open = m.ballots.length > 1 && Math.abs(lead) <= 1;
    note.textContent = open ? 'Decide l\'ultimo voto…' : 'E vince…';
  };
  const verdict = () => {
    ring.classList.remove('suspense');
    ring.classList.add('decided');
    if (live) play('hit');
    const winner = sides[m.winner].el;
    const loser = sides[1 - m.winner].el;
    winner.classList.add('won');
    loser.classList.add('lost');
    winner.querySelector('.streak')?.remove();
    winner.append(m.stage ? h('p.streak', {}, icon('crown'), m.stage === 'final' ? 'Campionessa!' : 'In finale!') : streakTag(m.streaks[m.winner] + 1));
    loser.append(h(`div.stamp${stamp === 'T-KO!' ? '.tko' : ''}`, { 'aria-hidden': 'true' }, burst(), h('b', {}, stamp)));
    note.textContent = m.coinFlip ? 'Parità, decide la monetina' : `Vince l'angolo ${CORNERS[m.winner][1]}`;
  };
  const later = (at, run) => (at <= elapsed ? (run(), 0) : setTimeout(run, at - elapsed));
  const ring = h('section.ring', {}, sides[0].el, band(note), sides[1].el);
  const voteAt = k => (k === m.ballots.length - 1 ? lastAt + m.suspenseMs : (k + 1) * m.revealMs);
  // Chi rientra a metà ritrova subito quello che è già successo, senza sentirlo tutto insieme.
  let live = false;
  const timers = [later(lastAt + 300, suspense), ...m.ballots.map((b, k) => later(voteAt(k), () => show(b))), later(verdictAt, verdict)];
  live = true;
  return {
    el: ring,
    slot: ring.children[1],
    still: () => 'VS',
    close: () => timers.forEach(clearTimeout),
  };
}

// ------------------------------------------------------------------ finale

export const card = (s, title, detail) => h('article', {}, h('h2', {}, title), h('p', {}, detail), tint(h('h1.maker', {}, s.maker), s.maker),
  h('div.champion', {}, shirt(view.code, s)), label(s));

/** Con la doppietta la vincitrice è una sola. */
export const single = r => r.ranking[0].id === r.streak;

/** I due titoli di un round: l'ultima rimasta sul ring e la serie più lunga. Se coincidono è una doppietta. */
export function winners({ ranking, streak }) {
  const last = ranking[0];
  const longest = ranking.find(s => s.id === streak);
  return last === longest
    ? h('div.winners.double', {}, card(last, 'Doppietta!', `Ultima rimasta e serie più lunga: ${inARow(last.wins)}`))
    : h('div.winners', {}, card(last, 'Ultima rimasta', inARow(last.wins)), card(longest, 'Serie più lunga', inARow(longest.wins)));
}

/** Le vincitrici dei round quando sopra c'è già la campionessa: più piccole, una riga per round. */
export const roundWinners = results => results.map(r => {
  const [last] = r.ranking;
  const longest = r.ranking.find(s => s.id === r.streak);
  const small = (s, title) => h('figure', {}, h('b', {}, title), shirt(view.code, s), h('figcaption', {}, who(s.maker)));
  return [h('h2', {}, `Round ${r.round}: ${single(r) ? 'la vincitrice' : 'le vincitrici'}`),
    h('div.gallery.podiums', {}, last === longest ? small(last, 'Doppietta!') : [small(last, 'Ultima rimasta'), small(longest, 'Serie più lunga')])];
});

/** Le magliette senza titolo, di uno o più round. */
function beaten(results) {
  const shirts = results.flatMap(r => r.ranking.slice(1).filter(s => s.id !== r.streak));
  return shirts.length ? [h('h2', {}, 'Al tappeto'),
    h('div.gallery', {}, shirts.map(s => h('figure', {}, shirt(view.code, s), h('figcaption', {}, label(s)))))] : [];
}

// Solo chi arriva dall'ultimo incontro vede l'annuncio: chi ricarica trova già i vincitori.
export const fresh = () => (screen?.key.includes('RESULT') ? '.fresh' : '');

/** Le due semifinali, dalla coppia di magliette che si affrontano. */
export const bracket = pairs => h('div.bracket', {}, pairs.map(([a, b]) => h('div', {}, shirt(view.code, a), h('b', {}, 'VS'), shirt(view.code, b))));

/** Fine di un round: dopo c'è il prossimo, o la finale tra i premiati di tutti e due. */
function podiumScreen() {
  const result = view.results.at(-1);
  const bar = readyBar(false);
  return {
    el: h(`section.final${fresh()}`, {}, h('p.title', {}, `Round ${result.round}: ${single(result) ? 'la vincitrice' : 'le vincitrici'}`), winners(result), score(view.gain, { from: [['magliette', view.why.shirts], ['disegni', view.why.drawings], ['slogan', view.why.slogans], ['titoli', view.why.titles]] }),
      view.semifinals ? [h('h2', {}, 'E ora le semifinali'), bracket(view.semifinals), h('p.hint', {}, 'Le due premiate di ogni round. Se una ha fatto doppietta, passa anche la seconda in classifica.')]
        : h('p.hint', {}, `Tra poco comincia il round ${result.round + 1}, con disegni e slogan nuovi.`), bar.list, beaten([result]), bar.el),
    update: bar.update,
  };
}

/** Prima le magliette vincitrici, poi la classifica dei punti, poi le battute. */
function finalScreen() {
  const { champion, results, standings } = view;
  const end = endBar();
  const top = champion ? [h('p.title', {}, 'La campionessa'), h('div.winners.double', {}, card(champion, 'Vince la finale!', '500 punti a chi l\'ha composta')), roundWinners(results)]
    // Con un round solo le vincitrici si scoprono adesso.
    : view.stopped ? roundWinners(results) : [h('p.title', {}, single(results[0]) ? 'E la vincitrice è…' : 'E le vincitrici sono…'), winners(results[0])];
  return {
    el: h(`section.final${champion || view.stopped ? '' : fresh()}`, {}, cutShort(), top, h('h2', {}, 'Classifica punti'), ranking(standings), beaten(results), end.el),
    update: end.update,
  };
}
