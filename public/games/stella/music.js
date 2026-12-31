/** La musichetta di Una Stella: la polka impettita di un cliente che vuole parlare col direttore. */
export const music = {
  bpm: 126, volume: 0.9, beats: 4, split: 2, form: 'ABCBD',
  sections: {
    A: { chords: 'Am Am E7 Am', lead: 'A4 . C5 . E5 E5 E5 . | F5 E5 D#5 E5 C5 . A4 . | G#4 . B4 . E5 E5 D5 . | C5 B4 C5 B4 A4 . . .' },
    B: { chords: 'Dm Am E7 Am', lead: 'F5 . F5 . D5 E5 F5 . | E5 . E5 . C5 D5 E5 . | D5 C5 B4 . G#4 . B4 . | A4 . E5 . A5 - . .' },
    C: { chords: 'C G F E7', lead: 'G5 . E5 . C5 . E5 G5 | F5 . D5 . B4 . D5 . | A5 G5 F5 . C5 . F5 . | E5 . G#5 . B5 - - .' },
    D: { chords: 'Am E7' },
  },
  lead: { voice: 'reed', gain: 0.2 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . . . 5 . . .' },
  comp: { voice: 'pizz', gain: 0.11, play: '. . x . . . x .' },
  drums: { wood: 'x . . . x . x .', hat: '. . o . . . o .' },
};

/** Gli ultimi 10 secondi: il cliente alza la voce. */
export const finale = {
  bpm: 144, volume: 0.9, beats: 4, split: 2, form: 'A',
  sections: {
    A: { chords: 'Am E7 Am Dm E7 Am', lead: `
      A4 C5 E5 E5 E5 . E5 . | G#4 B4 E5 E5 E5 . E5 . | A4 C5 E5 A5 A5 . G5 E5 |
      F5 F5 D5 F5 A5 . F5 . | E5 G#5 B5 G#5 E5 G#5 B5 . | A5 . A5 A5 C6 - - -` },
  },
  lead: { voice: 'reed', gain: 0.2 },
  bass: { voice: 'upright', gain: 0.34, play: '1 . 5 . 1 . 5 .' },
  comp: { voice: 'pizz', gain: 0.11, play: '. x . x . x . x' },
  drums: { wood: 'x . x . x . x x', hat: '. o . o . o . o' },
};
