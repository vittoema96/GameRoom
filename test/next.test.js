import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameError } from '../src/errors.js';
import { GAMES } from '../src/games/index.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

/** Una partita ferma all'inizio di una rivelazione con «Avanti». */
function reveal(id) {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(5));
  people = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
  room.addBots(people[0], 2);
  room.choose(people[0], [id]);
  room.start(people[0]);
  for (let k = 0; k < 500 && room.game.nextMs === null; k++) {
    const { beat } = room.game;
    room.debug({ type: 'autofill' });
    // Quando hanno risposto tutti si va avanti da soli: saltando anche la fase dopo non la giocherebbe nessuno.
    if (room.game.beat === beat) room.debugSkip();
  }
}

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

const view = p => room.view(p, false);
const next = (p, beat = view(p).beat) => room.act(p, { type: 'next', beat });
const refused = run => assert.throws(run, GameError);

// Il finale si gioca solo dopo un altro gioco: vedi ruota.test.js.
for (const id of Object.keys(GAMES).filter(id => !GAMES[id].INFO.closing)) {
  test(`${id}: finita la rivelazione, quando toccano tutti «Avanti» si passa oltre`, () => {
    reveal(id);
    const { beat, nextMs, remainingMs, phase } = view(people[0]);
    assert.ok(nextMs > 0 && nextMs < remainingMs - 1000, `${phase}: resta il tempo per toccarlo`);
    refused(() => next(people[0]));
    pass(nextMs);
    assert.equal(view(people[0]).nextMs, 0);
    next(people[0]);
    next(people[1]);
    pass(200);
    assert.equal(view(people[0]).beat, beat, 'ne manca uno');
    assert.deepEqual(view(people[0]).players.filter(p => !p.done).map(p => p.name), ['Vi']);
    next(people[2]);
    assert.notEqual(room.game.beat, beat);
    refused(() => next(people[0], beat));
  });

  test(`${id}: chi non tocca «Avanti» vede tutto fino in fondo`, () => {
    reveal(id);
    const { beat, remainingMs } = view(people[0]);
    pass(remainingMs - 400);
    next(people[0]);
    assert.equal(room.game.beat, beat);
    pass(400);
    assert.notEqual(room.game.beat, beat);
  });
}

test('chi perde la connessione o esce non blocca «Avanti»', () => {
  reveal('stime');
  const { beat, nextMs } = view(people[0]);
  pass(nextMs);
  next(people[0]);
  next(people[1]);
  room.leave(people[2]);
  assert.notEqual(room.game.beat, beat);
});

test('in Bugiardo «Avanti» compare solo con la verità', () => {
  reveal('bugiardo');
  assert.ok(view(people[0]).ranking);
});
