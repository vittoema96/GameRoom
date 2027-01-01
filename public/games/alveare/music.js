/** La musichetta di Mente Alveare: una marcetta, tutti al passo. */
export const music = {
  bpm: 116, volume: 0.7, beats: 4, split: 2, form: 'ABCB',
  sections: {
    A: { chords: 'F F C7 F', lead: 'C5 . F5 . A5 . F5 . | C5 . F5 . A5 - - . | G5 . E5 . C5 . E5 . | F5 - . . C5 . . .' },
    B: { chords: 'Bb F C7 F', lead: 'D5 . D5 F5 Bb5 . F5 . | C5 . C5 F5 A5 . F5 . | E5 . G5 . Bb5 . G5 . | A5 . F5 . F5 - . .' },
    C: { chords: 'Dm Am Bb C7', lead: 'D5 . F5 . D5 . F5 . | E5 . C5 . A4 - . . | D5 . F5 . Bb5 . A5 . | G5 - - . C5 D5 E5 .' },
  },
  lead: { voice: 'reed', gain: 0.2 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . 5 . 1 . 5 .' },
  comp: { voice: 'accordion', gain: 0.05, play: '. x . x . x . x' },
  drums: { snare: 'x . o o x . o o', kick: 'x . . . x . . .' },
};

/** Gli ultimi 10 secondi: lo sciame si mette a correre. */
export const finale = {
  bpm: 192, volume: 0.7, beats: 4, split: 2, form: 'A',
  sections: {
    A: { chords: 'F F C7 C7 Dm Bb C7 F', lead: `
      C5 . F5 . A5 . F5 . | C5 F5 A5 F5 C6 . A5 . | G5 . E5 . C5 . E5 . | G5 Bb5 G5 E5 C6 . Bb5 . |
      A5 . F5 . D5 . F5 . | Bb5 A5 G5 F5 D6 . Bb5 . | C6 . C6 . C6 Bb5 A5 G5 | A5 . C6 . F5 . F5 -` },
  },
  lead: { voice: 'reed', gain: 0.2 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . 5 . 1 . 5 .' },
  comp: { voice: 'accordion', gain: 0.05, play: '. x . x . x . x' },
  drums: { snare: 'x o o o x o o o', kick: 'x . x . x . x .' },
};
