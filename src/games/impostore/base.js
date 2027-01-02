import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, string, tidy } from '../../input.js';
import { rounded } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { isSecret } from './match.js';

export const MAX_GUESS = 40;
/**
 * I punti qui sotto valgono con una parola a partita: con più parole ognuna vale meno, così il totale resta simile.
 * A ogni innocente se vincono loro, e a chi vota un impostore, diviso per quanti sono: con più impostori si vota più volte.
 */
export const INNOCENT_POINTS = 2000;
export const VOTE_POINTS = 1000;
/** A ogni impostore se vincono loro, e a chi una volta scoperto indovina la parola. */
export const IMPOSTOR_POINTS = 3000;
export const GUESS_POINTS = 1000;

/** Quando si può toccare «Avanti»: nel verdetto dopo aver visto chi era (vedi SUSPENSE_MS nelle pagine), nel risultato quasi subito. */
export const VERDICT_MS = 4500;
export const RESULT_MS = 2000;

/** Secondi per turno: in tanti si aspetta a lungo il proprio, e quando arriva ci si è già pensato. */
const TURN_SECONDS = 30;
const FAST_TURN_SECONDS = 20;
/** Fino a FEW giocatori i turni sono lenti anche in una partita lunga. Da MANY sono sempre veloci, e nella lunga si fa un giro solo. */
const FEW = 5;
/** Fino a qui l'impostore è uno solo: per dargli qualche speranza gli bastano due innocenti eliminati. */
const SOLO = 6;
const MANY = 8;
/** Quanti innocenti eliminati fanno vincere gli impostori: più si è, più voti servono per trovarli tutti. */
const mistakesFor = n => (n >= 17 ? 5 : n >= 13 ? 4 : n > SOLO ? 3 : 2);
/** Più si è, più impostori. */
const impostorsFor = n => (n >= 17 ? 4 : n >= 13 ? 3 : n > SOLO ? 2 : 1);

/**
 * Le regole comuni a Impostore e Falso d'Autore. Tutti sanno la parola segreta tranne gli impostori, che hanno un indizio.
 * Ogni parola: ROLE (ognuno guarda la sua), TURN, uno alla volta, per uno o due giri, VOTE, che si ripete tra chi è a pari
 * merito, VERDICT, GUESS se era un impostore; poi un altro giro e un altro voto, finché vince qualcuno: RESULT.
 *
 * Cosa si fa a ogni turno lo decide il gioco: takeTurn, closeTurn, autoTurn, turnView e boardView.
 */
export class ImpostorGame extends Game {
  static SETTINGS = {
    ROUNDS: setting('Partita', 'Parole', '', 1, 1, 1, 10),
    IMPOSTORS: setting('Partita', 'Impostori', '', 1, 1, 1, 6),
    LAPS: setting('Partita', 'Giri prima del voto', '', 1, 2, 1, 3),
    MISTAKES: setting('Partita', 'Innocenti eliminati per perdere', '', 1, 3, 1, 5),
    TURN_SECONDS: setting('Tempi', 'Per ogni turno', 's', 5, TURN_SECONDS, 10, 90),
    VOTE_SECONDS: setting('Tempi', 'Per discutere e votare', 's', 10, 60, 20, 300),
    GUESS_SECONDS: setting('Tempi', "Per l'ultima occasione dell'impostore", 's', 5, 20, 10, 60),
  };

