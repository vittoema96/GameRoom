/** La musichetta di Al Secondo: un inseguimento in punta di piedi, con le lancette che scandiscono il tempo. */
export const music = {
  bpm: 126, volume: 1.2, beats: 4, split: 2, form: 'ABACD',
  sections: {
    A: { chords: 'Am7 Am7 Dm7 E7', lead: 'A4 . C5 . E5 . D#5 E5 | . . C5 . A4 . . . | D5 . F5 . A5 . G#5 A5 | . . G#5 . E5 . . .' },
    B: { chords: 'F G Am7 E7', lead: 'C6 - A5 . F5 . A5 . | B5 - G5 . D5 . G5 . | A5 . E5 . C5 . E5 . | G#4 . B4 . E5 - - .' },
    C: { chords: 'F G E7 Am7', lead: 'C6 - A5 . F5 . A5 . | B5 - G5 . D5 . G5 . | G#5 . E5 . B4 . D5 . | C5 . A4 . A4 . . .' },
    D: { chords: 'Am7 Am7' },
  },
  lead: { voice: 'pizz', gain: 0.32 },
  bass: { voice: 'upright', gain: 0.32, play: '1 . 5 . 8 . 5 .' },
  comp: { voice: 'marimba', gain: 0.09, play: '. x . x . x . x' },
  drums: { clock: 'x . o . x . o .', wood: '. . x . . . x o', brush: '. . x . . . x .' },
};
