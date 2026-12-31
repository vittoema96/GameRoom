import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { guessed, same } from '../src/games/bugiardo/answers.js';
import { FACTS } from '../src/games/bugiardo/facts.js';
import { MAX_LENGTH } from '../src/games/bugiardo/game.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

function reset() {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['bugiardo']);
  room.changeSetting(people[0], 'bugiardo', 'ROUNDS', 7);
}

beforeEach(reset);

const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const begin = () => {
  room.start(people[0]);
  room.debugSkip();
};
const lie = (p, text, done = true) => room.act(p, { type: 'lie', round: room.game.round, text, done });
const vote = (p, option) => room.act(p, { type: 'vote', round: room.game.round, option });
const find = text => room.game.options.findIndex(o => o.text === text);
const truth = () => room.game.options.findIndex(o => o.truth);
const LIES = ['xilofono', 'quaderno', 'zabaione', 'fluviale'];
const lieAll = (lies = LIES) => people.forEach((p, k) => lie(p, lies[k]));

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('le risposte si confrontano senza badare ad articoli, accenti, desinenze e refusi', () => {
  assert.ok(same('una rana', 'Le rane!'));
  assert.ok(same('più caffè', 'piu caffe'));
  assert.ok(same('il coccodrillo', 'un cocodrillo'));
  assert.ok(!same('un gatto', 'un gatto morto'));
  assert.ok(!same('il cane', 'la canna'));
  assert.ok(!same('sale', 'sole'));
});

test('ha indovinato anche chi ci va molto vicino, ma non chi prende solo un dettaglio', () => {
  assert.ok(guessed('ragno', 'un ragno morto'));
  assert.ok(guessed('una rana verde', 'una rana'));
  assert.ok(!guessed('un morto', 'un ragno morto'));
  assert.ok(!guessed('un topo', 'un ragno morto'));
  assert.ok(!guessed('scrivendo', 'scrivendo inviti a mano'));
});

test('nessuna bugia di riserva si confonde con la verità o con un\'altra bugia', () => {
  for (const { id, answer, decoys } of FACTS) {
    decoys.forEach((d, k) => {
      assert.ok(!guessed(d, answer), `${id}: ${d}`);
      assert.ok(!decoys.slice(k + 1).some(x => same(x, d)), `${id}: ${d}`);
    });
  }
});

test('600 punti a chi trova la verità, 250 a chi inganna per ogni persona', () => {
  begin();
  lieAll();
  assert.equal(phase(), 'VOTE');
  assert.equal(room.game.options.length, 5);
  vote(people[0], truth());
  vote(people[1], find(LIES[0]));
  vote(people[2], find(LIES[0]));
  vote(people[3], find(LIES[1]));
  assert.equal(phase(), 'REVEAL');
  assert.deepEqual(room.game.standings().map(s => s.points), [1100, 250, 0, 0]);
});

test('una bugia dà punti al massimo per 2 persone ingannate, e con più frasi tutto vale meno', () => {
  room.changeSetting(people[0], 'bugiardo', 'ROUNDS', 14);
  begin();
  lieAll();
  vote(people[0], truth());
  people.slice(1).forEach(p => vote(p, find(LIES[0])));
  assert.deepEqual(room.game.standings().map(s => s.points), [300 + 2 * 130, 0, 0, 0]);
});

test('si svelano solo le bugie scelte, dalla meno creduta, poi la verità con la fonte', () => {
  begin();
  lieAll();
  vote(people[0], find(LIES[1]));
  vote(people[1], find(LIES[0]));
  vote(people[2], find(LIES[0]));
  vote(people[3], truth());
  const told = () => {
    const v = view(people[0]);
    return { ...v, row: v.board[v.current[0]], open: v.board.filter(r => r.voters).map(r => r.text) };
  };
  let v = told();
  assert.deepEqual(v.row, { text: LIES[1], mine: false, truth: false, voters: ['Ada'], authors: ['Leo'], points: 250 });
  assert.deepEqual(v.open, [LIES[1]]);
  assert.ok(!('url' in v));
  pass(6200);
  v = told();
  assert.deepEqual(v.row, { text: LIES[0], mine: true, truth: false, voters: ['Leo', 'Vi'], authors: ['Ada'], points: 500 });
  assert.equal(v.open.length, 2, 'quella di prima resta svelata');
  pass(6200);
  v = told();
  assert.deepEqual(v.row, { text: room.game.fact.answer, mine: false, truth: true, voters: ['Zoe'], authors: [], points: 600 });
  assert.equal(v.open.length, 5, 'con la verità si scoprono anche le bugie non credute');
  assert.deepEqual([v.gain, v.url], [500, room.game.fact.url]);
  pass(12_200);
  assert.equal(phase(), 'WRITE');
  assert.equal(room.game.round, 2);
});

