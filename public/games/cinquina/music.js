/** La musichetta di Cinquina: una tarantella da tombola in famiglia, con la fisarmonica dello zio. */
export const music = {
  bpm: 126, volume: 1.2, beats: 2, split: 3, form: 'ABACBD',
  sections: {
    A: { chords: 'Am Am Dm Am E7 E7 Am Am', lead: `
      E5 D#5 E5 C5 - A4 | E5 D#5 E5 C5 - A4 | F5 E5 F5 D5 - A4 | E5 - C5 A4 - . | B4 C5 D5 E5 - D5 | G#4 A4 B4 D5 - B4 | C5 B4 A4 E5 - C5 | A4 - - . . .` },
    B: { chords: 'C G7 C C F Dm E7 E7', lead: `
      G5 - G5 E5 F5 G5 | F5 - F5 D5 E5 F5 | E5 - E5 C5 D5 E5 | G5 - E5 C5 - . | A5 - A5 F5 G5 A5 | F5 - D5 A4 - D5 | E5 F5 E5 D5 C5 B4 | E5 - - . . .` },
    C: { chords: 'Am Dm G7 C F Dm E7 Am', lead: `
      A5 - E5 C5 - E5 | F5 - A5 D5 - F5 | G5 - D5 B4 - D5 | E5 - G5 C5 - E5 | F5 - C5 A4 - C5 | D5 - F5 A4 - D5 | G#5 - E5 B4 - D5 | C5 - A4 A4 - .` },
    D: { chords: 'Am E7 Am E7' },
  },
  lead: { voice: 'accordion', gain: 0.15 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . . 5 . .' },
  comp: { voice: 'pizz', gain: 0.1, play: '. x x . x x' },
  drums: { hat: 'x o o x o o', wood: '. . . x . o' },
};

/** Gli ultimi 10 secondi: la tarantella scappa di mano. */
export const finale = {
  bpm: 144, volume: 1.2, beats: 2, split: 3, form: 'A',
  sections: {
    A: { chords: 'Am Am Dm Dm E7 E7 Am Am Dm Am E7 Am', lead: `
      A5 G#5 A5 E5 - C5 | A5 G#5 A5 E5 - C5 | A5 G5 F5 D5 E5 F5 | A5 - F5 D5 - . | G#5 F5 E5 B4 C5 D5 | G#5 - E5 B4 - . |
      A5 B5 C6 B5 A5 G5 | E5 - A5 C6 - A5 | D6 C6 B5 A5 G5 F5 | E5 F5 E5 C5 D5 E5 | G#5 A5 B5 D6 C6 B5 | A5 - A5 C6 - -` },
  },
  lead: { voice: 'accordion', gain: 0.15 },
  bass: { voice: 'upright', gain: 0.36, play: '1 . 5 8 . 5' },
  comp: { voice: 'pizz', gain: 0.1, play: '. x x . x x' },
  drums: { hat: 'x o x x o x', wood: 'x . . x . .', conga: '. . o . o o' },
};
