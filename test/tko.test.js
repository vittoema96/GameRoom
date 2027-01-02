import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { doodle, DOODLES, SLOGANS } from '../src/games/tko/content.js';
import { GameError } from '../src/errors.js';
import { LOOK_MS, PODIUM_MS, POINTS, REVEAL_MS, SUSPENSE_MS, VERDICT_MS } from '../src/games/tko/game.js';
import { MAX_PLAYERS, Room } from '../src/room.js';
import { isBlank } from '../src/sheet.js';
import { seeded } from './seeded.js';

const LINE = { fabric: 3, strokes: [{ c: 0, w: 1, p: [0, 0, 500, 500] }] };
const BLANK = { fabric: 3, strokes: [] };

let now;
let room;
let people;

function reset(seed = 42) {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(seed));
  room.playlist = ['tko'];
  people = [];
}

beforeEach(() => reset());

const join = count => { for (let k = 0; k < count; k++) people.push(room.join(`G${k}`)); };
const host = () => people[0];
const view = (p = host()) => room.view(p, false);
const refused = run => assert.throws(run, GameError);
const result = () => view().results.at(-1);
const ranking = () => result().ranking;
const oneRound = () => room.changeSetting(host(), 'tko', 'ROUNDS', 1);
const sum = numbers => numbers.reduce((a, b) => a + b, 0);
const authorOf = id => room.game.pieces.get(id).author;

/** Avvia e chiude la presentazione del gioco. */
function start(by) {
  room.start(by);
  room.debugSkip();
}

function begin(count, phase) {
  join(count);
  start(host());
  if (phase) room.debugJump(phase);
}

/** Tutti pronti per la fase indicata. */
function allReady(next) {
  for (const p of people) room.game.ready(p, next, true);
}

/** Fa passare il tempo tenendo collegati i giocatori indicati. */
function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

// ------------------------------------------------------------------ lobby

test('limiti della lobby', () => {
  join(1);
  refused(() => room.start(host()));
  refused(() => room.join('g0'));
  refused(() => room.join('  '));
  refused(() => room.join('nome troppo lungo'));
  room.addBots(host(), 500);
  assert.equal(room.players.length, MAX_PLAYERS);
  refused(() => room.join('Tardi'));
  start(host());
  assert.equal(room.game.phase, 'DRAW');
});

test("solo l'host avvia, vede e cambia le impostazioni", () => {
  join(3);
  refused(() => room.start(people[1]));
  assert.ok(view().games[0].settings);
  assert.ok(!view(people[1]).games[0].settings);
  const estimate = () => view().games[0].estimate.max;
  const before = estimate();
  room.changeSetting(host(), 'tko', 'VOTE_SECONDS', 60);
  assert.equal(estimate(), before + (2 * 2 + 3) * 40_000);
  refused(() => room.changeSetting(host(), 'tko', 'constructor', 1));
  refused(() => room.resetSettings(people[1], 'tko'));
  room.resetSettings(host(), 'tko');
  assert.equal(estimate(), before);
});

// ------------------------------------------------------------------ disegni e slogan

test('un disegno dura 90 secondi, o finché confermano tutti', () => {
  begin(3);
  pass(90_000);
  assert.equal(view().round, 1);
  pass(1_200);
  assert.equal(view().round, 2);
  room.game.draw(people[0], 2, LINE, true);
  room.game.draw(people[1], 2, LINE, true);
  assert.equal(view().round, 2);
  room.game.draw(people[2], 2, LINE, true);
  assert.equal(view().round, 3);
  refused(() => room.game.draw(host(), 2, LINE, false));
  refused(() => room.game.draw(host(), 3, BLANK, true));
});

test('allo scadere vale la bozza, e chi non disegna riceve un disegno del gioco', () => {
  begin(3);
  room.game.draw(host(), 1, LINE, false);
  pass(91_200);
  assert.equal(authorOf(host().game.drawings[0]), host().id);
  assert.equal(authorOf(people[1].game.drawings[0]), null);
});

