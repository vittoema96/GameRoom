import { SIZE } from '../../sheet.js';
import { shuffle } from '../../random.js';

/**
 * Contenuti del gioco: li usano i bot, e riempiono i buchi di chi non consegna.
 * Corti, secchi e un po' assurdi: devono stare bene sotto qualsiasi disegno.
 */
export const SLOGANS = [
  'Esplodi', 'Meglio di niente', 'Scacco matto', 'Natura morta', 'Cristo dio', 'Vietato stirare', 'Nato stanco',
  'Fuori servizio', 'Zitto e balla', 'Non fatemi domande', 'Pessima idea', 'Rifallo', 'Panico', 'Troppo tardi',
  'Mangia la prova', 'Colpa tua', 'Non toccare', 'Ancora tu', 'Mai più', 'Fine primo tempo', 'Che schifo',
  'Bellissimo', 'Aiuto', 'Chiama mia madre', 'Ho ragione io', 'Era già rotto', 'Senza glutine', 'Peccato originale',
  'Punto e virgola', 'Caso chiuso', 'Scappa', 'Santo cielo', 'Porca miseria', 'Tutto sotto controllo',
  'Riposa in pace', 'Taglia unica', 'Vendesi', 'Ultimo avviso', 'Perdonami', 'Lo rifarei', 'Niente di personale',
  'Morto di fame', 'Ti vedo', 'Dolce far niente', 'Pace e bene', 'Brutta copia', 'Buona la prima', 'Carne debole',
  'Offerta speciale', 'Chi ti credi di essere', 'Uno di noi', 'Non è come sembra', 'Dio perdona, io no',
  'Torno subito', 'Vuoto a rendere', 'Prima o poi', 'Anche no', 'Amen', 'Bevi e taci', 'Mani in alto',
];

/** Tutti gli slogan del gioco, in ordine casuale. */
export const shuffledSlogans = rnd => shuffle([...SLOGANS], rnd);

const RED = 1;
const ORANGE = 2;
const YELLOW = 3;
const GREEN = 4;
const BLUE = 5;
const PINK = 6;

/** Ogni soggetto con i tessuti che gli stanno bene: solo chiari, su cui i contorni neri si leggono. */
const SUBJECTS = [
  [burningHouse, [0, 2, 7]], [scream, [0, 4, 7, 8]], [loveLetter, [0, 0, 4, 7]], [flyingPig, [0, 4, 7]], [bomb, [0, 7, 8]],
  [ghost, [2, 4, 7, 8]], [cat, [0, 2, 7]], [fish, [0, 2, 8]], [flower, [0, 4, 7]], [robot, [0, 4, 8]],
];

export const DOODLES = SUBJECTS.length;

/** Il disegno di un soggetto, da 0 a DOODLES-1: lo sceglie chi chiama, così può evitare i doppioni. */
export function doodle(rnd, subject) {
  const [draw, fabrics] = SUBJECTS[subject];
  const pen = new Pen(rnd);
  draw(pen);
  return { fabric: fabrics[rnd.int(fabrics.length)], strokes: pen.strokes };
}

function burningHouse(p) {
  for (const f of [[300, 330, 90], [500, 250, 130], [700, 330, 90]]) {
    flame(p, RED, f[0], f[1], f[2]);
    flame(p, ORANGE, f[0], f[1], Math.trunc(f[2] * 2 / 3));
    flame(p, YELLOW, f[0], f[1], Math.trunc(f[2] / 3));
  }
  p.line(0, 2, 250, 540, 250, 900, 750, 900, 750, 540);
  p.line(0, 2, 170, 550, 500, 330, 830, 550, 170, 550);
  p.line(0, 1, 440, 900, 440, 710, 560, 710, 560, 900);
  flame(p, ORANGE, 340, 700, 45);
  flame(p, ORANGE, 660, 700, 45);
  p.line(0, 1, 295, 610, 385, 610, 385, 700, 295, 700, 295, 610);
  p.line(0, 1, 615, 610, 705, 610, 705, 700, 615, 700, 615, 610);
}

/** Fiamma con la base in (x, y), larga due volte size e alta poco più del doppio. */
function flame(p, c, x, y, size) {
  const part = (n, d) => Math.trunc(size * n / d);
  p.line(c, 1, x - size, y, x - size, y - size, x - part(1, 2), y - part(2, 3), x, y - part(9, 5),
    x + part(1, 2), y - part(2, 3), x + size, y - size, x + size, y, x - size, y);
}

