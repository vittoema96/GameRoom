import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { GAMES } from '../src/games/index.js';
import { chance } from '../src/random.js';
import { Room } from '../src/room.js';
import { LENGTHS } from '../src/settings.js';

let room;
let host;
beforeEach(() => {
  room = new Room('TEST', () => 1_000_000, chance);
  [host] = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
});

const lobby = (p = host) => room.view(p, false);
const game = id => lobby().games.find(g => g.id === id);
const value = (id, key) => game(id).settings.find(s => s.key === key).value;
const setLength = length => room.act(host, { type: 'length', length });

for (const [id, G] of Object.entries(GAMES)) {
  test(`${id}: ogni durata è valida e non è mai più breve di quella prima`, () => {
    for (let n = G.INFO.minPlayers; n <= 40; n++) {
      const sizes = G.lengths(n);
      assert.deepEqual(Object.keys(sizes), LENGTHS);
      const keys = Object.keys(sizes.medium);
      let before = [0, 0];
      for (const length of LENGTHS) {
        assert.deepEqual(Object.keys(sizes[length]), keys, 'ogni durata decide le stesse cose');
        const values = { ...G.usual(n), ...sizes[length] };
        for (const [key, v] of Object.entries(values)) assert.ok(Number.isInteger(v) && v >= G.SETTINGS[key].min && v <= G.SETTINGS[key].max, `${key} ${v}`);
        const all = { ...Object.fromEntries(Object.entries(G.SETTINGS).map(([key, s]) => [key, s.initial])), ...values };
        const { min, max } = G.estimate(all, n);
        assert.ok(min > 0 && min < max, `${n} giocatori, ${length}`);
        assert.ok(min >= before[0] && max >= before[1], `${n} giocatori, ${length}`);
        before = [min, max];
      }
    }
  });
}

test('quanto si gioca, in 5, in 7 e in 10', () => {
  const rounds = (id, n) => LENGTHS.map(length => GAMES[id].lengths(n)[length].ROUNDS);
  for (const n of [5, 7, 10]) {
    assert.deepEqual(rounds('tko', n), [1, 2, 2]);
    assert.deepEqual(rounds('piuomeno', n), n === 5 ? [1, 2, 3] : [1, 1, 2]);
    assert.deepEqual(rounds('bugiardo', n), [4, 6, 9]);
    assert.deepEqual(rounds('stime', n), [5, 9, 14]);
    assert.deepEqual(rounds('stella', n), [5, 8, 12]);
    assert.deepEqual(rounds('secondo', n), [3, 5, 8]);
    assert.deepEqual(rounds('cattive', n), [3, 5, 8]);
    assert.deepEqual(rounds('sfumature', n), [1, 1, 2]);
    assert.deepEqual(rounds('cinquina', n), [2, 3, 5]);
    assert.deepEqual(rounds('alveare', n), [5, 8, 12]);
    assert.deepEqual(LENGTHS.map(length => GAMES.sfumature.lengths(n)[length].CUES), [1, 2, n === 10 ? 1 : 2]);
    for (const id of ['impostore', 'falso']) {
      assert.deepEqual(rounds(id, n), [1, 1, 2]);
      assert.deepEqual(LENGTHS.map(length => GAMES[id].lengths(n)[length].LAPS), [1, 2, n === 10 ? 1 : 2]);
    }
  }
});

test('la durata cambia tutti i giochi insieme, e il gioco parte con quei valori', () => {
  assert.equal(lobby().length, 'medium');
  setLength('short');
  assert.deepEqual([value('tko', 'ROUNDS'), value('bugiardo', 'ROUNDS'), value('stime', 'ROUNDS')], [1, 4, 5]);
  for (const g of lobby().games) {
    assert.deepEqual(g.estimate, g.lengths.short, g.id);
    assert.ok(g.lengths.short.max < g.lengths.long.max, g.id);
    assert.ok(!g.resized && g.settings.every(s => s.value === s.initial), g.id);
  }
  room.choose(host, ['stime']);
  room.start(host);
  assert.equal(room.game.settings.ROUNDS, 5);
});

test('i numeri cambiati a mano tornano a posto scegliendo una durata, i secondi restano', () => {
  room.changeSetting(host, 'stime', 'ROUNDS', 12);
  room.changeSetting(host, 'stime', 'GUESS_SECONDS', 60);
  assert.ok(game('stime').resized);
  const { medium } = game('stime').lengths;
  setLength('medium');
  assert.deepEqual([value('stime', 'ROUNDS'), value('stime', 'GUESS_SECONDS')], [9, 60]);
  assert.ok(!game('stime').resized);
  assert.deepEqual(game('stime').estimate, medium);
  room.resetSettings(host, 'stime');
  assert.equal(value('stime', 'GUESS_SECONDS'), 40);
});

test('i valori iniziali seguono quanti si è, quelli cambiati a mano no', () => {
  assert.equal(value('impostore', 'IMPOSTORS'), 1);
  assert.equal(value('piuomeno', 'ROUNDS'), 2);
  room.changeSetting(host, 'falso', 'IMPOSTORS', 2);
  room.addBots(host, 9);
  assert.deepEqual([value('impostore', 'IMPOSTORS'), value('impostore', 'ROUNDS'), value('impostore', 'TURN_SECONDS')], [2, 1, 20]);
  assert.equal(value('piuomeno', 'ROUNDS'), 1);
  assert.equal(value('falso', 'IMPOSTORS'), 2);
});

test('la durata la sceglie solo l\'host, in lobby, e resta nella stanza salvata', () => {
  const refused = (p, length) => assert.throws(() => room.act(p, { type: 'length', length }), GameError);
  refused(room.players[1], 'short');
  refused(host, 'eterna');
  refused(host, undefined);
  setLength('long');
  room.changeSetting(host, 'stime', 'GUESS_SECONDS', 60);
  room = Room.load(JSON.parse(JSON.stringify(room)), new Map(), new Map(), () => 1_000_000, chance);
  host = room.players[0];
  assert.deepEqual([lobby().length, value('stime', 'ROUNDS'), value('stime', 'GUESS_SECONDS')], ['long', 14, 60]);
  room.choose(host, ['stime']);
  room.start(host);
  refused(host, 'short');
});