test('le bugie scelte da una persona sola si svelano insieme, ma solo quando sono tante', () => {
  const lies = [...LIES, 'tamburo', 'cocomero', 'ginocchio', 'pinguino'];
  const steps = fooled => {
    reset();
    while (people.length <= fooled) people.push(room.join(`G${people.length}`));
    begin();
    lieAll(lies);
    // Ognuno sceglie la bugia del vicino, l'ultimo una che è già stata scelta.
    people.forEach((p, k) => vote(p, find(lies[k < fooled ? (k + 1) % fooled : 0])));
    return room.game.reveals.map(group => group.length);
  };
  assert.deepEqual(steps(6), [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(steps(7), [6, 1, 1]);
  const v = view(people[0]);
  assert.equal(v.board.filter(r => r.voters).length, 6);
  assert.equal(v.totalMs, 12_000);
  assert.ok(!('url' in v));
});

test('chi scrive la verità viene avvisato, solo lui, e deve scrivere altro prima di votare come tutti', () => {
  begin();
  const [ada, leo] = people;
  lie(ada, room.game.fact.answer);
  assert.equal(view(ada).right, 1);
  assert.equal(view(leo).right, 0);
  assert.equal(ada.game.done, false);
  assert.equal(room.view(ada, true).draft, '');
  lie(ada, room.game.fact.answer);
  assert.equal(view(ada).right, 2);
  lieAll();
  vote(ada, truth());
  people.slice(1).forEach(p => vote(p, truth()));
  assert.equal(room.game.points[ada.id], 600);
});

test('la stessa bugia compare una volta e dà punti pieni a tutti e due', () => {
  begin();
  lieAll(['un xilofono', 'gli xilofoni', LIES[2], LIES[3]]);
  const shared = room.game.options.findIndex(o => o.authors.length === 2);
  assert.ok(shared >= 0);
  refused(() => vote(people[0], shared));
  refused(() => vote(people[1], shared));
  vote(people[0], truth());
  vote(people[1], truth());
  vote(people[2], shared);
  vote(people[3], shared);
  assert.deepEqual(room.game.standings().map(s => s.points), [1100, 1100, 0, 0]);
});

test('le bugie di riserva arrivano a 5 risposte e non danno punti', () => {
  begin();
  pass(61_200);
  assert.equal(phase(), 'VOTE');
  assert.equal(room.game.options.length, 5);
  assert.equal(new Set(view(people[0]).options).size, 5);
  const reserve = room.game.options.findIndex(o => !o.truth);
  people.forEach(p => vote(p, reserve));
  assert.deepEqual(view(people[0]).board[reserve].authors, []);
  assert.deepEqual(room.game.standings().map(s => s.points), [0, 0, 0, 0]);
});

test('in tanti si vedono tutte le risposte', () => {
  const lies = [...'abcdefghilmnopqrstuv'].map(c => c.repeat(6));
  for (let k = 4; k < 20; k++) people.push(room.join(`G${k}`));
  begin();
  lieAll(lies);
  assert.equal(view(people[0]).options.length, 21);
});

test('allo scadere vale la bozza, ma non se è la verità', () => {
  begin();
  const before = room.version;
  lie(people[0], LIES[0], false);
  lie(people[1], room.game.fact.answer, false);
  assert.equal(room.version, before, 'una bozza non manda niente a nessuno');
  assert.equal(view(people[1]).right, 0);
  assert.equal(room.view(people[0], true).draft, LIES[0]);
  pass(61_200);
  assert.deepEqual(room.game.options[find(LIES[0])].authors, [people[0].id]);
  assert.deepEqual(room.game.options[truth()].authors, []);
});

test('testi e scelte non validi sono rifiutati', () => {
  begin();
  refused(() => lie(people[0], '  '));
  refused(() => lie(people[0], '?!'));
  refused(() => lie(people[0], 'x'.repeat(MAX_LENGTH + 1)));
  refused(() => vote(people[0], 0));
  refused(() => room.act(people[0], { type: 'lie', round: 9, text: 'tardi', done: true }));
  lieAll();
  refused(() => vote(people[0], 99));
  refused(() => vote(people[0], -1));
  refused(() => vote(people[0], find(LIES[0])));
});

test('mentre si scrive e si sceglie nessuno vede verità, autori o voti degli altri', () => {
  begin();
  const secret = p => {
    const { players, colors, ...v } = room.view(p, true);
    return JSON.stringify(v);
  };
  lie(people[0], LIES[0]);
  assert.ok(!secret(people[1]).includes(LIES[0]));
  assert.ok(!secret(people[1]).includes(JSON.stringify(room.game.fact.answer)));
  lieAll();
  vote(people[0], find(LIES[1]));
  const v = view(people[2]);
  assert.equal(v.myVote, null);
  assert.equal(v.mine, find(LIES[2]));
  for (const key of ['authors', 'truth', 'voters', 'url']) assert.ok(!(key in v), key);
});

test('una fonte che farebbe capire la risposta si vede solo alla fine', () => {
  begin();
  room.game.asked = [FACTS.findIndex(f => f.spoiler)];
  assert.equal(view(people[0]).about, null);
  lieAll();
  assert.equal(view(people[0]).about, null);
  people.forEach(p => vote(p, truth()));
  assert.equal(view(people[0]).about, room.game.fact.about);
});

test('le frasi non si ripetono, nemmeno giocando due volte di fila, e alla fine ci sono tutte le fonti', () => {
  begin();
  const seen = [];
  const play = () => {
    while (phase() !== 'FINAL') room.debugSkip();
    seen.push(...room.game.asked);
    assert.deepEqual(view(people[0]).facts.map(f => f.url), room.game.asked.map(k => FACTS[k].url));
  };
  play();
  room.lobby(people[0]);
  begin();
  play();
  assert.equal(seen.length, 14);
  assert.equal(new Set(seen).size, 14);
});

test('in venti con i bot si arriva da soli alla classifica, anche se qualcuno esce', () => {
  room.addBots(people[0], 16);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 200 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.equal(room.game.asked.length, 7);
  assert.ok(room.game.standings().some(s => s.points > 0));
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin();
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 200);
    const before = people.map(p => room.view(p, true));
    const debug = room.debugView();
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    assert.deepEqual(room.debugView(), debug);
    room.debug({ type: 'autofill' });
    if (phase() === 'REVEAL') room.debugSkip();
  }
});

