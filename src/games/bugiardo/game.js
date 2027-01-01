import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, tidy } from '../../input.js';
import { MAX_POINTS, tens } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { guessed, same } from './answers.js';
import { FACTS } from './facts.js';

export const MAX_LENGTH = 30;
/** Una bugia dà punti al massimo per queste persone ingannate: senza limite, in tanti una sola frase deciderebbe la partita. */
export const MAX_FOOLED = 2;
/** Punti di una partita intera trovando sempre la verità, e ingannando ogni volta MAX_FOOLED persone. La verità vale un po' di più. */
const TRUTH_POOL = 0.6 * MAX_POINTS;
const LIE_POOL = MAX_POINTS / 2;

/** Punti in una partita di rounds frasi: truth a chi sceglie la verità, lie a chi ha scritto una bugia, per ogni persona che ci casca. */
export const stakesFor = rounds => ({ truth: tens(TRUTH_POOL / rounds), lie: tens(LIE_POOL / MAX_FOOLED / rounds) });
/** Le risposte tra cui scegliere sono almeno queste: se mancano si aggiungono bugie di riserva, che non danno punti. */
export const MIN_OPTIONS = 5;
/** Fino a qui le bugie si svelano una alla volta. Se sono di più, quelle scelte da una persona sola si svelano insieme. */
export const MAX_LIES = 6;
/** Quando la verità è svelata, dall'inizio del suo passo: vedi VERDICT_MS nelle pagine. */
export const TRUTH_MS = 3500;
/** Da qui in su le risposte da leggere sono tante, fino a una a testa più la verità: per scegliere serve più tempo. */
const CROWD = 8;
const CROWD_VOTE_SECONDS = 45;

/**
 * Bugiardo. Ogni frase: WRITE (tutti completano una curiosità vera con una bugia), VOTE (tutti cercano la verità),
 * REVEAL, una volta per ogni bugia che ha ingannato qualcuno (o per un gruppo, se sono tante) e per ultima la verità. Quello che è già svelato resta a vista.
 */
