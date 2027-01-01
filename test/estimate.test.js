import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../src/games/index.js';
import { chance } from '../src/random.js';
import { Room } from '../src/room.js';
import { defaults } from '../src/settings.js';

test('le durate si vedono solo quando si è abbastanza, e seguono chi è in linea', () => {
  let now = 1_000_000;
  const room = new Room('TEST', () => now, chance);
  const host = room.join('Ada');
  const times = () => room.view(host, false).games.flatMap(g => [g.estimate, ...Object.values(g.lengths)]);
  const game = id => room.view(host, false).games.find(g => g.id === id);
  for (const { id, minPlayers, estimate } of room.view(host, false).games) assert.equal(estimate === null, minPlayers > 1, id);
  room.addBots(host, 3);
  room.choose(host, ['tko']);
  const four = game('tko').estimate.max;
  assert.ok(times().every(e => e.min > 0 && e.min < e.max));
  const leo = room.join('Leo');
  const five = game('tko').estimate.max;
  assert.ok(five > four);
  // Leo spegne lo schermo: resta in stanza, ma non si conta più finché non torna.
  now += 9000;
  room.seen(host);
  room.tick();
  assert.equal(room.players.length, 5);
  assert.equal(game('tko').estimate.max, four);
  room.seen(leo);
  assert.equal(game('tko').estimate.max, five);
  for (const p of room.players.filter(p => p.bot).slice(1)) room.remove(host, p.id);
  room.remove(host, room.players.find(p => p.bot).id);
  for (const { id, minPlayers, estimate } of room.view(host, false).games) assert.equal(estimate === null, minPlayers > 2, id);
});

test('la durata minima lascia il tempo di fare le cose, e gli slogan durano sempre tutto il loro tempo', () => {
  const { tko, stime } = GAMES;
  const settings = (G, changes) => ({ ...defaults(G.SETTINGS), ...changes });
  const gap = (G, changes) => {
    const a = G.estimate(settings(G), 6);
    const b = G.estimate(settings(G, changes), 6);
    return [b.min - a.min, b.max - a.max];
  };
  const rounds = settings(tko).ROUNDS;
  assert.deepEqual(gap(tko, { SLOGAN_SECONDS: 70 }), [10_000 * rounds, 10_000 * rounds]);
  assert.equal(gap(tko, { DRAW_SECONDS: 100 })[0], 0, 'con più tempo per disegnare si può comunque finire prima');
  assert.ok(gap(stime, { GUESS_SECONDS: 5 })[0] < 0, 'il minimo non supera mai il timer');
});
