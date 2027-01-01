import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, string } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { setting } from '../../settings.js';
import { known } from './dictionary.js';
import { WORDS } from './words.js';

export const LETTERS = 5;
export const TRIES = 6;
/** Quanto ci mette la parola a scoprirsi, prima del tempo per guardare il risultato. */
export const REVEAL_MS = 3500;
/** Come si dividono i punti di una parola: le lettere trovate, i tentativi risparmiati e chi ci arriva prima. */
export const SHARES = { found: 0.4, tries: 0.3, speed: 0.3 };
/** Ogni quanto prova una parola un bot, in millesimi. */
const BOT_PACE = [7000, 22_000];

/** Punti in palio a parola. */
export const stakeFor = rounds => tens(MAX_POINTS / rounds);

/**
 * Il confronto tra un tentativo e la parola giusta, un segno per lettera: "o" al posto giusto, "x" in un altro posto, "-" assente.
 * Una lettera doppia nel tentativo è segnata due volte solo se è doppia anche nella parola.
 */
export function compare(guess, word) {
  const marks = [...guess].map((c, k) => (c === word[k] ? 'o' : '-'));
  const left = [...word].filter((c, k) => marks[k] !== 'o');
  return marks.map((mark, k) => {
    const at = mark === 'o' ? -1 : left.indexOf(guess[k]);
    if (at < 0) return mark;
    left.splice(at, 1);
    return 'x';
  }).join('');
}

/** Quanto si è scoperto con tutti i tentativi insieme, da 0 a 1: una lettera al suo posto vale intera, una che si sa solo che c'è la metà. */
export function found(rows) {
  const placed = new Set();
  const seen = {};
  for (const { word, marks } of rows) {
    const here = {};
    [...word].forEach((c, k) => {
      if (marks[k] === 'o') placed.add(`${c}${k}`);
      if (marks[k] !== '-') here[c] = (here[c] ?? 0) + 1;
    });
    for (const [c, times] of Object.entries(here)) seen[c] = Math.max(seen[c] ?? 0, times);
  }
  for (const spot of placed) seen[spot[0]]--;
  // Verdi in tentativi diversi possono essere più di quanti se ne sono visti insieme.
  const elsewhere = Object.values(seen).reduce((sum, times) => sum + Math.max(0, times), 0);
  return (placed.size + elsewhere / 2) / LETTERS;
}

/** Quanto valgono i tentativi, da 0 a 1: tutto fino al secondo, che è già fortuna, poi si scende. */
export const thrift = tries => Math.min(1, (TRIES + 1 - tries) / (TRIES - 1));

/** Quanto vale la velocità, da 0 a 1: l'ordine d'arrivo, o da soli il tempo avanzato. place parte da 0. */
export const speed = (place, players, left) => (players > 1 ? (players - 1 - place) / (players - 1) : left);

