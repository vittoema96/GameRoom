import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { known as letters } from '../public/games/cinquina/marks.js';
import { GameError } from '../src/errors.js';
import { known } from '../src/games/cinquina/dictionary.js';
import { compare, found, REVEAL_MS, worthOf } from '../src/games/cinquina/game.js';
import { WORDS } from '../src/games/cinquina/words.js';
import { Room } from '../src/room.js';
import { codesOf } from '../src/seen.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

/** Una stanza in cui la prima parola è sempre GATTO. */
function open(names, bots = 0) {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = names.map(name => room.join(name));
  if (bots) room.addBots(people[0], bots);
  room.choose(people[0], ['cinquina']);
  room.start(people[0]);
  room.debugSkip();
  room.game.asked = [WORDS.indexOf('gatto')];
}
beforeEach(() => open(['Ada', 'Leo', 'Vi']));

const refused = (run, text) => assert.throws(run, e => e instanceof GameError && (!text || e.message.includes(text)));
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const rows = p => room.game.rows[p.id]?.length ?? 0;
const guess = (p, word, row = rows(p)) => room.act(p, { type: 'guess', round: room.game.round, row, word });
const result = p => view(p).results.find(r => r.mine);

function pass(ms) {
  for (const end = now + ms; now < end;) {
    now += 200;
    people.forEach(p => room.seen(p));
    room.tick();
  }
}

test('le parole sono scritte bene, senza doppioni e tutte accettate', () => {
  assert.equal(new Set(WORDS).size, WORDS.length);
  assert.equal(new Set(codesOf(WORDS)).size, WORDS.length);
  for (const word of WORDS) assert.ok(/^[a-ilm-vz]{5}$/.test(word) && known(word), word);
  for (const word of ['gatti', 'andai', 'perche', 'citta', 'yacht']) assert.equal(known(word), word.length === 5, word);
  for (const word of ['', 'aaaaa', 'GATTO', undefined]) assert.ok(!known(word));
});

test('il confronto segna le doppie solo quante volte ci sono', () => {
  assert.equal(compare('gatto', 'gatto'), 'ooooo');
  assert.equal(compare('tatto', 'gatto'), '-oooo');
  assert.equal(compare('tetti', 'gatto'), '--oo-');
  assert.equal(compare('notte', 'tonno'), 'xox--');
  assert.equal(compare('anima', 'mamma'), 'x--oo');
  assert.equal(compare('palla', 'lampo'), 'xox--');
});

test('le lettere trovate si sommano tra i tentativi senza contarle due volte', () => {
  const of = (word, ...words) => found(words.map(w => ({ word: w, marks: compare(w, word) })));
  assert.equal(of('gatto'), 0);
  assert.equal(of('gatto', 'gatto'), 1);
  assert.equal(of('gatto', 'tenda'), 0.2, 'due che si sanno solo presenti');
  assert.equal(of('gatto', 'tenda', 'tenda'), 0.2);
  assert.equal(of('gatto', 'tenda', 'gamba'), 0.5, 'due al posto giusto e una T da qualche parte');
  for (const a of WORDS.slice(0, 200)) for (const b of ['serie', 'mamma', 'tatto']) assert.ok(of(b, a, 'notte') <= 1);
});

test('di ogni lettera la tastiera ricorda il segno migliore', () => {
  assert.deepEqual(letters([{ word: 'tenda', marks: 'x---x' }, { word: 'tatto', marks: '-oooo' }]), { t: 'o', e: '-', n: '-', d: '-', a: 'o', o: 'o' });
});

test('chi arriva prima e con meno tentativi fa più punti, e quando hanno finito tutti si va avanti', () => {
  guess(people[0], 'tenda');
  pass(10_000);
  guess(people[1], 'gatto');
  pass(5000);
  guess(people[0], 'gatto');
  guess(people[2], 'tenda');
  for (const word of ['serie', 'mondo', 'pizza', 'fiume']) guess(people[2], word);
  assert.equal(phase(), 'GUESS');
  guess(people[2], 'gamba');
  assert.equal(phase(), 'RESULT');
  const [ada, leo, vi] = people.map(result);
  assert.deepEqual([leo.solved, leo.found, leo.tries, leo.speed], [true, 750, 750, 500]);
  assert.deepEqual([ada.solved, ada.found, ada.tries, ada.speed], [true, 750, 600, 250]);
  assert.ok(!vi.solved && vi.found > 0 && vi.found < 750 && !vi.tries && !vi.speed);
  assert.deepEqual([2, 3, 5].map(worthOf), [{ letter: 200, spare: 200, podio: 1000 }, { letter: 150, spare: 150, podio: 500 }, { letter: 100, spare: 75, podio: 300 }]);
  assert.equal(view(people[0]).word, 'gatto');
  assert.deepEqual(view(people[0]).results.map(r => r.name), ['Leo', 'Ada', 'Vi']);
});

