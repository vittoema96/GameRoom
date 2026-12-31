import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameError } from '../src/errors.js';
import { gather, parseCatalog } from '../src/games/tko/archive.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

const LINE = { fabric: 3, strokes: [{ c: 0, w: 1, p: [0, 0, 500, 500] }] };
const phoneOf = name => `telefono-${name}`;
const drawing = (k, name = 'Anna', times = 0) => ({ id: `disegno-${k}`, by: { id: phoneOf(name), name }, times });
const slogan = (text, name = 'Anna', times = 0) => ({ text, by: { id: phoneOf(name), name }, times });
const many = (n, name) => Array.from({ length: n }, (_, k) => drawing(k, name));

/** Una partita in cui ogni telefono ha l'archivio indicato: { nome: { drawings, slogans, share } }. */
function open(archives, { seed = 1, rounds = 1 } = {}) {
  const room = new Room('TEST', () => 1_000_000, seeded(seed));
  const people = Object.keys(archives).map(name => room.join(name));
  room.choose(people[0], ['tko']);
  room.changeSetting(people[0], 'tko', 'ROUNDS', rounds);
  room.start(people[0]);
  room.game.proceed();
  for (const p of people) {
    assert.equal(room.view(p, false).askCatalog, true);
    const { drawings = [], slogans = [], share = true } = archives[p.name];
    room.act(p, { type: 'catalog', phone: phoneOf(p.name), share, drawings, slogans });
    assert.equal(room.view(p, false).askCatalog, undefined);
  }
  return { room, people };
}

/** Fa i disegni del round, manda quelli chiesti alla stanza e arriva a comporre. Restituisce cosa è stato chiesto, per nome. */
function toMatch({ room, people }, { blank = false, silent = [] } = {}) {
  while (room.game.phase === 'DRAW') {
    if (blank) room.game.proceed();
    else for (const p of people) room.act(p, { type: 'draw', round: room.game.drawRound, ...LINE, done: true });
  }
  const asked = {};
  for (const p of people) {
    asked[p.name] = room.view(p, false).lend ?? [];
    if (!silent.includes(p.name)) for (const id of asked[p.name]) room.act(p, { type: 'lend', id, ...LINE });
  }
  while (room.game.phase !== 'MATCH') room.game.proceed();
  return asked;
}

const guests = ({ room }, p) => p.game.handDrawings.map(id => room.game.pieces.get(id)).filter(d => d.guest);
const finish = ({ room }) => { while (!room.game.over) { room.debug({ type: 'autofill' }); if (!room.game.over) room.game.proceed(); } };

test('un quarto disegno a testa, diverso per ognuno, in ogni round', () => {
  const night = open({ Ada: { drawings: many(12) }, Leo: {}, Vi: {} }, { rounds: 2 });
  const seen = [];
  for (let round = 1; round <= 2; round++) {
    const asked = toMatch(night);
    assert.ok(asked.Ada.length >= 3 && asked.Ada.length <= 5, 'solo quelli che servono');
    for (const p of night.people) {
      assert.equal(p.game.handDrawings.length, 4);
      assert.equal(guests(night, p).length, 1);
      seen.push(...guests(night, p).map(d => d.origin));
    }
    while (round === 1 && night.room.game.phase !== 'DRAW') { night.room.debug({ type: 'autofill' }); if (night.room.game.phase !== 'DRAW') night.room.game.proceed(); }
  }
  assert.equal(new Set(seen).size, 6, 'mai due volte nella stessa partita');
});

test('se non ce n\'è per tutti, o non arrivano, si resta a tre', () => {
  const few = open({ Ada: { drawings: many(2) }, Leo: {}, Vi: {} });
  toMatch(few);
  for (const p of few.people) assert.equal(p.game.handDrawings.length, 3);
  const lost = open({ Ada: { drawings: many(9) }, Leo: {}, Vi: {} });
  toMatch(lost, { silent: ['Ada'] });
  for (const p of lost.people) assert.equal(p.game.handDrawings.length, 3);
});

