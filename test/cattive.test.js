import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { CARDS, SENTENCES } from '../src/games/cattive/deck.js';
import { HAND, MAX_LENGTH, MAX_SCREENS, pointsFor, RANDO, screensFor, stakesFor } from '../src/games/cattive/game.js';
import { MAX_NAME, Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['cattive']);
  room.changeSetting(people[0], 'cattive', 'ROUNDS', 8);
});

const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const round = () => room.game.round;
const begin = () => { room.start(people[0]); room.debugSkip(); };
const hand = p => room.game.hands[p.id];
const pick = (p, card = hand(p)[0], done = true) => room.act(p, { type: 'pick', round: round(), card, done });
const write = (p, text, done = true) => room.act(p, { type: 'pick', round: round(), card: null, text, done });
const vote = (p, option) => room.act(p, { type: 'vote', round: round(), option });
const swap = (p, card = hand(p)[0]) => room.act(p, { type: 'swap', round: round(), card });
const cardOf = p => room.game.table.findIndex(c => c.author === (p?.id ?? null));
const points = () => room.game.standings().map(s => s.points);
/** Tutti giocano la prima carta e si arriva al voto. */
const toVote = () => { people.forEach(p => pick(p)); room.debugSkip(); };
/** targets sono i giocatori votati da ognuno, o null per il banco. */
const voteAll = targets => people.forEach((p, k) => vote(p, cardOf(targets[k])));

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('ognuno ha 6 carte diverse, e vede solo le sue', () => {
  begin();
  const all = people.flatMap(hand);
  assert.equal(new Set(all).size, 4 * HAND);
  for (const p of people) {
    const v = view(p);
    assert.deepEqual(v.hand.map(c => c.id), hand(p));
    assert.equal(v.hand[0].text, CARDS[hand(p)[0]]);
    const text = JSON.stringify(v);
    for (const other of people.filter(x => x !== p)) for (const k of hand(other)) assert.ok(!text.includes(JSON.stringify(CARDS[k])));
  }
});

test('la carta giocata va in tavola con quella del banco e viene sostituita', () => {
  begin();
  const played = people.map(p => hand(p)[0]);
  people.forEach(p => pick(p));
  assert.equal(phase(), 'SHOW');
  assert.equal(room.game.table.length, 5);
  assert.equal(room.game.table.filter(c => c.author === null).length, 1);
  people.forEach((p, k) => {
    assert.equal(room.game.table[cardOf(p)].text, CARDS[played[k]]);
    assert.equal(hand(p).length, HAND);
    assert.ok(!hand(p).includes(played[k]));
  });
});

test('durante lettura e voto non si sa di chi sono le carte, nemmeno quella del banco', () => {
  begin();
  people.forEach(p => pick(p));
  for (const expected of ['SHOW', 'VOTE']) {
    assert.equal(phase(), expected);
    const { cards, ...v } = view(people[1]);
    assert.ok(cards.every(c => typeof c === 'string'));
    assert.ok(!JSON.stringify(v).includes(RANDO));
    assert.ok(!('board' in v) && !('winners' in v));
    if (expected === 'VOTE') assert.equal(v.mine, cardOf(people[1]));
    room.debugSkip();
  }
});

test('si può cambiare carta finché non hanno confermato tutti', () => {
  begin();
  pick(people[0]);
  pick(people[0], hand(people[0])[3], false);
  assert.equal(people[0].game.done, false);
  const last = hand(people[0])[3];
  pick(people[0], last);
  people.slice(1).forEach(p => pick(p));
  assert.equal(room.game.table[cardOf(people[0])].text, CARDS[last]);
  refused(() => pick(people[0]));
});

test('scelte non valide sono rifiutate', () => {
  begin();
  refused(() => pick(people[0], hand(people[1])[0]));
  for (const card of [-1, 1e6, 'x', undefined, [1], NaN]) refused(() => room.act(people[0], { type: 'pick', round: 1, card, done: true }));
  refused(() => room.act(people[0], { type: 'pick', round: 2, card: hand(people[0])[0], done: true }));
  refused(() => write(people[0], 'x'.repeat(MAX_LENGTH + 1)));
  refused(() => write(people[0], ' … '));
  refused(() => write(people[0], { a: 1 }));
  refused(() => swap(people[0]));
  refused(() => vote(people[0], 0));
});

