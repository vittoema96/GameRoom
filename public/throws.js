import { h } from '/dom.js';
import { clamp, EFFECTS } from '/effects.js';
import { act, tint, who } from '/room.js';
import { buzz, playThrow } from '/sound.js';

/**
 * Pomodori e reazioni sul telefono: l'effetto quando qualcuno ci colpisce, e il pannello per lanciare, sempre a disposizione mentre si gioca. Sta tutto fuori
 * da #app, uguale in ogni gioco. Le regole le decide il server, in src/game.js.
 */
const byId = new Map(EFFECTS.map(e => [e.id, e]));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ------------------------------------------------------------------ chi viene colpito

/** Sopra a tutto ma lascia passare i tocchi: chi viene colpito continua a giocare. */
const canvas = h('canvas.hit', { hidden: true, 'aria-hidden': 'true' });
const from = h('p.hit-from', { role: 'status' });
document.body.append(canvas, from);
const context = canvas.getContext('2d');
/** L'effetto si disegna qui e poi si copia tutto insieme, così la trasparenza vale una volta sola anche dove le figure si sovrappongono. */
const layer = document.createElement('canvas');
const paint = layer.getContext('2d');
const FADE_S = 0.7;
const CALM_S = 2.6;
const WIPE_PX = 52;

let hit = null;
let frame = 0;
let finger = null;

/** Qualcuno ci ha lanciato qualcosa: { from, what }. Uno alla volta, l'ultimo. */
export function takeHit({ from: name, what }) {
  const effect = byId.get(what);
  if (!effect) return;
  const width = innerWidth;
  const height = innerHeight;
  const scale = Math.min(2, devicePixelRatio || 1);
  for (const c of [canvas, layer]) Object.assign(c, { width: width * scale, height: height * scale });
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.hidden = false;
  hit = {
    effect, width, height, scale, start: performance.now(), seconds: calm.matches ? CALM_S : effect.dur, wiped: [],
    draw: effect.make(width, height, Math.min(width / 390, height / 520, 1.3)),
  };
  from.replaceChildren(who(name), ` ${effect.line}`);
  from.classList.add('show');
  playThrow(effect.sound);
  buzz(60);
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(step);
}

/** L'effetto continua anche se cambia la schermata: si toglie a mano solo uscendo dalla stanza. */
export function clearHit() {
  if (!hit) return;
  hit = null;
  cancelAnimationFrame(frame);
  canvas.hidden = true;
  from.classList.remove('show');
}

function step(now) {
  const t = Math.max(0, now - hit.start) / 1000;
  if (t >= hit.seconds) {
    clearHit();
    return;
  }
  const { effect, width, height, scale } = hit;
  paint.setTransform(scale, 0, 0, scale, 0, 0);
  paint.clearRect(0, 0, width, height);
  paint.save();
  hit.draw(paint, calm.matches ? effect.still : t, finger, calm.matches);
  paint.restore();
  if (effect.wipe) wipe();
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.globalAlpha = effect.alpha * clamp((hit.seconds - t) / FADE_S);
  context.drawImage(layer, 0, 0);
  frame = requestAnimationFrame(step);
}

/** Dove è passato il dito è pulito. */
function wipe() {
  paint.save();
  paint.globalCompositeOperation = 'destination-out';
  paint.lineCap = paint.lineJoin = 'round';
  paint.lineWidth = WIPE_PX;
  for (const points of hit.wiped) {
    paint.beginPath();
    paint.moveTo(points[0][0], points[0][1]);
    paint.lineTo(points[0][0] + 0.1, points[0][1]);
    for (const [x, y] of points) paint.lineTo(x, y);
    paint.stroke();
  }
  paint.restore();
}

const watch = { capture: true, passive: true };
addEventListener('pointerdown', e => {
  finger = [e.clientX, e.clientY];
  hit?.wiped.push([finger]);
}, watch);
addEventListener('pointermove', e => {
  if (!finger) return;
  finger = [e.clientX, e.clientY];
  if (!hit) return;
  // Il dito poteva essere già giù quando è arrivato il colpo.
  if (hit.wiped.length) hit.wiped.at(-1).push(finger);
  else hit.wiped.push([finger]);
}, watch);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { finger = null; }, watch);

// ------------------------------------------------------------------ chi lancia

const ICON_PX = 112;

function picture(effect) {
  const c = h('canvas', { width: ICON_PX, height: ICON_PX, 'aria-hidden': 'true' });
  const ctx = c.getContext('2d');
  ctx.translate(ICON_PX / 2, ICON_PX / 2);
  ctx.scale(ICON_PX / 112, ICON_PX / 112);
  effect.icon(ctx);
  return c;
}

const badge = h('b');
const opener = h('button.throw-button', { type: 'button', hidden: true, 'aria-label': 'Disturba', title: 'Disturba', 'aria-expanded': 'false', onclick: () => { open = !open; refresh(); } },
  picture(EFFECTS[0]), badge);
