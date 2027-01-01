import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { QUESTIONS } from '../src/games/stime/questions.js';
import { network } from '../src/limits.js';
import { codesOf } from '../src/seen.js';

// Il server gira solo su Cloudflare: qui bastano una classe minima al posto della sua e un database in memoria.
registerHooks({
  resolve: (name, context, next) => (name === 'cloudflare:workers'
    ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { Object.assign(this, { ctx, env }); } }', shortCircuit: true } : next(name, context)),
});
globalThis.WebSocketRequestResponsePair = class { constructor(...pair) { this.pair = pair; } };
const { default: worker, RoomObject } = await import('../src/worker.js');

function server(db = new DatabaseSync(':memory:')) {
  const sockets = [];
  const sql = {
    exec(query, ...values) {
      const rows = db.prepare(query).all(...values);
      return { toArray: () => rows, one: () => rows[0] };
    },
  };
  const room = new RoomObject({ storage: { sql, setAlarm() {} }, blockConcurrencyWhile: run => run(), getWebSockets: () => [...sockets], setWebSocketAutoResponse() {}, getWebSocketAutoResponseTimestamp: ws => ws.looked ?? null }, {});
  /** Un telefono che apre la pagina: received sono i messaggi arrivati, dal primo. */
  const phone = async (token, seen) => {
    let attachment = null;
    const ws = {
      received: [],
      send: text => ws.received.push(JSON.parse(text)),
      close: () => sockets.splice(sockets.indexOf(ws), 1),
      serializeAttachment: value => { attachment = value; },
      deserializeAttachment: () => attachment,
      act: body => room.webSocketMessage(ws, JSON.stringify({ t: 'act', id: 1, body })),
    };
    sockets.push(ws);
    await room.webSocketMessage(ws, JSON.stringify({ t: 'hello', token, seen }));
    return ws;
  };
  return { room, phone, sockets, db };
}

test('chi ricarica la pagina dopo essere risultato scollegato ritrova subito la sua bozza', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const { room, phone } = server();
  const { token } = await room.create('ABCD', 'Ada');
  await room.debug({ type: 'addBots', count: 2 });
  const host = await phone(token);
  await host.act({ type: 'choose', games: ['tko'] });
  host.close();

  const drafts = {
    DRAW: [{ type: 'draw', round: 1, fabric: 3, strokes: [{ c: 0, w: 1, p: [10, 10, 20, 20] }] }, d => d.strokes.length === 1 && d.fabric === 3],
    SLOGANS: [{ type: 'slogans', texts: ['Uno', 'Due'], typed: 'Tre' }, d => d.texts.length === 2 && d.typed === 'Tre'],
  };
  for (const [phase, [action, intact]] of Object.entries(drafts)) {
    await room.debug({ type: 'jump', phase });
    const before = await phone(token);
    await before.act(action);
    assert.equal(before.received.at(-1).error, undefined);
    before.close();
    t.mock.timers.tick(10_000);
    assert.equal((await room.debugView()).players[0].connected, false);

    const after = await phone(token);
    // Il telefono costruisce la schermata con la prima vista che arriva: la bozza deve essere già lì.
    const [first] = after.received;
    assert.equal(first.view.phase, phase);
    assert.ok(first.view.draft && intact(first.view.draft), `${phase}: bozza persa`);
    assert.equal((await room.debugView()).players[0].connected, true);
    after.close();
  }
});

test('le domande già viste arrivano col saluto e sopravvivono a un riavvio di Cloudflare', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 60_000_000 });
  const { room, phone, db } = server();
  const { token } = await room.create('ABCD', 'Ada');
  const codes = codesOf(QUESTIONS);
  const host = await phone(token, { stime: Object.fromEntries(codes.slice(1).map(code => [code, [1, 1]])) });
  await room.debug({ type: 'addBots', count: 2 });
  await host.act({ type: 'choose', games: ['stime'] });

  const again = server(db);
  const back = await again.phone(token);
  await again.room.debug({ type: 'jump', phase: 'GUESS' });
  assert.deepEqual(back.received.at(-1).view.seen, [codes[0], 1, 1000]);
});

test('un lancio arriva solo al telefono di chi è colpito', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const { room, phone } = server();
  const { token } = await room.create('ABCD', 'Ada');
  const ada = await phone(token);
  const leo = await phone((await room.join('Leo')).token);
  const vi = await phone((await room.join('Vi')).token);
  await ada.act({ type: 'choose', games: ['stime'] });
  await room.debug({ type: 'jump', phase: 'GUESS' });
  await ada.act({ type: 'guess', round: 1, value: 5, done: true });
  await ada.act({ type: 'throw', to: leo.received.at(-1).view.me, what: 'torta' });
  assert.equal(ada.received.at(-1).error, undefined);
  t.mock.timers.tick(1000);
  const hits = ws => ws.received.filter(m => m.t === 'hit');
  assert.deepEqual(hits(leo), [{ t: 'hit', from: 'Ada', what: 'torta' }]);
  assert.deepEqual([...hits(ada), ...hits(vi)], []);
});

/** Un secondo alla volta, perché l'orologio finto salta subito alla fine di ogni passo. */
function wait(t, seconds) {
  for (let k = 0; k < seconds; k++) t.mock.timers.tick(1000);
}