test('la carta bianca si usa una volta sola, senza perdere quelle in mano', () => {
  begin();
  const before = [...hand(people[0])];
  write(people[0], '  il condominio,   tutto. ');
  people.slice(1).forEach(p => pick(p));
  assert.equal(room.game.table[cardOf(people[0])].text, 'il condominio, tutto');
  assert.deepEqual(hand(people[0]), before);
  while (round() === 1) room.debugSkip();
  assert.equal(view(people[0]).blank, false);
  assert.equal(view(people[1]).blank, true);
  refused(() => write(people[0], 'un altro'));
});

test('allo scadere vale la carta toccata, e chi non ha toccato niente ne gioca una a caso', () => {
  begin();
  const touched = hand(people[0])[4];
  pick(people[0], touched, false);
  write(people[1], 'una bozza', false);
  write(people[2], '', false);
  const mine = people.map(p => hand(p).map(k => CARDS[k]));
  assert.deepEqual(room.view(people[1], true).draft, { card: null, text: 'una bozza' });
  pass(46_200);
  assert.equal(phase(), 'SHOW');
  assert.equal(room.game.table[cardOf(people[0])].text, CARDS[touched]);
  assert.equal(room.game.table[cardOf(people[1])].text, 'una bozza');
  assert.ok(mine[2].includes(room.game.table[cardOf(people[2])].text));
  assert.ok(mine[3].includes(room.game.table[cardOf(people[3])].text));
  assert.ok(!room.game.blanks[people[2].id], 'vuota non è usata');
});

test('chi è scollegato salta il turno e ritrova la sua mano', () => {
  begin();
  const zoe = people[3];
  const before = [...hand(zoe)];
  pass(9000, people.slice(0, 3));
  people.slice(0, 3).forEach(p => pick(p));
  assert.equal(phase(), 'SHOW');
  assert.equal(cardOf(zoe), -1);
  assert.deepEqual(hand(zoe), before);
  room.seen(zoe);
  room.debugSkip();
  assert.equal(view(zoe).mine, -1);
  vote(zoe, 0);
});

test('si vota una carta, mai la propria, e si può cambiare', () => {
  begin();
  toVote();
  refused(() => vote(people[0], cardOf(people[0])));
  for (const option of [-1, 9, 'x']) refused(() => vote(people[0], option));
  vote(people[0], cardOf(people[1]));
  vote(people[0], cardOf(people[2]));
  assert.equal(room.game.votes[people[0].id], cardOf(people[2]));
});

test('i punti vanno dalla più votata all\'ultima votata, a distanze uguali', () => {
  const stakes = stakesFor(8);
  assert.deepEqual(stakes, { first: 880, last: 150 });
  assert.deepEqual(pointsFor([5, 3, 1, 0], stakes), [880, 520, 150, 0]);
  assert.deepEqual(pointsFor([2, 2, 1], stakes), [880, 880, 150]);
  assert.deepEqual(pointsFor([1, 1, 0], stakes), [880, 880, 0]);
  assert.deepEqual(pointsFor([0, 0], stakes), [0, 0]);
  for (const rounds of [3, 5, 8, 12, 15]) assert.ok(Math.abs(stakesFor(rounds).first * rounds - 7000) <= 80, String(rounds));
});

test('vince la carta più votata', () => {
  begin();
  toVote();
  const [ada, leo, vi] = people;
  voteAll([leo, ada, ada, ada]);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(points(), [880, 150, 0, 0]);
  const v = view(vi);
  assert.deepEqual(v.winners.map(k => v.board[k].name), ['Ada']);
  assert.equal(v.board.find(c => c.rando).name, RANDO);
  assert.deepEqual([v.shame, v.gain, view(ada).gain], [false, 0, 880]);
});

test('se il banco vince da solo nessuno fa punti', () => {
  begin();
  toVote();
  voteAll([null, null, people[0], people[0]].map((x, k) => (k === 2 ? null : x)));
  assert.deepEqual(points(), [0, 0, 0, 0]);
  const v = view(people[0]);
  assert.equal(v.shame, true);
  assert.deepEqual(v.winners.map(k => v.board[k].rando), [true]);
  assert.ok(v.board.every(c => c.points === 0));
});

test('a pari merito col banco vince il giocatore', () => {
  begin();
  toVote();
  voteAll([null, null, people[0], people[0]]);
  assert.deepEqual(points(), [880, 0, 0, 0]);
  const v = view(people[0]);
  assert.equal(v.shame, false);
  assert.deepEqual(v.winners.map(k => v.board[k].name), ['Ada']);
});

test('se nessuno vota si va avanti senza vincitori', () => {
  begin();
  toVote();
  pass(21_200);
  assert.equal(phase(), 'RESULT');
  assert.deepEqual(view(people[0]).winners, []);
  assert.deepEqual(points(), [0, 0, 0, 0]);
});

