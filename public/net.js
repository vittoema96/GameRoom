import { keepAwake } from '/awake.js';
import { history } from '/seen.js';

/** Senza limite, una richiesta persa nel cambio di rete bloccherebbe il gioco per minuti. */
const TIMEOUT_MS = 6000;
const PING_MS = 3000;
const LOST_MS = 8000;
/** Al risveglio, o quando cambia la rete, la connessione deve rispondere entro questo tempo. */
const PROBE_MS = 3000;
const RETRY_MS = [300, 1000, 2000, 4000];

const failure = (error, status) => Object.assign(new Error(error), { status });

/** Una richiesta singola. L'errore ha status se il server ha risposto di no, e non ce l'ha se non ha risposto. */
export async function request(method, path, body) {
  const headers = body ? { 'Content-Type': 'application/json' } : {};
  const res = await fetch(path, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  const data = await res.json();
  if (!res.ok) throw failure(data.error, res.status);
  return data;
}

/**
 * Il filo tra un telefono e la sua stanza: un WebSocket che si riapre da solo. A ogni cambiamento arriva la vista intera,
 * quindi dopo un buco di rete basta l'ultima.
 *
 * onState(view) a ogni novità, onHit({ from, what }) se qualcuno ci lancia qualcosa, onOnline(bool) quando la rete va e viene, onGone(messaggio) se non si è più in stanza.
 */
export class Link {
  #session;
  #on;
  #ws = null;
  #ended = false;
  #failures = 0;
  #heard = 0;
  #retry = 0;
  #probe = 0;
  #actions = new Map();
  #nextId = 1;
  #timer = setInterval(() => this.#check(), PING_MS);
  #wake = () => { if (!document.hidden) this.#revive(); };

  constructor(session, on) {
    this.#session = session;
    this.#on = on;
    document.addEventListener('visibilitychange', this.#wake);
    window.addEventListener('online', this.#wake);
    keepAwake(true);
    this.#open();
  }

  /** Manda un'azione e aspetta la risposta: se la rete manca fallisce, e tocca a chi chiama riprovare. */
  act(body) {
    if (this.#ws?.readyState !== WebSocket.OPEN) return Promise.reject(failure('Connessione persa'));
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.#actions.delete(id); reject(failure('Il server non risponde')); }, TIMEOUT_MS);
      this.#actions.set(id, error => {
        clearTimeout(timer);
        if (error) reject(error);
        else resolve();
      });
      this.#send({ t: 'act', id, body });
    });
  }

  end() {
    this.#ended = true;
    keepAwake(false);
    clearInterval(this.#timer);
    clearTimeout(this.#retry);
    document.removeEventListener('visibilitychange', this.#wake);
    window.removeEventListener('online', this.#wake);
    this.#drop();
  }

  #send(message) { this.#ws.send(JSON.stringify(message)); }

  #open() {
    clearTimeout(this.#retry);
    this.#heard = Date.now();
    const ws = new WebSocket(`${location.origin.replace('http', 'ws')}/api/socket/${this.#session.room}`);
    this.#ws = ws;
    ws.onopen = () => this.#send({ t: 'hello', token: this.#session.token, seen: this.#session.screen ? undefined : history() });
    ws.onmessage = e => this.#receive(JSON.parse(e.data));
    ws.onclose = () => this.#lost();
  }

  #receive(message) {
    this.#heard = Date.now();
    if (message.t === 'state') {
      this.#failures = 0;
      this.#on.onOnline(true);
      this.#on.onState(message.view);
    } else if (message.t === 'done') {
      this.#actions.get(message.id)?.(message.error ? failure(message.error, message.status) : null);
      this.#actions.delete(message.id);
    } else if (message.t === 'hit') {
      this.#on.onHit(message);
    } else if (message.t === 'gone') {
      this.end();
      this.#on.onGone(message.error);
    }
  }

  /** Un telefono bloccato, o che ha cambiato rete, può credere aperta una connessione che non c'è più. */
  #check() {
    if (!this.#ws) return;
    if (Date.now() - this.#heard > LOST_MS) {
      this.#lost();
    } else if (this.#ws.readyState === WebSocket.OPEN) {
      // A uno schermo comune risponde Cloudflare senza svegliare la stanza, che altrimenti resterebbe accesa per lui: vedi LOOK in src/worker.js.
      this.#send({ t: this.#session.screen ? 'look' : 'ping' });
    }
  }

  /** Schermo riacceso o rete tornata: non si aspettano i tempi normali, perché chi guarda vuole giocare subito. */
  #revive() {
    this.#failures = 0;
    if (this.#ws?.readyState !== WebSocket.OPEN) {
      // Un tentativo partito sulla rete di prima può restare appeso per secondi.
      this.#drop();
      this.#open();
      return;
    }
    this.#check();
    if (!this.#ws) return;
    const asked = Date.now();
    clearTimeout(this.#probe);
    this.#probe = setTimeout(() => { if (this.#ws && this.#heard < asked) this.#lost(); }, PROBE_MS);
  }

  #lost() {
    if (this.#ended) return;
    this.#drop();
    this.#on.onOnline(false);
    this.#retry = setTimeout(() => this.#open(), RETRY_MS[Math.min(this.#failures++, RETRY_MS.length - 1)]);
  }

  #drop() {
    if (this.#ws) {
      this.#ws.onopen = this.#ws.onmessage = this.#ws.onclose = null;
      this.#ws.close();
      this.#ws = null;
    }
    clearTimeout(this.#retry);
    clearTimeout(this.#probe);
    for (const settle of this.#actions.values()) settle(failure('Connessione persa'));
    this.#actions.clear();
  }
}
