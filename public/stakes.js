import { h } from '/dom.js';
import { act, confirmBar, header, me, number, progress, screen, toast, view, who } from '/room.js';
import { basic, footer, heading, squeeze, table } from '/tv-parts.js';

/** Le schermate comuni dei Gran Finali in cui si punta. Le regole stanno in src/stakes.js. */

/** Di quanto si muove la puntata. */
const STEP = 100;
/** Con il segno: +200 o −200. */
export const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${number(Math.abs(n))}`;

/**
 * La fase BET, uguale in ogni finale in cui si punta. scene, se c'è, è un disegno che ricorda su cosa si punta. more, se c'è, è un'altra cosa da scegliere:
 * { el, value() da mandare con la puntata, o null se manca, text() per chi ha confermato }. ends(puntata) dice con quanti punti si
 * può finire: righe [quando, punti], con null finché non si sa.
 */
export function betScreen({ title = 'Quanto rischi?', scene = null, more = null, ends } = {}) {
  const { points, cap, floor } = view;
  const broke = cap === 0;
  const all = cap === points;
  let bet = view.bet || Math.max(floor, Math.round(cap / 2 / STEP) * STEP);

  const amount = h('output.stk-amount');
  // L'ultimo scatto è tutto quello che si può, anche se non è un multiplo di STEP.
  const last = Math.ceil(cap / STEP);
  const slider = h('input.stk-slider', { type: 'range', min: 1, max: Math.max(1, last), step: 1, 'aria-label': 'Quanto punti', oninput: () => set(Math.min(cap, slider.value * STEP)) });
  const set = next => {
    bet = Math.max(floor, Math.min(cap, next));
    slider.value = Math.ceil(bet / STEP);
    slider.setAttribute('aria-valuetext', `${number(bet)} punti`);
    amount.textContent = number(bet);
    forecast();
  };
  const fate = h('dl.stk-fate');
  const forecast = () => fate.replaceChildren(...[['Adesso hai', points], ...ends(bet)].map(([when, n], k) =>
    h(`div${k && n !== null ? (n > points ? '.up' : '.down') : ''}`, {}, h('dt', {}, when), h('dd', {}, n === null ? '…' : number(n)))));
  if (more) more.onChange = forecast;
  const quick = (text, points) => h('button.small', { type: 'button', onclick: () => set(points) }, text);
  const picker = h('div.stk-picker', {}, amount, slider, h('div.stk-quick', {},
    quick('Poco', Math.round(cap / 5 / STEP) * STEP), quick('Metà', Math.round(cap / 2 / STEP) * STEP), quick(all ? 'Tutto' : 'Massimo', cap)), fate);
  const chosen = h('p.stk-chosen', { 'aria-live': 'polite' });
  const bar = confirmBar('Punta', () => {
    const extra = more ? more.value() : {};
    if (extra) act('bet', { points: bet, ...extra });
    else toast(more.missing);
  }, () => act('rethink'),
    { verb: 'deciso', extras: h('button.second', { type: 'button', onclick: () => act('bet', { points: 0 }) }, 'Passa') });
  const waiting = h('p.hint');
  set(bet);
  return {
    el: h('section.stk-bet', {}, header(title, !broke), h('p.stk-note', {}, broke ? 'Le puntate restano segrete finché non hanno deciso tutti.'
      : `In segreto ${all ? 'puoi puntare tutto' : `puoi puntare al massimo ${number(cap)} punti`}.`), scene && h('div.stk-scene', {}, scene),
      h('div.stk-desk', {}, broke ? [h('p.stk-chosen', {}, 'Non hai punti da rischiare: questo giro lo guardi.'), waiting] : [more?.el, picker, chosen, bar.el])),
    update() {
      const { done } = me();
      if (more?.lock) more.lock(done || !!screen?.expired);
      else if (more) more.el.hidden = done || !!screen?.expired;
      picker.hidden = done || screen?.expired;
      chosen.textContent = done ? (view.bet ? `Hai puntato ${number(view.bet)}${more ? more.text() : ''}` : 'Non hai puntato') : screen?.expired ? 'Senza una puntata si passa' : 'Se scade il tempo, passi.';
      waiting.textContent = progress('deciso');
      bar.update(done);
    },
  };
}

/** Se sono passati tutti. still dice cosa non succede. */
export const nobody = (cover, still) => ({ el: h('section', {}, header('Nessuno rischia', false),
  h('div.stk-empty', {}, cover(), h('h2', {}, 'Non ha puntato nessuno'), h('p', {}, `${still} e la classifica non cambia.`))) });

/** Com'è andata a chi ha puntato, da righe { id, name, bet, gain } già in ordine. badge(riga) è per quanto si è moltiplicata la puntata. */
export const outcomes = (rows, badge = r => h(`b.stk-badge${r.times ? '' : '.lost'}`, {}, `×${number(r.times)}`)) => h('ol.stk-results', {}, rows.map(r =>
  h(`li${r.id === view.me ? '.stk-own' : ''}`, {}, who(r.name), badge(r), h('span', {}, h('strong', {}, signed(r.gain)), h('small', {}, `puntati ${number(r.bet)}`)))));

/** Il proprio esito: i punti presi o persi. */
export function myOutcome(results) {
  const mine = results.find(r => r.id === view.me);
  if (!mine) return h('p.stk-note', {}, 'I tuoi punti non cambiano');
  return h(`p.gain${mine.gain > 0 ? '' : '.none'}`, {}, mine.gain ? `${signed(mine.gain)} punti` : 'Pari: ti riprendi la puntata');
}

// ------------------------------------------------------------------ schermo comune

/** La fase BET sullo schermo comune: su cosa si punta, mai chi ha puntato e quanto, e niente classifica: si scopre alla fine. */
export function betTv(scene, title = 'Quanto rischiate?') {
  const foot = footer(() => progress('deciso'));
  const el = h('section.stk-tv', {}, heading(title), h('p.tv-lead', {}, 'Puntate in segreto dai telefoni, o passate. I punti sono quelli veri, e la classifica si scopre solo alla fine.'),
    h('div.tv-body', {}, scene), foot.el);
  squeeze(el, '.tv-body');
  return { el, update: foot.update };
}

/** Le righe di outcomes sullo schermo comune. */
export const outcomesTv = (results, badge = r => h(`b.stk-badge${r.times ? '' : '.lost'}`, {}, `×${number(r.times)}`)) =>
  table(results.map(r => ({ name: r.name, text: badge(r), points: signed(r.gain) || '0', more: `puntati ${number(r.bet)}` })));

/** Se sono passati tutti: vedi nobody. */
export const nobodyTv = still => basic({ big: 'Non ha puntato nessuno', text: () => `${still} e la classifica non cambia.` });
