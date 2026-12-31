/** La musichetta della Game Room: un salotto con lo swing, per ingresso, lobby e classifica totale. */
export const theme = {
  bpm: 108, volume: 1.08, beats: 4, split: 2, swing: 0.6, form: 'ABCBD',
  sections: {
    A: { chords: 'Fmaj7 Dm7 Gm7 C7', lead: 'A4 . C5 . D5 C5 . A4 | F4 - - . . . A4 C5 | D5 . Bb4 . G4 Bb4 . D5 | C5 - - - . . . .' },
    B: { chords: 'Fmaj7 Dm7 Gm7 C7', lead: 'A4 . C5 . D5 C5 . A4 | F4 - - . . . A4 C5 | D5 . Bb4 . G4 Bb4 . D5 | C5 . Bb4 . G4 . E4 .' },
    C: { chords: 'Bbmaj7 Am7 Gm7 C7', lead: 'D5 - . F5 - . D5 . | C5 - . E5 - . C5 . | Bb4 . D5 . G5 - F5 D5 | E5 - D5 - C5 - - .' },
    D: { chords: 'Fmaj7 Dm7 Gm7 C7' },
  },
  lead: { voice: 'vibes', gain: 0.3 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . 3 . 5 . 7 .' },
  comp: { voice: 'organ', gain: 0.07, play: '. . . x . . x .' },
  drums: { hat: 'x . x o x . x o', brush: '. . x . . . x .', kick: 'o . . . o . . .' },
};
