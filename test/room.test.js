import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GameError } from '../src/errors.js';
import { Game } from '../src/game.js';
import { MAX_PLAYERS, Room } from '../src/room.js';
import { setting } from '../src/settings.js';
import { seeded } from './seeded.js';

/** Il gioco più piccolo possibile: tutti premono, poi si vede quanti hanno premuto. */
class Press extends Game {
  static INFO = { name: 'Premi', tagline: 'Premi il pulsante', minPlayers: 2 };
  static SETTINGS = { SECONDS: setting('Tempi', 'Per premere', 's', 5, 10, 5, 60) };
  static PHASES = [['PRESS', 'Premi'], ['FINAL', 'Finale']];
  static TOGETHER = ['PRESS'];

  constructor(room, settings) {
    super(room, settings);
    this.pressed = [];
  }

  start() { this.enter('PRESS', this.settings.SECONDS * 1000); }
  advance() { this.finish(); }
  autofill(p) { this.pressed.push(p.id); }

  play(p, body) {
    if (body.type !== 'press') return false;
    this.requirePhase('PRESS');
    this.pressed.push(p.id);
    this.setDone(p, true);
  }

  phaseView() { return { pressed: this.pressed.length }; }
}

class Trio extends Press {
  static INFO = { ...Press.INFO, name: 'Trio', minPlayers: 3 };
}

const GAMES = { press: Press, trio: Trio, solo: class extends Press { static INFO = { ...Press.INFO, name: 'Solo' }; } };

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(1), GAMES);
  people = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
});

const view = () => room.view(people[0], false);
const refused = run => assert.throws(run, GameError);
/** Avvia e chiude la presentazione del gioco. */
function start(by) {
  room.start(by);
  room.debugSkip();
}

function next(by, from) {
  room.nextGame(by, from);
  if (room.game) room.debugSkip();
}

const pressAll = () => { for (const p of [...room.players]) room.act(p, { type: 'press' }); };

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test("solo l'host sceglie i giochi e l'ordine", () => {
  assert.deepEqual(room.playlist, [], 'nessun gioco è già scelto');
  refused(() => room.choose(people[1], ['trio']));
  refused(() => room.choose(people[0], ['press', 'press']));
  refused(() => room.choose(people[0], ['x']));
  assert.match(view().problem, /almeno un gioco/);
  refused(() => room.start(people[0]));
  room.choose(people[0], ['solo', 'press']);
  start(people[0]);
  assert.equal(view().game, 'solo');
  refused(() => room.choose(people[0], ['press']));
});

test("i giochi si fanno in ordine, avviati dall'host, poi si torna in lobby", () => {
  room.choose(people[0], ['trio', 'press']);
  room.changeSetting(people[0], 'press', 'SECONDS', 30);
  start(people[0]);
  assert.equal(view().totalMs, 10_000);
  refused(() => room.nextGame(people[0], 0));
  pressAll();
  assert.equal(view().phase, 'FINAL');
  pass(60_000);
  assert.equal(view().game, 'trio', "senza l'host non si va avanti");
  refused(() => room.nextGame(people[1], 0));
  next(people[0], 0);
  assert.equal(view().game, 'press');
  assert.equal(view().pressed, 0);
  assert.equal(view().totalMs, 30_000, 'ogni gioco ha le sue impostazioni');
  refused(() => room.nextGame(people[0], 0));
  pressAll();
  next(people[0], 1);
  assert.equal(view().phase, 'LOBBY');
  assert.deepEqual(room.playlist, ['trio', 'press'], 'la scaletta resta per la serata dopo');
  start(people[0]);
  assert.equal(view().game, 'trio');
});

test("l'host può fermarsi tra un gioco e l'altro", () => {
  room.choose(people[0], ['press', 'trio']);
  start(people[0]);
  refused(() => room.lobby(people[0]));
  pressAll();
  refused(() => room.lobby(people[1]));
  room.lobby(people[0]);
  assert.equal(room.game, null);
});

