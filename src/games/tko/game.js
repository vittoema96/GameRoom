import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, list } from '../../input.js';
import { rounded } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { EMPTY_SHEET, isBlank, parseSheet } from '../../sheet.js';
import { gather, parseCatalog, parseId, sloganId } from './archive.js';
import { doodle, DOODLES, shuffledSlogans } from './content.js';
import { dealDrawings, dealExtra, dealSlogans, HAND_DRAWINGS } from './deal.js';
import { cleanSlogan, MAX_SLOGAN, MAX_SLOGANS } from './slogan.js';

export const LOOK_MS = 4000;
/** Il risultato: prima i votanti uno alla volta, poi la suspense, poi il verdetto da guardare con calma. */
export const REVEAL_MS = 600;
const REVEAL_MAX_MS = 7000;
export const SUSPENSE_MS = 2000;
export const VERDICT_MS = 6000;
/** Dopo il verdetto si leggono almeno per un attimo gli autori, poi si può toccare «Avanti». */
export const CREDITS_MS = 1500;
/** Tra i due round i vincitori si scoprono con calma: il tempo per dirsi pronti parte dopo. */
export const PODIUM_MS = 7000;

/**
 * Punti di una maglietta in un round per chi compone, disegna e scrive: tutti se in ogni incontro la votano tutti, altrimenti
 * in proporzione ai voti che prende in media. Così non conta quanti incontri fa, e in tanti non valgono più che in pochi. Poi
 * quelli di ogni titolo di fine round e della campionessa della finale. Chi compone arriva a 4500; il resto fino a GAME_POINTS
 * viene dai suoi disegni e slogan sulle magliette degli altri.
 */
export const POINTS = { maker: 1500, artist: 750, writer: 750, title: 250, champion: 500 };
/** Con un round solo mancano il secondo e la finale: tutto vale di più, così la partita intera pesa uguale. */
const SINGLE_ROUND = 2;
/** Disegni dell'archivio chiesti in più, se qualche telefono sparisce prima di mandarli. */
const SPARE_LOANS = 2;
/** Due semifinali e la finale. */
const FINAL_MATCHES = 3;

/** Pezzi di un giocatore nel round: id dei disegni, e slogan { id, author, text }. */
const freshRound = () => ({ drawings: [], slogans: [], handDrawings: [], handSlogans: [] });

/** Il punteggio di una maglietta in un torneo. shares è la somma, incontro per incontro, della parte di voti presa. */
const freshScore = () => ({ wins: 0, votes: 0, matches: 0, shares: 0 });

/**
 * T-KO, il torneo tra magliette. Un round: DRAW (più disegni di fila), SLOGANS, MATCH, poi per ogni incontro LOOK (si
 * guardano le magliette), VOTE e RESULT. Dopo due round le quattro magliette premiate si giocano la finale, con le stesse
 * tre fasi. I disegni consegnati stanno in pieces come { author, fabric, strokes }, con
 * author null se l'ha fatto il gioco; i fogli in corso stanno in drafts. Un disegno dell'archivio ha author null e in più
 * guest, chi l'ha fatto, e origin, il suo id nell'archivio. Tra i pieces ci sono anche i cataloghi dei telefoni, come catalog-<id>.
 */
