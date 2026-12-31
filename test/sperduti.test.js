import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { arc, distance, near, REVEAL_MS, wrap } from '../public/games/sperduti/geo.js';
import { GameError } from '../src/errors.js';
import { closePoints, stakeFor } from '../src/games/sperduti/game.js';
import { PLACES } from '../src/games/sperduti/places.js';
import { plan, read, somewhere } from '../src/games/sperduti/spots.js';
import { TOWNS } from '../src/games/sperduti/towns.js';
import { Room } from '../src/room.js';
import { seeded } from './seeded.js';

let now;
let room;
let people;

beforeEach(() => {
  now = 1_000_000;
  room = new Room('TEST', () => now, seeded(7));
  people = ['Ada', 'Leo', 'Vi', 'Zoe'].map(name => room.join(name));
  room.choose(people[0], ['sperduti']);
});

const NAPOLI = PLACES.find(p => p.city === 'Napoli');
const ROMA = { lat: 41.9, lng: 12.5 };
const refused = run => assert.throws(run, GameError);
const view = p => room.view(p, false);
const phase = () => room.game.phase;
const points = () => room.game.standings().map(s => s.points);
const begin = () => {
  room.start(people[0]);
  room.debugSkip();
  room.game.spots = [NAPOLI];
};
const guess = (p, at, done = true) => room.act(p, { type: 'guess', round: room.game.round, at, done });
const guessAll = spots => people.forEach((p, k) => guess(p, spots[k]));

function pass(ms, online = people) {
  for (const end = now + ms; now < end;) {
    now += 200;
    online.forEach(p => room.seen(p));
    room.tick();
  }
}

test('distanze note, anche attraverso il Pacifico e agli antipodi', () => {
  const close = (a, b, km) => assert.ok(Math.abs(distance(a, b) - km) < km * 0.01, `${distance(a, b)}`);
  close(ROMA, { lat: 48.8566, lng: 2.3522 }, 1106);
  close({ lat: 0, lng: 179 }, { lat: 0, lng: -179 }, 222);
  close({ lat: 0, lng: 0 }, { lat: 0, lng: 180 }, 20015);
  assert.equal(distance(ROMA, ROMA), 0);
});

test('le linee partono e arrivano giuste, e sul Pacifico prendono la via breve', () => {
  const [a, b] = [{ lat: 35, lng: 140 }, { lat: 37, lng: -122 }];
  const line = arc(a, b);
  for (const [end, p] of [[line[0], a], [line.at(-1), b]]) assert.ok(Math.abs(end[0] - p.lng) < 1e-6 && Math.abs(end[1] - p.lat) < 1e-6);
  assert.ok(Math.max(...line.map(([, lat]) => lat)) > 45, 'il cerchio massimo sale verso nord');
  const lngs = line.map(([lng]) => near(lng, b.lng));
  assert.ok(lngs.every((x, k) => !k || Math.abs(x - lngs[k - 1]) < 10));
  assert.equal(arc(a, a).length, 2);
  assert.deepEqual([190, -190, 180, 540, 12].map(wrap), [-170, 170, -180, -180, 12]);
});

test('i punti per la distanza calano come deciso, e una partita vale sempre 7000', () => {
  assert.deepEqual([0, 100, 500, 2000, 5000, 20000].map(km => closePoints(km, 1000)), [1000, 950, 780, 370, 80, 0]);
  for (const rounds of [1, 3, 5, 8, 15]) assert.ok(Math.abs(2 * stakeFor(rounds) * rounds - 7000) <= 100, String(rounds));
});

test('ordine e distanza si sommano, dal più vicino', () => {
  begin();
  guessAll([{ lat: 40.849, lng: 14.256 }, { lat: -33, lng: 151 }, ROMA, { lat: 48.86, lng: 2.35 }]);
  assert.equal(phase(), 'RESULT');
  const v = view(people[2]);
  assert.deepEqual(v.results.map(r => [r.name, r.place, r.mine]), [['Ada', 0, false], ['Vi', 1, true], ['Zoe', 2, false], ['Leo', 3, false]]);
  assert.deepEqual(v.results.map(r => r.order), [700, 470, 230, 0]);
  assert.equal(points()[0], 1400);
  assert.equal(points()[1], 0);
  assert.deepEqual([v.spot.city, v.spot.country], ['Napoli', 'Italia']);
});

test('a pari distanza il posto è lo stesso', () => {
  begin();
  guessAll([ROMA, ROMA, { lat: 0, lng: 0 }, { lat: 0, lng: 0 }]);
  assert.deepEqual(room.game.results.map(r => r.place), [0, 0, 2, 2]);
});

