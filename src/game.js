import { GameError } from './errors.js';
import { integer, string } from './input.js';
import { BOT_MS, GAP_MS, ITEMS, MAX_THROWS, quietMs, SAFE_MS } from './throws.js';

/** Margine dopo lo zero, per ricevere l'ultima bozza dai telefoni. */
const GRACE_MS = 1000;
/** Quanto resta a video la presentazione del gioco, se non sono tutti pronti prima. */
const INTRO_MS = 30_000;
/** Fasi in cui ognuno dice solo se è pronto. */
const PAUSES = ['INTRO', 'BREAK'];

/**
 * Base di ogni gioco: fasi a tempo, conferme, pause in cui ognuno dà il pronto, comandi di debug. Non conosce la rete, e
 * il tempo avanza solo con tick(). Un gioco la estende e riempie i metodi in fondo.
 *
 * I campi pubblici sono dati semplici, perché finiscono nella partita salvata: niente Map, funzioni o riferimenti in
 * comune, ci si cita per id. Quello che riguarda un giocatore sta in p.game, che la stanza svuota tra un gioco e l'altro.
 */
export class Game {
  /**
   * Dati del gioco: nome, descrizione, quanti si deve essere almeno. Con closing è il finale della serata: sta sempre per ultimo, dopo
   * almeno un gioco a punti, e finito quello si va subito alla classifica totale.
   */
  static INFO = { name: '', tagline: '', minPlayers: 2 };
  static SETTINGS = {};
  /** Le domande tra cui pesca pickFresh, o null. */
  static POOL = null;
  /** Fasi in ordine, senza INTRO e BREAK e con FINAL per ultima. Quelle con un nome si raggiungono con debugJump. */
  static PHASES = [['FINAL', 'Finale']];
  /** Fasi che finiscono prima se hanno confermato tutti. */
  static TOGETHER = [];
  /** Fasi in cui non si manda niente: allo zero si passa subito oltre. */
  static SHOWS = [];
  /** Fasi in cui chi ha finito può lanciare pomodori e reazioni a chi non ha finito: vedi throws.js. */
  static THROWS = [];

  /**
   * Quanto si gioca con ogni durata, in count: { short, medium, long }, ognuna con gli stessi valori di SETTINGS. Cambia la
   * quantità, come le domande o i turni, non i secondi: anche in una partita corta c'è il tempo per pensare.
   */
  static lengths() { return { short: {}, medium: {}, long: {} }; }
  /** Altri valori iniziali che dipendono da quanti si è. */
  static usual() { return {}; }

  /**
   * I secondi che bastano per le fasi che finiscono prima se hanno confermato tutti, con le chiavi di SETTINGS: il tempo di leggere,
   * pensare e rispondere, contando il più lento. Sono ipotesi, non misure. Una fase che dura sempre tutto il suo tempo non c'è.
   */
  static QUICK = {};
  /** Quanto dura con queste impostazioni e questi giocatori, se ogni fase usa tutto il suo tempo. Con quick si tocca «Avanti» appena si è letto. */
  static estimateMs() { return 0; }
  /** Quanto dura al minimo e al massimo. */
  static estimate(settings, n) {
    const quick = Object.fromEntries(Object.entries(this.QUICK).map(([key, seconds]) => [key, Math.min(seconds, settings[key])]));
    return { min: this.estimateMs({ ...settings, ...quick }, n, true), max: this.estimateMs(settings, n, false) };
  }

  #room;
  #pieces = new Map();
  #drafts = new Map();
  /** Vero mentre si chiude un gioco mai cominciato: la sua prima domanda non la vede nessuno. */
  #unseen = false;

  constructor(room, settings) {
    this.#room = room;
    this.settings = settings;
    this.phase = null;
    /** La fase che sta per cominciare, quando phase è BREAK; START nella presentazione. */
    this.next = null;
    this.phaseMs = 0;
    this.endsAt = 0;
    /** Dopo quanto la rivelazione in corso è finita e si può toccare «Avanti», o null dove non c'è. beat cambia a ogni fase. */
    this.revealMs = null;
    this.beat = 0;
    /** Quando un bot tirerà qualcosa, o null se in questa fase l'ha già fatto. */
    this.botThrowAt = null;
    this.paused = false;
    this.pausedRemaining = 0;
    /** Perché il gioco è finito prima del tempo: 'host' se l'ha chiuso lui, 'few' se si è rimasti in troppo pochi. */
    this.stopped = null;
    /** L'ultima domanda uscita: { code, counts }, con quante volte l'ha vista ognuno, per id. */
    this.shown = null;
  }

  static load(room, saved, pieces, drafts) {
    const game = Object.assign(new this(room, saved.settings), saved);
    game.#pieces = new Map(pieces);
    game.#drafts = new Map(drafts);
    return game;
  }

