import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dealDrawings, dealEvenly, dealSlogans, slogansEach } from '../src/games/tko/deal.js';
import { seeded } from './seeded.js';

const people = n => Array.from({ length: n }, (_, k) => `G${k}`);
const pieces = (...counts) => counts.flatMap((n, k) => Array.from({ length: n }, (_, i) => ({ author: `G${k}`, id: `${k}-${i}` })));
const fromGame = () => ({ author: null });

function check(hands, given, each) {
  const all = [...hands.values()].flat();
  for (const [player, hand] of hands) {
    assert.equal(hand.length, each);
    assert.ok(hand.every(c => c.author !== player), 'mai i propri');
  }
  assert.equal(new Set(all).size, all.length, 'ogni pezzo va a uno solo');
  for (const g of given) assert.ok(all.includes(g), 'nessun pezzo dei giocatori resta fuori');
  return all.filter(c => c.author === null).length;
}

test('il pool si completa fino a un multiplo dei giocatori', () => {
  const written = pieces(5, 4, 2, 2);
  assert.equal(slogansEach(written, 4), 4);
  assert.equal(check(dealSlogans(written, [], people(4), fromGame, seeded(1)), written, 4), 3);
});

test('almeno 3 a testa anche se nessuno scrive', () => {
  assert.equal(check(dealSlogans([], [], people(5), fromGame, seeded(1)), [], 3), 15);
});

test('chi scrive tantissimo alza il numero per tutti, senza ricevere i propri', () => {
  const written = pieces(40, 1, 0);
  assert.equal(check(dealSlogans(written, [], people(3), fromGame, seeded(1)), written, 20), 19);
});

test('mille partite a caso, da 2 a 20 giocatori', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const r = seeded(seed);
    const n = 2 + r.int(19);
    const written = pieces(...people(n).map(() => r.int(12)));
    check(dealSlogans(written, [], people(n), fromGame, r), written, slogansEach(written, n));
    const drawn = pieces(...people(n).map(() => 1 + r.int(3)));
    check(dealDrawings(drawn, [], [], people(n), fromGame, r), drawn, 3);
    const second = pieces(...people(n).map(() => 1));
    const spare = drawn.map(d => ({ ...d }));
    check(dealDrawings(second, spare, [], people(n), fromGame, r), second, 3);
  }
});

test('nel round 2 gli avanzi vengono prima dei disegni del gioco', () => {
  const drawn = pieces(1, 1, 1, 1);
  assert.equal(check(dealDrawings(drawn, pieces(2, 2, 2, 2), [], people(4), fromGame, seeded(3)), drawn, 3), 0);
});

test('ogni pezzo ha circa la stessa probabilità di andare a ciascuno degli altri', () => {
  const written = pieces(3, 3, 3, 3);
  const r = seeded(7);
  const seen = { G1: 0, G2: 0, G3: 0 };
  for (let k = 0; k < 6000; k++) {
    for (const [p, hand] of dealSlogans(written, [], people(4), fromGame, r)) if (hand.includes(written[0])) seen[p]++;
  }
  for (const n of Object.values(seen)) assert.ok(Math.abs(n - 2000) < 200, JSON.stringify(seen));
});

test('un pool impossibile si segnala', () => {
  assert.throws(() => dealEvenly(pieces(3, 0), people(2), seeded(1)));
  assert.throws(() => dealEvenly(pieces(4, 0), people(2), seeded(1)));
});
