import { DurableObject } from 'cloudflare:workers';
import { GameError } from './errors.js';
import { allowed } from './limits.js';
import { chance } from './random.js';
import { PROTOCOL, Room } from './room.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE = /^[A-Z]{4}$/;
const MAX_MESSAGE = 1024 * 1024;
const TICK_MS = 200;
/** Ogni quanto si salvano bozze, presenze e orologio. Il resto si salva appena cambia. */
const SAVE_MS = 5000;
/** Un telefono in silenzio così a lungo non c'è più, anche se la rete non l'ha ancora detto. */
const SILENT_MS = 30_000;
/** Chi apre una connessione deve presentarsi subito: il gioco lo fa appena è aperta. */
const HELLO_MS = 10_000;
/** Dopo questo silenzio uno schermo comune conta come scollegato, e la musica torna ai telefoni. */
const SCREEN_LOST_MS = 8000;
/**
 * Il saluto periodico degli schermi comuni. Risponde Cloudflare senza svegliare la stanza: un PC dimenticato acceso non consuma. È lo
 * stesso testo in public/net.js.
 */
const LOOK = ['{"t":"look"}', '{"t":"pong"}'];
/** Senza telefoni collegati la partita si ferma dopo questo tempo, e riprende da lì. */
const FREEZE_MS = 30_000;
/** Una stanza vuota è ferma e non consuma: l'invito mandato ora deve valere ancora quando gli amici lo aprono. */
const ROOM_TTL_MS = 2 * 60 * 60_000;

const json = (value, status = 200, headers = {}) => Response.json(value, { status, headers: { 'X-Content-Type-Options': 'nosniff', ...headers } });
const reply = result => json(result, result.status ?? 200);
const refuse = (error, status) => ({ error, status });
const NO_ROOM = refuse('Stanza non trovata', 404);

/** Le regole rifiutano lanciando GameError; dal Durable Object al Worker passa come dato. */
function attempt(run) {
  try {
    return run();
  } catch (e) {
    if (e instanceof GameError) return refuse(e.message, e.status);
    throw e;
  }
}

// ------------------------------------------------------------------ indirizzi

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // DEBUG lo accendono solo i comandi locali: online i comandi per le prove non esistono, perché svelano gli autori e muovono i timer.
    const debug = env.DEBUG === '1' && ['localhost', '127.0.0.1'].includes(url.hostname);
    const [, api, action, room, id] = url.pathname.split('/');
    if (api !== 'api') return new Response('Non trovato', { status: 404 });

    const route = `${request.method} ${action}`;
    // In locale arriva tutto dallo stesso computer, anche tanti telefoni di prova.
    if (env.DEBUG !== '1' && !allowed(route, request.headers.get('CF-Connecting-IP'))) {
      return reply(refuse('Troppe richieste: riprova tra un minuto', 429));
    }

    const stub = code => env.ROOMS.get(env.ROOMS.idFromName(code));
    switch (route) {
      case 'POST create': {
        const { name, screen } = await body(request);
        for (let k = 0; k < 10; k++) {
          const code = randomCode();
          const result = await stub(code).create(code, name, screen === true);
          if (result) return reply(result);
        }
        return reply(refuse('Troppe stanze aperte, riprova più tardi', 503));
      }
      case 'POST join': {
        const { name, room: raw } = await body(request);
        const code = String(raw ?? '').trim().toUpperCase();
        return reply(CODE.test(code) ? await stub(code).join(name) : NO_ROOM);
      }
      case 'POST watch': {
        const { room: raw } = await body(request);
        const code = String(raw ?? '').trim().toUpperCase();
        return reply(CODE.test(code) ? await stub(code).watch() : NO_ROOM);
      }
      case 'GET piece': {
        const piece = CODE.test(room) ? await stub(room).piece(id) : NO_ROOM;
        return piece.error ? reply(piece) : json(piece, 200, { 'Cache-Control': 'private, max-age=86400, immutable' });
      }
      case 'GET socket':
        if (request.headers.get('Upgrade') !== 'websocket') return reply(refuse('Atteso un WebSocket', 426));
        // Il browser manda sempre Origin: un altro sito non può aprire connessioni a nome di chi lo visita.
        if (request.headers.get('Origin') !== url.origin) return reply(refuse('Origine non valida', 403));
        return CODE.test(room) ? stub(room).fetch(request) : reply(NO_ROOM);
      case 'GET lan':
        // Solo con "npm run wifi": l'indirizzo del computer sulla rete, per il QR.
        return json({ url: env.LAN ?? null });
      case 'GET debug':
        if (debug && CODE.test(room)) return reply(await stub(room).debugView());
        break;
      case 'POST debug':
        if (debug && CODE.test(room)) return reply(await stub(room).debug(await body(request)));
        break;
    }
    return reply(refuse('Non trovato', 404));
  },
};

