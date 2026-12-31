import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { EFFECTS } from '../public/effects.js';
import { GameError } from '../src/errors.js';
import { GAMES } from '../src/games/index.js';
import { Room } from '../src/room.js';
import { BOT_MS, GAP_MS, ITEMS, MAX_THROWS, SAFE_MS } from '../src/throws.js';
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

test('lancia solo chi ha finito, a chi non ha finito', () => {
  assert.equal(throws(ada), undefined);
  refused(() => hurl(ada, leo), /finisci/);
  finish(ada);
  assert.deepEqual(throws(ada).targets.map(t => t.name), ['Leo', 'Vi', 'Teo']);
  hurl(ada, leo, 'uovo');
  assert.deepEqual(room.takeHits(), [{ to: leo.id, from: 'Ada', what: 'uovo' }]);
  assert.deepEqual(room.takeHits(), []);
  finish(vi);
  assert.deepEqual(throws(ada).targets.map(t => t.name), ['Leo', 'Teo']);
  pass(GAP_MS);
  refused(() => hurl(ada, vi), /ha già finito/);
  refused(() => hurl(ada, ada), /ha già finito/);
  refused(() => hurl(ada, leo, 'incudine'));
  refused(() => room.act(ada, { type: 'throw', to: 7, what: 'uovo' }));
});

test('pochi lanci, con una pausa, e chi è appena stato colpito è al sicuro', () => {
  finish(ada);
  finish(vi);
  hurl(ada, leo);
  assert.equal(throws(ada).left, MAX_THROWS - 1);
  assert.equal(throws(ada).waitMs, GAP_MS);
  assert.equal(throws(vi).targets[0].safeMs, SAFE_MS);
  refused(() => hurl(ada, people[3]), /Aspetta/);
  refused(() => hurl(vi, leo), /appena preso/);
  hurl(vi, people[3]);
  pass(SAFE_MS);
  hurl(ada, leo);
  pass(SAFE_MS);
  hurl(ada, leo);
  assert.equal(throws(ada).left, 0);
  pass(SAFE_MS);
  refused(() => hurl(ada, leo), /finito i lanci/);
  // Ripensarci non ridà i lanci.
  room.act(ada, { type: 'guess', round: 1, value: 6, done: false });
  finish(ada);
  assert.equal(throws(ada).left, 0);
});

test('alla fase dopo i lanci tornano, negli ultimi secondi no', () => {
  finish(ada);
  hurl(ada, leo);
  pass(room.game.remaining - 9000);
  assert.equal(throws(ada), undefined);
  refused(() => hurl(ada, people[3]), /Troppo tardi/);
  room.debugSkip();
  assert.equal(room.game.phase, 'RESULT');
  refused(() => hurl(ada, leo), /Troppo tardi/);
  room.debugSkip();
  room.act(ada, { type: 'guess', round: 2, value: 5, done: true });
  assert.equal(throws(ada).left, MAX_THROWS);
  assert.equal(throws(ada).waitMs, 0);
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

const PLACES = {
  tko: ['DRAW', 'MATCH', 'VOTE'], bugiardo: ['WRITE', 'VOTE'], cattive: ['PICK', 'VOTE'], piuomeno: ['PICK', 'GUESS'], stime: ['GUESS'],
  impostore: ['TURN', 'VOTE'], falso: ['TURN', 'VOTE'], secondo: [], sperduti: ['GUESS'], stella: ['GUESS'], ruota: ['BET', 'PLACE'],
};

test('si lancia solo nelle fasi giuste di ogni gioco', () => {
  assert.deepEqual(Object.keys(PLACES).sort(), Object.keys(GAMES).sort());
  for (const [id, phases] of Object.entries(PLACES)) {
    assert.deepEqual(GAMES[id].THROWS, phases, id);
    for (const phase of phases) assert.ok(GAMES[id].TOGETHER.includes(phase) || (id === 'piuomeno' && phase === 'PICK'), `${id} ${phase}`);
  }
});

for (const id of ['impostore', 'falso']) {
  test(`${id}: nel turno il bersaglio è solo chi gioca, e lancia anche chi è eliminato`, () => {
    open('Ada', 'Leo', 'Vi', 'Teo', 'Bea');
    play(id, 'TURN');
    const busy = people.find(p => p.id === room.game.turn);
    const free = people.find(p => p !== busy);
    assert.deepEqual(throws(free).targets.map(t => t.id), [busy.id]);
    assert.equal(throws(busy), undefined);
    hurl(free, busy);
    room.debugJump('VOTE');
    room.game.out.push(free.id);
    free.game.done = true;
    assert.equal(throws(free).left, MAX_THROWS);
  });
}

test('Più o Meno: mentre uno sceglie gli altri possono tirargli qualcosa', () => {
  open('Ada', 'Leo', 'Vi');
  play('piuomeno', 'PICK');
  const picker = people.find(p => p.id === room.game.picker);
  const other = people.find(p => p !== picker);
  hurl(other, picker);
  assert.equal(room.takeHits()[0].to, picker.id);
});

test('un bot tira una cosa sola a fase, a una persona', () => {
  open('Ada');
  room.addBots(ada, 3);
  play('stime', 'GUESS');
  pass(BOT_MS - 400);
  assert.deepEqual(room.takeHits(), []);
  pass(SAFE_MS * 2);
  const hits = room.takeHits();
  assert.equal(hits.length, 1);
  assert.equal(hits[0].to, ada.id);
  finish(ada);
});

test('un bot colpito non riceve niente, ma conta come colpito', () => {
  open('Ada');
  room.addBots(ada, 2);
  play('tko', 'DRAW');
  ada.game.done = true;
  const bot = room.players[1];
  hurl(ada, bot);
  assert.deepEqual(room.takeHits(), []);
  assert.equal(throws(ada).targets.find(t => t.id === bot.id).safeMs, SAFE_MS);
});
