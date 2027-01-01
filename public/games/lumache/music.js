/** La musichetta dell'ippodromo: una marcetta solenne per atleti lentissimi. */
export const music = {
  bpm: 112, volume: 1.1, beats: 4, split: 2, form: 'ABAC',
  sections: {
    A: { chords: 'F F C7 F', lead: 'C5 . C5 C5 F5 - . C5 | A4 . C5 . F5 - . . | E5 . D5 C5 Bb4 . G4 . | A4 . C5 . F4 - . .' },
    B: { chords: 'Bb F G7 C7', lead: 'D5 . D5 . F5 . D5 . | C5 . A4 . C5 - . . | B4 . D5 . F5 . D5 . | E5 - . D5 C5 - . .' },
    C: { chords: 'Bb F C7 F', lead: 'F5 . D5 . Bb4 . D5 . | C5 . F5 . A5 - . . | G5 . E5 . C5 . E5 . | F5 . C5 . F5 - . .' },
  },
  lead: { voice: 'accordion', gain: 0.12 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . . . 5 . . .' },
  comp: { voice: 'marimba', gain: 0.1, play: '. . x . . . x .' },
  drums: { hat: '. . x . . . x .', wood: 'x . . o x . o .' },
};

/** Gli ultimi 10 secondi: chiudono le scommesse. */
export const finale = {
  bpm: 180, volume: 1.05, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'F Bb F C7 C7', lead: `
      F4 . A4 C5 F5 . C5 . A4 C5 F5 . | F4 . Bb4 D5 F5 . D5 . Bb4 D5 F5 . | A4 . C5 F5 A5 . F5 . C5 F5 A5 . |
      G4 . C5 E5 G5 . E5 . C5 E5 G5 . | E5 . G5 . Bb5 . G5 . C6 C6 C6 .` },
  },
  lead: { voice: 'accordion', gain: 0.12 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . . 5 . . 8 . . 5 1 .' },
  comp: { voice: 'marimba', gain: 0.1, play: '. x . x . . x . . x x .' },
  drums: { hat: 'o o x o o o x o o o x x', wood: 'x . o x . o x o x o x x' },
};
