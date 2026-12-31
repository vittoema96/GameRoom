/**
 * Pomodori e reazioni: figure ed effetti, disegnati su un canvas senza librerie. Qui non si tocca la pagina: la mette in moto throws.js.
 * u è l'unità di misura, 1 su un telefono largo 390.
 */
const INK = '#17130f',
  TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const out = t => 1 - (1 - clamp(t)) ** 3;
/** Arriva un po' oltre e torna indietro. */
const back = t => {
  const k = clamp(t) - 1;
  return 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
};
const whoosh = noise => noise(0, 0.45, 900, 0.12, 'bandpass');
const splash = (tone, noise, at = 0.45) => {
  noise(at, 0.28, 700, 1.6);
  tone(at, 0.2, 190, 50, 1);
};

function goo(c, path, fill, u = 1, w = 7) {
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = w * u;
  c.stroke(path);
  c.fillStyle = fill;
  c.fill(path);
}
function ell(c, x, y, rx, ry, fill, w = 0, rot = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (w) goo(c, p, fill, 1, w);
  else {
    c.fillStyle = fill;
    c.fill(p);
  }
}
function word(c, text, x, y, size, rot = 0, fill = '#fffdf7') {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.font = `${size}px "Bowlby One","Arial Black",sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = size * 0.24;
  c.strokeText(text, 0, 0);
  c.fillStyle = fill;
  c.fillText(text, 0, 0);
  c.restore();
}
/** Una parola da fumetto che scoppia all'impatto. */
function pow(c, t, text, x, y, u, fill) {
  if (t < 0 || t > 0.75) return;
  c.save();
  c.globalAlpha *= clamp((0.75 - t) / 0.2);
  word(c, text, x, y, 58 * u * back(t / 0.18), -0.12, fill);
  c.restore();
}
/** Uno schizzo con le sue colate: nasce una volta, path(t) ne dà la forma. */
function splat(x, y, r, { drips = 6, len = 200, drops = 9 } = {}) {
  const n = 18,
    radii = Array.from({ length: n }, (_, k) => r * (k % 2 ? rand(0.6, 0.78) : rand(0.88, 1.2)));
  const dots = Array.from({ length: drops }, () => ({ a: rand(0, TAU), d: r * rand(1.25, 1.8), r: r * rand(0.05, 0.14) }));
  const runs = Array.from({ length: drips }, (_, k) => ({
    x: x + r * (-0.68 + (1.36 * (k + rand(0.2, 0.8))) / drips),
    w: r * rand(0.07, 0.13),
    len: len * rand(0.35, 1),
    wait: rand(0.1, 0.7),
    time: rand(2, 3.4),
  }));
  return {
    x,
    y,
    r,
    path(t) {
      const p = new Path2D(),
        s = back(t / 0.16),
        at = k => {
          const a = ((k % n) / n) * TAU,
            q = radii[k % n] * s;
          return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.92];
        };
      for (let k = 0; k < n; k++) {
        const a = at(k),
          b = at(k + 1),
          m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (!k) {
          const z = at(n - 1);
          p.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2);
        }
        p.quadraticCurveTo(a[0], a[1], m[0], m[1]);
      }
      p.closePath();
      const f = out(t / 0.2);
      for (const d of dots) {
        const X = x + Math.cos(d.a) * d.d * f,
          Y = y + Math.sin(d.a) * d.d * f;
        p.moveTo(X + d.r, Y);
        p.arc(X, Y, d.r, 0, TAU);
      }
      for (const d of runs) {
        const g = out((t - d.wait) / d.time);
        if (g <= 0) continue;
        const a = y + r * 0.2,
          b = y + r * 0.55 + d.len * g;
        p.moveTo(d.x - d.w * 1.3, a);
        p.lineTo(d.x + d.w * 1.3, a);
        p.lineTo(d.x + d.w * 0.75, b);
        p.lineTo(d.x - d.w * 0.75, b);
        p.closePath();
        p.moveTo(d.x + d.w * 1.15, b);
        p.arc(d.x, b, d.w * 1.15, 0, TAU);
      }
      return p;
    },
  };
}
function shine(c, s, u) {
  c.strokeStyle = '#ffffffb0';
  c.lineWidth = 7 * u;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(s.x, s.y, s.r * 0.5, 3.5, 4.4);
  c.stroke();
}
/** L'oggetto che arriva verso il vetro: piccolo e lontano, poi grande. */
const F = 0.45;
function fly(c, t, x, y, W, H, size, sprite, spin = 5) {
  if (t >= F) return;
  const k = t / F,
    e = k * k;
  c.save();
  c.translate(W * 0.5 + (x - W * 0.5) * k, H * 0.8 + (y - H * 0.8) * k - Math.sin(k * Math.PI) * H * 0.22);
  c.rotate((1 - k) * spin);
  const s = (size / 50) * (0.12 + 0.88 * e);
  c.scale(s, s);
  sprite(c);
  c.restore();
}

// ------------------------------------------------------------------ figure, in un quadrato da -50 a 50

const S = {
  tomato(c) {
    ell(c, 0, 4, 43, 38, '#e5322d', 6);
    ell(c, -18, -9, 10, 6, '#ff9a8c', 0, -0.6);
    const p = new Path2D();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU - 1.57,
        r = k % 2 ? 8 : 27;
      p[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -26 + Math.sin(a) * r * 0.6);
    }
    p.closePath();
    goo(c, p, '#3f9d4a', 1, 5);
  },
  egg(c) {
    const p = new Path2D();
    p.moveTo(0, -44);
    p.bezierCurveTo(26, -44, 38, 0, 36, 14);
    p.bezierCurveTo(34, 52, -34, 52, -36, 14);
    p.bezierCurveTo(-38, 0, -26, -44, 0, -44);
    goo(c, p, '#ffe9cf', 1, 6);
    ell(c, -13, -14, 6, 11, '#fff', 0, 0.4);
  },
  fried(c) {
    const p = new Path2D();
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * TAU,
        r = k % 2 ? 36 : 46;
      p[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 0.9);
    }
    goo(c, p, '#fff', 1, 8);
    ell(c, 0, 2, 18, 18, '#ffc21f', 5);
  },
  pie(c) {
    const p = new Path2D();
    p.moveTo(-44, 8);
    p.lineTo(44, 8);
    p.lineTo(32, 36);
    p.lineTo(-32, 36);
    p.closePath();
    goo(c, p, '#d9903d', 1, 6);
    const q = new Path2D();
    for (const [x, y, r] of [
      [-28, 0, 16],
      [0, -6, 20],
      [28, 0, 16],
      [0, -22, 13],
    ]) {
      q.moveTo(x + r, y);
      q.arc(x, y, r, 0, TAU);
    }
    goo(c, q, '#fff6ea', 1, 6);
    ell(c, 0, -36, 8, 8, '#dc2b27', 5);
  },
  tin(c) {
    ell(c, 0, 0, 46, 46, '#b9bfc6', 5);
    ell(c, 0, 0, 34, 34, '#d6dbe0', 3);
    ell(c, -14, -14, 8, 5, '#fff', 0, -0.7);
  },
  pigeon(c, flap = 0) {
    const p = new Path2D();
    p.ellipse(-4, 8, 30, 17, -0.15, 0, TAU);
    goo(c, p, '#8d97a8', 1, 6);
    const t = new Path2D('M-28 8 L-48 0 L-46 16 Z');
    goo(c, t, '#6f798a', 1, 5);
    ell(c, 25, -12, 13, 12, '#6f8a94', 6);
    ell(c, 19, -1, 10, 8, '#7b9e8f');
    const b = new Path2D('M37 -13 L49 -8 L37 -5 Z');
    goo(c, b, '#f2a33a', 1, 4);
    ell(c, 28, -14, 5, 5, '#fff');
    ell(c, 29.5, -14, 2.5, 2.5, INK);
    c.save();
    c.translate(-4, 2);
    c.scale(1, Math.cos(flap) || 0.05);
    const w = new Path2D('M-12 0 C-26 -38 -6 -46 2 -42 C12 -30 16 -10 12 2 Z');
    goo(c, w, '#a9b3c2', 1, 5);
    c.restore();
  },
  fly(c, buzz = 0) {
    c.strokeStyle = INK;
    c.lineWidth = 3.5;
    c.lineCap = 'round';
    c.beginPath();
    for (const s of [-1, 1])
      for (const y of [-12, 0, 12]) {
        const j = Math.sin(buzz + y) * 3;
        c.moveTo(0, y);
        c.lineTo(s * 24, y - 5 + j);
        c.lineTo(s * 32, y + 5 + j);
      }
    c.stroke();
    ell(c, 0, 8, 14, 24, '#3a3a44', 4);
    ell(c, 0, -18, 12, 10, '#3a3a44', 4);
    const o = 0.35 + Math.sin(buzz * 3) * 0.1;
    for (const s of [-1, 1]) {
      ell(c, s * 8, -22, 6, 7, '#d3322d', 2);
      ell(c, s * 15, 14, 9, 26, '#cfeaf8c0', 2.5, -s * o);
    }
  },
  paw(c) {
    const p = new Path2D();
    for (const [x, y, r] of [
      [0, 8, 30],
      [-26, -16, 14],
      [-9, -28, 14],
      [10, -28, 14],
      [27, -15, 14],
    ]) {
      p.moveTo(x + r, y);
      p.arc(x, y, r, 0, TAU);
    }
    goo(c, p, '#f3a049', 1, 7);
    ell(c, 0, 12, 15, 12, '#ff9fb0');
    for (const [x, y] of [
      [-26, -17],
      [-9, -29],
      [10, -29],
      [27, -16],
    ])
      ell(c, x, y, 6, 7, '#ff9fb0');
  },
  fart(c) {
    const p = new Path2D();
    for (const [x, y, r] of [
      [-22, 10, 20],
      [6, 14, 24],
      [26, 2, 16],
      [-8, -14, 22],
      [16, -16, 16],
    ]) {
      p.moveTo(x + r, y);
      p.arc(x, y, r, 0, TAU);
    }
    goo(c, p, '#a9cf4a', 1, 7);
    c.strokeStyle = '#5f8420';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(-6, 0, 10, 1, 5);
    c.stroke();
    c.beginPath();
    c.arc(16, 6, 7, 2, 6);
    c.stroke();
  },
  rock(c) {
    goo(c, new Path2D('M-40 14 L-30 -22 L-4 -38 L28 -28 L42 4 L28 32 L-18 36 Z'), '#9a958c', 1, 6);
    c.fillStyle = '#c4bfb5';
    c.fill(new Path2D('M-26 -18 L-4 -32 L20 -24 L-6 -8 Z'));
  },
  hand(c) {
    const p = new Path2D();
    for (const [a, b, x, y, r] of [
      [-16, 10, -22, -26, 8],
      [-5, 8, -8, -36, 8],
      [6, 8, 7, -36, 8],
      [15, 12, 21, -26, 8],
      [-14, 22, -34, 6, 8],
      [0, 20, 0, 20, 21],
    ]) {
      const n = Math.atan2(y - b, x - a);
      p.moveTo(x + Math.cos(n + 1.57) * r, y + Math.sin(n + 1.57) * r);
      p.arc(x, y, r, n + 1.57, n - 1.57, true);
      p.lineTo(a + Math.cos(n - 1.57) * r, b + Math.sin(n - 1.57) * r);
      p.arc(a, b, r, n - 1.57, n + 1.57, true);
      p.closePath();
    }
    goo(c, p, '#fffdf7', 1, 8);
    goo(c, new Path2D('M-20 38 H20 V48 H-20 Z'), '#dc2b27', 1, 5);
  },
  clap(c) {
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 14, 4);
      c.scale(-s * 0.78, 0.78);
      c.rotate(0.28);
      S.hand(c);
      c.restore();
    }
  },
  laugh(c) {
    ell(c, 0, 0, 42, 42, '#ffd23f', 6);
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.lineCap = c.lineJoin = 'round';
    c.stroke(new Path2D('M-28 -16 L-14 -9 L-28 -2 M28 -16 L14 -9 L28 -2'));
    const p = new Path2D('M-24 8 H24 C22 40 -22 40 -24 8 Z');
    goo(c, p, '#8c1d1a', 1, 5);
    ell(c, 0, 25, 11, 6, '#ff8b8b');
    for (const s of [-1, 1]) ell(c, s * 38, 4, 7, 11, '#6cc8f5', 4, s * 0.5);
  },
  boo(c) {
    c.save();
    c.rotate(Math.PI);
    c.translate(0, -2);
    const p = new Path2D('M-22 -2 L-6 -8 L0 -42 C14 -44 16 -26 12 -10 L34 -10 C42 -8 40 30 30 34 L-22 34 Z');
    goo(c, p, '#ffcf9f', 1, 7);
    goo(c, new Path2D('M-42 -6 H-22 V38 H-42 Z'), '#5b46b8', 1, 6);
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.stroke(new Path2D('M18 4 H37 M18 18 H36'));
    c.restore();
  },
  lips(c, print) {
    const up = new Path2D('M-46 0 C-30 -14 -18 -32 -8 -28 Q0 -22 8 -28 C18 -32 30 -14 46 0 C24 -5 -24 -5 -46 0 Z'),
      lo = new Path2D('M-44 6 C-24 2 24 2 44 6 C28 38 -28 38 -44 6 Z');
    if (print) {
      c.fillStyle = '#e0245e';
      c.fill(up);
      c.fill(lo);
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let k = -36; k <= 36; k += 8) {
        c.moveTo(k, -26);
        c.lineTo(k * 0.86, -4);
        c.moveTo(k * 0.86, 8);
        c.lineTo(k, 34);
      }
      c.stroke();
      c.restore();
    } else {
      const m = new Path2D('M-46 0 C-20 -8 20 -8 46 0 C20 12 -20 12 -46 0 Z');
      goo(c, m, '#6e0f2c', 1, 6);
      goo(c, up, '#ee2f6b', 1, 6);
      goo(c, lo, '#ee2f6b', 1, 6);
      ell(c, -12, 20, 9, 4, '#ff9dbb', 0, -0.1);
    }
  },
};

// ------------------------------------------------------------------ effetti

const spot = (W, H) => [W * rand(0.38, 0.62), H * rand(0.3, 0.44)];
const seeds = (c, s, u, list) => {
  for (const [a, d] of list) ell(c, s.x + Math.cos(a) * d * s.r, s.y + Math.sin(a) * d * s.r, 4 * u, 7 * u, '#ffd98a', 0, a);
};
const someSeeds = n => Array.from({ length: n }, () => [rand(0, TAU), rand(0.15, 0.65)]);
/**
 * Un effetto per ogni oggetto di src/throws.js. line completa la frase dopo il nome di chi lancia. dur sono i secondi, alpha l'opacità, sempre sotto 1:
 * lo schermo si deve vedere anche sotto. Con wipe si pulisce passandoci il dito. make(larghezza, altezza, unità) prepara il caso e restituisce
 * draw(contesto, secondi, dito, fermo); still è l'istante da mostrare a chi ha chiesto meno movimento.
 */
export const EFFECTS = [
  {
    id: 'pomodoro',
    name: 'Pomodoro',
    icon: S.tomato,
    dur: 5.5,
    alpha: 0.8,
    wipe: 1,
    still: 2.5,
    line: 'ti ha tirato un pomodoro',
    sound(tone, noise) {
      whoosh(noise);
      splash(tone, noise);
    },
    make(W, H, u) {
      const [x, y] = spot(W, H),
        s = splat(x, y, 100 * u, { drips: 7, len: H * 0.5 }),
        z = someSeeds(9);
      return (c, t) => {
        fly(c, t, x, y, W, H, 95 * u, S.tomato);
        const q = t - F;
        if (q < 0) return;
        goo(c, s.path(q), '#e5322d', u);
        if (q > 0.12) {
          ell(c, x + 8 * u, y + 6 * u, 44 * u, 36 * u, '#c81f1f');
          seeds(c, s, u, z);
          shine(c, s, u);
        }
        pow(c, q, 'SPLAT!', x, y - 20 * u, u, '#ffd23f');
      };
    },
  },
  {
    id: 'uovo',
    name: 'Uovo',
    icon: S.fried,
    dur: 5.5,
    alpha: 0.8,
    wipe: 1,
    still: 2.2,
    line: 'ti ha tirato un uovo',
    sound(tone, noise) {
      whoosh(noise);
      noise(0.45, 0.08, 3500, 1.5, 'highpass');
      splash(tone, noise, 0.5);
    },
    make(W, H, u) {
      const [x, y] = spot(W, H),
        s = splat(x, y, 92 * u, { drips: 5, len: H * 0.3, drops: 5 });
      return (c, t) => {
        fly(c, t, x, y, W, H, 90 * u, S.egg);
        const q = t - F;
        if (q < 0) return;
        goo(c, s.path(q), '#ffffff', u);
        const g = out((q - 0.5) / 6) * H * 0.55,
          r = 32 * u;
        for (const [a, b, z] of [
          [-62, -30, 0.4],
          [56, -44, 2.2],
          [48, 40, 4],
        ]) {
          c.save();
          c.translate(x + a * u, y + b * u + g * 0.25);
          c.rotate(z);
          c.scale(u, u);
          goo(c, new Path2D('M-16 6 L-10 -10 L6 -14 L16 2 L8 0 L3 9 L-5 3 Z'), '#ffe0bd', 1, 4);
          c.restore();
        }
        const j = Math.sin(q * 9) * Math.exp(-q) * 0.25;
        ell(c, x, y + g, r * (1 + j), r * (1.05 - j), '#ffc21f', 6 * u);
        ell(c, x - 10 * u, y + g - 11 * u, 8 * u, 5 * u, '#fff', 0, -0.6);
        pow(c, q, 'CRACK!', x, y - 90 * u, u, '#ffd23f');
      };
    },
  },
  {
    id: 'torta',
    name: 'Torta',
    icon: S.pie,
    dur: 5.5,
    alpha: 0.75,
    wipe: 1,
    still: 2,
    line: 'ti ha tirato una torta in faccia',
    sound(tone, noise) {
      whoosh(noise);
      splash(tone, noise);
      noise(0.5, 0.5, 400, 1.5);
    },
    make(W, H, u) {
      const x = W / 2,
        y = H * 0.42,
        s = splat(x, y, 142 * u, { drips: 7, len: H * 0.4, drops: 12 });
      return (c, t) => {
        fly(c, t, x, y, W, H, 150 * u, S.tin, 2);
        const q = t - F;
        if (q < 0) return;
        goo(c, s.path(q), '#fff3e2', u);
        c.strokeStyle = '#e9cfae';
        c.lineWidth = 7 * u;
        c.lineCap = 'round';
        for (const [a, b, r] of [
          [-50, -40, 24],
          [46, -20, 30],
          [-20, 46, 26],
        ]) {
          c.beginPath();
          c.arc(x + a * u, y + b * u, r * u, 1, 4.6);
          c.stroke();
        }
        const g = out((q - 1) / 5) * H * 0.4;
        ell(c, x + 20 * u, y - 50 * u + g, 17 * u, 17 * u, '#dc2b27', 6 * u);
        ell(c, x + 14 * u, y - 56 * u + g, 5 * u, 3 * u, '#fff');
        if (q < 1.1) {
          const d = clamp((q - 0.25) / 0.8);
          c.save();
          c.translate(x, y + d * d * H * 0.95);
          c.rotate(d * 1.2);
          c.scale(3 * u, 3 * u);
          S.tin(c);
          c.restore();
        }
        pow(c, q - 0.3, 'SPAF!', x, y - 20 * u, u * 1.2, '#ff9fc0');
      };
    },
  },
  {
    id: 'piccione',
    name: 'Piccione',
    icon: c => S.pigeon(c, 0.1),
    dur: 5.5,
    alpha: 0.8,
    wipe: 1,
    still: 3,
    line: 'ti ha mandato un piccione',
    sound(tone, noise) {
      for (let k = 0; k < 8; k++) noise(k * 0.2, 0.08, 1100, 0.5, 'bandpass');
      tone(0.2, 0.25, 420, 330, 0.35);
      tone(0.5, 0.3, 420, 320, 0.35);
      tone(1, 0.35, 1200, 300, 0.25, 'sine');
      splash(tone, noise, 1.4);
    },
    make(W, H, u) {
      const x = W * rand(0.35, 0.65),
        y = H * rand(0.42, 0.58),
        top = H * 0.14,
        s = splat(x, y, 50 * u, { drips: 4, len: H * 0.25, drops: 8 });
      return (c, t) => {
        const at = 0.95,
          hit = 1.4,
          px = x + (t - at) * W * 0.75;
        if (t > hit) {
          const q = t - hit;
          goo(c, s.path(q), '#f7f5ea', u);
          if (q > 0.1) {
            ell(c, x + 4 * u, y + 2 * u, 20 * u, 14 * u, '#8b9a62');
            ell(c, x - 12 * u, y - 9 * u, 6 * u, 4 * u, '#5d6a3c');
          }
          pow(c, q, 'CIAK!', x, y - 60 * u, u * 0.8, '#fffdf7');
        } else if (t > at) {
          const k = (t - at) / (hit - at);
          ell(c, x, top + (y - top) * k * k, 9 * u, 14 * u, '#f7f5ea', 5 * u);
        }
        if (px < W + 90 * u) {
          c.save();
          c.translate(px, top + Math.sin(t * 9) * 7 * u);
          c.scale(1.25 * u, 1.25 * u);
          S.pigeon(c, t * 16);
          c.restore();
        }
      };
    },
  },
  {
    id: 'mosca',
    name: 'Mosca',
    icon: c => S.fly(c, 0),
    dur: 9,
    alpha: 0.8,
    still: 3,
    line: 'ti ha mandato una mosca',
    sound(tone, noise) {
      for (let k = 0; k < 5; k++) tone(k * 0.28, 0.28, 190 + (k % 2) * 35, 215, 0.16, 'sawtooth');
    },
    make(W, H, u) {
      let x = -30,
        y = H * 0.3,
        a = 1.57,
        g = [W * 0.4, H * 0.4],
        wait = 0,
        last = 0,
        fast = 0;
      return (c, t, touch, still) => {
        const d = Math.min(0.05, t - last);
        last = t;
        if (still) {
          x = W * 0.75;
          y = H * 0.3;
        }
        if (touch && Math.hypot(touch[0] - x, touch[1] - y) < 75 * u) {
          g = [clamp(W - touch[0] + rand(-60, 60), 40, W - 40), clamp(H - touch[1] + rand(-60, 60), 40, H - 40)];
          wait = 0;
          fast = 0.6;
        }
        if (t > 8 && g[0] < W + 50) {
          g = [W + 80, -60];
          fast = 2;
          wait = 0;
        }
        fast -= d;
        wait -= d;
        const dx = g[0] - x,
          dy = g[1] - y,
          l = Math.hypot(dx, dy);
        if (wait <= 0 && l > 6) {
          const v = Math.min(l, (fast > 0 ? 620 : 120) * u * d);
          x += (dx / l) * v;
          y += (dy / l) * v;
          a = Math.atan2(dy, dx);
        } else if (wait <= 0) {
          wait = rand(0.2, 1);
          g = [rand(0.12, 0.88) * W, rand(0.12, 0.88) * H];
        }
        c.save();
        c.translate(x, y);
        c.rotate(a + 1.57);
        const z = (fast > 0 ? 0.85 : 0.62) * u;
        c.scale(z, z);
        S.fly(c, wait > 0 ? 0 : t * 30);
        c.restore();
      };
    },
  },
  {
    id: 'gatto',
    name: 'Gatto',
    icon: S.paw,
    dur: 4.8,
    alpha: 0.75,
    wipe: 1,
    still: 2.6,
    line: 'ti ha mandato il gatto',
    sound(tone, noise) {
      tone(0, 0.35, 520, 820, 0.35, 'sawtooth');
      tone(0.3, 0.35, 820, 480, 0.3, 'sawtooth');
      noise(0.62, 0.25, 3000, 1, 'highpass');
      noise(1.3, 0.25, 3000, 1, 'highpass');
    },
    make(W, H, u) {
      const cuts = [
          [W * 0.62, H * 0.2],
          [W * 0.36, H * 0.42],
        ],
        L = H * 0.26;
      return (c, t) => {
        const T = [0.6, 1.28];
        cuts.forEach(([x, y], n) => {
          const g = out((t - T[n]) / 0.26);
          if (g <= 0) return;
          for (let k = 0; k < 4; k++) {
            const X = x + (k - 1.5) * 21 * u,
              l = L * (k % 3 ? 1 : 0.8) * g,
              p = new Path2D();
            p.moveTo(X, y);
            p.quadraticCurveTo(X - 20 * u + 6 * u, y + l / 2, X - 34 * u, y + l);
            p.quadraticCurveTo(X - 20 * u - 7 * u, y + l / 2, X, y);
            goo(c, p, '#fffdf7', u, 5);
          }
        });
        const K = [
          [0, W + 90 * u, H * 0.1],
          [0.5, cuts[0][0], cuts[0][1]],
          [0.6, cuts[0][0], cuts[0][1]],
          [0.86, cuts[0][0] - 34 * u, cuts[0][1] + L],
          [1.2, cuts[1][0], cuts[1][1]],
          [1.28, cuts[1][0], cuts[1][1]],
          [1.54, cuts[1][0] - 34 * u, cuts[1][1] + L],
          [1.75, cuts[1][0] - 30 * u, cuts[1][1] + L],
          [2.2, W + 140 * u, H * 0.5],
        ];
        if (t >= 2.2) return;
        const i = K.findIndex(k => k[0] > t),
          A = K[i - 1],
          B = K[i],
          e = clamp((t - A[0]) / (B[0] - A[0])),
          s = e * e * (3 - 2 * e),
          x = A[1] + (B[1] - A[1]) * s,
          y = A[2] + (B[2] - A[2]) * s,
          bx = W + 150 * u,
          by = y + H * 0.16;
        c.lineCap = 'round';
        for (const [w, f] of [
          [88, INK],
          [74, '#f3a049'],
        ]) {
          c.strokeStyle = f;
          c.lineWidth = w * u;
          c.beginPath();
          c.moveTo(x + 10 * u, y + 10 * u);
          c.lineTo(bx, by);
          c.stroke();
        }
        c.strokeStyle = '#cf7626';
        c.lineWidth = 11 * u;
        const n = Math.atan2(by - y, bx - x);
        for (let k = 1; k < 6; k++) {
          const X = x + Math.cos(n) * (50 + k * 42) * u,
            Y = y + Math.sin(n) * (50 + k * 42) * u;
          c.beginPath();
          c.moveTo(X + Math.sin(n) * 30 * u, Y - Math.cos(n) * 30 * u);
          c.lineTo(X + Math.sin(n) * 6 * u, Y - Math.cos(n) * 6 * u);
          c.stroke();
        }
        c.save();
        c.translate(x, y);
        c.rotate(n - 1.35);
        c.scale(1.45 * u, 1.45 * u);
        S.paw(c);
        c.restore();
      };
    },
  },
  {
    id: 'puzzetta',
    name: 'Puzzetta',
    icon: S.fart,
    dur: 5,
    alpha: 0.6,
    wipe: 1,
    still: 1.8,
    line: 'ti ha mandato una puzzetta',
    sound(tone, noise) {
      for (let k = 0; k < 11; k++) tone(k * 0.07, 0.075, rand(75, 125), rand(60, 90), 0.9, 'sawtooth');
    },
    make(W, H, u) {
      const puffs = Array.from({ length: 17 }, (_, k) => ({
        x: rand(-0.42, 0.42) * W,
        y: rand(0.12, 0.78) * H,
        r: rand(38, 70) * u,
        at: k * 0.05,
        f: rand(0, 6),
      }));
      return (c, t) => {
        const p = new Path2D();
        for (const b of puffs) {
          const g = out((t - b.at) / 1.5),
            die = clamp((5 - b.at * 1.2 - t) / 1.6);
          const r = b.r * g * die;
          if (r < 2) continue;
          const x = W / 2 + b.x * g + Math.sin(t * 1.5 + b.f) * 12 * u,
            y = H + 20 - b.y * g - t * 9 * u;
          p.moveTo(x + r, y);
          p.arc(x, y, r, 0, TAU);
        }
        goo(c, p, '#a9cf4a', u);
        c.strokeStyle = '#5f8420';
        c.lineWidth = 5 * u;
        c.lineCap = 'round';
        for (const b of puffs.slice(0, 8)) {
          const g = out((t - b.at) / 1.5);
          if (g < 0.7 || t > 3.6) continue;
          c.beginPath();
          c.arc(W / 2 + b.x * g + Math.sin(t * 1.5 + b.f) * 12 * u, H + 20 - b.y * g - t * 9 * u, b.r * 0.45, b.f, b.f + 3.6);
          c.stroke();
        }
        pow(c, t / 1.6, 'PROOOT!', W / 2, H * 0.7, u, '#e6f7a6');
      };
    },
  },
  {
    id: 'sasso',
    name: 'Sasso',
    icon: S.rock,
    dur: 4.5,
    alpha: 0.8,
    wipe: 0,
    still: 2,
    line: 'ti ha tirato un sasso',
    sound(tone, noise) {
      whoosh(noise);
      noise(0.45, 0.5, 2500, 1.8, 'highpass');
      tone(0.45, 0.12, 300, 80, 1);
    },
    make(W, H, u) {
      const [x, y] = spot(W, H),
        rays = Array.from({ length: 13 }, (_, k) => {
          const a = ((k + rand(0.1, 0.7)) / 13) * TAU,
            l = rand(110, 300) * u,
            pts = [[0, 0]];
          for (let s = 1; s <= 4; s++) pts.push([(Math.cos(a + rand(-0.13, 0.13)) * l * s) / 4, (Math.sin(a + rand(-0.13, 0.13)) * l * s) / 4]);
          return pts;
        });
      return (c, t) => {
        const q = t - F;
        if (q >= 0) {
          const g = out(q / 0.12),
            p = new Path2D();
          for (const r of rays) r.forEach(([a, b], k) => p[k ? 'lineTo' : 'moveTo'](x + a * g, y + b * g));
          for (const ring of [1, 2])
            rays.forEach((r, k) => {
              const n = rays[(k + 1) % 13];
              if ((k + ring) % 4) {
                p.moveTo(x + r[ring][0] * g, y + r[ring][1] * g);
                p.lineTo(x + n[ring][0] * g, y + n[ring][1] * g);
              }
            });
          c.lineJoin = 'round';
          c.strokeStyle = INK;
          c.lineWidth = 5.5 * u;
          c.stroke(p);
          c.strokeStyle = '#fff';
          c.lineWidth = 2.4 * u;
          c.stroke(p);
          if (q < 0.9) {
            c.save();
            c.translate(x + q * 60 * u, y + (q * q * 1.5 - q * 0.25) * H);
            c.rotate(q * 4);
            c.scale(1.5 * u, 1.5 * u);
            S.rock(c);
            c.restore();
          }
          pow(c, q, 'CRASH!', x, y - 30 * u, u, '#8fd3f4');
        }
        fly(c, t, x, y, W, H, 80 * u, S.rock);
      };
    },
  },
  {
    id: 'applauso',
    name: 'Applauso',
    icon: S.clap,
    dur: 3.2,
    alpha: 0.7,
    still: 1,
    line: 'ti applaude',
    sound(tone, noise) {
      for (let k = 0; k < 26; k++) noise(k * 0.09 + rand(0, 0.05), 0.07, 1500, 0.9, 'bandpass');
    },
    make(W, H, u) {
      const pairs = [0.16, 0.5, 0.84].map((a, k) => ({ x: W * a, h: k === 1 ? 0.76 : 0.86, f: k * 0.9 })),
        bits = Array.from({ length: 46 }, () => ({
          x: rand(0, W),
          v: rand(0.5, 1),
          f: rand(0, 6),
          at: rand(0, 0.8),
          c: ['#dc2b27', '#1f50cc', '#ffd23f', '#ff9fc0', '#fffdf7'][(Math.random() * 5) | 0],
        }));
      return (c, t) => {
        for (const b of bits) {
          const q = t - b.at;
          if (q < 0) continue;
          c.save();
          c.translate(b.x + Math.sin(q * 4 + b.f) * 16 * u, -20 + q * b.v * H * 0.55);
          c.rotate(q * 5 + b.f);
          c.scale(1, Math.cos(q * 7 + b.f));
          c.fillStyle = b.c;
          c.fillRect(-6 * u, -9 * u, 12 * u, 18 * u);
          c.restore();
        }
        const rise = back(t / 0.35) * clamp((3 - t) / 0.3);
        for (const p of pairs) {
          const o = Math.abs(Math.sin(t * 13 + p.f));
          for (const s of [-1, 1]) {
            c.save();
            c.translate(p.x + s * (13 + o * 20) * u, H + 70 * u - (H * (1 - p.h) + 70 * u) * rise);
            c.scale(-s * 1.05 * u, 1.05 * u);
            c.rotate(0.12 + o * 0.35);
            S.hand(c);
            c.restore();
          }
        }
      };
    },
  },
  {
    id: 'risata',
    name: 'Risata',
    icon: S.laugh,
    dur: 3.2,
    alpha: 0.7,
    still: 1.4,
    line: 'ride di te',
    sound(tone, noise) {
      [0, 0.16, 0.32, 0.48, 0.72, 0.88, 1.04, 1.2].forEach((a, k) => tone(a, 0.12, 520 - (k % 4) * 45, 380 - (k % 4) * 40, 0.7, 'square'));
    },
    make(W, H, u) {
      const b = Array.from({ length: 9 }, (_, k) => ({
        x: W * (0.12 + (0.76 * ((k * 4) % 9)) / 8),
        at: k * 0.13,
        z: rand(0.6, 1.05),
        f: rand(0, 6),
        t: k % 2,
      }));
      return (c, t) => {
        for (const o of b) {
          const q = (t - o.at) / 2;
          if (q < 0 || q > 1) continue;
          const x = o.x + Math.sin(q * 9 + o.f) * 14 * u,
            y = H * (1.05 - q * 1.05);
          if (o.t) word(c, 'AH!', x, y, 38 * u * o.z * back(q * 6), Math.sin(q * 22) * 0.2, '#ffd23f');
          else {
            c.save();
            c.translate(x, y);
            c.rotate(Math.sin(q * 22) * 0.25);
            const z = 0.8 * u * o.z * back(q * 6);
            c.scale(z, z);
            S.laugh(c);
            c.restore();
          }
        }
      };
    },
  },
  {
    id: 'buu',
    name: 'Buu',
    icon: S.boo,
    dur: 2.8,
    alpha: 0.65,
    still: 1,
    line: 'ti fischia',
    sound(tone, noise) {
      tone(0, 1.3, 190, 120, 0.8, 'sawtooth');
      tone(0.05, 1.3, 150, 95, 0.7, 'sawtooth');
    },
    make(W, H, u) {
      return (c, t) => {
        const g = back(t / 0.35),
          away = clamp((t - 2.3) / 0.5) ** 2 * H;
        c.save();
        c.translate(0, away);
        [...'BUUU!'].forEach((l, k) =>
          word(
            c,
            l,
            W / 2 + (k - 2) * 58 * u,
            H * 0.26 * back((t - k * 0.07) / 0.35) - 60 * u * (1 - clamp((t - k * 0.07) / 0.35)) + Math.sin(t * 9 + k) * 8 * u,
            64 * u,
            Math.sin(t * 7 + k) * 0.1,
            '#b8a5ff',
          ),
        );
        c.translate(W / 2, H * 0.62);
        c.rotate(Math.sin(t * 8) * 0.1);
        c.scale(2.4 * u * g, 2.4 * u * g);
        S.boo(c);
        c.restore();
      };
    },
  },
  {
    id: 'bacio',
    name: 'Bacio',
    icon: c => S.lips(c),
    dur: 3.8,
    alpha: 0.75,
    wipe: 1,
    still: 1.8,
    line: 'ti manda un bacio',
    sound(tone, noise) {
      noise(0.42, 0.05, 2500, 1, 'bandpass');
      tone(0.45, 0.1, 500, 1500, 0.7, 'sine');
    },
    make(W, H, u) {
      const [x, y] = spot(W, H),
        z = rand(-0.35, 0.35);
      return (c, t) => {
        const q = t - F;
        if (q > 0.12) {
          c.save();
          c.translate(x, y);
          c.rotate(z);
          c.scale(2 * u, 2 * u);
          S.lips(c, true);
          c.restore();
        }
        if (q < 0.45) {
          const k = q < 0 ? out((t + 0.05) / F) : 1 - clamp((q - 0.12) / 0.33);
          c.save();
          c.globalAlpha *= q < 0.12 ? 1 : k;
          c.translate(x, y + (1 - k) * H * 0.3 * (q < 0));
          c.rotate(z);
          const s = 2.1 * u * (q < 0.12 ? k : 1 + (1 - k) * 0.5);
          c.scale(s, s * (q > -0.05 && q < 0.12 ? 0.88 : 1));
          S.lips(c);
          c.restore();
        }
        pow(c, q - 0.1, 'SMACK!', x, y - 95 * u, u * 0.9, '#ff9fc0');
      };
    },
  },
];