test('contatori di disegni e slogan consegnati', () => {
  begin(3);
  const count = k => view().players[k].count;
  assert.equal(count(0), 0);
  room.game.draw(host(), 1, LINE, true);
  assert.equal(count(0), 1);
  room.game.draw(people[1], 1, LINE, false);
  assert.equal(count(1), 0, 'una bozza non è consegnata');
  pass(91_200);
  assert.equal(count(0), 1);
  assert.equal(count(1), 1, 'allo scadere la bozza vale');
  pass(91_200);
  assert.equal(count(0), 1, 'un disegno del gioco non conta');
  pass(91_200);
  allReady('SLOGANS');
  const before = room.version;
  room.game.writeSlogans(host(), ['a', 'b'], 'c');
  assert.equal(count(0), 2, 'la frase nella casella non è confermata');
  assert.ok(room.version > before, 'gli altri devono vedere il contatore aggiornato');
  pass(61_200);
  assert.deepEqual(host().game.slogans.map(s => s.text).sort(), ['a', 'b', 'c']);
});

test('il tempo degli slogan non torna mai indietro', () => {
  begin(3, 'SLOGANS');
  let last = 60_000;
  for (let k = 0; k < 290; k++) {
    room.game.writeSlogans(people[k % 3], [`frase ${k}`], '');
    pass(200);
    assert.equal(room.game.phase, 'SLOGANS');
    assert.ok(view().remainingMs < last);
    last = view().remainingMs;
  }
});

/** Ognuno scrive il numero di slogan indicato, poi scade il tempo. */
function write(...counts) {
  begin(counts.length, 'SLOGANS');
  counts.forEach((count, k) => {
    room.game.writeSlogans(people[k], Array.from({ length: count }, (_, n) => `${people[k].name} ${n}`), '');
  });
  pass(61_200);
  assert.equal(room.game.phase, 'BREAK');
}

const fromGame = () => people.flatMap(p => p.game.handSlogans).filter(s => !s.author).length;

test('ognuno scrive quanti slogan vuole, e tutti ne ricevono lo stesso numero', () => {
  write(40, 1, 0);
  assert.equal(people[0].game.slogans.length, 40);
  for (const p of people) assert.equal(p.game.handSlogans.length, 20);
  assert.equal(fromGame(), 19);
});

test('senza abbastanza slogan il gioco arriva a tre a testa', () => {
  write(3, 0, 0);
  for (const p of people) assert.equal(p.game.handSlogans.length, 3);
  assert.equal(fromGame(), 6);
});

test('duemila slogan si distribuiscono in fretta', () => {
  const start = performance.now();
  write(...Array(20).fill(100));
  assert.ok(performance.now() - start < 2000);
  for (const p of people) assert.equal(p.game.handSlogans.length, 100);
});

test('i disegni del gioco non sono vuoti e i suoi slogan sono tutti diversi', () => {
  for (let k = 0; k < DOODLES; k++) assert.ok(!isBlank(doodle(seeded(k), k)));
  assert.equal(new Set(SLOGANS).size, SLOGANS.length);
});

// ------------------------------------------------------------------ magliette

for (const count of [3, 4, 5, 7, 8, 13, 20]) {
  test(`in ${count}: nessuno riceve i propri pezzi e ogni pezzo va a uno solo`, () => {
    begin(count, 'MATCH');
    for (const p of people) {
      assert.equal(p.game.handDrawings.length, 3);
      assert.equal(p.game.handSlogans.length, people[0].game.handSlogans.length);
      assert.ok(p.game.handSlogans.length >= 3);
      assert.ok(p.game.handDrawings.every(id => authorOf(id) !== p.id));
      assert.ok(p.game.handSlogans.every(s => s.author !== p.id));
    }
    assert.equal(new Set(people.flatMap(p => p.game.handDrawings)).size, count * 3);
    const slogans = people.flatMap(p => p.game.handSlogans.map(s => s.id));
    assert.equal(new Set(slogans).size, slogans.length);
  });

  test(`in ${count}: ogni maglietta tranne la vincitrice perde una volta sola`, () => {
    join(1);
    room.addBots(host(), count - 1);
    start(host());
    room.debugJump('FINAL');
    assert.equal(ranking().length, count);
    assert.equal(sum(ranking().map(s => s.wins)), count - 1);
  });
}

test('la maglietta prende il colore del suo disegno', () => {
  begin(3);
  for (const p of people) room.game.draw(p, 1, LINE, true);
  assert.equal(room.game.pieces.get(host().game.drawings[0]).fabric, 3);
  room.debugJump('VOTE');
  const { red } = view().match;
  assert.equal(red.fabric, room.game.pieces.get(red.drawing).fabric);
});

test('più magliette a testa', () => {
  join(3);
  oneRound();
  room.changeSetting(host(), 'tko', 'SHIRTS', 3);
  start(host());
  room.debugJump('MATCH');
  refused(() => room.game.match(host(), [[0, 0], [0, 1]], false));
  refused(() => room.game.match(host(), [[0, 0]], true));
  room.game.match(host(), [[0, 2], [1, 1], [2, 0]], true);
  room.debugJump('FINAL');
  assert.equal(ranking().length, 9);
});

