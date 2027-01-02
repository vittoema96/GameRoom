import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { apart, CELLS, closeness, COLORS, COLUMNS, nearest, ROWS } from '../public/games/sfumature/palette.js';
import { GameError } from '../src/errors.js';
import { banned, BOT_CUES, checkCue, salvage } from '../src/games/sfumature/cues.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['sfumature']);
});

const refused = run => assert.throws(run, GameError);
const view = (p, drafts = false) => room.view(p, drafts);
const phase = () => room.game.phase;
const begin = (changes = {}) => {
  for (const [key, value] of Object.entries(changes)) room.changeSetting(people[0], 'sfumature', key, value);
  room.start(people[0]);
  room.debugSkip();
};
const write = (p, { pick = room.game.options[p.id][0], text = 'Puffo', done = true } = {}) => room.act(p, { type: 'cue', lap: room.game.lap, pick, text, done });
const pin = (p, cell, done = true) => room.act(p, { type: 'pin', turn: room.game.beatNo, shot: phase() === 'AIM' ? 1 : 0, cell, done });
const hint = (p, text, done = true) => room.act(p, { type: 'hint', turn: room.game.beatNo, text, done });
const author = () => people.find(p => p.id === room.game.current.id);
const guessers = () => people.filter(p => p !== author());
const points = p => room.game.points[p.id];

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('la tavolozza ha 480 colori, e la vicinanza va da 1 a 0', () => {
  assert.equal(CELLS, 480);
  assert.equal(ROWS * COLUMNS, CELLS);
  assert.ok(new Set(COLORS).size > 470, 'quasi tutti diversi');
  assert.ok(COLORS.every(c => /^rgb\(\d+, \d+, \d+\)$/.test(c)));
  const cell = nearest('#1f6f9f');
  assert.equal(closeness(cell, cell), 1);
  assert.ok(closeness(cell, cell + 1) < 1 && closeness(cell, cell + 1) > closeness(cell, cell + 3));
  assert.equal(closeness(nearest('#ff0000'), nearest('#0000ff')), 0);
  assert.equal(apart(3, 90), apart(90, 3));
});

test('i nomi dei colori comuni non valgono, gli altri sì', () => {
  for (const word of ['Rosso', 'verdi', 'VERDINO', 'blu', 'celeste', 'grigio', 'un po’ più chiaro', 'scurissimo', 'giallo-limone', 'viola', 'marroni']) assert.ok(banned(word), word);
  for (const word of ['Lavanda', 'petrolio', 'rossetto', 'verdura', 'neretto', 'Nerone', 'chiarore', 'rosmarino', 'biancheria', 'rosario', 'blues']) assert.equal(banned(word), undefined, word);
  refused(() => checkCue('due parole', true));
  refused(() => checkCue('?!', true));
  refused(() => checkCue('x'.repeat(21), true));
  checkCue('Mare d’inverno', false);
  checkCue('Mare', false);
  refused(() => checkCue('Fegato di zio', false));
  assert.equal(salvage('Fegato malato di zio', false), 'Fegato malato');
  assert.equal(salvage('puffo triste', true), 'puffo');
  assert.equal(salvage('verde bosco', true), null);
  assert.equal(salvage('', false), null);
});

test('gli indizi dei bot rispettano le regole', () => {
  for (const { word, hint: more } of BOT_CUES) {
    checkCue(word, true);
    checkCue(more, false);
  }
  assert.equal(new Set(BOT_CUES.map(c => c.word)).size, BOT_CUES.length);
});

test('ognuno sceglie tra quattro colori suoi, ben diversi', () => {
  begin();
  const all = people.flatMap(p => view(p).options);
  assert.equal(new Set(all).size, 16);
  for (const p of people) {
    const { options } = view(p);
    for (const a of options) for (const b of options) assert.ok(a === b || apart(a, b) > 0.15);
  }
  refused(() => write(people[0], { pick: view(people[1]).options[0] }));
  refused(() => write(people[0], { pick: null }));
  refused(() => write(people[0], { text: 'rosso' }));
  refused(() => write(people[0], { text: 'due parole' }));
});

test('un colore intero: due puntine, un indizio in mezzo, e i punti', () => {
  begin();
  people.forEach(p => write(p));
  assert.equal(phase(), 'PLACE');
  const [a, b, c] = guessers();
  const { cell } = room.game.current;
  refused(() => pin(author(), cell));
  pin(a, cell);
  pin(b, (cell + 240) % CELLS);
  assert.deepEqual(view(author()).others.map(o => o.name), [a.name, b.name]);
  pin(c, cell);
  assert.equal(phase(), 'HINT');
  refused(() => hint(a, 'Non tocca a me'));
  refused(() => hint(author(), 'Più scuro'));
  hint(author(), 'Molto stanco');
  assert.equal(phase(), 'AIM');
  assert.equal(view(a).hint, 'Molto stanco');
  assert.deepEqual(view(a).myPins, [cell, cell]);
  for (const p of [a, b, c]) pin(p, cell);
  assert.equal(phase(), 'RESULT');
  const v = view(a);
  assert.equal(v.cell, cell);
  const { near, podio } = v.results.find(r => r.mine);
  assert.deepEqual([near, podio, points(a)], [1000, 1000, 2000]);
  const far = closeness((cell + 240) % CELLS, cell);
  assert.ok(Math.abs(v.giverGain - 1000 * (5 + far) / 6) <= 12.5);
  assert.equal(points(author()), v.giverGain);
});

