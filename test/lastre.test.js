import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameError } from '../src/errors.js';
import { PAYS } from '../src/games/lastre/game.js';
import { BACK, finishOrder, LAST_MS, race, RACE_MS, SNAILS, TOTAL } from '../src/games/lumache/race.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

/** Un finale in cui si punta, con 6000, 3000 e 0 punti. */
function stakes(id, seed = 3) {
  const room = new Room('TEST', () => 1_000_000, seeded(seed));
  const people = ['Ada', 'Leo', 'Vi'].map(n => room.join(n));
  room.choose(people[0], ['secondo']);
  room.setClosing(people[0], [id]);
  room.start(people[0]);
  room.debugSkip();
  people.forEach((p, k) => { room.game.points[p.id] = [6000, 3000, 0][k]; });
  room.closeGame(people[0], 0);
  room.nextGame(people[0], 0);
  room.debugSkip();
  const act = (k, type, more) => room.act(people[k], { type, ...more });
  return { room, people, act };
}

test('Lastre: chi cade perde la puntata, chi si ferma incassa, chi arriva in fondo prende ×4', () => {
  const { room, people: [ada, leo, vi], act } = stakes('lastre');
  assert.equal(room.view(ada).cap, 1200);
  act(0, 'bet', { points: 1000 });
  act(1, 'bet', { points: 500 });
  room.rnd.int = () => 0;
  assert.throws(() => act(0, 'halt'), GameError, 'il primo salto si fa');
  assert.throws(() => act(2, 'jump', { plate: 1 }), GameError);
  act(0, 'jump', { plate: 1 });
  assert.ok(!JSON.stringify(room.view(leo)).includes('"choice"'));
  act(1, 'jump', { plate: 2 });
  assert.equal(room.game.phase, 'FALL');
  room.debugSkip();
  act(0, 'jump', { plate: 1 });
  act(1, 'halt');
  assert.equal(room.game.points[leo.id], 250);
  room.debugSkip();
  act(0, 'jump', { plate: 0 });
  room.debugSkip();
  assert.equal(room.game.phase, 'END');
  assert.deepEqual([ada, leo, vi].map(p => room.game.points[p.id]), [-1000, 250, 0]);
  assert.deepEqual(PAYS, [1.5, 2.5, 4]);
});

test('Lastre: chiuso a metà, chi è sul ponte incassa quello che ha già guadagnato', () => {
  const { room, people: [ada], act } = stakes('lastre');
  act(0, 'bet', { points: 1000 });
  act(1, 'bet', { points: 0 });
  room.rnd.int = () => 0;
  act(0, 'jump', { plate: 1 });
  room.closeGame(ada, 1);
  assert.equal(room.finale.rows.find(r => r.name === 'Ada').points, 6500);
});

test('Lumache: tutte rendono in media quasi uguale, circa quanto la puntata', () => {
  SNAILS.forEach((s, k) => {
    const first = s.chance / TOTAL;
    const second = SNAILS.reduce((sum, t, j) => (j === k ? sum : sum + (t.chance / TOTAL) * (s.chance / (TOTAL - t.chance))), 0);
    const p = j => SNAILS[j].chance / TOTAL;
    const others = SNAILS.map((_, j) => j).filter(j => j !== k);
    const third = others.reduce((sum, a) => sum + others.filter(b => b !== a).reduce((part, b) => part + p(a) * (p(b) / (1 - p(a))) * (p(k) / (1 - p(a) - p(b))), 0), 0);
    const mean = first * s.pays + second * BACK[0] + third * BACK[1];
    assert.ok(mean > 0.97 && mean < 1.07, `${s.name} ${mean}`);
  });
  const rnd = seeded(1);
  const wins = SNAILS.map(() => 0);
  for (let k = 0; k < 20_000; k++) wins[finishOrder(rnd)[0]]++;
  wins.forEach((n, k) => assert.ok(Math.abs(n / 20_000 - SNAILS[k].chance / TOTAL) < 0.015));
});

test('Lumache: la corsa arriva nell\'ordine estratto e nessuna torna indietro', () => {
  const rnd = seeded(2);
  for (let k = 0; k < 200; k++) {
    const { order, runs } = race(rnd);
    assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4]);
    assert.equal(runs[order[0]].ms, RACE_MS);
    order.slice(1).forEach((s, i) => assert.ok(runs[s].ms > runs[order[i]].ms && runs[s].ms <= LAST_MS));
    for (const { marks } of runs) { assert.equal(marks.at(-1), 1000); marks.forEach((m, i) => assert.ok(m > (marks[i - 1] ?? 0))); }
  }
});

test('Lumache: si punta su una lumaca, in segreto, e i punti seguono l\'arrivo', () => {
  const { room, people: [ada, leo], act } = stakes('lumache');
  assert.equal(room.view(ada).cap, 1200);
  assert.throws(() => act(0, 'bet', { points: 500 }), GameError);
  assert.throws(() => act(0, 'bet', { points: 500, snail: 9 }), GameError);
  assert.throws(() => act(0, 'bet', { points: 5000, snail: 1 }), GameError);
  act(0, 'bet', { points: 500, snail: 1 });
  assert.equal(room.view(leo).snail, null);
  act(1, 'bet', { points: 0 });
  assert.equal(room.game.phase, 'RACE');
  const place = room.game.race.order.indexOf(1);
  assert.equal(room.game.points[ada.id], [1000, 0, -250, -500, -500][place]);
});