test('i tentativi sbagliati non si consumano, e uno rimandato due volte vale una volta', () => {
  const [ada] = people;
  refused(() => guess(ada, 'gattt'), 'GATTT');
  for (const word of ['gatt', 'gattoo', 'GATTO', 'città', 5, null, undefined]) refused(() => guess(ada, word));
  guess(ada, 'tenda');
  guess(ada, 'tenda', 0);
  assert.equal(rows(ada), 1);
  refused(() => guess(ada, 'tenda'), 'già provata');
  refused(() => guess(ada, 'mondo', 0));
  refused(() => guess(ada, 'mondo', 2));
  refused(() => room.act(ada, { type: 'guess', round: 2, row: 1, word: 'mondo' }));
  guess(ada, 'gatto');
  refused(() => guess(ada, 'mondo'), 'finito');
  assert.equal(rows(ada), 2);
});

test('la parola non arriva ai telefoni prima della fine, nemmeno come codice', () => {
  const [ada, leo] = people;
  const code = codesOf(WORDS)[WORDS.indexOf('gatto')];
  room.game.shown = { code, counts: Object.fromEntries(people.map(p => [p.id, [1, 1]])) };
  guess(leo, 'gatto');
  guess(ada, 'tenda');
  const seen = JSON.stringify(view(ada));
  assert.ok(!seen.includes('gatto') && !seen.includes(`"${code}"`) && !seen.includes('plan') && !seen.includes('ooooo'));
  assert.equal(view(ada).others, undefined, 'chi gioca non vede gli altri');
  // Chi ha finito senza trovarla vede i colori degli altri, non le lettere.
  for (const word of ['serie', 'mondo', 'pizza', 'fiume', 'gamba']) guess(ada, word);
  assert.ok(!JSON.stringify(view(ada)).includes('gatto'));
  assert.deepEqual(view(ada).others, [{ name: 'Leo', marks: ['ooooo'] }, { name: 'Vi', marks: [] }]);
});

test('allo scadere valgono le lettere trovate, e chi non ha provato non prende niente', () => {
  guess(people[0], 'tenda');
  pass(181_200);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual([result(people[0]).found, view(people[0]).missing], [150, ['Leo', 'Vi']]);
  pass(REVEAL_MS + 12_200);
  assert.equal(room.game.round, 2);
});

test('da soli la velocità si misura sul tempo avanzato', () => {
  open(['Ada']);
  pass(90_000);
  guess(people[0], 'gatto');
  assert.equal(phase(), 'RESULT');
  assert.ok(Math.abs(result(people[0]).speed - 250) <= 25);
});

test("chiudendo a metà restano i punti di quello che si è trovato, e non c'è una parola mai cominciata", () => {
  guess(people[0], 'gatto');
  room.act(people[0], { type: 'closeGame', from: 0 });
  assert.equal(phase(), 'FINAL');
  assert.equal(view(people[0]).standings[0].points, 2000);
  assert.equal(view(people[0]).history.length, 1);
});

test('i bot scrivono un tentativo alla volta e finiscono da soli', () => {
  open(['Ada'], 9);
  const bots = room.players.filter(p => p.bot);
  const before = bots.map(rows);
  for (let k = 0; k < 800 && phase() === 'GUESS'; k++) {
    pass(200);
    bots.forEach((p, n) => { if (phase() === 'GUESS') assert.ok(rows(p) - before[n] <= 1); before[n] = rows(p); });
    if (bots.every(p => p.game.done)) break;
  }
  assert.ok(bots.every(p => p.game.done) && now < 1_000_000 + 180_000);
});

test('la partita salvata riparte uguale a ogni passo', () => {
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 50);
    if (phase() === 'GUESS') guess(people[k % 2], 'tenda');
    const before = people.map(p => room.view(p, true));
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    if (phase() === 'GUESS') room.debug({ type: 'autofill' });
    if (phase() === 'RESULT') room.debugSkip();
  }
  assert.equal(view(people[0]).history.length, 3);
});