// ------------------------------------------------------------------ torneo

/** Gioca il torneo facendo vincere ogni volta il lato indicato: restituisce le magliette vincitrici. */
function tournament(...sides) {
  join(sides.length + 1);
  oneRound();
  start(host());
  room.debugJump('LOOK');
  const winners = [];
  sides.forEach((side, k) => {
    const { match } = view();
    const corner = [match.red.id, match.blue.id];
    if (k) {
      const stays = sides[k - 1];
      assert.equal(corner[stays], winners.at(-1), 'chi vince resta nel suo angolo');
      assert.ok(match.streaks[stays] > 0);
      assert.equal(match.streaks[1 - stays], 0, 'la sfidante è nuova');
    }
    winners.push(corner[side]);
    room.debugSkip();
    for (const p of people) room.game.vote(p, k + 1, side);
    room.debugSkip();
  });
  assert.equal(room.game.phase, 'FINAL');
  return winners;
}

test('chi vince resta, e si premia anche la serie più lunga', () => {
  const winners = tournament(0, 0, 0, 1);
  assert.equal(new Set(winners.slice(0, 3)).size, 1);
  assert.equal(ranking()[0].id, winners.at(-1));
  assert.equal(result().streak, winners[0]);
});

test('una maglietta può prendere entrambi i titoli', () => {
  const winners = tournament(1, 0, 0, 0);
  assert.equal(ranking()[0].id, winners.at(-1));
  assert.equal(result().streak, winners.at(-1));
});

test("a pari serie il titolo va a chi non è l'ultima rimasta", () => {
  const winners = tournament(0, 1);
  assert.equal(ranking()[0].id, winners.at(-1));
  assert.equal(result().streak, winners[0]);
});

test('le magliette si guardano prima di votare', () => {
  begin(3, 'LOOK');
  refused(() => room.game.vote(host(), 1, 0));
  pass(LOOK_MS + 200);
  room.game.vote(host(), 1, 0);
  assert.equal(room.game.phase, 'VOTE');
});

test('votano tutti, vince la maggioranza e gli autori si scoprono dopo', () => {
  begin(3, 'VOTE');
  assert.equal(view().match.voters, 3);
  assert.ok(!JSON.stringify(room.view(host(), true)).includes('"maker"'), 'autori nascosti durante il voto');
  room.game.vote(people[0], 1, 1);
  room.game.vote(people[1], 1, 0);
  room.game.vote(people[1], 1, 1);
  assert.equal(view().match.voted, 2);
  room.game.vote(people[2], 1, 0);
  assert.equal(room.game.phase, 'RESULT');
  const { match } = view();
  assert.equal(match.winner, 1);
  assert.equal(match.coinFlip, false);
  assert.ok(match.red.maker);
  assert.deepEqual(match.ballots.toSorted((a, b) => a.name.localeCompare(b.name)),
    [{ name: 'G0', side: 1 }, { name: 'G1', side: 1 }, { name: 'G2', side: 0 }]);
});

test('la parità va alla monetina', () => {
  begin(3, 'VOTE');
  room.game.vote(people[0], 1, 0);
  room.game.vote(people[1], 1, 1);
  pass(21_200);
  assert.equal(view().match.coinFlip, true);
  pass(2 * REVEAL_MS + SUSPENSE_MS + VERDICT_MS + 400);
  assert.equal(room.game.phase, 'LOOK');
});

