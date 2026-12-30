import { load, Pad, paint } from '/drawing.js';
import { h } from '/dom.js';
import { toast, view } from '/room.js';

/** Il quadro di tutti: ogni giocatore ha il suo inchiostro, una versione scura del suo colore pastello. */

const HUES = [0, 27, 45, 95, 155, 184, 203, 222, 275, 325];
/** Gli stessi venti giocatori di TINTS in public/room.js: i secondi dieci hanno le stesse tinte, più scure. */
export function ink(name) {
  const k = view.colors[name] ?? 0;
  const hue = HUES[k % 10];
  return k < 10 ? `hsl(${hue} 85% ${[45, 95].includes(hue) ? 36 : 44}%)` : `hsl(${hue} 75% 27%)`;
}

const known = new Map();
/** Gli ultimi tratti visti dal vivo, per nome: coprono l'attimo in cui il pezzo definitivo si sta scaricando. */
const latest = new Map();
const remember = (name, strokes) => latest.set(name, strokes);

const inked = (strokes, name, focus) => strokes.map(s => ({ ...s, ink: ink(name), alpha: focus && focus !== name ? .13 : 1 }));

/** Scarica una volta sola i dettagli che mancano; ready arriva al massimo una volta per fotogramma. */
function fetchMarks(marks, ready) {
  const { code } = view;
  let frame = 0;
  const arrived = () => { frame ||= requestAnimationFrame(() => { frame = 0; ready(); }); };
  for (const { piece } of marks) {
    if (!piece || known.has(piece)) continue;
    const attempt = tries => load(code, piece).then(({ strokes }) => { known.set(piece, strokes); arrived(); })
      .catch(() => { if (tries > 0) setTimeout(attempt, 800, tries - 1); });
    attempt(5);
  }
}

/** I tratti di tutti i dettagli già scaricati, con il colore di chi li ha fatti. */
function strokesOf(marks, focus) {
  return marks.filter(m => m.piece).flatMap(({ name, piece }, k, all) =>
    inked(known.get(piece) ?? (k === all.length - 1 ? latest.get(name) ?? [] : []), name, focus));
}

/** Il quadro da guardare. live(tratti, nome) mostra chi sta disegnando; focus(nome) mette in risalto i suoi dettagli. */
export function painting(marks) {
  const canvas = h('canvas.fal-canvas', { width: 1000, height: 1000, role: 'img', 'aria-label': 'Il quadro di tutti' });
  let focused = null;
  let current = [];
  const draw = () => paint(canvas, [...strokesOf(marks, focused), ...current]);
  draw();
  fetchMarks(marks, draw);
  return {
    el: h('div.fal-frame', {}, canvas),
    focus(name) { focused = name; draw(); },
    live(strokes, name) {
      remember(name, strokes);
      current = inked(strokes, name);
      draw();
    },
  };
}

/** Il quadro su cui si disegna: sotto ci sono i dettagli degli altri, che non si toccano. */
export class Brush extends Pad {
  constructor({ marks, strokes, name, maxStrokes, maxNumbers }, onChange) {
    super({ fabric: 0, strokes }, onChange);
    Object.assign(this, { marks, name, maxStrokes, maxNumbers, mode: 'pen' });
    this.repaint();
    fetchMarks(marks, () => this.repaint());
  }

  get full() { return this.strokes.length >= this.maxStrokes; }

  repaint() {
    // Pad ridisegna già nel suo costruttore, prima che ci sia il quadro.
    if (!this.marks) return;
    remember(this.name, this.strokes);
    paint(this.canvas, [...strokesOf(this.marks, null), ...inked(this.strokes, this.name)]);
  }

  down(e) {
    if (!this.locked && !this.current && this.full) {
      toast(`Massimo ${this.maxStrokes} tratti: conferma, o annullane uno`);
      return;
    }
    super.down(e);
  }

  move(e) {
    if (this.strokes.reduce((n, s) => n + s.p.length, 0) < this.maxNumbers) super.move(e);
  }
}
