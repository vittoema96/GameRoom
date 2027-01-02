import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameError } from '../src/errors.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

/** La prima notte, con questi punti già fatti. */
function night(points, seed = 3) {
  const room = new Room('TEST', () => 1_000_000, seeded(seed));
  const people = points.map((_, k) => room.join(`G${k}`));
  room.choose(people[0], ['secondo']);
  room.setClosing(people[0], ['tasca']);
  room.start(people[0]);
  room.debugSkip();
  people.forEach((p, k) => { room.game.points[p.id] = points[k]; });
  room.closeGame(people[0], 0);
  room.nextGame(people[0], 0);
  room.debugSkip();
  return { room, people, plan: (k, who) => room.act(people[k], { type: 'plan', who: who === 'guard' ? who : people[who].id }), change: () => people.map(p => room.game.nights.at(-1).change[p.id]) };
}

test('casa vuota: il bottino si divide; casa sorvegliata: si paga la multa', () => {
  const { room, people, plan, change } = night([4000, 2000, 2000, 1000]);
  assert.equal(room.game.loot, 800);
  plan(0, 1); plan(1, 'guard'); plan(2, 0); plan(3, 0);
  // 0 paga 800 a 1, e gli altri due gli svuotano la casa.
  assert.equal(room.game.phase, 'DAWN');
  assert.deepEqual(change(), [-1600, 800, 400, 400]);
  assert.deepEqual(room.view(people[0]).houses.map(h => [h.name, h.guarded, h.total]), [['G1', true, 800], ['G0', false, 800]]);
  assert.deepEqual(room.view(people[0]).houses.map(h => h.shares), [[800], [400, 400]]);
});

test('i piani sono segreti, e non si deruba sé stessi né chi non ha niente', () => {
  const { room, people, plan } = night([4000, 2000, 0]);
  assert.throws(() => plan(0, 0), GameError);
  assert.throws(() => plan(0, 2), GameError);
  plan(0, 1);
  assert.equal(room.view(people[0]).plan, people[1].id);
  assert.equal(room.view(people[1]).plan, null);
  assert.ok(!JSON.stringify(room.screenView(room.watch())).includes('plan'));
  // Chi non ha niente può rubare; chi non sceglie fa la guardia, e dal ladro senza punti non prende niente.
  plan(2, 1);
  room.debugSkip();
  assert.deepEqual(room.game.nights[0].change, { [people[0].id]: -400, [people[1].id]: 400, [people[2].id]: 0 });
});

test('tante notti: la somma dei punti non cambia e nessuno va sotto zero, anche riaprendo la partita', () => {
  for (let seed = 1; seed < 60; seed++) {
    const rnd = seeded(seed);
    const points = Array.from({ length: 3 + rnd.int(18) }, () => rnd.int(4) * rnd.int(300) * 10 + rnd.int(9));
    points[0] += 50;
    let { room } = night(points, seed);
    while (room.playing === 'tasca' && room.game) {
      room = Room.load(JSON.parse(JSON.stringify(room)), new Map(), new Map(), () => 1_000_000, rnd);
      if (room.game.phase === 'NIGHT') room.game.debugAutofill(); else room.debugSkip();
      const game = room.game;
      if (!game) break;
      assert.equal(room.players.reduce((sum, p) => sum + game.points[p.id], 0), 0);
      for (const p of room.players) {
        assert.ok(Number.isInteger(game.points[p.id]) && game.pointsOf(p.id) >= 0);
        assert.ok(game.points[p.id] >= -4 * game.loot);
      }
    }
    assert.ok(room.finale);
  }
});