const title = h('h2', { 'aria-live': 'polite' });
const people = h('div.throw-people');
const items = h('div.throw-items', {}, EFFECTS.map(e => h('button', { type: 'button', 'aria-label': e.name, title: e.name, onclick: event => hurl(e, event.currentTarget) }, picture(e))));
const panel = h('section.throw-panel', { hidden: true, 'aria-label': 'Pomodori e reazioni' },
  h('div.throw-head', {}, title, h('button.small', { type: 'button', onclick: () => { open = false; refresh(); } }, 'Chiudi')), people, items);
document.body.append(opener, panel);

/** Se la risposta non arriva si può riprovare. */
const ANSWER_MS = 3000;

let offer = null;
let open = false;
/** La vittima resta la stessa da un lancio all'altro, anche se la fase cambia. */
let target = null;
let sentAt = -Infinity;
let shown = '';
let timer = 0;
let room = 0;

/** view.throwing, o niente fuori dai giochi e se l'host li ha spenti. I tempi arrivano come attese e qui diventano istanti. */
export function offerThrows(next) {
  const now = performance.now();
  const before = offer;
  offer = next ? { ...next, fullAt: now + next.fullMs, targets: next.targets.map(t => ({ ...t, safeAt: now + t.safeMs })) } : null;
  // Chi sta contando i secondi non vede tornare i colpi, che arrivano a intervalli regolari: li ritrova quando ha finito.
  if (offer) offer.most = offer.counting ? Math.min(stock(now), before?.counting ? before.most : offer.max) : offer.max;
  else open = false;
  // Il pannello coprirebbe il pulsante da premere al momento giusto: ogni round comincia chiuso.
  if (offer?.counting && !before?.counting) open = false;
  sentAt = -Infinity;
  clearInterval(timer);
  timer = offer ? setInterval(refresh, 250) : 0;
  refresh();
}

const stock = now => offer.max - Math.ceil(Math.max(0, offer.fullAt - now) / offer.everyMs);

function headline(now, left, victim) {
  if (!offer.targets.length) return 'Non c\'è nessuno da disturbare';
  if (!left) return offer.counting ? 'Colpi finiti, per ora' : `Ricarico… ${Math.ceil((offer.fullAt - now) % offer.everyMs / 1000) || offer.everyMs / 1000} s`;
  if (!victim) return 'Scegli la vittima';
  return now < victim.safeAt ? `${victim.name} si sta riprendendo…` : `${victim.name} è nel mirino`;
}

function refresh() {
  const now = performance.now();
  opener.hidden = !offer;
  panel.hidden = !open;
  opener.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('can-throw', !!offer);
  if (offer) paintPanel(now);
  // La schermata si accorcia e finisce dove comincia il pannello, così scorrendo si arriva a tutto.
  const height = open ? panel.offsetHeight : 0;
  if (height === room) return;
  room = height;
  document.body.style.setProperty('--throwing', `${height}px`);
}

function paintPanel(now) {
  const left = Math.min(stock(now), offer.most);
  badge.textContent = left;
  opener.classList.toggle('empty', !left);
  if (!open) return;
  // Se ce n'è uno solo non c'è niente da scegliere.
  if (offer.targets.length === 1) target = offer.targets[0].id;
  const victim = offer.targets.find(t => t.id === target);
  title.textContent = headline(now, left, victim);
  const ready = left && victim && now >= victim.safeAt && now >= sentAt + ANSWER_MS;
  for (const b of items.children) b.disabled = !ready;
  const key = JSON.stringify([offer.targets.map(t => [t.id, now >= t.safeAt]), target]);
  if (key === shown) return;
  shown = key;
  const scrolled = people.scrollLeft;
  people.replaceChildren(...offer.targets.map(({ id, name: label, safeAt }) => tint(h(`button${now < safeAt ? '.safe' : ''}`, {
    type: 'button', 'data-id': id, 'aria-pressed': String(id === target), onclick: () => { target = id; refresh(); },
  }, label), label)));
  people.scrollLeft = scrolled;
}

function hurl(effect, button) {
  const to = target;
  const victim = [...people.children].find(b => b.dataset.id === to);
  sentAt = performance.now();
  act('throw', { to, what: effect.id });
  refresh();
  if (calm.matches || !victim) return;
  const a = button.getBoundingClientRect();
  const b = victim.getBoundingClientRect();
  const x = b.left + b.width / 2 - a.left - a.width / 2;
  const y = b.top + b.height / 2 - a.top - a.height / 2;
  const flying = picture(effect);
  flying.className = 'throw-flying';
  Object.assign(flying.style, { left: `${a.left + a.width / 2 - 26}px`, top: `${a.top + a.height / 2 - 26}px` });
  document.body.append(flying);
  flying.animate([
    { transform: 'none' }, { transform: `translate(${x / 2}px, ${y / 2 - 60}px) scale(1.5) rotate(180deg)`, offset: 0.35 },
    { transform: `translate(${x}px, ${y}px) rotate(360deg)`, offset: 0.7 }, { transform: `translate(${x}px, ${y}px) scale(1.7, .6)`, offset: 0.78, opacity: 1 },
    { transform: `translate(${x}px, ${y + 14}px)`, opacity: 0 },
  ], { duration: 900, easing: 'linear' }).onfinish = () => flying.remove();
}
