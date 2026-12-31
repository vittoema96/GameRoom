/** La musichetta di Carte Cattive: un tango da furfanti, col violino pizzicato e la fisarmonica che ridacchia sotto. */
export const music = {
  bpm: 116, volume: 1.31, beats: 4, split: 2, form: 'ABAC',
  sections: {
    A: { chords: 'Dm Dm A7 Dm', lead: 'D5 . . F5 E5 . D5 . | A5 . . G#5 A5 . F5 . | E5 . . G5 F5 . E5 . | D5 . A4 . D5 . . .' },
    B: { chords: 'Gm Dm A7 Dm', lead: 'Bb5 . . A5 G5 . D5 . | A5 . . F5 D5 . A4 . | C#5 . E5 . G5 . Bb5 . | A5 . F5 . D5 . . .' },
    C: { chords: 'Gm Dm E7 A7', lead: 'G5 . Bb5 . D6 - . . | F5 . A5 . D6 - . . | E5 . G#5 . B5 . D6 . | C#6 - . A5 G5 . E5 .' },
  },
  lead: { voice: 'pizz', gain: 0.4 },
  bass: { voice: 'upright', gain: 0.32, play: '1 . . 1 5 . 8 .' },
  comp: { voice: 'accordion', gain: 0.05, play: 'x . . x x . x .' },
  drums: { wood: 'x . . o x . o .', brush: '. . o . . . o o', kick: 'x . . . o . . .' },
};

/** Gli ultimi 10 secondi: il tango scappa, inseguito. */
export const finale = {
  bpm: 180, volume: 1.1, beats: 6, split: 2, form: 'A',
  sections: {
    A: { chords: 'Dm Gm Dm E7 A7', lead: `
      D5 . F5 E5 D5 . A5 . F5 E5 D5 . | G5 . Bb5 A5 G5 . D6 . Bb5 A5 G5 . | A5 . F5 A5 D6 . A5 . F5 A5 D6 . |
      B5 . G#5 B5 E6 . B5 . G#5 B5 E6 . | C#6 . A5 . C#6 . E6 . A5 A5 A5 .` },
  },
  lead: { voice: 'pizz', gain: 0.4 },
  bass: { voice: 'upright', gain: 0.32, play: '1 . . 1 5 . 8 . . 5 1 .' },
  comp: { voice: 'accordion', gain: 0.05, play: 'x . . x x . x . . x x .' },
  drums: { wood: 'x . o o x . o . x o x o', brush: '. . o . . . o . . . o .', kick: 'x . . . x . . . x . . .' },
};
