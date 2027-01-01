/**
 * La tavolozza di Sfumature, uguale sul server e sui telefoni: 30 righe da 16 colori, dal più chiaro al più scuro. Una casella è il suo
 * numero, da sinistra a destra e dall'alto in basso. I conti sono in OKLab, dove la distanza tra due colori somiglia a quella che si vede.
 */
export const COLUMNS = 16;
/** La tinta di ogni riga in gradi, tutto il giro. Sono più fitte dove l'occhio vede più differenza, così tra una riga e l'altra il salto è uguale. */
const HUES = [5, 19, 31, 42, 55, 72, 88, 102, 117, 128, 137, 144, 151, 162, 178, 197, 216, 234, 249, 259, 264, 272, 283, 295, 305, 315, 324, 332, 341, 353];
export const ROWS = HUES.length;
const LIGHTEST = 0.93;
const DARKEST = 0.32;

/** Da OKLab a rosso, verde e blu lineari, da 0 a 1 se lo schermo sa mostrarli. */
function linear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const polar = (L, chroma, hue) => [L, chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)];
const visible = lab => linear(lab).every(v => v >= -0.0005 && v <= 1.0005);

/** La saturazione più alta che uno schermo qualsiasi sa mostrare, appena sotto il limite. */
function vivid(L, hue) {
  let low = 0;
  let high = 0.37;
  for (let k = 0; k < 18; k++) {
    const middle = (low + high) / 2;
    if (visible(polar(L, middle, hue))) low = middle; else high = middle;
  }
  return low * 0.97;
}

function channel(value) {
  const v = Math.min(1, Math.max(0, value));
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
}

const LABS = Array.from({ length: ROWS * COLUMNS }, (_, cell) => {
  const hue = HUES[Math.floor(cell / COLUMNS)];
  const L = LIGHTEST - ((LIGHTEST - DARKEST) * (cell % COLUMNS)) / (COLUMNS - 1);
  return polar(L, vivid(L, hue), hue);
});

export const CELLS = LABS.length;
/** I colori come li vuole il CSS. */
export const COLORS = LABS.map(lab => `rgb(${linear(lab).map(channel).join(', ')})`);

const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Quanto sono diversi due colori: 0 se è la stessa casella, circa 0,045 tra due vicine. */
export const apart = (a, b) => gap(LABS[a], LABS[b]);
/** Da questa differenza in poi non si prendono punti. */
export const TOO_FAR = 0.22;
/** Quanto è vicino, da 1 per la casella esatta a 0. */
export const closeness = (a, b) => Math.max(0, 1 - apart(a, b) / TOO_FAR);

/** La casella più simile a un colore scritto come #rrggbb. */
export function nearest(hex) {
  const [r, g, b] = [1, 3, 5].map(at => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lab = [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
  return LABS.reduce((best, other, cell) => (gap(other, lab) < gap(LABS[best], lab) ? cell : best), 0);
}
