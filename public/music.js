import { icon } from '/art.js';
import { h } from '/dom.js';
import { duration, perform } from '/score.js';
import { bus, onSound, repaint, toggle } from '/sound.js';

/**
 * La musichetta di sottofondo, una alla volta, accesa su ogni telefono finché non la spegne chi vuole. Nella stessa stanza dieci
 * telefoni che partono ognuno quando capita farebbero solo confusione: il punto del giro lo dà l'ora, uguale per tutti.
 */
const STORE = 'gameroom.music';
let on = true;
try { on = localStorage.getItem(STORE) !== '0'; } catch { /* memoria bloccata: accesa */ }
/**
 * Vero quando la musica esce già da uno schermo comune: qui parte spenta, o si sentirebbe da dieci casse insieme. Chi gioca da lontano la
 * riaccende, e vale solo per quella stanza (again), senza toccare la scelta di sempre (on).
 */
let hushed = false;
const AGAIN = 'gameroom.music.again';
let again = false;
try { again = sessionStorage.getItem(AGAIN) === '1'; } catch { /* ricaricando si riparte da spenta */ }

const VOLUME = 0.5;
const FADE = 0.4;
/** Ogni quanto si preparano le note, e per quanti secondi: se il telefono si impunta per meno di così non si sente niente. */
const EVERY_MS = 250;
const AHEAD = 1.2;
let wanted = null;
/** Quando deve finire, sull'orologio di performance.now(), se è un finale; altrimenti null e si ripete. */
let ending = null;
/** Quella che si sente: { score, end, level, timer }. */
let current = null;

/**
 * La musichetta di questa schermata, o null. Con end è un finale: si suona una volta sola e l'ultima nota cade a quell'ora, sull'orologio
 * di performance.now().
 */
export function setMusic(score, end = null) {
  if (score === wanted && same(end, ending)) return;
  wanted = score;
  ending = end;
  sync();
}

/** A ogni novità la scadenza si sposta di qualche millesimo: non è un altro finale. */
const same = (a, b) => a === b || (a !== null && b !== null && Math.abs(a - b) < 1000);

const playing = () => (hushed ? again : on);

function setAgain(value) {
  again = value;
  try { sessionStorage.setItem(AGAIN, value ? '1' : '0'); } catch { /* vale finché la pagina resta aperta */ }
}

export function hush(value) {
  if (hushed === value) return;
  hushed = value;
  sync();
  repaint();
}

/** Uscendo dalla stanza: nella prossima si riparte dalla scelta di sempre. */
export function unhush() {
  setAgain(false);
  hush(false);
}

function flip() {
  if (hushed) {
    setAgain(!again);
    sync();
    return;
  }
  on = !on;
  try { localStorage.setItem(STORE, on ? '1' : '0'); } catch { /* vale finché la pagina resta aperta */ }
  sync();
}

/** Porta quello che si sente a quello che si vuole. Si può chiamare sempre: se è già giusto non fa niente. */
function sync() {
  const score = playing() ? wanted : null;
  if (current && (current.score !== score || !same(current.end, ending))) stop();
  const audio = bus(!!score);
  if (!score || !audio || current) return;
  const { context, music } = audio;
  // Fermo, l'orologio dell'audio resta indietro rispetto agli altri telefoni: quando riparte si riprende dal punto giusto.
  context.onstatechange = () => {
    if (context.state !== 'running' || !current) return;
    stop();
    sync();
  };
  const level = context.createGain();
  level.gain.setValueAtTime(0, context.currentTime);
  level.gain.linearRampToValueAtTime(VOLUME, context.currentTime + FADE);
  level.connect(music);
  const delay = context.outputLatency || context.baseLatency || 0;
  const length = duration(score);
  const played = ending === null ? (Date.now() / 1000) % length : length - (ending - performance.now()) / 1000;
  const prepare = perform(context, level, score, context.currentTime - delay - played, ending !== null);
  const play = () => prepare(context.currentTime + AHEAD);
  play();
  current = { score, end: ending, level, timer: setInterval(play, EVERY_MS) };
}

function stop() {
  const { level, timer } = current;
  current = null;
  clearInterval(timer);
  const now = level.context.currentTime;
  level.gain.cancelScheduledValues(now);
  level.gain.setTargetAtTime(0, now, FADE / 4);
  // Le note già preparate finiscono in silenzio, poi si stacca tutto.
  setTimeout(() => level.disconnect(), (FADE + AHEAD) * 1000);
}

onSound(sync);

const sign = value => (value ? 'music' : 'noMusic');
export const musicToggle = () => toggle(playing, value => [sign(value), 'Musica'], flip);

/** La scelta di sempre, anche se adesso la musica esce da un altro schermo. */
export const musicOn = () => on;

/** La stessa cosa in un pulsante solo, per l'ingresso, dove il menu non c'è ancora. */
export function musicButton() {
  const button = h('button.menu-button', { type: 'button', role: 'switch', 'aria-label': 'Musica', onclick: () => { flip(); paint(); } });
  const paint = () => {
    button.replaceChildren(icon(sign(on)));
    button.setAttribute('aria-checked', String(on));
  };
  paint();
  return button;
}
