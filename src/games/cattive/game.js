import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, tidy } from '../../input.js';
import { tens } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { CARDS, SENTENCES } from './deck.js';

export const HAND = 6;
/** Lunghezza massima di una carta bianca. */
export const MAX_LENGTH = 60;
/** Il banco: gioca sempre una carta a caso. Il nome è più lungo di MAX_NAME, quindi non può averlo nessun giocatore. */
export const RANDO = 'Rando Cardissiano';
/** Le carte si leggono in non più di tante schermate: se sono di più se ne mettono due o più insieme. */
export const MAX_SCREENS = 11;
/** Quanto dura la rivelazione della carta vincente e di chi l'ha giocata, prima del tempo per guardare il resto. */
export const REVEAL_MS = 5000;

/**
 * Punti di una partita intera alla carta più votata e all'ultima tra quelle votate. Il massimo è sotto i 7000 degli altri giochi
 * (MAX_POINTS) perché qui vince sempre uno solo: con 7000 contava più degli altri.
 */
const FIRST_POOL = 5600;
const LAST_POOL = 2400;
/** Punti di un turno, in una partita di rounds turni: first alla carta più votata, last all'ultima tra quelle votate. */
export const stakesFor = rounds => ({ first: tens(FIRST_POOL / rounds), last: tens(LAST_POOL / rounds) });

/** Punti per ogni numero di voti, da una lista di voti: a pari voti lo stesso posto, in mezzo distanze uguali, zero senza voti. */
export function pointsFor(votes, { first, last }) {
  const places = [...new Set(votes.filter(Boolean))].sort((a, b) => b - a);
  return votes.map(n => {
    if (!n) return 0;
    return places.length === 1 ? first : tens(first - ((first - last) * places.indexOf(n)) / (places.length - 1));
  });
}

/** Quante schermate per leggere count carte, e quante carte su ognuna. */
export function screensFor(count) {
  const each = Math.ceil(count / MAX_SCREENS);
  return { each, screens: Math.ceil(count / each) };
}

const readMs = (settings, count) => 1000 * settings.READ_SECONDS * Math.min(count, MAX_SCREENS);

/**
 * Carte Cattive. Ogni turno: PICK (tutti completano la stessa frase con una carta della mano), SHOW (si leggono tutte, senza
 * nomi), VOTE (si vota quella che fa più ridere) e RESULT, in cui si può anche cambiare una carta.
 */
