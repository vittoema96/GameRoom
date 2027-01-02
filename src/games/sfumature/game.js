import { apart, CELLS, closeness, COLUMNS } from '../../../public/games/sfumature/palette.js';
import { GameError } from '../../errors.js';
import { Game } from '../../game.js';
import { integer, tidy } from '../../input.js';
import { GAME_POINTS, podium, rounded, STEP } from '../../points.js';
import { shuffle } from '../../random.js';
import { setting } from '../../settings.js';
import { BOT_CUES, checkCue, MAX_HINT, MAX_WORD, salvage } from './cues.js';

/** Tra quanti colori sceglie ognuno, e quanto devono essere diversi tra loro. */
const OPTIONS = 4;
const SPREAD = 0.7;
/** Quanto si fa al massimo in una partita intera dando gli indizi. Chi cerca si divide i punti di un gioco tra i colori degli altri. */
const GIVING = 1000;
/** Quanto dura la rivelazione, prima del tempo per guardare il risultato. */
export const COUNT_MS = 4500;
/** Da quanti giocatori una partita lunga ha più colori ma un indizio solo. */
const MANY = 8;

/**
 * Sfumature. A ogni giro WRITE: ognuno sceglie in segreto un colore e scrive una parola. Poi, un colore alla volta: PLACE (gli altri mettono
 * la prima puntina), HINT (chi ha scritto vede le puntine e aggiunge un indizio), AIM (la seconda puntina) e RESULT. Con un indizio solo
 * HINT e AIM non ci sono.
 */
export class Sfumature extends Game {
  static INFO = { name: 'Sfumature', tagline: 'Un colore, una parola', minPlayers: 2 };

  static SETTINGS = {
    ROUNDS: setting('Partita', 'Colori a testa', '', 1, 1, 1, 4),
    CUES: setting('Partita', 'Indizi per colore', '', 1, 2, 1, 2),
    WRITE_SECONDS: setting('Tempi', 'Per il primo indizio', 's', 10, 60, 20, 180),
    PLACE_SECONDS: setting('Tempi', 'Per la prima puntina', 's', 5, 25, 10, 90),
    HINT_SECONDS: setting('Tempi', 'Per il secondo indizio', 's', 5, 20, 10, 90, { CUES: 2 }),
    AIM_SECONDS: setting('Tempi', 'Per la seconda puntina', 's', 5, 15, 10, 90, { CUES: 2 }),
    RESULT_SECONDS: setting('Tempi', 'Per guardare il risultato', 's', 1, 6, 4, 30),
  };

  static PHASES = [
    ['WRITE', 'Primo indizio'], ['PLACE', 'Prima puntina'], ['HINT', 'Secondo indizio'], ['AIM', 'Seconda puntina'], ['RESULT', 'Risultato'], ['FINAL', 'Classifica'],
  ];
  static TOGETHER = ['WRITE', 'PLACE', 'HINT', 'AIM'];
  static SHOWS = ['RESULT'];

  static lengths(n) {
    return { short: { ROUNDS: 1, CUES: 1 }, medium: { ROUNDS: 1, CUES: 2 }, long: { ROUNDS: 2, CUES: n < MANY ? 2 : 1 } };
  }

  /**
   * A chi cerca, per ogni colore: metà per la vicinanza, divisa tra le puntine, e metà al primo posto con l'ultima. Se a cercare è uno solo non c'è un podio. A
   * chi dà gli indizi, giving con tutti sulla casella esatta. n sono i giocatori.
   */
  static worth({ ROUNDS, CUES }, n) {
    const rivals = Math.max(1, n - 1);
    const stake = GAME_POINTS / ROUNDS / rivals;
    const half = Math.max(2 * STEP, rounded(stake / 2));
    return { near: rivals > 1 ? half : rounded(stake), podio: rivals > 1 ? half : 0, giving: rounded(GIVING / ROUNDS), cues: CUES };
  }

  static QUICK = { WRITE_SECONDS: 25, PLACE_SECONDS: 10, HINT_SECONDS: 8, AIM_SECONDS: 6, RESULT_SECONDS: 3 };

  static estimateMs(s, n) {
    const more = s.CUES > 1 ? s.HINT_SECONDS + s.AIM_SECONDS : 0;
    return s.ROUNDS * (1000 * s.WRITE_SECONDS + n * (1000 * (s.PLACE_SECONDS + more + s.RESULT_SECONDS) + COUNT_MS));
  }

