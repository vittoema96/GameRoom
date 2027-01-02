import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameError } from '../src/errors.js';
import { GAMES } from '../src/games/index.js';
import { GAME_POINTS, STEP } from '../src/points.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

/** Una stanza con tante persone vere quante ne dice count, senza bot. */
function stage(count, seed = 1) {
  const room = new Room('TEST', () => 1_000_000, seeded(seed));
  const people = ['Ada', 'Leo', 'Vi'].slice(0, count).map(name => room.join(name));
  return { room, people, view: () => room.view(people[0], true) };
}

/** Porta in fondo il gioco in corso, guardando ogni schermata di tutti. */
function finish(room) {
  const seen = new Set();
  for (let steps = 0; room.game && !room.game.over; steps++) {
    assert.ok(steps < 400, 'il gioco finisce');
    const { version, game: { phase } } = room;
    seen.add(phase);
    for (const p of room.players) JSON.stringify(room.view(p, true));
    // Quando hanno risposto tutti si va avanti da soli.
    room.game.debugAutofill();
    if (room.version === version) room.debugSkip();
  }
  return seen;
}

for (const [id, { INFO, PHASES }] of Object.entries(GAMES).filter(([, G]) => !G.INFO.closing)) {
  test(`${id}: in ${INFO.minPlayers} si gioca fino in fondo`, () => {
    for (let seed = 1; seed < 9; seed++) {
      const { room, people, view } = stage(INFO.minPlayers, seed);
      room.choose(people[0], [id]);
      room.start(people[0]);
      const seen = finish(room);
      // In quelli da tre in su qualche fase c'è solo se serve, come l'impostore che indovina la parola.
      if (INFO.minPlayers < 3) for (const [phase] of PHASES.slice(0, -1)) assert.ok(seen.has(phase), phase);
      assert.equal(view().stopped, null);
      assert.ok(view().standings.every(s => s.points >= 0 && s.points <= GAME_POINTS * 1.2 && s.points % STEP === 0), JSON.stringify(view().standings));
    }
  });
  if (INFO.minPlayers > 1) {
    test(`${id}: con uno in meno si mette in scaletta, ma non si parte`, () => {
      const { room, people, view } = stage(INFO.minPlayers - 1);
      room.choose(people[0], ['stime', id]);
      assert.equal(view().problem, `Servono almeno ${INFO.minPlayers} giocatori, bot compresi, per ${INFO.name}`);
      assert.equal(view().missing, 1);
      assert.throws(() => room.start(people[0]), GameError);
      room.choose(people[0], ['stime']);
      assert.equal(view().problem, null);
      room.choose(people[0], ['stime', id]);
      room.join('Zoe');
      room.start(people[0]);
    });
  }
}

test('una serata da soli, con la ruota in fondo', () => {
  const { room, people: [ada], view } = stage(1);
  const games = Object.keys(GAMES).filter(id => GAMES[id].INFO.minPlayers === 1 && !GAMES[id].INFO.closing);
  room.choose(ada, games);
  room.setClosing(ada, ['ruota']);
  room.start(ada);
  for (let k = 0; !room.finale; k++) {
    if (room.playing !== 'ruota') assert.equal(view().throwing, undefined, 'nessuno da disturbare');
    finish(room);
    if (!room.finale) room.nextGame(ada, room.position);
    assert.ok(k < 9);
  }
  assert.equal(view().phase, 'TOTAL');
  assert.equal(view().rows.length, 1);
});

test('da soli conta solo la vicinanza: una risposta a caso non prende punti, quella esatta tutti', () => {
  const play = value => {
    const { room, people: [ada] } = stage(1);
    room.choose(ada, ['stime']);
    room.start(ada);
    room.debugSkip();
    room.game.guess(ada, value(room.game.question.answer), true);
    return room.game.results[0];
  };
  assert.deepEqual(play(answer => answer * 10), { ...play(answer => answer * 10), order: 0, close: 0 });
  const { order, close } = play(answer => answer);
  assert.deepEqual([order, close], [0, 800]);
});

test('se qualcuno esce, i giochi per cui si è rimasti in pochi si saltano e si va avanti con gli altri', () => {
  const { room, people: [ada, , vi], view } = stage(3);
  room.choose(ada, ['stime', 'impostore', 'tko', 'bugiardo']);
  room.start(ada);
  finish(room);
  assert.equal(view().following, 'Impostore');
  room.leave(vi);
  assert.equal(view().following, 'Bugiardo');
  room.nextGame(ada, 0);
  assert.equal(room.playing, 'bugiardo');
  finish(room);
  assert.equal(view().following, null);
  room.nextGame(ada, 3);
  assert.equal(view().phase, 'TOTAL');
});

test('con tanti giochi che non si possono fare il messaggio resta corto', () => {
  const { room, people: [ada], view } = stage(1);
  room.choose(ada, ['tko', 'bugiardo']);
  assert.equal(view().problem, 'Servono almeno 3 giocatori, bot compresi, per T-KO e Bugiardo');
  room.choose(ada, ['tko', 'bugiardo', 'falso', 'stella']);
  assert.equal(view().problem, 'Servono almeno 3 giocatori, bot compresi, per i giochi in grigio');
});
