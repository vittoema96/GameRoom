import { h } from '/dom.js';
import { tint } from '/room.js';
import { COLORS, COLUMNS, ROWS } from './palette.js';

/** Quante caselle si vedono nella lente, per lato. */
const LENS = 5;
const LENS_PX = 150;
/** Quanto sta sopra il dito. */
const LIFT = 46;
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const clamp = (v, max) => Math.min(max, Math.max(0, v));
const split = cell => [cell % COLUMNS, Math.floor(cell / COLUMNS)];
const color = cell => `background:${COLORS[cell]}`;

/**
 * La tavolozza. Con onPick si punta: si trascina il dito, la lente mostra le caselle che copre, e onPick(casella) arriva quando si alza.
 * pins([{ cell, name, label, kind }]) mette le puntine, light(casella => bool) spegne le altre caselle.
 */
export function palette({ onPick } = {}) {
  const cells = COLORS.map((_, cell) => h('i', { style: color(cell) }));
  const layer = h('div.sfu-pins');
  const glass = Array.from({ length: LENS * LENS }, () => h('i'));
  const lens = h('div.sfu-lens', { hidden: true }, glass);
  const el = h(`div.sfu-board${onPick ? '.live' : ''}`, onPick ? { tabindex: 0, role: 'application', 'aria-label': 'Tavolozza: trascina il dito, o usa le frecce' } : { role: 'img', 'aria-label': 'Tavolozza' },
    h('div.sfu-cells', {}, cells), layer, lens);
  let at = null;
  let live = !!onPick;
  let finger = null;

  /** Sopra il dito; vicino al bordo in alto passa di fianco. */
  const look = (x, y, box) => {
    const [column, row] = split(at);
    glass.forEach((i, k) => {
      const c = column + (k % LENS) - (LENS - 1) / 2;
      const r = row + Math.floor(k / LENS) - (LENS - 1) / 2;
      i.style.cssText = c < 0 || r < 0 || c >= COLUMNS || r >= ROWS ? '' : color(r * COLUMNS + c);
    });
    const above = y > LENS_PX - 40;
    const left = above ? x - LENS_PX / 2 : x > box.width / 2 ? x - LENS_PX - LIFT : x + LIFT;
    lens.style.left = `${clamp(left, box.width - LENS_PX)}px`;
    lens.style.top = `${above ? y - LENS_PX - LIFT : Math.max(0, y - LENS_PX / 2)}px`;
    lens.hidden = false;
  };
  const point = e => {
    const box = el.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    at = clamp(Math.floor((y / box.height) * ROWS), ROWS - 1) * COLUMNS + clamp(Math.floor((x / box.width) * COLUMNS), COLUMNS - 1);
    look(x, y, box);
    onPick(at, false);
  };
  const lift = () => {
    if (finger === null) return;
    finger = null;
    lens.hidden = true;
    onPick(at, true);
  };
  if (onPick) {
    el.addEventListener('pointerdown', e => {
      if (!live || finger !== null) return;
      finger = e.pointerId;
      el.setPointerCapture(finger);
      point(e);
    });
    el.addEventListener('pointermove', e => { if (live && e.pointerId === finger) point(e); });
    for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, e => { if (e.pointerId === finger) lift(); });
    el.addEventListener('keydown', e => {
      const step = KEYS[e.key];
      if (!step || !live) return;
      e.preventDefault();
      const [column, row] = split(at ?? Math.floor(COLORS.length / 2) + COLUMNS / 2);
      at = clamp(row + step[1], ROWS - 1) * COLUMNS + clamp(column + step[0], COLUMNS - 1);
      onPick(at, true);
    });
  }
  return {
    el,
    /** Con false non si punta più; un dito ancora giù vale dov'è. */
    enable(on) {
      if (live && !on) lift();
      live = on;
      el.classList.toggle('live', on);
    },
    pins(list) {
      const piles = new Map();
      for (const pin of list) piles.set(pin.cell, [...(piles.get(pin.cell) ?? []), pin]);
      layer.replaceChildren(...[...piles].flatMap(([cell, pile]) => pile.map(({ name, label, kind }, k) => {
        const [column, row] = split(cell);
        // Sulla stessa casella si mettono in cerchio.
        const angle = (2 * Math.PI * k) / pile.length;
        const off = pile.length > 1 ? 9 : 0;
        const pin = h(`b.sfu-pin${kind ? `.${kind}` : ''}`, { style: `left:calc(${((column + 0.5) * 100) / COLUMNS}% + ${Math.round(off * Math.cos(angle))}px);top:calc(${((row + 0.5) * 100) / ROWS}% + ${Math.round(off * Math.sin(angle))}px)` }, label ?? [...name][0].toUpperCase());
        return name ? tint(pin, name) : pin;
      })));
      if (finger === null && onPick) at = list.find(pin => pin.kind === 'sfu-mine')?.cell ?? at;
    },
    light(lit) { cells.forEach((i, cell) => i.classList.toggle('off', !lit(cell))); },
    /** La casella giusta. */
    target(cell) {
      const [column, row] = split(cell);
      el.append(h('u.sfu-target', { style: `left:${(column * 100) / COLUMNS}%;top:${(row * 100) / ROWS}%;width:${100 / COLUMNS}%;height:${100 / ROWS}%` }));
    },
  };
}
