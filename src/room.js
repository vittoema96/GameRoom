import { GameError } from './errors.js';
import { GAMES } from './games/index.js';
import { integer, list, string, tidy } from './input.js';
import { codesOf, leastSeen, merge, parseHistory } from './seen.js';
import { defaults, LENGTHS } from './settings.js';

/**
 * Versione delle viste, delle azioni e dello stato salvato, da aumentare insieme a quella di public/room.js quando
 * cambiano. Chi ha la pagina vecchia aperta viene avvisato, e le partite salvate con un'altra versione si chiudono.
 */
export const PROTOCOL = 48;

export const MAX_PLAYERS = 20;
export const MAX_NAME = 14;
/** Gli schermi comuni, come un PC o una TV: non sono giocatori e non occupano posti. Da lontano ce n'è uno per casa, quindi tanti quanti i giocatori. */
export const MAX_SCREENS = MAX_PLAYERS;
/** Chi guarda da uno schermo comune: per i giochi è uno che non ha ancora finito, così non gli dicono niente in più. */
const WATCHER = { id: '', name: '', game: {} };

const DISCONNECT_MS = 8000;
/** A partita iniziata, da un altro telefono si riprende il proprio posto solo dopo questa assenza: il codice ce l'hanno tutti. */
const TAKEOVER_MS = 60_000;
const HOST_MIGRATION_MS = 20_000;
/** In lobby si esce spesso dal browser, per esempio per mandare l'invito: si aspetta di più. */
const LOBBY_HOST_MS = 120_000;
const LOBBY_KICK_MS = 10 * 60_000;
/** I colori si danno a gruppi di dieci, dai più diversi tra loro: finito un gruppo si passa al successivo. Le tinte stanno in public/room.js. */
const COLOR_GROUP = 10;
const LOG_SIZE = 200;
/** Il posto del finale in fondo alla serata, finché non si è estratto quale. */
const SURPRISE = 'surprise';

/** Corti, e mai parole segrete di Impostore o Falso d'Autore: sarebbero indizi sbagliati. */
const BOT_NAMES = [
  'Ivo Mito', 'Suor Gin', 'Conte WC', 'Dr Peto', 'Ali Tosi', 'Zia Keta', 'Emo Roidi', 'Don Bidè', 'Nonna LSD', 'Re Flusso',
  'Lady Pus', 'Al Cool', 'Sir Rutto', 'Ema Toma', 'Zio Trip', 'Fra Casso', 'Gas Tone', 'Pap Test', 'Ugo Fogna',
];

/**
 * La stanza: chi c'è, chi è l'host, quali giochi si fanno e in che ordine. Le regole di ogni gioco stanno in games/.
 * Non conosce la rete: l'orologio e il caso arrivano da fuori, quindi una serata intera si può simulare in un test.
 *
 * JSON.stringify(room) è la partita salvata, e Room.load la riapre. I pezzi pesanti dei giochi stanno a parte.
 */
export class Room {
  #clock;
  #rnd;
  #games;
  /** Le domande già viste da ognuno, per id: vedi seen.js. Sono pesanti, quindi si salvano a parte e un cambiamento è un oggetto nuovo. */
  #histories = new Map();
  /** I colpi da consegnare subito a chi li riceve: { to, from, what }. Non si salvano, dopo un attimo non servono più. */
  #hits = [];

  constructor(code, clock, rnd, games = GAMES) {
    this.#clock = clock;
    this.#rnd = rnd;
    this.#games = games;
    this.code = code;
    this.version = 1;
    this.nextId = 1;
    this.players = [];
    /** Gli schermi comuni: { id, token, connected, ready }, con ready se possono suonare. */
    this.screens = [];
    this.host = null;
    /** Nome di chiunque sia passato di qui: i crediti restano anche se uno esce. */
    this.names = {};
    /** Il colore di ognuno, da 0 in su: tra chi è in stanza non ce ne sono due uguali. */
    this.colors = {};
    /** Id dei giochi scelti dall'host, in ordine: all'inizio nessuno. */
    this.playlist = [];
    /** I Gran Finali tra cui estrarre quello che chiude la serata: nessuno, uno solo, o più d'uno per farlo a sorpresa. */
    this.closing = [];
    /** Quello estratto, da quando comincia. */
    this.drawn = null;
    /** Quanto dura la partita, uguale per tutti i giochi, e le impostazioni che l'host ha cambiato a mano, per id del gioco. */
    this.length = 'medium';
    this.changes = {};
    /** Con la votazione la scaletta la decidono i voti: ballots ha i giochi scelti da ognuno, per id del giocatore. */
    this.voting = false;
    this.ballots = {};
    /** Se durante i giochi si possono lanciare pomodori e reazioni: vedi throws.js. */
    this.throws = true;
    /** Posizione nella scaletta del gioco in corso; in lobby game è null. */
    this.position = 0;
    this.game = null;
    /** Punti dei giochi già finiti in questa serata: { game, points }, con i punti per id del giocatore. */
    this.played = [];
    /** Classifica totale, mostrata dopo l'ultimo gioco: { at, games, ids, rows }. won sono i giochi vinti da ognuno, anche a pari merito. */
    this.finale = null;
    /** Quello che ogni gioco ricorda da una partita all'altra, per id del gioco. */
    this.memories = {};
    /** L'ultimo avviso per tutti, come l'uscita di qualcuno: { at, text }. I telefoni lo mostrano quando cambia. */
    this.notice = null;
    this.log = [];
  }

