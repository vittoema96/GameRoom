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
    for (let n = G.INFO.minPlayers; n <= G.INFO.maxPlayers; n++) {
      const sizes = G.lengths(n);
      assert.deepEqual(Object.keys(sizes), LENGTHS);
      const keys = Object.keys(sizes.medium);
      let before = 0;
      for (const length of LENGTHS) {
        assert.deepEqual(Object.keys(sizes[length]), keys, 'ogni durata decide le stesse cose');
        const values = { ...G.usual(n), ...sizes[length] };
        for (const [key, v] of Object.entries(values)) assert.ok(Number.isInteger(v) && v >= G.SETTINGS[key].min && v <= G.SETTINGS[key].max, `${key} ${v}`);
        const all = { ...Object.fromEntries(Object.entries(G.SETTINGS).map(([key, s]) => [key, s.initial])), ...values };
        const ms = G.estimateMs(all, n);
        assert.ok(ms >= before, `${n} giocatori, ${length}`);
        before = ms;
      }
    }
  });
}

test('la durata cambia tutti i giochi insieme, e il gioco parte con quei valori', () => {
  assert.equal(lobby().length, 'medium');
  setLength('short');
  assert.deepEqual([value('tko', 'ROUNDS'), value('bugiardo', 'ROUNDS'), value('stime', 'ROUNDS')], [1, 4, 5]);
  for (const g of lobby().games) {
    assert.equal(g.estimateMs, g.lengths.short, g.id);
    assert.ok(g.lengths.short < g.lengths.long, g.id);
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
  assert.deepEqual([value('stime', 'ROUNDS'), value('stime', 'GUESS_SECONDS')], [10, 60]);
  assert.ok(!game('stime').resized);
  assert.equal(game('stime').estimateMs, medium);
  room.resetSettings(host, 'stime');
  assert.equal(value('stime', 'GUESS_SECONDS'), 40);
});

test('i valori iniziali seguono quanti si è, quelli cambiati a mano no', () => {
  assert.equal(value('impostore', 'IMPOSTORS'), 1);
  assert.equal(value('piuomeno', 'ROUNDS'), 4);
  room.changeSetting(host, 'falso', 'IMPOSTORS', 2);
  room.addBots(host, 9);
  assert.deepEqual([value('impostore', 'IMPOSTORS'), value('impostore', 'ROUNDS'), value('impostore', 'TURN_SECONDS')], [3, 1, 20]);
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
  assert.deepEqual([lobby().length, value('stime', 'ROUNDS'), value('stime', 'GUESS_SECONDS')], ['long', 15, 60]);
  room.choose(host, ['stime']);
  room.start(host);
  refused(host, 'short');
});