test('ogni gioco controlla in quanti si può giocare', () => {
  room.choose(people[0], ['press', 'trio']);
  room.leave(people.pop());
  assert.match(view().problem, /almeno 3 giocatori/);
  refused(() => room.start(people[0]));
  room.addBots(people[0], 40);
  assert.equal(view().problem, null);
  assert.equal(new Set(room.players.map(p => room.colors[p.id])).size, MAX_PLAYERS, 'nessun colore ripetuto');
});

test('chi esce durante un gioco non passa al successivo, e se si è in pochi si torna in lobby', () => {
  room.choose(people[0], ['press', 'trio']);
  start(people[0]);
  const [gone] = people.splice(1, 1);
  room.leave(gone);
  assert.equal(room.players.length, 3);
  pressAll();
  next(people[0], 0);
  assert.equal(room.game, null);
  assert.equal(room.players.length, 2);
});

test("in lobby si può uscire dal browser per mandare l'invito senza perdere la stanza", () => {
  const [ada, leo, vi] = people;
  pass(60_000, [leo, vi]);
  assert.equal(room.host, ada.id);
  pass(70_000, [leo, vi]);
  assert.equal(room.host, leo.id, "dopo due minuti l'host passa a un altro");
  room.seen(ada);
  assert.equal(view().players.length, 3);
  pass(11 * 60_000, [leo, vi]);
  refused(() => room.auth(ada.token));
});

test('chi ha il telefono bloccato a fine partita torna in lobby con gli altri', () => {
  room.choose(people[0], ['press']);
  start(people[0]);
  pressAll();
  pass(15_000, people.slice(0, 2));
  room.lobby(people[0]);
  room.seen(room.auth(people[2].token));
  assert.equal(view().players.length, 3);
});

/** Come Press, ma chi preme prima fa più punti, e ricorda quante volte ci si è giocato. */
class Points extends Press {
  static INFO = { ...Press.INFO, name: 'Punti' };
  start() {
    super.start();
    this.memory.times = (this.memory.times ?? 0) + 1;
  }
  standings() { return this.players.map(p => ({ id: p.id, points: Math.max(0, 40 - 10 * this.pressed.indexOf(p.id)) })); }
}

test('dopo almeno due giochi a punti si vede la classifica totale', () => {
  const games = { a: Points, b: class extends Points { standings() { return super.standings().map(s => ({ ...s, points: s.points * 100 })); } }, press: Press };
  const clock = () => now;
  room = new Room('TEST', clock, seeded(1), games);
  const [ada, leo, vi] = people = ['Ada', 'Leo', 'Vi'].map(name => room.join(name));
  const play = order => order.forEach(p => room.act(p, { type: 'press' }));
  room.choose(ada, ['a', 'press', 'b']);
  start(ada);
  play([ada, leo, vi]);
  assert.deepEqual(view().standings.map(s => [s.name, s.points]), [['Ada', 40], ['Leo', 30], ['Vi', 20]]);
  assert.equal(view().total, false);
  next(ada, 0);
  pressAll();
  assert.equal(view().standings, null);
  next(ada, 1);
  play([leo, vi, ada]);
  assert.equal(view().total, true);
  next(ada, 2);
  assert.equal(view().phase, 'TOTAL');
  assert.deepEqual(view().games, ['Punti', 'Punti']);
  assert.deepEqual(view().ids, ['a', 'b'], 'per le copertine accanto ai punti');
  assert.deepEqual(view().rows.map(r => [r.name, r.points, r.each]), [['Leo', 4030, [30, 4000]], ['Vi', 3020, [20, 3000]], ['Ada', 2040, [40, 2000]]]);
  assert.deepEqual(view().rows.map(r => r.won), [['b'], [], ['a']], 'chi ha vinto quale gioco');
  assert.equal(view().sinceMs, 0);
  now += 3000;
  assert.equal(view().sinceMs, 3000, 'chi rientra riprende la rivelazione da dove sono gli altri');
  refused(() => room.start(ada));
  refused(() => room.choose(ada, ['a']));
  refused(() => room.lobby(leo));
  const saved = Room.load(JSON.parse(JSON.stringify(room)), [], [], clock, seeded(1), games);
  assert.deepEqual(saved.view(saved.players[0], false), view());
  room.lobby(ada);
  assert.equal(view().phase, 'LOBBY');
  room.choose(ada, ['a']);
  start(ada);
  assert.equal(room.memory.times, 2, 'la memoria di un gioco resta');
  pressAll();
  next(ada, 0);
  assert.equal(view().phase, 'LOBBY', 'con un gioco solo basta la sua classifica');
});

