/** La musichetta di Falso d'Autore: un valzer di fisarmonica da pittori di strada. */
export const music = {
  bpm: 152, volume: 1.36, beats: 3, split: 2, form: 'ABAC',
  sections: {
    A: { chords: 'Am Am Dm Dm E7 E7 Am Am', lead: `
      E5 - - - C5 - | A4 - B4 - C5 - | D5 - - - F5 - | A5 - - - - - | G#5 - - - E5 - | D5 - C5 - B4 - | C5 - - - E5 - | A4 - - - . .` },
    B: { chords: 'C C G7 G7 F Dm E7 E7', lead: `
      G5 - - - E5 - | C5 - D5 - E5 - | F5 - - - D5 - | B4 - - - - - | A4 - C5 - F5 - | A5 - G5 - F5 - | E5 - F5 - E5 - | D5 - B4 - G#4 -` },
    C: { chords: 'Am Dm E7 Am' },
  },
  lead: { voice: 'accordion', gain: 0.17 },
  bass: { voice: 'upright', gain: 0.38, play: '1 . . . . .' },
  comp: { voice: 'accordion', gain: 0.05, play: '. . x . x .' },
  drums: { brush: '. . x . x .', kick: 'o . . . . .' },
};

/** Gli ultimi 10 secondi: il valzer gira sempre più in fretta. */
export const finale = {
  bpm: 180, volume: 1.40, beats: 3, split: 2, form: 'A',
  sections: {
    A: { chords: 'Am Am Dm Dm E7 E7 F Dm E7 E7', lead: `
      E5 - C5 - E5 - | A5 - - - E5 - | D5 - F5 - A5 - | D6 - - - A5 - | G#5 - E5 - G#5 - | B5 - - - G#5 - | A5 - C6 - A5 - | F5 - A5 - D6 - |
      E5 F5 G#5 A5 B5 C6 | D6 - B5 - E6 -` },
  },
  lead: { voice: 'accordion', gain: 0.17 },
  bass: { voice: 'upright', gain: 0.38, play: '1 . . . . .' },
  comp: { voice: 'accordion', gain: 0.05, play: '. . x . x .' },
  drums: { brush: '. o x o x o', kick: 'x . . . . .' },
};
