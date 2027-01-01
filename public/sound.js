import { icon } from '/art.js';
import { h } from '/dom.js';

/**
 * Suoni, fatti al momento senza file. Sono accesi finché non li spegne chi vuole, su ogni telefono.
 * Il browser lascia suonare solo dopo un tocco, quindi chi ricarica la pagina li risente dal primo tocco.
 */
const STORE = 'gameroom.sound';
let on = true;
try { on = localStorage.getItem(STORE) !== '0'; } catch { /* memoria bloccata: accesi */ }
let audio = null;
let volume = null;
/** La musica passa di qui, per abbassarla mentre succede qualcosa. */
let background = null;
let musical = false;
const listeners = [];

/**
 * I telefoni tengono accesi i suoni solo se servono a qualcuno e la pagina si vede: altrimenti la musica continuerebbe col
 * telefono in tasca.
 */
function wake() {
  if ((!on && !musical) || document.hidden) {
    audio?.suspend().catch(() => {});
    return;
  }
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  if (!audio) {
    audio = new Audio();
    volume = audio.createGain();
    volume.gain.value = 0.35;
    volume.connect(audio.destination);
    background = audio.createGain();
    background.connect(volume);
  }
  if (audio.state !== 'running') audio.resume().catch(() => {});
}
document.addEventListener('pointerup', () => {
  wake();
  for (const run of listeners) run();
});
document.addEventListener('visibilitychange', () => { if (audio) wake(); });

/** Per la musica, vedi music.js: se serve, e dove suonarla. È null finché non si tocca lo schermo la prima volta. */
export function bus(needed) {
  musical = needed;
  if (audio) wake();
  return audio && { context: audio, music: background };
}

/** Vero da quando il browser ha dato il permesso di suonare, cioè dal primo tocco. */
export const unlocked = () => audio !== null;
export const soundsOn = () => on;

/** run a ogni tocco: è il momento in cui il browser lascia partire l'audio. */
export const onSound = run => listeners.push(run);

/** Quanto resta bassa la musica, in secondi, sotto ai suoni che contano. */
const DUCK = { roll: 1.3, hit: 0.8, right: 0.9, wrong: 0.9, end: 0.6, fanfare: 1.8 };

function duck(seconds) {
  const now = audio.currentTime;
  background.gain.cancelScheduledValues(now);
  background.gain.setTargetAtTime(0.25, now, 0.03);
  background.gain.setTargetAtTime(1, now + seconds, 0.25);
}

/** Una nota: frequenza d'inizio e fine, quando parte e quanto dura in secondi. */
function note(from, to, at, length, { type = 'triangle', gain = 1 } = {}) {
  const start = audio.currentTime + at;
  const wave = audio.createOscillator();
  const level = audio.createGain();
  wave.type = type;
  wave.frequency.setValueAtTime(from, start);
  wave.frequency.exponentialRampToValueAtTime(to, start + length);
  level.gain.setValueAtTime(0.0001, start);
  level.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  level.gain.exponentialRampToValueAtTime(0.0001, start + length);
  wave.connect(level).connect(volume);
  wave.start(start);
  wave.stop(start + length);
}
/** Un soffio di rumore filtrato: schizzi, fruscii, applausi. */
function noise(at, length, frequency, gain = 1, type = 'lowpass') {
  const start = audio.currentTime + at;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const level = audio.createGain();
  source.buffer = buffer;
  filter.type = type;
  filter.frequency.value = frequency;
  level.gain.setValueAtTime(gain, start);
  level.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(level).connect(volume);
  source.start(start);
}
const tune = (tones, step, length, options) => tones.forEach((f, k) => note(f, f, k * step, k === tones.length - 1 ? length * 2 : length, options));

