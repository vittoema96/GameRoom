import { icon } from '/art.js';
import { h } from '/dom.js';

/**
 * Suoni, fatti al momento senza file. Sono spenti finché non li accende chi vuole, su ogni telefono: di solito ne basta uno.
 * Il browser lascia suonare solo dopo un tocco, quindi chi ricarica la pagina li risente dal primo tocco.
 */
const STORE = 'gameroom.sound';
let on = false;
try { on = localStorage.getItem(STORE) === '1'; } catch { /* memoria bloccata: spenti */ }
let audio = null;
let volume = null;
const buttons = new Set();

function wake() {
  if (!on) return;
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  if (!audio) {
    audio = new Audio();
    volume = audio.createGain();
    volume.gain.value = 0.35;
    volume.connect(audio.destination);
  }
  if (audio.state !== 'running') audio.resume().catch(() => {});
}
document.addEventListener('pointerup', wake);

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
const tune = (tones, step, length, options) => tones.forEach((f, k) => note(f, f, k * step, k === tones.length - 1 ? length * 2 : length, options));

const SOUNDS = {
  /** Ultimi secondi. */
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

export function play(name) {
  // Fermo in secondo piano le note si accumulerebbero e partirebbero tutte insieme al ritorno.
  if (on && audio?.state === 'running' && !document.hidden) SOUNDS[name]();
}

function paint(button) {
  button.replaceChildren(icon(on ? 'sound' : 'mute'), on ? 'Suoni accesi' : 'Suoni spenti');
  button.setAttribute('aria-pressed', String(on));
}

/** Il pulsante per accenderli e spegnerli, uguale ovunque compaia. */
export function soundButton() {
  const button = h('button.link.sound', { type: 'button', onclick: async () => {
    on = !on;
    try { localStorage.setItem(STORE, on ? '1' : '0'); } catch { /* vale finché la pagina resta aperta */ }
    for (const b of buttons) if (b.isConnected) paint(b); else buttons.delete(b);
    if (!on) { audio?.suspend().catch(() => {}); return; }
    wake();
    await audio?.resume().catch(() => {});
    play('right');
  } });
  buttons.add(button);
  paint(button);
  return button;
}