test('ogni maglietta paga in base ai voti presi in media, e i titoli vanno a chi ha composto', () => {
  join(3);
  oneRound();
  start(host());
  for (const p of people) room.game.draw(p, 1, LINE, true);
  room.debugJump('SLOGANS');
  for (const p of people) room.game.writeSlogans(p, ['a', 'b', 'c'].map(t => `${p.name} ${t}`), '');
  room.debugJump('LOOK');
  const shirts = Object.fromEntries(room.game.shirts.map(s => [s.id, s]));
  const expected = Object.fromEntries(people.map(p => [p.id, 0]));
  // Con un round solo tutto vale il doppio.
  const give = (id, points) => { if (id) expected[id] += Math.round(points * 2 / 10) * 10; };
  const shares = {};
  for (let k = 1; k <= 2; k++) {
    room.debugSkip();
    const { red, blue } = view().match;
    // Il primo incontro finisce 3-0, il secondo 2-1.
    people.forEach((p, n) => room.game.vote(p, k, k === 2 && n === 0 ? 1 : 0));
    (shares[red.id] ??= []).push(k === 1 ? 1 : 2 / 3);
    (shares[blue.id] ??= []).push(k === 1 ? 0 : 1 / 3);
    room.debugSkip();
  }
  for (const [id, all] of Object.entries(shares)) {
    const part = all.reduce((a, b) => a + b) / all.length;
    give(shirts[id].maker, POINTS.maker * part);
    give(authorOf(shirts[id].drawing), POINTS.artist * part);
    give(shirts[id].slogan.author, POINTS.writer * part);
  }
  give(shirts[ranking()[0].id].maker, POINTS.title);
  give(shirts[result().streak].maker, POINTS.title);
  const { standings } = view();
  assert.deepEqual(Object.fromEntries(standings.map(s => [s.id, s.points])), expected);
  assert.ok(standings.every((s, k) => !k || s.points <= standings[k - 1].points));
});

// ------------------------------------------------------------------ andamento della partita

test('tra una fase e l\'altra si riparte quando sono tutti pronti', () => {
  begin(3);
  for (let round = 1; round <= 3; round++) {
    assert.equal(room.game.phase, 'DRAW', "tra un disegno e l'altro si prosegue da soli");
    for (const p of people) room.game.draw(p, round, LINE, true);
  }
  assert.equal(room.game.phase, 'BREAK');
  assert.equal(view().myDrawings.length, 3);
  assert.equal(view().totalMs, 20_000);
  assert.ok(view().players.every(p => !p.done), 'nessuno è pronto in partenza');
  const ready = (k, done = true) => room.act(people[k], { type: 'ready', next: 'SLOGANS', done });
  ready(0);
  ready(1);
  ready(1, false);
  ready(2);
  assert.equal(room.game.phase, 'BREAK', 'si può cambiare idea');
  assert.deepEqual(view().players.map(p => p.done), [true, false, true]);
  refused(() => room.game.ready(people[1], 'MATCH', true));
  ready(1);
  assert.equal(room.game.phase, 'SLOGANS');
  refused(() => ready(0));
});

test('in pausa il tempo fa ripartire anche chi non è pronto, e chi è scollegato non si aspetta', () => {
  begin(3, 'SLOGANS');
  room.debugSkip();
  room.game.ready(host(), 'MATCH', true);
  pass(19_800);
  assert.equal(room.game.phase, 'BREAK');
  pass(400);
  assert.equal(room.game.phase, 'MATCH');
  room.debugSkip();
  const online = people.slice(0, 2);
  for (const p of online) room.game.ready(p, 'LOOK', true);
  pass(7_000, online);
  assert.equal(room.game.phase, 'BREAK');
  pass(2_000, online);
  assert.equal(room.game.phase, 'LOOK');
});

test('la pausa dura quanto dicono le impostazioni, più i vincitori tra i due round', () => {
  join(3);
  room.changeSetting(host(), 'tko', 'BREAK_SECONDS', 10);
  start(host());
  room.debugJump('SLOGANS');
  room.debugSkip();
  assert.equal(view().totalMs, 10_000);
  while (view().next !== 'DRAW' || view().phase !== 'BREAK') room.debugSkip();
  assert.equal(view().totalMs, 10_000 + PODIUM_MS);
});

for (const count of [3, 5, 20]) {
  test(`in ${count}: il secondo round è più corto e riusa i disegni avanzati`, () => {
    begin(count, 'MATCH');
    while (view().next !== 'DRAW') room.debugSkip();
    assert.equal(result().round, 1);
    assert.equal(ranking().length, count);
    const worn = new Set(ranking().map(s => s.drawing));

    allReady('DRAW');
    assert.equal(view().rounds, 1);
    for (const p of people) room.game.draw(p, 1, LINE, true);
    allReady('SLOGANS');
    room.debugJump('MATCH');
    for (const p of people) {
      assert.equal(p.game.handDrawings.length, 3);
      assert.ok(p.game.handDrawings.every(id => authorOf(id) !== p.id && !worn.has(id)));
      assert.ok(p.game.handSlogans.length >= 3 && p.game.handSlogans.every(s => s.author !== p.id));
    }
    const dealt = people.flatMap(p => p.game.handDrawings);
    assert.equal(new Set(dealt).size, dealt.length);
    for (const p of people) assert.ok(dealt.includes(p.game.drawings[0]), 'i disegni nuovi si usano tutti');
    assert.ok(dealt.every(authorOf), 'con abbastanza avanzi il gioco non disegna');
    room.debugJump('FINAL');
    assert.deepEqual(view().results.map(r => r.round), [1, 2]);
  });
}

