import { GameError } from '../../errors.js';
import { nearest } from '../../../public/games/sfumature/palette.js';

export const MAX_WORD = 20;
export const MAX_HINT = 30;

/**
 * I nomi dei colori più comuni, con plurali e diminutivi, e chiaro e scuro: direbbero dove guardare. Gli altri, come lavanda o
 * petrolio, valgono.
 */
const BANNED = new RegExp(`^(?:${[
  'ross(?:o|a|i|e|ino|ina|iccio|iccia|astro|astra|issimo|issima)', 'verd(?:e|i|ino|ina|astro|astra|ognolo|ognola|issimo|issima)',
  'giall(?:o|a|i|e|ino|ina|astro|astra|ognolo|ognola|issimo|issima)', 'blu(?:astro|astra|ette)?', 'azzurr(?:o|a|i|e|ino|ina|ognolo|ognola|issimo|issima)',
  'celest(?:e|i|ino|ina)', 'aranci(?:one|oni|ato|ata)', 'viol(?:a|acea|aceo|etto|etta)', 'ros(?:a|ato|ata|ino|ina)', 'marron(?:e|i|cino|cina)',
  'bianc(?:o|a|hi|he|astro|astra|hissimo|hissima)', 'ner(?:o|a|i|e|astro|astra|issimo|issima)', 'grigi(?:o|a|e|astro|astra|ssimo|ssima)?',
  'chiar(?:o|a|i|e|ino|ina|issimo|issima)', 'scur(?:o|a|i|e|etto|etta|issimo|issima)',
].join('|')})$`);

const plain = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** La prima parola vietata di un indizio, com'è scritta, o undefined. */
export const banned = text => text.split(/[^\p{L}\p{M}]+/u).find(word => BANNED.test(plain(word)));

/** Conta quello che è separato da spazi: «d'inverno» è una parola sola. */
const words = text => text.trim().split(/\s+/);

/** Controlla un indizio confermato: come nel gioco da tavolo, il primo è una parola sola e il secondo al massimo due. */
export function checkCue(text, single) {
  const max = single ? MAX_WORD : MAX_HINT;
  if (!/[\p{L}\p{N}]/u.test(text)) throw new GameError('Scrivi un indizio');
  if (text.length > max) throw new GameError(`Massimo ${max} caratteri`);
  if (words(text).length > (single ? 1 : 2)) throw new GameError(single ? 'Il primo indizio è una parola sola' : 'Il secondo indizio è al massimo di due parole');
  const word = banned(text);
  if (word) throw new GameError(`«${word}» non vale: niente nomi di colori, né chiaro o scuro`);
}

/** Quello che si può tenere di una bozza a tempo scaduto, o null: se le parole sono troppe, le prime. */
export function salvage(text, single) {
  for (const attempt of [text, words(text).slice(0, single ? 1 : 2).join(' ')]) {
    try {
      checkCue(attempt, single);
      return attempt;
    } catch { /* non vale: si prova con quello dopo */ }
  }
  return null;
}

/** Gli indizi dei bot: primo, secondo e colore. */
export const BOT_CUES = [
  ['Puffo', 'Molto stanco', '#1f6f9f'], ['Fegato', 'Dopo Capodanno', '#6b1f1a'],
  ['Aperol', 'Troppo ghiaccio', '#ff9f5c'], ['Evidenziatore', 'Quasi scarico', '#e4f23a'],
  ['Melanzana', 'Alla parmigiana', '#43194f'], ['Gomma', 'Già masticata', '#f4b9ce'],
  ['Semaforo', 'Multa sicura', '#e0201b'], ['Pomodoro', 'Di gennaio', '#e8705a'],
  ['Vergogna', 'Al karaoke', '#f0647a'], ['Aragosta', 'Inglese abbronzato', '#e8503a'],
  ['Zucca', 'Dopo Halloween', '#d9731a'], ['Spritz', 'Terzo giro', '#ff6a1a'],
  ['Abbronzatura', 'Con lampada', '#c0662a'], ['Carota', 'Dimenticata, molle', '#e88a3c'],
  ['Tuorlo', 'Carbonara vera', '#f7a81b'], ['Senape', 'Sulla camicia', '#c99a1e'],
  ['Limone', 'Spremuto male', '#f5e63a'], ['Taxi', 'New York', '#f6c81a'],
  ['Denti', 'Troppo caffè', '#e8dba0'], ['Lime', 'Nel mojito', '#a8d62a'],
  ['Shrek', 'La palude', '#7a9a2a'], ['Oliva', 'Nel Martini', '#7c7a22'],
  ['Cetriolo', 'Sugli occhi', '#5c9a3c'], ['Alieno', 'Mal d’auto', '#5fe04a'],
  ['Cactus', 'Quasi morto', '#3c7a44'], ['Bosco', 'A mezzanotte', '#123d22'],
  ['Spinaci', 'Tra denti', '#1f5a2c'], ['Biliardo', 'Bar sport', '#12734a'],
  ['Menta', 'Dal dentista', '#9fe8c8'], ['Chirurgo', 'Bisturi smarrito', '#2f9a8c'],
  ['Piscina', 'Pipì sospetta', '#4fd6e0'], ['Prato', 'Del vicino', '#4aa50f'],
  ['Petrolio', 'Gabbiano triste', '#0f3f4a'], ['Cielo', 'Dall’ufficio', '#8cc4f0'],
  ['Viagra', 'Nonno felice', '#3f7fe0'], ['Jeans', 'Mai lavati', '#4a6a94'],
  ['Notte', 'Prima dell’esame', '#141c4a'], ['Carabiniere', 'In borghese', '#1c2a66'],
  ['Detersivo', 'Non bere', '#2f5af0'], ['Mirtillo', 'Macchia eterna', '#3c3484'],
  ['Lavanda', 'Cassetto, nonna', '#b49ae8'], ['Livido', 'Secondo giorno', '#5f3c84'],
  ['Mago', 'Da compleanno', '#6a2ad0'], ['Uva', 'Troppo matura', '#5a1f5c'],
  ['Barbie', 'Col mutuo', '#f03c9c'], ['Fenicottero', 'Gonfiabile, bucato', '#f88aa8'],
  ['Maialino', 'Appena lavato', '#f5b4b4'], ['Mortadella', 'Col pistacchio', '#eda5a0'],
  ['Barbabietola', 'Mani sporche', '#8a1446'], ['Vinaccia', 'Divano nuovo', '#6a1230'],
  ['Cardinale', 'In ritardo', '#b0122a'], ['Ketchup', 'Sulla pasta', '#a81c14'],
  ['Miele', 'Sul telecomando', '#d98a0a'], ['Ananas', 'Sulla pizza', '#f0cf1a'],
  ['Castoro', 'Tutto bagnato', '#5c3f2c'], ['Cioccolato', 'Sul divano', '#4a2a1c'],
  ['Invidia', 'Del collega', '#2f7a1a'], ['Smeraldo', 'Purtroppo finto', '#0a8a5a'],
  ['Pavone', 'In amore', '#0a6f86'], ['Facebook', 'Zia commenta', '#1f6fe0'],
  ['Mozzarella', 'Scaduta ieri', '#eceee8'], ['Sabbia', 'Nelle mutande', '#dcc8a0'],
  ['Mutande', 'Lavaggio sbagliato', '#d8c4c8'], ['Nebbia', 'In tangenziale', '#c4ccd4'],
  ['Fragola', 'Fuori stagione', '#e8203f'], ['Mattone', 'In faccia', '#a5533c'],
].map(([word, hint, hex]) => ({ word, hint, cell: nearest(hex) }));
