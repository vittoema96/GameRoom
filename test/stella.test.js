import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { COUNT_MS, Stella } from '../src/games/stella/game.js';
import { REVIEWS } from '../src/games/stella/reviews.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['stella']);
});

const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const begin = () => { room.start(people[0]); room.debugSkip(); };
const right = () => room.game.options.indexOf(room.game.review.answer);
const vote = (p, option) => room.act(p, { type: 'vote', round: room.game.round, option });
const points = () => room.game.standings().map(s => s.points);

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('le quattro risposte sono le stesse per tutti, e fa punti solo chi indovina', () => {
  begin();
  const { options } = view(people[0]);
  assert.equal(new Set(options).size, 4);
  for (const p of people) assert.deepEqual(view(p).options, options);
  const ok = right();
  const no = [0, 1, 2, 3].filter(k => k !== ok);
  vote(people[0], ok);
  vote(people[1], no[0]);
  vote(people[2], no[0]);
  vote(people[3], no[1]);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(points(), [800, 0, 0, 0]);
  const v = view(people[1]);
  assert.equal(v.right, ok);
  assert.deepEqual(v.voters[no[0]], ['Leo', 'Vi']);
  assert.deepEqual(v.order, [no[2], no[1], no[0]], 'cadono dalla meno votata');
  assert.equal(v.gain, null);
  assert.ok(v.url.startsWith('https://'));
});

test('tra chi indovina conta la velocità, e cambiando idea vale l\'ultima scelta', () => {
  begin();
  const ok = right();
  const no = (ok + 1) % 4;
  vote(people[1], ok);
  pass(2000);
  vote(people[2], ok);
  pass(2000);
  vote(people[1], no);
  vote(people[1], ok);
  vote(people[2], ok);
  pass(2000);
  vote(people[0], ok);
  vote(people[3], no);
  assert.deepEqual(points(), [650, 700, 800, 0]);
  assert.deepEqual(view(people[1]).gain, { right: 600, fast: 100 });
  assert.deepEqual(view(people[3]).fast, [{ name: 'Vi', points: 200 }, { name: 'Leo', points: 100 }, { name: 'Ada', points: 50 }]);
});

test('se indovinano tutti sempre, la partita vale circa 6000 punti', () => {
  assert.deepEqual([5, 8, 12].map(ROUNDS => Stella.worth({ ROUNDS }, 6)), [{ right: 900, podio: [300, 150, 75] }, { right: 600, podio: [200, 100, 50] }, { right: 400, podio: [100, 50, 25] }]);
  assert.deepEqual(Stella.worth({ ROUNDS: 8 }, 1), { right: 800, podio: [] }, 'da soli non c\'è un podio');
});

test('mentre si sceglie si vedono le stelle, ma non la risposta, la fonte o i voti', () => {
  begin();
  vote(people[0], 1);
  const v = view(people[1]);
  assert.equal(v.myVote, null);
  for (const key of ['right', 'order', 'voters', 'about', 'url', 'ranking', 'answer']) assert.ok(!(key in v), key);
});

test('si può cambiare idea, e chi non risponde non blocca gli altri', () => {
  begin();
  vote(people[0], (right() + 1) % 4);
  vote(people[0], right());
  pass(21_200);
  assert.equal(phase(), 'RESULT');
  assert.equal(points()[0], 800);
  assert.deepEqual(view(people[0]).missing, ['Leo', 'Vi', 'Zoe']);
  pass(COUNT_MS + 10_200);
  assert.equal(phase(), 'GUESS');
  assert.equal(room.game.round, 2);
  assert.equal(view(people[0]).myVote, null);
});

test('risposte non valide e in ritardo sono rifiutate', () => {
  begin();
  for (const option of [-1, 4, '1', null, undefined]) refused(() => vote(people[0], option));
  refused(() => room.act(people[0], { type: 'vote', round: 9, option: 1 }));
  people.forEach(p => vote(p, 0));
  refused(() => vote(people[0], 0));
});

test('in venti con i bot si arriva alla classifica, senza recensioni ripetute', () => {
  room.addBots(people[0], 16);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 100 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.equal(new Set(room.game.asked).size, 8);
  assert.equal(view(people[0]).reviews.length, 8);
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin();
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 100);
    const before = people.map(p => room.view(p, true));
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    room.debug({ type: 'autofill' });
    if (phase() === 'RESULT') room.debugSkip();
  }
});

test('ogni recensione è completa, corta e con quattro risposte diverse', () => {
  for (const r of REVIEWS) {
    assert.ok(r.quote && r.about && r.url.startsWith('https://'), r.text);
    assert.ok(r.text.length <= 110, `${r.text.length}: ${r.text}`);
    assert.equal(new Set([r.answer, ...r.wrong]).size, 4, r.text);
    for (const option of [r.answer, ...r.wrong]) assert.ok(option.length <= 62, option);
    assert.ok(r.stars === null || (Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5), r.text);
  }
  assert.ok(REVIEWS.length >= 200);
  for (const key of ['id', 'text']) assert.equal(new Set(REVIEWS.map(r => r[key])).size, REVIEWS.length, key);
});