test('dalla pagina di debug si arriva a ogni fase', () => {
  for (const target of ['WRITE', 'VOTE', 'REVEAL', 'VOTE', 'WRITE', 'FINAL']) {
    room.debugJump(target);
    assert.equal(phase(), target);
  }
});

test('ogni curiosità è completa, con uno spazio vuoto e una fonte', () => {
  for (const f of FACTS) {
    assert.ok(f.topic && f.about && f.answer && f.url.startsWith('https://'), f.text);
    assert.equal(f.text.split('___').length, 2, f.text);
    assert.equal(f.decoys.length, 4, f.text);
  }
  assert.ok(FACTS.length >= 200);
  for (const key of ['id', 'text']) assert.equal(new Set(FACTS.map(f => f[key])).size, FACTS.length, key);
});

test('da 8 persone in su ci sono 45 secondi per scegliere', () => {
  const seconds = () => room.view(room.players[0], false).games.find(g => g.id === 'bugiardo').settings.find(s => s.key === 'VOTE_SECONDS').value;
  room = new Room('TEST', () => now, seeded(7));
  const host = room.join('Ada');
  room.addBots(host, 6);
  assert.equal(seconds(), 30);
  room.addBots(host, 1);
  assert.equal(seconds(), 45);
  room.choose(host, ['bugiardo']);
  room.start(host);
  assert.equal(room.game.settings.VOTE_SECONDS, 45);
});
