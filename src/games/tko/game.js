import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, list } from '../../input.js';
import { tens } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { EMPTY_SHEET, isBlank, parseSheet } from '../../sheet.js';
import { doodle, DOODLES, shuffledSlogans } from './content.js';
import { dealDrawings, dealSlogans } from './deal.js';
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
 * quelli di ogni titolo di fine round e della campionessa della finale. Chi compone arriva a 5200; il resto fino a MAX_POINTS
 * viene dai suoi disegni e slogan sulle magliette degli altri.
 */
export const POINTS = { maker: 1700, artist: 850, writer: 850, title: 300, champion: 600 };
/** Con un round solo mancano il secondo e la finale: tutto vale di più, così la partita intera pesa uguale. */
const SINGLE_ROUND = 2;
/** Fino a qui si è in pochi, e il torneo è breve. */
const FEW = 8;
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
 * author null se l'ha fatto il gioco; i fogli in corso stanno in drafts.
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

  /** Una partita corta ha un round solo, senza finale. In pochi quella lunga ha due magliette a testa, che allungano il torneo. */
  static lengths(n) {
    const one = { ROUNDS: 1, SHIRTS: 1, FIRST_DRAWINGS: 3, SECOND_DRAWINGS: 1 };
    return { short: one, medium: { ...one, ROUNDS: 2 }, long: { ROUNDS: 2, SHIRTS: n <= FEW ? 2 : 1, FIRST_DRAWINGS: 3, SECOND_DRAWINGS: 3 } };
  }

  /** Durata se ogni fase e ogni pausa usano tutto il loro tempo. */
  static estimateMs(s, n) {
    const match = LOOK_MS + s.VOTE_SECONDS * 1000 + Math.min(REVEAL_MS * n, REVEAL_MAX_MS) + SUSPENSE_MS + VERDICT_MS;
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

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) p.game.points = 0;
    this.#startRound();
  }

  #startRound() {
    this.gameRound++;
    this.drawRound = 1;
    this.shirts = [];
    for (const p of this.players) Object.assign(p.game, freshRound(), { before: p.game.points });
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
    const card = id => ({ id, author: this.pieces.get(id).author });
    const drawings = dealDrawings(this.players.flatMap(p => p.game.drawings).map(card), this.spareDrawings.map(card), ids, () => {
      const id = this.rnd.id();
      this.pieces.set(id, { author: null, ...this.#systemDoodle() });
      return card(id);
    }, this.rnd);
    const slogans = dealSlogans(this.players.flatMap(p => p.game.slogans), ids, () => this.#systemSlogan(), this.rnd);
    for (const p of this.players) {
      p.game.handDrawings = drawings.get(p.id).map(d => d.id);
      p.game.handSlogans = slogans.get(p.id);
    }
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
      this.#award(champion.maker, POINTS.champion);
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
    for (const s of [ranking[0], streak]) this.#award(s.maker, POINTS.title);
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
  #award(id, points) {
    const p = this.players.find(x => x.id === id);
    if (p) p.game.points += tens(points * (this.settings.ROUNDS > 1 ? 1 : SINGLE_ROUND));
  }

  /** A fine round ogni maglietta paga chi l'ha fatta. Con più magliette a testa ognuna vale meno. */
  #payShirts() {
    for (const s of this.shirts) {
      const part = s.shares / Math.max(1, s.matches) / this.settings.SHIRTS;
      this.#award(s.maker, POINTS.maker * part);
      this.#award(this.pieces.get(s.drawing).author, POINTS.artist * part);
      this.#award(s.slogan.author, POINTS.writer * part);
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
        if (this.next === 'DRAW' || this.next === 'FINALS') Object.assign(v, { results: this.#resultsView(), ranking: this.ranking(), gain: me.game.points - me.game.before });
        if (this.next === 'FINALS') v.semifinals = this.finals.pairs.map(ids => ids.map(id => this.#shirtView(this.#shirt(id), false)));
        v.written = this.players.reduce((sum, p) => sum + p.game.slogans.length, 0);
        v.myDrawings = me.game.drawings.filter(id => this.pieces.get(id).author === me.id).map(id => this.#drawingView(id));
        v.myShirts = this.shirts.filter(s => s.maker === me.id).map(s => this.#shirtView(s, false));
        break;
      case 'FINAL':
        v.results = this.#resultsView();
        v.champion = this.finals && !this.stopped ? this.#shirtView(this.#shirt(this.winner), true) : null;
        break;
      default:
        v.match = this.#matchView(me);
    }
    return v;
  }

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
    const { author, fabric } = this.pieces.get(s.drawing);
    const v = { id: s.id, drawing: s.drawing, fabric, slogan: s.slogan.text };
    if (!credits) return v;
    return { ...v, maker: this.nameOf(s.maker), artist: this.#author(author), writer: this.#author(s.slogan.author), wins: s.wins, votes: s.votes };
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
