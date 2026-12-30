import { icon, teeShape } from '/art.js';
import { h } from '/dom.js';

/** Unità logiche del foglio: devono coincidere con SIZE in src/sheet.js. */
const SIZE = 1000;
const ERASER = -1;
const MIN_STEP = 4;
const MAX_NUMBERS = 58000;
const WIDTHS = [9, 22, 52];

export const COLORS = [
  ['#17130f', 'Nero'], ['#e5322d', 'Rosso'], ['#f58a1f', 'Arancione'], ['#f2c200', 'Giallo'],
  ['#2c9c4b', 'Verde'], ['#1f57d6', 'Blu'], ['#d64fa0', 'Rosa'], ['#8a5433', 'Marrone'],
  ['#fffdf7', 'Bianco'],
];

/** Colore, nome e colore della stampa che ci si legge sopra. */
export const FABRICS = [
  ['#fffdf7', 'Bianco', '#17130f'], ['#2b2622', 'Nero', '#fffdf7'], ['#bcb8b1', 'Grigio', '#17130f'],
  ['#e5322d', 'Rosso', '#fffdf7'], ['#ffd23f', 'Giallo', '#17130f'], ['#23803d', 'Verde', '#fffdf7'],
  ['#1f57d6', 'Blu', '#fffdf7'], ['#8fd3f4', 'Celeste', '#17130f'], ['#ff9ec4', 'Rosa', '#17130f'],
];
const BLACK = 0;
const WHITE = 8;

export function dye(el, fabric) {
  el.style.setProperty('--fabric', FABRICS[fabric][0]);
  el.style.setProperty('--print', FABRICS[fabric][2]);
  return el;
}

/** Un tratto può avere un inchiostro fuori dalla tavolozza (ink) ed essere in secondo piano (alpha). */
function paintStroke(ctx, stroke) {
  const { c, w, p } = stroke;
  ctx.globalCompositeOperation = c === ERASER ? 'destination-out' : 'source-over';
  ctx.globalAlpha = stroke.alpha ?? 1;
  ctx.strokeStyle = c === ERASER ? '#000' : stroke.ink ?? COLORS[c][0];
  ctx.lineWidth = WIDTHS[w];
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  if (p.length === 2) ctx.lineTo(p[0] + 0.1, p[1]);
  for (let k = 2; k + 3 < p.length; k += 2) {
    ctx.quadraticCurveTo(p[k], p[k + 1], (p[k] + p[k + 2]) / 2, (p[k + 1] + p[k + 3]) / 2);
  }
  if (p.length > 2) ctx.lineTo(p[p.length - 2], p[p.length - 1]);
  ctx.stroke();
}

export function paint(canvas, strokes) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / SIZE, canvas.height / SIZE);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const s of strokes) paintStroke(ctx, s);
}

const cache = new Map();

/** I tratti di un disegno che sta tra i pieces del gioco: { strokes }. */
export function load(room, id) {
  if (!cache.has(id)) {
    const loading = fetch(`/api/piece/${room}/${id}`).then(r => {
      if (!r.ok) throw new Error('Disegno non disponibile');
      return r.json();
    });
    loading.catch(() => cache.delete(id));
    cache.set(id, loading);
  }
  return cache.get(id);
}

/** Canvas in sola lettura di un disegno che sta tra i pieces del gioco. */
export function picture(room, id) {
  const canvas = h('canvas.picture', { width: 640, height: 640 });
  const attempt = tries => load(room, id).then(sheet => paint(canvas, sheet.strokes))
    .catch(() => { if (tries > 0) setTimeout(attempt, 800, tries - 1); });
  attempt(5);
  return canvas;
}

export class Pad {
  constructor({ fabric, strokes }, onChange) {
    this.fabric = fabric;
    this.strokes = strokes;
    this.history = [];
    this.color = fabric === 1 ? WHITE : BLACK;
    this.width = 1;
    this.sheetHint = h('p.sheet-hint', {}, 'Scegli il colore della maglietta, poi disegna qui');
    // Il primo passo è il colore della maglietta; chi rientra con un disegno iniziato ritrova la penna.
    this.mode = strokes.length ? 'pen' : 'fabric';
    this.redraw = () => {};
    this.current = null;
    this.locked = false;
    this.onChange = onChange;
    this.canvas = h('canvas.pad', { width: 1000, height: 1000, 'aria-label': 'Foglio da disegno' });
    this.canvas.addEventListener('pointerdown', e => this.down(e));
    this.canvas.addEventListener('pointermove', e => this.move(e));
    for (const type of ['pointerup', 'pointercancel']) this.canvas.addEventListener(type, e => this.up(e));
    dye(this.canvas, fabric);
    this.repaint();
  }