/** Gioca i due round, col primo che finisce in doppietta, e si ferma prima della finale. */
function toFinals() {
  begin(3, 'LOOK');
  while (view().next !== 'FINALS') {
    if (view().phase === 'VOTE') {
      const { match } = view();
      for (const p of people) room.game.vote(p, match.index, view().gameRound === 1 && match.index > 1 ? match.streaks.findIndex(n => n > 0) : 0);
    }
    room.debugSkip();
  }
}

test('la finale: due semifinali incrociate, poi 600 punti a chi ha composto la campionessa', () => {
  toFinals();
  const { results, semifinals } = view();
  assert.equal(results.length, 2);
  assert.equal(new Set(semifinals.flat().map(s => s.id)).size, 4);
  for (const [k, { ranking: all, streak }] of results.entries()) {
    const ids = semifinals.map(pair => pair[k === 0 ? 0 : 1].id);
    // Il primo round fornisce l'ultima rimasta alla prima semifinale, il secondo alla seconda.
    const [last, second] = k === 0 ? [semifinals[0][0], semifinals[1][1]] : [semifinals[1][0], semifinals[0][1]];
    assert.equal(last.id, all[0].id, `round ${ids}`);
    assert.equal(second.id, streak === last.id ? all[1].id : streak);
  }
  const won = [];
  for (let k = 1; k <= 3; k++) {
    room.debugSkip();
    const { match } = view();
    assert.equal(match.stage, k < 3 ? 'semifinal' : 'final');
    assert.deepEqual([match.index, match.total, match.streaks], [k, 3, [0, 0]]);
    if (k === 3) assert.deepEqual([match.red.id, match.blue.id], won);
    room.debugSkip();
    for (const p of people) room.game.vote(p, k, 1);
    won.push(match.blue.id);
  }
  const points = () => Object.fromEntries(room.game.standings().map(s => [people.find(p => p.id === s.id).name, s.points]));
  const before = points();
  room.debugSkip();
  assert.equal(room.game.phase, 'FINAL');
  const { champion } = view();
  assert.equal(champion.id, won[2]);
  // In finale i voti decidono solo chi vince.
  const expected = { ...before, [champion.maker]: before[champion.maker] + POINTS.champion };
  assert.deepEqual(points(), expected);
});

test('con un round solo niente finale', () => {
  tournament(0, 0);
  assert.equal(view().champion, null);
});

test('si arriva in fondo anche se nessuno disegna e scrive', () => {
  join(3);
  oneRound();
  start(host());
  pass(3 * 91_200);
  allReady('SLOGANS');
  pass(61_200);
  allReady('MATCH');
  for (const p of people) {
    assert.equal(view(p).handDrawings.length, 3);
    assert.equal(view(p).handSlogans.length, 3);
  }
  room.debugJump('FINAL');
  assert.equal(ranking().length, 3);
  assert.ok(ranking().every(s => s.artist === 'T-KO' && s.writer === 'T-KO'));
});

test('da soli con i bot si arriva in fondo, e poi si rigioca', () => {
  join(1);
  room.addBots(host(), 4);
  oneRound();
  start(host());
  pass(3 * 91_200);
  // I bot si dicono pronti entro 4 secondi.
  allReady('SLOGANS');
  pass(65_200);
  allReady('MATCH');
  pass(65_200);
  allReady('LOOK');
  pass(4_000 + 4 * (LOOK_MS + 21_200 + 5 * REVEAL_MS + SUSPENSE_MS + VERDICT_MS + 800));
  assert.equal(room.game.phase, 'FINAL');
  room.nextGame(host(), 0);
  assert.equal(room.game, null);
  start(host());
  room.debugJump('FINAL');
  assert.equal(ranking().length, 5);
});

test("la pausa ferma l'orologio", () => {
  begin(3);
  pass(10_000);
  room.game.debugPause(true);
  pass(200_000);
  assert.equal(view().round, 1);
  assert.equal(view().remainingMs, 80_000);
  room.game.debugPause(false);
  room.game.debugAddTime(30_000);
  assert.equal(view().remainingMs, 110_000);
});

// ------------------------------------------------------------------ connessioni e riavvii

