import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { WORDS as DRAWN } from '../src/games/falso/words.js';
import { isSecret, reveals } from '../src/games/impostore/match.js';
import { WORDS } from '../src/games/impostore/words.js';
import { chance } from '../src/random.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

const setup = (game, names = ['Ada', 'Leo', 'Vi', 'Zoe', 'Ugo']) => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = names.map(name => room.join(name));
  room.choose(people[0], [game]);
  room.changeSetting(people[0], game, 'ROUNDS', 2);
};
beforeEach(() => setup('impostore'));

const refused = run => assert.throws(run, GameError);
const view = (p, drafts = false) => room.view(p, drafts);
const phase = () => room.game.phase;
const player = id => people.find(p => p.id === id);
const begin = () => {
  room.start(people[0]);
  room.debugSkip();
};
const say = (text, done = true, p = player(room.game.turn)) => room.act(p, { type: 'turn', turn: room.game.turnNo, text, done });
const LETTERS = 'abcdefghilmnopqrstuvz';
const nonsense = () => `x${LETTERS[room.game.turnNo % 21]}x${LETTERS[Math.floor(room.game.turnNo / 21)]}`;
const see = () => people.forEach(p => phase() === 'ROLE' && room.act(p, { type: 'seen' }));
const sayAll = () => { while (phase() === 'TURN') say(nonsense()); };
/** Si va avanti finché tocca a uno di loro. */
const turnTo = list => { while (!list.some(p => p.id === room.game.turn)) say(nonsense()); };
const accuse = (p, target) => room.act(p, { type: 'accuse', player: target.id, ballot: room.game.ballots });
const bad = () => people.filter(p => room.game.impostors.includes(p.id));
const good = () => people.filter(p => !room.game.impostors.includes(p.id));
const alive = () => people.filter(p => room.game.alive().includes(p.id));
/** Tutti votano target, che vota qualcun altro. */
const allAccuse = target => alive().forEach(p => accuse(p, p === target ? alive().find(x => x !== target) : target));
const points = () => Object.fromEntries(room.game.standings().map(s => [s.id, s.points]));

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('gli impostori vedono solo l\'indizio, gli altri la parola, e nessuno sa chi è chi', () => {
  begin();
  const { word, hint } = room.game.secret;
  for (const p of people) {
    const { players, ...v } = view(p, true);
    const impostor = bad().includes(p);
    assert.deepEqual(v.role, { impostor, text: impostor ? hint : word });
    assert.ok(!JSON.stringify(v).includes(JSON.stringify(impostor ? word : hint)));
  }
  for (const other of view(good()[0]).players) assert.ok(!('impostor' in other));
});

test('quanti impostori e quanti giri dipende da quanti si è, e l\'host può cambiarli', () => {
  const check = (n, impostors, laps) => {
    setup('impostore', Array.from({ length: n }, (_, k) => `G${k}`));
    begin();
    assert.equal(room.game.impostors.length, impostors, `${n}`);
    see();
    assert.equal(room.game.queue.length + 1, n * laps, `${n}`);
  };
  check(3, 1, 2);
  check(6, 1, 2);
  check(7, 2, 2);
  check(12, 2, 2);
  check(13, 3, 2);
  check(17, 4, 2);
  check(20, 4, 2);
  setup('impostore');
  room.changeSetting(people[0], 'impostore', 'IMPOSTORS', 6);
  begin();
  assert.equal(room.game.impostors.length, 2, 'sempre meno degli innocenti');
});

test('una parola sola, mai ripetuta, e non la parola segreta', () => {
  begin();
  see();
  turnTo(good());
  for (const text of ['', 'due parole', '?!', 'x'.repeat(21), room.game.secret.word]) refused(() => say(text));
  refused(() => say('ciao', true, people.find(p => p.id !== room.game.turn)));
  refused(() => room.act(player(room.game.turn), { type: 'turn', turn: 99, text: 'tardi', done: true }));
  say('Caffè');
  refused(() => say('caffe'));
});

test('l\'impostore che scrive la parola segreta non viene avvisato', () => {
  begin();
  see();
  room.game.asked = WORDS.findIndex(w => w.word === 'bidet');
  turnTo(bad());
  say('bidet');
  assert.equal(room.game.said.at(-1).text, 'bidet');
});

