/**
 * L'archivio: disegni e slogan delle magliette che hanno vinto, conservati sui telefoni di chi c'era. Ogni telefono dice cosa ha (il
 * catalogo), la stanza sceglie e si fa mandare solo i disegni che servono. Qui niente è salvato oltre la vita della stanza.
 *
 * by è chi l'ha fatto: { id, name }, con id del suo telefono. times è in quante partite è già tornato.
 */
import { list, tidy } from '../../input.js';
import { shuffle } from '../../random.js';
import { cleanSlogan } from './slogan.js';

const MAX_DRAWINGS = 100;
const MAX_SLOGANS = 60;
const MAX_TIMES = 999;
const MAX_NAME = 14;
const ID = /^[\w-]{8,40}$/;

export const parseId = raw => (typeof raw === 'string' && ID.test(raw) ? raw : null);

const times = raw => (Number.isInteger(raw) && raw > 0 ? Math.min(MAX_TIMES, raw) : 0);

/** Quello che offre un telefono, ripulito: le voci rovinate si saltano. */
export function parseCatalog(body) {
  const by = raw => {
    const id = parseId(raw?.id);
    const name = tidy(raw?.name).slice(0, MAX_NAME);
    return id && name ? { id, name } : null;
  };
  return {
    drawings: list(body.drawings).slice(0, MAX_DRAWINGS).map(d => ({ id: parseId(d?.id), by: by(d?.by), times: times(d?.times) })).filter(d => d.id && d.by),
    slogans: list(body.slogans).slice(0, MAX_SLOGANS).map(s => ({ id: sloganId(cleanSlogan(s?.text)), text: cleanSlogan(s?.text), by: by(s?.by), times: times(s?.times) }))
      .filter(s => s.text && s.by),
  };
}

/** Due slogan uguali sono lo stesso, chiunque li abbia scritti. */
export const sloganId = text => text.toLowerCase();

/**
 * I pezzi di tutti i cataloghi, ognuno una volta: prima quelli tornati meno volte, poi a caso. offers è [[giocatore, voci]]; ogni pezzo
 * ha in lenders chi ce l'ha.
 */
export function gather(offers, rnd) {
  const all = new Map();
  for (const [player, entries] of offers) {
    for (const entry of entries) {
      const known = all.get(entry.id);
      if (!known) all.set(entry.id, { ...entry, lenders: [player] });
      else {
        known.times = Math.max(known.times, entry.times);
        if (!known.lenders.includes(player)) known.lenders.push(player);
      }
    }
  }
  return shuffle([...all.values()], rnd).sort((a, b) => a.times - b.times);
}
