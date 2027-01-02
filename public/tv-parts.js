import { surprise } from '/art.js';
import { h } from '/dom.js';
import { GAMES } from '/games/index.js';
import { awaited, clock, number, view, who } from '/room.js';

/** I pezzi dello schermo comune uguali in tutti i giochi: vedi tv.js. */

/** I giocatori: pieno chi ha fatto, tratteggiato chi manca. Dove non si aspetta nessuno sono tutti pieni. */
export function people(waits = () => false) {
  const list = h('ul.tv-people');
  let shown = '';
  return {
    el: list,
    update() {
      const rows = view.players.map(p => [p.name, !p.connected ? 'gone' : waits(p) ? 'wait' : '']);
      const key = JSON.stringify(rows);
      if (key === shown) return;
      shown = key;
      list.classList.toggle('many', rows.length > 10);
      list.replaceChildren(...rows.map(([name, state]) => h(`li${state ? `.${state}` : ''}`, {}, who(name))));
    },
  };
}

/**
 * In fondo a ogni schermata di gioco: cosa si aspetta, da chi, e il codice per chi deve rientrare. crowd a false toglie i giocatori, dove la
 * schermata li mostra già tutti.
 */
export function footer(status, crowd = true) {
  const waiting = () => !view.shows && !view.blind;
  const list = people(p => waiting() && !p.done);
  const text = h('b', { 'aria-live': 'polite' });
  return {
    el: h('footer.tv-foot', {}, text, crowd ? list.el : null, h('div.tv-room', {}, 'Stanza', h('strong', {}, view.code))),
    update() {
      text.textContent = (waiting() && status?.()) || '';
      text.hidden = !text.textContent;
      list.update();
    },
  };
}

/** Le copertine che si vedono insieme: in una serata lunga, quelle attorno al gioco che comincia. */
const NEAR = 5;
/** A che punto è la serata, nel menu di ogni gioco: le copertine di quelli fatti, di questo e dei prossimi. Con un gioco solo non c'è. */
export function nightTrack() {
  const { playlist, position, intro } = view;
  if (playlist.length < 2) return null;
  const from = Math.max(0, Math.min(position - 2, playlist.length - NEAR));
  return h('div.night', {}, h('b', {}, intro.closing ? 'Gran Finale' : `Gioco ${position + 1} di ${playlist.length}`),
    h('div', { 'aria-hidden': 'true' }, playlist.slice(from, from + NEAR).map(({ id }, k) => h(`i${from + k < position ? '.was' : from + k === position ? '.now' : ''}`, { 'data-skin': id }, (GAMES[id]?.cover ?? surprise)()))));
}

/** Il titolo in cima, col tempo se c'è qualcosa da fare prima che scada. */
export const heading = (title, timed = !view.blind && !view.shows) => h('header.tv-top', {}, h('h1', {}, title), timed ? clock() : null);

/**
 * La schermata di base: cosa si sta facendo, quanto manca e chi deve ancora finire. Serve anche per le fasi in cui non c'è altro da
 * mostrare. title, big e text la personalizzano.
 */
export function basic({ title = view.playlist[view.position].name, big, text } = {}) {
  const pause = view.phase === 'BREAK';
  const foot = footer(() => ((view.together || pause) ? awaited() : ''));
  const more = h('p');
  return {
    el: h(`section.tv-basic${view.blind ? '.tv-blind' : ''}`, {}, heading(title), h('div.tv-middle', {}, GAMES[view.game].cover(), h('h2', {}, big ?? (pause ? 'Pronti?' : view.label ?? '')), more), foot.el),
    update() {
      more.textContent = text?.() ?? (pause ? 'Si riparte appena siete tutti pronti' : view.shows ? 'Guardate i telefoni' : 'Si gioca sui telefoni');
      foot.update();
    },
  };
}

/**
 * Com'è andata a ognuno, una riga a testa: { name, place, text, points, more }. place si conta da 1, text sta accanto al nome, more sotto ai
 * punti. In tanti va su due colonne.
 */
export function table(rows) {
  return h(`ol.tv-table${rows.length > 8 ? '.many' : ''}`, {}, rows.map(({ name, place, text, points, more }) => h(`li${place === 1 ? '.first' : ''}`, {},
    place ? h('i', {}, String(place)) : null, who(name), text ? h('span.tv-text', {}, text) : null,
    h('b', {}, typeof points === 'number' ? `+${number(points)}` : points, more ? h('small', {}, more) : null))));
}

/** Chi non ha fatto niente, sotto alla tabella. */
export const absent = (label, names) => (names.length ? h('p.tv-absent', {}, label, names.map(who)) : null);

/** fit appena la schermata è in pagina, e di nuovo quando arriva il carattere del gioco, che può essere più largo. */
export function squeeze(el, tight) {
  const size = () => { if (el.isConnected) fit(el, tight); };
  requestAnimationFrame(() => { size(); document.fonts.ready.then(size); });
}

/** Rimpicciolisce una schermata finché ci sta: le frasi lunghe e le stanze piene non si possono prevedere. Va chiamata quando è già in pagina. */
function fit(el, tight = '') {
  const out = node => node.scrollHeight > node.clientHeight + 1;
  for (let scale = Number(el.dataset.scale ?? 1); ; scale -= .06) {
    el.dataset.scale = scale;
    el.style.setProperty('--u', `calc(min(100vw / 1920, 100dvh / 1080) * ${scale})`);
    if (scale < .5 || !(out(el) || (tight && [...el.querySelectorAll(tight)].some(out)))) return;
  }
}
