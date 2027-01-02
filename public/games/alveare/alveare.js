import { icon } from '/art.js';
import { h } from '/dom.js';
import { act, confirmBar, draftSaver, finalScreen, header, me, roster, score, screen, toast, view } from '/room.js';
import { cover } from './cover.js';
import { card, droneCard, droneList, HALF_NEXT, reveal, title } from './hive.js';
import { how } from './how.js';
import { finale, music } from './music.js';
import { timer } from './timer.js';
import { tv } from './tv.js';

/** Le schermate di Mente Alveare. Le regole stanno in src/games/alveare. */
export const alveare = {
  cover,
  timer,
  music,
  finale,
  how,

  nickname: many => (many ? 'Api regine' : 'Ape regina'),

  screens: { WRITE: writeScreen, RESULT: resultScreen, FINAL: historyScreen },

  tv,

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({ WRITE: [`Domanda ${v.round}`, 'Che cosa scriveranno tutti?'] })[v.phase],

  summary: ({ ROUNDS }) => (ROUNDS === 1 ? '1 domanda' : `${ROUNDS} domande`),
};

// ------------------------------------------------------------------ rispondere

/** Da quante lettere si suggerisce, e quante parole al massimo. */
const MIN_LETTERS = 3;
const MAX_HINTS = 4;
const plain = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();

/** Le risposte previste in cui una parola comincia così: toccandone una tutti la scrivono allo stesso modo. */
function hintsFor(text) {
  const typed = plain(text);
  if (typed.length < MIN_LETTERS) return [];
  const starts = word => plain(word).startsWith(typed) || plain(word).split(/[\s']+/).some(part => part.startsWith(typed));
  return view.words.filter(names => names.some(starts)).map(([label]) => label).filter(label => plain(label) !== typed).slice(0, MAX_HINTS);
}

function writeScreen() {
  const { round } = view;
  const others = roster();
  const input = h('input', {
    id: 'hive-answer', type: 'text', value: view.draft ?? '', maxlength: view.maxLength, autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'done',
    placeholder: 'Una parola, la più ovvia',
    oninput: () => { saver.touch(); paint(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirm(); } },
  });
  const hints = h('div.hive-hints', { 'aria-live': 'polite' });
  const send = done => act('answer', () => ({ round, text: input.value, done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const confirm = () => {
    if (!input.value.trim()) { toast('Scrivi prima la tua risposta'); return; }
    input.blur();
    saver.cancel();
    send(true);
  };
  const pick = label => {
    input.value = label;
    input.blur();
    saver.touch();
    paint();
  };
  const bar = confirmBar('Confermo', confirm, () => send(false));
  let shown = '';
  const paint = () => {
    const done = me().done || !!screen?.expired;
    input.disabled = done;
    const list = done ? [] : hintsFor(input.value);
    if (list.join() !== shown) {
      shown = list.join();
      hints.replaceChildren(...list.map(label => h('button', { type: 'button', onclick: () => pick(label) }, label)));
    }
    bar.update(me().done, !!input.value.trim());
  };
  return {
    el: h('section.hive-write', {}, header(title()), others.el, card(),
      view.drone ? droneCard('Sei un Fuco', HALF_NEXT) : droneList(),
      h('div', {}, h('label', { for: 'hive-answer' }, 'Che cosa scriveranno gli altri?'), input), hints, bar.el),
    update() { others.update(); paint(); },
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

// ------------------------------------------------------------------ risultato

/** Solo per l'host: due risposte che il gioco non ha riconosciuto come uguali si uniscono toccandole. */
function mergeTool() {
  const { round } = view;
  let open = false;
  let first = null;
  const el = h('div.hive-merge');
  const paint = () => {
    const { groups, canMerge, canUndo } = view;
    if (first !== null && !groups.some(g => g.at === first)) first = null;
    if (!canMerge && !canUndo) { el.replaceChildren(); return; }
    const undo = canUndo ? h('button.small', { type: 'button', onclick: () => act('unmerge', { round }) }, icon('undo'), 'Annulla l\'ultima unione') : null;
    if (!open || !canMerge) {
      el.replaceChildren(...[canMerge ? h('button.small', { type: 'button', onclick: () => { open = true; act('hold', { round }, { quiet: true }); paint(); } }, 'Due risposte sono uguali? Uniscile') : null, undo].filter(Boolean));
      return;
    }
    el.replaceChildren(h('p', { 'aria-live': 'polite' }, first === null ? 'Tocca la prima risposta' : 'Ora quella uguale'), h('div', {}, groups.map(({ at, label, members }) => h('button', {
      type: 'button', 'aria-pressed': String(at === first),
      onclick: () => {
        if (first === null || first === at) first = first === at ? null : at;
        else {
          act('merge', { round, from: at, to: first, count: groups.length });
          first = null;
          open = false;
        }
        paint();
      },
    }, label, members.length > 1 ? h('small', {}, String(members.length)) : null))),
    ...[h('button.link', { type: 'button', onclick: () => { open = false; first = null; paint(); } }, 'Lascia così'), undo].filter(Boolean));
  };
  return { el, paint };
}

function resultScreen() {
  const note = h('div.hive-note', { 'aria-live': 'polite' });
  const tool = mergeTool();
  const show = reveal({
    note,
    done() {
      if (view.out) {
        const why = view.mine < 0 ? 'Non hai risposto' : 'Nessuno ha scritto come te';
        // Dopo l'ultima domanda non c'è una prossima volta.
        note.replaceChildren(droneCard(view.halved ? 'Sei ancora un Fuco!' : 'Sei un Fuco!', view.round < view.rounds ? `${why}. ${HALF_NEXT}` : why));
        return;
      }
      const none = view.mine < 0 ? 'Non hai risposto' : view.groups.some(g => g.hive) ? 'Niente punti' : 'Nessuno la pensa uguale';
      note.replaceChildren(score(view.gain, { none }), ...(view.halved ? [h('p', {}, view.gain ? 'Metà punti: eri un Fuco. Ora non lo sei più' : 'Sei ancora un Fuco')] : []));
    },
  });
  // Si unisce solo a rivelazione finita, come controlla anche il server.
  let ready = false;
  let held = '';
  const offer = () => {
    const key = JSON.stringify([view.canMerge, view.canUndo, view.groups]);
    if (!ready || key === held) return;
    held = key;
    tool.paint();
  };
  const timer = setTimeout(() => { ready = true; offer(); }, view.nextMs);
  return {
    el: h('section.hive-result', {}, header(title(), false), card(), show.top, note, show.list, tool.el),
    update() {
      show.update();
      // L'host può cambiare mentre si guarda il risultato.
      offer();
    },
    close() { show.close(); clearTimeout(timer); },
  };
}

// ------------------------------------------------------------------ classifica

function historyScreen() {
  return finalScreen(h('details.facts', {}, h('summary', {}, 'Che cosa pensa il vostro alveare'), h('ul', {}, view.history.map(({ text, labels }) => h('li', {}, h('p', {}, text, ' ', h('b', {}, labels.join(', ') || 'Nessun accordo')))))));
}