  static PHASES = [['ROLE', 'Parola'], ['TURN', 'Turni'], ['VOTE', 'Voto'], ['VERDICT', 'Verdetto'], ['GUESS', null], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['ROLE', 'TURN', 'VOTE', 'GUESS'];
  static SHOWS = ['VERDICT', 'RESULT'];
  /** Le parole del gioco: { word, hint }. */
  static WORDS = [];
  static get POOL() { return this.WORDS; }

  static ROLE_SECONDS = 20;
  static RUNOFF_SECONDS = 20;
  static VERDICT_SECONDS = 9;
  static RESULT_SECONDS = 15;

  static lengths(n) {
    const many = n >= MANY;
    return {
      short: { ROUNDS: 1, LAPS: 1, TURN_SECONDS: FAST_TURN_SECONDS },
      medium: { ROUNDS: 1, LAPS: 2, TURN_SECONDS: many ? FAST_TURN_SECONDS : TURN_SECONDS },
      long: { ROUNDS: 2, LAPS: many ? 1 : 2, TURN_SECONDS: n <= FEW ? TURN_SECONDS : FAST_TURN_SECONDS },
    };
  }

  static usual(n) { return { IMPOSTORS: impostorsFor(n), MISTAKES: mistakesFor(n) }; }

  static worth({ ROUNDS }) { return { win: rounded(INNOCENT_POINTS / ROUNDS) }; }

  static QUICK = { TURN_SECONDS: 7, VOTE_SECONDS: 15, GUESS_SECONDS: 8 };

  /**
   * Ogni voto fa uscire qualcuno, e dopo si fa un altro giro tra chi resta. Al massimo escono tutti gli innocenti che si possono
   * sbagliare e tutti gli impostori tranne uno, ogni volta con uno spareggio. Al minimo si vota una volta in più di quanti sono
   * gli impostori, che è quello che succede di solito.
   */
  static estimateMs(s, n, quick) {
    const impostors = Math.min(s.IMPOSTORS, Math.floor((n - 1) / 2));
    const most = Math.min(s.MISTAKES, n - 2 * impostors) + impostors - 1;
    const votes = quick ? Math.min(impostors + 1, most) : most;
    const [role, verdict, result, runoff] = quick ? [8, 8, 8, 0] : [this.ROLE_SECONDS, this.VERDICT_SECONDS, this.RESULT_SECONDS, this.RUNOFF_SECONDS];
    let turns = n * s.LAPS;
    for (let out = 1; out < votes; out++) turns += n - out;
    return 1000 * s.ROUNDS * (role + turns * s.TURN_SECONDS + votes * (s.VOTE_SECONDS + runoff + verdict) + impostors * s.GUESS_SECONDS + result);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Posizione in WORDS della parola in corso. */
    this.asked = null;
    /** Ordine di gioco e impostori di questa parola, per id. */
    this.order = [];
    this.impostors = [];
    /** Chi è stato eliminato, nell'ordine. */
    this.out = [];
    /** A chi tocca, chi viene dopo, e un numero che cambia a ogni turno. */
    this.turn = null;
    this.queue = [];
    this.turnNo = 0;
    /** Quanti voti ci sono già stati per questa parola. */
    this.ballots = 0;
    /** Quanti giri si fanno prima del prossimo voto. */
    this.laps = 1;
    /** Chi si può votare, e se è uno spareggio. */
    this.candidates = [];
    this.runoff = false;
    /** Chi ha votato chi, per id. */
    this.votes = {};
    /** L'ultimo eliminato: { id, impostor, coin, tally }. */
    this.verdict = null;
    /** Le parole tentate dagli impostori scoperti, per id. */
    this.guesses = {};
    /** 'innocents' o 'impostors'. */
    this.winner = null;
    this.points = {};
    /** Punti fatti da ognuno con questa parola. */
    this.gains = {};
    /** Per che cosa, per id: { win, vote, guess }, coi punti di ognuno, e hits, quanti voti giusti. */
    this.why = {};
  }

  get secret() { return this.constructor.WORDS[this.asked]; }

  /** Chi è ancora in gioco: né eliminato né uscito dalla stanza. */
  alive() {
    return this.order.filter(id => !this.out.includes(id) && this.players.some(p => p.id === id && !p.left));
  }

  isImpostor(id) { return this.impostors.includes(id); }

  /** Quanti innocenti si possono ancora far uscire prima di perdere: in pochi si perde prima, perché gli impostori vincono anche alla pari. */
  mistakesLeft() {
    const ids = this.alive();
    const hidden = ids.filter(id => this.isImpostor(id)).length;
    const mistakes = this.out.filter(id => !this.isImpostor(id)).length;
    return Math.max(0, Math.min(this.settings.MISTAKES - mistakes, ids.length - 2 * hidden));
  }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    switch (body.type) {
      case 'seen': {
        this.requirePhase('ROLE');
        this.setDone(p, true);
        return true;
      }
      case 'turn': {
        this.requirePhase('TURN');
        // turn evita che un tocco in ritardo valga per il turno dopo.
        if (this.turn !== p.id || integer(body.turn) !== this.turnNo) throw new GameError('Non è il tuo turno');
        this.takeTurn(p, body, body.done === true);
        if (body.done === true) this.setDone(p, true);
        return true;
      }
      case 'accuse': return this.#accuse(p, string(body.player), integer(body.ballot));
      case 'guess': return this.#guess(p, tidy(body.text), body.done === true);
      default: return false;
    }
  }

