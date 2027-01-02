import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { group } from '../src/games/alveare/answers.js';
import { COUNT_MS, HOLD_MS, MAX_LENGTH, MERGE_MS } from '../src/games/alveare/game.js';
import { QUESTIONS } from '../src/games/alveare/questions.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe', 'Ugo'].map(name => room.join(name));
  room.choose(people[0], ['alveare']);
});

const FULL = 800;
const HALF = 400;
const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const begin = () => { room.start(people[0]); room.debugSkip(); };
const act = (p, type, more) => room.act(p, { type, round: room.game.round, ...more });
const say = (p, text, done = true) => act(p, 'answer', { text, done });
/** Ognuno scrive la sua: parole inventate, così non dipende dalla domanda. */
const all = (...texts) => texts.forEach((text, k) => say(people[k], text));
const points = () => room.game.standings().map(s => s.points);
const labels = p => view(p).groups.map(g => `${g.label} ${g.members.length}`);
const groupsOf = (texts, answers = []) => group(Object.fromEntries(texts.map((t, k) => [`p${k}`, t])), answers).map(g => `${g.label} ${g.members.length}`);

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('pieni al gruppo più numeroso, metà al secondo, e chi resta da solo diventa un Fuco', () => {
  begin();
  all('zorp', 'Zorp', 'zorp', 'blik', 'blik');
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(points(), [FULL, FULL, FULL, HALF, HALF]);
  assert.deepEqual(view(people[0]).loners, [], 'in due non si è soli');
  room.debugSkip();
  all('zorp', 'zorp', 'blik', 'blik', 'frum');
  assert.deepEqual(points(), [2 * FULL, 2 * FULL, 2 * FULL, HALF + FULL, HALF], 'a pari merito vincono tutti');
  assert.deepEqual(view(people[0]).loners, ['Ugo']);
  room.debugSkip();
  assert.ok(view(people[4]).drone && !view(people[0]).drone);
  assert.deepEqual(view(people[0]).drones, ['Ugo']);
});

test('la prossima vincita di un Fuco vale la metà, poi torna tutto come prima', () => {
  begin();
  all('zorp', 'zorp', 'zorp', 'zorp', 'frum');
  room.debugSkip();
  all('zorp', 'zorp', 'zorp', 'zorp', 'blik');
  assert.equal(points()[4], 0);
  room.debugSkip();
  assert.ok(view(people[4]).drone, 'finché non vince resta Fuco');
  all('zorp', 'blik', 'blik', 'zorp', 'zorp');
  assert.equal(points()[4], HALF);
  assert.ok(view(people[4]).halved);
  room.debugSkip();
  assert.ok(!view(people[4]).drone);
  all('zorp', 'zorp', 'zorp', 'zorp', 'zorp');
  assert.equal(points()[4], HALF + FULL);
});

test('anche nel secondo gruppo un Fuco prende la metà, e poi non lo è più', () => {
  begin();
  all('zorp', 'zorp', 'zorp', 'zorp', 'frum');
  room.debugSkip();
  all('zorp', 'zorp', 'zorp', 'blik', 'blik');
  assert.deepEqual(points().slice(3), [FULL + HALF, HALF / 2]);
  assert.deepEqual(view(people[0]).groups.map(g => g.pay), [[FULL, HALF], [HALF, HALF / 2]]);
  room.debugSkip();
  assert.ok(!view(people[4]).drone);
});

test('tutte diverse: niente punti e niente Fuchi', () => {
  begin();
  all('zorp', 'blik', 'frum', 'quax', 'tren');
  assert.deepEqual(points(), [0, 0, 0, 0, 0]);
  assert.deepEqual(view(people[0]).loners, []);
  assert.ok(view(people[0]).groups.every(g => !g.hive));
});

test('chi non risponde è un Fuco, e una bozza vale allo scadere', () => {
  begin();
  say(people[0], 'zorp');
  say(people[1], 'zorp', false);
  say(people[2], ' ? ', false);
  pass(26_200);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(points(), [FULL, FULL, 0, 0, 0]);
  assert.deepEqual(view(people[0]).missing, ['Vi', 'Zoe', 'Ugo']);
  assert.deepEqual(view(people[0]).loners, ['Vi', 'Zoe', 'Ugo']);
});

