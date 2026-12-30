import { GameError } from './errors.js';

/** Controlli sulla forma di ciò che mandano i telefoni: può essere qualsiasi cosa. */

export function string(value) {
  if (typeof value === 'string') return value;
  throw new GameError('Atteso un testo', 400);
}

export function integer(value) {
  if (Number.isFinite(value)) return Math.trunc(value);
  throw new GameError('Atteso un numero', 400);
}

export function list(value) {
  if (Array.isArray(value)) return value;
  throw new GameError('Attesa una lista', 400);
}

/** Una riga sola, senza spazi di troppo. */
export const tidy = raw => (typeof raw === 'string' ? raw.replace(/[\x00-\x1f\x7f\s]+/g, ' ').trim() : '');