function scream(p) {
  p.ellipse(0, 2, 500, 470, 250, 330);
  p.ellipse(0, 1, 400, 370, 55, 65);
  p.ellipse(0, 1, 600, 370, 55, 65);
  p.ellipse(0, 1, 400, 375, 8, 8);
  p.ellipse(0, 1, 600, 375, 8, 8);
  p.line(0, 1, 320, 270, 430, 245);
  p.line(0, 1, 680, 270, 570, 245);
  p.fill(RED, 500, 620, 60, 95);
  p.ellipse(0, 1, 500, 620, 85, 120);
  for (let side = -1; side <= 1; side += 2) {
    p.line(0, 2, 500 + side * 330, 960, 500 + side * 330, 720, 500 + side * 225, 600, 500 + side * 215, 460);
    p.line(ORANGE, 1, 500 + side * 330, 330, 500 + side * 430, 290);
    p.line(ORANGE, 1, 500 + side * 330, 450, 500 + side * 450, 450);
    p.line(ORANGE, 1, 500 + side * 290, 200, 500 + side * 370, 120);
  }
}

/** La lettera I maiuscola con un cuore rosso sotto. */
function loveLetter(p) {
  for (let d = -24; d <= 24; d += 24) {
    p.line(0, 2, 350, 90 + d, 650, 90 + d);
    p.line(0, 2, 350, 410 + d, 650, 410 + d);
    p.line(0, 2, 500 + d, 90, 500 + d, 410);
  }
  for (let scale = 1; scale > 0.05; scale -= 0.13) p.heart(RED, 500, 730, 13 * scale);
}

function flyingPig(p) {
  p.ellipse(PINK, 1, 470, 550, 300, 190);
  p.ellipse(PINK, 1, 740, 500, 140, 130);
  p.line(PINK, 1, 660, 400, 660, 300, 740, 370);
  p.line(PINK, 1, 760, 370, 840, 310, 830, 410);
  p.ellipse(PINK, 1, 800, 530, 60, 45);
  p.ellipse(0, 1, 780, 530, 7, 12);
  p.ellipse(0, 1, 820, 530, 7, 12);
  p.ellipse(0, 1, 710, 460, 10, 10);
  p.ellipse(0, 1, 790, 450, 10, 10);
  for (const x of [300, 400, 540, 640]) p.line(PINK, 1, x, 720, x - 30, 840, x + 25, 840, x + 45, 715);
  p.line(BLUE, 2, 400, 520, 250, 190, 350, 230, 370, 110, 460, 200, 520, 130, 560, 260, 540, 510, 400, 520);
  p.arc(PINK, 1, 130, 500, 40, 40, 0, 1.6 * Math.PI);
  p.line(0, 1, 60, 900, 190, 870, 260, 905);
  p.line(0, 1, 740, 930, 850, 895, 930, 930);
}

function bomb(p) {
  p.ellipse(0, 2, 450, 600, 280, 280);
  p.line(0, 1, 590, 340, 650, 260, 740, 330, 680, 405);
  p.arc(0, 1, 780, 280, 90, 90, Math.PI, 1.75 * Math.PI);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    p.line(k % 2 === 0 ? RED : ORANGE, 1, Math.trunc(860 + 35 * Math.cos(a)), Math.trunc(190 + 35 * Math.sin(a)),
        Math.trunc(860 + 105 * Math.cos(a)), Math.trunc(190 + 105 * Math.sin(a)));
  }
  p.line(0, 1, 310, 520, 390, 560);
  p.line(0, 1, 590, 520, 510, 560);
  p.ellipse(0, 1, 370, 610, 12, 12);
  p.ellipse(0, 1, 530, 610, 12, 12);
  p.arc(0, 1, 450, 780, 90, 70, 1.15 * Math.PI, 1.85 * Math.PI);
}

function ghost(p) {
  p.arc(0, 2, 500, 400, 270, 290, Math.PI, 2 * Math.PI);
  p.line(0, 2, 230, 400, 230, 820, 320, 740, 410, 820, 500, 740, 590, 820, 680, 740, 770, 820, 770, 400);
  p.ellipse(0, 1, 410, 380, 35, 55);
  p.ellipse(0, 1, 590, 380, 35, 55);
  p.ellipse(0, 1, 500, 540, 50, 60);
  for (const x of [390, 610]) {
    p.line(0, 1, x, 800, x, 890);
    p.line(RED, 1, x - 30, 890, x + 80, 890, x + 80, 940, x - 30, 940, x - 30, 890);
  }
}