test('mentre si cerca il colore lo sa solo chi ha dato l\'indizio, e le puntine degli altri anche', () => {
  begin();
  people.forEach(p => write(p));
  const [a, b] = guessers();
  pin(a, 77, false);
  for (const key of ['cell', 'others', 'results', 'options']) assert.ok(!(key in view(b, true)), key);
  assert.deepEqual(view(b).myPins, [null, null]);
  assert.equal(view(author()).cell, room.game.current.cell);
});

test('a tempo scaduto valgono le bozze; chi non ha scritto salta il turno', () => {
  begin();
  write(people[0], { text: 'puffo triste', done: false });
  write(people[1], { text: 'verde', done: false });
  write(people[2], { pick: null, text: 'Fegato', done: false });
  assert.equal(view(people[0], true).draft.text, 'puffo triste');
  pass(61_200);
  assert.equal(phase(), 'PLACE');
  assert.deepEqual([view(people[1]).word, view(people[1]).turns], ['puffo', 1]);
  pin(people[1], 50, false);
  pass(26_200);
  assert.equal(phase(), 'HINT');
  hint(people[0], 'Al sole', false);
  pass(21_200);
  assert.equal(view(people[1]).hint, 'Al sole');
  pass(16_200);
  assert.equal(phase(), 'RESULT');
  const v = view(people[1]);
  assert.deepEqual(v.results.map(r => r.pins), [[50, 50]], 'la seconda resta dov\'era la prima');
  assert.deepEqual(v.missing, ['Vi', 'Zoe']);
  pass(10_800);
  assert.equal(phase(), 'FINAL');
});

test('se nessuno scrive niente il gioco finisce lo stesso', () => {
  begin({ ROUNDS: 2 });
  pass(61_200);
  assert.deepEqual([phase(), room.game.lap], ['WRITE', 2]);
  pass(61_200);
  assert.equal(phase(), 'FINAL');
  assert.deepEqual(view(people[0]).samples, []);
});

test('con un indizio solo si punta una volta', () => {
  begin({ CUES: 1 });
  people.forEach(p => write(p));
  guessers().forEach(p => pin(p, room.game.current.cell));
  assert.equal(phase(), 'RESULT');
  assert.equal(points(guessers()[0]), 2000);
  assert.equal(points(author()), 1000);
});

test('se chi ha dato l\'indizio esce, gli altri finiscono il suo colore', () => {
  begin();
  people.forEach(p => write(p));
  const [a, b, c] = guessers();
  room.leave(author());
  for (const p of [a, b, c]) pin(p, 100);
  assert.equal(phase(), 'AIM');
  for (const p of [a, b, c]) pin(p, 101);
  assert.equal(phase(), 'RESULT');
});

test('se esce mentre scrive il secondo indizio non si resta fermi', () => {
  begin();
  people.forEach(p => write(p));
  guessers().forEach(p => pin(p, 100));
  assert.equal(phase(), 'HINT');
  room.leave(author());
  assert.equal(phase(), 'AIM');
});

test('tocchi in ritardo e caselle inventate sono rifiutati', () => {
  begin();
  people.forEach(p => write(p));
  const [a] = guessers();
  for (const cell of [-1, CELLS, '3', null, undefined, NaN]) refused(() => pin(a, cell));
  refused(() => room.act(a, { type: 'pin', turn: 9, shot: 0, cell: 3, done: true }));
  refused(() => room.act(a, { type: 'pin', turn: 1, shot: 1, cell: 3, done: true }));
  refused(() => write(a));
});

test('con la casella sempre esatta una partita vale 6000 punti cercando e 1000 con gli indizi, in pochi e in tanti, con ogni durata', () => {
  for (const count of [2, 4, 11, 20]) {
    for (const [ROUNDS, CUES] of [[1, 1], [1, 2], [2, 1], [2, 2], [4, 2]]) {
      const r = new Room('TEST', () => now, seeded(3));
      const host = r.join('Ada');
      r.addBots(host, count - 1);
      r.choose(host, ['sfumature']);
      r.changeSetting(host, 'sfumature', 'ROUNDS', ROUNDS);
      r.changeSetting(host, 'sfumature', 'CUES', CUES);
      r.start(host);
      r.debugSkip();
      while (!r.game.over) {
        const { game } = r;
        if (['PLACE', 'AIM'].includes(game.phase)) for (const p of r.players) if (p.id !== game.current.id) game.pins[p.id] = [game.current.cell, game.current.cell];
        if (game.phase === 'WRITE') game.debugAutofill();
        else r.debugSkip();
      }
      // Le due metà di ogni colore e ogni indizio si arrotondano a 25: si può sbagliare di 12,5 punti l'uno.
      const rounding = 12.5 * ROUNDS * (2 * (count - 1) + 1);
      for (const { points: total } of r.game.standings()) assert.ok(Math.abs(total - 7000) <= rounding, `${count} ${ROUNDS} ${CUES}: ${total}`);
    }
  }
});

test('in venti con i bot si arriva da soli alla classifica, anche se qualcuno esce', () => {
  room.addBots(people[0], 16);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 400 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.ok(view(people[0]).samples.length >= 16);
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin({ ROUNDS: 2 });
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 200);
    const before = people.map(p => view(p, true));
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => view(p, true)), before);
    room.debug({ type: 'autofill' });
    if (phase() === 'RESULT') room.debugSkip();
  }
});

test('dalla pagina di debug si arriva a ogni fase', () => {
  for (const target of ['WRITE', 'PLACE', 'HINT', 'AIM', 'RESULT', 'FINAL']) {
    room.debugJump(target);
    assert.equal(phase(), target);
  }
});
