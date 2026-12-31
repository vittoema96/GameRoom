/** La musichetta di T-KO: funk da ingresso sul ring. */
export const music = {
  bpm: 108, volume: 1.87, beats: 4, split: 4, form: 'ACABC',
  sections: {
    A: { chords: 'Em7 Em7 A7 B7', lead: `
      E5 . . E5 . . G5 . . . A5 . . . . . | B4 . D5 . E5 - - - . . . . . . . . |
      E5 . . E5 . . G5 . . . A5 . . . G5 . | F#5 . . D#5 . . B4 - - - . . . . . .` },
    B: { chords: 'Am7 Am7 C7 B7', lead: `
      C5 . . C5 . . E5 . A5 - - - G5 . E5 . | C5 . A4 . C5 - - - . . . . . . . . |
      Bb4 . . C5 . . E5 . G5 - - - E5 . C5 . | B4 . D#5 . F#5 . A5 . B5 - - - . . . .` },
    C: { chords: 'Em7 Em7' },
  },
  lead: { voice: 'brass', gain: 0.16 },
  bass: { voice: 'funk', gain: 0.22, play: '1 . . 1 . . 1 . 8 . 7 . 5 . 7 .' },
  comp: { voice: 'organ', gain: 0.07, play: '. . . . x . . . . . . x . . . .' },
  drums: { kick: 'x . . . . . x . . . x . . . . .', snare: '. . . . x . . o . . . . x . . .', hat: 'x . o . x . o . x . o . x . o o' },
};

/** Gli ultimi 10 secondi: lo stesso riff, che sale con la cassa dritta. */
export const finale = {
  bpm: 120, volume: 1.64, beats: 4, split: 4, form: 'A',
  sections: {
    A: { chords: 'Em7 Em7 A7 C7 B7', lead: `
      E5 . . E5 . . G5 . A5 . . . G5 . A5 . | B5 . . B5 . . A5 . G5 . . . E5 . G5 . |
      A5 . . A5 . . G5 . A5 . . . C#6 . A5 . | C6 . . C6 . . Bb5 . G5 . Bb5 . C6 . C6 . |
      F#5 . F#5 . A5 . A5 . B5 B5 B5 B5 D#6 - - -` },
  },
  lead: { voice: 'brass', gain: 0.18 },
  bass: { voice: 'funk', gain: 0.24, play: '1 . 1 . 8 . 1 . 1 . 1 . 8 . 7 .' },
  comp: { voice: 'organ', gain: 0.07, play: '. . x . . . x . . . x . . . x .' },
  drums: { kick: 'x . . . x . . . x . . . x . . .', snare: '. . . . x . . o . . o . x . o o', hat: 'x o x o x o x o x o x o x o x o' },
};