  constructor(room, settings) {
    super(room, settings);
    /** Il giro in corso, da 1, e quanti si era all'inizio: decide quanto vale ogni puntina. */
    this.lap = 0;
    this.size = 0;
    /** I colori tra cui sceglie ognuno in questo giro, e quello che ha scritto: { pick, text }, con pick null finché non sceglie. Per id. */
    this.options = {};
    this.sheets = {};
    /** I colori da giocare in questo giro, { id, cell, word }, quello in corso è tolto. turns è quanti sono in tutto, turn a che punto si è. */
    this.queue = [];
    this.turns = 0;
    this.turn = 0;
    /** Cambia a ogni colore di tutta la partita: un tocco in ritardo non vale per quello dopo. */
    this.beatNo = 0;
    /** Il colore in corso: { id, cell, word, hint }. */
    this.current = null;
    /** La bozza del secondo indizio. */
    this.hintDraft = '';
    /** Le puntine di ognuno su questo colore, [prima, seconda], per id. */
    this.pins = {};
    /** Punti fatti da ognuno con questo colore: una riga { id, pins, near, podio } per chi ha puntato, e quelli di chi ha dato l'indizio. */
    this.results = [];
    this.giverGain = 0;
    this.points = {};
    /** I colori già giocati, per il campionario finale. */
    this.played = [];
  }

  get #shot() { return this.phase === 'AIM' ? 1 : 0; }
  get #guessers() { return this.players.filter(p => !p.left && p.id !== this.current.id); }

  // ---------------------------------------------------------------- azioni

  play(p, body) {
    switch (body.type) {
      case 'cue': return this.#write(p, integer(body.lap), body.pick, tidy(body.text), body.done === true);
      case 'pin': return this.#place(p, integer(body.turn), integer(body.shot), integer(body.cell), body.done === true);
      case 'hint': return this.#explain(p, integer(body.turn), tidy(body.text), body.done === true);
      default: return false;
    }
  }

