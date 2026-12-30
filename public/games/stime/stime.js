import { h } from '/dom.js';
import { act, confirmBar, draftSaver, endBar, header, me, ranking, roster, screen, tint, toast, view, who } from '/room.js';
import { play } from '/sound.js';
import { cover } from './cover.js';
import { HOLDS, LAND_MS, place, reveal } from './reveal.js';

/** Le schermate di Stime. Le regole stanno in src/games/stime. */
export const stime = {
  cover,
  how: [
    ['bulb', 'Esce una domanda che ha per risposta un numero'],
    ['pen', 'Tutti sparano la loro stima, in segreto'],
    ['crown', 'Più ti avvicini più punti fai, e conta anche battere gli altri'],
  ],

  screens: { GUESS: guessScreen, RESULT: resultScreen, FINAL: finalScreen },

  key: v => [v.phase, v.round].join('/'),

  announce: v => ({ GUESS: [`Domanda ${v.round}`, 'Spara un numero'] })[v.phase],

  summary: ({ ROUNDS }) => `${ROUNDS} domande`,
};

const MAX_DIGITS = 12;
const title = () => `Domanda ${view.round} di ${view.rounds}`;
const number = n => n.toLocaleString('it-IT', { useGrouping: 'always' });
const card = () => h('div.sti-card', {}, h('small', {}, view.topic), h('p', {}, view.text), h('small.sti-source', {}, view.about));

/** Un numero lungo a parole, per accorgersi di uno zero di troppo: «2,75 milioni». Vuoto sotto il milione. */
function spoken(n) {
  if (n < 1e6) return '';
  const [size, one, many] = n >= 1e9 ? [1e9, 'miliardo', 'miliardi'] : [1e6, 'milione', 'milioni'];
  const value = (n / size).toLocaleString('it-IT', { maximumFractionDigits: 2 });
  return `${n % (size / 100) ? 'circa ' : ''}${value} ${value === '1' ? one : many}`;
}

// ------------------------------------------------------------------ scrivere la stima

function guessScreen() {
  const { round } = view;
  const others = roster();
  const value = () => (input.value ? Number(input.value.replace(/\D/g, '')) : null);
  /** Mette i punti delle migliaia mentre si scrive, senza spostare il cursore rispetto alle cifre. */
  const format = () => {
    const after = input.value.slice(input.selectionEnd ?? input.value.length).replace(/\D/g, '').length;
    const digits = input.value.replace(/\D/g, '').slice(0, MAX_DIGITS);
    input.value = digits ? number(Number(digits)) : '';
    let at = input.value.length;
    for (let left = after; left > 0 && at > 0; at--) if (/\d/.test(input.value[at - 1])) left--;
    input.setSelectionRange(at, at);
  };
  const input = h('input', {
    id: 'sti-guess', type: 'text', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', placeholder: '?',
    value: Number.isInteger(view.draft) ? number(view.draft) : '',
    oninput: () => { format(); saver.touch(); paint(); },
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirm(); } },
  });
  const words = h('p.sti-words', { 'aria-live': 'polite' });
  const send = done => act('guess', () => ({ round, value: value(), done }), { quiet: !done });
  const saver = draftSaver(() => send(false));
  const confirm = () => {
    if (value() === null) { toast('Scrivi prima un numero'); return; }
    input.blur();
    saver.cancel();
    send(true);
  };
  const bar = confirmBar('Confermo la stima', confirm, () => send(false));
  const paint = () => {
    const { done } = me();
    input.disabled = done || !!screen?.expired;
    words.textContent = spoken(value() ?? 0);
    bar.update(done, value() !== null);
  };
  return {
    el: h('section.sti-write', {}, header(title()), others.el, card(),
      h('div.sti-field', {}, h('label', { for: 'sti-guess' }, 'La tua stima'), input, h('b', {}, view.unit), words), bar.el),
    update() { others.update(); paint(); },
    expire: () => saver.flush(),
    close: () => saver.cancel(),
  };
}

