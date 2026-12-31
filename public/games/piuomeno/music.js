/** La musichetta di Più o Meno: un quiz saltellante, dove la melodia sale e poi scende. */
export const music = {
  bpm: 124, volume: 1.65, beats: 4, split: 2, form: 'ABCBD',
  sections: {
    A: { chords: 'C Am F G', lead: 'C5 D5 E5 F5 G5 - C6 - | A5 G5 F5 E5 C5 - . . | A4 B4 C5 D5 F5 - A5 - | G5 F5 D5 C5 B4 - . .' },
    B: { chords: 'C Am G C', lead: 'C5 D5 E5 F5 G5 - C6 - | A5 G5 F5 E5 C5 - . . | G4 B4 D5 F5 B5 - G5 - | C5 . G4 . C5 . . .' },
    C: { chords: 'F C Dm G', lead: 'A5 . F5 . C5 . F5 . | G5 . E5 . C5 . E5 . | F5 . D5 . A4 . D5 . | G4 A4 B4 C5 D5 E5 F5 G5' },
    D: { chords: 'C Am F G' },
  },
  lead: { voice: 'pizz', gain: 0.3 },
  bass: { voice: 'upright', gain: 0.24, play: '1 . . . 5 . . .' },
  comp: { voice: 'pizz', gain: 0.09, play: '. . x . . . x .' },
  drums: { kick: 'x . . . x . . .', wood: '. . x . . o x .', hat: '. o . o . o . o' },
};

/** Gli ultimi 10 secondi: la melodia non fa in tempo a scendere che risale, ogni volta più su. */
export const finale = {
  bpm: 180, volume: 1.35, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'C F D7 G G7', lead: `
      C5 D5 E5 F5 G5 - A5 G5 F5 E5 C5 - | F5 G5 A5 Bb5 C6 - D6 C6 Bb5 A5 F5 - | D5 E5 F#5 G5 A5 - C6 A5 G5 F#5 D5 - |
      G5 A5 B5 C6 D6 - D6 C6 B5 A5 G5 - | G5 . G5 . B5 . B5 . D6 D6 D6 D6` },
  },
  lead: { voice: 'pizz', gain: 0.3 },
  bass: { voice: 'upright', gain: 0.24, play: '1 . . . 5 . . . 1 . . .' },
  comp: { voice: 'pizz', gain: 0.1, play: '. . x . . . x . . . x .' },
  drums: { kick: 'x . . . x . . . x . . .', wood: '. . x . . . x . . o x o', hat: 'o x o x o x o x o x o x' },
};