test('allo scadere vale la bozza, se è valida; altrimenti il turno salta', () => {
  begin();
  see();
  say('bozza', false);
  assert.equal(view(player(room.game.turn), true).draft, 'bozza');
  assert.ok(!('draft' in view(people.find(p => p.id !== room.game.turn), true)));
  pass(31_200);
  assert.equal(room.game.said[0].text, 'bozza');
  pass(31_200);
  assert.equal(room.game.said[1].text, null);
});

test('trovato l\'impostore vincono gli innocenti, e lui può indovinare la parola', () => {
  begin();
  see();
  sayAll();
  const [impostor] = bad();
  allAccuse(impostor);
  assert.equal(phase(), 'VERDICT');
  assert.equal(view(people[0]).caught, true);
  pass(9200);
  assert.equal(phase(), 'GUESS');
  refused(() => room.act(good()[0], { type: 'guess', text: 'x', done: true }));
  room.act(impostor, { type: 'guess', text: room.game.secret.word, done: true });
  assert.equal(phase(), 'RESULT');
  const v = view(impostor);
  assert.deepEqual([v.winner, v.won, v.guesses[0].right, v.gain], ['innocents', false, true, 500]);
  for (const p of good()) assert.equal(points()[p.id], 1500);
});

test('con più parole ognuna vale meno', () => {
  room.changeSetting(people[0], 'impostore', 'ROUNDS', 4);
  begin();
  see();
  sayAll();
  const [impostor] = bad();
  allAccuse(impostor);
  pass(9200);
  assert.equal(view(impostor).guessPoints, 250);
  room.act(impostor, { type: 'guess', text: room.game.secret.word, done: true });
  assert.equal(view(impostor).gain, 250);
  for (const p of good()) assert.equal(points()[p.id], 750);
});

test('con due impostori un voto giusto vale la metà, perché si vota più volte', () => {
  room.addBots(people[0], 3);
  begin();
  assert.equal(room.game.impostors.length, 2);
  room.debugJump('VOTE');
  const [target] = room.game.impostors;
  const voters = room.game.order.filter(id => id !== target);
  for (const id of voters) room.game.votes[id] = target;
  const one = voters.find(id => !room.game.isImpostor(id));
  room.debugSkip();
  assert.equal(room.game.points[one], 250);
});

test('in pochi agli impostori bastano due innocenti eliminati', () => {
  begin();
  see();
  for (let k = 0; k < 2; k++) {
    sayAll();
    allAccuse(good().find(p => alive().includes(p)));
    pass(9200);
  }
  assert.equal(phase(), 'RESULT');
  assert.equal(view(bad()[0]).winner, 'impostors');
});

test('gli impostori vincono quando sono tanti quanti gli innocenti', () => {
  room.changeSetting(people[0], 'impostore', 'MISTAKES', 3);
  begin();
  see();
  for (let k = 0; k < 3; k++) {
    sayAll();
    allAccuse(good().find(p => alive().includes(p)));
    assert.equal(phase(), 'VERDICT');
    pass(9200);
    if (k < 2) assert.equal(room.game.queue.length + 1, alive().length, 'un giro solo');
  }
  assert.equal(phase(), 'RESULT');
  assert.equal(view(bad()[0]).winner, 'impostors');
  assert.equal(points()[bad()[0].id], 1500);
});

test('in tanti gli impostori vincono al terzo innocente eliminato', () => {
  setup('impostore', Array.from({ length: 12 }, (_, k) => `G${k}`));
  begin();
  see();
  for (let k = 0; k < 3; k++) {
    sayAll();
    allAccuse(good().find(p => alive().includes(p)));
    pass(9200);
  }
  assert.equal(phase(), 'RESULT');
  assert.equal(room.game.winner, 'impostors');
});

test('con due impostori la parola tentata dal primo resta segreta fino alla fine', () => {
  setup('impostore', Array.from({ length: 7 }, (_, k) => `G${k}`));
  begin();
  see();
  sayAll();
  const [first, second] = bad();
  allAccuse(first);
  pass(9200);
  room.act(first, { type: 'guess', text: room.game.secret.word, done: true });
  assert.equal(phase(), 'TURN');
  const { players, ...v } = view(second, true);
  assert.ok(!JSON.stringify(v).includes(JSON.stringify(room.game.secret.word)));
  assert.equal(v.hidden, 1);
  assert.equal(view(first).watching, true);
  sayAll();
  refused(() => accuse(first, second));
  allAccuse(second);
  assert.equal(phase(), 'VERDICT');
});

