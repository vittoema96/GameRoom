import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { facing, LANDED_MS, turned } from '../public/games/ruota/spin.js';
import { GameError } from '../src/errors.js';
import { gain, REVEAL_MS } from '../src/games/ruota/game.js';
import { sliceAt, SLICES, SLOTS, TURN } from '../src/games/ruota/wheel.js';
import { Room } from '../src/room.js';
import { limitFor } from '../src/stakes.js';
import { seeded } from './seeded.js';

let now;
let room;
let ada;
let leo;
let vi;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(4));
  [ada, leo, vi] = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
});

const view = (p = ada) => room.view(p, false);
const refused = run => assert.throws(run, GameError);
const act = (p, type, more = {}) => room.act(p, { type, ...more });
const ids = list => list.map(p => p.id);

function pass(ms, online = [ada, leo, vi]) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

/** Finito un gioco solo con questi punti, si arriva alle puntate. */
function wheel(points = [3000, 1370, 5000]) {
  act(ada, 'choose', { games: ['secondo'] });
  act(ada, 'closing', { games: ['ruota'] });
  room.start(ada);
  room.debugSkip();
  [ada, leo, vi].forEach((p, k) => { room.game.points[p.id] = points[k]; });
  act(ada, 'closeGame', { from: 0 });
  assert.equal(view().following, 'O la va o la spacca');
  act(ada, 'nextGame', { from: 0 });
  room.debugSkip();
  assert.equal(view().phase, 'BET');
}

/** Il giro si ferma con lo spicchio di questo valore davanti a slot. */
function rig(slot, value) {
  const slice = SLICES.findIndex(s => s.value === value);
  const turn = Array.from({ length: TURN }, (_, k) => k).find(t => sliceAt(slot, t) === slice);
  room.rnd.int = () => turn;
}

test('la ruota: un giro intero, 24 spicchi uguali, con la stessa probabilità da ogni posto', () => {
  assert.equal(SLICES.reduce((sum, s) => sum + s.size, 0), TURN);
  const count = value => SLICES.filter(s => s.value === value).length;
  assert.deepEqual([3, 2, 1, 0.5, 0.25, 0, null].map(count), [3, 7, 4, 4, 2, 3, 1]);
  SLICES.forEach((s, k) => assert.notEqual(s.value, SLICES[(k + 1) % SLICES.length].value));
  for (let slot = 0; slot < SLOTS; slot++) {
    const hits = Array(SLICES.length).fill(0);
    for (let turn = 0; turn < TURN; turn++) hits[sliceAt(slot, turn)]++;
    assert.deepEqual(hits, SLICES.map(s => s.size));
  }
  assert.ok(SLICES.every(s => s.size === TURN / 24));
});

test('telefono e server vedono lo stesso spicchio, e la ruota si ferma dove deve senza tornare indietro', () => {
  const v = { slices: SLICES, turnSize: TURN, slots: SLOTS };
  for (const turn of [0, 1, 45, 46, 777, TURN - 1]) {
    for (let slot = 0; slot < SLOTS; slot++) assert.equal(facing(v, slot, turned(LANDED_MS, turn, TURN) % TURN), sliceAt(slot, turn));
    let before = 0;
    for (let ms = 0; ms <= LANDED_MS; ms += 50) {
      assert.ok(turned(ms, turn, TURN) >= before);
      before = turned(ms, turn, TURN);
    }
  }
  assert.ok(LANDED_MS < REVEAL_MS);
});

test('quanto si guadagna', () => {
  assert.deepEqual([3, 2, 1, 0.5, 0.25, 0, null].map(v => gain(1000, v, 8000)), [2000, 1000, 0, -500, -750, -1000, -8000]);
  assert.equal(gain(1233, 1, 1233), 0);
  assert.ok(gain(1233, 0.25, 1233) >= -1233);
});

test('il finale non si sceglie con gli altri: lo accende l’host, e da solo non basta', () => {
  assert.ok(!view().games.some(g => g.id === 'ruota'));
  assert.equal(view().closing.pick, null);
  refused(() => act(ada, 'choose', { games: ['ruota'] }));
  refused(() => act(leo, 'closing', { games: ['ruota'] }));
  act(ada, 'closing', { games: ['ruota'] });
  assert.match(view().problem, /almeno un gioco/);
  refused(() => room.start(ada));
  act(ada, 'choose', { games: ['secondo'] });
  room.start(ada);
  assert.deepEqual(view().playlist.map(g => g.id), ['secondo', 'ruota']);
  refused(() => act(ada, 'closing', { games: [] }));
});