export class Tko extends Game {
  static INFO = { name: 'T-KO', tagline: 'Il torneo tra magliette', minPlayers: 3 };

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Numero di round', '', 1, 2, 1, 2),
    SHIRTS: setting('Partita', 'Magliette a testa', '', 1, 1, 1, 3),
    FIRST_DRAWINGS: setting('Disegni a testa', 'Nel round 1', '', 1, 3, 1, 3),
    SECOND_DRAWINGS: setting('Disegni a testa', 'Nel round 2', '', 1, 1, 1, 3, { ROUNDS: 2 }),
    DRAW_SECONDS: setting('Tempi', 'Per ogni disegno', 's', 10, 90, 10, 300),
    SLOGAN_SECONDS: setting('Tempi', 'Per gli slogan', 's', 10, 60, 10, 300),
    MATCH_SECONDS: setting('Tempi', 'Per comporre', 's', 10, 60, 10, 300),
    VOTE_SECONDS: setting('Tempi', 'Per votare', 's', 5, 20, 5, 120),
    BREAK_SECONDS: setting('Tempi', 'Tra una fase e l\'altra', 's', 5, 20, 5, 60),
  };

  static PHASES = [
    ['DRAW', 'Disegno'], ['SLOGANS', 'Slogan'], ['MATCH', 'Abbinamento'], ['LOOK', 'Torneo'], ['VOTE'], ['RESULT'], ['FINAL', 'Finale'],
  ];
  static TOGETHER = ['DRAW', 'MATCH', 'VOTE'];
  static SHOWS = ['LOOK', 'RESULT'];

  /** Una partita corta ha un round solo, senza finale. */
  static lengths() {
    const one = { ROUNDS: 1, SHIRTS: 1, FIRST_DRAWINGS: 3, SECOND_DRAWINGS: 1 };
    return { short: one, medium: { ...one, ROUNDS: 2 }, long: { ...one, ROUNDS: 2, SECOND_DRAWINGS: 2 } };
  }

  /** Gli slogan non ci sono: durano sempre tutto il loro tempo. */
  static QUICK = { DRAW_SECONDS: 25, MATCH_SECONDS: 15, VOTE_SECONDS: 4, BREAK_SECONDS: 4 };

  static estimateMs(s, n, quick) {
    const match = LOOK_MS + s.VOTE_SECONDS * 1000 + Math.min(REVEAL_MS * n, REVEAL_MAX_MS) + SUSPENSE_MS + (quick ? CREDITS_MS + 3000 : VERDICT_MS);
    const pause = s.BREAK_SECONDS * 1000;
    let total = s.ROUNDS > 1 ? s.ROUNDS * (pause + PODIUM_MS) + FINAL_MATCHES * match : 0;
    for (let round = 1; round <= s.ROUNDS; round++) {
      total += 1000 * (drawingsIn(s, round) * s.DRAW_SECONDS + s.SLOGAN_SECONDS + s.MATCH_SECONDS) + 3 * pause + (n * s.SHIRTS - 1) * match;
    }
    return total;
  }

  constructor(room, settings) {
    super(room, settings);
    /** Ogni round ha i suoi disegni, i suoi slogan e il suo torneo. Si conta da 1. */
    this.gameRound = 0;
    /** Quale disegno si sta facendo, dentro il round. */
    this.drawRound = 0;
    this.shirts = [];
    /** Disegni dei giocatori non finiti su una maglietta: servono nel round successivo. */
    this.spareDrawings = [];
    this.systemSlogans = [];
    this.systemDoodles = [];
    /** L'id del telefono di ognuno, per id del giocatore, e chi non vuole i suoi pezzi nell'archivio. */
    this.phones = {};
    this.hidden = [];
    /** Disegni dell'archivio chiesti a ognuno e non ancora arrivati, per id del giocatore: { id, by, times }. */
    this.loans = {};
    /** Disegni dell'archivio arrivati e non ancora distribuiti: id in pieces. */
    this.guests = [];
    /** Pezzi dell'archivio usciti in questa partita, con quante volte sono tornati contando questa: { id: volte }. */
    this.used = { drawings: {}, slogans: {} };
    /** Esito di ogni round: magliette in classifica, l'ultima rimasta per prima, e id di quella con la serie più lunga. */
    this.results = [];
    /** La finale tra i vincitori dei due round: { pairs, winners }, id delle semifinaliste a coppie e di chi ha già vinto. */
    this.finals = null;
    /** Torneo: id delle magliette in attesa, sul ring e vincente. */
    this.queue = [];
    this.matchIndex = 0;
    this.red = null;
    this.blue = null;
    this.winner = null;
    this.redVotes = 0;
    this.blueVotes = 0;
    this.coinFlip = false;
    /** Chi ha votato cosa, nell'ordine in cui viene rivelato. */
    this.ballots = [];
  }

  freshPhase() {
    return {
      sloganDraft: [],
      /** La frase ancora nella casella: vale se scade il tempo, ma non è contata tra quelle confermate. */
      sloganTyped: '',
      /** Coppie [indice disegno, indice slogan] nella mano. */
      shirtDraft: [],
      /** 0 = angolo rosso, 1 = angolo blu, null = non ha votato. */
      vote: null,
    };
  }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    const done = body.done === true;
    switch (body.type) {
      case 'draw': return this.draw(p, integer(body.round), parseSheet(body.fabric, body.strokes), done);
      case 'slogans': return this.writeSlogans(p, list(body.texts), body.typed);
      case 'match': return this.match(p, list(body.pairs).map(pair), done);
      case 'vote': return this.vote(p, integer(body.match), integer(body.side));
      case 'catalog': return this.#receiveCatalog(p, body);
      case 'lend': return this.#receiveLoan(p, body);
      case 'sharing': return this.#share(p, body.on === true);
      default: return false;
    }
  }

  /** round evita che una bozza in ritardo finisca nel disegno successivo. */
  draw(p, round, sheet, done) {
    this.requirePhase('DRAW');
    if (round !== this.drawRound) throw new GameError('Questo disegno è già chiuso');
    if (done && isBlank(sheet)) throw new GameError('Il foglio è ancora vuoto');
    this.drafts.set(p.id, sheet);
    this.setDone(p, done);
  }

  /** Non c'è conferma: si scrive finché c'è tempo. */
  writeSlogans(p, texts, typed) {
    this.requirePhase('SLOGANS');
    const clean = [...new Set(texts.map(cleanSlogan).filter(Boolean))].slice(0, MAX_SLOGANS);
    if (clean.length !== p.game.sloganDraft.length) this.changed();
    p.game.sloganDraft = clean;
    p.game.sloganTyped = cleanSlogan(typed);
  }

  match(p, pairs, done) {
    this.requirePhase('MATCH');
    const distinct = slot => new Set(pairs.map(c => c[slot])).size === pairs.length;
    const valid = pairs.length <= this.settings.SHIRTS && distinct(0) && distinct(1)
      && pairs.every(([d, s]) => d >= 0 && d < p.game.handDrawings.length && s >= 0 && s < p.game.handSlogans.length);
    if (!valid) throw new GameError('Abbinamento non valido', 400);
    if (done && pairs.length < this.settings.SHIRTS) throw new GameError('Completa tutte le magliette');
    p.game.shirtDraft = pairs;
    this.setDone(p, done);
  }

  vote(p, match, side) {
    this.requirePhase('VOTE');
    if (match !== this.matchIndex) throw new GameError('Questo incontro è già finito');
    if (side !== 0 && side !== 1) throw new GameError('Voto non valido', 400);
    p.game.vote = side;
    this.changed();
    this.setDone(p, true);
  }

  // ---------------------------------------------------------------- archivio

  /** Il telefono dice chi è e cosa ha nell'archivio: una volta a partita. */
  #receiveCatalog(p, body) {
    if (Object.hasOwn(this.phones, p.id)) return;
    const catalog = parseCatalog(body);
    this.phones[p.id] = parseId(body.phone);
    this.pieces.set(`catalog-${p.id}`, catalog);
    this.#share(p, body.share === true);
  }

  #share(p, on) {
    this.hidden = this.hidden.filter(id => id !== p.id);
    if (!on) this.hidden.push(p.id);
    this.changed();
  }

  /** Il giocatore che ha fatto un pezzo dell'archivio, se è qui, o null. Senza più i dati del telefono lo si riconosce dal nome. */
  #maker(by) {
    return this.players.find(p => this.phones[p.id] === by.id || p.name.toLowerCase() === by.name.toLowerCase())?.id ?? null;
  }

  /** I pezzi dell'archivio di chi è collegato, non ancora usciti in questa partita. */
  #archived(kind) {
    const offers = this.players.filter(p => p.connected && this.pieces.has(`catalog-${p.id}`)).map(p => [p.id, this.pieces.get(`catalog-${p.id}`)[kind]]);
    return gather(offers, this.rnd).filter(({ id, by }) => !Object.hasOwn(this.used[kind], id) && !this.hidden.includes(this.#maker(by)));
  }

  /** Chiede i disegni che serviranno in questo round: uno a testa, più quelli che mancano. Arrivano mentre si scrivono gli slogan. */
  #askLoans() {
    const drawn = this.players.flatMap(p => p.game.drawings).filter(id => this.pieces.get(id).author).length + this.spareDrawings.length;
    const waiting = new Set(this.guests.map(id => this.pieces.get(id).origin));
    let wanted = this.players.length + Math.max(0, HAND_DRAWINGS * this.players.length - drawn) + SPARE_LOANS - this.guests.length;
    this.loans = {};
    const most = this.players.length - 1;
    const byMaker = {};
    for (const { id, by, times, lenders } of this.#archived('drawings')) {
      if (wanted <= 0) break;
      const maker = this.#maker(by);
      // Nessuno riceve i propri: con troppi della stessa persona non si potrebbero distribuire.
      if (waiting.has(id) || (maker && (byMaker[maker] ?? 0) >= most)) continue;
      if (maker) byMaker[maker] = (byMaker[maker] ?? 0) + 1;
      const load = lender => this.loans[lender]?.length ?? 0;
      const lender = lenders.reduce((a, b) => (load(b) < load(a) ? b : a));
      (this.loans[lender] ??= []).push({ id, by, times });
      wanted--;
    }
  }

  #receiveLoan(p, body) {
    const loan = this.loans[p.id]?.find(l => l.id === body.id);
    if (!loan) throw new GameError('Troppo tardi: questo disegno non serve più');
    const sheet = parseSheet(body.fabric, body.strokes);
    this.loans[p.id] = this.loans[p.id].filter(l => l !== loan);
    if (!isBlank(sheet)) {
      const id = this.rnd.id();
      this.pieces.set(id, { author: null, guest: loan.by, origin: loan.id, times: loan.times, ...sheet });
      this.guests.push(id);
    }
    this.changed();
  }

  /** Quello che i telefoni conservano: i pezzi delle magliette che hanno vinto almeno uno scontro, e quante volte sono tornati gli altri. */
  #archiveView() {
    const won = [...this.results.flatMap(r => r.ranking), ...this.shirts].filter(s => s.wins);
    const by = author => {
      const p = this.players.find(x => x.id === author);
      return p && !p.bot && this.phones[p.id] && !this.hidden.includes(p.id) ? { id: this.phones[p.id], name: p.name } : null;
    };
    const guest = g => (g && !this.hidden.includes(this.#maker(g)) ? g : null);
    const drawings = new Map();
    const slogans = new Map();
    for (const s of won) {
      const { author, guest: far, origin, fabric } = this.pieces.get(s.drawing);
      const artist = by(author) ?? guest(far);
      if (artist) drawings.set(s.drawing, { id: origin ?? s.drawing, piece: s.drawing, by: artist, fabric });
      const writer = by(s.slogan.author) ?? guest(s.slogan.guest);
      if (writer) slogans.set(sloganId(s.slogan.text), { text: s.slogan.text, by: writer });
    }
    return { drawings: [...drawings.values()], slogans: [...slogans.values()], used: this.used };
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) Object.assign(p.game, { points: 0, why: {} });
    this.#startRound();
  }

  #startRound() {
    this.gameRound++;
    this.drawRound = 1;
    this.shirts = [];
    for (const p of this.players) Object.assign(p.game, freshRound(), { before: p.game.points, why: {} });
    this.enter('DRAW', this.settings.DRAW_SECONDS * 1000);
  }

  advance() {
    switch (this.phase) {
      case 'DRAW':
        this.#collectDrawings();
        if (this.drawRound < drawingsIn(this.settings, this.gameRound)) {
          this.drawRound++;
          this.enter('DRAW', this.settings.DRAW_SECONDS * 1000);
        } else {
          this.#askLoans();
          this.#break('SLOGANS');
        }
        break;
      case 'SLOGANS':
        this.#collectSlogans();
        this.#deal();
        this.#break('MATCH');
        break;
      case 'MATCH':
        this.#collectShirts();
        this.#keepSpares();
        this.#break('LOOK');
        break;
      case 'BREAK':
        if (this.next === 'DRAW') this.#startRound();
        else if (this.next === 'FINALS') this.#nextMatch();
        else if (this.next === 'SLOGANS') this.enter('SLOGANS', this.settings.SLOGAN_SECONDS * 1000);
        else if (this.next === 'MATCH') this.enter('MATCH', this.settings.MATCH_SECONDS * 1000);
        else this.#startTournament();
        break;
      case 'LOOK':
        this.enter('VOTE', this.settings.VOTE_SECONDS * 1000);
        break;
      case 'VOTE':
        this.#closeVote();
        break;
      case 'RESULT':
        this.#nextMatch();
        break;
    }
  }

  #break(next, extraMs = 0) { this.waitForReady(next, this.settings.BREAK_SECONDS * 1000 + extraMs); }

  #sheet(p) { return this.drafts.get(p.id) ?? EMPTY_SHEET; }

  #collectDrawings() {
    for (const p of this.players) {
      const blank = isBlank(this.#sheet(p));
      const id = this.rnd.id();
      this.pieces.set(id, { author: blank ? null : p.id, ...(blank ? this.#systemDoodle() : this.#sheet(p)) });
      p.game.drawings.push(id);
    }
  }

  #collectSlogans() {
    for (const p of this.players) {
      const texts = new Set(p.game.sloganDraft);
      if (p.game.sloganTyped) texts.add(p.game.sloganTyped);
      for (const text of texts) p.game.slogans.push({ id: this.newId('s'), author: p.id, text });
    }
  }

  #deal() {
    const ids = this.players.map(p => p.id);
    // In mano author serve solo a non dare a nessuno i suoi, anche dall'archivio.
    const card = id => {
      const { author, guest } = this.pieces.get(id);
      return { id, author: author ?? (guest ? this.#maker(guest) : null) };
    };
    const fresh = this.players.flatMap(p => p.game.drawings);
    const blanks = fresh.filter(id => !this.pieces.get(id).author);
    const archive = this.guests.filter(id => !this.hidden.includes(card(id).author)).map(card);
    const drawings = dealDrawings(fresh.filter(id => !blanks.includes(id)).map(card), this.spareDrawings.map(card), archive, ids, () => {
      if (blanks.length) return card(blanks.shift());
      const id = this.rnd.id();
      this.pieces.set(id, { author: null, ...this.#systemDoodle() });
      return card(id);
    }, this.rnd);
    const dealt = new Set([...drawings.values()].flat());
    const extra = dealExtra(archive.filter(c => !dealt.has(c)), ids, this.rnd);
    this.loans = {};
    const written = this.players.flatMap(p => p.game.slogans);
    const taken = new Set(written.map(s => sloganId(s.text)));
    const old = this.#archived('slogans').filter(s => !taken.has(s.id)).map(s => ({ id: this.newId('s'), author: this.#maker(s.by), text: s.text, guest: s.by, times: s.times }));
    const slogans = dealSlogans(written, old, ids, () => this.#systemSlogan(), this.rnd);
    for (const p of this.players) {
      const hand = drawings.get(p.id);
      p.game.handDrawings = (extra ? shuffle([...hand, ...extra.get(p.id)], this.rnd) : hand).map(d => d.id);
      // I pezzi dell'archivio non danno punti, nemmeno a chi li ha fatti.
      p.game.handSlogans = slogans.get(p.id).map(s => (s.guest ? { ...s, author: null } : s));
      for (const id of p.game.handDrawings) {
        const { origin, times } = this.pieces.get(id);
        if (origin) this.used.drawings[origin] = times + 1;
      }
      for (const s of p.game.handSlogans) if (s.guest) this.used.slogans[sloganId(s.text)] = s.times + 1;
    }
    this.guests = this.guests.filter(id => !Object.hasOwn(this.used.drawings, this.pieces.get(id).origin));
  }

  #systemDoodle() {
    if (!this.systemDoodles.length) this.systemDoodles = shuffle([...Array(DOODLES).keys()], this.rnd);
    return doodle(this.rnd, this.systemDoodles.shift());
  }

  /** Gli slogan del gioco escono in ordine casuale e si ripetono solo quando sono finiti tutti. */
  #systemSlogan() {
    if (!this.systemSlogans.length) this.systemSlogans = shuffledSlogans(this.rnd);
    return { id: this.newId('s'), author: null, text: this.systemSlogans.shift() };
  }

  #collectShirts() {
    this.shirts = [];
    for (const p of this.players) {
      this.#completeShirts(p);
      for (const [d, s] of p.game.shirtDraft) {
        this.shirts.push({ id: this.newId('t'), maker: p.id, drawing: p.game.handDrawings[d], slogan: p.game.handSlogans[s], ...freshScore() });
      }
    }
  }

  /** I disegni dei giocatori rimasti fuori dalle magliette tornano in gioco nel round dopo. */
  #keepSpares() {
    const used = new Set(this.shirts.map(s => s.drawing));
    this.spareDrawings = this.players.flatMap(p => p.game.handDrawings).filter(id => this.pieces.get(id).author && !used.has(id));
  }

  #completeShirts(p) {
    const pairs = [...p.game.shirtDraft];
    const free = (size, slot) => shuffle([...Array(size).keys()].filter(k => !pairs.some(c => c[slot] === k)), this.rnd);
    const drawings = free(p.game.handDrawings.length, 0);
    const slogans = free(p.game.handSlogans.length, 1);
    while (pairs.length < this.settings.SHIRTS) pairs.push([drawings.shift(), slogans.shift()]);
    p.game.shirtDraft = pairs;
  }

  // ---------------------------------------------------------------- torneo

  #shirt(id) { return this.shirts.find(s => s.id === id); }

  /** Chi vince resta sul ring, nel suo angolo, e affronta la prossima: A contro B, la vincitrice contro C, e così via. */
  #startTournament() {
    this.matchIndex = 0;
    this.queue = shuffle(this.shirts.map(s => s.id), this.rnd);
    this.red = this.winner = this.queue.shift();
    this.blue = null;
    this.#nextMatch();
  }

  /**
   * Da ogni round passano le due magliette premiate; dopo una doppietta la seconda è la prima delle altre in classifica. In
   * semifinale si incrociano: l'ultima rimasta di un round contro la seconda dell'altro. Si riparte da zero vittorie.
   */
  #prepareFinals() {
    const [first, second] = this.results.map(({ ranking, streak }) => {
      const [last, ...others] = ranking;
      return [last, others.find(s => s.id === streak) ?? others[0]].map(s => ({ ...s, ...freshScore() }));
    });
    this.shirts = [...first, ...second];
    this.finals = { pairs: [[first[0].id, second[1].id], [second[0].id, first[1].id]], winners: [] };
    this.matchIndex = 0;
    this.winner = null;
  }

  #nextFinal() {
    const { pairs, winners } = this.finals;
    if (this.matchIndex === FINAL_MATCHES) {
      const champion = this.#shirt(this.winner);
      this.#award(champion.maker, POINTS.champion, 'titles');
      this.event(`Campionessa: ${this.#label(champion)}`);
      this.finish();
      return;
    }
    [this.red, this.blue] = pairs[this.matchIndex] ?? winners;
    this.winner = null;
    this.matchIndex++;
    this.enter('LOOK', LOOK_MS);
  }

  #nextMatch() {
    if (this.finals) {
      this.#nextFinal();
      return;
    }
    if (!this.queue.length) {
      this.#closeRound();
      return;
    }
    if (this.winner === this.red) this.blue = this.queue.shift();
    else this.red = this.queue.shift();
    this.winner = null;
    this.matchIndex++;
    this.enter('LOOK', LOOK_MS);
  }

  #closeRound() {
    const last = s => s.id === this.winner;
    const ranking = [...this.shirts].sort((a, b) => last(b) - last(a) || b.wins - a.wins || b.votes - a.votes);
    // Chi perde esce, quindi le vittorie di una maglietta sono sempre di fila. A pari serie il titolo va a chi non è già
    // l'ultima rimasta, poi a chi ha preso più voti.
    const [streak] = [...this.shirts].sort((a, b) => b.wins - a.wins || last(a) - last(b) || b.votes - a.votes);
    this.#payShirts();
    for (const s of [ranking[0], streak]) this.#award(s.maker, POINTS.title, 'titles');
    this.results.push({ round: this.gameRound, streak: streak.id, ranking });
    this.event(`Round ${this.gameRound}: ultima rimasta ${this.#label(ranking[0])}, serie più lunga ${this.#label(streak)}`);
    if (this.gameRound < this.settings.ROUNDS) this.#break('DRAW', PODIUM_MS);
    else if (this.settings.ROUNDS > 1) {
      this.#prepareFinals();
      this.#break('FINALS', PODIUM_MS);
    } else {
      this.finish();
    }
  }

  #closeVote() {
    const red = this.#shirt(this.red);
    const blue = this.#shirt(this.blue);
    this.redVotes = this.#votes(0);
    this.blueVotes = this.#votes(1);
    this.coinFlip = this.redVotes === this.blueVotes;
    const redWins = this.coinFlip ? this.rnd.coin() : this.redVotes > this.blueVotes;
    const winner = redWins ? red : blue;
    this.winner = winner.id;
    winner.wins++;
    this.finals?.winners.push(winner.id);
    red.votes += this.redVotes;
    blue.votes += this.blueVotes;
    const total = this.redVotes + this.blueVotes;
    for (const [s, votes] of [[red, this.redVotes], [blue, this.blueVotes]]) {
      s.matches++;
      s.shares += total ? votes / total : 0;
    }
    this.event(`${this.#label(red)} ${this.redVotes}-${this.blueVotes} ${this.#label(blue)}`
      + (this.coinFlip ? ` (monetina: ${this.#label(winner)})` : ''));
    this.ballots = shuffle(this.players.filter(p => !p.left && p.game.vote !== null), this.rnd)
      .map(p => ({ name: p.name, side: p.game.vote }));
    const verdict = this.#revealMs * this.ballots.length + SUSPENSE_MS;
    this.enter('RESULT', verdict + VERDICT_MS, verdict + CREDITS_MS);
  }

  /** In tanti i nomi escono più in fretta, per non allungare ogni incontro. */
  get #revealMs() {
    return Math.min(REVEAL_MS, Math.trunc(REVEAL_MAX_MS / Math.max(1, this.ballots.length)));
  }

  /** I pezzi del gioco non hanno autore, quindi non danno punti a nessuno. */
  #award(id, points, reason) {
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    const worth = rounded(points * (this.settings.ROUNDS > 1 ? 1 : SINGLE_ROUND));
    p.game.points += worth;
    p.game.why[reason] = (p.game.why[reason] ?? 0) + worth;
  }

  /** A fine round ogni maglietta paga chi l'ha fatta. Con più magliette a testa ognuna vale meno. */
  #payShirts() {
    for (const s of this.shirts) {
      const part = s.shares / Math.max(1, s.matches) / this.settings.SHIRTS;
      this.#award(s.maker, POINTS.maker * part, 'shirts');
      this.#award(this.pieces.get(s.drawing).author, POINTS.artist * part, 'drawings');
      this.#award(s.slogan.author, POINTS.writer * part, 'slogans');
    }
  }

  /** Chiuso a metà torneo, le magliette valgono per gli incontri già fatti. */
  settle() {
    if (!this.finals && ['LOOK', 'VOTE', 'RESULT'].includes(this.phase)) this.#payShirts();
  }

  standings() {
    return this.players.map(p => ({ id: p.id, points: p.game.points }));
  }

  #votes(side) {
    return this.players.filter(p => !p.left && p.game.vote === side).length;
  }

  #label(s) {
    return `«${s.slogan.text}» di ${this.nameOf(s.maker)}`;
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    switch (this.phase) {
      case 'DRAW':
        if (isBlank(this.#sheet(p))) this.drafts.set(p.id, this.#systemDoodle());
        break;
      case 'SLOGANS':
        if (!p.game.sloganDraft.length && !p.game.sloganTyped) {
          const count = 2 + this.rnd.int(4);
          p.game.sloganDraft = [...new Set(Array.from({ length: count }, () => this.#systemSlogan().text))];
        }
        break;
      case 'MATCH':
        this.#completeShirts(p);
        break;
      case 'VOTE':
        p.game.vote ??= this.rnd.int(2);
        break;
    }
  }

  /** Dal primo round si arriva anche a una fase già vista: è quella del round dopo, o della finale. */
  passed(target) {
    // In questa pausa resta solo la finale.
    const passed = super.passed(target) || (this.next === 'FINALS' && this.phase === 'BREAK' && ['DRAW', 'SLOGANS', 'MATCH'].includes(target));
    if (!passed || this.gameRound < this.settings.ROUNDS) return false;
    const again = this.settings.ROUNDS > 1 && (!this.finals || this.matchIndex < FINAL_MATCHES);
    return !(again && ['LOOK', 'VOTE', 'RESULT'].includes(target));
  }

  // ---------------------------------------------------------------- viste

  /** Niente autori finché l'incontro non è deciso. */
  phaseView(me, withDrafts) {
    const v = { gameRound: this.gameRound, gameRounds: this.settings.ROUNDS };
    if (this.phase !== 'FINAL' && !Object.hasOwn(this.phones, me.id)) v.askCatalog = true;
    if (this.loans[me.id]?.length) v.lend = this.loans[me.id].map(l => l.id);
    if (this.phase === 'RESULT' || this.phase === 'FINAL' || (this.phase === 'BREAK' && this.results.length)) v.archive = this.#archiveView();
    switch (this.phase) {
      case 'DRAW':
        Object.assign(v, { round: this.drawRound, rounds: drawingsIn(this.settings, this.gameRound) });
        if (withDrafts) v.draft = this.#sheet(me);
        break;
      case 'SLOGANS':
        v.maxLength = MAX_SLOGAN;
        if (withDrafts) v.draft = { texts: me.game.sloganDraft, typed: me.game.sloganTyped };
        break;
      case 'MATCH':
        v.shirts = this.settings.SHIRTS;
        v.handDrawings = me.game.handDrawings.map(id => this.#drawingView(id));
        v.handSlogans = me.game.handSlogans.map(s => s.text);
        if (withDrafts) v.draft = me.game.shirtDraft;
        break;
      case 'BREAK':
        if (this.next === 'DRAW' || this.next === 'FINALS') Object.assign(v, { results: this.#resultsView(), gain: me.game.points - me.game.before, why: me.game.why });
        if (this.next === 'FINALS') v.semifinals = this.#semifinalsView();
        v.shirts = this.settings.SHIRTS;
        v.written = this.players.reduce((sum, p) => sum + p.game.slogans.length, 0);
        v.myDrawings = me.game.drawings.filter(id => this.pieces.get(id).author === me.id).map(id => this.#drawingView(id));
        v.myShirts = this.shirts.filter(s => s.maker === me.id).map(s => this.#shirtView(s, false));
        break;
      case 'FINAL':
        Object.assign(v, this.#endView());
        break;
      default:
        v.match = this.#matchView(me);
    }
    return v;
  }

  screenPhase() {
    const v = { gameRound: this.gameRound, gameRounds: this.settings.ROUNDS };
    const { phase, next } = this;
    if (phase === 'DRAW') Object.assign(v, { round: this.drawRound, rounds: drawingsIn(this.settings, this.gameRound) });
    else if (phase === 'FINAL') Object.assign(v, this.#endView());
    else if (phase === 'BREAK') {
      v.shirts = this.settings.SHIRTS;
      if (next === 'DRAW' || next === 'FINALS') Object.assign(v, { results: this.#resultsView() });
      if (next === 'FINALS') v.semifinals = this.#semifinalsView();
    } else if (['LOOK', 'VOTE', 'RESULT'].includes(phase)) v.match = this.#matchView({ game: {} });
    return v;
  }

  #endView() {
    return { results: this.#resultsView(), champion: this.finals && !this.stopped ? this.#shirtView(this.#shirt(this.winner), true) : null };
  }

  #semifinalsView() { return this.finals.pairs.map(ids => ids.map(id => this.#shirtView(this.#shirt(id), false))); }

  #resultsView() {
    return this.results.map(({ round, streak, ranking }) => ({ round, streak, ranking: ranking.map(s => this.#shirtView(s, true)) }));
  }

  #drawingView(id) {
    return { id, fabric: this.pieces.get(id).fabric };
  }

  playerView(p) {
    return {
      done: this.phase === 'SLOGANS' ? p.game.sloganDraft.length > 0 : p.game.done,
      count: this.#delivered(p),
    };
  }

  /** Quanti pezzi ha consegnato il giocatore: disegni nella fase di disegno, slogan in quella degli slogan. */
  #delivered(p) {
    if (this.phase === 'SLOGANS') return p.game.sloganDraft.length;
    if (this.phase !== 'DRAW') return 0;
    return p.game.drawings.filter(id => this.pieces.get(id).author === p.id).length + (p.game.done ? 1 : 0);
  }

  #matchView(me) {
    const decided = this.phase === 'RESULT';
    const red = this.#shirt(this.red);
    const blue = this.#shirt(this.blue);
    const v = {
      index: this.matchIndex,
      total: this.finals ? FINAL_MATCHES : this.shirts.length - 1,
      stage: !this.finals ? null : this.matchIndex === FINAL_MATCHES ? 'final' : 'semifinal',
      red: this.#shirtView(red, decided),
      blue: this.#shirtView(blue, decided),
      // Vittorie prima di questo incontro: la nuova si festeggia solo col verdetto.
      streaks: this.finals ? [0, 0] : [red, blue].map(s => s.wins - (this.winner === s.id ? 1 : 0)),
      myVote: me.game.vote,
      voters: this.players.filter(p => !p.left).length,
      voted: this.#votes(0) + this.#votes(1),
    };
    if (!decided) return v;
    return {
      ...v,
      redVotes: this.redVotes,
      blueVotes: this.blueVotes,
      winner: this.winner === this.red ? 0 : 1,
      coinFlip: this.coinFlip,
      ballots: this.ballots,
      revealMs: this.#revealMs,
      suspenseMs: SUSPENSE_MS,
    };
  }

  #shirtView(s, credits) {
    const { author, guest, fabric } = this.pieces.get(s.drawing);
    const v = { id: s.id, drawing: s.drawing, fabric, slogan: s.slogan.text };
    if (!credits) return v;
    return {
      ...v, maker: this.nameOf(s.maker), wins: s.wins, votes: s.votes,
      artist: guest?.name ?? this.#author(author), writer: s.slogan.guest?.name ?? this.#author(s.slogan.author),
      oldDrawing: !!guest, oldSlogan: !!s.slogan.guest,
    };
  }

  #author(id) {
    return id ? this.nameOf(id) : 'T-KO';
  }

  pieceView({ fabric, strokes }) {
    return { fabric, strokes };
  }

  debugView() {
    const v = {
      gameRound: this.gameRound,
      gameRounds: this.settings.ROUNDS,
      drawRound: this.drawRound,
      shirts: this.shirts.map(s => this.#shirtView(s, true)),
    };
    if (['LOOK', 'VOTE', 'RESULT'].includes(this.phase)) {
      v.match = { index: this.matchIndex, red: this.#shirtView(this.#shirt(this.red), true), blue: this.#shirtView(this.#shirt(this.blue), true) };
    }
    return v;
  }

  debugPlayer(p) {
    // Nel menu iniziale il round non è ancora cominciato: non c'è niente da mostrare.
    if (this.phase === 'INTRO') return {};
    return {
      draftStrokes: this.#sheet(p).strokes.length,
      draftSlogans: p.game.sloganDraft,
      vote: p.game.vote,
      slogans: p.game.slogans.map(s => s.text),
      handDrawingsFrom: p.game.handDrawings.map(id => this.#author(this.pieces.get(id).author)),
      handSlogansFrom: p.game.handSlogans.map(s => this.#author(s.author)),
    };
  }
}

const drawingsIn = (settings, round) => (round === 1 ? settings.FIRST_DRAWINGS : settings.SECOND_DRAWINGS);

function pair(value) {
  if (list(value).length !== 2) throw new GameError('Abbinamento non valido', 400);
  return value.map(integer);
}