test('i fogli vuoti si riempiono dall\'archivio prima che col gioco', () => {
  const night = open({ Ada: { drawings: many(30) }, Leo: {}, Vi: {} });
  toMatch(night, { blank: true });
  for (const p of night.people) assert.equal(guests(night, p).length, 4);
});

test('nessuno riceve i suoi, riconosciuti dal telefono o dal nome', () => {
  for (let seed = 0; seed < 40; seed++) {
    const drawings = [...many(5, 'Ada'), { ...drawing(5), by: { id: 'telefono-nuovo', name: 'leo' } }, { ...drawing(6), by: { id: phoneOf('Vi'), name: 'Vittorio' } }];
    const night = open({ Ada: { drawings }, Leo: { drawings }, Vi: { drawings, slogans: [slogan('Mio', 'Ada')] } }, { seed });
    toMatch(night);
    const [ada, leo, vi] = night.people;
    assert.ok(guests(night, ada).every(d => d.guest.name !== 'Ada'));
    assert.ok(guests(night, leo).every(d => d.guest.name !== 'leo'));
    assert.ok(guests(night, vi).every(d => d.guest.name !== 'Vittorio'));
    assert.ok(ada.game.handSlogans.every(s => s.text !== 'Mio'));
  }
});

test('gli slogan che mancano arrivano dall\'archivio, e a parità tornano quelli tornati meno', () => {
  const slogans = Array.from({ length: 12 }, (_, k) => slogan(`Vecchio ${k}`, 'Anna', k < 3 ? 5 : 0));
  const night = open({ Ada: { slogans }, Leo: {}, Vi: {} });
  toMatch(night);
  const dealt = night.people.flatMap(p => p.game.handSlogans);
  assert.equal(dealt.length, 9);
  assert.ok(dealt.every(s => s.guest?.name === 'Anna' && s.author === null));
  assert.ok(dealt.every(s => Number(s.text.split(' ')[1]) >= 3));
});

test('si conserva solo chi ha vinto uno scontro, con il suo autore, e l\'archivio non dà punti', () => {
  for (let seed = 0; seed < 20; seed++) {
    const night = open({ Ada: { drawings: many(9), slogans: [slogan('Vecchio')] }, Leo: {}, Vi: { share: false } }, { seed });
    const { room, people } = night;
    toMatch(night);
    assert.equal(room.view(people[0], false).archive, undefined, 'niente prima degli scontri');
    finish(night);
    const { game } = room;
    const { archive } = room.view(people[1], false);
    const won = new Set(game.results[0].ranking.filter(s => s.wins).map(s => s.drawing));
    assert.ok(archive.drawings.every(d => won.has(d.piece)));
    const vi = people[2];
    for (const id of won) {
      const { author, guest, origin } = game.pieces.get(id);
      const kept = archive.drawings.find(d => d.piece === id);
      if (author === vi.id) assert.equal(kept, undefined, 'chi non vuole resta fuori');
      else if (guest) assert.deepEqual([kept.id, kept.by], [origin, guest], 'un pezzo tornato tiene il suo id e il suo autore');
      else assert.deepEqual(kept.by, { id: phoneOf(room.names[author]), name: room.names[author] });
    }
    assert.deepEqual(Object.values(archive.used.drawings), [1, 1, 1]);
    const credits = room.view(people[0], false).results[0].ranking;
    for (const s of credits) assert.equal(s.oldDrawing, s.artist === 'Anna');
  }
});

test('i pezzi dei bot non si conservano', () => {
  const room = new Room('TEST', () => 1_000_000, seeded(3));
  const ada = room.join('Ada');
  room.addBots(ada, 3);
  room.choose(ada, ['tko']);
  room.start(ada);
  room.game.proceed();
  room.act(ada, { type: 'catalog', phone: phoneOf('Ada'), share: true, drawings: [], slogans: [] });
  room.debugJump('FINAL');
  const { archive } = room.view(ada, false);
  assert.ok([...archive.drawings, ...archive.slogans].every(x => x.by.name === 'Ada'));
});

