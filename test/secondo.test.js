import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { END_MS, sweep } from '../public/games/secondo/reveal.js';
import { closePoints, LEAD_MS, missBy, orderPoints, REVEAL_MS, stakeFor, stopsIn } from '../src/games/secondo/game.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['secondo']);
});

const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
/** Si comincia, e bisogna fermarsi solo a 10 secondi: in un intervallo così non ci sta un secondo tempo. Con goals si decidono altri tempi. */
const begin = goals => {
  room.changeSetting(people[0], 'secondo', 'ROUNDS', 7);
  room.changeSetting(people[0], 'secondo', 'MIN_SECONDS', 10);
  room.changeSetting(people[0], 'secondo', 'MAX_SECONDS', 10);
  room.start(people[0]);
  room.debugSkip();
  if (!goals) return;
  room.game.goals = goals;
  room.game.phaseMs = LEAD_MS + goals.at(-1) * 1.5;
  room.game.endsAt = now + room.game.phaseMs;
};
const stop = (p, ms, index = room.game.times[p.id]?.length ?? 0) => room.act(p, { type: 'stop', round: room.game.round, index, ms });
const points = () => room.game.standings().map(s => s.points);

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('i punti per la vicinanza calano in proporzione al tempo richiesto', () => {
  assert.deepEqual([10_000, 9000, 11_000, 8000, 12_000, 3000].map(ms => closePoints([ms], [10_000], 500)), [500, 250, 250, 0, 0, 0]);
  assert.equal(closePoints([22_000], [20_000], 500), 250);
  assert.equal(closePoints([20_010], [20_000], 500), 490, 'solo il centesimo esatto dà tutto');
  assert.deepEqual([0, 1, 2, 3].map(k => orderPoints(k, 4, 500)), [500, 330, 170, 0]);
  for (const rounds of [3, 7, 20]) assert.ok(Math.abs(2 * stakeFor(rounds) * rounds - 7000) <= 200);
});

test('vince chi si avvicina di più, prima o dopo il tempo giusto', () => {
  begin();
  pass(LEAD_MS + 12_000);
  [9000, 10_500, 12_000, 10_000].forEach((ms, k) => stop(people[k], ms));
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(room.game.results.map(r => [r.times[0], r.place]), [[10_000, 0], [10_500, 1], [9000, 2], [12_000, 3]]);
  assert.deepEqual(points(), [170 + 250, 330 + 380, 0, 1000]);
  assert.deepEqual(view(people[0]).results.map(r => r.mine), [false, false, true, false]);
});

test('si conta al centesimo, e a pari distanza il posto è lo stesso', () => {
  begin();
  pass(LEAD_MS + 12_000);
  [9504, 10_496, 10_504, 11_000].forEach((ms, k) => stop(people[k], ms));
  assert.deepEqual(room.game.results.map(r => [r.times[0], r.place]), [[9500, 0], [10_500, 0], [10_500, 0], [11_000, 3]]);
});

test('i tempi impossibili, doppi o di un altro round sono rifiutati', () => {
  begin();
  pass(LEAD_MS + 5000);
  for (const ms of [2999, -1, 10_000, NaN, Infinity, '5000', null, undefined]) refused(() => stop(people[0], ms));
  refused(() => room.act(people[0], { type: 'stop', round: 2, index: 0, ms: 4000 }));
  stop(people[0], 5000);
  refused(() => stop(people[0], 4000));
  refused(() => stop(people[0], 4000, 0));
  assert.deepEqual(view(people[0]).stopped, [5000]);
});

test('un tempo arrivato in ritardo per colpa della rete vale lo stesso', () => {
  begin();
  pass(LEAD_MS + 14_000);
  stop(people[0], 10_020);
  assert.deepEqual(room.game.times[people[0].id], [10_020]);
});

test('chi si è fermato lo vede solo chi si è fermato', () => {
  begin();
  pass(LEAD_MS + 9000);
  stop(people[0], 8760);
  const done = p => view(p).players.filter(x => x.done).map(x => x.name);
  assert.deepEqual(done(people[1]), []);
  const v = JSON.stringify(view(people[1]));
  assert.ok(!v.includes('8760') && !v.includes('results') && !v.includes('plan'));
  assert.deepEqual(done(people[0]), ['Ada']);
  stop(people[1], 9000);
  assert.deepEqual(done(people[1]), ['Ada', 'Leo']);
});

test('chi non preme non prende punti, e il round finisce da solo', () => {
  begin();
  pass(LEAD_MS + 10_000);
  stop(people[0], 10_000);
  pass(6200);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(points(), [1000, 0, 0, 0]);
  assert.deepEqual(view(people[0]).missing, ['Leo', 'Vi', 'Zoe']);
  pass(REVEAL_MS + 8200);
  assert.equal(room.game.round, 2);
});

