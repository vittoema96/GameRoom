/** La musichetta dei ladri: in punta di piedi, col contrabbasso che fa da palo. */
export const music = {
  bpm: 116, volume: 1.15, beats: 4, split: 2, form: 'ABAC',
  sections: {
    A: { chords: 'Dm Dm A7 Dm', lead: 'D4 . F4 . A4 . G#4 . | A4 . . F4 D4 . . . | E4 . G4 . C#5 . A4 . | D5 . . A4 F4 . . .' },
    B: { chords: 'Gm Dm Gm A7', lead: 'G4 . Bb4 . D5 . C#5 . | D5 . . A4 F4 . . . | Bb4 . D5 . G5 . F5 . | E5 . C#5 . A4 . . .' },
    C: { chords: 'Gm Dm A7 Dm', lead: 'D5 . . Bb4 G4 . Bb4 . | A4 . . F4 D4 . F4 . | E4 . A4 . C#5 . E5 . | D5 . . . D4 . . .' },
  },
  lead: { voice: 'pizz', gain: 0.26 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . 3 . 5 . 3 .' },
  comp: { voice: 'reed', gain: 0.05, play: '. . . x . . . x' },
  drums: { hat: '. . x . . . x .', wood: 'o . . . o . . o' },
};

/** Gli ultimi 10 secondi: arriva qualcuno. */
export const finale = {
  bpm: 180, volume: 1.05, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'Dm Gm Dm A7 A7', lead: `
      D4 . F4 A4 D5 . A4 . F4 A4 D5 . | G4 . Bb4 D5 G5 . D5 . Bb4 D5 G5 . | A4 . D5 F5 A5 . F5 . D5 F5 A5 . |
      A4 . C#5 E5 G5 . E5 . C#5 E5 A5 . | E5 . G5 . A5 . C#6 . A5 A5 A5 .` },
  },
  lead: { voice: 'pizz', gain: 0.26 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . 3 5 . 3 1 . 3 5 1 .' },
  comp: { voice: 'reed', gain: 0.05, play: '. x . x . . x . . x x .' },
  drums: { hat: 'o o x o o o x o o o x x', wood: 'x . . x . . x . . x . .' },
};