  static load(saved, pieces, drafts, clock, rnd, games = GAMES) {
    const room = Object.assign(new Room(saved.code, clock, rnd, games), saved);
    if (saved.game) room.game = games[room.playing].load(room, saved.game, pieces, drafts);
    return room;
  }

  get now() { return this.#clock(); }
  get rnd() { return this.#rnd; }
  get histories() { return this.#histories; }
  set histories(entries) { this.#histories = new Map(entries); }
  /** La memoria del gioco in corso. */
  get memory() { return (this.memories[this.playing] ??= {}); }
  /** Id del gioco in corso. */
  get playing() { return this.program[this.position]; }
  /** I giochi che possono chiudere la serata: stanno fuori dalla scaletta e se ne fa uno solo. */
  get #closers() { return Object.keys(this.#games).filter(id => this.#games[id].INFO.closing); }
  /** Quello che la chiude, o SURPRISE finché non si sa. */
  get #closer() { return this.drawn ?? (this.closing.length > 1 ? SURPRISE : this.closing[0]); }
  /** Tutto quello che si gioca: la scaletta e, se c'è, il finale. */
  get program() { return this.closing.length ? [...this.playlist, this.#closer] : this.playlist; }
  /** Nome e minimo di giocatori di un gioco, anche del finale a sorpresa: per quello basta che uno si possa fare. */
  #info(id) {
    return id === SURPRISE ? { name: 'Gran Finale a sorpresa', minPlayers: Math.min(...this.closing.map(c => this.#games[c].INFO.minPlayers)) } : this.#games[id].INFO;
  }

  newId(prefix) { return `${prefix}${this.nextId++}`; }

  // ---------------------------------------------------------------- giocatori

  join(rawName) {
    const name = tidy(rawName);
    if (!name) throw new GameError('Scrivi il tuo nome');
    if (name.length > MAX_NAME) throw new GameError(`Nome troppo lungo: massimo ${MAX_NAME} caratteri`);
    const known = this.players.find(p => !p.bot && sameName(p.name, name));
    return known && !known.connected ? this.#rejoin(known) : this.#add(name, false);
  }

  /** Telefono scarico o cambiato: con lo stesso nome si riprende il proprio posto, se non è più collegato. */
  #rejoin(p) {
    const playing = this.game || this.finale;
    // Senza nessuno in linea l'orologio può essere fermo, e non c'è nessuno da ingannare.
    if (playing && !p.left && this.now - p.lastSeen < TAKEOVER_MS && this.players.some(x => !x.bot && x.connected)) {
      throw new GameError(`${p.name} è ancora in partita: da un altro telefono si rientra dopo un minuto di assenza`);
    }
    p.token = this.#rnd.id();
    if (playing) this.#tell(p.left ? `${p.name} è di nuovo in partita` : `${p.name} è in partita da un altro telefono`);
    p.left = false;
    this.seen(p);
    return p;
  }

  #tell(text) {
    // L'host che esce e il suo successore sono una notizia sola.
    const same = this.notice?.at === this.now;
    this.notice = { at: this.now, text: same ? `${this.notice.text}. ${text}` : text };
    this.event(text);
  }

  #add(name, bot) {
    if (this.game || this.finale) throw new GameError('La partita è già iniziata');
    if (this.players.length >= MAX_PLAYERS) throw new GameError(`Stanza piena: massimo ${MAX_PLAYERS} giocatori`);
    if (this.players.some(p => sameName(p.name, name))) throw new GameError(`C'è già qualcuno che si chiama ${name}`);
    const p = {
      id: this.newId('p'),
      /** Cambia quando il giocatore rientra da un altro telefono: il vecchio resta fuori. */
      token: this.#rnd.id(),
      name,
      bot,
      lastSeen: this.now,
      connected: true,
      left: false,
      /** Lo stato di questo giocatore nel gioco in corso: lo gestisce il gioco. */
      game: {},
    };
    this.colors[p.id] = this.#freeColor();
    this.players.push(p);
    // In più persone la maggioranza si alza.
    this.#countVotes();
    this.names[p.id] = name;
    if (!this.host && !bot) this.host = p.id;
    this.event(`${name} è in stanza${bot ? ' (bot)' : ''}`);
    return p;
  }

  /** A caso tra quelli liberi, cominciando dai più diversi. */
  #freeColor() {
    const taken = new Set(this.players.map(p => this.colors[p.id]));
    for (let first = 0; ; first += COLOR_GROUP) {
      const free = Array.from({ length: COLOR_GROUP }, (_, k) => first + k).filter(c => !taken.has(c));
      if (free.length) return free[this.#rnd.int(free.length)];
    }
  }

  auth(token) {
    const p = this.players.find(x => !x.bot && !x.left && x.token === token);
    if (!p) throw new GameError('Non sei più in questa stanza', 403);
    return p;
  }

  seen(p) {
    p.lastSeen = this.now;
    if (!p.connected && !p.left) {
      p.connected = true;
      this.event(`${p.name}: di nuovo in linea`);
      if (!this.host) this.#makeHost(p);
    }
  }

  /** Il telefono di un giocatore dice quali domande ha già visto. */
  recall(p, raw) {
    const pools = Object.fromEntries(Object.entries(this.#games).filter(([, G]) => G.POOL).map(([id, G]) => [id, G.POOL]));
    this.#histories.set(p.id, merge(this.#histories.get(p.id), parseHistory(raw, pools)));
  }

  /**
   * Sceglie dal gioco in corso la domanda che i presenti hanno visto meno. Con show la segna come vista. Restituisce la posizione, il
   * codice e il conto aggiornato di ognuno, per id.
   */
  ask(list, show) {
    const id = this.playing;
    const people = this.players.filter(p => !p.bot && !p.left);
    const question = leastSeen(list, id, people.map(p => this.#histories.get(p.id) ?? {}), this.#rnd);
    const code = codesOf(list)[question];
    const counts = {};
    if (show) {
      const at = Math.max(1, Math.floor(this.now / 60_000));
      for (const p of people) {
        const history = this.#histories.get(p.id) ?? {};
        counts[p.id] = [(history[id]?.[code]?.[0] ?? 0) + 1, at];
        this.#histories.set(p.id, { ...history, [id]: { ...history[id], [code]: counts[p.id] } });
      }
    }
    return { question, code, counts };
  }

  addBots(by, count) {
    this.requireHost(by);
    const free = MAX_PLAYERS - this.players.length;
    for (let k = 0; k < Math.min(free, count); k++) {
      this.#add(BOT_NAMES.find(n => !this.players.some(p => sameName(p.name, n))) ?? `Bot ${this.nextId}`, true);
    }
  }

  remove(by, playerId) {
    this.requireHost(by);
    this.#requireLobby();
    const p = this.players.find(x => x.id === playerId && x !== by);
    if (p) this.#drop(p);
  }

  leave(p) {
    if (!this.game && !this.finale) {
      this.#drop(p);
      return;
    }
    // Il posto resta fino al gioco dopo, o alla lobby: chi è uscito per sbaglio rientra con lo stesso nome.
    p.left = true;
    p.connected = false;
    this.#tell(`${p.name} ha lasciato la partita`);
    if (p.id === this.host) {
      this.host = null;
      this.#migrateHost();
    }
    if (!this.game || this.game.over) return;
    if (this.#staying < this.game.constructor.INFO.minPlayers) this.game.stop('few');
    else this.game.advanceIfAllDone();
  }

  /** Quanti sono ancora della partita, bot compresi: chi ha solo perso la rete conta. */
  get #staying() { return this.players.filter(p => !p.left).length; }

  #drop(p) {
    this.players = this.players.filter(x => x !== p);
    this.#histories.delete(p.id);
    p.left = true;
    delete this.ballots[p.id];
    if (!this.game) this.#countVotes();
    this.event(`${p.name} non è più in stanza`);
    if (p.id === this.host) {
      this.host = null;
      this.#migrateHost();
    }
  }

  /** Se non c'è nessuno in linea e l'host è uscito il ruolo resta libero: lo prende il primo che torna. */
  #migrateHost() {
    const next = this.players.find(p => !p.bot && !p.left && p.connected && p.id !== this.host);
    if (next) this.#makeHost(next);
  }

  #makeHost(p) {
    this.host = p.id;
    this.#tell(`Ora l'host è ${p.name}`);
  }

  // ---------------------------------------------------------------- schermi comuni

  /** Uno schermo in più, anche a partita iniziata. Se sono già il massimo prende il posto di uno che non è più collegato. */
  watch() {
    if (this.screens.length >= MAX_SCREENS) {
      const gone = this.screens.find(s => !s.connected);
      if (!gone) throw new GameError(`Ci sono già ${MAX_SCREENS} schermi comuni in questa stanza`);
      this.unwatch(gone);
    }
    const s = { id: this.newId('s'), token: this.#rnd.id(), connected: false, ready: false };
    this.screens.push(s);
    this.changed();
    return s;
  }

  unwatch(s) {
    this.screens = this.screens.filter(x => x !== s);
    this.changed();
  }

  /** Lo schermo con questo token, o undefined. */
  screenOf(token) { return this.screens.find(s => s.token === token); }

  /** Quali schermi sono collegati in questo momento, per token: lo sa solo la rete. */
  setWatching(tokens) {
    for (const s of this.screens) {
      const connected = tokens.has(s.token);
      if (s.connected === connected) continue;
      s.connected = connected;
      if (!connected) s.ready = false;
      this.changed();
    }
  }

  /** Lo schermo dice se può suonare: il browser lo permette solo dopo un tocco. */
  setReady(s, ready) {
    if (s.ready === ready) return;
    s.ready = ready;
    this.changed();
  }

  /** Lo schermo da cui esce la musica al posto dei telefoni: uno solo, o si sentirebbe doppia. */
  get #speaker() { return this.screens.find(s => s.connected && s.ready); }

  // ---------------------------------------------------------------- scaletta e impostazioni

  /** I giochi della serata, in ordine e senza ripetizioni. */
  choose(by, ids) {
    this.requireHost(by);
    this.#requireLobby();
    if (this.voting) throw new GameError('I giochi li decide la votazione');
    if (new Set(ids).size !== ids.length || !ids.every(id => this.#eligible(id))) throw new GameError('Scaletta non valida', 400);
    this.playlist = ids;
    this.event(`Scaletta: ${ids.map(id => this.#games[id].INFO.name).join(', ') || 'vuota'}`);
  }

  /** I giochi che vanno in scaletta: tutti tranne i finali. */
  #eligible(id) { return Object.hasOwn(this.#games, id) && !this.#games[id].INFO.closing; }

  /** L'host sceglie il finale: nessuno, uno, o più d'uno per farlo estrarre. Con la votazione lo decidono i voti. */
  setClosing(by, ids) {
    this.requireHost(by);
    this.#requireLobby();
    if (this.voting) throw new GameError('I giochi li decide la votazione');
    if (new Set(ids).size !== ids.length || !ids.every(id => this.#closers.includes(id))) throw new GameError('Finale non valido', 400);
    this.closing = ids;
    this.event(`Gran Finale: ${ids.map(id => this.#games[id].INFO.name).join(' o ') || 'no'}`);
  }

  /** L'host decide se i giochi li sceglie lui o si votano. */
  setVoting(by, voting) {
    this.requireHost(by);
    this.#requireLobby();
    if (this.voting === voting) return;
    this.voting = voting;
    this.ballots = {};
    // Tornando indietro resta quello che aveva vinto, da ritoccare a mano.
    this.#countVotes();
    this.event(voting ? 'I giochi si votano' : "I giochi li sceglie l'host");
  }

  /** L'host decide se durante i giochi si possono lanciare pomodori e reazioni. */
  setThrows(by, on) {
    this.requireHost(by);
    this.#requireLobby();
    if (this.throws === on) return;
    this.throws = on;
    this.event(`Pomodori e reazioni: ${on ? 'sì' : 'no'}`);
  }

  /** I giochi che un giocatore ha voglia di fare, finali compresi: anche tutti o nessuno. */
  vote(p, ids) {
    this.#requireLobby();
    if (!this.voting) throw new GameError("I giochi li sceglie l'host");
    if (!ids.every(id => Object.hasOwn(this.#games, id))) throw new GameError('Voto non valido', 400);
    this.ballots[p.id] = [...new Set(ids)];
    this.#countVotes();
    this.event(`${p.name} vota ${this.ballots[p.id].map(id => this.#games[id].INFO.name).join(', ') || 'nessun gioco'}`);
  }

  #votersOf(id) {
    return this.players.filter(p => this.ballots[p.id]?.includes(id)).map(p => p.id);
  }

  /** Quanti voti servono: più della metà delle persone in stanza. I bot non votano e non contano. */
  get #majority() { return Math.floor(this.players.filter(p => !p.bot).length / 2) + 1; }

  /**
   * Si giocano quelli che vuole più della metà, dal più votato. Se non ci arriva nessuno il più votato, o tutti quelli a pari merito.
   * Il finale invece si fa solo se più della metà ne vuole almeno uno: vince il più votato, e a pari merito si estrae.
   */
  #countVotes() {
    if (!this.voting) return;
    const count = id => this.#votersOf(id).length;
    const votes = Object.keys(this.#games).filter(id => this.#eligible(id)).map(id => [id, count(id)]).sort((a, b) => b[1] - a[1]);
    const needed = Math.max(1, Math.min(this.#majority, votes[0][1]));
    this.playlist = votes.filter(([, n]) => n >= needed).map(([id]) => id);
    const closers = this.#closers;
    const wanting = this.players.filter(p => this.ballots[p.id]?.some(id => closers.includes(id))).length;
    const top = Math.max(0, ...closers.map(count));
    this.closing = wanting >= this.#majority ? closers.filter(id => count(id) === top) : [];
  }

  changeSetting(by, gameId, key, value) {
    this.requireHost(by);
    this.#requireLobby();
    const { SETTINGS, INFO } = this.#gameClass(gameId);
    if (!Object.hasOwn(SETTINGS, key)) throw new GameError('Impostazione sconosciuta', 400);
    const s = SETTINGS[key];
    const kept = Math.max(s.min, Math.min(s.max, value));
    const mine = (this.changes[gameId] ??= {});
    if (kept === this.#initial(gameId)[key]) delete mine[key];
    else mine[key] = kept;
    this.event(`${INFO.name}, ${s.group}, ${s.label}: ${kept}`);
  }

  /** Sceglie quanto si gioca, in tutti i giochi insieme: vale anche dove l'host aveva cambiato i numeri a mano. I secondi restano. */
  setLength(by, length) {
    this.requireHost(by);
    this.#requireLobby();
    if (!LENGTHS.includes(length)) throw new GameError('Durata sconosciuta', 400);
    this.length = length;
    for (const id of Object.keys(this.changes)) this.changes[id] = this.#unsized(id);
    this.event(`Durata: ${length}`);
  }

  resetSettings(by, gameId) {
    this.requireHost(by);
    this.#requireLobby();
    this.#gameClass(gameId);
    delete this.changes[gameId];
    this.event('Impostazioni iniziali');
  }

  /** Quanti sono in linea adesso, bot compresi. */
  get #online() { return this.players.filter(p => p.connected).length; }

  /** Con quanti giocatori si fanno i conti: quelli in linea, o il minimo del gioco. */
  #count(id) { return Math.max(this.#games[id].INFO.minPlayers, this.#online); }

  /** I valori di partenza di un gioco: dipendono dalla durata e da quanti si è, quindi cambiano quando entra qualcuno. */
  #initial(id, length = this.length) {
    const G = this.#games[id];
    const n = this.#count(id);
    return { ...defaults(G.SETTINGS), ...G.usual(n), ...G.lengths(n)[length] };
  }

  /** Le modifiche dell'host senza quelle che decidono quanto si gioca. */
  #unsized(id) {
    const sized = this.#games[id].lengths(this.#count(id))[this.length];
    return Object.fromEntries(Object.entries(this.changes[id] ?? {}).filter(([key]) => !Object.hasOwn(sized, key)));
  }

  #settings(id) { return { ...this.#initial(id), ...this.changes[id] }; }

  #gameClass(id) {
    if (!Object.hasOwn(this.#games, id)) throw new GameError('Gioco sconosciuto', 400);
    return this.#games[id];
  }

  // ---------------------------------------------------------------- andamento della serata

  start(by) {
    this.requireHost(by);
    this.#start();
  }

  #start() {
    this.#requireLobby();
    const problem = this.#problem(this.program, this.players.length);
    if (problem) throw new GameError(problem);
    this.position = 0;
    this.played = [];
    this.#play();
  }

  /** Perché in n non si possono fare questi giochi, o null. */
  #problem(ids, n) {
    if (!this.playlist.length) return this.voting ? 'Votate almeno un gioco' : 'Manca almeno un gioco';
    const short = ids.map(id => this.#info(id)).filter(({ minPlayers }) => n < minPlayers);
    if (!short.length) return null;
    const least = Math.max(...short.map(({ minPlayers }) => minPlayers));
    const names = short.length > 2 ? 'i giochi in grigio' : short.map(({ name }) => name).join(' e ');
    return `Servono almeno ${least} giocatori, bot compresi, per ${names}`;
  }

  #play() {
    if (this.playing === SURPRISE) {
      const fit = this.closing.filter(id => this.players.length >= this.#games[id].INFO.minPlayers);
      this.drawn = fit[this.#rnd.int(fit.length)];
    }
    for (const p of this.players) p.game = {};
    const G = this.#games[this.playing];
    this.game = new G(this, this.#settings(this.playing));
    this.event(`${G.INFO.name}: si comincia in ${this.players.length}`);
    this.game.open();
  }

  /** L'host ferma il gioco in corso: vale la classifica fatta fin lì. from evita che un tocco in ritardo chiuda il gioco dopo. */
  closeGame(by, from) {
    this.requireHost(by);
    if (!this.game || this.game.over || from !== this.position) throw new GameError('Troppo tardi: il gioco è già finito');
    this.game.stop('host');
  }

  /** La posizione del gioco che viene dopo quello in corso, o -1 se la serata finisce qui. Quelli per cui si è rimasti in troppo pochi si saltano. */
  get #following() {
    return this.program.findIndex((id, k) => k > this.position && this.#staying >= this.#info(id).minPlayers && (k < this.playlist.length || this.#atStake));
  }

  /** Senza punti il finale non ha senso: non ci sarebbe niente da rischiare. */
  get #atStake() {
    const points = this.#sum([...this.played.map(p => p.points), this.#gamePoints() ?? {}]);
    return this.players.some(p => !p.left && points[p.id]);
  }

  /** I punti di ognuno nei giochi già finiti, per id. */
  get earned() { return this.#sum(this.played.map(p => p.points)); }

  #sum(list) {
    return Object.fromEntries(this.players.map(({ id }) => [id, list.reduce((sum, points) => sum + (points[id] ?? 0), 0)]));
  }

  /** Lo chiama il gioco quando finisce. Dopo il finale non c'è niente da aspettare: si va alla classifica totale. */
  gameOver() {
    if (this.game.constructor.INFO.closing) this.#nextGame();
  }

  /** Dopo un gioco finito si passa al prossimo della scaletta. from evita che un doppio tocco ne salti uno. */
  nextGame(by, from) {
    this.requireHost(by);
    if (!this.game?.over || from !== this.position) throw new GameError('Troppo tardi: il gioco è cambiato');
    this.#nextGame();
  }

  #nextGame() {
    const following = this.#following;
    this.#record();
    if (following < 0) {
      this.#closeNight();
      return;
    }
    this.#dismissLeft();
    this.position = following;
    this.#play();
  }

  /** La classifica del gioco appena finito, o null se non conta: non dà punti, o è stato chiuso prima che qualcuno ne facesse. */
  #standings() {
    const standings = this.game.standings();
    return this.game.stopped && !standings?.some(s => s.points) ? null : standings;
  }

  /** Gli stessi punti per id, o null. */
  #gamePoints() {
    const standings = this.#standings();
    return standings && Object.fromEntries(standings.map(s => [s.id, s.points]));
  }

  #record() {
    const points = this.#gamePoints();
    if (points) this.played.push({ game: this.playing, points });
  }

  /** Con almeno due giochi a punti si vede la classifica totale, poi la lobby. */
  #closeNight() {
    if (this.played.length < 2) {
      this.#backToLobby();
      return;
    }
    this.#clearGame();
    this.finale = this.#totals();
    this.event('Classifica totale');
  }

  /** La somma dei punti dei singoli giochi, così come sono: l'equilibrio tra un gioco e l'altro sta nei loro punti. */
  #totals() {
    const rows = this.players.map(({ id, name }) => {
      const each = this.played.map(({ points }) => points[id] ?? 0);
      const won = this.played.filter(({ points }) => points[id] > 0 && points[id] === Math.max(...Object.values(points))).map(({ game }) => game);
      return { id, name, points: each.reduce((a, b) => a + b, 0), each, won };
    });
    return { at: this.now, games: this.played.map(p => this.#games[p.game].INFO.name), ids: this.played.map(p => p.game), rows: rows.sort((a, b) => b.points - a.points) };
  }

  /** L'host chiude la serata prima della fine della scaletta, o lascia la classifica totale. */
  lobby(by) {
    this.requireHost(by);
    if (this.finale) {
      this.#backToLobby();
      return;
    }
    if (!this.game?.over) throw new GameError('Il gioco non è ancora finito');
    this.#record();
    this.#closeNight();
  }

  #backToLobby() {
    this.#clearGame();
    // Per la serata dopo si vota da capo.
    this.ballots = {};
    this.#countVotes();
    this.event('Si torna in lobby');
  }

  /** Chi è uscito durante il gioco perde il posto. */
  #dismissLeft() {
    for (const p of this.players) if (p.left) this.#histories.delete(p.id);
    this.players = this.players.filter(p => !p.left);
  }

  #clearGame() {
    // Chi ha solo il telefono bloccato resta: se non torna lo toglie l'host, o il tempo.
    this.#dismissLeft();
    for (const p of this.players) p.game = {};
    this.position = 0;
    this.game = null;
    this.drawn = null;
    this.finale = null;
  }

  tick() {
    for (const p of [...this.players]) {
      if (p.bot || p.left) continue;
      const silent = this.now - p.lastSeen;
      if (p.connected && silent > DISCONNECT_MS) {
        p.connected = false;
        this.event(`${p.name}: connessione persa`);
      }
      if (!this.game && silent > LOBBY_KICK_MS) this.#drop(p);
      else if (p.id === this.host && silent > (this.game ? HOST_MIGRATION_MS : LOBBY_HOST_MS)) this.#migrateHost();
    }
    this.game?.tick();
  }

  // ---------------------------------------------------------------- messaggi

  /** Un messaggio di un telefono. Quelli che non riguardano la stanza vanno al gioco in corso. */
  act(me, body) {
    switch (body.type) {
      case 'start': return this.start(me);
      case 'choose': return this.choose(me, list(body.games));
      case 'voting': return this.setVoting(me, body.on === true);
      case 'closing': return this.setClosing(me, list(body.games));
      case 'throws': return this.setThrows(me, body.on === true);
      case 'ballot': return this.vote(me, list(body.games));
      case 'setting': return this.changeSetting(me, string(body.game), string(body.key), integer(body.value));
      case 'length': return this.setLength(me, string(body.length));
      case 'resetSettings': return this.resetSettings(me, string(body.game));
      case 'addBots': return this.addBots(me, integer(body.count));
      case 'remove': return this.remove(me, string(body.player));
      case 'nextGame': return this.nextGame(me, integer(body.from));
      case 'closeGame': return this.closeGame(me, integer(body.from));
      case 'lobby': return this.lobby(me);
      case 'leave': return this.leave(me);
      default:
        if (!this.game) throw new GameError('Troppo tardi: la fase è cambiata');
        return this.game.act(me, body);
    }
  }

  /** Comandi per le prove, che esistono solo in locale. */
  debug(body) {
    const { game } = this;
    switch (body.type) {
      case 'addBots': return this.addBots({ id: this.host }, integer(body.count));
      case 'pause': return game?.debugPause(true);
      case 'resume': return game?.debugPause(false);
      case 'time': return game?.debugAddTime(integer(body.ms));
      case 'autofill': return game?.debugAutofill();
      case 'skip': return this.debugSkip();
      case 'jump': return this.debugJump(string(body.phase));
      default: throw new GameError('Azione sconosciuta', 400);
    }
  }

  /** Come se fosse scaduto il tempo; a gioco finito, come se l'host passasse al prossimo. */
  debugSkip() {
    if (this.finale) this.#backToLobby();
    else if (!this.game) this.#start();
    else if (this.game.over) this.#nextGame();
    else this.game.proceed();
  }

  debugJump(phase) {
    if (this.finale) this.#backToLobby();
    if (!this.game) {
      this.#start();
      if (this.game.phase === phase) return;
    }
    this.game.debugJump(phase);
  }

  // ---------------------------------------------------------------- viste

  view(me, withDrafts) {
    return this.#wholeView(me, game => game.view(me, withDrafts), { speaker: !!this.#speaker });
  }

  /** Quello che vede uno schermo comune. Passa da screenView dei giochi, mai da quella di un giocatore: conterrebbe dei segreti. */
  screenView(screen) {
    return this.#wholeView(WATCHER, game => game.screenView(), { screen: screen.id, ready: screen.ready, elsewhere: !!this.#speaker && this.#speaker !== screen });
  }

  /** look(gioco) dà la parte del gioco in corso. */
  #wholeView(me, look, more) {
    const { game } = this;
    const v = {
      ...more,
      protocol: PROTOCOL,
      v: this.version,
      code: this.code,
      me: me.id,
      host: this.host,
      // Per nome, perché crediti e classifiche citano anche chi è uscito.
      colors: Object.fromEntries(Object.entries(this.names).map(([id, name]) => [name, this.colors[id]])),
      players: this.players.filter(p => !p.left).map(p => this.#playerView(p, me)),
      position: this.position,
      // In lobby il finale sta a parte, in closing.
      playlist: (game ? this.program : this.playlist).map(id => ({ id, name: this.#info(id).name })),
      game: game ? this.playing : null,
      notice: this.notice,
    };
    if (game?.phase === 'INTRO') v.intro = { name: game.constructor.INFO.name, tagline: game.constructor.INFO.tagline, closing: !!game.constructor.INFO.closing };
    if (game) v.worth = game.constructor.worth?.(game.settings, game.players.length) ?? {};
    if (this.finale) {
      const { at, ...finale } = this.finale;
      // Chi rientra a metà della rivelazione riprende da dove sono gli altri.
      return Object.assign(v, { phase: 'TOTAL', sinceMs: this.now - at, ...finale });
    }
    // Chiudendo adesso si vedrebbe la classifica totale?
    if (game?.over) {
      v.total = this.played.length + (this.#standings() ? 1 : 0) > 1;
      const following = this.#following;
      v.following = following < 0 ? null : this.#info(this.program[following]).name;
    }
    return Object.assign(v, game ? look(game) : this.#lobbyView(me));
  }

  #lobbyView(me) {
    return {
      phase: 'LOBBY',
      voting: this.voting,
      throws: this.throws,
      majority: this.#majority,
      length: this.length,
      problem: this.#problem(this.program, this.players.length),
      missing: Math.max(0, ...this.program.map(id => this.#info(id).minPlayers - this.players.length)),
      games: Object.keys(this.#games).filter(id => this.#eligible(id)).map(id => this.#gameView(id, me)),
      closing: this.#closingView(me),
    };
  }

  /** I Gran Finali tra cui scegliere, e quello che si farà: pick è come un gioco, anche quando è a sorpresa, o null. */
  #closingView(me) {
    const games = this.#closers.map(id => this.#gameView(id, me));
    if (!games.length) return null;
    const chosen = games.filter(g => this.closing.includes(g.id));
    return { games, on: this.closing, pick: chosen.length > 1 ? this.#surpriseView(chosen) : chosen[0] ?? null };
  }

  /** Dura dal minimo del più corto al massimo del più lungo, tra quelli che si possono fare in quanti si è. */
  #surpriseView(chosen) {
    const known = chosen.filter(g => g.estimate);
    const range = estimates => (known.length ? { min: Math.min(...estimates.map(e => e.min)), max: Math.max(...estimates.map(e => e.max)) } : null);
    return {
      id: SURPRISE, ...this.#info(SURPRISE), resized: false, voters: [],
      estimate: range(known.map(g => g.estimate)),
      lengths: Object.fromEntries(LENGTHS.map(length => [length, range(known.map(g => g.lengths[length]))])),
    };
  }

  /** Un gioco come si vede in lobby. */
  #gameView(id, me) {
    const G = this.#games[id];
    const settings = this.#settings(id);
    const initial = this.#initial(id);
    const unsized = this.#unsized(id);
    // Finché si è troppo pochi una durata sarebbe inventata.
    const known = this.#online >= G.INFO.minPlayers;
    const estimate = values => (known ? G.estimate(values, this.#online) : null);
    return {
      id,
      ...G.INFO,
      /** I punti di una partita così, da leggere nelle regole. */
      worth: G.worth?.(settings, Math.max(G.INFO.minPlayers, this.#online)) ?? {},
      voters: this.voting ? this.#votersOf(id) : [],
      /** { min, max } in millesimi, o null finché non si sa in quanti si è. Poi quanto durerebbe toccando ogni durata, e se l'host ha cambiato a mano quanto si gioca. */
      estimate: estimate(settings),
      lengths: Object.fromEntries(LENGTHS.map(length => [length, estimate({ ...this.#initial(id, length), ...unsized })])),
      resized: Object.keys(unsized).length < Object.keys(this.changes[id] ?? {}).length,
      settings: me.id === this.host ? Object.entries(G.SETTINGS).map(([key, s]) => ({ key, ...s, initial: initial[key], value: settings[key] })) : undefined,
    };
  }

  #playerView(p, me) {
    return { id: p.id, name: p.name, bot: p.bot, connected: p.connected, ...this.game?.playerView(p, me) };
  }

  /** Un lancio andato a segno. */
  hit(target, from, what) { if (!target.bot) this.#hits.push({ to: target.id, from, what }); }

  /** I colpi non ancora consegnati, una volta sola. */
  takeHits() { return this.#hits.splice(0); }

  /** Un pezzo da mostrare sui telefoni, o undefined. */
  piece(id) {
    const piece = this.game?.pieces.get(id);
    return piece && this.game.pieceView(piece);
  }

  /** Stato completo, senza token, per le prove. */
  debugView() {
    const { game } = this;
    const PHASES = this.#games[this.playing]?.PHASES ?? [];
    return {
      code: this.code,
      game: this.playing ? this.#info(this.playing).name : null,
      playlist: this.program,
      position: this.position,
      phase: game?.phase ?? (this.finale ? 'TOTAL' : 'LOBBY'),
      next: ['INTRO', 'BREAK'].includes(game?.phase) ? game.next : null,
      paused: game?.paused ?? false,
      remainingMs: game?.timed ? game.remaining : null,
      version: this.version,
      ...game?.debugView(),
      players: this.players.map(p => ({ ...this.#playerView(p), host: p.id === this.host, left: p.left, ...game?.debugPlayer(p) })),
      jumps: PHASES.filter(([, label]) => label).map(([phase, label]) => ({ phase, label, enabled: !game || (!game.over && !game.passed(phase)) })),
      log: this.log,
    };
  }

  // ---------------------------------------------------------------- utilità

  requireHost(p) {
    if (p.id !== this.host) throw new GameError("Può farlo solo l'host", 403);
  }

  #requireLobby() {
    if (this.game || this.finale) throw new GameError('Troppo tardi: la partita è iniziata');
  }

  changed() {
    this.version++;
  }

  event(text) {
    this.changed();
    if (this.log.length >= LOG_SIZE) this.log.shift();
    this.log.push({ at: this.now, text });
  }
}

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
