/** La musichetta delle lastre: passi cauti di vetro sopra un basso che non sta tranquillo. */
export const music = {
  bpm: 104, volume: 1.1, beats: 4, split: 2, form: 'ABAC',
  sections: {
    A: { chords: 'Am Am F E7', lead: 'A4 . E5 . D5 . C5 . | B4 . C5 . A4 - . . | F4 . C5 . B4 . A4 . | G#4 . B4 . E5 - . .' },
    B: { chords: 'Dm G7 C E7', lead: 'D5 . F5 . E5 . D5 . | B4 . D5 . G5 - . . | E5 . D5 . C5 . G4 . | G#4 . B4 . D5 - . .' },
    C: { chords: 'Dm Am E7 Am', lead: 'F5 . E5 . D5 . A4 . | C5 . E5 . A5 - . . | G#5 . E5 . D5 . B4 . | A4 - . E5 A5 - . .' },
  },
  lead: { voice: 'glass', gain: 0.2 },
  bass: { voice: 'pizz', gain: 0.34, play: '1 . . . 5 . 1 .' },
  comp: { voice: 'vibes', gain: 0.08, play: '. . x . . . x .' },
  drums: { wood: 'x . . o . . x .', hat: '. . o . . . o .' },
};

/** Gli ultimi 10 secondi: il vetro trema. */
export const finale = {
  bpm: 180, volume: 1.05, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'Am Dm Am E7 E7', lead: `
      A4 . C5 E5 A5 . E5 . C5 E5 A5 . | A4 . D5 F5 A5 . F5 . D5 F5 A5 . | C5 . E5 A5 C6 . A5 . E5 A5 C6 . |
      B4 . E5 G#5 B5 . G#5 . E5 G#5 B5 . | G#5 . B5 . D6 . B5 . E6 E6 E6 .` },
  },
  lead: { voice: 'glass', gain: 0.2 },
  bass: { voice: 'pizz', gain: 0.34, play: '1 . . 5 . . 8 . . 5 1 .' },
  comp: { voice: 'vibes', gain: 0.08, play: '. x . x . . x . . x x .' },
  drums: { wood: 'x . o x . o x o x o x x', hat: 'o o o o o o o o o o o o' },
};
