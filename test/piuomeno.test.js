import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { BETS, betPoints, pickPoints, possible, stakesFor } from '../src/games/piuomeno/game.js';
import { QUESTIONS } from '../src/games/piuomeno/questions.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['piuomeno']);
  room.changeSetting(people[0], 'piuomeno', 'ROUNDS', 1);
});

const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const picker = () => people.find(p => p.id === room.game.picker);
const others = () => people.filter(p => p !== picker());
const answer = () => QUESTIONS[room.game.question].answer;
/** Avvia e chiude la presentazione del gioco. */
const begin = () => {
  room.start(people[0]);
  room.debugSkip();
};
const pick = (value, done = true) => room.act(picker(), { type: 'pick', turn: room.game.turn, value, done });
const bet = (p, value) => room.act(p, { type: 'bet', turn: room.game.turn, bet: value });

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('chi sceglie prende tutto se è esatta, a scalare fino a 30 di distanza', () => {
  assert.deepEqual([[40, 40], [40, 55], [55, 40], [40, 69], [40, 70], [0, 100]].map(([p, a]) => pickPoints(p, a, 2000)), [2000, 1000, 1000, 75, 0, 0]);
});

test('le scommesse: 100 se giusta, 200 se era molto, niente se la percentuale era esatta', () => {
  assert.deepEqual(BETS.map(b => betPoints(b, 40, 54, 15, [100, 200])), [0, 0, 100, 0]);
  assert.deepEqual(BETS.map(b => betPoints(b, 40, 55, 15, [100, 200])), [0, 0, 100, 200]);
  assert.deepEqual(BETS.map(b => betPoints(b, 40, 25, 15, [100, 200])), [200, 100, 0, 0]);
  assert.deepEqual(BETS.map(b => betPoints(b, 40, 40, 15, [100, 200])), [0, 0, 0, 0]);
});

test('in tanti o con più turni ognuno vale meno, e il massimo della partita non cambia', () => {
  assert.deepEqual(stakesFor(5, 1), { pick: 2000, bets: [500, 1000] });
  for (const count of [3, 5, 9, 20]) {
    for (const rounds of [1, 2, 3]) {
      const { pick: exact, bets } = stakesFor(count, rounds);
      assert.ok(Math.abs(rounds * (exact + (count - 1) * bets[1]) - 6000) <= 25 * rounds * count, `${count} ${rounds}`);
    }
  }
  begin();
  pick(50);
  assert.deepEqual(view(others()[0]).stakes, [675, 1350]);
});

test('le scommesse impossibili sono bloccate', () => {
  const allowed = value => BETS.filter(b => possible(b, value, 15));
  assert.deepEqual(allowed(90), [-2, -1, 1]);
  assert.deepEqual(allowed(85), BETS);
  assert.deepEqual(allowed(100), [-2, -1]);
  assert.deepEqual(allowed(0), [1, 2]);
  begin();
  pick(90);
  refused(() => bet(others()[0], 2));
  assert.deepEqual(view(others()[0]).blocked, [2]);
});

test('servono almeno 2 giocatori, bot compresi', () => {
  for (const p of people.slice(1)) room.remove(people[0], p.id);
  refused(begin);
  room.addBots(people[0], 1);
  begin();
  assert.equal(phase(), 'PICK');
});

test('una partita intera: un turno a testa, senza che l\'host faccia niente', () => {
  begin();
  const pickers = [];
  while (phase() !== 'FINAL') {
    pickers.push(room.game.picker);
    pick(answer() < 50 ? answer() + 20 : answer() - 20);
    assert.equal(phase(), 'GUESS');
    const right = answer() > room.game.pick ? 2 : -2;
    for (const p of others()) bet(p, right);
    assert.equal(phase(), 'RESULT');
    pass(16_200);
  }
  assert.deepEqual([...pickers].sort(), people.map(p => p.id).sort());
  // In 4 «molto» vale 1350: tre volte da chi scommette, più 675 a 20 di distanza.
  assert.deepEqual(room.game.standings().map(s => s.points), [4725, 4725, 4725, 4725]);
  assert.equal(view(people[0]).standings.length, 4);
});

test('le domande non si ripetono, nemmeno giocando due volte di fila', () => {
  room.changeSetting(people[0], 'piuomeno', 'ROUNDS', 3);
  begin();
  const seen = [];
  const play = () => {
    while (phase() !== 'FINAL') {
      if (phase() === 'PICK') seen.push(room.game.question);
      room.debugSkip();
    }
  };
  play();
  room.lobby(people[0]);
  begin();
  play();
  assert.equal(seen.length, 24);
  assert.equal(new Set(seen).size, 24);
});

test('gli altri non vedono la percentuale prima della conferma, né la risposta prima del risultato', () => {
  begin();
  const before = room.version;
  pick(33, false);
  assert.equal(room.version, before, 'una bozza non manda niente a nessuno');
  for (const p of others()) {
    const v = room.view(p, true);
    assert.ok(!('draft' in v) && !('pick' in v) && !('answer' in v));
  }
  assert.equal(room.view(picker(), true).draft, 33);
  pick(33);
  const [first, second] = others();
  bet(first, 1);
  assert.equal(view(second).pick, 33);
  assert.ok(!('answer' in view(second)) && !('bets' in view(second)));
  assert.equal(view(second).myBet, null);
  assert.equal(view(first).myBet, 1);
});

