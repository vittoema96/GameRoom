/** La musichetta di Bugiardo: passi in punta di piedi di chi sta per raccontarne una grossa. */
export const music = {
  bpm: 104, volume: 0.67, beats: 4, split: 2, swing: 0.5, form: 'ABCBD',
  sections: {
    A: { chords: 'Dm Dm A7 A7', lead: 'D5 . F5 . A5 . G#5 A5 | . . F5 - D5 . . . | C#5 . E5 . G5 . F#5 G5 | . . E5 - A4 . . .' },
    B: { chords: 'Gm Dm A7 Dm', lead: 'G4 . Bb4 . D5 . C#5 D5 | . . A4 - F4 . . . | E5 F5 E5 D5 C#5 . E5 . | D5 . . . . . D4 .' },
    C: { chords: 'Bb F Gm A7', lead: 'D5 - . Bb4 . . F4 . | C5 - . A4 . . F4 . | Bb4 A4 G4 . Bb4 A4 G4 . | A4 . C#5 . E5 - - .' },
    D: { chords: 'Dm Dm' },
  },
  lead: { voice: 'reed', gain: 0.2 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . . . 5 . . .' },
  comp: { voice: 'pizz', gain: 0.1, play: '. . x . . . x .' },
  drums: { wood: 'x . o . x . o o', brush: '. . x . . . x .' },
};

/** Gli ultimi 10 secondi: gli stessi passi furtivi, ma di corsa. */
export const finale = {
  bpm: 120, volume: 0.67, beats: 4, split: 4, form: 'A',
  sections: {
    A: { chords: 'Dm A7 Dm Gm A7', lead: `
      D5 . F5 . A5 . G#5 A5 . . F5 . D5 . . . | C#5 . E5 . G5 . F#5 G5 . . E5 . C#5 . . . | D5 . F5 . A5 . G#5 A5 . . D6 . A5 . . . |
      Bb5 A5 G5 . Bb5 A5 G5 . D6 . Bb5 . G5 . . . | A5 . G#5 A5 . . G#5 A5 C#6 . C#6 . E6 - - -` },
  },
  lead: { voice: 'reed', gain: 0.2 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . . . 5 . . . 1 . . . 5 . . .' },
  comp: { voice: 'pizz', gain: 0.1, play: '. . x . . . x . . . x . . . x .' },
  drums: { wood: 'x . o . x . o o x . o . x o o o', brush: '. . x . . . x . . . x . . . x .' },
};