test('l\'host unisce due gruppi dopo la rivelazione, può annullare, e i punti seguono', () => {
  begin();
  all('zorp', 'zorp', 'blik', 'quax', 'quax');
  const at = label => view(people[0]).groups.find(g => g.label === label).at;
  const merge = (p, from, to, count = 3) => act(p, 'merge', { from: at(from), to: at(to), count });
  refused(() => merge(people[0], 'Blik', 'Zorp'));
  pass(COUNT_MS + 7000);
  refused(() => merge(people[1], 'Blik', 'Zorp'));
  assert.ok(view(people[0]).canMerge && !view(people[1]).canMerge);
  refused(() => merge(people[0], 'Blik', 'Blik'));
  refused(() => merge(people[0], 'Blik', 'Zorp', 4));
  refused(() => act(people[0], 'merge', { from: 0, to: 9, count: 3 }));
  refused(() => act(people[1], 'hold'));
  act(people[0], 'hold');
  assert.equal(view(people[1]).remainingMs, HOLD_MS);
  assert.equal(view(people[1]).nextMs, 0);
  pass(10_000);
  act(people[1], 'next', { beat: room.game.beat });
  merge(people[0], 'Blik', 'Zorp');
  assert.deepEqual(labels(people[3]), ['Zorp 3', 'Quax 2']);
  assert.deepEqual(points(), [FULL, FULL, FULL, HALF, HALF]);
  assert.deepEqual(view(people[0]).loners, []);
  assert.ok(view(people[0]).remainingMs >= MERGE_MS);
  assert.equal(view(people[0]).nextMs, 0, 'la rivelazione non ricomincia');
  assert.ok(room.players.every(p => !p.game.done));
  act(people[0], 'unmerge');
  assert.deepEqual(points(), [FULL, FULL, 0, FULL, FULL]);
  refused(() => act(people[0], 'unmerge'));
  merge(people[0], 'Blik', 'Quax');
  room.debugSkip();
  assert.deepEqual(points(), [HALF, HALF, FULL, FULL, FULL]);
  refused(() => act(people[0], 'merge', { from: 0, to: 1, count: 2 }));
});

test('risposte non valide e in ritardo sono rifiutate', () => {
  begin();
  for (const text of ['', '  ', '?!', 'x'.repeat(MAX_LENGTH + 1), null]) refused(() => say(people[0], text));
  refused(() => act(people[0], 'answer', { text: 'zorp', done: true, round: 9 }));
  all('zorp', 'zorp', 'zorp', 'zorp', 'zorp');
  refused(() => say(people[0], 'blik'));
});

test('mentre si scrive non si vede niente di quello che scrivono gli altri', () => {
  begin();
  say(people[0], 'zorp');
  const v = view(people[1]);
  for (const key of ['groups', 'loners', 'ranking', 'draft']) assert.ok(!(key in v), key);
  assert.ok(!JSON.stringify(v).includes('zorp'));
  const names = v.words.map(w => w[0]);
  assert.deepEqual(names, names.toSorted((a, b) => a.localeCompare(b, 'it')), 'l\'ordine non deve dire quali sono le più probabili');
});

test('risposte scritte in modo diverso finiscono insieme, parole diverse no', () => {
  const answers = [['Cioccolato', 'fondente'], ['Pistacchio'], ['Televisione', 'tv']];
  assert.deepEqual(groupsOf(['cioccolato', 'Ciocolato', 'gelato al cioccolato', 'il fondente', 'TV', 'la televisione', 'pistachio'], answers), ['Cioccolato 4', 'Televisione 2', 'Pistacchio 1']);
  assert.deepEqual(groupsOf(['cane', 'i cani', 'un cane nero']), ['Cane 3']);
  assert.deepEqual(groupsOf(['mucca', 'mucche', 'banco', 'banchi', 'camicia', 'camicie', 'problema', 'problemi']), ['Mucca 2', 'Banco 2', 'Camicia 2', 'Problema 2']);
  assert.deepEqual(groupsOf(['è finita', 'e finita', 'telefono', 'telefonno']), ['È finita 2', 'Telefono 2']);
  for (const pair of [['pesce', 'pesca'], ['caso', 'casa'], ['porta', 'porto'], ['cognato', 'cognata'], ['patto', 'piatto'], ['suocera', 'suocero'], ['pizza', 'pasta'], ['mare', 'madre']]) {
    assert.equal(groupsOf(pair).length, 2, pair.join());
  }
});

test('ogni domanda è corta e sta in piedi, e ogni risposta prevista si riconosce da sola', () => {
  assert.ok(QUESTIONS.length >= 150);
  assert.equal(new Set(QUESTIONS.map(x => x.text)).size, QUESTIONS.length);
  for (const { text, answers } of QUESTIONS) {
    assert.ok(text.length <= 75, text);
    assert.ok(answers.length >= 6, text);
    for (const [label, ...others] of answers) {
      for (const word of [label, ...others]) {
        assert.ok(word && word.length <= MAX_LENGTH, `${text}: ${word}`);
        assert.equal(group({ a: word }, answers)[0].label, label, `${text}: ${word}`);
      }
    }
  }
});

test('in venti con i bot si arriva alla classifica, senza domande ripetute', () => {
  room.addBots(people[0], 15);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 100 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.equal(new Set(room.game.asked).size, 8);
  assert.equal(view(people[0]).history.length, 8);
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin();
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 100);
    const before = people.map(p => room.view(p, true));
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    room.debug({ type: 'autofill' });
    if (phase() === 'RESULT') room.debugSkip();
  }
});