const SOUNDS = {
  /** Il tempo stringe, poi gli ultimi secondi. */
  warn: () => tune([660, 880], 0.13, 0.12, { type: 'square', gain: 0.3 }),
  tick: () => note(880, 880, 0, 0.09, { type: 'square', gain: 0.3 }),
  end: () => note(330, 220, 0, 0.45, { type: 'square', gain: 0.35 }),
  /** Comincia una fase. */
  start: () => tune([392, 587], 0.11, 0.18),
  /** Compare un nome, o la lancetta passa una tacca. */
  pop: () => note(420, 760, 0, 0.09, { gain: 0.8 }),
  notch: () => note(1500, 1100, 0, 0.03, { gain: 0.25 }),
  /** Rullo prima di una rivelazione. */
  roll: () => { for (let k = 0; k < 16; k++) note(150, 70, k * 0.07, 0.07, { gain: 0.25 + k * 0.04 }); },
  hit: () => { note(170, 45, 0, 0.35, { gain: 1.4 }); note(900, 120, 0, 0.12, { type: 'square', gain: 0.3 }); },
  wrong: () => { note(233, 220, 0, 0.2, { type: 'sawtooth', gain: 0.35 }); note(185, 120, 0.2, 0.45, { type: 'sawtooth', gain: 0.35 }); },
  right: () => tune([523, 659, 784, 1047], 0.09, 0.22),
  fanfare: () => { tune([392, 523, 659, 784, 659, 784], 0.14, 0.24); tune([262, 330, 392, 523, 392, 523], 0.14, 0.24, { gain: 0.5 }); },
};

/** Fermo in secondo piano le note si accumulerebbero e partirebbero tutte insieme al ritorno. */
const silent = () => !on || audio?.state !== 'running' || document.hidden;

/** Il suono di un lancio, vedi effects.js: run(tone, noise) lo compone, con tone(quando, durata, da, a, volume, onda). */
export function playThrow(run) {
  if (!silent()) run((at, length, from, to, gain = 0.6, type = 'triangle') => note(from, to, at, length, { type, gain }), noise);
}

export function play(name) {
  if (silent()) return;
  if (DUCK[name]) duck(DUCK[name]);
  SOUNDS[name]();
}

// ------------------------------------------------------------------ vibrazione

const BUZZ_STORE = 'gameroom.buzz';
/** Su iPhone il browser non sa vibrare: lì l'interruttore non compare. */
const canBuzz = 'vibrate' in navigator;
let buzzing = true;
try { buzzing = localStorage.getItem(BUZZ_STORE) !== '0'; } catch { /* memoria bloccata: accesa */ }

export function buzz(pattern) {
  if (buzzing && canBuzz) navigator.vibrate(pattern);
}

// ------------------------------------------------------------------ interruttori

function remember(store, value) {
  try { localStorage.setItem(store, value ? '1' : '0'); } catch { /* vale finché la pagina resta aperta */ }
}

const buttons = new Set();

export function repaint() {
  for (const b of buttons) if (b.isConnected) b.paint(); else buttons.delete(b);
}

/** Un interruttore: name(acceso) dà icona e testo. Se ce n'è più d'uno a schermo cambiano insieme. */
export function toggle(isOn, name, flip) {
  const button = h('button.toggle', { type: 'button', role: 'switch', onclick: () => {
    flip();
    repaint();
  } });
  button.paint = () => {
    const [sign, text] = name(isOn());
    button.replaceChildren(icon(sign), h('span', {}, text), h('i', { 'aria-hidden': 'true' }));
    button.setAttribute('aria-checked', String(isOn()));
  };
  buttons.add(button);
  button.paint();
  return button;
}

export const soundToggle = () => toggle(() => on, value => [value ? 'sound' : 'mute', 'Suoni'], async () => {
  on = !on;
  remember(STORE, on);
  wake();
  if (!on) return;
  await audio?.resume().catch(() => {});
  play('right');
});

/** null dove il telefono non sa vibrare. */
export const buzzToggle = () => (canBuzz ? toggle(() => buzzing, () => ['buzz', 'Vibrazione'], () => {
  buzzing = !buzzing;
  remember(BUZZ_STORE, buzzing);
  if (buzzing) buzz(120);
}) : null);