// ------------------------------------------------------------------ risultato

const compact = new Intl.NumberFormat('it-IT', { notation: 'compact', maximumSignificantDigits: 3 });
const short = n => (n < 1e6 ? number(n) : compact.format(n));

/**
 * La barra con una caramella per ogni stima, del colore di chi l'ha scritta, e la lancetta. Le caramelle vicine si impilano.
 * draw(ms) la mostra com'è a quel momento della rivelazione e dice dove punta la lancetta.
 */
function gauge(results, answer) {
  const show = reveal(results.map(r => r.value), answer);
  const size = results.length > 10 ? 20 : 26;
  const height = 78;
  const pins = results.map(r => ({
    ...r,
    el: tint(h(`i.sti-pin${r.mine ? '.sti-own' : ''}`, { style: `width:${size}px;height:${size}px` }, [...r.name][0].toUpperCase()), r.name),
  })).sort((a, b) => a.value - b.value);
  const needle = h('u.sti-needle');
  const low = h('small');
  const high = h('small');
  const track = h('div.sti-track', { style: `height:${height}px` }, h('s'), pins.map(p => p.el), needle);
  // Le file si calcolano sulla prima scala e poi su quella finale: mentre la scala cambia le caramelle scivolano da una all'altra.
  let stacked = null;
  const stack = scale => {
    if (stacked === scale) return;
    stacked = scale;
    const room = size / ((track.clientWidth || Math.min(innerWidth, 480) - 76));
    const rows = [];
    for (const pin of pins) {
      const x = place(pin.value, scale);
      let row = rows.findIndex(end => x - end >= room);
      if (row < 0) row = rows.length;
      rows[row] = x;
      pin.row = row;
    }
    const step = Math.min(size - 2, (height - size - 12) / Math.max(1, rows.length - 1));
    for (const { el, row } of pins) el.style.bottom = `${12 + row * step}px`;
  };
  return {
    el: h('div.sti-gauge', { 'aria-hidden': 'true' }, track, h('div.sti-ends', {}, low, high)),
    pins,
    stops: show.stops,
    top: Math.max(show.first[1], show.last[1]),
    draw(ms) {
      const scale = show.scale(ms);
      const x = show.needle(ms);
      stack(ms < 1300 ? show.first : show.last);
      for (const pin of pins) {
        const at = place(pin.value, scale);
        pin.el.style.left = `${at * 100}%`;
        pin.el.classList.toggle('off', pin.value > scale[1]);
        pin.near = ms > 1300 && Math.abs(at - x) < 0.035;
        pin.el.classList.toggle('near', pin.near);
      }
      needle.style.left = `${x * 100}%`;
      low.textContent = short(Math.round(scale[0]));
      high.textContent = short(Math.round(scale[1]));
      return Math.round(scale[0] + x * (scale[1] - scale[0]));
    },
  };
}