test('a pari merito si rivota tra i primi, poi decide la monetina', () => {
  begin();
  see();
  sayAll();
  const [a, b, c, d, e] = people;
  accuse(a, b);
  accuse(b, a);
  accuse(c, a);
  accuse(d, b);
  assert.equal(phase(), 'VOTE');
  accuse(e, c);
  assert.equal(room.game.runoff, true);
  assert.deepEqual([...room.game.candidates].sort(), [a.id, b.id].sort());
  refused(() => accuse(a, c));
  refused(() => accuse(a, a));
  accuse(a, b);
  accuse(b, a);
  accuse(c, a);
  accuse(d, b);
  pass(21_200);
  assert.equal(phase(), 'VERDICT');
  assert.equal(room.game.verdict.coin, true);
  assert.ok([a.id, b.id].includes(room.game.verdict.id));
});

test('mentre si vota nessuno vede i voti degli altri', () => {
  begin();
  see();
  sayAll();
  accuse(people[0], people[1]);
  const v = view(people[2]);
  assert.equal(v.myVote, null);
  assert.ok(!('tally' in v));
});

test('se l\'unico impostore esce vincono gli innocenti; chi è scollegato non blocca il turno', () => {
  begin();
  see();
  const gone = player(room.game.turn);
  pass(9000, people.filter(p => p !== gone));
  assert.notEqual(room.game.turn, gone.id);
  room.leave(bad()[0]);
  for (let k = 0; k < 3 && phase() !== 'RESULT'; k++) say(nonsense());
  assert.equal(phase(), 'RESULT');
  assert.equal(room.game.winner, 'innocents');
});

test('le parole non si ripetono, nemmeno giocando due volte di fila', () => {
  const seen = [];
  for (let k = 0; k < 2; k++) {
    begin();
    while (phase() !== 'FINAL') {
      if (phase() === 'ROLE') seen.push(room.game.asked);
      room.debugSkip();
    }
    room.lobby(people[0]);
  }
  assert.equal(seen.length, 4);
  assert.equal(new Set(seen).size, 4);
});

test('falso d\'autore: al massimo 3 tratti, che gli altri vedono mentre nascono', () => {
  setup('falso');
  begin();
  see();
  const painter = player(room.game.turn);
  const other = people.find(p => p !== painter);
  const draw = (count, done) => room.act(painter, {
    type: 'turn', turn: room.game.turnNo, done, strokes: Array.from({ length: count }, (_, k) => ({ c: 5, w: 1, p: [k, 0, 100, 5000] })),
  });
  refused(() => draw(0, true));
  refused(() => room.act(painter, { type: 'turn', turn: room.game.turnNo, done: true }));
  const before = room.version;
  draw(1, false);
  assert.ok(room.version > before);
  assert.deepEqual(view(other).live, [{ c: 0, w: 1, p: [0, 0, 100, 1000] }]);
  assert.ok(!('live' in view(painter)));
  assert.equal(view(painter, true).draft.length, 1);
  draw(5, true);
  const [mark] = view(other).marks;
  assert.equal(mark.name, painter.name);
  assert.equal(room.piece(mark.piece).strokes.length, 3);
  assert.deepEqual(view(people[0]).live ?? [], []);
});

test('falso d\'autore: alla fine c\'è la galleria', () => {
  setup('falso');
  begin();
  while (phase() !== 'FINAL') {
    room.debug({ type: 'autofill' });
    if (['VERDICT', 'RESULT'].includes(phase())) room.debugSkip();
  }
  const { gallery } = view(people[0]);
  assert.equal(gallery.length, 2);
  for (const { marks } of gallery) for (const m of marks) assert.ok(room.piece(m.piece));
});

test('falso d\'autore: i tratti di due stanze non hanno mai lo stesso id, perché i telefoni li tengono in memoria', () => {
  const pieces = () => {
    room = new Room('TEST', () => now, chance);
    people = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
    room.choose(people[0], ['falso']);
    begin();
    while (!room.game.pieces.size) room.debug({ type: 'autofill' });
    return [...room.game.pieces.keys()];
  };
  const first = pieces();
  assert.ok(pieces().every(id => !first.includes(id)));
});

