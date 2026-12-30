import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameError } from '../src/errors.js';
import { cleanSlogan, MAX_SLOGAN } from '../src/games/tko/slogan.js';
import { chance } from '../src/random.js';
import { Room } from '../src/room.js';
import { COLORS, FABRICS, parseSheet } from '../src/sheet.js';

test('un disegno fuori misura si corregge, uno malformato si rifiuta', () => {
  assert.deepEqual(parseSheet(99, [{ c: 99, w: 1, p: [-5, 2000] }]),
    { fabric: FABRICS - 1, strokes: [{ c: COLORS - 1, w: 1, p: [0, 1000] }] });
  for (const strokes of [undefined, 'x', ['x'], [null], [{ c: 1, w: 1, p: [1] }], [{ c: 1, w: 1, p: ['1', 2] }], [{ w: 1, p: [1, 2] }]]) {
    assert.throws(() => parseSheet(0, strokes), GameError);
  }
});

test('uno slogan sta su una riga sola e non spezza le emoji', () => {
  assert.equal(cleanSlogan('  a\n\t b '), 'a b');
  assert.equal(cleanSlogan('x'.repeat(500)).length, MAX_SLOGAN);
  assert.ok(cleanSlogan('x' + '🥊'.repeat(100)).isWellFormed());
  assert.equal(cleanSlogan({}), '');
});

test('i messaggi malformati si rifiutano senza rompere la stanza', () => {
  const room = new Room('TEST', () => 0, chance);
  const me = room.join('Vi');
  const refused = bodies => { for (const body of bodies) assert.throws(() => room.act(me, body), GameError, JSON.stringify(body)); };
  refused([{}, { type: 'x' }, { type: 'draw' }, { type: 'setting', game: 'tko', key: 1 }, { type: 'setting', game: 'x', key: 'ROUNDS', value: 1 },
    { type: 'setting', game: 'tko', key: 'ROUNDS', value: '2' }, { type: 'setting', game: 'tko', key: 'constructor', value: 1 },
    { type: 'addBots' }, { type: 'choose' }, { type: 'choose', games: ['constructor'] }, { type: 'choose', games: ['tko', 'tko'] },
    { type: 'ballot', games: ['tko'] }, { type: 'nextGame', from: 0 }, { type: 'lobby' }]);
  assert.throws(() => room.debug({ type: 'jump', phase: 1 }), GameError);
  room.addBots(me, 2);
  room.choose(me, ['tko']);
  room.start(me);
  room.debugSkip();
  refused([{}, { type: 'x' }, { type: 'start' }, { type: 'choose', games: [] }, { type: 'draw', round: 1 }, { type: 'draw', round: 1, strokes: [1] },
    { type: 'slogans', texts: 'x' }, { type: 'match', pairs: [[1]] }, { type: 'match', pairs: [1] }, { type: 'vote', match: 1, side: null },
    { type: 'ready' }]);
  assert.throws(() => room.debug({ type: 'jump', phase: 'x' }), GameError);
  assert.equal(room.game.phase, 'DRAW');
});