/** La lancetta corre, esita su qualcuno e oscilla fino alla risposta; poi la lista si riordina dalla stima più vicina, con i punti. */
function resultScreen() {
  const { answer, results, missing, unit } = view;
  const endAt = performance.now() + view.remainingMs;
  const past = () => view.totalMs - (endAt - performance.now());
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bar = gauge(results, answer);
  const counter = h(`b.sti-count${Math.max(answer, bar.top) >= 1e8 ? '.long' : ''}`, {}, '?');
  const meter = h('div.sti-meter', {}, h('p', {}, counter, ' ', h('span', {}, unit)), bar.el);
  const wait = h('p', {}, 'Il numero giusto è…');
  const note = h('div.sti-note', { 'aria-live': 'polite' }, wait);
  const row = (r, rank, points) => h(`li${r.mine ? '.sti-own' : ''}`, {}, rank, who(r.name), h(`b${r.value >= 1e7 ? '.long' : ''}`, {}, number(r.value)), points);
  const list = h('ol.sti-list', {}, bar.pins.map(r => row(r)));
  let frame = 0;

  const finish = () => {
    bar.draw(LAND_MS);
    counter.textContent = number(answer);
    meter.classList.add('landed');
    for (const pin of bar.pins) pin.el.classList.toggle('best', pin.place === 0);
    const mine = results.find(r => r.mine);
    const gain = mine ? mine.order + mine.close : 0;
    const { points } = view.ranking.find(r => r.id === view.me);
    const place = view.ranking.findIndex(r => r.points === points) + 1;
    note.replaceChildren(h(`p.sti-gain${gain ? '' : '.none'}`, {}, gain ? `+${number(gain)} punti` : 'Niente punti'), h('p', {}, `Sei al ${place}º posto con ${number(points)}`));
    list.classList.add('ranked');
    list.replaceChildren(h('li.sti-legend', { hidden: !results.length }, 'Punti: posto + vicinanza'), ...results.map(r => {
      const el = row(r, h('i', {}, `${r.place + 1}º`), h('span.sti-points', {}, h('strong', {}, `+${number(r.order + r.close)}`), h('small', {}, `${r.order} + ${r.close}`)));
      if (r.place === 0) el.classList.add('best');
      return el;
    }), ...(missing.length ? [h('li.sti-missing', {}, 'Senza stima: ', missing.map(who))] : []),
    h('li.sti-link', {}, h('a', { href: view.url, target: '_blank', rel: 'noopener noreferrer' }, `Fonte: ${view.about}`)));
  };
  let hold = -1;
  let near = new Set();
  const step = () => {
    const ms = past();
    const value = bar.draw(ms);
    if (ms > 1300) counter.textContent = number(value);
    const now = new Set(bar.pins.filter(pin => pin.near));
    if ([...now].some(pin => !near.has(pin))) play('pop');
    near = now;
    const at = HOLDS.findIndex(([from, to]) => ms >= from && ms < to);
    if (at !== hold) {
      hold = at;
      const names = at < 0 ? [] : bar.pins.filter(pin => pin.value === bar.stops[at]).slice(0, 2);
      note.replaceChildren(names.length ? h('p.sti-maybe', { 'aria-hidden': 'true' }, names.map(pin => who(pin.name)), ' ?') : wait);
      if (at === 1) play('roll');
    }
    frame = requestAnimationFrame(step);
  };
  // La lancetta si ferma col timer e non coi fotogrammi, che in secondo piano non arrivano.
  const left = still ? 0 : LAND_MS - past();
  if (left > 0) {
    if (past() < 600) meter.classList.add('fresh');
    frame = requestAnimationFrame(step);
  }
  const stop = setTimeout(() => {
    cancelAnimationFrame(frame);
    finish();
    if (left > 0) {
      navigator.vibrate?.(120);
      play(results.some(r => r.mine && r.place === 0) ? 'right' : 'hit');
    }
  }, Math.max(0, left));
  return {
    el: h('section.sti-result', {}, header(title()), card(), meter, note, list),
    close() { cancelAnimationFrame(frame); clearTimeout(stop); },
  };
}

// ------------------------------------------------------------------ classifica

function finalScreen() {
  const [{ points }] = view.standings;
  const winners = view.standings.filter(r => r.points === points);
  const end = endBar();
  return {
    el: h('section.final', {}, h('p.title', {}, points ? (winners.length > 1 ? 'Occhio di falco, a pari punti' : 'Occhio di falco') : 'Nessuno ha fatto punti'),
      points ? h('div.podium', {}, winners.map(w => tint(h('h1', {}, w.name), w.name))) : null, ranking(view.standings),
      h('details.sti-facts', {}, h('summary', {}, 'Tutte le risposte, con le fonti'), h('ul', {}, view.questions.map(q => h('li', {}, h('p', {}, q.text, ' ', h('b', {}, `${number(q.answer)} ${q.unit}`)),
        h('a', { href: q.url, target: '_blank', rel: 'noopener noreferrer' }, q.about))))), end.el),
    update: end.update,
  };
}
