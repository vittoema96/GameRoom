import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { EFFECTS } from '../public/effects.js';
import { GameError } from '../src/errors.js';
import { GAMES } from '../src/games/index.js';
import { Room } from '../src/room.js';
import { BOT_MS, ITEMS, MAX_THROWS, RECHARGE_MS, SAFE_MS } from '../src/throws.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;
let ada;
let leo;
let vi;

function open(...names) {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(3));
  people = names.map(name => room.join(name));
  [ada, leo, vi] = people;
}

function play(id, phase) {
  room.choose(ada, [id]);
  room.debugJump(phase);
}

beforeEach(() => {
  open('Ada', 'Leo', 'Vi', 'Teo');
  play('stime', 'GUESS');
});

function pass(ms) {
  for (const end = now + ms; now < end;) {
    now += 200;
    for (const p of people) room.seen(p);
    room.tick();
  }
}

const finish = (p, value = 5) => room.act(p, { type: 'guess', round: 1, value, done: true });
const hurl = (p, to, what = 'pomodoro') => room.act(p, { type: 'throw', to: to.id, what });
const throws = p => room.view(p, false).throwing;
const refused = (run, message) => assert.throws(run, e => e instanceof GameError && (!message || message.test(e.message)));

test('ogni oggetto ha il suo effetto, sempre semitrasparente', () => {
  assert.deepEqual(EFFECTS.map(e => e.id), ITEMS);
  for (const e of EFFECTS) assert.ok(e.alpha <= 0.8 && e.line && e.name, e.id);
});

test('si lancia a chiunque altro, prima e dopo aver finito', () => {
  assert.deepEqual(throws(ada).targets.map(t => t.name), ['Leo', 'Vi', 'Teo']);
  hurl(ada, leo, 'uovo');
  assert.deepEqual(room.takeHits(), [{ to: leo.id, from: 'Ada', what: 'uovo' }]);
  assert.deepEqual(room.takeHits(), []);
  finish(vi);
  finish(ada);
  assert.deepEqual(throws(ada).targets.map(t => t.name), ['Leo', 'Vi', 'Teo']);
  hurl(ada, vi);
  refused(() => hurl(ada, ada), /in linea/);
  refused(() => hurl(ada, people[3], 'incudine'));
  refused(() => room.act(ada, { type: 'throw', to: 7, what: 'uovo' }));
});

test('tre colpi da parte, che tornano uno alla volta', () => {
  assert.equal(throws(ada).fullMs, 0);
  for (const p of people.slice(1)) hurl(ada, p);
  assert.equal(throws(ada).fullMs, MAX_THROWS * RECHARGE_MS);
  pass(RECHARGE_MS - 200);
  refused(() => hurl(ada, leo), /ricarichi/);
  pass(200);
  hurl(ada, leo);
  pass(SAFE_MS);
  refused(() => hurl(ada, leo), /ricarichi/);
  // Dopo una lunga attesa sono di nuovo tre, non di più.
  room.debug({ type: 'time', ms: 60_000 });
  pass(RECHARGE_MS * 5);
  for (const p of people.slice(1)) hurl(ada, p);
  refused(() => hurl(leo, vi), /appena preso/);
  pass(SAFE_MS);
  refused(() => hurl(ada, leo), /ricarichi/);
});

test('chi è appena stato colpito è al sicuro per tutti', () => {
  hurl(ada, leo);
  assert.equal(throws(vi).targets.find(t => t.id === leo.id).safeMs, SAFE_MS);
  refused(() => hurl(vi, leo), /appena preso/);
  pass(SAFE_MS);
  hurl(vi, leo);
});

test('i colpi e chi è al sicuro non cambiano da una fase all\'altra, e al gioco dopo si riparte', () => {
  hurl(ada, leo);
  room.debugSkip();
  assert.equal(room.game.phase, 'RESULT');
  assert.equal(throws(ada).fullMs, RECHARGE_MS);
  refused(() => hurl(vi, leo), /appena preso/);
  room.act(ada, { type: 'closeGame', from: 0 });
  assert.equal(room.game.phase, 'FINAL');
  hurl(ada, vi);
  room.act(ada, { type: 'lobby' });
  refused(() => hurl(ada, people[3]));
  play('tko', 'DRAW');
  assert.equal(throws(ada).fullMs, 0);
});

test('chi ha perso la connessione non è un bersaglio', () => {
  finish(ada);
  for (let k = 0; k < 50; k++) {
    now += 200;
    for (const p of people) if (p !== leo) room.seen(p);
    room.tick();
  }
  assert.ok(!throws(ada).targets.some(t => t.name === 'Leo'));
  refused(() => hurl(ada, leo));
});

test("l'host può spegnerli in lobby, e all'inizio sono accesi", () => {
  open('Ada', 'Leo', 'Vi');
  assert.equal(room.view(ada, false).throws, true);
  refused(() => room.act(leo, { type: 'throws', on: false }));
  room.act(ada, { type: 'throws', on: false });
  assert.equal(room.view(leo, false).throws, false);
  play('stime', 'GUESS');
  refused(() => room.act(ada, { type: 'throws', on: true }));
  finish(ada);
  assert.equal(throws(ada), undefined);
  refused(() => hurl(ada, leo));
});

for (const id of Object.keys(GAMES).filter(key => !GAMES[key].INFO.closing)) {
  test(`${id}: si lancia dalla presentazione alla classifica`, () => {
    open('Ada', 'Leo', 'Vi', 'Teo');
    room.choose(ada, [id]);
    room.act(ada, { type: 'start' });
    const seen = new Set();
    // Qui contano le fasi, non la ricarica.
    const rested = () => people.forEach(p => Object.assign(p.game, { fullAt: 0, safeAt: 0 }));
    for (let k = 0; k < 400 && !room.game.over; k++) {
      rested();
      seen.add(room.game.phase);
      hurl(people[k % 4], people[(k + 1) % 4]);
      assert.equal(room.takeHits().length, 1);
      room.debugSkip();
    }
    assert.ok(room.game.over);
    rested();
    hurl(people[2], people[0]);
    assert.ok(seen.has('INTRO') && seen.size > 1, [...seen].join());
  });
}

test('Al Secondo: chi conta non vede tornare i colpi', () => {
  open('Ada', 'Leo', 'Vi');
  play('secondo', 'PLAY');
  assert.equal(throws(ada).counting, true);
  ada.game.done = true;
  assert.equal(throws(ada).counting, false);
  assert.equal(throws(leo).counting, true);
  room.debugSkip();
  assert.equal(throws(leo).counting, false);
});

test('un bot tira una cosa sola a fase, a una persona', () => {
  open('Ada');
  room.addBots(ada, 3);
  play('stime', 'GUESS');
  pass(BOT_MS[0] - 400);
  assert.deepEqual(room.takeHits(), []);
  pass(BOT_MS[1] + SAFE_MS * 2);
  const hits = room.takeHits();
  assert.equal(hits.length, 1);
  assert.equal(hits[0].to, ada.id);
});

test('un bot colpito non riceve niente, ma conta come colpito', () => {
  open('Ada');
  room.addBots(ada, 2);
  play('tko', 'DRAW');
  const bot = room.players[1];
  hurl(ada, bot);
  assert.deepEqual(room.takeHits(), []);
  assert.equal(throws(ada).targets.find(t => t.id === bot.id).safeMs, SAFE_MS);
});
