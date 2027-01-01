import { h } from '/dom.js';
import { number, tint } from '/room.js';
import { buzz, play } from '/sound.js';

/** Il ponte, uguale sui telefoni e sullo schermo comune. I tempi stanno dentro REVEAL_MS di src/games/lastre/game.js. */
const LAND_MS = 1700;
const BREAK_MS = 4400;

const token = ({ name }) => tint(h('b.las-token', { title: name }, [...name].slice(0, 2).join('')), name);

/**
 * pays, plates, rows e people come li manda il server. Con pick(lastra) la fila successiva si tocca. L'ultima fila con falling si rompe davanti
 * agli occhi; past sono i millesimi già passati. done è chiamata quando si sa chi è caduto.
 */
export function drawBridge({ pays, plates, rows }, { pick = null, falling = false, past = 0, done = () => {} } = {}) {
  const last = rows.length - 1;
  const lines = pays.map((pay, k) => {
    const row = rows[k];
    const panes = Array.from({ length: plates }, (_, plate) => {
      const here = row ? row.picks.filter(p => p.plate === plate) : [];
      const open = pick && k === rows.length;
      const content = h('span.las-crowd', {}, here.map(token));
      if (open) return h('button.las-pane.open', { type: 'button', 'aria-label': `Lastra ${plate + 1} di ${plates}`, onclick: () => pick(plate) }, content);
      // Nelle file passate resta solo il buco.
      return h(`div.las-pane${row && row.broken === plate && !(falling && k === last) ? '.hole' : ''}`, {}, row && k < last ? '' : content);
    });
    return { panes, el: h(`li${k === rows.length ? '.next-row' : ''}`, {}, h('em', {}, `×${number(pay)}`), h('div.las-row', {}, panes)) };
  });
  const el = h('ol.las-bridge', {}, lines.map(l => l.el));
  const timers = [];
  if (falling) {
    const { panes } = lines[last];
    const { broken, picks } = rows[last];
    const at = (ms, run) => { if (past < ms) timers.push(setTimeout(run, ms - past, false)); else run(true); };
    at(0, () => panes.forEach(p => p.classList.add('landing')));
    at(LAND_MS, quiet => { panes.filter((_, k) => picks.some(p => p.plate === k)).forEach(p => p.classList.add('shaking')); if (!quiet) play('roll'); });
    at(BREAK_MS, quiet => {
      panes.forEach(p => p.classList.remove('shaking'));
      panes[broken].classList.add('breaking');
      if (!quiet) { play('hit'); buzz(200); }
      done(quiet);
    });
  }
  return {
    el,
    choose(plate) { lines[rows.length]?.panes.forEach((p, k) => { p.classList.toggle('chosen', k === plate); p.setAttribute('aria-pressed', String(k === plate)); }); },
    close: () => timers.forEach(clearTimeout),
  };
}