export class Bugiardo extends Game {
  static INFO = { name: 'Bugiardo', tagline: 'La verità è la più assurda', minPlayers: 2 };
  static POOL = FACTS;

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Frasi', '', 1, 6, 3, 15),
    WRITE_SECONDS: setting('Tempi', 'Per scrivere la bugia', 's', 5, 60, 15, 180),
    VOTE_SECONDS: setting('Tempi', 'Per scegliere la risposta', 's', 5, 30, 10, 120),
    LIE_SECONDS: setting('Tempi', 'Per guardare ogni bugia svelata', 's', 1, 6, 4, 20),
    TRUTH_SECONDS: setting('Tempi', 'Per guardare la verità', 's', 1, 12, 6, 30),
  };

  static PHASES = [['WRITE', 'Bugie'], ['VOTE', 'Scelta'], ['REVEAL', 'Rivelazione'], ['FINAL', 'Classifica']];
  static TOGETHER = ['WRITE', 'VOTE'];
  static SHOWS = ['REVEAL'];

  static lengths() { return { short: { ROUNDS: 4 }, medium: { ROUNDS: 6 }, long: { ROUNDS: 9 } }; }

  static usual(n) { return n >= CROWD ? { VOTE_SECONDS: CROWD_VOTE_SECONDS } : {}; }

  static QUICK = { WRITE_SECONDS: 15, VOTE_SECONDS: 10, TRUTH_SECONDS: 8 };

  /** In media inganna qualcuno circa una bugia ogni due giocatori. */
  static estimateMs(s, n) {
    return 1000 * s.ROUNDS * (s.WRITE_SECONDS + s.VOTE_SECONDS + Math.min(MAX_LIES, Math.ceil(n / 2)) * s.LIE_SECONDS + s.TRUTH_SECONDS);
  }

  constructor(room, settings) {
    super(room, settings);
    /** Si conta da 1. */
    this.round = 0;
    /** Posizioni in FACTS delle frasi giocate, l'ultima è quella in corso. */
    this.asked = [];
    /** Quello che ognuno sta scrivendo o ha scritto, per id. */
    this.texts = {};
    /** Quante volte ognuno ha scritto la verità in questa frase, per id: il telefono glielo dice. */
    this.right = {};
    /** Le risposte da scegliere, mescolate: { text, authors, truth }. Le bugie di riserva non hanno autori. */
    this.options = [];
    /** La posizione in options scelta da ognuno, per id. */
    this.votes = {};
    /** Gruppi di posizioni in options, nell'ordine in cui si svelano, e a che punto si è. */
    this.reveals = [];
    this.step = 0;
    this.points = {};
    /** Punti fatti da ognuno con questa frase. */
    this.gains = {};
  }

  /** Quanto prende chi ha scelto o scritto questa risposta, se l'hanno scelta voters persone. */
  #worth(truth, voters) {
    const stakes = stakesFor(this.settings.ROUNDS);
    return truth ? stakes.truth : stakes.lie * Math.min(MAX_FOOLED, voters);
  }

  get fact() { return FACTS[this.asked.at(-1)]; }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    // round evita che un tocco in ritardo finisca nella frase successiva.
    if (!['lie', 'vote'].includes(body.type)) return false;
    if (integer(body.round) !== this.round) throw new GameError('Questa frase è già finita');
    return body.type === 'lie' ? this.write(p, tidy(body.text), body.done === true) : this.vote(p, integer(body.option));
  }

  /** Senza done è una bozza, o qualcuno che ci ripensa: vale lo stesso se scade il tempo. */
  write(p, text, done) {
    this.requirePhase('WRITE');
    if (text.length > MAX_LENGTH) throw new GameError(`Massimo ${MAX_LENGTH} caratteri`);
    if (done && !/[\p{L}\p{N}]/u.test(text)) throw new GameError('Scrivi la tua bugia');
    if (done && guessed(text, this.fact.answer)) {
      this.texts[p.id] = '';
      this.right[p.id] = (this.right[p.id] ?? 0) + 1;
      p.game.done = false;
      this.event(`${p.name} ha scritto la verità`);
      return;
    }
    this.texts[p.id] = text;
    this.setDone(p, done);
  }

  /** Si può cambiare idea finché non hanno scelto tutti. */
  vote(p, option) {
    this.requirePhase('VOTE');
    if (!this.options[option]) throw new GameError('Risposta non valida', 400);
    if (this.options[option].authors.includes(p.id)) throw new GameError('Questa è la tua bugia');
    this.votes[p.id] = option;
    this.changed();
    this.setDone(p, true);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextRound();
  }

  advance() {
    switch (this.phase) {
      case 'WRITE':
        this.options = this.#gather();
        this.enter('VOTE', this.settings.VOTE_SECONDS * 1000);
        break;
      case 'VOTE':
        this.#score();
        this.#reveal(0);
        break;
      case 'REVEAL':
        if (this.step + 1 < this.reveals.length) this.#reveal(this.step + 1);
        else if (this.round < this.settings.ROUNDS) this.#nextRound();
        else this.finish();
        break;
    }
  }

  #nextRound() {
    this.round++;
    this.asked.push(this.pickFresh());
    this.texts = {};
    this.right = {};
    this.options = [];
    this.votes = {};
    this.gains = {};
    this.reveals = [];
    this.enter('WRITE', this.settings.WRITE_SECONDS * 1000);
  }

  /** La verità e le bugie di tutti: la stessa bugia scritta da due persone compare una volta sola, con due autori. */
  #gather() {
    const { answer, decoys } = this.fact;
    const options = [{ text: answer, authors: [], truth: true }];
    for (const [id, text] of Object.entries(this.texts)) {
      // Una bozza mai confermata può essere vuota o, senza saperlo, la verità.
      if (!/[\p{L}\p{N}]/u.test(text) || guessed(text, answer)) continue;
      const twin = options.find(o => same(o.text, text));
      if (twin) twin.authors.push(id);
      else options.push({ text, authors: [id], truth: false });
    }
    for (const text of shuffle([...decoys], this.rnd)) {
      if (options.length >= MIN_OPTIONS) break;
      if (!options.some(o => same(o.text, text))) options.push({ text, authors: [], truth: false });
    }
    return shuffle(options, this.rnd);
  }

  #votersOf(option) { return Object.keys(this.votes).filter(id => this.votes[id] === option); }

  #score() {
    const gain = (id, points) => {
      this.gains[id] = (this.gains[id] ?? 0) + points;
      this.points[id] += points;
    };
    this.options.forEach(({ authors, truth }, k) => {
      const voters = this.#votersOf(k);
      if (truth) for (const id of voters) gain(id, this.#worth(true));
      else if (voters.length) for (const id of authors) gain(id, this.#worth(false, voters.length));
    });
    // Prima le bugie che hanno ingannato meno persone, così si finisce con la migliore e poi con la verità.
    const fooled = [...this.options.keys()].filter(k => !this.options[k].truth && this.#votersOf(k).length);
    const single = fooled.length > MAX_LIES ? fooled.filter(k => this.#votersOf(k).length === 1) : [];
    const others = fooled.filter(k => !single.includes(k)).sort((a, b) => this.#votersOf(a).length - this.#votersOf(b).length);
    this.reveals = [...(single.length ? [single] : []), ...others.map(k => [k]), [this.options.findIndex(o => o.truth)]];
  }

  #reveal(step) {
    this.step = step;
    const group = this.reveals[step];
    const { LIE_SECONDS, TRUTH_SECONDS } = this.settings;
    // «Avanti» solo alla fine: tra una bugia e l'altra passa poco, e la verità chiude la frase.
    if (this.options[group[0]].truth) this.enter('REVEAL', 1000 * TRUTH_SECONDS, TRUTH_MS);
    else this.enter('REVEAL', 1000 * (group.length > 1 ? 2 * LIE_SECONDS : LIE_SECONDS));
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'WRITE') {
      if (!this.texts[p.id]) this.texts[p.id] = this.#botLie();
    } else if (this.phase === 'VOTE') {
      const allowed = [...this.options.keys()].filter(k => !this.options[k].authors.includes(p.id));
      this.votes[p.id] ??= allowed[this.rnd.int(allowed.length)];
    }
  }

  /** Una bugia di riserva che nessuno ha ancora scritto; finite quelle, una di un'altra frase. */
  #botLie() {
    const free = list => list.filter(text => text.length <= MAX_LENGTH && !Object.values(this.texts).includes(text));
    const own = free(this.fact.decoys);
    const pool = own.length ? own : free(FACTS[this.rnd.int(FACTS.length)].decoys);
    return pool.length ? pool[this.rnd.int(pool.length)] : '';
  }

  /** Le fasi si ripetono a ogni frase: sono passate solo nell'ultima. */
  passed(target) {
    return super.passed(target) && this.round === this.settings.ROUNDS;
  }

  // ---------------------------------------------------------------- viste

  phaseView(me, withDrafts) {
    if (this.phase === 'FINAL') {
      return { facts: this.asked.map(k => FACTS[k]).map(({ text, answer, about, url }) => ({ text, answer, about, url })) };
    }
    const { topic, text, about, spoiler } = this.fact;
    const v = { round: this.round, rounds: this.settings.ROUNDS, topic, text, about: spoiler ? null : about };
    if (this.phase === 'WRITE') {
      Object.assign(v, { maxLength: MAX_LENGTH, right: this.right[me.id] ?? 0 });
      if (withDrafts) v.draft = this.texts[me.id] ?? '';
      return v;
    }
    if (this.phase === 'VOTE') {
      v.options = this.options.map(o => o.text);
      v.mine = this.options.findIndex(o => o.authors.includes(me.id));
      v.myVote = this.votes[me.id] ?? null;
      return v;
    }
    return Object.assign(v, this.#revealed(me));
  }

  screenPhase() {
    if (this.phase === 'FINAL') return {};
    const { topic, text, about, spoiler } = this.fact;
    const v = { round: this.round, rounds: this.settings.ROUNDS, topic, text, about: spoiler ? null : about };
    if (this.phase === 'VOTE') v.options = this.options.map(o => o.text);
    // Di nessuno in particolare: niente «la tua bugia» e niente punti personali.
    return this.phase === 'REVEAL' ? Object.assign(v, this.#revealed({ id: '' })) : v;
  }

  /** Tutte le risposte, nell'ordine in cui si sono scelte: di quelle ancora da svelare si vede solo il testo. */
  #revealed(me) {
    const current = this.reveals[this.step];
    const { truth } = this.options[current[0]];
    const names = ids => ids.map(id => this.nameOf(id));
    const board = this.options.map(({ text, authors, truth: real }, k) => {
      const row = { text, mine: authors.includes(me.id) };
      // Con la verità si scoprono anche le bugie che non hanno ingannato nessuno.
      if (!truth && !this.reveals.slice(0, this.step + 1).flat().includes(k)) return row;
      const voters = names(this.#votersOf(k));
      return Object.assign(row, { truth: real, voters, authors: names(authors), points: this.#worth(real, voters.length) });
    });
    const v = { step: this.step, current, board };
    if (truth) Object.assign(v, { about: this.fact.about, url: this.fact.url, gain: this.gains[me.id] ?? 0, ranking: this.ranking() });
    return v;
  }

  debugView() {
    return {
      turn: this.round, turns: this.settings.ROUNDS, fact: this.fact?.id, text: this.fact?.text, answer: this.fact?.answer, options: this.options,
    };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], text: this.texts[p.id] ?? '', vote: this.options[this.votes[p.id]]?.text ?? null };
  }
}
