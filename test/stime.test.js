import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { place, reveal } from '../public/games/stime/reveal.js';
import { HOLDS, LAND_MS } from '../public/needle.js';
import { closePoints, COUNT_MS, MAX_GUESS, orderPoints, stakeFor } from '../src/games/stime/game.js';
import { QUESTIONS } from '../src/games/stime/questions.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['stime']);
  room.changeSetting(people[0], 'stime', 'ROUNDS', 7);
});

const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const begin = () => {
  room.start(people[0]);
  room.debugSkip();
  room.game.asked = [QUESTIONS.findIndex(q => q.answer === 100)];
};
const guess = (p, value, done = true) => room.act(p, { type: 'guess', round: room.game.round, value, done });
const guessAll = values => people.forEach((p, k) => guess(p, values[k]));
const points = () => room.game.standings().map(s => s.points);

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('i punti per la distanza calano con la differenza, uguali per eccesso e per difetto', () => {
  assert.deepEqual([100, 150, 50, 200, 25, 5000, 0].map(g => closePoints(g, 100, 500)), [500, 250, 250, 0, 130, 0, 0]);
  assert.equal(closePoints(1_000_001, 1_000_000, 500), 490, 'solo quella esatta arriva a 500');
  assert.ok(closePoints(110, 100, 500) > closePoints(130, 100, 500));
});

test('i punti per l\'ordine vanno da 500 a zero in parti uguali', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(k => orderPoints(k, 5, 500)), [500, 380, 250, 130, 0]);
  assert.equal(orderPoints(19, 20, 500), 0);
});

test('con più domande ognuna vale meno, e il massimo della partita non cambia', () => {
  assert.equal(stakeFor(7), 500);
  for (const rounds of [3, 7, 15]) assert.ok(Math.abs(2 * stakeFor(rounds) * rounds - 7000) <= 100, String(rounds));
  room.changeSetting(people[0], 'stime', 'ROUNDS', 14);
  begin();
  guessAll([100, 5000, 6000, 7000]);
  assert.equal(points()[0], 500);
});

test('ordine e distanza si sommano', () => {
  begin();
  guessAll([100, 200, 1000, 90]);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(points(), [1000, 170, 0, 330 + 450]);
  const v = view(people[1]);
  assert.deepEqual(v.results.map(r => [r.name, r.place, r.mine]), [['Ada', 0, false], ['Zoe', 1, false], ['Leo', 2, true], ['Vi', 3, false]]);
  assert.equal(v.answer, 100);
  assert.ok(v.url.startsWith('https://'));
});

test('il più vicino prende i punti dell\'ordine anche se sono tutti lontanissimi', () => {
  begin();
  guessAll([5000, 6000, 7000, 8000]);
  assert.deepEqual(points(), [500, 330, 170, 0]);
});

test('conta la differenza: con 100 di risposta, 10 è più vicino di 430', () => {
  begin();
  guessAll([430, 10, 1000, 2000]);
  assert.deepEqual(room.game.results.map(r => r.value), [10, 430, 1000, 2000]);
  assert.deepEqual(points(), [330, 500 + 50, 170, 0]);
});

test('a pari distanza il posto è lo stesso, per eccesso o per difetto', () => {
  begin();
  guessAll([50, 150, 150, 300]);
  assert.deepEqual(room.game.results.map(r => r.place), [0, 0, 0, 3]);
  assert.deepEqual(points().slice(0, 3), [750, 750, 750]);
});

test('allo scadere vale la bozza; chi non ha scritto niente non prende punti', () => {
  begin();
  const before = room.version;
  guess(people[0], 100, false);
  guess(people[1], 0, false);
  guess(people[2], 90, false);
  guess(people[2], null, false);
  assert.equal(room.version, before, 'una bozza non manda niente a nessuno');
  assert.equal(room.view(people[0], true).draft, 100);
  assert.equal(room.view(people[2], true).draft, null);
  pass(41_200);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(points(), [1000, 330, 0, 0]);
  assert.deepEqual(view(people[0]).missing, ['Vi', 'Zoe']);
});

test('se nessuno scrive niente si va avanti lo stesso', () => {
  begin();
  pass(41_200);
  assert.deepEqual(view(people[0]).results, []);
  pass(20_200);
  assert.equal(phase(), 'GUESS');
  assert.equal(room.game.round, 2);
});

test('si può ripensarci finché non hanno confermato tutti', () => {
  begin();
  guess(people[0], 7);
  guess(people[0], 7, false);
  assert.equal(people[0].game.done, false);
  guessAll([100, 1, 1, 1]);
  assert.equal(room.game.results[0].value, 100);
});