  get sheet() {
    return { fabric: this.fabric, strokes: this.strokes };
  }

  get blank() {
    return this.strokes.every(s => s.c === ERASER);
  }

  sheetView() {
    return h('div.sheet', {}, this.canvas, this.sheetHint);
  }

  repaint() {
    this.sheetHint.hidden = this.strokes.length > 0 || this.mode !== 'fabric';
    dye(this.sheetHint, this.fabric);
    paint(this.canvas, this.strokes);
  }

  point(e) {
    const box = this.canvas.getBoundingClientRect();
    const clamp = v => Math.max(0, Math.min(SIZE, Math.round(v * SIZE)));
    return [clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height)];
  }

  down(e) {
    // Un solo dito alla volta: il palmo appoggiato non deve disegnare.
    if (this.locked || this.current || e.button > 0) return;
    if (this.strokes.reduce((n, s) => n + s.p.length, 0) > MAX_NUMBERS) return;
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    if (this.mode === 'fabric') { this.mode = 'pen'; this.redraw(); }
    this.history.push([...this.strokes]);
    this.pointer = e.pointerId;
    this.current = { c: this.mode === 'eraser' ? ERASER : this.color, w: this.width, p: this.point(e) };
    this.strokes.push(this.current);
    this.repaint();
    this.onChange();
  }

  move(e) {
    if (!this.current || e.pointerId !== this.pointer) return;
    const batch = e.getCoalescedEvents?.() ?? [];
    const p = this.current.p;
    for (const ev of batch.length ? batch : [e]) {
      const [x, y] = this.point(ev);
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= MIN_STEP) p.push(x, y);
    }
    this.repaint();
    this.onChange();
  }

  up(e) {
    if (!this.current || e.pointerId !== this.pointer) return;
    this.current = null;
    this.onChange();
  }

  lock(locked) {
    this.locked = locked;
    if (locked) this.current = null;
  }

  undo() {
    if (this.locked || !this.history.length) return;
    this.current = null;
    this.strokes = this.history.pop();
    this.repaint();
    this.onChange();
  }

  /** Si può annullare, quindi non chiede conferma. */
  clear() {
    if (this.locked || !this.strokes.length) return;
    this.current = null;
    this.history.push(this.strokes);
    this.strokes = [];
    this.repaint();
    this.onChange();
  }

  /** Tinge il foglio. L'inchiostro scelto cambia se sparirebbe sul nuovo colore. */
  dyeWith(fabric) {
    if (this.locked) return;
    this.fabric = fabric;
    dye(this.canvas, fabric);
    if (fabric === 1 && this.color === BLACK) this.color = WHITE;
    if (fabric === 0 && this.color === WHITE) this.color = BLACK;
    this.onChange();
  }

  /** Tre strumenti; la fila di colori sotto segue lo strumento: inchiostri per la penna, tessuti per la maglietta. */
  toolbar() {
    const palette = h('div.palette', { role: 'group' });
    const option = (spec, label, active, act, ...content) => h(spec, {
      type: 'button', 'aria-label': label, title: label, 'aria-pressed': String(active), onclick: () => { act(); draw(); },
    }, ...content);
    const modes = h('div.modes');
    const sizes = h('div.sizes');

    const draw = () => {
      this.repaint();
      const mode = (name, label, glyph) =>
        option('button.mode', label, this.mode === name, () => { this.mode = name; }, icon(glyph), h('span', {}, label));
      modes.replaceChildren(mode('fabric', 'Sfondo', 'tee'), mode('pen', 'Penna', 'pen'), mode('eraser', 'Gomma', 'eraser'));
      sizes.replaceChildren(...WIDTHS.map((_, k) => option('button.size', ['Tratto fine', 'Tratto medio', 'Tratto grosso'][k],
        this.width === k, () => { this.width = k; if (this.mode === 'fabric') this.mode = 'pen'; }, h('i'))));
      const fabrics = this.mode === 'fabric';
      palette.setAttribute('aria-label', fabrics ? 'Colore della maglietta' : 'Colore della penna');
      palette.replaceChildren(...(fabrics ? FABRICS : COLORS).map(([hex, name], k) => {
        const el = fabrics
          ? option('button.dye', `Maglietta: ${name}`, this.fabric === k, () => this.dyeWith(k), teeShape())
          : option('button.pot', name, this.mode === 'pen' && this.color === k, () => { this.color = k; this.mode = 'pen'; });
        el.style.setProperty('--fabric', hex);
        return el;
      }));
    };
    this.redraw = draw;
    draw();
    return h('div.toolbar', {}, h('div.kit', {}, modes, sizes), palette);
  }
}
