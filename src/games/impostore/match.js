/** Confronti tra parole scritte a mano: non contano maiuscole, accenti, spazi, trattini e apostrofi. */
export const plain = text => text.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');

const ENDING = /[aeiou]$/;

/** La stessa parola, anche al plurale o all'altro genere: "piramide" e "piramidi". */
function sameWord(a, b) {
  return a === b || (Math.min(a.length, b.length) >= 4 && a.length === b.length && ENDING.test(a) && ENDING.test(b) && a.slice(0, -1) === b.slice(0, -1));
}

/** Vero se un indizio contiene la parola segreta, o un pezzo importante: "pizzaiolo" per "pizza". */
export function reveals(clue, secret) {
  const said = plain(clue);
  if (sameWord(said, plain(secret))) return true;
  return secret.split(/[\s']+/).map(plain).filter(w => w.length >= 4)
    .some(w => sameWord(said, w) || (w.length >= 5 && said.startsWith(w.replace(ENDING, ''))));
}

const ARTICLE = /^(?:il|lo|la|i|gli|le|un|uno|una)\s+|^(?:l|un)['’]\s*/i;

/** Vero se è la parola segreta: si perdonano articolo, plurale e un errore di battitura nelle parole lunghe. */
export function isSecret(text, secret) {
  const a = plain(text.trim().replace(ARTICLE, ''));
  const b = plain(secret);
  if (sameWord(a, b)) return true;
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  return a.slice(k + 1) === b.slice(k + 1) || a.slice(k + 1) === b.slice(k) || a.slice(k) === b.slice(k + 1);
}