for (const game of ['impostore', 'falso']) {
  test(`${game}: in venti con i bot si arriva da soli alla classifica, anche se qualcuno esce`, () => {
    setup(game);
    room.addBots(people[0], 15);
    begin();
    for (const p of people.slice(1)) room.leave(p);
    for (let k = 0; k < 500 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
    assert.equal(phase(), 'FINAL');
    assert.ok(room.game.standings().some(s => s.points > 0));
  });

  test(`${game}: la partita salvata riparte uguale a ogni passo`, () => {
    setup(game);
    begin();
    for (let k = 0; phase() !== 'FINAL'; k++) {
      assert.ok(k < 500);
      const before = people.map(p => view(p, true));
      const debug = room.debugView();
      const { pieces, drafts } = room.game;
      room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
      people = people.map(p => room.players.find(x => x.id === p.id));
      assert.deepEqual(people.map(p => view(p, true)), before);
      assert.deepEqual(room.debugView(), debug);
      room.debug({ type: 'autofill' });
      if (['VERDICT', 'RESULT'].includes(phase())) room.debugSkip();
    }
  });

  test(`${game}: dalla pagina di debug si arriva a ogni fase`, () => {
    setup(game);
    for (const target of ['ROLE', 'TURN', 'VOTE', 'VERDICT', 'RESULT', 'TURN', 'FINAL']) {
      room.debugJump(target);
      assert.equal(phase(), target);
    }
  });
}

test('parole simili alla segreta, e parole indovinate', () => {
  assert.ok(reveals('Pizzaiolo', 'pizza'));
  assert.ok(reveals('piramide', 'piramidi'));
  assert.ok(reveals('naso', 'nano da giardino') === false);
  assert.ok(reveals('giardino', 'nano da giardino'));
  assert.ok(!reveals('pasta', 'pasqua'));
  assert.ok(isSecret('la Moka', 'moka'));
  assert.ok(isSecret("l'ascensore", 'ascensore'));
  assert.ok(isSecret('asensore', 'ascensore'));
  assert.ok(isSecret('babbo-natale', 'babbo natale'));
  assert.ok(!isSecret('barba', 'barbie'));
  assert.ok(!isSecret('', 'moka'));
});

test('ogni parola segreta è unica, con un indizio che non la svela e parole pronte valide per i bot', () => {
  for (const list of [WORDS, DRAWN]) {
    assert.ok(list.length >= 200);
    assert.equal(new Set(list.map(w => w.word)).size, list.length);
    for (const { word, hint, clues = [] } of list) {
      assert.ok(hint && !reveals(hint, word), word);
      if (list === WORDS) assert.equal(new Set(clues).size, 4, word);
      assert.ok(!clues.includes(hint), word);
      for (const c of clues) assert.ok(/^[\p{L}]+$/u.test(c) && !reveals(c, word), `${word}: ${c}`);
    }
  }
});

test('il totale dei punti è lo stesso con qualunque durata', () => {
  for (const rounds of [1, 2, 3]) {
    setup('impostore');
    room.changeSetting(people[0], 'impostore', 'ROUNDS', rounds);
    begin();
    assert.ok(Math.abs(room.game.worth(2000) * rounds - 2000) <= 12.5 * rounds);
  }
});

test('gli errori possibili tengono conto della parità: in tre ne basta uno', () => {
  setup('impostore', ['Ada', 'Leo', 'Vi']);
  begin();
  assert.equal(view(people[0]).mistakesLeft, 1);
  see();
  sayAll();
  allAccuse(good()[0]);
  assert.equal(phase(), 'VERDICT');
  assert.equal(view(people[0]).mistakesLeft, 0);
  pass(10_000);
  assert.equal(phase(), 'RESULT');
  assert.equal(view(people[0]).winner, 'impostors');
});

test('la durata massima basta anche se si sbaglia fino in fondo e ogni voto finisce allo spareggio', () => {
  for (const n of [3, 4, 6, 8, 12]) {
    setup('impostore', Array.from({ length: n }, (_, k) => `G${k}`));
    const { max } = room.view(people[0], false).games.find(g => g.id === 'impostore').estimate;
    room.start(people[0]);
    let began = null;
    while (!room.game.over) {
      now += 500;
      for (const p of people) room.seen(p);
      room.tick();
      if (began === null && room.game.phase !== 'INTRO') began = now;
    }
    // Un po' di margine: l'orologio della prova scatta ogni mezzo secondo.
    assert.ok(now - began <= max * 1.05, `${n} giocatori: ${now - began} su ${max}`);
  }
});

test('più si è, più innocenti si possono eliminare prima di perdere', () => {
  const mistakes = n => {
    setup('impostore', Array.from({ length: n }, (_, k) => `G${k}`));
    begin();
    return room.game.settings.MISTAKES;
  };
  assert.deepEqual([3, 6, 7, 12, 13, 16, 17, 20].map(mistakes), [2, 2, 3, 3, 4, 4, 5, 5]);
});
