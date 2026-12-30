import { tidy } from '../../input.js';

export const MAX_SLOGAN = 60;
/** Nel gioco non c'è un limite: questo serve solo a proteggere il server. */
export const MAX_SLOGANS = 100;

export function cleanSlogan(raw) {
  const text = tidy(raw);
  if (text.length <= MAX_SLOGAN) return text;
  // Non si taglia a metà un'emoji.
  return text.slice(0, /[\ud800-\udbff]/.test(text[MAX_SLOGAN - 1]) ? MAX_SLOGAN - 1 : MAX_SLOGAN);
}
