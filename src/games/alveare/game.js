import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, tidy } from '../../input.js';
import { rounded, stakeFor } from '../../points.js';
import { setting } from '../../settings.js';
import { differs, group } from './answers.js';
import { QUESTIONS } from './questions.js';

export const MAX_LENGTH = 24;
/** Quanto prende un Fuco, invece di points. */
export const halved = points => rounded(points / 2);
/** Quanto dura la rivelazione, prima del tempo per guardare il risultato: vedi i tempi in public/games/alveare/hive.js. */
export const COUNT_MS = 6500;
/** Dopo che l'host ha unito due risposte tutti hanno almeno questo tempo per vedere com'è cambiato il risultato. */
export const MERGE_MS = 8000;
/** E almeno questo ne ha l'host, da quando comincia a scegliere quali unire. */
export const HOLD_MS = 15_000;

/**
 * Mente Alveare. Ogni domanda: WRITE (tutti scrivono quello che secondo loro scriveranno gli altri) e RESULT. Fa punti solo il gruppo più
 * numeroso; chi resta da solo diventa un Fuco, e la sua prossima vincita vale la metà.
 */
export class Alveare extends Game {
  static INFO = { name: 'Mente Alveare', tagline: 'Pensa come tutti gli altri', minPlayers: 3 };
  static POOL = QUESTIONS;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Domande', '', 1, 8, 3, 25),
    WRITE_SECONDS: setting('Tempi', 'Per rispondere', 's', 5, 25, 10, 90),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 12, 6, 40),
  };

  static PHASES = [['WRITE', 'Risposte'], ['RESULT', 'Alveare'], ['FINAL', 'Classifica']];
  static TOGETHER = ['WRITE'];
  static SHOWS = ['RESULT'];

  static lengths() { return { short: { ROUNDS: 5 }, medium: { ROUNDS: 8 }, long: { ROUNDS: 12 } }; }

  /** Punti a testa nel gruppo più numeroso, e nel secondo. */
  static worth({ ROUNDS }) {
    const first = stakeFor(ROUNDS);
    return { first, second: rounded(first / 2) };
  }

  static QUICK = { WRITE_SECONDS: 12, RESULT_SECONDS: 4 };

  static estimateMs(s) {
    return s.ROUNDS * (1000 * (s.WRITE_SECONDS + s.RESULT_SECONDS) + COUNT_MS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Posizioni in QUESTIONS delle domande giocate, l'ultima è quella in corso. */
    this.asked = [];
    /** Quello che ognuno sta scrivendo o ha scritto, per id. */
    this.texts = {};
    /** Le risposte uguali messe insieme: { label, members }, con gli id di chi le ha scritte. */
    this.groups = [];
    /** Com'erano i gruppi prima di ogni unione dell'host, per annullarla. */
    this.undo = [];
    /** Gli id dei Fuchi all'inizio di questa domanda. */
    this.drones = [];
    this.points = {};
    /** Punti fatti da ognuno con questa domanda: si sommano a points quando si passa oltre, perché l'host può ancora unire due gruppi. */
    this.gains = {};
    /** Le domande finite: { text, labels }, con le risposte che hanno vinto. */
    this.history = [];
  }

  get question() { return QUESTIONS[this.asked.at(-1)]; }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    if (!['answer', 'hold', 'merge', 'unmerge'].includes(body.type)) return false;
    // round evita che un tocco in ritardo finisca nella domanda successiva.
    if (integer(body.round) !== this.round) throw new GameError('Questa domanda è già finita');
    if (body.type === 'answer') return this.answer(p, tidy(body.text), body.done === true);
    this.#requireHost(p);
    if (body.type === 'merge') return this.merge(integer(body.from), integer(body.to), integer(body.count));
    return body.type === 'hold' ? this.hold() : this.unmerge();
  }

  /** Senza done è una bozza, o qualcuno che ci ripensa: vale lo stesso se scade il tempo. */
  answer(p, text, done) {
    this.requirePhase('WRITE');
    if (text.length > MAX_LENGTH) throw new GameError(`Massimo ${MAX_LENGTH} caratteri`);
    if (done && !/[\p{L}\p{N}]/u.test(text)) throw new GameError('Scrivi la tua risposta');
    this.texts[p.id] = text;
    this.setDone(p, done);
  }

  #requireHost(p) {
    if (p.id !== this.host) throw new GameError("Può farlo solo l'host", 403);
    this.requirePhase('RESULT');
    if (this.nextMs) throw new GameError('Aspetta la fine della rivelazione');
  }

  /** L'host sta per unire due risposte: il tempo non deve finire mentre le cerca. */
  hold() {
    this.extend(HOLD_MS);
    this.changed();
  }

  /** Due gruppi che per il gioco erano diversi diventano uno, col nome del più numeroso. count dice quanti gruppi vedeva l'host. */
  merge(from, to, count) {
    const a = this.groups[from];
    const b = this.groups[to];
    if (!a || !b || a === b) throw new GameError('Risposte non valide', 400);
    if (count !== this.groups.length) throw new GameError('I gruppi sono appena cambiati');
    this.undo.push(this.groups);
    const { label } = a.members.length > b.members.length ? a : b;
    this.groups = [...this.groups.filter(g => g !== a && g !== b), { label, members: [...b.members, ...a.members] }];
    this.#recount(`${a.label} e ${b.label} sono la stessa cosa`);
  }

  unmerge() {
    if (!this.undo.length) throw new GameError('Non c\'è niente da annullare');
    this.groups = this.undo.pop();
    this.#recount('Unione annullata');
  }

  /** Il risultato è cambiato: «Avanti» si tocca da capo, e c'è il tempo di guardarlo. */
  #recount(text) {
    this.#score();
    for (const p of this.players) p.game.done = false;
    this.extend(MERGE_MS);
    this.event(text);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextRound();
  }

  advance() {
    if (this.phase === 'WRITE') {
      const written = Object.entries(this.texts).filter(([, text]) => /[\p{L}\p{N}]/u.test(text));
      this.groups = group(Object.fromEntries(written), this.question.answers);
      this.#score();
      this.event(`Alveare: ${this.#hives().map(g => g.label).join(', ') || 'nessuno'}`);
      this.enter('RESULT', COUNT_MS + this.settings.RESULT_SECONDS * 1000, COUNT_MS);
      return;
    }
    this.settle();
    if (this.round < this.settings.ROUNDS) this.#nextRound();
    else this.finish();
  }

  #nextRound() {
    this.round++;
    this.asked.push(this.pickFresh());
    this.texts = {};
    this.groups = [];
    this.undo = [];
    this.enter('WRITE', this.settings.WRITE_SECONDS * 1000);
  }

  /** Il gruppo più numeroso, o più d'uno a pari merito. Uno da solo non è un alveare. */
  #hives() {
    const most = Math.max(2, ...this.groups.map(g => g.members.length));
    return this.groups.filter(g => g.members.length === most);
  }

  /** Il secondo gruppo, o più d'uno a pari merito. Anche qui bisogna essere almeno in due. */
  #seconds() {
    const size = this.#hives()[0]?.members.length ?? 0;
    const rest = this.groups.filter(g => g.members.length > 1 && g.members.length < size);
    const most = Math.max(0, ...rest.map(g => g.members.length));
    return rest.filter(g => g.members.length === most);
  }

  /** Chi è rimasto fuori da solo, compreso chi non ha risposto. Se l'alveare non c'è, nessuno è fuori. */
  #loners() {
    if (!this.#hives().length) return [];
    return this.players.filter(({ id, left }) => !left && (this.groups.find(g => g.members.includes(id))?.members.length ?? 1) === 1).map(({ id }) => id);
  }

  #score() {
    const { first, second } = Alveare.worth(this.settings);
    const pay = (groups, points) => groups.flatMap(g => g.members).map(id => [id, this.drones.includes(id) ? halved(points) : points]);
    this.gains = Object.fromEntries([...pay(this.#hives(), first), ...pay(this.#seconds(), second)]);
  }

  /** Assegna i punti della domanda in corso e decide i Fuchi della prossima. */
  settle() {
    if (this.phase !== 'RESULT') return;
    for (const [id, points] of Object.entries(this.gains)) this.points[id] += points;
    this.drones = [...new Set([...this.drones.filter(id => !(id in this.gains)), ...this.#loners()])];
    this.history.push({ text: this.question.text, labels: this.#hives().map(g => g.label) });
    this.gains = {};
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] + (this.gains[id] ?? 0) }));
  }

  // ---------------------------------------------------------------- bot e debug

  /** I bot scrivono una delle risposte previste, più spesso le prime. */
  autofill(p) {
    if (this.phase !== 'WRITE' || this.texts[p.id]) return;
    const { answers } = this.question;
    this.texts[p.id] = answers[Math.min(this.rnd.int(answers.length), this.rnd.int(answers.length), this.rnd.int(answers.length))][0];
  }

  /** Le fasi si ripetono a ogni domanda: sono passate solo nell'ultima. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  #names(ids) { return ids.map(id => this.nameOf(id)); }

  phaseView(me, withDrafts) {
    const v = this.screenPhase();
    if (this.phase === 'WRITE') {
      // In ordine alfabetico: quello del file dice quali sono le più probabili.
      const words = this.question.answers.toSorted((a, b) => a[0].localeCompare(b[0], 'it'));
      Object.assign(v, { maxLength: MAX_LENGTH, words, drone: this.drones.includes(me.id) });
      if (withDrafts) v.draft = this.texts[me.id] ?? '';
    } else if (this.phase === 'RESULT') {
      Object.assign(v, {
        mine: v.groups.findIndex(g => this.groups[g.at].members.includes(me.id)), gain: this.gains[me.id] ?? 0, halved: this.drones.includes(me.id),
        out: this.#loners().includes(me.id), canMerge: me.id === this.host && this.groups.length > 1, canUndo: me.id === this.host && this.undo.length > 0,
      });
    }
    return v;
  }

  screenPhase() {
    if (this.phase === 'FINAL') return { history: this.history };
    const v = { round: this.round, rounds: this.settings.ROUNDS, text: this.question.text, drones: this.#names(this.drones) };
    if (this.phase === 'WRITE') return v;
    const hives = this.#hives();
    const seconds = this.#seconds();
    const { first, second } = Alveare.worth(this.settings);
    // at è la posizione vera, quella che serve per unire due gruppi.
    const groups = this.groups.map(({ label, members }, at) => ({
      at, label, hive: hives.includes(this.groups[at]),
      // I punti a testa, e quelli di un Fuco.
      pay: hives.includes(this.groups[at]) ? [first, halved(first)] : seconds.includes(this.groups[at]) ? [second, halved(second)] : null,
      members: members.map(id => ({ name: this.nameOf(id), said: differs(this.texts[id], label) ? this.texts[id] : null, drone: this.drones.includes(id) })),
    })).sort((a, b) => b.members.length - a.members.length);
    const missing = this.#names(this.players.filter(({ id, left }) => !left && !this.groups.some(g => g.members.includes(id))).map(({ id }) => id));
    return Object.assign(v, {
      groups, missing, loners: this.#names(this.#loners()),
    });
  }

  debugView() {
    return { turn: this.round, turns: this.settings.ROUNDS, text: this.question?.text, groups: this.groups };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], text: this.texts[p.id] ?? '', drone: this.drones.includes(p.id) };
  }
}
