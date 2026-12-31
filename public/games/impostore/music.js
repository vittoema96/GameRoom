/** La musichetta di Impostore: un battito, un orologio e note sospese. */
export const music = {
  bpm: 88, volume: 1.21, beats: 4, split: 2, form: 'ABCB',
  sections: {
    A: { chords: 'Am Am F E7', lead: 'A4 - - . E5 - - - | D#5 - - - . . . . | C5 - - . F5 - - - | E5 - - - . . . .' },
    B: { chords: 'Am Dm E7 Am', lead: 'A4 - - . E5 - - - | F5 - - . D5 - - - | B4 - - . G#4 - - - | A4 - - - . . . .' },
    C: { chords: 'Dm Am Bb E7', lead: 'D5 . F5 . A5 - - - | E5 . C5 . A4 - - - | D5 . F5 . Bb5 - - - | G#5 - - - E5 - - .' },
  },
  lead: { voice: 'glass', gain: 0.28 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . . . 1 . . 5' },
  comp: { voice: 'pizz', gain: 0.13, play: '1 5 8 5 3 5 8 5' },
  drums: { heart: 'x o . . x o . .', clock: 'x . o . x . o .' },
};

/** Gli ultimi 10 secondi: il battito accelera e le note salgono senza risolversi. */
export const finale = {
  bpm: 120, volume: 0.89, beats: 4, split: 4, form: 'A',
  sections: {
    A: { chords: 'Am Dm F Bb E7', lead: `
      A4 - - - E5 - - - A5 - - - - - - - | D5 - - - F5 - - - A5 - - - - - - - | C5 - - - F5 - - - A5 - - - C6 - - - |
      D5 - - - F5 - - - Bb5 - - - D6 - - - | E5 - - - G#5 - - - B5 - - - E6 - - -` },
  },
  lead: { voice: 'glass', gain: 0.28 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . . . 1 . . . 1 . . . 1 . 5 .' },
  comp: { voice: 'pizz', gain: 0.13, play: '1 5 8 5 3 5 8 5 1 5 8 5 3 5 8 5' },
  drums: { heart: 'x . o . x . o . x . o . x . o .', clock: 'x . . . o . . . x . . . o . . .' },
};
