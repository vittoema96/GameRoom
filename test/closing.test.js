import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../src/games/index.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

const CLOSERS = Object.keys(GAMES).filter(id => GAMES[id].INFO.closing);
function stage(names = ['Ada', 'Leo', 'Vi'], seed = 1) {
  const room = new Room('TEST', () => 1_000_000, seeded(seed));
  return { room, people: names.map(name => room.join(name)) };
}
function play(room) {
  for (let k = 0; room.game; k++) {
    assert.ok(k < 300);
    const { version } = room;
    if (!room.game.over) room.game.debugAutofill();
    if (room.version === version || room.game?.over) room.debugSkip();
  }
}

test('a sorpresa: il nome resta nascosto, se ne fa uno che si può fare, e la sera dopo si estrae ancora', () => {
  const seen = new Set();
  for (let seed = 1; seed < 30; seed++) {
    const { room, people: [ada] } = stage(['Ada', 'Leo'], seed);
    room.choose(ada, ['stime']);
    room.setClosing(ada, CLOSERS);
    const { pick } = room.view(ada).closing;
    assert.equal(pick.id, 'surprise');
    assert.ok(pick.estimate.min < pick.estimate.max);
    room.start(ada);
    assert.equal(room.view(ada).playlist[1].name, 'Gran Finale a sorpresa');
    for (let k = 0; room.position === 0; k++) {
      assert.ok(k < 300);
      if (room.game.over) room.debugSkip(); else { room.game.debugAutofill(); if (!room.game.over && !room.game.constructor.TOGETHER.includes(room.game.phase)) room.debugSkip(); }
    }
    seen.add(room.playing);
    play(room);
    assert.ok(room.finale);
    room.lobby(ada);
    assert.equal(room.view(ada).closing.pick.id, 'surprise');
  }
  assert.deepEqual([...seen].sort(), ['lastre', 'lumache', 'ruota'], 'in due Mani in Tasca non si può fare');
});

test('votando basta che più della metà ne voglia uno: vince il più votato, a pari voti si estrae', () => {
  const { room, people: [ada, leo, vi] } = stage();
  room.setVoting(ada, true);
  room.vote(ada, ['stime', 'ruota']);
  assert.deepEqual(room.closing, []);
  room.vote(leo, ['tasca']);
  assert.deepEqual(room.closing, ['ruota', 'tasca']);
  room.vote(vi, ['stime', 'tasca']);
  assert.deepEqual(room.closing, ['tasca']);
});

test('Mani in Tasca in due non parte', () => {
  const { room, people: [ada] } = stage(['Ada', 'Leo']);
  room.choose(ada, ['stime']);
  room.setClosing(ada, ['tasca']);
  assert.match(room.view(ada).problem, /almeno 3.*Mani in Tasca/);
});