test('numeri non validi e risposte in ritardo sono rifiutati', () => {
  begin();
  for (const value of [-1, 1.5, MAX_GUESS + 1, NaN, Infinity, '12', null, undefined, [3]]) refused(() => guess(people[0], value));
  refused(() => room.act(people[0], { type: 'guess', round: 9, value: 3, done: true }));
  guessAll([1, 2, 3, 4]);
  refused(() => guess(people[0], 5));
});

test('mentre si scrive nessuno vede la risposta, la fonte o le stime degli altri', () => {
  begin();
  guess(people[0], 987_654);
  const v = room.view(people[1], true);
  assert.equal(v.draft, null);
  for (const key of ['answer', 'url', 'results', 'ranking']) assert.ok(!(key in v), key);
  assert.ok(!JSON.stringify(v).includes('987654'));
});

test('le domande non si ripetono, nemmeno giocando due volte di fila', () => {
  const seen = [];
  for (let k = 0; k < 2; k++) {
    room.start(people[0]);
    room.debugSkip();
    while (phase() !== 'FINAL') room.debugSkip();
    seen.push(...room.game.asked);
    assert.equal(view(people[0]).questions.length, 7);
    room.lobby(people[0]);
  }
  assert.equal(new Set(seen).size, 14);
});

test('in venti con i bot si arriva da soli alla classifica, anche se qualcuno esce', () => {
  room.addBots(people[0], 16);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 100 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.ok(points().some(p => p > 0));
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin();
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 100);
    const before = people.map(p => room.view(p, true));
    const debug = room.debugView();
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    assert.deepEqual(room.debugView(), debug);
    room.debug({ type: 'autofill' });
    if (phase() === 'RESULT') room.debugSkip();
  }
});

test('dalla pagina di debug si arriva a ogni fase', () => {
  for (const target of ['GUESS', 'RESULT', 'GUESS', 'FINAL']) {
    room.debugJump(target);
    assert.equal(phase(), target);
  }
});

test('ogni domanda è completa, con un numero intero da 10 in su e una fonte', () => {
  for (const q of QUESTIONS) {
    assert.ok(q.topic && q.about && q.unit && q.url.startsWith('https://'), q.text);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 10 && q.answer < MAX_GUESS / 6, q.text);
  }
  assert.ok(QUESTIONS.length >= 200);
  for (const key of ['id', 'text']) assert.equal(new Set(QUESTIONS.map(q => q[key])).size, QUESTIONS.length, key);
});

test('la lancetta resta sulla barra, non salta e si ferma sulla risposta', () => {
  const cases = [[[30, 1300, 250, 420], 300], [[5000, 6000], 10], [[1, 2, 3], 1_000_000], [[100, 110, MAX_GUESS], 100], [[7, 7, 7], 7], [[0], 50], [[0, 0], 50], [[], 80]];
  for (const [values, answer] of cases) {
    const show = reveal(values, answer);
    let before = show.needle(0);
    for (let ms = 0; ms <= COUNT_MS; ms += 16) {
      const x = show.needle(ms);
      const [low, high] = show.scale(ms);
      assert.ok(x >= 0 && x <= 1 && Math.abs(x - before) < 0.08, `${values} ${ms}: ${before} ${x}`);
      assert.ok(low >= 0 && high > low);
      before = x;
    }
    const [low, high] = show.last;
    assert.ok(Math.abs(low + show.needle(LAND_MS) * (high - low) - answer) < 1e-6 * high, String(values));
    const near = Math.min(...values.map(v => Math.abs(v - answer)));
    if (values.length) assert.ok(values.some(v => Math.abs(v - answer) === near && v >= low && v <= high), 'la stima migliore si vede');
  }
  assert.ok(LAND_MS < COUNT_MS);
});

test('la scala di partenza non dipende dalla risposta, e una stima enorme non schiaccia le altre', () => {
  const values = [90, 120, 200, MAX_GUESS];
  assert.deepEqual(reveal(values, 100).first, reveal(values, 9000).first);
  assert.ok(reveal(values, 100).last[1] < 300);
  assert.equal(place(MAX_GUESS, reveal(values, 100).last), 1);
});

test('la lancetta esita sulle stime scelte', () => {
  const show = reveal([30, 1300, 250, 420], 300);
  HOLDS.forEach(([from, to], k) => {
    const x = place(show.stops[k], show.last);
    for (let ms = from; ms < to; ms += 16) assert.ok(Math.abs(show.needle(ms) - x) < 0.01);
  });
});
