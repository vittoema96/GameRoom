import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GameError } from '../src/errors.js';
import { GAMES } from '../src/games/index.js';
import { MAX_PLAYERS, MAX_SCREENS, Room } from '../src/room.js';
import { seeded } from './seeded.js';

test('Il menu di un gioco sa se è il Gran Finale', () => {
  for (const [id, G] of Object.entries(GAMES)) {
    const { room, look } = stage();
    for (const name of ['Ada', 'Leo', 'Vi', 'Zoe']) room.join(name);
    if (G.INFO.closing) continue;
    room.choose(room.players[0], [id]);
    room.start(room.players[0]);
    assert.equal(look().intro.closing, false, id);
  }
});

function stage(seed = 1) {
  const room = new Room('TEST', () => 1_000_000, seeded(seed));
  const screen = room.watch();
  return { room, screen, look: () => room.screenView(screen) };
}

test('uno schermo non è un giocatore: non occupa posti, non conta e non è mai host', () => {
  const { room, look } = stage();
  assert.equal(look().host, null);
  assert.deepEqual(look().players, []);
  assert.equal(look().me, '');
  const ada = room.join('Ada');
  assert.equal(room.host, ada.id);
  room.addBots(ada, MAX_PLAYERS);
  assert.equal(look().players.length, MAX_PLAYERS);
  room.setVoting(ada, true);
  assert.equal(look().majority, 1);
  assert.ok(look().games.every(g => g.settings === undefined));
});

test('gli schermi hanno un massimo, e uno scollegato lascia il posto', () => {
  const { room, screen } = stage();
  const more = Array.from({ length: MAX_SCREENS - 1 }, () => room.watch());
  room.setWatching(new Set([screen, ...more].map(s => s.token)));
  assert.throws(() => room.watch(), GameError);
  room.setWatching(new Set(more.map(s => s.token)));
  const late = room.watch();
  assert.equal(room.screens.length, MAX_SCREENS);
  assert.equal(room.screenOf(screen.token), undefined);
  assert.equal(room.screenOf(late.token), late);
});

test('la musica esce da un solo schermo, e senza schermi torna ai telefoni', () => {
  const { room, screen } = stage();
  const ada = room.join('Ada');
  const other = room.watch();
  const speakers = () => [room.view(ada).speaker, room.screenView(screen).elsewhere, room.screenView(other).elsewhere];
  room.setWatching(new Set([screen.token, other.token]));
  assert.deepEqual(speakers(), [false, false, false], 'nessuno ha ancora il permesso del browser');
  room.setReady(other, true);
  assert.deepEqual(speakers(), [true, true, false]);
  room.setReady(screen, true);
  assert.deepEqual(speakers(), [true, false, true]);
  room.setWatching(new Set([other.token]));
  assert.deepEqual(speakers(), [true, true, false]);
  room.setWatching(new Set());
  assert.deepEqual(speakers(), [false, false, false]);
});

for (const [id, G] of Object.entries(GAMES)) {
  test(`${id}: lo schermo segue tutta la partita senza passare dalla vista di un giocatore`, () => {
    const { room, look } = stage(3);
    const ada = room.join('Ada');
    room.addBots(ada, 4);
    room.choose(ada, [G.INFO.closing ? 'stime' : id]);
    if (G.INFO.closing) room.setClosing(ada, [id]);
    room.start(ada);
    for (let steps = 0; room.game; steps++) {
      assert.ok(steps < 600);
      const { game } = room;
      game.phaseView = () => assert.fail('lo schermo non deve usare phaseView');
      const v = JSON.parse(JSON.stringify(look()));
      delete game.phaseView;
      assert.equal(v.phase, game.phase);
      assert.ok(!('throwing' in v) && !('seen' in v) && !('role' in v));
      if (G.BLIND.includes(v.phase) && room.playing === id) {
        assert.equal(v.remainingMs, undefined);
        assert.ok(v.players.every(p => !p.done));
      }
      if (game.over) { room.debugSkip(); continue; }
      const { version } = room;
      game.debugAutofill();
      if (!G.BLIND.includes(game.phase)) look();
      if (room.version === version) room.debugSkip();
    }
  });
}

test('la parola segreta non arriva mai allo schermo', () => {
  for (const id of ['impostore', 'falso']) {
    const { room, look } = stage(5);
    const ada = room.join('Ada');
    room.addBots(ada, 4);
    room.choose(ada, [id]);
    room.start(ada);
    room.debugJump('ROLE');
    const { word, hint } = room.game.secret;
    while (!['RESULT', 'FINAL'].includes(room.game.phase)) {
      const text = JSON.stringify(look());
      assert.ok(!text.includes(JSON.stringify(word)) && !text.includes(JSON.stringify(hint)), `${id}, ${room.game.phase}`);
      room.debugSkip();
    }
  }
});

