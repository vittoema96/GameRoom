/** La musichetta della ruota: una rumba da casinò, coi fiati che fanno i misteriosi. */
export const music = {
  bpm: 124, volume: 1.15, beats: 4, split: 2, form: 'ABAC',
  sections: {
    A: { chords: 'Gm Gm D7 Gm', lead: 'G4 . . A4 Bb4 - . D5 | - . C5 Bb4 A4 . G4 . | F#4 . . A4 C5 - . D5 | Bb4 - . A4 G4 . . .' },
    B: { chords: 'Cm F7 Bb D7', lead: 'Eb5 . . D5 C5 - . G4 | A4 . C5 . Eb5 - D5 . | D5 . . C5 Bb4 - . F5 | F#5 - . D5 C5 . A4 .' },
    C: { chords: 'Cm Gm D7 Gm', lead: 'G5 . Eb5 . C5 . Eb5 . | D5 - - . Bb4 . D5 . | C5 . A4 . F#4 . A4 . | G4 - . D5 G5 - . .' },
  },
  lead: { voice: 'brass', gain: 0.15 },
  bass: { voice: 'upright', gain: 0.32, play: '1 . . 5 . . 8 .' },
  comp: { voice: 'vibes', gain: 0.1, play: '. x . x . . x .' },
  drums: { conga: 'x . o x . o x o', hat: 'o . o . o . o .', wood: 'x . . x . . x .' },
};

/** Gli ultimi 10 secondi: la rumba corre al tavolo prima che chiudano le puntate. */
export const finale = {
  bpm: 180, volume: 1.05, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'Gm Cm Gm A7 D7', lead: `
      G4 . Bb4 D5 G5 . D5 . Bb4 D5 G5 . | G4 . C5 Eb5 G5 . Eb5 . C5 Eb5 G5 . | Bb4 . D5 G5 Bb5 . G5 . D5 G5 Bb5 . |
      A4 . C#5 E5 G5 . E5 . C#5 E5 A5 . | F#5 . A5 . C6 . A5 . D6 D6 D6 .` },
  },
  lead: { voice: 'brass', gain: 0.15 },
  bass: { voice: 'upright', gain: 0.32, play: '1 . . 5 . . 8 . . 5 1 .' },
  comp: { voice: 'vibes', gain: 0.1, play: '. x . x . . x . . x x .' },
  drums: { conga: 'x . o x . o x o x o x x', hat: 'o o o o o o o o o o o o', wood: 'x . . x . . x . . x . .' },
};
