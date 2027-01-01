import { h } from '/dom.js';
import { GAMES } from '/games/index.js';
import { awaited, clock, view, who } from '/room.js';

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

/** In fondo a ogni schermata di gioco: cosa si aspetta, da chi, e il codice per chi deve rientrare. */
export function footer(status) {
  const waiting = () => !view.shows && !view.blind;
  const list = people(p => waiting() && !p.done);
  const text = h('b', { 'aria-live': 'polite' });
  return {
    el: h('footer.tv-foot', {}, text, list.el, h('div.tv-room', {}, 'Stanza', h('strong', {}, view.code))),
    update() {
      text.textContent = (waiting() && status?.()) || '';
      text.hidden = !text.textContent;
      list.update();
    },
  };
}

/** Il titolo in cima, col tempo se c'è qualcosa da fare prima che scada. */
export const heading = (title, timed = !view.blind && !view.shows) => h('header.tv-top', {}, h('h1', {}, title), timed ? clock() : null);

/**
 * La schermata di base: cosa si sta facendo, quanto manca e chi deve ancora finire. Serve anche per le fasi in cui non c'è altro da
 * mostrare. title, big e text la personalizzano.
 */
export function basic({ title = view.playlist[view.position].name, big = view.label ?? '', text } = {}) {
  const pause = view.phase === 'BREAK';
  const foot = footer(() => ((view.together || pause) ? awaited() : ''));
  const more = h('p');
  return {
    el: h(`section.tv-basic${view.blind ? '.tv-blind' : ''}`, {}, heading(title), h('div.tv-middle', {}, GAMES[view.game].cover(), h('h2', {}, pause ? 'Pronti?' : big), more), foot.el),
    update() {
      more.textContent = text?.() ?? (pause ? 'Si riparte appena siete tutti pronti' : view.shows ? 'Guardate i telefoni' : 'Si gioca sui telefoni');
      foot.update();
    },
  };
}

/** Rimpicciolisce una schermata finché ci sta: le frasi lunghe e le stanze piene non si possono prevedere. Va chiamata quando è già in pagina. */
export function fit(el, tight = '') {
  const out = node => node.scrollHeight > node.clientHeight + 1;
  for (let scale = Number(el.dataset.scale ?? 1); ; scale -= .06) {
    el.dataset.scale = scale;
    el.style.setProperty('--u', `calc(min(100vw / 1920, 100dvh / 1080) * ${scale})`);
    if (scale < .5 || !(out(el) || (tight && [...el.querySelectorAll(tight)].some(out)))) return;
  }
}