test('ogni gioco si presenta prima di cominciare', () => {
  room.choose(people[0], ['press']);
  room.start(people[0]);
  assert.equal(view().phase, 'INTRO');
  assert.equal(view().totalMs, 60_000);
  refused(() => room.act(people[0], { type: 'press' }));
  for (const p of people) room.act(p, { type: 'ready', next: 'START', done: true });
  assert.equal(view().phase, 'PRESS');
  pressAll();
  room.lobby(people[0]);
  room.start(people[0]);
  room = Room.load(JSON.parse(JSON.stringify(room)), [], [], () => now, seeded(1), GAMES);
  pass(60_200, room.players);
  assert.equal(view().phase, 'PRESS', 'senza tutti i pronti decide il tempo');
});

test('con la votazione si giocano i giochi che vuole più della metà, dal più votato', () => {
  const [ada, leo, vi] = people;
  const games = () => view().playlist.map(g => g.id);
  const ballot = (p, ...ids) => room.act(p, { type: 'ballot', games: ids });
  room.act(ada, { type: 'voting', on: true });
  const zoe = room.join('Zoe Quarta');
  const ugo = room.join('Ugo Quinto');
  room.addBots(ada, 3);
  assert.equal(view().majority, 3, 'i bot non contano');
  ballot(ada, 'press', 'solo');
  ballot(leo, 'press', 'solo');
  assert.deepEqual(games(), ['press', 'solo'], 'nessuno ha la maggioranza: i più votati');
  ballot(vi, 'solo');
  assert.deepEqual(games(), ['solo']);
  ballot(zoe, 'press', 'solo', 'trio');
  assert.deepEqual(games(), ['solo', 'press'], '4 voti e 3 voti su 5');
  room.leave(ugo);
  assert.equal(view().majority, 3, 'metà esatta non basta');
  room.join('Pia');
  room.join('Teo');
  assert.deepEqual([view().majority, games()], [4, ['solo']], 'chi entra alza la maggioranza');
});

test('con la votazione, senza una maggioranza si giocano i più votati, e a pari merito tutti', () => {
  const [ada, leo, vi] = people;
  const games = () => view().playlist.map(g => g.id);
  const ballot = (p, ...ids) => room.act(p, { type: 'ballot', games: ids });
  refused(() => ballot(leo, 'press'));
  refused(() => room.setVoting(leo, true));
  room.act(ada, { type: 'voting', on: true });
  assert.deepEqual(games(), []);
  assert.match(view().problem, /Votate/);
  refused(() => room.choose(ada, ['press']));
  refused(() => ballot(leo, 'x'));
  ballot(leo, 'solo', 'press', 'trio');
  assert.deepEqual(games(), ['press', 'trio', 'solo']);
  ballot(vi, 'solo');
  assert.deepEqual(games(), ['solo']);
  ballot(ada, 'press');
  assert.deepEqual(games(), ['press', 'solo'], 'pari merito');
  assert.deepEqual(view().games.map(g => g.voters), [[ada.id, leo.id], [leo.id], [leo.id, vi.id]]);
  ballot(leo);
  room.leave(people.pop());
  assert.deepEqual(games(), ['press'], 'chi esce porta via il suo voto');
  start(ada);
  assert.equal(view().game, 'press');
  refused(() => ballot(leo, 'solo'));
  pressAll();
  room.lobby(ada);
  assert.equal(view().voting, true);
  assert.deepEqual(games(), [], 'ogni serata si vota da capo');
  ballot(leo, 'solo');
  room.setVoting(ada, false);
  assert.deepEqual(games(), ['solo'], "tornando all'host resta chi aveva vinto");
  room.choose(ada, ['trio', 'press']);
});

