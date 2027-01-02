import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../src/games/index.js';
import { podium, prizes, stakeFor, STEP } from '../src/points.js';
import { Room } from '../src/room.js';
import { LENGTHS } from '../src/settings.js';
import { seeded } from './seeded.js';

test('un round vale centinaia tonde, e una partita circa 6000 punti in ogni durata', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 8, 9, 12].map(stakeFor), [6000, 3000, 2000, 1500, 1200, 1000, 800, 700, 500]);
  for (const id of ['stime', 'secondo', 'sperduti', 'cattive', 'stella', 'alveare', 'bugiardo', 'cinquina']) {
    for (const { ROUNDS } of Object.values(GAMES[id].lengths(6))) assert.ok(Math.abs(stakeFor(ROUNDS) * ROUNDS - 6000) <= 400, `${id} ${ROUNDS}`);
  }
});

test('il podio: tutto, metà, un quarto, e mai all\'ultimo', () => {
  assert.deepEqual([0, 1, 2, 3].map(k => podium(k, 6, 600)), [600, 300, 150, 0]);
  assert.deepEqual([1, 2, 3, 4, 20].map(n => prizes(n, 800)), [[], [800], [800, 400], [800, 400, 200], [800, 400, 200]]);
  assert.deepEqual(prizes(4, 250), [250, 125, 75]);
});

// Una partita vera con i bot, in ogni durata: solo multipli di 25, anche nelle regole.
for (const [id, G] of Object.entries(GAMES).filter(([, g]) => !g.INFO.closing)) {
  test(`${id}: solo multipli di ${STEP}, in ogni durata e in tanti`, () => {
    for (const length of LENGTHS) {
      for (const count of [3, 6, 20]) {
        const room = new Room('TEST', () => 1_000_000, seeded(count));
        const host = room.join('Ada');
        room.addBots(host, count - 1);
        room.act(host, { type: 'length', length });
        room.choose(host, [id]);
        for (const n of Object.entries(room.view(host).games.find(g => g.id === id).worth).filter(([key]) => !['cues', 'gap'].includes(key)).flatMap(([, n]) => n)) assert.equal(n % STEP, 0, `${length} ${count}: ${n}`);
        room.start(host);
        for (let steps = 0; !room.game.over; steps++) {
          assert.ok(steps < 3000);
          const { version } = room;
          room.game.debugAutofill();
          if (room.version === version) room.debugSkip();
        }
        for (const { points } of room.view(host).standings) assert.ok(points >= 0 && points <= 7500 && points % STEP === 0, `${length} ${count}: ${points}`);
      }
    }
  });
}
