import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../src/games/index.js';
import { Room } from '../src/room.js';
import { codesOf, leastSeen, merge, parseHistory } from '../src/seen.js';
import { seeded } from './seeded.js';

const POOLS = Object.fromEntries(Object.entries(GAMES).filter(([, G]) => G.POOL).map(([id, G]) => [id, G.POOL]));
const NOW = 60_000 * 1000;

/** Una stanza con Ada host e due amici, ognuno con la sua storia. */
function open(histories = [], seed = 1, clock = () => NOW) {
  const room = new Room('TEST', clock, seeded(seed));
  const people = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
  people.forEach((p, k) => room.recall(p, histories[k]));
  return { room, people };
}

/** Comincia un gioco, superata la presentazione. */
function begin({ room, people }, game) {
  room.choose(people[0], [game]);
  room.start(people[0]);
  room.game.proceed();
}

test('i giochi a domande dichiarano le loro, e ogni domanda ha un codice suo', () => {
  assert.deepEqual(Object.keys(POOLS).sort(), ['alveare', 'bugiardo', 'cattive', 'cinquina', 'falso', 'impostore', 'piuomeno', 'stella', 'stime']);
  for (const [game, list] of Object.entries(POOLS)) assert.equal(new Set(codesOf(list)).size, list.length, game);
});

test('esce la meno vista in tutto, poi la più vecchia, poi una a caso', () => {
  const list = ['a', 'b', 'c', 'd'].map(id => ({ id }));
  const pick = (...histories) => new Set(Array.from({ length: 40 }, (_, k) => leastSeen(list, 'g', histories.map(g => ({ g })), seeded(k))));
  assert.deepEqual(pick({ a: [1, 5], b: [1, 5], d: [1, 5] }, {}), new Set([2]), 'quella mai vista');
  assert.deepEqual(pick({ a: [3, 1], b: [1, 9], c: [1, 9], d: [1, 9] }, { b: [1, 9], c: [1, 9], d: [2, 9] }), new Set([1, 2]), 'conta la somma dei presenti');
  assert.deepEqual(pick({ a: [1, 8], b: [1, 3], c: [1, 8], d: [1, 9] }), new Set([1]), 'a parità la più vecchia');
  assert.deepEqual(pick({}), new Set([0, 1, 2, 3]));
});

test('una storia manomessa o rovinata si ripulisce', () => {
  const [good, bad, huge] = codesOf(POOLS.stime);
  for (const raw of [undefined, null, 5, 'x', [], { stime: null }, { stime: 'abc' }]) {
    assert.deepEqual(Object.values(parseHistory(raw, POOLS)).flatMap(Object.keys), []);
  }
  assert.deepEqual(parseHistory({ altro: { [good]: [1, 1] }, stime: { [good]: [2, 7], [bad]: [-1, 7], [huge]: [1e9, 7], inventato: [1, 1] } }, POOLS),
    { stime: { [good]: [2, 7], [huge]: [99, 7] } });
});

test('due racconti della stessa persona non si sommano', () => {
  assert.deepEqual(merge({ g: { a: [2, 5], b: [1, 1] } }, { g: { a: [1, 9] }, h: { c: [1, 1] } }), { g: { a: [2, 9], b: [1, 1] }, h: { c: [1, 1] } });
});

test('in ogni gioco esce la sola domanda che qualcuno non ha ancora visto', () => {
  for (const [game, list] of Object.entries(POOLS)) {
    const codes = codesOf(list);
    const target = codes[7];
    const all = Object.fromEntries(codes.filter(c => c !== target).map(c => [c, [1, 1]]));
    const night = open([{ [game]: all }]);
    begin(night, game);
    assert.equal(night.room.game.shown.code, target, game);
    const { counts } = night.room.game.shown;
    assert.deepEqual(night.people.map(p => counts[p.id]), Array(3).fill([1, 1000]), `${game}: contata a tutti`);
  }
});

test('il telefono riceve il suo conto, uguale anche se ricarica la pagina', () => {
  const code = codesOf(POOLS.stime)[0];
  const night = open([{ stime: Object.fromEntries(codesOf(POOLS.stime).map(c => [c, [c === code ? 1 : 2, 1]])) }]);
  begin(night, 'stime');
  const { room, people: [ada, leo] } = night;
  assert.deepEqual(room.view(ada, false).seen, [code, 2, 1000]);
  assert.deepEqual(room.view(leo, false).seen, [code, 1, 1000]);
  room.recall(ada, { stime: { [code]: [2, 1000] } });
  assert.deepEqual(room.view(ada, true).seen, [code, 2, 1000]);
  assert.deepEqual(room.histories.get(ada.id).stime[code], [2, 1000]);
});

test('in stanze diverse le domande non tornano finché ce ne sono di nuove', () => {
  const phones = [{}, {}, {}];
  const asked = [];
  let now = NOW;
  for (let k = 0; k < 12; k++) {
    now += 3_600_000;
    const night = open(phones, k, () => now);
    begin(night, 'bugiardo');
    const { game } = night.room;
    while (!game.over) {
      night.people.forEach((p, n) => {
        const { seen: [code, times, at] } = night.room.view(p, false);
        phones[n] = merge(phones[n], { bugiardo: { [code]: [times, at] } });
      });
      game.proceed();
    }
    asked.push(...game.asked);
  }
  assert.equal(asked.length, 72);
  assert.equal(new Set(asked).size, asked.length);
});

test('un impostore non riceve il codice della parola finché non si scopre', () => {
  const night = open();
  begin(night, 'impostore');
  const { room, people } = night;
  const [bad] = room.game.impostors;
  for (const p of people) assert.equal('seen' in room.view(p, false), p.id !== bad);
  while (room.game.phase !== 'RESULT') { room.debug({ type: 'autofill' }); if (room.game.phase !== 'RESULT') room.game.proceed(); }
  for (const p of people) assert.ok(room.view(p, false).seen);
});

test('un gioco chiuso prima di cominciare non conta la domanda che non si è vista', () => {
  const { room, people } = open();
  room.choose(people[0], ['stime']);
  room.start(people[0]);
  room.closeGame(people[0], 0);
  assert.equal(room.game.phase, 'FINAL');
  assert.deepEqual(people.map(p => room.histories.get(p.id)), [{}, {}, {}]);
  assert.equal('seen' in room.view(people[0], false), false);
});

test('i bot e chi è uscito non contano', () => {
  const night = open();
  const { room, people: [ada, leo, vi] } = night;
  room.addBots(ada, 1);
  begin(night, 'stime');
  room.leave(vi);
  room.game.proceed();
  room.game.proceed();
  assert.deepEqual(Object.keys(room.game.shown.counts).sort(), [ada.id, leo.id].sort());
});