test('una stanza ferma riparte solo per chi ne fa parte', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const { room, phone } = server();
  const { token } = await room.create('ABCD', 'Ada');
  wait(t, 60);

  const stranger = await phone('inventato');
  assert.equal(stranger.received[0].t, 'gone');
  assert.ok((await room.join('')).error);
  wait(t, 20);

  // L'orologio della partita si è fermato dopo circa 30 secondi e da lì non si è più mosso.
  await phone(token);
  assert.ok((await room.debugView()).log.at(-1).at < 1_000_000 + 32_000);
});

test('una connessione che non si presenta non tiene accesa la stanza', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const { room, sockets } = server();
  await room.create('ABCD', 'Ada');
  sockets.push({ deserializeAttachment: () => null, send() {}, close() {} });
  wait(t, 60);
  const { token } = await room.join('Ada');
  assert.ok(token);
  assert.ok((await room.debugView()).log.at(-1).at < 1_000_000 + 32_000);
});

test('oltre il limite per indirizzo la richiesta non arriva alla stanza', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 6_000_000 });
  let created = 0;
  const ROOMS = { idFromName: code => code, get: () => ({ create: async code => { created++; return { room: code, token: 't' }; } }) };
  const create = (ip, env) => worker.fetch(new Request('https://gioco.test/api/create', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body: '{"name":"Ada"}',
  }), { ROOMS, ...env });

  for (let k = 0; k < 10; k++) assert.equal((await create('192.0.2.7')).status, 200);
  const refused = await create('192.0.2.7');
  assert.equal(refused.status, 429);
  assert.match((await refused.json()).error, /Troppe richieste/);
  assert.equal(created, 10);
  assert.equal((await create('192.0.2.8')).status, 200);
  assert.equal((await create('192.0.2.7', { DEBUG: '1' })).status, 200);
  t.mock.timers.tick(60_000);
  assert.equal((await create('192.0.2.7')).status, 200);
});

test('un IPv6 vale per la sua rete, un IPv4 per sé', () => {
  assert.equal(network('192.0.2.7'), '192.0.2.7');
  assert.equal(network('2001:db8:1:2:aaaa::1'), '2001:db8:1:2');
  assert.equal(network('2001:0db8:0001:0002:bbbb:cccc:dddd:eeee'), '2001:db8:1:2');
  assert.equal(network('2001:db8::1'), '2001:db8:0:0');
  assert.equal(network(null), '');
});

test('il server fa le ricerche chieste da un gioco, una alla volta, e la partita non le aspetta', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const waiting = [];
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve, reject) => waiting.push({ resolve, reject })));
  t.mock.method(console, 'warn', () => {});
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const { room, phone } = server();
  const { token } = await room.create('ABCD', 'Ada');
  await room.debug({ type: 'addBots', count: 2 });
  const host = await phone(token);
  await host.act({ type: 'choose', games: ['sperduti'] });
  await host.act({ type: 'start' });
  t.mock.timers.tick(1000);
  assert.equal(waiting.length, 1);
  waiting[0].reject(new Error('rete'));
  await settle();
  t.mock.timers.tick(200);
  assert.equal(waiting.length, 2, 'dopo un errore riprova');
  await room.debug({ type: 'jump', phase: 'GUESS' });
  assert.equal(host.received.filter(m => m.view).at(-1).view.phase, 'GUESS');
  host.close();
});

test('uno schermo comune apre la stanza, riceve le novità e non la tiene accesa', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const { room, phone } = server();
  const { token } = await room.create('ABCD', undefined, true);
  const tv = await phone(token);
  const last = ws => ws.received.filter(m => m.view).at(-1).view;
  assert.deepEqual(last(tv).players, []);

  const ada = await phone((await room.join('Ada')).token);
  assert.equal(last(tv).host, last(ada).me);
  await tv.act({ type: 'ready', ready: true });
  assert.equal(last(ada).speaker, true);
  await tv.act({ type: 'choose', games: ['stime'] });
  assert.deepEqual(last(ada).playlist, []);

  // Il telefono se ne va e lo schermo resta acceso, col suo saluto periodico: la partita si ferma lo stesso.
  ada.close();
  for (let k = 0; k < 90; k++) { tv.looked = new Date(); t.mock.timers.tick(1000); }
  assert.ok((await room.debugView()).log.at(-1).at < 1_000_000 + 32_000);
  await tv.act({ type: 'ready', ready: false });
  const before = tv.received.length;
  for (let k = 0; k < 30; k++) t.mock.timers.tick(1000);
  assert.equal(tv.received.length, before, 'non la rimette in moto');
});

test('uno schermo che tace ridà la musica ai telefoni, e chi si scollega esce', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const { room, phone } = server();
  const ada = await phone((await room.create('ABCD', 'Ada')).token);
  const last = ws => ws.received.filter(m => m.view).at(-1).view;
  const tv = await phone((await room.watch()).token);
  await tv.act({ type: 'ready', ready: true });
  assert.equal(last(ada).speaker, true);
  wait(t, 10);
  assert.equal(last(ada).speaker, false);
  await tv.act({ type: 'leave' });
  assert.equal(tv.received.at(-1).t, 'gone');
});