test("chi si scollega non blocca gli altri e l'host passa di mano", () => {
  begin(3);
  const online = people.slice(1);
  for (const p of online) room.game.draw(p, 1, LINE, true);
  assert.equal(view().round, 1);
  pass(9_000, online);
  assert.equal(view().round, 2);
  pass(15_000, online);
  assert.equal(view().host, people[1].id);
});

test('si rientra da un altro telefono con lo stesso nome, ma solo dopo un minuto', () => {
  begin(4);
  const lost = people[2];
  const oldToken = lost.token;
  room.game.draw(lost, 1, LINE, false);
  refused(() => room.join('G2'));
  pass(9_000, people.slice(0, 2));
  refused(() => room.join('g2'));
  pass(52_000, people.slice(0, 2));
  assert.equal(room.join('g2'), lost);
  assert.match(view().notice.text, /^G2 .*altro telefono/);
  refused(() => room.auth(oldToken));
  assert.equal(room.auth(lost.token), lost);
  assert.equal(room.game.drafts.get(lost.id), LINE, 'la bozza salvata resta');
  refused(() => room.join('Nuovo'));
  room.leave(lost);
  assert.equal(room.join('G2'), lost);
});

test('chi esce durante il voto non blocca gli altri', () => {
  begin(4, 'VOTE');
  const [voter] = people.splice(1, 1);
  room.leave(voter);
  refused(() => room.auth(voter.token));
  pass(21_200);
  assert.equal(room.game.phase, 'RESULT');
});

test('una partita salvata e riaperta a ogni passo finisce come quella mai interrotta', () => {
  const play = reload => {
    const rnd = seeded(7);
    let time = 0;
    let game = new Room('TEST', () => time, rnd);
    const token = game.join('Vi').token;
    game.addBots(game.auth(token), 4);
    game.choose(game.auth(token), ['tko']);
    game.start(game.auth(token));
    const views = [];
    while (game.game.phase !== 'FINAL') {
      time += 1000;
      if (reload) {
        const copy = value => JSON.parse(JSON.stringify(value));
        game = Room.load(copy(game), copy([...game.game.pieces]), copy([...game.game.drafts]), () => time, rnd);
      }
      const me = game.auth(token);
      game.seen(me);
      game.tick();
      if (['INTRO', 'BREAK'].includes(game.game.phase) && !me.game.done) game.game.ready(me, game.game.next, true);
      views.push(JSON.stringify(game.view(me, true)));
    }
    return views;
  };
  assert.deepEqual(play(true), play(false));
});

test('i comandi per le prove funzionano anche nel menu iniziale', () => {
  join(3);
  room.start(host());
  assert.equal(room.debugView().phase ?? 'INTRO', 'INTRO');
});

test('chiuso a metà torneo il gioco paga gli incontri già fatti, senza campionessa', () => {
  begin(4, 'VOTE');
  for (const p of people) room.game.vote(p, room.game.matchIndex, 0);
  room.debugSkip();
  room.act(host(), { type: 'closeGame', from: 0 });
  const v = view();
  assert.equal(v.phase, 'FINAL');
  assert.equal(v.stopped, 'host');
  assert.equal(v.champion, null);
  assert.ok(sum(v.standings.map(s => s.points)) > 0);
});

test('il gioco si può chiudere in qualunque momento, anche in finale', () => {
  for (const phase of [null, 'DRAW', 'SLOGANS', 'MATCH', 'LOOK', 'VOTE', 'RESULT']) {
    for (const rounds of [1, 2]) {
      reset();
      join(4);
      room.changeSetting(host(), 'tko', 'ROUNDS', rounds);
      room.start(host());
      if (phase) room.debugJump(phase);
      while (phase && rounds === 2 && room.game.gameRound < 2 && phase !== 'DRAW') room.debugSkip();
      room.act(host(), { type: 'closeGame', from: 0 });
      assert.equal(view().phase, 'FINAL');
      assert.equal(view().standings.length, 4);
    }
  }
  reset();
  begin(4);
  while (!room.game.finals || room.game.phase !== 'RESULT') room.debugSkip();
  room.act(host(), { type: 'closeGame', from: 0 });
  assert.equal(view().champion, null);
});

test('a fine round si vedono solo i propri punti, del round', () => {
  begin(4, 'RESULT');
  while (room.game.phase !== 'BREAK') room.debugSkip();
  const views = people.map(p => view(p));
  for (const v of views) {
    assert.equal(v.gain, room.game.standings().find(r => r.id === v.me).points);
    assert.ok(!('ranking' in v));
  }
  assert.ok(views.some(v => v.gain > 0));
});
