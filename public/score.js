/**
 * Le musichette: da uno spartito scritto a testo a un giro che si ripete senza stacchi, suonato nota per nota, senza file.
 *
 * Uno spartito è { bpm, volume, beats, split, swing, form, sections, bass, comp, lead, drums }:
 * - volume serve a far uscire tutte le musichette ugualmente forti da un telefono, che i bassi non li fa sentire;
 * - beats sono i tempi di una battuta, split i passi in cui si divide un tempo, swing quanto ritarda il passo in levare (da 0 a 1);
 * - sections ha gli accordi, uno per battuta, e la melodia, con le battute divise da |. Un segno per passo: una nota ("F#5"),
 *   "-" se continua quella di prima, "." se è una pausa. form dice in che ordine si suonano le sezioni;
 * - bass e lead sono strumenti, comp quello che accompagna: { voice, gain, play }, dove play è una battuta. Per il basso sono i gradi
 *   dell'accordo (1, 3, 5, 7, 8), per l'accompagnamento "x" l'accordo intero o un grado;
 * - drums dà una battuta a ogni percussione, "x" forte e "o" piano.
 */

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };

const semitone = (letter, sign) => STEPS[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
const hertz = midi => 440 * 2 ** ((midi - 69) / 12);

function pitch(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Nota sconosciuta: ${name}`);
  return semitone(m[1], m[2]) + 12 * (Number(m[3]) + 1);
}

function chord(name) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  if (!m || !CHORDS[m[3]]) throw new Error(`Accordo sconosciuto: ${name}`);
  return { root: semitone(m[1], m[2]) + 12, tones: CHORDS[m[3]] };
}

/** La nota di un grado: 8 è l'ottava, e dove la settima non c'è la fa la quinta. */
const degree = ({ tones }, d) => (d === '8' ? 12 : tones[{ 1: 0, 3: 1, 5: 2, 7: 3 }[d]] ?? tones[2]);
/** La stessa nota, nell'ottava che comincia da low. */
const within = (midi, low) => low + ((((midi - low) % 12) + 12) % 12);
const BASS_LOW = 40;
const COMP_LOW = 57;

const bars = text => text.split('|').map(bar => bar.trim().split(/\s+/));

/** Tutte le note di uno spartito in ordine di tempo, { part, at, length, midi, soft }, con i tempi in passi. Le percussioni non hanno midi. */
export function notes(score) {
  const { beats, split, form, sections, bass, comp, drums } = score;
  const size = beats * split;
  const measure = (cells, what) => {
    if (cells.length !== size) throw new Error(`${what}: ${cells.length} passi invece di ${size}`);
    return cells;
  };
  const bassline = measure(bass.play.split(' '), 'Basso');
  const strum = measure(comp.play.split(' '), 'Accompagnamento');
  const beatsOf = Object.entries(drums).map(([part, text]) => [part, measure(text.split(' '), part)]);
  const all = [];
  let start = 0;
  for (const letter of form) {
    const { chords: names, lead } = sections[letter];
    const chords = names.split(' ').map(chord);
    const melody = lead ? bars(lead) : chords.map(() => Array(size).fill('.'));
    if (melody.length !== chords.length) throw new Error(`${letter}: ${melody.length} battute di melodia e ${chords.length} accordi`);
    let last = null;
    chords.forEach((c, bar) => {
      const at = start + bar * size;
      measure(melody[bar], `Sezione ${letter}, battuta ${bar + 1}`).forEach((cell, k) => {
        if (cell === '-') { if (last) last.length++; } else if (cell === '.') last = null;
        else all.push(last = { part: 'lead', at: at + k, length: 1, midi: pitch(cell) });
      });
      bassline.forEach((d, k) => { if (d !== '.') all.push({ part: 'bass', at: at + k, length: 1, midi: within(c.root, BASS_LOW) + degree(c, d) }); });
      strum.forEach((d, k) => {
        if (d === '.') return;
        const midis = d === 'x' ? c.tones.map(t => within(c.root + t, COMP_LOW)) : [within(c.root, COMP_LOW) + degree(c, d)];
        for (const midi of midis) all.push({ part: 'comp', at: at + k, length: 1, midi });
      });
      for (const [part, cells] of beatsOf) cells.forEach((x, k) => { if (x !== '.') all.push({ part, at: at + k, length: 1, soft: x === 'o' }); });
    });
    start += chords.length * size;
  }
  return { all: all.sort((a, b) => a.at - b.at), steps: start };
}

/** Quanto dura un giro, in secondi. */
export const duration = score => (notes(score).steps * 60) / score.bpm / score.split;

/**
 * Gli strumenti: le onde, [forma, multiplo della frequenza, volume], quanto si spegne la nota da sola e, se c'è, un filtro che
 * toglie gli acuti. Con sustain la nota resta piena finché è tenuta.
 */
const VOICES = {
  vibes: { waves: [['sine', 1, 1], ['sine', 4, 0.18]], decay: 0.9 },
  marimba: { waves: [['sine', 1, 1], ['sine', 3.9, 0.3], ['triangle', 1, 0.3]], decay: 0.28 },
  pizz: { waves: [['triangle', 1, 1], ['sawtooth', 1, 0.18]], decay: 0.22, cut: 2600 },
  reed: { waves: [['square', 1, 0.5], ['triangle', 1, 0.6]], decay: 0.12, cut: 1500, sustain: true },
  brass: { waves: [['sawtooth', 1, 0.5], ['sawtooth', 1.006, 0.5]], decay: 0.1, cut: 2400, sustain: true },
  accordion: { waves: [['sawtooth', 1, 0.35], ['sawtooth', 1.007, 0.35], ['square', 0.998, 0.25]], decay: 0.08, cut: 2800, sustain: true },
  glass: { waves: [['sine', 1, 1], ['sine', 2.01, 0.35], ['sine', 5.4, 0.07]], decay: 1.4 },
  organ: { waves: [['sine', 1, 1], ['sine', 2, 0.5], ['sine', 3, 0.25]], decay: 0.12 },
  // Con sole onde basse dagli altoparlanti dei telefoni non uscirebbe niente: il dente di sega aggiunge gli armonici.
  upright: { waves: [['triangle', 1, 1], ['sawtooth', 1, 0.35]], decay: 0.4, cut: 900 },
  funk: { waves: [['sawtooth', 1, 0.8], ['square', 1, 0.3]], decay: 0.2, cut: 1100 },
};

const SILENCE = 0.0001;
const ATTACK = 0.008;

function tone(ctx, to, voice, midi, at, length, gain) {
  const { waves, decay, cut, sustain } = VOICES[voice];
  const level = ctx.createGain();
  const end = at + (sustain ? length + decay : Math.max(decay, Math.min(length, decay * 2)));
  level.gain.setValueAtTime(SILENCE, at);
  level.gain.exponentialRampToValueAtTime(gain, at + ATTACK);
  if (sustain) level.gain.setValueAtTime(gain, Math.max(at + ATTACK, at + length * 0.9));
  level.gain.exponentialRampToValueAtTime(SILENCE, end);
  let out = level;
  if (cut) {
    out = ctx.createBiquadFilter();
    out.type = 'lowpass';
    out.frequency.value = cut;
    level.connect(out);
  }
  out.connect(to);
  for (const [type, times, volume] of waves) {
    const wave = ctx.createOscillator();
    const share = ctx.createGain();
    wave.type = type;
    wave.frequency.value = hertz(midi) * times;
    share.gain.value = volume;
    wave.connect(share).connect(level);
    wave.start(at);
    wave.stop(end);
  }
}

/** Le percussioni intonate scendono da una frequenza a un'altra, quelle di fruscio passano da un filtro. */
const DRUMS = {
  kick: { from: 150, to: 48, length: 0.22, gain: 0.55 },
  heart: { from: 95, to: 45, length: 0.26, gain: 0.7 },
  conga: { from: 330, to: 230, length: 0.14, gain: 0.28 },
  wood: { from: 1250, to: 980, length: 0.05, gain: 0.16 },
  bell: { from: 820, to: 800, length: 0.09, gain: 0.07, type: 'square' },
  clock: { from: 2400, to: 1900, length: 0.025, gain: 0.1 },
  hat: { noise: 7000, length: 0.045, gain: 0.12 },
  brush: { noise: 3500, length: 0.13, gain: 0.09 },
  snare: { noise: 1500, length: 0.14, gain: 0.24 },
};

function hit(ctx, out, noise, name, at, soft) {
  const { from, to, length, gain, type = 'sine', noise: cut } = DRUMS[name];
  const level = ctx.createGain();
  level.gain.setValueAtTime(gain * (soft ? 0.45 : 1), at);
  level.gain.exponentialRampToValueAtTime(SILENCE, at + length);
  level.connect(out);
  if (cut) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'highpass';
    filter.frequency.value = cut;
    source.connect(filter).connect(level);
    source.start(at, 0, length);
    return;
  }
  const wave = ctx.createOscillator();
  wave.type = type;
  wave.frequency.setValueAtTime(from, at);
  wave.frequency.exponentialRampToValueAtTime(to, at + length);
  wave.connect(level);
  wave.start(at);
  wave.stop(at + length);
}

/** Un quarto di secondo di fruscio, per le percussioni. */
function hiss(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * Suona lo spartito in out, dal secondo start in poi e senza fine. Con start già passato entra a metà giro.
 * Con once si ferma alla fine del giro, invece di ricominciare. Dà una funzione da chiamare ogni tanto, che prepara le note fino
 * al secondo indicato: crearle tutte insieme costerebbe diversi secondi di lavoro al telefono.
 */
export function perform(ctx, out, score, start, once = false) {
  const { all, steps } = notes(score);
  const { bpm, split, volume, swing = 0 } = score;
  const step = 60 / bpm / split;
  const noise = hiss(ctx);
  const mix = ctx.createGain();
  mix.gain.value = volume;
  mix.connect(out);
  let lap = 0;
  let next = 0;
  return until => {
    while (!once || !lap) {
      const { part, at, length, midi, soft } = all[next];
      const time = start + (lap * steps + at + (at % 2 ? swing / 2 : 0)) * step;
      if (time >= until) return;
      // Una nota in ritardo, se il telefono si è bloccato un momento, si salta: suonarle tutte insieme sarebbe peggio.
      if (time >= ctx.currentTime) {
        if (midi === undefined) hit(ctx, mix, noise, part, time, soft);
        else tone(ctx, mix, score[part].voice, midi, time, length * step, score[part].gain);
      }
      if (++next === all.length) { next = 0; lap++; }
    }
  };
}