  /** Senza done è una bozza: a tempo scaduto vale, se si può usare. */
  #write(p, lap, pick, text, done) {
    this.requirePhase('WRITE');
    if (lap !== this.lap) throw new GameError('Questo giro è già finito');
    if (pick !== null && !this.options[p.id]?.includes(pick)) throw new GameError('Colore non valido', 400);
    if (text.length > MAX_WORD * 2) throw new GameError(`Massimo ${MAX_WORD} caratteri`);
    if (done) {
      if (pick === null) throw new GameError('Scegli prima un colore');
      checkCue(text, true);
    }
    this.sheets[p.id] = { pick, text };
    this.setDone(p, done);
  }

  #requireTurn(turn) {
    if (turn !== this.beatNo) throw new GameError('Questo colore è già finito');
  }

  #place(p, turn, shot, cell, done) {
    if (this.phase !== 'PLACE' && this.phase !== 'AIM') throw new GameError('Troppo tardi: la fase è cambiata');
    this.#requireTurn(turn);
    if (shot !== this.#shot) throw new GameError('Troppo tardi: la fase è cambiata');
    if (p.id === this.current.id) throw new GameError("L'indizio è tuo: non puoi puntare");
    if (cell < 0 || cell >= CELLS) throw new GameError('Casella non valida', 400);
    (this.pins[p.id] ??= [null, null])[shot] = cell;
    // Chi ha dato l'indizio le vede arrivare.
    this.changed();
    this.setDone(p, done);
  }

  #explain(p, turn, text, done) {
    this.requirePhase('HINT');
    this.#requireTurn(turn);
    if (p.id !== this.current.id) throw new GameError('Non tocca a te');
    if (text.length > MAX_HINT) throw new GameError(`Massimo ${MAX_HINT} caratteri`);
    if (done) checkCue(text, false);
    this.hintDraft = text;
    this.setDone(p, done);
  }

  // ---------------------------------------------------------------- fasi

  start() {
    this.size = this.players.length;
    for (const p of this.players) this.points[p.id] = 0;
    this.#nextLap();
  }

  advance() {
    switch (this.phase) {
      case 'WRITE':
        this.#collect();
        this.#nextTurn();
        break;
      case 'PLACE':
        if (this.settings.CUES === 1) this.#score();
        // Se chi ha dato l'indizio non c'è più, si riprova senza.
        else if (this.players.some(p => p.id === this.current.id && !p.left)) this.#enterFor('HINT', this.settings.HINT_SECONDS, p => p.id === this.current.id);
        else this.#aim();
        break;
      case 'HINT':
        this.current.hint = salvage(this.hintDraft, false);
        this.#aim();
        break;
      case 'AIM':
        this.#score();
        break;
      case 'RESULT':
        this.#nextTurn();
        break;
    }
  }

  /** Una fase in cui hanno da fare solo alcuni: gli altri risultano già a posto. */
  #enterFor(phase, seconds, involved) {
    this.enter(phase, seconds * 1000);
    for (const p of this.players) if (!involved(p)) p.game.done = true;
  }

  #nextLap() {
    this.lap++;
    this.sheets = {};
    this.options = {};
    // Non i chiarissimi e gli scurissimi: lì le tinte si confondono e non c'è niente da indovinare.
    const fresh = shuffle([...Array(CELLS).keys()].filter(cell => cell % COLUMNS > 0 && cell % COLUMNS < COLUMNS - 2), this.rnd);
    for (const p of this.players) {
      const mine = [];
      for (let k = 0; mine.length < OPTIONS; k++) {
        // In fondo al mazzo si prende quello che c'è, anche se somiglia agli altri.
        if (k >= fresh.length || mine.every(cell => closeness(cell, fresh[k]) < 1 - SPREAD)) mine.push(...fresh.splice(Math.min(k, fresh.length - 1), 1));
      }
      this.options[p.id] = mine;
    }
    this.enter('WRITE', this.settings.WRITE_SECONDS * 1000);
  }

  /** Chi non ha scelto un colore o non ha scritto un indizio che valga salta il suo turno. */
  #collect() {
    const ready = [];
    for (const { id } of this.players) {
      const sheet = this.sheets[id];
      const word = sheet && sheet.pick !== null ? salvage(sheet.text, true) : null;
      if (word) ready.push({ id, cell: sheet.pick, word, hint: null });
    }
    this.queue = shuffle(ready, this.rnd);
    this.turns = ready.length;
    this.turn = 0;
  }

  #nextTurn() {
    this.current = this.queue.shift() ?? null;
    if (!this.current) {
      if (this.lap < this.settings.ROUNDS) this.#nextLap();
      else this.finish();
      return;
    }
    this.turn++;
    this.beatNo++;
    Object.assign(this, { hintDraft: '', pins: {}, results: [], giverGain: 0 });
    this.#enterFor('PLACE', this.settings.PLACE_SECONDS, p => p.id !== this.current.id);
  }

  /** La seconda puntina parte dov'è la prima: chi non la sposta la lascia lì. */
  #aim() {
    for (const pins of Object.values(this.pins)) pins[1] = pins[0];
    this.#enterFor('AIM', this.settings.AIM_SECONDS, p => p.id !== this.current.id);
  }

  #score() {
    const { id: giver, cell } = this.current;
    const shots = [...Array(this.settings.CUES).keys()];
    const rows = this.players.filter(p => p.id in this.pins).map(({ id }) => ({ id, pins: shots.map(k => this.pins[id][k]) }));
    const worth = Sfumature.worth(this.settings, this.size);
    const close = pin => (pin === null ? 0 : closeness(pin, cell));
    const average = list => list.reduce((a, b) => a + b, 0) / list.length;
    const last = shots.length - 1;
    this.results = rows.map(({ id, pins }) => {
      // Il podio è per l'ultima puntina, se non è lontanissima.
      const ahead = rows.filter(row => close(pins[last]) && row.pins[last] !== null && apart(row.pins[last], cell) < apart(pins[last], cell)).length;
      return { id, pins, near: rounded(worth.near * average(pins.map(close))), podio: close(pins[last]) ? podium(ahead, Math.max(rows.length, this.#guessers.length), worth.podio) : 0 };
    });
    for (const { id, near, podio } of this.results) this.points[id] += near + podio;
    // Chi non ha puntato non conta: non è colpa dell'indizio.
    this.giverGain = rows.length ? rounded(worth.giving * average(rows.map(({ pins }) => average(pins.map(close))))) : 0;
    this.points[giver] += this.giverGain;
    this.results.sort((a, b) => (b.near + b.podio) - (a.near + a.podio));
    this.played.push(this.current);
    this.event(`Casella ${cell}`);
    this.enter('RESULT', COUNT_MS + this.settings.RESULT_SECONDS * 1000, COUNT_MS);
  }

  standings() {
    return this.players.map(({ id }) => ({ id, points: this.points[id] }));
  }

  // ---------------------------------------------------------------- bot e debug

  autofill(p) {
    if (this.phase === 'WRITE') this.#botCue(p);
    else if (this.phase === 'HINT' && p.id === this.current.id) this.hintDraft ||= BOT_CUES.find(c => c.word === this.current.word)?.hint ?? 'Non saprei';
    else if ((this.phase === 'PLACE' || this.phase === 'AIM') && p.id !== this.current.id) this.#botPin(p);
  }

  /** Il colore che somiglia di più a qualcosa che sa descrivere. */
  #botCue(p) {
    const sheet = this.sheets[p.id];
    if (sheet && sheet.pick !== null && salvage(sheet.text, true)) return;
    const used = new Set([...this.played.map(d => d.word), ...Object.values(this.sheets).map(s => s.text)]);
    const fresh = BOT_CUES.filter(c => !used.has(c.word));
    const pairs = (sheet && sheet.pick !== null ? [sheet.pick] : this.options[p.id])
      .flatMap(pick => (fresh.length ? fresh : BOT_CUES).map(c => ({ pick, text: c.word, near: closeness(c.cell, pick) })));
    const { pick, text } = pairs.reduce((best, pair) => (pair.near > best.near ? pair : best));
    this.sheets[p.id] = { pick, text };
  }

  /** Una casella a caso nei dintorni, più stretti la seconda volta. */
  #botPin(p) {
    const shot = this.#shot;
    const mine = (this.pins[p.id] ??= [null, null]);
    if (mine[shot] !== null && !p.bot) return;
    const around = [...Array(CELLS).keys()].filter(cell => closeness(cell, this.current.cell) > (shot ? 0.45 : 0.15));
    mine[shot] = around[this.rnd.int(around.length)];
  }

  /** Le fasi si ripetono a ogni colore e a ogni giro: sono passate solo nell'ultimo. */
  passed(target) {
    if (this.settings.CUES === 1 && (target === 'HINT' || target === 'AIM')) return true;
    return super.passed(target) && this.lap === this.settings.ROUNDS && (target === 'WRITE' || !this.queue.length);
  }

  // ---------------------------------------------------------------- viste

  phaseView(me, withDrafts) {
    if (this.phase === 'FINAL') return { samples: this.played.map(({ id, cell, word, hint }) => ({ name: this.nameOf(id), cell, word, hint })) };
    const v = this.screenPhase();
    if (this.phase === 'WRITE') {
      Object.assign(v, { options: this.options[me.id] ?? [], maxLength: MAX_WORD });
      if (withDrafts) v.draft = this.sheets[me.id] ?? null;
      return v;
    }
    const { id, cell } = this.current;
    const mine = id === me.id;
    v.mine = mine;
    if (this.phase === 'RESULT') {
      v.results.forEach((r, k) => { r.mine = this.results[k].id === me.id; });
      return v;
    }
    if (!mine) return Object.assign(v, { myPins: this.pins[me.id] ?? [null, null] });
    // Il colore e le puntine degli altri li vede solo chi ha dato l'indizio.
    Object.assign(v, { cell, others: Object.entries(this.pins).map(([guesser, pins]) => ({ name: this.nameOf(guesser), cell: pins[this.#shot] })) });
    if (this.phase === 'HINT') Object.assign(v, { maxLength: MAX_HINT }, withDrafts ? { draft: this.hintDraft } : null);
    return v;
  }

  /** Il colore e le puntine li sa solo chi ha dato l'indizio, fino al risultato. */
  screenPhase() {
    if (this.over) return {};
    const v = { lap: this.lap, laps: this.settings.ROUNDS, cues: this.settings.CUES };
    if (this.phase === 'WRITE') return v;
    const { id, cell, word, hint } = this.current;
    Object.assign(v, { turn: this.turn, turns: this.turns, beatNo: this.beatNo, author: this.nameOf(id), word, hint });
    if (this.phase !== 'RESULT') return v;
    const missing = this.#guessers.filter(p => !(p.id in this.pins)).map(p => this.nameOf(p.id));
    return Object.assign(v, {
      cell, missing, giverGain: this.giverGain,
      results: this.results.map(({ id: guesser, ...r }) => ({ ...r, name: this.nameOf(guesser) })),
    });
  }

  debugView() {
    return { turn: this.turn, turns: this.turns, lap: this.lap, color: this.current };
  }

  debugPlayer(p) {
    return { points: this.points[p.id], sheet: this.sheets[p.id] ?? null, pins: this.pins[p.id] ?? null };
  }
}