test('con la votazione anche il finale si vota, e serve più della metà', () => {
  act(ada, 'closing', { games: ['ruota'] });
  act(ada, 'voting', { on: true });
  assert.equal(view().closing.pick, null, 'si riparte dai voti');
  refused(() => act(ada, 'closing', { games: ['ruota'] }));
  act(leo, 'ballot', { games: ['ruota'] });
  assert.deepEqual([view().closing.pick, view().closing.games[0].voters, view().playlist], [null, [leo.id], []]);
  act(vi, 'ballot', { games: ['ruota'] });
  assert.equal(view().closing.pick.id, 'ruota');
  assert.match(view().problem, /almeno un gioco/, 'da solo non basta');
  act(vi, 'ballot', { games: ['secondo', 'ruota'] });
  assert.equal(view().problem, null);
  room.join('Zoe');
  assert.equal(view().closing.pick, null, '2 su 4 non è più della metà');
  act(ada, 'ballot', { games: ['ruota'] });
  room.start(ada);
  assert.deepEqual(view().playlist.map(g => g.id), ['secondo', 'ruota']);
  act(ada, 'closeGame', { from: 0 });
  room.lobby(ada);
  assert.equal(view().closing.pick, null, 'ogni serata si vota da capo');
});

test('senza punti da rischiare la ruota si salta', () => {
  act(ada, 'choose', { games: ['secondo'] });
  act(ada, 'closing', { games: ['ruota'] });
  room.start(ada);
  act(ada, 'closeGame', { from: 0 });
  assert.equal(view().following, null);
  act(ada, 'nextGame', { from: 0 });
  assert.equal(view().phase, 'LOBBY');
  assert.ok(view().closing.pick, 'resta accesa per la serata dopo');
});

test('il massimo è un quinto dei punti di chi è in testa, arrotondato a 100, e puntarlo conviene in media a tutti', () => {
  assert.deepEqual([4000, 12_000, 24_000, 4850, 150, 10].map(limitFor), [800, 2400, 4800, 1000, 100, 100]);
  for (const most of [1000, 4850, 12_000, 40_000]) {
    for (const mine of [most, most / 2, most / 5]) {
      const bet = Math.min(limitFor(most), mine);
      assert.ok(SLICES.reduce((sum, s) => sum + gain(bet, s.value, mine), 0) > 0, `${mine} su ${most}`);
    }
  }
});

test('puntate: mai più del massimo né di quello che si ha, segrete, e ci si ripensa', () => {
  wheel([3000, 870, 5000]);
  assert.deepEqual([view(ada).points, view(leo).points, view(vi).points], [3000, 870, 5000]);
  assert.ok(!JSON.stringify(view(ada)).includes('5000'), 'i punti degli altri si scoprono alla fine');
  assert.deepEqual([view(ada).cap, view(leo).cap, view(vi).cap], [1000, 870, 1000]);
  for (const points of [1001, -100, 10, 50, NaN]) refused(() => act(ada, 'bet', { points }));
  refused(() => act(leo, 'bet', { points: 871 }));
  act(leo, 'bet', { points: 870 });
  assert.ok(!JSON.stringify(view(ada)).includes('870'), 'gli altri non la vedono');
  act(leo, 'rethink');
  assert.equal(view(leo).bet, null);
  act(leo, 'bet', { points: 500 });
  act(ada, 'bet', { points: 1000 });
  act(vi, 'bet', { points: 0 });
  assert.equal(view().phase, 'PLACE');
  assert.deepEqual(view(vi).bets.map(b => [b.name, b.bet]), [['Ada', 1000], ['Leo', 500]]);
  refused(() => act(ada, 'bet', { points: 50 }));
});

test('segnalini: un posto a testa, e chi salta non fa aspettare e non cambia punti', () => {
  wheel();
  act(ada, 'bet', { points: 1000 });
  act(leo, 'bet', { points: 500 });
  act(vi, 'bet', { points: 0 });
  act(ada, 'place', { slot: 7 });
  refused(() => act(leo, 'place', { slot: 7 }));
  refused(() => act(leo, 'place', { slot: SLOTS }));
  refused(() => act(vi, 'place', { slot: 3 }));
  refused(() => act(vi, 'guess', { player: ada.id }));
  act(ada, 'place', { slot: 8 });
  assert.equal(view().turn, undefined, 'dove si ferma non lo sa ancora nessuno');
  rig(8, 3);
  act(leo, 'place', { slot: 7 });
  const v = view(vi);
  assert.equal(v.phase, 'SPIN');
  const mine = v.results.find(r => r.name === 'Ada');
  assert.equal(mine.gain, 2000);
  pass(v.totalMs);
  const total = view();
  assert.equal(total.phase, 'TOTAL', 'finita la ruota si va da soli alla classifica totale');
  const row = name => total.rows.find(r => r.name === name);
  assert.deepEqual([row('Ada').points, row('Vi').points], [5000, 5000]);
  assert.deepEqual(row('Ada').won, ['ruota']);
});