  /** Si può cambiare idea finché non hanno votato tutti. */
  #accuse(p, id, ballot) {
    this.requirePhase('VOTE');
    if (ballot !== this.ballots) throw new GameError('Questo voto è già finito');
    if (!this.alive().includes(p.id)) throw new GameError('Sei fuori: non puoi votare');
    if (id === p.id) throw new GameError('Non puoi votare te');
    if (!this.candidates.includes(id)) throw new GameError('Voto non valido', 400);
    this.votes[p.id] = id;
    this.changed();
    this.setDone(p, true);
  }

  #guess(p, text, done) {
    this.requirePhase('GUESS');
    if (p.id !== this.verdict.id) throw new GameError('Non tocca a te');
    if (text.length > MAX_GUESS) throw new GameError(`Massimo ${MAX_GUESS} caratteri`);
    if (done && !text) throw new GameError('Scrivi una parola');
    this.guesses[p.id] = text;
    if (done) this.setDone(p, true);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextWord();
  }

  advance() {
    switch (this.phase) {
      case 'ROLE':
        this.#laps(this.settings.LAPS);
        break;
      case 'TURN':
        this.closeTurn(this.turn);
        this.#nextTurn();
        break;
      case 'VOTE':
        this.#count();
        break;
      case 'VERDICT':
        if (this.verdict.impostor) this.#enterFor('GUESS', this.settings.GUESS_SECONDS, [this.verdict.id]);
        else this.#carryOn();
        break;
      case 'GUESS':
        this.#carryOn();
        break;
      case 'RESULT':
        if (this.round < this.settings.ROUNDS) this.#nextWord();
        else this.finish();
        break;
    }
  }

  /** Una fase in cui hanno da fare solo alcuni: gli altri risultano già a posto. */
  #enterFor(phase, seconds, ids) {
    this.enter(phase, seconds * 1000);
    for (const p of this.players) if (!ids.includes(p.id)) p.game.done = true;
  }

  #nextWord() {
    const { ROLE_SECONDS } = this.constructor;
    this.round++;
    this.asked = this.pickFresh();
    this.out = [];
    this.order = shuffle(this.players.filter(p => !p.left).map(p => p.id), this.rnd);
    const n = this.order.length;
    // Gli impostori sono sempre meno degli innocenti, altrimenti avrebbero già vinto.
    const count = Math.max(1, Math.min(this.settings.IMPOSTORS, Math.floor((n - 1) / 2)));
    this.impostors = shuffle([...this.order], this.rnd).slice(0, count);
    Object.assign(this, { turn: null, queue: [], ballots: 0, candidates: [], runoff: false, votes: {}, verdict: null, guesses: {}, winner: null, gains: {}, why: {} });
    this.clearBoard();
    this.enter('ROLE', ROLE_SECONDS * 1000);
  }

  #laps(count) {
    const ids = this.alive();
    this.laps = count;
    this.queue = Array.from({ length: count }, () => ids).flat();
    this.#nextTurn();
  }

  #nextTurn() {
    // Se nel frattempo qualcuno è uscito la partita può essere già decisa.
    if (this.#decide()) return;
    const ids = this.alive();
    this.queue = this.queue.filter(id => ids.includes(id));
    this.turn = this.queue.shift() ?? null;
    if (this.turn) {
      this.turnNo++;
      this.#enterFor('TURN', this.settings.TURN_SECONDS, [this.turn]);
    } else {
      this.#vote(ids, false);
    }
  }

  #vote(candidates, runoff) {
    this.ballots++;
    Object.assign(this, { candidates, runoff, votes: {} });
    this.#enterFor('VOTE', runoff ? this.constructor.RUNOFF_SECONDS : this.settings.VOTE_SECONDS, this.alive());
  }

  /** Esce il più votato. A pari merito si rivota solo tra loro; se è pari anche lì, tira a sorte la monetina. */
  #count() {
    // Chi è uscito dalla stanza non conta più, né come voto né come sospetto.
    const ids = this.alive();
    const suspects = this.candidates.filter(id => ids.includes(id));
    const tally = (suspects.length ? suspects : ids)
      .map(id => ({ id, voters: ids.filter(v => this.votes[v] === id) }))
      .sort((a, b) => b.voters.length - a.voters.length);
    if (!this.runoff) {
      for (const { id, voters } of tally) {
        if (this.isImpostor(id)) for (const v of voters) if (!this.isImpostor(v)) this.#gain(v, VOTE_POINTS / this.impostors.length, 'vote');
      }
    }
    const top = tally.filter(t => t.voters.length === tally[0]?.voters.length).map(t => t.id);
    if (this.#decide()) return;
    if (top.length > 1 && !this.runoff) {
      this.#vote(top, true);
      return;
    }
    const id = top[this.rnd.int(top.length)];
    this.verdict = { id, impostor: this.isImpostor(id), coin: top.length > 1, tally };
    this.out.push(id);
    this.event(`${this.nameOf(id)} è fuori${this.verdict.impostor ? ': era un impostore' : ''}`);
    this.enter('VERDICT', this.constructor.VERDICT_SECONDS * 1000, VERDICT_MS);
  }

  #carryOn() {
    if (!this.#decide()) this.#laps(1);
  }

  /** Se la parola è decisa assegna i punti e mostra il risultato. */
  #decide() {
    const ids = this.alive();
    const hidden = ids.filter(id => this.isImpostor(id)).length;
    const mistakes = this.out.filter(id => !this.isImpostor(id)).length;
    if (!hidden) this.winner = 'innocents';
    else if (hidden >= ids.length - hidden || mistakes >= this.settings.MISTAKES) this.winner = 'impostors';
    else return false;
    for (const id of this.order) {
      if (this.isImpostor(id) === (this.winner === 'impostors')) this.#gain(id, this.isImpostor(id) ? IMPOSTOR_POINTS : INNOCENT_POINTS, 'win');
      if (this.guessed(id)) this.#gain(id, GUESS_POINTS, 'guess');
    }
    this.closeBoard();
    this.enter('RESULT', this.constructor.RESULT_SECONDS * 1000, RESULT_MS);
    return true;
  }

  guessed(id) { return !!this.guesses[id] && isSecret(this.guesses[id], this.secret.word); }

  /** Quanto valgono dei punti con le parole di questa partita. */
  worth(points) { return rounded(points / this.settings.ROUNDS); }

  #gain(id, base, reason) {
    const points = this.worth(base);
    this.gains[id] = (this.gains[id] ?? 0) + points;
    const why = this.why[id] ??= {};
    why[reason] = (why[reason] ?? 0) + points;
    if (reason === 'vote') why.hits = (why.hits ?? 0) + 1;
    this.points[id] += points;
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- da riempire in ogni gioco

  /** La mossa di chi è di turno, da controllare. Senza done è una bozza. */
  takeTurn() { throw new Error('takeTurn mancante'); }
  /** Il turno è finito, anche per il tempo scaduto: la bozza diventa definitiva. */
  closeTurn() { throw new Error('closeTurn mancante'); }
  /** La mossa di un bot, conservando la bozza se c'è. */
  autoTurn() {}
  /** Si comincia una parola nuova. */
  clearBoard() {}
  /** La parola è decisa. */
  closeBoard() {}
  /** Tutto quello che è stato fatto finora con questa parola, uguale per tutti. */
  boardView() { return {}; }
  /** Il turno in corso. withDraft per chi si ricollega mentre tocca a lui. */
  turnView() { return {}; }
  finalView() { return {}; }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'TURN') {
      this.autoTurn(p);
    } else if (this.phase === 'VOTE') {
      // Un impostore non vota un altro impostore, se può: non lo sa, ma così la partita coi bot è più combattuta.
      const others = this.candidates.filter(id => id !== p.id);
      const pool = this.isImpostor(p.id) && others.some(id => !this.isImpostor(id)) ? others.filter(id => !this.isImpostor(id)) : others;
      if (pool.length) this.votes[p.id] ??= pool[this.rnd.int(pool.length)];
    } else if (this.phase === 'GUESS') {
      const { WORDS } = this.constructor;
      this.guesses[p.id] ||= this.rnd.int(3) ? WORDS[this.rnd.int(WORDS.length)].word : this.secret.word;
    }
  }

  /** Le fasi si ripetono a ogni parola: sono passate solo nell'ultima. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  phaseView(me, withDrafts) {
    if (this.phase === 'FINAL') return this.finalView();
    const impostor = this.isImpostor(me.id);
    const v = Object.assign(this.screenPhase(), {
      // Chi ha un indizio al posto della parola sa di essere un impostore. Degli altri non sa niente.
      role: { impostor, text: impostor ? this.secret.hint : this.secret.word },
      watching: !this.alive().includes(me.id),
    });
    if (this.phase === 'TURN') {
      const mine = this.turn === me.id;
      // Chi è di turno ha già il suo lavoro sul telefono.
      if (mine) delete v.live;
      return Object.assign(v, { mine, ...this.turnView(mine, mine && withDrafts) });
    }
    if (this.phase === 'VOTE') v.myVote = this.votes[me.id] ?? null;
    if (this.phase === 'VERDICT' || this.phase === 'GUESS') v.itsMe = this.verdict.id === me.id;
    if (this.phase === 'GUESS') {
      Object.assign(v, { maxLength: MAX_GUESS, guessPoints: this.worth(GUESS_POINTS) });
      if (withDrafts && v.itsMe) v.draft = this.guesses[me.id] ?? '';
    }
    if (this.phase === 'RESULT') Object.assign(v, { won: this.order.includes(me.id) && impostor === (this.winner === 'impostors'), gain: this.gains[me.id] ?? 0, why: this.why[me.id] ?? {} });
    return v;
  }

  /** Quello che sanno tutti: mai i ruoli né la parola prima del risultato, né cosa tenta chi è stato scoperto. */
  screenPhase() {
    if (this.over) return {};
    const names = ids => ids.map(id => this.nameOf(id));
    const v = {
      round: this.round,
      rounds: this.settings.ROUNDS,
      /** Quanti impostori c'erano e quanti ne restano: lo sanno tutti. */
      impostors: this.impostors.length,
      hidden: this.impostors.filter(id => !this.out.includes(id)).length,
      mistakesLeft: this.mistakesLeft(),
      out: this.out.map(id => ({ name: this.nameOf(id), impostor: this.isImpostor(id) })),
      ...this.boardView(),
    };
    if (this.phase === 'TURN') {
      Object.assign(v, { turn: this.turnNo, turnOf: this.nameOf(this.turn), ...this.#lap(), ...this.turnView(false) });
    }
    if (this.phase === 'VOTE') Object.assign(v, { ballot: this.ballots, runoff: this.runoff, candidates: this.candidates.map(id => ({ id, name: this.nameOf(id) })) });
    if (this.phase === 'VERDICT' || this.phase === 'GUESS') {
      const { id, impostor: caught, coin, tally } = this.verdict;
      Object.assign(v, { ballot: this.ballots, name: this.nameOf(id), caught, coin, tally: tally.map(t => ({ name: this.nameOf(t.id), voters: names(t.voters) })) });
    }
    if (this.phase === 'RESULT') {
      Object.assign(v, {
        winner: this.winner, word: this.secret.word, hint: this.secret.hint, culprits: names(this.impostors),
        guesses: this.impostors.filter(id => this.guesses[id]).map(id => ({ name: this.nameOf(id), text: this.guesses[id], right: this.guessed(id) })),
        guessPoints: this.worth(GUESS_POINTS),
      });
    }
    return v;
  }

  /** Il giro in corso: lap di laps, again se si è già votato, line chi ne fa parte, in ordine, e at a che punto si è. */
  #lap() {
    const ids = this.alive();
    return {
      lap: this.laps - this.queue.filter(id => id === this.turn).length, laps: this.laps, again: this.ballots > 0,
      line: ids.map(id => this.nameOf(id)), at: ids.indexOf(this.turn),
    };
  }

  /** Il codice della parola la farebbe riconoscere: agli impostori arriva solo quando si scopre. */
  knows(me) { return !this.isImpostor(me.id) || ['RESULT', 'FINAL'].includes(this.phase); }

  playerView(p) {
    // Chi non è di turno risulta già a posto: "fatto" ha senso solo dove tocca a tutti.
    return { done: p.game.done };
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, word: this.secret?.word, hint: this.secret?.hint, turnOf: this.turn && this.nameOf(this.turn), winner: this.winner };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], impostor: this.isImpostor(p.id), out: this.out.includes(p.id), vote: this.votes[p.id] ? this.nameOf(this.votes[p.id]) : null };
  }
}
