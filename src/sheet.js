import { GameError } from './errors.js';

/**
 * Un disegno fatto sul telefono, per qualsiasi gioco. Un foglio è { fabric, strokes }: fabric è il colore dello sfondo;
 * ogni tratto è { c: colore, w: spessore, p: [x, y, x, y, ...] } con coordinate intere da 0 a SIZE. I colori sono indici
 * delle palette in public/drawing.js.
 */
export const SIZE = 1000;
export const ERASER = -1;
export const COLORS = 9;
export const FABRICS = 9;
const WIDTHS = 3;
const MAX_STROKES = 2000;
const MAX_NUMBERS = 60_000;

export const EMPTY_SHEET = Object.freeze({ fabric: 0, strokes: [] });

export const isBlank = sheet => sheet.strokes.every(s => s.c === ERASER);

/** Controlla ciò che manda il telefono. Oltre i limiti tronca, per non far perdere il disegno al giocatore. */
export function parseSheet(fabric, raw) {
  if (!Array.isArray(raw)) throw new GameError('Disegno non valido', 400);
  const strokes = [];
  let numbers = 0;
  for (const s of raw) {
    if (!Array.isArray(s?.p) || s.p.length < 2 || s.p.length % 2) throw new GameError('Disegno non valido', 400);
    numbers += s.p.length;
    if (strokes.length >= MAX_STROKES || numbers > MAX_NUMBERS) break;
    strokes.push({ c: within(s.c, ERASER, COLORS - 1), w: within(s.w, 0, WIDTHS - 1), p: s.p.map(n => within(n, 0, SIZE)) });
  }
  return { fabric: within(fabric, 0, FABRICS - 1), strokes };
}

function within(n, min, max) {
  if (typeof n !== 'number' || Number.isNaN(n)) throw new GameError('Disegno non valido', 400);
  return Math.max(min, Math.min(max, Math.round(n)));
}