test('cambiare idea a metà partita vale subito, anche per i pezzi già in giro', () => {
  const night = open({ Ada: { drawings: many(9, 'Leo') }, Leo: {}, Vi: {} });
  night.room.act(night.people[1], { type: 'sharing', on: false });
  assert.deepEqual(toMatch(night).Ada, []);
});

test('un disegno non chiesto, o chiesto a un altro, si rifiuta', () => {
  const night = open({ Ada: { drawings: many(9) }, Leo: {}, Vi: {} });
  const { room, people: [ada, leo] } = night;
  assert.throws(() => room.act(ada, { type: 'lend', id: 'disegno-0', ...LINE }), GameError);
  while (room.game.phase === 'DRAW') for (const p of night.people) room.act(p, { type: 'draw', round: room.game.drawRound, ...LINE, done: true });
  const [id] = room.view(ada, false).lend;
  assert.throws(() => room.act(leo, { type: 'lend', id, ...LINE }), GameError);
  assert.throws(() => room.act(ada, { type: 'lend', id, fabric: 0, strokes: 'x' }), GameError);
  room.act(ada, { type: 'lend', id, ...LINE });
  assert.throws(() => room.act(ada, { type: 'lend', id, ...LINE }), GameError);
  assert.equal(room.piece(`catalog-${ada.id}`).drawings, undefined);
});

test('un catalogo rovinato si ripulisce', () => {
  const bad = [null, 5, {}, { id: 'x' }, { id: 'disegno-1', by: { id: 'a b', name: 'Anna' } }, { id: 'disegno-1', by: { id: phoneOf('Anna'), name: ' ' } }];
  assert.deepEqual(parseCatalog({ drawings: bad, slogans: [null, { text: '' }, { text: 'Solo' }] }), { drawings: [], slogans: [] });
  assert.throws(() => parseCatalog({}), GameError);
  assert.equal(parseCatalog({ drawings: many(500), slogans: [] }).drawings.length, 100);
  const [d] = parseCatalog({ drawings: [{ ...drawing(1), times: -4, by: { id: phoneOf('A'), name: 'x'.repeat(50) } }], slogans: [] }).drawings;
  assert.deepEqual([d.times, d.by.name.length], [0, 14]);
});

test('lo stesso pezzo su più telefoni si conta una volta, col numero più alto', () => {
  const all = gather([['p1', [drawing(1, 'Anna', 2), drawing(2)]], ['p2', [drawing(1, 'Anna', 5)]]], seeded(1));
  assert.deepEqual(all.map(d => [d.id, d.times, d.lenders]), [['disegno-2', 0, ['p1']], ['disegno-1', 5, ['p1', 'p2']]]);
});

test('salvata e riaperta a ogni passo, una partita con l\'archivio non cambia', () => {
  const play = reload => {
    const night = open({ Ada: { drawings: many(12), slogans: [slogan('Vecchio')] }, Leo: {}, Vi: {} }, { seed: 5, rounds: 2 });
    const rnd = seeded(9);
    const views = [];
    const copy = value => JSON.parse(JSON.stringify(value));
    let { room } = night;
    for (let k = 0; k < 200 && !room.game.over; k++) {
      room = Room.load(copy(room), reload ? copy([...room.game.pieces]) : [...room.game.pieces], reload ? copy([...room.game.drafts]) : [...room.game.drafts], () => 1_000_000, rnd);
      for (const p of room.players) for (const id of room.view(p, false).lend ?? []) room.act(p, { type: 'lend', id, ...LINE });
      room.debug({ type: 'autofill' });
      if (!room.game.over) room.game.proceed();
      views.push(...room.players.map(p => JSON.stringify(room.view(p, true)).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'id')));
    }
    assert.ok(room.game.over);
    return views;
  };
  assert.deepEqual(play(true), play(false));
});