function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), n => LETTERS[n % LETTERS.length]).join('');
}

/** Un oggetto vuoto se non è JSON: poi mancherà il nome, e lo dirà il gioco. */
async function body(request) {
  // Il tipo JSON obbliga i siti esterni a un preflight CORS, che qui non viene mai concesso.
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return {};
  const text = await request.text();
  return (text.length < 4096 && parse(text)) || {};
}

function parse(text) {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ una stanza

/** Ogni telefono tiene aperto un WebSocket; a ogni cambiamento ognuno riceve la propria vista. */
export class RoomObject extends DurableObject {
  #sql;
  #room = null;
  #ticker = null;
  /** Differenza tra l'orologio vero e quello della partita, che si ferma quando non c'è nessuno. */
  #offset = 0;
  #frozenAt = null;
  #lonelySince = 0;
  #savedAt = 0;
  #sentVersion = 0;
  /** Vero mentre si aspetta la risposta di un altro sito: vedi errand in game.js. */
  #errand = false;
  /** Pezzi, bozze e domande già viste che sono salvati: chiave della riga e oggetto. */
  #saved = new Map();

  constructor(ctx, env) {
    super(ctx, env);
    this.#sql = ctx.storage.sql;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(...LOOK));
    ctx.blockConcurrencyWhile(async () => this.#restore());
  }

  /** null se il codice è già usato da un'altra partita. Con screen la apre uno schermo comune, e l'host è il primo che entra. */
  async create(code, name, screen = false) {
    if (this.#room) return null;
    const room = new Room(code, () => this.#now(), chance);
    const host = attempt(() => (screen ? room.watch() : room.join(name)));
    if (host.error) return host;
    this.#room = room;
    if (!screen) this.#resume();
    this.#save();
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    return { room: code, token: host.token };
  }

  async join(name) {
    if (!this.#room) return NO_ROOM;
    const player = attempt(() => this.#room.join(name));
    if (player.error) return player;
    this.#resume();
    this.#publish();
    return { room: this.#room.code, token: player.token };
  }

  async watch() {
    if (!this.#room) return NO_ROOM;
    const screen = attempt(() => this.#room.watch());
    if (screen.error) return screen;
    this.#publish();
    return { room: this.#room.code, token: screen.token };
  }

  async piece(id) {
    return this.#room?.piece(id) ?? refuse('Pezzo non trovato', 404);
  }

  async debugView() {
    return this.#room ? this.#room.debugView() : NO_ROOM;
  }

  async debug(command) {
    if (!this.#room) return NO_ROOM;
    this.#resume();
    const result = attempt(() => this.#room.debug(command));
    this.#publish();
    return result ?? {};
  }

  // ---------------------------------------------------------------- telefoni

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    setTimeout(() => { if (!server.deserializeAttachment()) server.close(1008, 'Nessun saluto'); }, HELLO_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, text) {
    const message = typeof text === 'string' && text.length <= MAX_MESSAGE ? parse(text) : null;
    const token = message?.t === 'hello' ? message.token : ws.deserializeAttachment()?.token;
    if (typeof token !== 'string') {
      ws.close(1008, 'Messaggio non valido');
      return;
    }
    if (!this.#room) {
      this.#dismiss(ws, NO_ROOM);
      return;
    }
    const room = this.#room;
    const screen = room.screenOf(token);
    if (screen) {
      this.#fromScreen(ws, screen, message);
      return;
    }
    const me = attempt(() => room.auth(token));
    if (me.error) {
      this.#dismiss(ws, me);
      return;
    }
    // L'allegato resta attaccato alla connessione anche se Cloudflare riavvia la stanza.
    ws.serializeAttachment({ token, at: Date.now() });
    // Solo chi è in stanza la rimette in moto: una stanza ferma non consuma.
    this.#resume();
    room.seen(me);
    if (message.t === 'hello') room.recall(me, message.seen);
    if (message.t === 'act') {
      const result = attempt(() => room.act(me, message.body ?? {}));
      // Prima lo stato e poi la risposta: quando il telefono sa che l'azione è passata ha già la vista nuova.
      this.#publish();
      this.#send(ws, { t: 'done', id: message.id, ...result });
      return;
    }
    // Prima la vista con la bozza: il telefono costruisce la schermata con la prima che riceve.
    this.#send(ws, message.t === 'hello' ? { t: 'state', view: room.view(me, true) } : { t: 'pong' });
    this.#publish();
  }

  /** Uno schermo comune guarda e basta: non rimette in moto la stanza e non la tiene accesa. */
  #fromScreen(ws, screen, message) {
    const room = this.#room;
    ws.serializeAttachment({ token: screen.token, screen: true, at: Date.now() });
    this.#countScreens();
    if (message.t === 'hello') this.#send(ws, { t: 'state', view: room.screenView(screen) });
    else if (message.t === 'act') {
      const { type, ready } = message.body ?? {};
      if (type === 'ready') room.setReady(screen, ready === true);
      else if (type === 'leave') room.unwatch(screen);
      this.#send(ws, { t: 'done', id: message.id });
    }
    this.#publish();
  }

  /** Aggiorna quali schermi comuni sono collegati. except è una connessione che si sta chiudendo. */
  #countScreens(except = null) {
    const now = Date.now();
    const alive = this.ctx.getWebSockets().filter(ws => ws !== except && ws.deserializeAttachment()?.screen && now - this.#heard(ws) < SCREEN_LOST_MS);
    this.#room.setWatching(new Set(alive.map(ws => ws.deserializeAttachment().token)));
  }

  /** Quando si è fatta viva l'ultima volta una connessione. */
  #heard(ws) { return Math.max(ws.deserializeAttachment().at, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0); }

  async webSocketClose(ws) {
    try { ws.close(1000); } catch { /* già chiuso */ }
    if (!this.#room || !ws.deserializeAttachment()?.screen) return;
    this.#countScreens(ws);
    this.#publish();
  }

  async webSocketError() { /* il telefono si ricollega da solo */ }

  /** Se qualcosa è cambiato salva e manda a tutti la vista nuova. */
  #publish() {
    const room = this.#room;
    if (room.version === this.#sentVersion) return;
    this.#sentVersion = room.version;
    this.#save();
    const hits = room.takeHits();
    for (const ws of this.ctx.getWebSockets()) {
      const token = ws.deserializeAttachment()?.token;
      if (!token) continue;
      const screen = room.screenOf(token);
      const view = screen ? room.screenView(screen) : attempt(() => room.view(room.auth(token), false));
      if (view.error) {
        this.#dismiss(ws, view);
        continue;
      }
      this.#send(ws, { t: 'state', view });
      for (const { to, from, what } of hits) if (to === view.me) this.#send(ws, { t: 'hit', from, what });
    }
  }

  #dismiss(ws, { error }) {
    this.#send(ws, { t: 'gone', error });
    ws.close(1000);
  }

  #send(ws, message) {
    try { ws.send(JSON.stringify(message)); } catch { /* si è appena chiuso */ }
  }

  // ---------------------------------------------------------------- orologio

  #now() {
    return this.#frozenAt ?? Date.now() - this.#offset;
  }

  #resume() {
    this.#lonelySince = Date.now();
    if (this.#ticker) return;
    if (this.#frozenAt !== null) this.#offset = Date.now() - this.#frozenAt;
    this.#frozenAt = null;
    this.#ticker = setInterval(() => this.#tick(), TICK_MS);
  }

  #tick() {
    const wall = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const phone = ws.deserializeAttachment();
      if (!phone) continue;
      if (wall - this.#heard(ws) > SILENT_MS) ws.close(1001, 'Silenzio');
      else if (!phone.screen) this.#lonelySince = wall;
    }
    this.#countScreens();
    this.#room.tick();
    this.#publish();
    this.#runErrand();
    const lonely = wall - this.#lonelySince > FREEZE_MS;
    if (lonely || wall - this.#savedAt >= SAVE_MS) this.#save(true);
    if (lonely) {
      this.#frozenAt = this.#now();
      clearInterval(this.#ticker);
      this.#ticker = null;
    }
  }

  async #runErrand() {
    const { game } = this.#room;
    const errand = this.#errand ? null : game?.errand();
    if (!errand) return;
    this.#errand = true;
    let result = null;
    try {
      result = await errand((...args) => fetch(...args));
    } catch (e) {
      console.warn(e.message);
    }
    this.#errand = false;
    // Intanto la stanza può aver cambiato gioco, o essersi chiusa.
    if (this.#room?.game === game) game.deliver(result);
  }

  // ---------------------------------------------------------------- memoria

  /**
   * Salva la partita, che così sopravvive ai riavvii di Cloudflare. Le bozze cambiano di continuo, quindi si
   * scrivono solo con drafts. Senza un await in mezzo, Cloudflare scrive tutto insieme o niente.
   */
  #save(drafts = false) {
    const sql = this.#sql;
    const room = this.#room;
    sql.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY, protocol INTEGER, json TEXT, clock INTEGER, wall INTEGER)');
    sql.exec('CREATE TABLE IF NOT EXISTS piece (id TEXT PRIMARY KEY, json TEXT)');
    const pieces = new Map([
      ...[...room.game?.pieces ?? []].map(([id, piece]) => [`piece ${id}`, piece]),
      ...[...room.game?.drafts ?? []].map(([id, draft]) => [`draft ${id}`, draft]),
      ...[...room.histories].map(([id, history]) => [`seen ${id}`, history]),
    ]);
    for (const id of this.#saved.keys()) {
      if (pieces.has(id)) continue;
      sql.exec('DELETE FROM piece WHERE id = ?', id);
      this.#saved.delete(id);
    }
    for (const [id, piece] of pieces) {
      if (this.#saved.get(id) === piece || (id.startsWith('draft') && !drafts)) continue;
      sql.exec('INSERT OR REPLACE INTO piece (id, json) VALUES (?, ?)', id, JSON.stringify(piece));
      this.#saved.set(id, piece);
    }
    sql.exec('INSERT OR REPLACE INTO room (id, protocol, json, clock, wall) VALUES (1, ?, ?, ?, ?)',
      PROTOCOL, JSON.stringify(room), this.#now(), Date.now());
    if (drafts) this.#savedAt = Date.now();
  }

  /** Riapre la partita salvata, con l'orologio fermo a dov'era. */
  #restore() {
    if (!this.#sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'room'").toArray().length) return;
    const [row] = this.#sql.exec('SELECT protocol, json, clock FROM room').toArray();
    if (row?.protocol !== PROTOCOL) {
      this.#sql.exec('DELETE FROM room');
      this.#sql.exec('DELETE FROM piece');
      return;
    }
    const pieces = this.#sql.exec('SELECT id, json FROM piece').toArray().map(r => [r.id, JSON.parse(r.json)]);
    this.#saved = new Map(pieces);
    const kind = name => pieces.filter(([id]) => id.startsWith(name)).map(([id, piece]) => [id.split(' ')[1], piece]);
    this.#room = Room.load(JSON.parse(row.json), kind('piece'), kind('draft'), () => this.#now(), chance);
    this.#room.histories = kind('seen');
    this.#frozenAt = row.clock;
    if (this.ctx.getWebSockets().some(ws => !ws.deserializeAttachment()?.screen)) this.#resume();
  }

  /** Chiude le stanze abbandonate. */
  async alarm() {
    if (this.#room) {
      const last = this.#ticker ? Date.now() : this.#sql.exec('SELECT wall FROM room').one().wall;
      if (Date.now() - last < ROOM_TTL_MS) {
        await this.ctx.storage.setAlarm(last + ROOM_TTL_MS + 1000);
        return;
      }
    }
    this.#room = null;
    for (const ws of this.ctx.getWebSockets()) this.#dismiss(ws, NO_ROOM);
    this.#saved.clear();
    await this.ctx.storage.deleteAll();
  }
}