/** Cinquina. Ogni parola: GUESS (tutti cercano la stessa, ognuno per conto suo) e RESULT. */
export class Cinquina extends Game {
  static INFO = { name: 'Cinquina', tagline: 'Una parola, sei tentativi', minPlayers: 1 };
  static POOL = WORDS;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Parole', '', 1, 3, 1, 10),
    GUESS_SECONDS: setting('Tempi', 'Per trovare la parola', 's', 15, 180, 60, 600),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 12, 5, 30),
  };

  static PHASES = [['GUESS', 'Parola'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica']];
  static TOGETHER = ['GUESS'];
  static SHOWS = ['RESULT'];

  static lengths() { return { short: { ROUNDS: 2 }, medium: { ROUNDS: 3 }, long: { ROUNDS: 5 } }; }

  static QUICK = { GUESS_SECONDS: 90, RESULT_SECONDS: 4 };

  static estimateMs(s) {
    return s.ROUNDS * (1000 * (s.GUESS_SECONDS + s.RESULT_SECONDS) + REVEAL_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Posizioni in WORDS delle parole giocate, l'ultima è quella in corso. */
    this.asked = [];
    /** I tentativi di ognuno per la parola in corso, per id: { word, marks, ms }, con ms dall'inizio. Chi non ha provato non c'è. */
    this.rows = {};
    this.points = {};
    /** Com'è andata la parola appena finita, da chi ha fatto più punti: { id, solved, ms, found, tries, speed }, gli ultimi tre in punti. */
    this.results = [];
    /** Chi ha trovato ogni parola finita, dal primo: { word, solvers: [{ id, tries }] }. */
    this.history = [];
  }

  get word() { return WORDS[this.asked.at(-1)]; }
  get #elapsed() { return this.phaseMs - this.remaining; }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (body.type !== 'guess') return false;
    // round evita che un tocco in ritardo finisca nella parola successiva.
    if (integer(body.round) !== this.round) throw new GameError('Questa parola è già finita');
    return this.guess(p, integer(body.row), string(body.word));
  }

  /** row è il numero del tentativo, da 0: se il telefono rimanda lo stesso perché non ha avuto risposta, non vale due volte. */
  guess(p, row, word) {
    this.requirePhase('GUESS');
    const rows = this.rows[p.id] ?? [];
    if (rows[row]?.word === word) return;
    if (p.game.done) throw new GameError('Hai già finito');
    if (row !== rows.length) throw new GameError('Tentativo già fatto');
    if (!/^[a-z]{5}$/.test(word)) throw new GameError(`Servono ${LETTERS} lettere`);
    if (rows.some(r => r.word === word)) throw new GameError("L'hai già provata");
    if (!known(word)) throw new GameError(`«${word.toUpperCase()}» non è nel vocabolario`);
    this.#write(p, word, this.#elapsed);
    if (this.#finished(p)) this.setDone(p, true);
    else this.changed();
  }

  #write(p, word, ms) { (this.rows[p.id] ??= []).push({ word, marks: compare(word, this.word), ms }); }

  #solved(id) { return this.rows[id]?.at(-1).word === this.word; }
  #finished({ id }) { return this.#solved(id) || this.rows[id]?.length === TRIES; }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextRound();
  }

  advance() {
    if (this.phase === 'GUESS') {
      this.#score();
      this.enter('RESULT', REVEAL_MS + this.settings.RESULT_SECONDS * 1000, REVEAL_MS);
    } else if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #nextRound() {
    this.round++;
    this.asked.push(this.pickFresh());
    this.rows = {};
    this.results = [];
    this.enter('GUESS', this.settings.GUESS_SECONDS * 1000);
    for (const p of this.players) {
      p.game.plan = this.#plan();
      p.game.botAt = this.endsAt - this.phaseMs + p.game.plan.at(-1).ms;
    }
  }

  #score() {
    const stake = stakeFor(this.settings.ROUNDS);
    const solvers = this.players.filter(({ id }) => this.#solved(id)).map(({ id }) => this.rows[id].at(-1).ms);
    this.results = this.players.filter(({ id }) => id in this.rows).map(({ id }) => {
      const rows = this.rows[id];
      const { ms } = rows.at(-1);
      const solved = this.#solved(id);
      const place = solvers.filter(other => other < ms).length;
      return {
        id, solved, ms,
        found: tens(stake * SHARES.found * found(rows)),
        tries: solved ? tens(stake * SHARES.tries * thrift(rows.length)) : 0,
        speed: solved ? tens(stake * SHARES.speed * speed(place, this.players.length, Math.max(0, 1 - ms / this.phaseMs))) : 0,
      };
    }).sort((a, b) => total(b) - total(a) || a.ms - b.ms);
    for (const r of this.results) this.points[r.id] += total(r);
    const first = this.results.filter(r => r.solved).sort((a, b) => a.ms - b.ms);
    this.history.push({ word: this.word, solvers: first.map(({ id }) => ({ id, tries: this.rows[id].length })) });
    this.event(`Parola ${this.word}`);
  }

  /** Chiuso a metà di una parola, vale quello che si è scoperto fin lì. */
  settle() {
    if (this.phase === 'GUESS' && Object.keys(this.rows).length) this.#score();
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  /** I tentativi che farà un bot: { word, ms }. Di solito tiene conto di tutto quello che ha scoperto, ogni tanto si distrae. */
  #plan() {
    const plan = [];
    let pool = WORDS;
    let ms = 0;
    while (plan.length < TRIES && plan.at(-1)?.word !== this.word) {
      const from = this.rnd.int(4) ? pool : WORDS;
      const fresh = from.filter(w => plan.every(r => r.word !== w));
      const word = fresh[this.rnd.int(fresh.length)];
      const marks = compare(word, this.word);
      pool = pool.filter(w => compare(word, w) === marks);
      ms += BOT_PACE[0] + this.rnd.int(BOT_PACE[1] - BOT_PACE[0]);
      plan.push({ word, ms });
    }
    return plan;
  }

  /** I bot scrivono un tentativo alla volta, come gli altri. */
  tick() {
    if (this.phase === 'GUESS' && !this.paused) {
      for (const p of this.players) {
        const next = p.bot && !p.game.done && p.game.plan[this.rows[p.id]?.length ?? 0];
        if (!next || next.ms > this.#elapsed) continue;
        this.#write(p, next.word, next.ms);
        this.changed();
      }
    }
    super.tick();
  }

  autofill(p) {
    if (this.phase !== 'GUESS') return;
    for (const { word } of p.game.plan) {
      if (this.#finished(p)) return;
      if (!this.rows[p.id]?.some(r => r.word === word)) this.#write(p, word, this.#elapsed);
    }
  }

  /** Le fasi si ripetono a ogni parola: sono passate solo nell'ultima. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  /** Il codice della domanda vista è ricavato dalla parola: prima di aver finito direbbe qual è. */
  knows(p) { return this.phase !== 'GUESS' || p.game.done; }

  phaseView(me) {
    if (this.phase === 'FINAL') {
      return { history: this.history.map(({ word, solvers }) => ({ word, solvers: solvers.map(({ id, tries }) => ({ name: this.nameOf(id), tries })) })) };
    }
    const v = { round: this.round, rounds: this.settings.ROUNDS, tries: TRIES };
    const plain = id => (this.rows[id] ?? []).map(({ word, marks }) => ({ word, marks }));
    if (this.phase === 'GUESS') {
      Object.assign(v, { rows: plain(me.id), solved: this.#solved(me.id) });
      // Degli altri si vedono solo i colori, e solo quando si è finito: le lettere direbbero la parola a chi non l'ha trovata.
      if (me.game.done) v.others = this.players.filter(p => p !== me && !p.left).map(p => ({ name: p.name, marks: plain(p.id).map(r => r.marks) }));
      return v;
    }
    const results = this.results.map(({ id, ...r }) => ({ ...r, name: this.nameOf(id), mine: id === me.id, rows: plain(id) }));
    const missing = this.players.filter(({ id, left }) => !left && !(id in this.rows)).map(({ id }) => this.nameOf(id));
    return Object.assign(v, { word: this.word, results, missing, ranking: this.ranking() });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, word: this.word };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], tries: this.rows[p.id]?.map(r => r.word) ?? [] };
  }
}

const total = r => r.found + r.tries + r.speed;
