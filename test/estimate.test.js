import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chance } from '../src/random.js';
import { Room } from '../src/room.js';

test('le durate si vedono solo a stanza pubblicata, e seguono chi è in linea', () => {
  let now = 1_000_000;
  const room = new Room('TEST', () => now, chance);
  const host = room.join('Ada');
  const times = () => room.view(host, false).games.flatMap(g => [g.estimateMs, ...Object.values(g.lengths)]);
  const game = id => room.view(host, false).games.find(g => g.id === id);
  room.addBots(host, 3);
  room.published = false;
  assert.ok(times().every(ms => ms === null), 'non ancora pubblicata');
  room.choose(host, ['tko']);
  room.publish(host);
  const four = game('tko').estimateMs;
  assert.ok(times().every(ms => ms > 0));
  const leo = room.join('Leo');
  const five = game('tko').estimateMs;
  assert.ok(five > four);
  // Leo spegne lo schermo: resta in stanza, ma non si conta più finché non torna.
  now += 9000;
  room.seen(host);
  room.tick();
  assert.equal(room.players.length, 5);
  assert.equal(game('tko').estimateMs, four);
  room.seen(leo);
  assert.equal(game('tko').estimateMs, five);
  for (const p of room.players.filter(p => p.bot).slice(1)) room.remove(host, p.id);
  room.remove(host, room.players.find(p => p.bot).id);
  assert.ok(times().every(ms => ms === null), 'in due non si gioca');
});