test('il saluto degli schermi è lo stesso testo a cui risponde Cloudflare', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.match(read('../src/worker.js'), /'\{"t":"look"\}'/);
  assert.match(read('../public/net.js'), /\{ t: this\.#session\.screen \? 'look' : 'ping' \}/);
});

test('Bugiardo: prima della rivelazione lo schermo ha la frase e le risposte, mai quale è vera o di chi sono', () => {
  const { room, look } = stage(7);
  const ada = room.join('Ada');
  room.addBots(ada, 5);
  room.choose(ada, ['bugiardo']);
  room.start(ada);
  const seen = new Set();
  for (let steps = 0; !room.game.over; steps++) {
    assert.ok(steps < 600);
    const v = look();
    const { game } = room;
    if (v.phase === 'WRITE') {
      assert.ok(v.text.includes('___') && !('options' in v));
      assert.ok(!JSON.stringify(v).includes(JSON.stringify(game.fact.answer)));
    }
    if (v.phase === 'VOTE') assert.ok(v.options.length > 1 && v.options.every(o => typeof o === 'string') && !('board' in v));
    if (['WRITE', 'VOTE'].includes(v.phase)) assert.equal(v.about, game.fact.spoiler ? null : game.fact.about);
    if (v.phase === 'REVEAL') {
      const shown = new Set(game.reveals.slice(0, game.step + 1).flat());
      v.board.forEach((row, k) => assert.equal('truth' in row, shown.has(k) || v.last));
    }
    seen.add(v.phase);
    const { version } = room;
    room.game.debugAutofill();
    if (room.version === version) room.debugSkip();
  }
  assert.ok(['WRITE', 'VOTE', 'REVEAL'].every(p => seen.has(p)));
});

test('T-KO: di chi sono le magliette lo schermo lo sa solo quando la sfida è decisa', () => {
  const { room, look } = stage(8);
  const ada = room.join('Ada');
  room.addBots(ada, 5);
  room.choose(ada, ['tko']);
  room.start(ada);
  const seen = new Set();
  for (let steps = 0; !room.game.over; steps++) {
    assert.ok(steps < 900);
    const v = look();
    if (v.phase === 'DRAW' || v.phase === 'SLOGANS') assert.ok(!('match' in v) && !('myDrawings' in v));
    if (v.match) assert.equal(/"(maker|author)"/.test(JSON.stringify(v.match)), v.phase === 'RESULT');
    seen.add(v.phase);
    const { version } = room;
    room.game.debugAutofill();
    if (room.version === version) room.debugSkip();
  }
  assert.ok(['DRAW', 'SLOGANS', 'LOOK', 'VOTE', 'RESULT', 'BREAK'].every(p => seen.has(p)));
});

test('Carte Cattive, Stime e Più o Meno: lo schermo non sa prima degli altri di chi è una carta o qual è la risposta', () => {
  const play = (id, check) => {
    const { room, look } = stage(11);
    const ada = room.join('Ada');
    room.addBots(ada, 4);
    room.choose(ada, [id]);
    room.start(ada);
    const seen = new Set();
    for (let steps = 0; !room.game.over; steps++) {
      assert.ok(steps < 600);
      const { game, version } = room;
      const v = look();
      seen.add(v.phase);
      check(v, game);
      game.debugAutofill();
      if (room.game === game && !game.over) check(look(), game);
      if (room.version === version) room.debugSkip();
    }
    return [...seen];
  };
  const has = (v, ...keys) => keys.filter(key => key in v);

  assert.ok(play('cattive', v => {
    if (!['PICK', 'SHOW', 'VOTE'].includes(v.phase)) return;
    assert.deepEqual(has(v, 'hand', 'draft', 'mine', 'myVote', 'board', 'winners'), []);
    if (v.phase !== 'PICK') assert.ok(v.cards.every(c => typeof c === 'string'));
  }).includes('VOTE'));
  assert.ok(play('stime', v => {
    if (v.phase === 'GUESS') assert.deepEqual(has(v, 'answer', 'url', 'draft', 'results'), []);
    if (v.phase === 'RESULT') assert.ok(v.results.every(r => !('mine' in r)));
  }).includes('RESULT'));
  assert.ok(play('piuomeno', v => {
    if (v.phase === 'PICK') assert.deepEqual(has(v, 'answer', 'pick', 'draft', 'url'), []);
    if (v.phase === 'GUESS') assert.deepEqual(has(v, 'answer', 'myBet', 'bets', 'url'), []);
  }).includes('GUESS'));
});

/** Una partita intera: check(vista, gioco) a ogni passo, prima e dopo che i giocatori hanno fatto la loro mossa. Restituisce le fasi viste. */
function follow(id, check, seed = 13) {
  const { room, look } = stage(seed);
  const ada = room.join('Ada');
  room.addBots(ada, 5);
  const closing = GAMES[id].INFO.closing;
  room.choose(ada, [closing ? 'stime' : id]);
  if (closing) room.setClosing(ada, [id]);
  room.start(ada);
  const seen = new Set();
  // Dopo un Gran Finale c'è subito la classifica totale.
  for (let steps = 0; room.game && (room.playing !== id || !room.game.over); steps++) {
    assert.ok(steps < 900);
    const { game, version } = room;
    if (room.playing === id) { const v = look(); seen.add(v.phase); check(v, game); }
    if (game.over) { room.debugSkip(); continue; }
    game.debugAutofill();
    if (room.playing === id && room.game === game && !game.over) check(look(), game);
    if (room.version === version) room.debugSkip();
  }
  return seen;
}
const without = (v, ...keys) => assert.deepEqual(keys.filter(key => key in v), [], v.phase);

test('Impostore e Falso d\'Autore: lo schermo non sa chi sono gli impostori, chi ha votato chi, né cosa tenta chi è stato scoperto', () => {
  for (const id of ['impostore', 'falso']) {
    const check = (v, game) => {
      without(v, 'role', 'mine', 'myVote', 'draft', 'watching', 'won', 'gain');
      if (v.phase === 'RESULT' || v.phase === 'INTRO' || game.over) return;
      without(v, 'culprits', 'word', 'hint', 'guesses', 'winner');
      // Di chi è uscito si sa già che cos'era.
      assert.deepEqual(v.out.map(o => o.name), game.out.map(p => game.nameOf(p)));
      if (v.phase === 'VOTE' || v.phase === 'TURN' || v.phase === 'ROLE') without(v, 'tally', 'caught', 'name');
      if (v.phase === 'VOTE') assert.ok(v.candidates.every(c => Object.keys(c).join() === 'id,name'));
    };
    // Non in tutte le partite si scopre un impostore.
    const seen = new Set([13, 14, 15, 16].flatMap(seed => [...follow(id, check, seed)]));
    assert.ok(['ROLE', 'TURN', 'VOTE', 'VERDICT', 'GUESS', 'RESULT'].every(p => seen.has(p)), id);
  }
});

test('Sfumature, Cinquina, Sperduti, Una Stella e Al Secondo: lo schermo non ha la risposta né le mosse prima del risultato', () => {
  assert.ok(follow('sfumature', v => {
    without(v, 'mine', 'myPins', 'draft');
    if (v.phase === 'WRITE') without(v, 'options', 'word', 'author');
    if (v.phase !== 'RESULT') without(v, 'cell', 'others', 'results');
  }).has('HINT'));
  assert.ok(follow('cinquina', (v, game) => {
    if (v.phase !== 'GUESS') return;
    without(v, 'word', 'rows', 'solved', 'others', 'results');
    assert.ok(v.used.every(u => Object.keys(u).join() === 'name,tries'));
    assert.ok(!JSON.stringify(v).includes(game.word));
  }).has('GUESS'));
  assert.ok(follow('sperduti', v => {
    if (v.phase !== 'GUESS') return;
    without(v, 'results', 'missing', 'draft');
    assert.deepEqual(Object.keys(v.spot), ['pano', 'lat', 'lng', 'see']);
  }).has('GUESS'));
  assert.ok(follow('stella', v => { if (v.phase === 'GUESS') without(v, 'right', 'voters', 'order', 'about', 'url', 'myVote'); }).has('GUESS'));
  assert.ok(follow('secondo', v => {
    if (v.phase !== 'PLAY') return;
    without(v, 'stopped', 'results', 'missing', 'leadMs', 'visibleMs', 'remainingMs', 'totalMs');
    assert.ok(v.players.every(p => !p.done));
  }).has('PLAY'));
});

test('Gran Finali: lo schermo non svela mai la classifica della serata, e alla fine c\'è com\'è andata a tutti', () => {
  for (const id of ['ruota', 'lastre', 'lumache', 'tasca']) {
    const last = {};
    follow(id, v => {
      if (v.phase !== 'TOTAL') without(v, 'totals', 'points', 'standings');
      if (v.phase === 'BET' || v.phase === 'NIGHT') {
        without(v, 'bet', 'bets', 'snail', 'plan', 'cap', 'results', 'houses');
      }
      if (v.phase === 'JUMP') without(v, 'choice');
      if (v.phase === 'PLACE') without(v, 'turn', 'results');
      last[v.phase] = v;
    });
    const end = last.SPIN ?? last.END ?? last.RACE ?? last.DAWN;
    assert.ok(Array.isArray(end.results ?? end.houses), id);
  }
});

test('I punti di tutti e il posto restano segreti fino alla classifica del gioco', () => {
  for (const [id, G] of Object.entries(GAMES)) {
    if (G.INFO.closing) continue;
    const { room, look } = stage();
    const people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
    room.choose(people[0], [id]);
    room.start(people[0]);
    for (let steps = 0; !room.game.over && steps < 400; steps++) {
      for (const v of [look(), room.view(people[1], false)]) assert.ok(!('ranking' in v) && !('standings' in v), `${id} ${v.phase}`);
      const { version } = room;
      room.game.debugAutofill();
      if (room.version === version) room.debugSkip();
    }
    assert.ok(look().standings, id);
  }
});
