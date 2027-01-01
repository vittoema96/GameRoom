import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { arc, closest, distance, near, REVEAL_MS, revealMs, wrap, ZOOM_MS } from '../public/games/sperduti/geo.js';
import { GameError } from '../src/errors.js';
import { closePoints, stakeFor } from '../src/games/sperduti/game.js';
import { SPARE } from '../src/games/sperduti/spare.js';
import { plan, read, somewhere, spare } from '../src/games/sperduti/spots.js';
import { MONUMENTS, ZONES } from '../src/games/sperduti/zones.js';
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

const NAPOLI = { pano: 'x'.repeat(22), lat: 40.85, lng: 14.268, see: 0, city: 'Napoli', country: 'Italia' };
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

test('lo zoom finale mostra i più vicini, se sono andati abbastanza vicini', () => {
  const shown = (...kms) => closest(kms.map(km => ({ km }))).map(r => r.km);
  assert.deepEqual(shown(), []);
  assert.deepEqual(shown(201, 300), []);
  assert.deepEqual(shown(150, 190, 250), [150, 190]);
  assert.deepEqual(shown(0.1, 3, 40), [0.1, 3]);
  assert.deepEqual(shown(20, 20, 80, 90), [20, 20, 80]);
  assert.equal(revealMs([{ km: 900 }]), REVEAL_MS);
  begin();
  guessAll([{ lat: 40.849, lng: 14.256 }, ROMA, ROMA, ROMA]);
  pass(REVEAL_MS + ZOOM_MS + 11_000);
  assert.equal(phase(), 'RESULT');
  pass(1400);
  assert.equal(phase(), 'GUESS');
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
  room.start(people[0]);
  room.debugSkip();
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

// ------------------------------------------------------------------ posti a caso

const PANO = 'S-YjHfNdpaYsjCTwHJNglQ';
/** Una risposta di Google, ridotta a quello che si legge. */
const photo = ({ pano = PANO, lat = 37.8, lng = -122.4, see = 261.4, code = 'US', height = 8192, near = 20, lines = ['San Francisco, California'], painted, street, floor, source = 'launch' } = {}) => [[0], [
  [1], [2, pano], [2, 2, [height, height * 2]], [null, null, lines.map(text => [text, 'it'])], [],
  [[[1], [[null, null, lat, lng], [0], [see, 90, 0], floor && ['1', 0, [floor]], code], null, [Array(near).fill([[2, 'x'], null, null, street])], ...Array(8), painted]], [3, 2, 1, null, null, [null, null, source]],
]];
/** Da dove parte una ricerca, ridotto a quello che serve per leggere la risposta. */
const from = (kind, rest = {}) => ({ kind, name: 'Posto', code: 'US', ...rest });
const NOTHING = [[5, 'generic', 'Search returned no images.']];
const answering = answer => async () => ({ ok: true, json: async () => (typeof answer === 'function' ? answer() : answer) });
/** Come il server: una ricerca alla volta, finché il gioco ne chiede. */
async function searchAll(fetch, limit = 200) {
  let calls = 0;
  for (let errand; (errand = room.game.errand()) && calls < limit; calls++) room.game.deliver(await errand(fetch).catch(() => null));
  return calls;
}

test('ogni cinque posti ci sono una città, un monumento e due cittadine, e la natura al massimo una volta', () => {
  const extra = new Set();
  const first = new Set();
  for (let seed = 0; seed < 100; seed++) {
    const kinds = plan(15, seeded(seed));
    assert.equal(kinds.length, 15);
    for (let k = 0; k < 15; k += 5) {
      const five = kinds.slice(k, k + 5).sort();
      for (const kind of ['cittadine', 'cittadine', 'citta', 'monumenti']) five.splice(five.indexOf(kind), 1);
      assert.equal(five.length, 1);
      extra.add(five[0]);
    }
    first.add(kinds[0]);
  }
  assert.deepEqual([...extra].sort(), ['natura', 'nord', 'quartieri']);
  assert.equal(first.size, 6);
});

test('zone, monumenti e foto di riserva sono scritti bene', () => {
  const lines = text => text.trim().split('\n');
  for (const [kind, text] of Object.entries(ZONES)) {
    assert.ok(lines(text).length > 50, kind);
    for (const row of lines(text)) assert.match(row, /^[^|]+\|([A-Z]{2})?\|-?[\d.]+\|-?[\d.]+\|([!-#%-[\]-_a-{}~]{2}){2,}$/);
  }
  for (const row of lines(MONUMENTS)) assert.match(row, /^[^|]+\|[A-Z]{2}\|-?[\d.]+\|-?[\d.]+$/);
  assert.deepEqual(Object.keys(SPARE).sort(), ['monumenti', ...Object.keys(ZONES)].sort());
  for (const text of Object.values(SPARE)) for (const row of lines(text)) assert.match(row, /^[^|]+\|[A-Z]{2}\|(-?[\d.]+,-?[\d.]+,\d{1,3},[\w-]{22}(;|$))+$/);
});

test('si cerca in un punto a caso vicino al posto scelto, e un nome non si ripete', () => {
  for (const [kind, text] of Object.entries({ ...ZONES, monumenti: MONUMENTS })) {
    const centers = text.trim().split('\n').map(row => row.split('|')).map(([name, , lat, lng]) => ({ name, lat: Number(lat), lng: Number(lng) }));
    const points = new Set();
    for (let seed = 0; seed < 40; seed++) {
      const { name, at } = somewhere(kind, seeded(seed));
      assert.ok(centers.some(c => c.name === name && distance(c, at) < (kind === 'monumenti' ? 0.36 : 2.6)), `${kind} ${name}`);
      points.add(`${at.lat} ${at.lng}`);
      assert.notEqual(somewhere(kind, seeded(seed), [name]).name, name);
      assert.notEqual(spare(kind, seeded(seed), [spare(kind, seeded(seed)).from]).from, spare(kind, seeded(seed)).from);
    }
    assert.ok(points.size > 35, kind);
  }
});

test('di una foto si leggono posto e paese; interni, foto sfocate e altri paesi si scartano', () => {
  assert.deepEqual(read(photo(), from('cittadine')), { pano: PANO, lat: 37.8, lng: -122.4, see: 261, city: 'San Francisco', country: 'Stati Uniti', from: 'Posto' });
  for (const bad of [{ code: 'CA' }, { height: 1664 }, { near: 3 }, { pano: 'x!y' }, { lat: null }, { floor: 'Second Floor' }, { source: 'innerspace' }]) assert.equal(read(photo(bad), from('cittadine')), null, JSON.stringify(bad));
  for (const odd of [NOTHING, null, {}, [[0]], [[0], []]]) assert.equal(read(odd, from('cittadine')), null);
});

test('si scartano le foto col nome di una via sull’asfalto, lì o un passo più in là', () => {
  assert.equal(read(photo({ painted: [[]] }), from('citta')), null);
  assert.equal(read(photo({ street: [['Vallejo St', 'en']] }), from('citta')), null);
  assert.ok(read(photo(), from('citta')));
});

test('le foto fatte a piedi non dicono il paese: vale quello del posto, ma non vicino a un confine', () => {
  assert.equal(read(photo({ code: null }), from('natura', { code: '' })), null);
  assert.equal(read(photo({ code: 'CA' }), from('natura', { code: '' })).country, 'Canada');
  assert.equal(read(photo({ code: null, lines: [] }), from('natura', { name: 'Yosemite' })).city, 'Yosemite');
});

test('il nome rivelato dice il posto', () => {
  const city = (kind, name, lines) => read(photo({ lines }), from(kind, { name })).city;
  assert.equal(city('natura', 'Monte Shasta', ['Weed, California']), 'Monte Shasta, Weed');
  assert.equal(city('quartieri', 'Compton, Los Angeles', ['Compton, California']), 'Compton, Los Angeles');
  assert.equal(city('cittadine', 'Oakland', ['מזכרת בתיה']), 'Oakland');
});

test('i posti trovati durante la presentazione si giocano, senza svelare niente', async () => {
  room.start(people[0]);
  let k = 0;
  // Una risposta sì e una no: dove non c'è niente si riprova.
  const calls = await searchAll(answering(() => (++k % 2 ? NOTHING : photo({ code: null, lines: [] }))));
  assert.ok(calls >= 10 && calls < 60, `${calls}`);
  room.debugSkip();
  const v = room.view(people[0], true);
  assert.deepEqual(v.spot, { pano: PANO, lat: 37.8, lng: -122.4, see: 261 });
  assert.ok(!('seen' in v) && !JSON.stringify(v).includes(room.game.spot.city));
  room.debug({ type: 'jump', phase: 'FINAL' });
  assert.equal(view(people[0]).spots.length, 5);
  assert.equal(room.game.errand(), null);
});

test('se Google non risponde, o cambia, si gioca con le foto di riserva', async () => {
  for (const fetch of [async () => { throw new Error('giù'); }, async () => ({ ok: false, status: 403 }), answering({ error: 1 })]) {
    room.start(people[0]);
    assert.equal(await searchAll(fetch), 4);
    room.debugSkip();
    assert.ok(room.game.spot.pano && room.game.spot.city);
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
