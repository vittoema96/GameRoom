/** La musichetta di Sfumature: una bossa nova da pomeriggio in atelier, con le note che colano una nell'altra. */
export const music = {
  bpm: 134, volume: 1, beats: 4, split: 2, form: 'ABCDB',
  sections: {
    A: { chords: 'Dmaj7 Bm7 Em7 A7', lead: 'F#5 - . E5 . D5 . . | B4 - . D5 . F#5 - . | G5 - . F#5 . E5 . . | C#5 - - . E5 . G5 .' },
    B: { chords: 'Dmaj7 Bm7 Em7 A7', lead: 'F#5 - . A5 . F#5 . . | D5 - . F#5 . B5 - . | B5 - . A5 . G5 . . | E5 - - . C#5 . . .' },
    C: { chords: 'Gmaj7 Gm7 F#m7 B7', lead: 'B5 - . A5 . G5 . . | Bb5 - . A5 . G5 . . | A5 - . E5 . C#5 . . | D#5 . F#5 . A5 - - .' },
    D: { chords: 'Em7 A7 Dmaj7 A7' },
  },
  lead: { voice: 'glass', gain: 0.28 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . . 5 5 . . 1' },
  comp: { voice: 'pizz', gain: 0.1, play: 'x . . x . . x .' },
  drums: { wood: 'x . . x . . x .', brush: 'o o o o o o o o', kick: 'o . . o o . . o' },
};

/** Gli ultimi 10 secondi: la bossa diventa una batucada, e sale di tono a ogni battuta. */
export const finale = {
  bpm: 192, volume: 0.7, beats: 4, split: 2, form: 'A',
  sections: {
    A: { chords: 'Bm Bm Em7 F#7 G A7 F#7 Bm', lead: `
      B4 . D5 F#5 . D5 F#5 . | B4 . D5 F#5 . D5 B5 . | E5 . G5 B5 . G5 B5 . | F#5 . A#5 C#6 . A#5 C#6 . |
      G5 B5 . D6 B5 . D6 . | A5 C#6 . E6 C#6 . E6 . | A#5 . C#6 . E6 . C#6 A#5 | B5 B5 . B5 . D6 D6 D6` },
  },
  lead: { voice: 'glass', gain: 0.3 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . 5 1 . 5 8 .' },
  comp: { voice: 'pizz', gain: 0.1, play: 'x . x . . x . x' },
  drums: { snare: 'o o x o o x o x', conga: 'x . . x . . x x', kick: 'x . o x x . o x', bell: 'x . x . x x . x' },
};