test('solo chi è di turno sceglie, solo gli altri scommettono, e si può cambiare idea', () => {
  begin();
  const [first, second] = others();
  refused(() => room.act(first, { type: 'pick', turn: 1, value: 10, done: true }));
  refused(() => pick(101));
  pick(50);
  refused(() => bet(picker(), 1));
  refused(() => bet(first, 3));
  bet(first, 1);
  bet(first, -1);
  assert.equal(room.game.bets[first.id], -1);
  assert.equal(phase(), 'GUESS');
  refused(() => room.act(second, { type: 'bet', turn: 9, bet: 1 }));
});

test('se scade il tempo vale lo slider; se non è stato toccato il turno salta', () => {
  begin();
  const first = picker();
  pass(31_200);
  assert.equal(phase(), 'PICK');
  assert.equal(room.game.turn, 2);
  assert.equal(view(people[0]).skipped, first.name);
  assert.equal(room.game.points[first.id], 0);
  pick(61, false);
  pass(31_200);
  assert.equal(phase(), 'GUESS');
  assert.equal(room.game.pick, 61);
  assert.equal(view(people[0]).skipped, undefined);
});

test('chi esce mentre sceglie non blocca nessuno, e chi è scollegato sceglie più tardi', () => {
  begin();
  const quitter = picker();
  room.leave(quitter);
  assert.equal(room.game.turn, 2);
  const online = people.filter(p => p !== quitter);
  const late = online.find(p => p.id === room.game.order[2]);
  const rest = online.filter(p => p !== late);
  pick(50);
  pass(9000, rest);
  assert.equal(late.connected, false);
  while (phase() !== 'PICK') room.debugSkip();
  assert.notEqual(room.game.picker, late.id);
  assert.ok(room.game.order.slice(room.game.turn).includes(late.id));
});

test('il telefono bloccato per poco non fa perdere il turno', () => {
  begin();
  const p = picker();
  pass(12_000, people.filter(x => x !== p));
  assert.equal(p.connected, false);
  assert.equal(room.game.picker, p.id);
  assert.equal(phase(), 'PICK');
});

test('i bot giocano da soli fino alla classifica', () => {
  room.addBots(people[0], 16);
  begin();
  const only = [people[0]];
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 40 && phase() !== 'FINAL'; k++) pass(31_000, only);
  assert.equal(phase(), 'FINAL');
  assert.ok(room.game.standings().some(s => s.points > 0));
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin();
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 50);
    const before = people.map(p => room.view(p, true));
    const debug = room.debugView();
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    assert.deepEqual(room.debugView(), debug);
    if (phase() === 'PICK') pick(50);
    else room.debugSkip();
  }
});

test('dalla pagina di debug si arriva a ogni fase, anche a una già vista in un turno precedente', () => {
  for (const target of ['PICK', 'GUESS', 'RESULT', 'GUESS', 'PICK', 'FINAL']) {
    room.debugJump(target);
    assert.equal(phase(), target);
  }
});

test('ogni domanda è completa e diversa dalle altre', () => {
  for (const q of QUESTIONS) {
    assert.ok(q.topic && q.about && q.source && q.url.startsWith('https://'), q.text);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 100, q.text);
    assert.ok(q.text.endsWith('?') && q.text.length <= 130, `${q.text.length}: ${q.text}`);
  }
  assert.equal(new Set(QUESTIONS.map(q => q.text)).size, QUESTIONS.length);
});

test('la fonte del sondaggio si vede già mentre si sceglie, la risposta no', () => {
  begin();
  const q = QUESTIONS[room.game.question];
  const shown = JSON.stringify(view(others()[0]));
  assert.ok(shown.includes(q.about) && shown.includes(q.source));
  assert.ok(!shown.includes('"answer"'));
});

test('scelgono tutti lo stesso numero di volte, con ogni durata e da 3 a 20 giocatori', () => {
  for (const length of ['short', 'medium', 'long']) {
    for (let n = 3; n <= 20; n++) {
      room = new Room('TEST', () => now, seeded(n));
      people = Array.from({ length: n }, (_, k) => room.join(`G${k}`));
      room.choose(people[0], ['piuomeno']);
      room.setLength(people[0], length);
      begin();
      const { ROUNDS } = room.game.settings;
      const count = Object.fromEntries(people.map(p => [p.id, 0]));
      for (let turn = 1; phase() !== 'FINAL'; turn++) {
        if (phase() === 'PICK') {
          count[room.game.picker]++;
          assert.deepEqual([view(people[0]).lap, view(people[0]).laps], [Math.ceil(room.game.turn / n), ROUNDS]);
          // Ogni tanto qualcuno lascia scadere il tempo: il suo turno è passato lo stesso.
          if (room.game.turn % 4) pick(50);
        }
        assert.ok(turn < 1000);
        room.debugSkip();
      }
      assert.ok(Object.values(count).every(c => c === ROUNDS), `${length} ${n}`);
    }
  }
});