function cat(p) {
  const c = p.color();
  p.ellipse(c, 2, 500, 560, 290, 260);
  p.line(c, 2, 260, 410, 270, 170, 410, 315);
  p.line(c, 2, 740, 410, 730, 170, 590, 315);
  p.ellipse(0, 2, 400, 520, 22, 40);
  p.ellipse(0, 2, 600, 520, 22, 40);
  p.line(0, 1, 470, 620, 530, 620, 500, 655, 470, 620);
  for (let y = 600; y <= 680; y += 40) {
    p.line(0, 0, 340, y, 120, y - 20);
    p.line(0, 0, 660, y, 880, y - 20);
  }
}

function fish(p) {
  const c = p.color();
  p.ellipse(c, 2, 440, 500, 300, 190);
  p.line(c, 2, 730, 500, 910, 340, 910, 660, 730, 500);
  p.ellipse(0, 2, 290, 440, 25, 25);
  p.arc(0, 1, 420, 500, 60, 150, -1.2, 1.2);
  for (let y = 330; y >= 90; y -= 110) p.ellipse(p.color(), 1, 130, y, 35, 35);
}

function flower(p) {
  const c = p.rnd.coin() ? RED : BLUE;
  for (let k = 0; k < 7; k++) {
    const a = k * 2 * Math.PI / 7;
    p.ellipse(c, 2, 500 + 165 * Math.cos(a), 340 + 165 * Math.sin(a), 80, 80);
  }
  p.ellipse(0, 2, 500, 340, 75, 75);
  p.line(GREEN, 2, 500, 590, 490, 940);
  p.line(GREEN, 2, 495, 800, 640, 700, 495, 850);
}

function robot(p) {
  const c = p.color();
  p.line(c, 2, 260, 260, 740, 260, 740, 640, 260, 640, 260, 260);
  p.line(c, 2, 340, 640, 340, 880, 660, 880, 660, 640);
  p.line(0, 2, 500, 260, 500, 130);
  p.ellipse(p.color(), 2, 500, 100, 35, 35);
  p.ellipse(0, 2, 390, 400, 45, 45);
  p.ellipse(0, 2, 610, 400, 45, 45);
  p.line(0, 2, 360, 550, 420, 520, 480, 560, 540, 520, 600, 560, 640, 530);
  p.line(c, 2, 340, 730, 170, 640);
  p.line(c, 2, 660, 730, 830, 640);
}

/** Traccia forme con un leggero tremolio. */
class Pen {
  constructor(rnd) {
    this.rnd = rnd;
    this.strokes = [];
  }

  /** Un colore che si legge su tutti i tessuti usati qui. */
  color() {
    return [RED, ORANGE, GREEN, BLUE][this.rnd.int(4)];
  }

  /** Ellisse piena. */
  fill(color, cx, cy, rx, ry) {
    for (let k = 1; k > 0; k -= 0.2) this.ellipse(color, 2, cx, cy, rx * k, ry * k);
  }

  heart(color, cx, cy, scale) {
    const steps = 36;
    const out = [];
    for (let k = 0; k <= steps; k++) {
      const a = 2 * Math.PI * k / steps;
      out.push(this.#shake(cx + scale * 16 * Math.sin(a) ** 3, 2));
      out.push(this.#shake(cy - scale * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), 2));
    }
    this.strokes.push({ c: color, w: 2, p: out });
  }

  #shake(v, amount) {
    return Math.trunc(Math.max(0, Math.min(SIZE, v + this.rnd.jitter(amount))));
  }

  line(color, width, ...points) {
    // Punti intermedi: il client arrotonda le curve tra punti lontani e gli spigoli si perderebbero.
    const steps = 10;
    const out = [points[0], points[1]];
    for (let k = 2; k < points.length; k += 2) {
      for (let s = 1; s <= steps; s++) {
        out.push(this.#shake(points[k - 2] + (points[k] - points[k - 2]) * s / steps, 3));
        out.push(this.#shake(points[k - 1] + (points[k + 1] - points[k - 1]) * s / steps, 3));
      }
    }
    this.strokes.push({ c: color, w: width, p: out });
  }

  ellipse(color, width, cx, cy, rx, ry) {
    this.arc(color, width, cx, cy, rx, ry, 0, 2 * Math.PI);
  }

  arc(color, width, cx, cy, rx, ry, from, to) {
    const steps = 28;
    const out = [];
    for (let k = 0; k <= steps; k++) {
      const a = from + (to - from) * k / steps;
      out.push(this.#shake(cx + rx * Math.cos(a), 4), this.#shake(cy + ry * Math.sin(a), 4));
    }
    this.strokes.push({ c: color, w: width, p: out });
  }
}