test('allo scadere vale dove si era puntato; chi non ha toccato la mappa non prende punti', () => {
  begin();
  const before = room.version;
  guess(people[0], ROMA, false);
  guess(people[1], ROMA, false);
  guess(people[1], null, false);
  assert.equal(room.version, before, 'una bozza non manda niente a nessuno');
  assert.deepEqual(room.view(people[0], true).draft, ROMA);
  assert.equal(room.view(people[1], true).draft, null);
  pass(76_200);
  assert.equal(phase(), 'RESULT');
  assert.ok(points()[0] > 0);
  assert.deepEqual(points().slice(1), [0, 0, 0]);
  assert.deepEqual(view(people[0]).missing, ['Leo', 'Vi', 'Zoe']);
});

test('se nessuno punta si va avanti lo stesso', () => {
  begin();
  pass(76_200);
  assert.deepEqual(view(people[0]).results, []);
  pass(REVEAL_MS + 12_200);
  assert.deepEqual([phase(), room.game.round], ['GUESS', 2]);
});

test('posti non validi e in ritardo sono rifiutati; oltre i 180 gradi si torna dentro', () => {
  begin();
  for (const at of [null, undefined, 3, 'x', {}, { lat: 91, lng: 0 }, { lat: NaN, lng: 0 }, { lat: 0, lng: Infinity }, { lat: '1', lng: 2 }]) refused(() => guess(people[0], at));
  refused(() => room.act(people[0], { type: 'guess', round: 9, at: ROMA, done: true }));
  guess(people[0], { lat: 10, lng: 370, extra: 'x' }, false);
  assert.deepEqual(room.game.guesses[people[0].id], { lat: 10, lng: 10 });
  guessAll([ROMA, ROMA, ROMA, ROMA]);
  refused(() => guess(people[0], ROMA));
});

test('mentre si cerca nessuno vede il nome del posto o dove puntano gli altri', () => {
  begin();
  guess(people[0], { lat: 12.3456, lng: 65.4321 });
  const v = room.view(people[1], true);
  assert.equal(v.draft, null);
  assert.deepEqual(Object.keys(v.spot), ['pano', 'lat', 'lng', 'see']);
  for (const key of ['results', 'ranking']) assert.ok(!(key in v), key);
  assert.ok(!/12\.3456|Napoli|Italia/.test(JSON.stringify(v)));
});

test('in venti con i bot si arriva da soli alla classifica, senza ripetere un posto', () => {
  room.addBots(people[0], 16);
  begin();
  for (const p of people.slice(1)) room.leave(p);
  for (let k = 0; k < 100 && phase() !== 'FINAL'; k++) pass(10_000, [people[0]]);
  assert.equal(phase(), 'FINAL');
  assert.ok(points().some(p => p > 0));
  assert.equal(new Set(room.game.spots).size, 5);
  assert.ok(view(people[0]).spots.every(s => s.city && s.country && !('id' in s)));
});

test('la partita salvata riparte uguale a ogni passo', () => {
  begin();
  for (let k = 0; phase() !== 'FINAL'; k++) {
    assert.ok(k < 100);
    const before = people.map(p => room.view(p, true));
    const { pieces, drafts } = room.game;
    room = Room.load(JSON.parse(JSON.stringify(room)), pieces, drafts, () => now, seeded(k));
    people = people.map(p => room.players.find(x => x.id === p.id));
    assert.deepEqual(people.map(p => room.view(p, true)), before);
    room.debug({ type: 'autofill' });
    if (phase() === 'RESULT') room.debugSkip();
  }
});

test('ogni posto è completo e lontano dagli altri', () => {
  assert.ok(PLACES.length >= 40);
  for (const p of PLACES) assert.ok(p.city && p.country && Math.abs(p.lat) < 70 && Math.abs(p.lng) <= 180 && p.see >= 0 && p.see < 360, p.city);
  for (const [k, a] of PLACES.entries()) for (const b of PLACES.slice(k + 1)) assert.ok(distance(a, b) > 100, `${a.city} ${b.city}`);
});

// ------------------------------------------------------------------ posti a caso

const PANO = 'S-YjHfNdpaYsjCTwHJNglQ';
/** Una risposta di Google, ridotta a quello che si legge. */
const photo = ({ pano = PANO, lat = 37.8, lng = -122.4, see = 261.4, code = 'US', height = 8192, near = 30, lines = ['1626 Vallejo St', 'San Francisco, California'] } = {}) => [[0], [
  [1], [2, pano], [2, 2, [height, height * 2]], [null, null, lines.map(text => [text, 'it'])], [],
  [[[1], [[null, null, lat, lng], [0], [see, 90, 0], null, code], null, [Array(near).fill([])]]],
]];
const NOTHING = [[5, 'generic', 'Search returned no images.']];
const answering = answer => async () => ({ ok: true, json: async () => (typeof answer === 'function' ? answer() : answer) });
/** Come il server: una ricerca alla volta, finché il gioco ne chiede. */
async function searchAll(fetch, limit = 200) {
  let calls = 0;
  for (let errand; (errand = room.game.errand()) && calls < limit; calls++) room.game.deliver(await errand(fetch).catch(() => null));
  return calls;
}