  /** Oggetti pesanti che non cambiano più, per id: si salvano una volta sola e i telefoni li scaricano a parte. */
  get pieces() { return this.#pieces; }
  /** Oggetti pesanti in lavorazione, per id del giocatore: si salvano ogni pochi secondi. */
  get drafts() { return this.#drafts; }

  get players() { return this.#room.players; }
  get rnd() { return this.#room.rnd; }
  /** Un oggetto di dati semplici che resta da una partita all'altra di questo gioco, finché vive la stanza. */
  get memory() { return this.#room.memory; }
  /** I punti fatti da ognuno nei giochi già finiti della serata, per id. */
  get earned() { return this.#room.earned; }
  /** Il gioco è finito: tocca all'host passare oltre. */
  get over() { return this.phase === 'FINAL'; }
  get timed() { return this.phase !== 'FINAL'; }
  get remaining() { return this.paused ? this.pausedRemaining : Math.max(0, this.endsAt - this.#room.now); }

  /** Un id mai usato in questa stanza. */
  newId(prefix) { return this.#room.newId(prefix); }
  nameOf(id) { return this.#room.names[id]; }
  changed() { this.#room.changed(); }
  event(text) { this.#room.event(text); }

  /** La posizione in POOL di una domanda nuova: quella che i presenti hanno visto meno, anche in altre stanze. Da chiamare quando la si mostra. */
  pickFresh() {
    const { question, code, counts } = this.#room.ask(this.constructor.POOL, !this.#unseen);
    this.shown = { code, counts };
    return question;
  }

  /**
   * Qualcosa da chiedere a un altro sito, o null: una funzione che riceve fetch e restituisce una promessa. La esegue il server, una alla volta,
   * intanto che si gioca, e passa a deliver il risultato, o null se è andata male. Il gioco non deve mai aspettarla.
   */
  errand() { return null; }
  deliver() {}

  // ---------------------------------------------------------------- fasi

  /**
   * Con revealMs, finita la rivelazione, compare «Avanti»: quando l'hanno toccato tutti si passa oltre. Chi non lo tocca vede tutto
   * fino in fondo.
   */
  enter(phase, ms, revealMs = null) {
    const { now } = this.#room;
    this.phase = phase;
    this.phaseMs = ms;
    this.revealMs = revealMs;
    this.beat++;
    this.botThrowAt = now + BOT_MS;
    this.endsAt = now + ms;
    this.pausedRemaining = ms;
    this.#drafts.clear();
    for (const p of this.players) {
      const wait = Math.min(1000 + this.rnd.int(3000), Math.trunc(ms / 2));
      // I bot non fanno aspettare chi ha già visto la rivelazione.
      Object.assign(p.game, { done: false, botAt: now + (revealMs === null ? wait : 0), thrown: 0, thrownAt: null, hitAt: null }, this.freshPhase());
    }
    this.event(`Fase ${phase}`);
  }

  /** La presentazione del gioco, prima di cominciare: è uguale per tutti i giochi, e start() arriva dopo. */
  open() {
    this.next = 'START';
    this.enter('INTRO', INTRO_MS);
  }

  /** Chiude la fase in corso e passa oltre. */
  proceed() {
    if (this.phase === 'INTRO') this.start();
    else this.advance();
  }

  /** Pausa prima di una fase: si riparte quando sono tutti pronti, o allo scadere del tempo. */
  waitForReady(next, ms) {
    this.next = next;
    this.enter('BREAK', ms);
  }

  /** Il gioco finisce subito, con i punti fatti fin qui. */
  stop(reason) {
    if (this.over) return;
    // Anche dal menu iniziale si arriva a una classifica, con tutti a zero.
    this.#unseen = this.phase === 'INTRO';
    if (this.#unseen) this.start();
    this.settle();
    this.paused = false;
    this.stopped = reason;
    this.finish();
  }

  finish() {
    this.phase = 'FINAL';
    this.event('Gioco finito');
    this.#room.gameOver();
  }

  requirePhase(expected) {
    if (this.phase !== expected) throw new GameError('Troppo tardi: la fase è cambiata');
  }

  setDone(p, done) {
    if (p.game.done !== done) {
      p.game.done = done;
      this.event(p.name + (done ? ' conferma' : ' ci ripensa'));
    }
    this.advanceIfAllDone();
  }

  tick() {
    if (!this.timed || this.paused) return;
    const { now } = this.#room;
    for (const p of this.players) if (p.bot && !p.game.done && now >= p.game.botAt) this.#fill(p);
    this.#botThrow();
    this.advanceIfAllDone();
    const grace = PAUSES.includes(this.phase) || this.constructor.SHOWS.includes(this.phase) ? 0 : GRACE_MS;
    if (this.timed && now >= this.endsAt + grace) this.proceed();
  }

  /** Chi è disconnesso non blocca gli altri; se non resta nessun umano collegato decide solo il timer. */
  advanceIfAllDone() {
    const together = PAUSES.includes(this.phase) || this.constructor.TOGETHER.includes(this.phase) || this.revealMs !== null;
    if (this.paused || !together) return;
    const online = this.players.filter(p => p.connected);
    if (online.some(p => !p.bot) && online.every(p => p.game.done)) this.proceed();
  }

  /** Pronto per la fase successiva, o ci ripensa. next evita che un tocco in ritardo valga per la pausa dopo. */
  ready(p, next, done) {
    if (!PAUSES.includes(this.phase) || this.next !== next) throw new GameError('Fase già avviata');
    this.setDone(p, done);
  }

  /** Quanto manca perché compaia «Avanti», o null se in questa fase non c'è. */
  get nextMs() { return this.revealMs === null ? null : Math.max(0, this.revealMs - (this.phaseMs - this.remaining)); }

  /** Ha visto abbastanza. beat evita che un tocco in ritardo valga per la rivelazione dopo. */
  #seenEnough(p, beat) {
    if (beat !== this.beat || this.nextMs !== 0) throw new GameError('Troppo tardi: la fase è cambiata');
    this.setDone(p, true);
  }

  act(p, body) {
    if (body.type === 'ready') this.ready(p, string(body.next), body.done === true);
    else if (body.type === 'next') this.#seenEnough(p, integer(body.beat));
    else if (body.type === 'throw') this.throwAt(p, string(body.to), string(body.what));
    else if (this.play(p, body) === false) throw new GameError('Azione sconosciuta', 400);
  }

  // ---------------------------------------------------------------- pomodori e reazioni

  /** Quanto manca prima che smettano i lanci, o 0 se adesso non si lancia. */
  get #throwingMs() {
    if (!this.#room.throws || !this.constructor.THROWS.includes(this.phase)) return 0;
    return Math.max(0, this.remaining - quietMs(this.phaseMs));
  }

  /** Millesimi che restano di un'attesa cominciata a since, o 0. */
  #left(since, ms) { return since === null ? 0 : Math.max(0, since + ms - this.#room.now); }

  /** A chi può lanciare p: chi è in linea e ha ancora da fare. */
  #targets(p) { return this.players.filter(t => t !== p && t.connected && !t.game.done); }

  throwAt(p, to, what) {
    if (!ITEMS.includes(what)) throw new GameError('Oggetto sconosciuto', 400);
    if (!this.#throwingMs) throw new GameError('Troppo tardi per lanciare');
    if (!p.game.done) throw new GameError('Prima finisci la tua parte');
    if (p.game.thrown >= MAX_THROWS) throw new GameError('Hai finito i lanci');
    if (this.#left(p.game.thrownAt, GAP_MS)) throw new GameError('Aspetta un attimo prima di lanciare ancora');
    const target = this.#targets(p).find(t => t.id === to);
    if (!target) throw new GameError('Troppo tardi: ha già finito');
    if (this.#left(target.game.hitAt, SAFE_MS)) throw new GameError(`${target.name} ne ha appena preso uno`);
    const { now } = this.#room;
    p.game.thrown++;
    p.game.thrownAt = now;
    target.game.hitAt = now;
    this.#room.hit(target, p.name, what);
    this.changed();
  }

  /** Un bot che ha finito tira una cosa a caso a una persona. */
  #botThrow() {
    if (this.botThrowAt === null || this.#room.now < this.botThrowAt || !this.#throwingMs) return;
    const bot = this.players.find(p => p.bot && p.game.done);
    const people = bot ? this.#targets(bot).filter(t => !t.bot && !this.#left(t.game.hitAt, SAFE_MS)) : [];
    if (!people.length) return;
    this.botThrowAt = null;
    this.throwAt(bot, people[this.rnd.int(people.length)].id, ITEMS[this.rnd.int(ITEMS.length)]);
  }

  /** Per chi può lanciare: quanti ne ha, quanto deve aspettare, tra quanto si smette e a chi, con quanto manca prima che si possa colpire. */
  #throwsView(me) {
    const { done, thrown, thrownAt } = me.game;
    const endsMs = this.#throwingMs;
    if (!done || !endsMs) return null;
    return {
      left: MAX_THROWS - thrown, waitMs: this.#left(thrownAt, GAP_MS), endsMs,
      targets: this.#targets(me).map(t => ({ id: t.id, name: t.name, safeMs: this.#left(t.game.hitAt, SAFE_MS) })),
    };
  }

  #fill(p) {
    if (!PAUSES.includes(this.phase)) this.autofill(p);
    p.game.done = true;
    this.changed();
  }

  // ---------------------------------------------------------------- debug

  debugPause(pause) {
    if (!this.timed || pause === this.paused) return;
    if (pause) this.pausedRemaining = this.remaining;
    else this.endsAt = this.#room.now + this.pausedRemaining;
    this.paused = pause;
    this.event(pause ? 'Debug: pausa' : 'Debug: ripresa');
  }

  debugAddTime(ms) {
    if (!this.timed) return;
    if (this.paused) this.pausedRemaining = Math.max(0, this.pausedRemaining + ms);
    else this.endsAt = Math.max(this.#room.now, this.endsAt + ms);
    this.phaseMs = Math.max(this.phaseMs, this.remaining);
    this.event(`Debug: tempo ${ms > 0 ? '+' : ''}${Math.trunc(ms / 1000)}s`);
  }

  debugAutofill() {
    if (!this.timed) return;
    for (const p of this.players) if (!p.game.done) this.#fill(p);
    this.advanceIfAllDone();
  }

  /** Gioca da solo fino all'inizio della fase richiesta. */
  debugJump(target) {
    if (this.over || this.passed(target)) throw new GameError(`La fase ${target} è già passata`);
    do {
      if (this.timed) for (const p of this.players) if (!p.game.done) this.#fill(p);
      this.proceed();
    } while (this.phase !== target && !this.over);
  }

  /** Vero se alla fase non si arriva più. */
  passed(target) {
    const order = this.constructor.PHASES.map(([phase]) => phase);
    if (!order.includes(target)) throw new GameError('Fase sconosciuta', 400);
    // In pausa la fase raggiunta è ancora quella prima della prossima.
    const reached = this.phase === 'BREAK' ? order.indexOf(this.next) - 1 : order.indexOf(this.phase);
    return order.indexOf(target) <= reached;
  }

  // ---------------------------------------------------------------- viste

  view(me, withDrafts) {
    const v = { phase: this.phase, paused: this.paused };
    if (PAUSES.includes(this.phase)) v.next = this.next;
    if (this.over) Object.assign(v, { standings: this.ranking(), stopped: this.stopped });
    if (this.timed) Object.assign(v, { remainingMs: this.remaining, totalMs: this.phaseMs });
    if (this.constructor.SHOWS.includes(this.phase)) Object.assign(v, { nextMs: this.nextMs, beat: this.beat });
    const throwing = this.#throwsView(me);
    if (throwing) v.throwing = throwing;
    // Il telefono se lo segna, per la prossima stanza.
    const count = this.shown?.counts[me.id];
    if (count && this.knows(me)) v.seen = [this.shown.code, ...count];
    // Durante la presentazione il gioco non è ancora preparato.
    return this.phase === 'INTRO' ? v : Object.assign(v, this.phaseView(me, withDrafts));
  }

  /** La classifica dei giocatori con i nomi, dal primo all'ultimo, o null. */
  ranking() {
    return this.standings()?.map(({ id, points }) => ({ id, name: this.nameOf(id), points })).sort((a, b) => b.points - a.points) ?? null;
  }

  // ---------------------------------------------------------------- da riempire in ogni gioco

  /** Prepara la partita ed entra nella prima fase. */
  start() { throw new Error('start mancante'); }
  /** Chiude la fase in corso, per il tempo scaduto o perché hanno finito tutti, e passa alla successiva. */
  advance() { throw new Error('advance mancante'); }
  /** Il gioco si chiude a metà: assegna i punti già guadagnati ma non ancora dati. */
  settle() {}
  /** Un'azione di un telefono, da controllare. Restituisce false se non la conosce. */
  play() { return false; }
  /** Fa la mossa al posto di un bot, o di tutti nel debug, conservando quello che il giocatore ha già fatto. */
  autofill() {}
  /** I punti di tutti a gioco finito, [{ id, points }] con interi da 0 in su, o null se il gioco non ne dà. Solo un finale può toglierne. */
  standings() { return null; }
  /** I campi di p.game da azzerare all'inizio di ogni fase. */
  freshPhase() { return {}; }
  /** Ciò che può vedere un giocatore. withDrafts chiede anche il lavoro in corso, per chi si ricollega. */
  phaseView() { return {}; }
  /** Stato di un giocatore visto dagli altri. Come secondo argomento riceve chi guarda, che nelle viste di prova non c'è. */
  playerView(p) { return { done: p.game.done }; }
  /** Vero se il giocatore può sapere qual è la domanda in corso. */
  knows() { return true; }
  /** Un pezzo come lo scaricano i telefoni: senza ciò che non devono ancora sapere. */
  pieceView(piece) { return piece; }
  /** Stato completo per le prove. */
  debugView() { return {}; }
  debugPlayer() { return {}; }
}
