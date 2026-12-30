import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

// Il server gira solo su Cloudflare: qui bastano una classe minima al posto della sua e un database in memoria.
registerHooks({
  resolve: (name, context, next) => (name === 'cloudflare:workers'
    ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { Object.assign(this, { ctx, env }); } }', shortCircuit: true } : next(name, context)),
});
const { RoomObject } = await import('../src/worker.js');

function server() {
  const db = new DatabaseSync(':memory:');
  const sockets = [];
  const sql = {
    exec(query, ...values) {
      const rows = db.prepare(query).all(...values);
      return { toArray: () => rows, one: () => rows[0] };
    },
  };
  const room = new RoomObject({ storage: { sql, setAlarm() {} }, blockConcurrencyWhile: run => run(), getWebSockets: () => sockets }, {});
  /** Un telefono che apre la pagina: received sono i messaggi arrivati, dal primo. */
  const phone = async token => {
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
    await room.webSocketMessage(ws, JSON.stringify({ t: 'hello', token }));
    return ws;
  };
  return { room, phone };
}

test('chi ricarica la pagina dopo essere risultato scollegato ritrova subito la sua bozza', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_000_000 });
  const { room, phone } = server();
  const { token } = await room.create('ABCD', 'Ada');
  await room.debug({ type: 'addBots', count: 2 });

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
