/** La musichetta di Sperduti: una passeggiata spensierata, fischiettata sui vibrafoni, di chi non ha idea di dove sta andando. */
export const music = {
  bpm: 112, volume: 1.2, beats: 4, split: 2, form: 'ABAC',
  sections: {
    A: { chords: 'G Em Am D7', lead: 'D5 . G5 . B5 . A5 G5 | E5 . G5 . B5 - . . | C5 . E5 . A5 . G5 E5 | F#5 . A5 . D5 - . .' },
    B: { chords: 'C G Am D7', lead: 'E5 G5 . C6 . B5 A5 . | G5 . D5 . B4 - . . | C5 E5 . A5 . G5 E5 . | F#5 . E5 . D5 . F#5 .' },
    C: { chords: 'C Cm G D7', lead: 'E5 . G5 . C6 - . . | D#5 . G5 . C6 - . . | B5 . A5 G5 . D5 . . | C5 . D5 . F#5 . A5 .' },
  },
  lead: { voice: 'vibes', gain: 0.32 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . 5 . 8 . 5 .' },
  comp: { voice: 'pizz', gain: 0.1, play: '. . x . . . x x' },
  drums: { wood: 'x . . o . . x .', brush: '. . o . . . o .', kick: 'x . . . x . . .' },
};

/** Gli ultimi 10 secondi: la passeggiata diventa una corsa per l'ultimo autobus. */
export const finale = {
  bpm: 180, volume: 1.05, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'G Em C Am D7', lead: `
      D5 G5 . B5 . G5 D5 G5 . B5 . . | E5 G5 . B5 . G5 E5 G5 . B5 . . | E5 G5 . C6 . G5 E5 G5 . C6 . . |
      E5 A5 . C6 . A5 E5 A5 . C6 . . | F#5 A5 . C6 . A5 D6 . C6 . D6 D6` },
  },
  lead: { voice: 'vibes', gain: 0.32 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . 5 . 8 . 1 . 5 . 8 .' },
  comp: { voice: 'pizz', gain: 0.1, play: '. x . x . x . x . x . x' },
  drums: { wood: 'x . o x . o x . o x o o', brush: '. . o . . o . . o . . o', kick: 'x . . x . . x . . x . .' },
};
