/** La musichetta di Stime: un cha cha di marimba mentre si fanno i conti. */
export const music = {
  bpm: 118, volume: 1.16, beats: 4, split: 2, form: 'ABCBD',
  sections: {
    A: { chords: 'G Em Am D7', lead: 'D5 . B4 D5 . G5 . . | E5 . B4 E5 . G5 . . | E5 . C5 E5 . A5 . G5 | F#5 . D5 . C5 . A4 .' },
    B: { chords: 'G Em D7 G', lead: 'D5 . B4 D5 . G5 . . | E5 . B4 E5 . G5 . . | F#5 . A5 . C6 . A5 F#5 | G5 . G5 G5 . . . .' },
    C: { chords: 'C G A7 D7', lead: 'E5 . G5 . C6 - B5 - | D5 . G5 . B5 - - . | C#5 . E5 . A5 - G5 - | F#5 . E5 . D5 . . .' },
    D: { chords: 'G Em Am D7' },
  },
  lead: { voice: 'marimba', gain: 0.32 },
  bass: { voice: 'upright', gain: 0.32, play: '1 . . 5 . . 8 .' },
  comp: { voice: 'organ', gain: 0.07, play: '. x x . . x x .' },
  drums: { bell: 'x . o . x . o .', conga: '. . . x . . x x', hat: 'o o o o o o o o' },
};

/** Gli ultimi 10 secondi: il cha cha si fa frenetico, come chi rifà i conti all'ultimo. */
export const finale = {
  bpm: 180, volume: 1.01, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'G Em Am C D7', lead: `
      D5 . B4 D5 . G5 . . B5 . G5 . | E5 . B4 E5 . G5 . . B5 . G5 . | E5 . C5 E5 . A5 . . C6 . A5 . |
      E5 . G5 C6 . G5 . . C6 . E6 . | F#5 . A5 . C6 . A5 . D6 D6 D6 .` },
  },
  lead: { voice: 'marimba', gain: 0.32 },
  bass: { voice: 'upright', gain: 0.32, play: '1 . . 5 . . 8 . . 5 . .' },
  comp: { voice: 'organ', gain: 0.07, play: '. x x . . x x . . x x .' },
  drums: { bell: 'x . o . x . o . x . o .', conga: '. . . x . . x x . o x x', hat: 'o o o o o o o o o o o o' },
};