test('i paesi di una partita sono tutti diversi, e un continente non esce due volte di fila', () => {
  const continent = code => Object.keys(TOWNS).find(c => code in TOWNS[c]);
  const seen = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const codes = plan(15, seeded(seed));
    assert.equal(new Set(codes).size, 15);
    codes.forEach((code, k) => assert.ok(!k || continent(code) !== continent(codes[k - 1])));
    codes.forEach(code => seen.add(code));
  }
  assert.ok(seen.size > 80, `solo ${seen.size} paesi`);
});

test('ogni centro abitato è scritto bene, e il punto resta lì vicino', () => {
  for (const countries of Object.values(TOWNS)) for (const [code, { weight, towns }] of Object.entries(countries)) {
    assert.ok(weight > 0 && towns.split(';').every(row => /^[^|]+\|-?[\d.]+\|-?[\d.]+\|\d+$/.test(row)), code);
  }
  for (let seed = 0; seed < 100; seed++) {
    const { town, ...at } = somewhere('IT', seeded(seed));
    const [, lat, lng] = TOWNS.Europa.IT.towns.split(';').map(r => r.split('|')).find(([name]) => name === town);
    assert.ok(distance(at, { lat: Number(lat), lng: Number(lng) }) <= 3.01, town);
  }
});

test('di una foto si leggono posto e comune; interni, strade isolate, foto sfocate e altri paesi si scartano', () => {
  assert.deepEqual(read(photo(), 'US', 'x'), { pano: PANO, lat: 37.8, lng: -122.4, see: 261, city: 'San Francisco', country: 'Stati Uniti' });
  assert.equal(read(photo({ lines: ['San Francisco'] }), 'US', 'Oakland').city, 'Oakland', 'una riga sola può essere una via');
  assert.equal(read(photo({ lines: ['x', 'מזכרת בתיה'] }), 'US', 'Oakland').city, 'Oakland', 'un nome che non si sa leggere');
  for (const bad of [{ code: 'CA' }, { code: undefined, height: 1664 }, { height: 1664 }, { near: 10 }, { pano: 'x!y' }, { lat: null }]) assert.equal(read(photo(bad), 'US', 'x'), null, JSON.stringify(bad));
  for (const odd of [NOTHING, null, {}, [[0]], [[0], []]]) assert.equal(read(odd, 'US', 'x'), null);
});

test('i posti trovati durante la presentazione si giocano, senza svelare niente', async () => {
  room.start(people[0]);
  let k = 0;
  // Una risposta sì e una no: dove non c'è niente si riprova.
  const calls = await searchAll(answering(() => (++k % 2 ? NOTHING : photo({ code: room.game.countries[room.game.found.length] }))));
  assert.equal(calls, 10);
  room.debugSkip();
  const v = room.view(people[0], true);
  assert.deepEqual(v.spot, { pano: PANO, lat: 37.8, lng: -122.4, see: 261 });
  assert.ok(!('seen' in v) && !/San Francisco/.test(JSON.stringify(v)));
  room.debug({ type: 'jump', phase: 'FINAL' });
  assert.equal(view(people[0]).spots.length, 5);
  assert.equal(room.game.errand(), null);
});

test('se Google non risponde, o cambia, si gioca con i posti di riserva', async () => {
  for (const fetch of [async () => { throw new Error('giù'); }, async () => ({ ok: false, status: 403 }), answering({ error: 1 })]) {
    room.start(people[0]);
    assert.equal(await searchAll(fetch), 4);
    room.debugSkip();
    assert.ok(PLACES.includes(room.game.spot));
    room.debug({ type: 'jump', phase: 'FINAL' });
    room.act(people[0], { type: 'lobby' });
    room.choose(people[0], ['sperduti']);
  }
});

test('una risposta arrivata a posto già cominciato non cambia niente', async () => {
  room.start(people[0]);
  const late = await room.game.errand()(answering(photo({ code: 'US' })));
  room.debugSkip();
  const { spot } = room.game;
  room.game.deliver({ ...late, spot: { ...spot, city: 'Altrove' } });
  assert.equal(room.game.spot, spot);
  assert.deepEqual(room.game.found, [null]);
});