test('con la bancarotta si va a 0 punti totali, e chi perde non vince la ruota', () => {
  wheel([8430, 1370, 5000]);
  act(ada, 'bet', { points: 100 });
  act(leo, 'bet', { points: 0 });
  act(vi, 'bet', { points: 0 });
  rig(12, null);
  act(ada, 'place', { slot: 12 });
  assert.equal(view().results[0].gain, -8430);
  pass(view().totalMs);
  const row = view().rows.find(r => r.name === 'Ada');
  assert.equal(row.points, 0);
  assert.ok(!view().rows.some(r => r.won.includes('ruota')), 'chi ha perso non vince la ruota');
});

test('chi non decide in tempo salta; se saltano tutti la ruota resta ferma e la classifica non cambia', () => {
  wheel();
  pass(41_200);
  assert.equal(view().phase, 'SPIN');
  assert.deepEqual(view().results, []);
  pass(view().totalMs);
  assert.deepEqual(view().rows.map(r => r.points), [5000, 3000, 1370]);
});

test('chi non mette il segnalino lo ha a caso, e chi ha 0 punti guarda', () => {
  wheel([3000, 0, 5000]);
  assert.equal(view(leo).cap, 0);
  refused(() => act(leo, 'bet', { points: 50 }));
  act(ada, 'bet', { points: 100 });
  act(vi, 'bet', { points: 1000 });
  assert.equal(view().phase, 'PLACE');
  pass(31_200);
  assert.equal(new Set(view().results.map(r => r.slot)).size, 2);
});

test('chiusa prima del giro non cambia niente, a giro partito i punti valgono', () => {
  wheel();
  act(ada, 'bet', { points: 1000 });
  act(ada, 'closeGame', { from: 1 });
  assert.equal(view().phase, 'LOBBY', 'un gioco solo a punti: la sua classifica si è già vista');
  wheel();
  for (const p of [ada, leo, vi]) act(p, 'bet', { points: 500 });
  rig(0, 2);
  [ada, leo, vi].forEach((p, slot) => act(p, 'place', { slot }));
  act(ada, 'closeGame', { from: 1 });
  assert.equal(view().phase, 'TOTAL');
  assert.equal(view().rows.find(r => r.name === 'Ada').points, 3500);
});

test('chi esce durante la ruota non la ferma: gira anche per uno solo', () => {
  wheel();
  room.leave(vi);
  room.leave(leo);
  assert.equal(view().phase, 'BET');
  act(ada, 'bet', { points: 1000 });
  assert.equal(view().phase, 'PLACE');
});

test('tante serate coi bot, salvate e riaperte a ogni passo: totali giusti, mai sotto zero', () => {
  for (let seed = 1; seed < 40; seed++) {
    now = 1_000_000;
    const rnd = seeded(seed);
    room = new Room('TEST', () => now, rnd);
    ada = room.join('Ada');
    room.addBots(ada, 2 + (seed % 18));
    act(ada, 'choose', { games: ['secondo', 'stime'] });
    act(ada, 'closing', { games: ['ruota'] });
    room.start(ada);
    let spun = null;
    while (!room.finale) {
      const { game } = room;
      room = Room.load(JSON.parse(JSON.stringify(room)), new Map(game?.pieces), new Map(game?.drafts), () => now, rnd);
      ada = room.players[0];
      if (room.game.phase === 'SPIN') spun = room.game.results;
      // Riempire una fase la chiude, perché hanno finito tutti.
      if (room.game.over) room.debugSkip();
      else room.debug({ type: 'autofill' });
    }
    assert.ok(spun, 'la ruota ha girato');
    assert.equal(new Set(spun.map(r => r.slot)).size, spun.length);
    assert.equal(view().games.length, 3);
    for (const r of view().rows) {
      assert.ok(Number.isInteger(r.points) && r.points >= 0, `${r.points}`);
      assert.equal(r.points, r.each.reduce((a, b) => a + b));
    }
    assert.deepEqual(new Set(ids(view().rows)), new Set(ids(room.players)));
  }
});