test('si cambia una carta a turno, e all\'ultimo non serve più', () => {
  room.changeSetting(people[0], 'cattive', 'ROUNDS', 3);
  begin();
  while (phase() !== 'RESULT') room.debugSkip();
  const [old] = hand(people[0]);
  const other = hand(people[1])[0];
  refused(() => swap(people[0], other));
  swap(people[0]);
  assert.ok(!hand(people[0]).includes(old));
  assert.equal(view(people[0]).swapped, hand(people[0])[0]);
  assert.equal(view(people[1]).swapped, null);
  refused(() => swap(people[0]));
  while (round() < 3 || phase() !== 'RESULT') room.debugSkip();
  assert.equal(view(people[0]).hand, null);
  refused(() => swap(people[0]));
});

test('in tanti le carte si leggono a due a due, senza allungare', () => {
  assert.deepEqual(screensFor(4), { each: 1, screens: 4 });
  assert.deepEqual(screensFor(11), { each: 1, screens: 11 });
  assert.deepEqual(screensFor(12), { each: 2, screens: 6 });
  assert.deepEqual(screensFor(21), { each: 2, screens: 11 });
  for (let n = 1; n <= 21; n++) assert.ok(screensFor(n).screens <= MAX_SCREENS);
  room.addBots(people[0], 16);
  begin();
  room.debugSkip();
  assert.equal(view(people[0]).cards.length, 21);
  assert.equal(view(people[0]).totalMs, 44_000);
});

test('frasi e carte non si ripetono finché il mazzo basta, nemmeno rigiocando', () => {
  const sentences = [];
  const seen = [];
  for (let k = 0; k < 2; k++) {
    begin();
    for (; phase() !== 'FINAL'; room.debugSkip()) {
      if (phase() === 'PICK') sentences.push(room.game.sentence);
      if (phase() === 'SHOW') seen.push(...room.game.table.map(c => c.text));
    }
    room.lobby(people[0]);
  }
  assert.equal(new Set(sentences).size, 16);
  assert.equal(seen.length, 80);
  assert.equal(new Set(seen).size, 80);
});

test('finito il mazzo si rimescola senza doppioni in mano: in venti, coi turni al massimo', () => {
  room.addBots(people[0], 16);
  room.changeSetting(people[0], 'cattive', 'ROUNDS', 15);
  begin();
  while (phase() !== 'FINAL') {
    if (phase() === 'RESULT' && round() < 15) people.forEach(p => swap(p));
    const held = Object.values(room.game.hands).flat();
    assert.equal(held.length, 20 * HAND);
    assert.equal(new Set(held).size, held.length);
    assert.ok(held.every(k => typeof CARDS[k] === 'string'));
    room.debugSkip();
  }
});

test('coi bot si arriva da soli alla classifica, anche se qualcuno esce', () => {
  room.addBots(people[0], 3);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 200 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.ok(points().some(p => p > 0));
  assert.ok(view(people[0]).history.length > 0);
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin();
  write(people[0], 'una bozza', false);
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 100);
    const before = people.map(p => room.view(p, true));
    const debug = room.debugView();
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    assert.deepEqual(room.debugView(), debug);
    if (['PICK', 'VOTE'].includes(phase())) room.debug({ type: 'autofill' });
    else room.debugSkip();
  }
});

test('si arriva a ogni fase coi comandi di prova', () => {
  for (const target of ['PICK', 'SHOW', 'VOTE', 'RESULT', 'PICK', 'FINAL']) {
    room.debugJump(target);
    assert.equal(phase(), target);
  }
});

test('il mazzo segue le sue regole', () => {
  assert.ok(SENTENCES.length >= 170 && CARDS.length >= 500);
  assert.equal(new Set(SENTENCES).size, SENTENCES.length);
  assert.equal(new Set(CARDS).size, CARDS.length);
  for (const s of SENTENCES) {
    assert.equal(s.split('____').length, 2, s);
    assert.ok(!/\b(di|a|da|in|su) ____/i.test(s), s);
    // Le carte possono contenere una virgola: in mezzo alla frase non si capirebbe dove finiscono.
    assert.ok(/^____[.:?!]|____[.?!»]+$/.test(s), s);
  }
  for (const c of CARDS) assert.ok(c.length <= MAX_LENGTH && !/[.\s]$/.test(c) && c === c.trim(), c);
  assert.ok(RANDO.length > MAX_NAME, 'nessun giocatore può chiamarsi così');
});