test('i tempi stanno tra gli estremi, di quarto in quarto e distanti almeno un secondo e mezzo; gli estremi si possono invertire', () => {
  const set = (key, value) => room.changeSetting(people[0], 'secondo', key, value);
  const all = () => {
    const seen = [];
    room.start(people[0]);
    for (room.debugSkip(); phase() !== 'FINAL'; room.debugSkip()) if (phase() === 'PLAY') seen.push(room.game.goals);
    room.lobby(people[0]);
    return seen;
  };
  set('ROUNDS', 20);
  const rounds = all();
  assert.deepEqual(rounds.map(g => g.length), [...Array(10).fill(2), ...Array(10).fill(3)]);
  const fine = (goals, low, high) => goals.every((g, k) => g >= low && g <= high && g % 250 === 0 && (!k || g - goals[k - 1] >= 1500));
  assert.ok(rounds.every(g => fine(g, 8000, 30_000)));
  assert.equal(new Set(rounds.map(String)).size, 20);
  set('MIN_SECONDS', 12);
  set('MAX_SECONDS', 10);
  assert.ok(all().every(g => g.length === 2 && fine(g, 10_000, 12_000)), 'in due secondi ci stanno solo due tempi');
  set('STOPS', 1);
  assert.ok(all().every(g => g.length === 1));
  assert.deepEqual([1, 2, 3, 4, 5].map(k => stopsIn(k, 5, 3)), [2, 2, 3, 3, 3]);
});

test('con più tempi ogni tocco vale per il successivo, e si finisce con l\'ultimo', () => {
  begin([9500, 13_250, 15_000]);
  const [ada, leo, vi] = people;
  pass(LEAD_MS + 16_000);
  stop(ada, 9500);
  assert.equal(ada.game.done, false);
  assert.ok(!JSON.stringify(view(leo)).includes('"times"'));
  assert.deepEqual(view(ada).stopped, [9500], 'chi ricarica la pagina riprende dal tempo giusto');
  stop(ada, 9500, 0);
  assert.deepEqual(view(ada).stopped, [9500], 'lo stesso tocco arrivato due volte vale una volta');
  refused(() => stop(ada, 9500, 1));
  refused(() => stop(ada, 15_000, 2));
  stop(ada, 13_250);
  stop(ada, 15_000);
  assert.equal(ada.game.done, true);
  refused(() => stop(ada, 15_500));
  for (const ms of [9000, 13_000, 15_500]) stop(leo, ms);
  stop(vi, 9500);
  pass(8000);
  assert.equal(phase(), 'RESULT');
  const { results, missing } = view(ada);
  assert.deepEqual(results.map(r => [r.name, r.miss, r.place]), [['Ada', 0, 0], ['Leo', 1250, 1], ['Vi', 28_250, 2]]);
  assert.deepEqual(missing, ['Zoe']);
  assert.equal(results[0].order + results[0].close, 1000);
  // Un tempo esatto su tre vale un terzo della vicinanza.
  assert.equal(results[2].close, 170);
});

test('la vicinanza si divide tra i tempi del round', () => {
  const goals = [10_000, 20_000];
  assert.equal(closePoints([10_000, 20_000], goals, 500), 500);
  assert.equal(closePoints([9000, 22_000], goals, 500), 250);
  assert.equal(closePoints([10_000], goals, 500), 250);
  assert.equal(closePoints([10_000, 20_010], goals, 500), 490);
  assert.equal(missBy([9000], goals), 21_000);
});

test('i bot si fermano al loro tempo e non prima', () => {
  room.addBots(people[0], 10);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  while (phase() === 'PLAY') {
    pass(200, [people[0]]);
    for (const p of room.players.filter(x => x.bot && x.game.done)) if (phase() === 'PLAY') assert.ok(now >= p.game.botAt);
    if (phase() === 'PLAY' && now - 1_000_000 > LEAD_MS + 10_000 && !people[0].game.done) stop(people[0], 10_000);
  }
  for (let k = 0; k < 100 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.ok(points().every(p => p >= 0 && p <= 7000));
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
  assert.equal(view(people[0]).history.length, 7);
});

test('nella rivelazione il cronometro va solo avanti e passa da tutti i tempi', () => {
  for (const [times, target] of [[[9000, 12_000], 10], [[], 8], [[3000], 30], [[10_000, 10_000], 10]]) {
    const at = sweep(times, [target * 1000]);
    let before = 0;
    for (let ms = 0; ms <= REVEAL_MS; ms += 16) {
      assert.ok(at(ms) >= before);
      before = at(ms);
    }
    assert.equal(before, Math.max(target * 1000, ...times));
  }
  assert.ok(END_MS < REVEAL_MS);
});