test('se si è in pochi la lobby dice quanti bot mancano', () => {
  room.choose(people[0], ['trio']);
  assert.equal(view().missing, 0);
  people.splice(1).forEach(p => room.leave(p));
  assert.equal(view().missing, 2);
  room.addBots(people[0], view().missing);
  start(people[0]);
  assert.equal(view().game, 'trio');
});

test('una serata salvata riprende dal gioco giusto', () => {
  room.choose(people[0], ['trio', 'press']);
  start(people[0]);
  pressAll();
  next(people[0], 0);
  room.act(people[1], { type: 'press' });
  const before = JSON.stringify(room.view(people[1], true));
  room = Room.load(JSON.parse(JSON.stringify(room)), [], [], () => now, seeded(1), GAMES);
  assert.ok(room.game instanceof Press);
  assert.equal(JSON.stringify(room.view(room.players[1], true)), before);
  pass(11_200, room.players);
  assert.equal(room.game.over, true);
});

test('la pagina di debug salta tra fasi e giochi', () => {
  room.choose(people[0], ['press', 'solo']);
  assert.deepEqual(room.debugView().jumps.map(j => j.phase), ['PRESS', 'FINAL']);
  room.debug({ type: 'jump', phase: 'FINAL' });
  assert.equal(view().pressed, 3);
  assert.ok(room.debugView().jumps.every(j => !j.enabled));
  refused(() => room.debug({ type: 'jump', phase: 'FINAL' }));
  room.debug({ type: 'skip' });
  assert.equal(view().game, 'solo');
  assert.ok(!JSON.stringify(room.debugView()).includes(people[0].token));
});

test('venti giocatori hanno venti colori diversi, e chi rientra tiene il suo', () => {
  for (let k = people.length; k < 20; k++) room.join(`Ospite ${k}`);
  const colors = () => room.view(room.players[0], true).colors;
  const all = Object.values(colors());
  assert.equal(new Set(all).size, 20);
  assert.ok(all.every(c => Number.isInteger(c) && c >= 0 && c < 20));

  const [, second, third] = room.players;
  const free = colors()[second.name];
  second.connected = false;
  assert.equal(colors()[room.join(second.name).name], free);
  room.act(room.players[0], { type: 'remove', player: third.id });
  const left = room.view(room.players[0], true).players.map(p => colors()[p.name]);
  room.join('Nuovo arrivo');
  assert.ok(!left.includes(colors()['Nuovo arrivo']));
});

test('appena creata la stanza si può entrare, e la lobby dice cosa manca per partire', () => {
  room = new Room('TEST', () => now, seeded(1), GAMES);
  const ada = room.join('Ada');
  const problem = () => room.view(ada, false).problem;
  const leo = room.join('Leo');
  assert.equal(problem(), 'Manca almeno un gioco');
  assert.equal(room.view(leo, false).problem, problem());
  room.act(ada, { type: 'voting', on: true });
  assert.equal(problem(), 'Votate almeno un gioco');
  room.act(leo, { type: 'ballot', games: ['trio'] });
  assert.equal(problem(), 'Servono almeno 3 giocatori, bot compresi, per Trio');
  refused(() => room.act(ada, { type: 'start' }));
  room.join('Vi');
  assert.equal(problem(), null);
  room.act(ada, { type: 'start' });
  assert.ok(room.game);
});

