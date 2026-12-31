/**
 * La ruota: gli spicchi in ordine, in senso orario dall'alto e tutti larghi uguale. Il giro è diviso in parti intere, SIZE per
 * spicchio, così le probabilità sono esatte. value è il moltiplicatore, null la bancarotta.
 */
const SIZE = 200;

/** La bancarotta sta tra due ×3, e due spicchi vicini non sono mai uguali. */
const ORDER = [null, 3, 0, 2, 0.5, 2, 1, 2, 0.25, 3, 0, 2, 0.5, 1, 2, 0.5, 2, 1, 0, 2, 0.25, 1, 0.5, 3];

export const SLICES = ORDER.map((value, k) => ({ value, start: k * SIZE, size: SIZE }));
export const TURN = ORDER.length * SIZE;

/** I posti attorno alla ruota: uno per segnalino, a distanze uguali. */
export const SLOTS = 40;

/** Lo spicchio che si ferma davanti a un posto, dopo che la ruota ha girato di turn parti in senso orario. */
export function sliceAt(slot, turn) {
  const at = (((slot * TURN) / SLOTS - turn) % TURN + TURN) % TURN;
  return SLICES.findIndex(s => at < s.start + s.size);
}
