import { svg } from '/art.js';
import { h } from '/dom.js';
import { number, view, who } from '/room.js';
import { play } from '/sound.js';
import { COLORS, snail } from './cover.js';

/** Prima del via: lo stesso valore di src/games/lumache/game.js. */
export const LEAD_MS = 5000;

/** A che punto è una lumaca, da 0 a 1, dopo ms dal via. Dipende solo dai dati della corsa, quindi è uguale su tutti gli schermi. */
export function position({ ms: total, marks }, ms) {
  const x = Math.max(0, Math.min(1, ms / total)) * marks.length;
  const k = Math.min(marks.length - 1, Math.floor(x));
  const from = k ? marks[k - 1] : 0;
  return (from + (marks[k] - from) * (x - k)) / 1000;
}

export const portrait = k => svg('0 0 64 44', 'lum-snail', snail(COLORS[k]));

/** La pista, per telefoni e schermo comune. end(subito) è chiamata quando sono arrivate tutte. */
export function track({ snails, race, results }, { mine = null, end }) {
  const past = view.totalMs - view.remainingMs;
  const startAt = performance.now() - past + LEAD_MS;
  const last = Math.max(...race.runs.map(r => r.ms));
  const lanes = snails.map(({ name, pays }, k) => {
    const runner = h('div.lum-runner', {}, portrait(k));
    const place = h('b.lum-place');
    return { runner, place, el: h(`li${k === mine ? '.stk-own' : ''}`, {}, h('div.lum-label', {}, h('b', {}, name), h('em', {}, `×${number(pays)}`), results.filter(r => r.snail === k).map(r => who(r.name))),
      h('div.lum-lane', {}, runner, place)) };
  });
  const el = h('ol.lum-track', {}, lanes.map(l => l.el));
  let frame = 0;
  let arrived = 0;
  const paint = quiet => {
    const ms = performance.now() - startAt;
    race.runs.forEach((run, k) => { lanes[k].runner.style.setProperty('--x', position(run, ms)); });
    while (arrived < race.order.length && ms >= race.runs[race.order[arrived]].ms) {
      lanes[race.order[arrived]].place.textContent = `${arrived + 1}ª`;
      lanes[race.order[arrived]].el.classList.toggle('won', arrived === 0);
      if (!quiet) play(arrived ? 'pop' : 'fanfare');
      arrived++;
    }
    return ms;
  };
  const step = () => { paint(false); if (arrived < race.order.length) frame = requestAnimationFrame(step); };
  const late = paint(true) >= last;
  if (!late) frame = requestAnimationFrame(step);
  const starting = !late && past < LEAD_MS ? setTimeout(() => { el.classList.add('running'); play('start'); }, LEAD_MS - past) : el.classList.add('running');
  // In secondo piano i fotogrammi non arrivano: si chiude col timer.
  const stop = setTimeout(() => { cancelAnimationFrame(frame); paint(late); el.classList.remove('running'); end(late); }, Math.max(0, LEAD_MS + last - past + 50));
  return { el, close() { cancelAnimationFrame(frame); clearTimeout(starting); clearTimeout(stop); } };
}
