import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../src/games/index.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

/** Quello che vale per ogni gioco: chiuso a metà, dall'host o perché si è rimasti in pochi, mostra una classifica completa. */
// Il finale si gioca solo dopo un altro gioco: vedi ruota.test.js.
for (const id of Object.keys(GAMES).filter(id => !GAMES[id].INFO.closing)) {
  test(`${id}: si può chiudere in ogni momento`, () => {
    for (let steps = 0; steps < 14; steps++) {
      for (const how of ['host', 'few']) {
        const room = new Room('TEST', () => 1_000_000, seeded(steps + 3));
        const [ada, leo, vi] = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
        room.choose(ada, [id]);
        room.start(ada);
        for (let k = 0; k < steps && !room.game.over; k++) {
          room.game.debugAutofill();
          if (!room.game.over) room.debugSkip();
        }
        if (room.game.over) continue;
        if (how === 'host') room.act(ada, { type: 'closeGame', from: 0 });
        else {
          // Leo guarda il risultato, quindi esce per ultimo: se basta uno solo il gioco non si ferma mai così.
          const few = GAMES[id].INFO.minPlayers;
          if (few === 1) continue;
          for (const p of [vi, ada].slice(0, 4 - few)) room.leave(p);
        }
        const view = room.view(leo, true);
        assert.equal(view.phase, 'FINAL');
        assert.equal(view.stopped, how);
        assert.equal(view.standings.length, 3);
        assert.ok(view.standings.every(s => Number.isInteger(s.points) && s.points >= 0));
        room.lobby(room.players.find(p => p.id === room.host));
        assert.equal(room.view(leo, true).phase, 'LOBBY');
      }
    }
  });
}