export class Cattive extends Game {
  static INFO = { name: 'Carte Cattive', tagline: 'Vince chi fa più ridere. Non per persone sensibili', minPlayers: 3 };
  static POOL = SENTENCES;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Turni', '', 1, 5, 3, 15),
    PICK_SECONDS: setting('Tempi', 'Per scegliere la carta', 's', 5, 45, 15, 120),
    READ_SECONDS: setting('Tempi', 'Per leggere ogni carta', 's', 1, 4, 3, 8),
    VOTE_SECONDS: setting('Tempi', 'Per votare', 's', 5, 20, 10, 90),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 10, 6, 30),
  };

  static PHASES = [['PICK', 'Scelta'], ['SHOW', 'Lettura'], ['VOTE', 'Voto'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['PICK', 'VOTE'];
  static SHOWS = ['SHOW', 'RESULT'];

  static lengths() { return { short: { ROUNDS: 3 }, medium: { ROUNDS: 5 }, long: { ROUNDS: 8 } }; }

  static QUICK = { PICK_SECONDS: 15, VOTE_SECONDS: 6, RESULT_SECONDS: 4 };

  /** Una carta a testa, più quella del banco. */
  static estimateMs(s, n) {
    return s.ROUNDS * (1000 * (s.PICK_SECONDS + s.VOTE_SECONDS + s.RESULT_SECONDS) + readMs(s, n + 1) + REVEAL_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Posizione in SENTENCES della frase in corso. */
    this.sentence = null;
    /** Le carte in mano a ognuno, per id: posizioni in CARDS. */
    this.hands = {};
    /** Chi ha già giocato la sua carta bianca, per id. */
    this.blanks = {};
    /** Quello che ognuno ha scelto, per id: { card }, posizione in CARDS, oppure { card: null, text } per la carta bianca. */
    this.choices = {};
    /** Le carte in tavola, mescolate: { text, author }, con author null per il banco. */
    this.table = [];
    /** La posizione in table votata da ognuno, per id. */
    this.votes = {};
    this.points = {};
    /** Punti fatti da ognuno in questo turno. */
    this.gains = {};
    /** Chi ha già cambiato una carta in questo turno, per id: la carta nuova. */
    this.swaps = {};
    /** Le carte vincenti di ogni turno: { sentence, winners: [{ text, author }] }. */
    this.history = [];
  }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (!['pick', 'vote', 'swap'].includes(body.type)) return false;
    // round evita che un tocco in ritardo finisca nel turno successivo.
    if (integer(body.round) !== this.round) throw new GameError('Questo turno è già finito');
    if (body.type === 'vote') return this.vote(p, integer(body.option));
    if (body.type === 'swap') return this.swap(p, integer(body.card));
    return this.pick(p, body.card === null ? { card: null, text: clean(body.text) } : { card: integer(body.card) }, body.done === true);
  }

  /** Senza done è una carta solo toccata, o qualcuno che ci ripensa: vale lo stesso se scade il tempo. */
  pick(p, choice, done) {
    this.requirePhase('PICK');
    if (choice.card !== null) {
      if (!this.hands[p.id].includes(choice.card)) throw new GameError('Non hai questa carta', 400);
    } else {
      if (this.blanks[p.id]) throw new GameError('Hai già usato la tua carta bianca');
      if (choice.text.length > MAX_LENGTH) throw new GameError(`Massimo ${MAX_LENGTH} caratteri`);
      if (done && !written(choice.text)) throw new GameError('Scrivi prima la tua carta');
    }
    this.choices[p.id] = choice;
    this.setDone(p, done);
  }

  /** Si può cambiare idea finché non hanno votato tutti. */
  vote(p, option) {
    this.requirePhase('VOTE');
    if (!this.table[option]) throw new GameError('Voto non valido', 400);
    if (this.table[option].author === p.id) throw new GameError('Questa è la tua carta');
    this.votes[p.id] = option;
    this.changed();
    this.setDone(p, true);
  }

  /** Una carta a turno, mentre si guarda il risultato. Dopo l'ultimo turno non serve più. */
  swap(p, card) {
    this.requirePhase('RESULT');
    if (this.#last) throw new GameError('La partita è finita: non serve più');
    if (p.id in this.swaps) throw new GameError('Hai già cambiato una carta in questo turno');
    const at = this.hands[p.id].indexOf(card);
    if (at < 0) throw new GameError('Non hai questa carta', 400);
    this.swaps[p.id] = this.hands[p.id][at] = this.#drawCard();
    this.changed();
  }

  // ---------------------------------------------------------------- mazzi

  /** Il mazzo delle carte resta nella memoria della stanza: rigiocando non tornano finché non sono finite tutte. Poi si rimescola quello che nessuno ha in mano. */
  #drawCard() {
    if (!this.memory.cards?.length) {
      const held = new Set(Object.values(this.hands).flat());
      this.memory.cards = shuffle([...CARDS.keys()].filter(k => !held.has(k)), this.rnd);
    }
    return this.memory.cards.pop();
  }

  // ---------------------------------------------------------------- fasi

  get #last() { return this.round >= this.settings.ROUNDS; }

  start() {
    for (const { id } of this.players) {
      this.points[id] = 0;
      this.hands[id] = [];
      for (let k = 0; k < HAND; k++) this.hands[id].push(this.#drawCard());
    }
    this.#nextRound();
  }

  advance() {
    switch (this.phase) {
      case 'PICK':
        this.#deal();
        this.enter('SHOW', readMs(this.settings, this.table.length));
        break;
      case 'SHOW':
        this.enter('VOTE', this.settings.VOTE_SECONDS * 1000);
        break;
      case 'VOTE':
        this.#score();
        this.enter('RESULT', REVEAL_MS + this.settings.RESULT_SECONDS * 1000, REVEAL_MS);
        break;
      case 'RESULT':
        if (this.#last) this.finish();
        else this.#nextRound();
        break;
    }
  }

  #nextRound() {
    this.round++;
    this.sentence = this.pickFresh();
    this.choices = {};
    this.table = [];
    this.votes = {};
    this.gains = {};
    this.swaps = {};
    this.enter('PICK', this.settings.PICK_SECONDS * 1000);
  }

  /** Le carte scelte vanno in tavola con quella del banco, e in mano arriva subito la sostituta. */
  #deal() {
    const table = [{ text: CARDS[this.#drawCard()], author: null }];
    for (const p of this.players) {
      const chosen = this.choices[p.id];
      const blank = chosen?.card === null;
      if (blank && written(chosen.text)) {
        this.blanks[p.id] = true;
        table.push({ text: chosen.text, author: p.id });
        continue;
      }
      // Chi non c'è salta il turno; per chi c'è e non ha scelto decide il caso.
      if (!p.connected && (!chosen || blank)) continue;
      const hand = this.hands[p.id];
      const at = chosen && !blank ? hand.indexOf(chosen.card) : this.rnd.int(HAND);
      table.push({ text: CARDS[hand[at]], author: p.id });
      hand[at] = this.#drawCard();
    }
    this.table = shuffle(table, this.rnd);
  }

  #votesFor(option) { return Object.values(this.votes).filter(k => k === option).length; }

  /** Vero se la carta del banco è la più votata da sola. A pari merito vince il giocatore. */
  get #shame() {
    const rando = this.#votesFor(this.table.findIndex(c => c.author === null));
    return rando > 0 && this.table.every((c, k) => c.author === null || this.#votesFor(k) < rando);
  }

  #score() {
    const shame = this.#shame;
    const cards = this.table.map((card, k) => ({ ...card, votes: this.#votesFor(k) })).filter(c => c.author !== null);
    const points = shame ? cards.map(() => 0) : pointsFor(cards.map(c => c.votes), stakesFor(this.settings.ROUNDS));
    cards.forEach(({ author }, k) => {
      this.gains[author] = points[k];
      this.points[author] += points[k];
    });
    const winners = this.#winners.map(k => this.table[k]);
    if (winners.length) this.history.push({ sentence: this.sentence, winners });
  }

  /** Posizioni in table delle carte più votate: quella del banco solo se ha vinto da sola. Vuota se non ha votato nessuno. */
  get #winners() {
    const votes = this.table.map((_, k) => this.#votesFor(k));
    const most = Math.max(...votes);
    const shame = this.#shame;
    return most ? [...votes.keys()].filter(k => votes[k] === most && (this.table[k].author !== null || shame)) : [];
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'PICK') {
      const mine = this.choices[p.id];
      if (!mine || (mine.card === null && !written(mine.text))) this.choices[p.id] = { card: this.hands[p.id][this.rnd.int(HAND)] };
    } else if (this.phase === 'VOTE') {
      const allowed = [...this.table.keys()].filter(k => this.table[k].author !== p.id);
      this.votes[p.id] ??= allowed[this.rnd.int(allowed.length)];
    }
  }

  /** Le fasi si ripetono a ogni turno: sono passate solo nell'ultimo. */
  passed(target) {
    return super.passed(target) && this.#last;
  }

  // ---------------------------------------------------------------- viste

  #author(id) { return id === null ? RANDO : this.nameOf(id); }

  #hand(id) { return this.hands[id].map(k => ({ id: k, text: CARDS[k] })); }

  phaseView(me, withDrafts) {
    if (this.phase === 'FINAL') {
      return { history: this.history.map(({ sentence, winners }) => ({
        text: SENTENCES[sentence], winners: winners.map(({ text, author }) => ({ text, name: this.#author(author), rando: author === null })),
      })) };
    }
    const v = this.screenPhase();
    if (this.phase === 'PICK') {
      Object.assign(v, { hand: this.#hand(me.id), blank: !this.blanks[me.id], maxLength: MAX_LENGTH });
      if (withDrafts) v.draft = this.choices[me.id] ?? null;
    } else if (this.phase === 'VOTE') {
      Object.assign(v, { mine: this.table.findIndex(c => c.author === me.id), myVote: this.votes[me.id] ?? null });
    } else if (this.phase === 'RESULT') {
      this.table.forEach(({ author }, k) => { v.board[k].mine = author === me.id; });
      Object.assign(v, {
        gain: this.gains[me.id] ?? 0,
        // Dopo l'ultimo turno la mano non serve più.
        hand: this.#last ? null : this.#hand(me.id),
        swapped: this.swaps[me.id] ?? null,
        ranking: this.ranking(),
      });
    }
    return v;
  }

  screenPhase() {
    if (this.phase === 'FINAL') return {};
    const v = { round: this.round, rounds: this.settings.ROUNDS, text: SENTENCES[this.sentence] };
    if (this.phase === 'PICK') return v;
    if (this.phase === 'SHOW') return Object.assign(v, { cards: this.table.map(c => c.text), each: screensFor(this.table.length).each });
    if (this.phase === 'VOTE') return Object.assign(v, { cards: this.table.map(c => c.text) });
    return Object.assign(v, {
      winners: this.#winners,
      shame: this.#shame,
      board: this.table.map(({ text, author }, k) => ({ text, name: this.#author(author), rando: author === null, votes: this.#votesFor(k), points: this.gains[author] ?? 0 })),
    });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, text: SENTENCES[this.sentence], table: this.table };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], hand: this.hands[p.id]?.map(k => CARDS[k]), choice: this.choices[p.id] ?? null, vote: this.table[this.votes[p.id]]?.text ?? null };
  }
}

/** La frase ha già il suo punto in fondo. */
const clean = raw => tidy(raw).replace(/[\s.]+$/, '');
const written = text => /[\p{L}\p{N}]/u.test(text);