test("l'host chiude il gioco in corso, e un tocco in ritardo non chiude quello dopo", () => {
  room.choose(people[0], ['press', 'solo', 'trio']);
  start(people[0]);
  refused(() => room.act(people[1], { type: 'closeGame', from: 0 }));
  room.act(people[0], { type: 'closeGame', from: 0 });
  assert.equal(view().phase, 'FINAL');
  assert.equal(view().stopped, 'host');
  assert.equal(view().following, 'Solo');
  refused(() => room.act(people[0], { type: 'closeGame', from: 0 }));
  next(people[0], 0);
  refused(() => room.act(people[0], { type: 'closeGame', from: 0 }));
  assert.equal(view().phase, 'PRESS');
});

test('un gioco chiuso dal menu iniziale non entra nella classifica totale', () => {
  const G = class extends Press { standings() { return this.players.map(({ id }) => ({ id, points: this.pressed.includes(id) ? 10 : 0 })); } };
  room = new Room('TEST', () => now, seeded(1), { a: G, b: class extends G {} });
  people = ['Ada', 'Leo'].map(name => room.join(name));
  room.choose(people[0], ['a', 'b']);
  room.start(people[0]);
  room.act(people[0], { type: 'closeGame', from: 0 });
  assert.equal(view().phase, 'FINAL');
  room.nextGame(people[0], 0);
  room.debugSkip();
  pressAll();
  assert.equal(view().total, false);
  room.lobby(people[0]);
  assert.equal(view().phase, 'LOBBY');
});

test('restando in troppo pochi il gioco si chiude, ma chi ha solo perso la rete conta ancora', () => {
  room.choose(people[0], ['trio', 'press']);
  start(people[0]);
  pass(9_000, people.slice(0, 2));
  assert.equal(view().phase, 'PRESS');
  room.leave(people[2]);
  assert.equal(view().phase, 'FINAL');
  assert.equal(view().stopped, 'few');
  assert.equal(view().following, 'Premi', 'in due a questo si può ancora giocare');
  assert.match(view().notice.text, /Vi ha lasciato/);
});

test("se l'host esce mentre gli altri sono scollegati, il ruolo va al primo che torna", () => {
  const [ada, leo, vi] = people;
  room.choose(ada, ['press']);
  start(ada);
  pass(9_000, [ada]);
  room.leave(ada);
  assert.equal(room.host, null);
  room.seen(vi);
  assert.equal(room.host, vi.id);
  room.seen(leo);
  assert.equal(room.host, vi.id);
});

test('in partita il posto di chi perde la rete resta suo per un minuto', () => {
  const [ada, leo, vi] = people;
  room.choose(ada, ['press', 'solo']);
  start(ada);
  pass(9_000, [leo, vi]);
  refused(() => room.join('Ada'));
  // Chi è uscito di sua volontà può tornare subito, da qualunque telefono.
  room.leave(vi);
  assert.equal(room.join('Vi'), vi);
  pass(52_000, [leo]);
  assert.equal(room.join('Ada'), ada);
  assert.equal(room.host, leo.id, 'intanto il ruolo è passato, e resta dov\'è');
});

test("quando esce l'host, l'avviso dice chi è uscito e chi prende il ruolo", () => {
  room.choose(people[0], ['press']);
  start(people[0]);
  room.leave(people[0]);
  assert.equal(room.view(people[1], false).notice.text, "Ada ha lasciato la partita. Ora l'host è Leo");
});

test('chi esce a gioco finito può rientrare finché non comincia il prossimo', () => {
  room.choose(people[0], ['press', 'trio']);
  start(people[0]);
  pressAll();
  assert.equal(view().following, 'Trio');
  room.leave(people[2]);
  assert.equal(view().following, null, 'in due il prossimo non si può fare');
  assert.equal(view().players.length, 2);
  people[2] = room.join('Vi');
  assert.equal(view().following, 'Trio');
  next(people[0], 0);
  assert.equal(view().players.length, 3);
});
