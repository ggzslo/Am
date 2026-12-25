// Erzeugt sämtliche Oberflächentexturen des Spiels prozedural und legt sie
// GPU-komprimiert (KTX2/UASTC, auf der Quest 2 als ASTC 4x4) unter public/assets/tex ab.
// Aufruf: node tools/assets/texturen.mjs [name ...]   (ohne Namen: alle)
import { createCanvas } from '@napi-rs/canvas';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp';
import fs from 'node:fs';
import { mulberry, hash2, perlin, fbm, ridge, worley, clamp, lerp, smooth } from '../../src/core/noise.js';
import { BAU_EBENEN, BODEN_EBENEN, LAUB } from '../../src/gfx/layers.js';

const N = 512;
const AUS = new URL('../../public/assets/tex/', import.meta.url).pathname;
const VORSCHAU = new URL('../../.cache/vorschau/', import.meta.url).pathname;
fs.mkdirSync(AUS, { recursive: true }); fs.mkdirSync(VORSCHAU, { recursive: true });

const feld = (fn) => { const f = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f[y * N + x] = fn(x / N, y / N, x, y); return f; };
const wolke = (per, oct, seed) => feld((u, v) => fbm(u * per, v * per, oct, seed, per));
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const korn = (x, y, s) => hash2(x, y, s) - 0.5;

function pixel(fn) {
  const d = new Uint8ClampedArray(N * N * 4);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const p = fn(x / N, y / N, x, y, i);
    d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = p[2]; d[i * 4 + 3] = p[3] ?? 255;
  }
  return d;
}
// Zeichnet auf eine kachelbare Leinwand: jede Form wird an den Rändern wiederholt
function leinwand(grund, zeichne, groesse = N) {
  const c = createCanvas(groesse, groesse), g = c.getContext('2d');
  g.fillStyle = grund; g.fillRect(0, 0, groesse, groesse);
  const wrap = (x, y, r, fn) => {
    for (const ox of [-groesse, 0, groesse]) for (const oy of [-groesse, 0, groesse]) {
      if (x + ox + r < 0 || x + ox - r > groesse || y + oy + r < 0 || y + oy - r > groesse) continue;
      g.save(); g.translate(x + ox, y + oy); fn(g); g.restore();
    }
  };
  zeichne(g, wrap);
  return g.getImageData(0, 0, groesse, groesse).data;
}
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

const T = {
  beton() {
    const a = wolke(3, 5, 1), b = wolke(12, 4, 2), r = feld((u, v) => ridge(u * 3, v * 3, 4, 5, 3));
    return pixel((u, v, x, y, i) => {
      const w = worley(u * 40, v * 40, 3, 40);
      const pore = w[0] < 0.16 && w[2] > 0.72 ? -34 : 0;
      const riss = smooth(0.955, 0.985, r[i]) * -48;
      const k = 148 + a[i] * 34 + b[i] * 22 + korn(x, y, 1) * 16 + pore + riss;
      return [k + 3, k, k - 7, 70 + b[i] * 60];
    });
  },
  estrich() {
    const a = wolke(2, 5, 11), b = wolke(9, 4, 12), o = wolke(4, 3, 14);
    const kr = feld((u, v) => ridge(u * 2 + 0.3 * perlin(u * 6, v * 6, 4, 6), v * 14, 2, 8, 0));
    return pixel((u, v, x, y, i) => {
      const oel = smooth(0.28, 0.5, o[i]);
      const k = 132 + a[i] * 26 + b[i] * 12 + korn(x, y, 2) * 8;
      const c = mix3([k, k, k - 3], [52, 48, 44], oel * 0.75);
      const abrieb = smooth(0.3, 0.7, b[i] + a[i]) * 14;
      return [c[0] + abrieb, c[1] + abrieb, c[2] + abrieb, 120 + oel * 110 - abrieb * 3 + b[i] * 40];
    });
  },
  asphalt() {
    const a = wolke(3, 4, 21), r = feld((u, v) => ridge(u * 2, v * 2, 5, 23, 2));
    return pixel((u, v, x, y, i) => {
      const w = worley(u * 90, v * 90, 22, 90);
      const stein = (1 - smooth(0.2, 0.55, w[0])) * (w[2] * 46);
      const riss = smooth(0.965, 0.99, r[i]) * -40;
      const k = 62 + stein + a[i] * 20 + korn(x, y, 3) * 12 + riss;
      return [k + 1, k, k - 1, 60 + stein];
    });
  },
  bretter() {
    const f = wolke(4, 4, 31), P = 8;
    return pixel((u, v, x, y, i) => {
      const p = Math.floor(u * P), pu = u * P - p, h = hash2(p, 0, 33);
      const maser = fbm(u * 64, v * 3 + h * 9, 4, 34 + p, 0);
      const ringe = Math.sin((pu * 5 + fbm(pu * 2, v * 2 + h * 7, 2, 35 + p) * 3.4) * 6.28) * 0.5;
      const ast = worley(pu * 1 + p * 3.7, v * 2.2 + h * 5, 36);
      const astk = ast[2] > 0.55 ? 1 - smooth(0.04, 0.13, ast[0]) : 0;
      const fuge = Math.min(pu, 1 - pu) * N / P;
      let c = mix3([139, 112, 84], [120, 111, 100], 0.4 + f[i] * 0.8);
      c = c.map((k) => k * (0.8 + h * 0.36) + maser * 34 + ringe * 9 + korn(x, y, 5) * 8);
      c = mix3(c, [58, 40, 26], astk * 0.85);
      const s = fuge < 1.6 ? 0.22 : fuge < 3.4 ? 0.72 : 1;
      return [c[0] * s, c[1] * s, c[2] * s, 60 + maser * 40];
    });
  },
  holzhell() {
    const f = wolke(3, 4, 41), P = 5;
    return pixel((u, v, x, y, i) => {
      const zeile = Math.floor(v * P), h0 = hash2(zeile, 1, 42), pv = v * P - zeile;
      const maser = fbm(u * 4 + h0 * 9, v * 90, 3, 43 + zeile, 0);
      const welle = Math.sin((pv * 3 + fbm(u * 3, pv * 2, 3, 44 + zeile, 3) * 2.6) * 6.28);
      let c = mix3([188, 150, 103], [164, 124, 80], 0.5 + f[i] * 0.9);
      c = c.map((k) => k * (0.9 + h0 * 0.18) + maser * 22 + welle * 5 + korn(x, y, 6) * 6);
      const kr = smooth(0.62, 0.8, fbm(u * 5 + 4, v * 40, 3, 47, 0) + 0.25) * -26;
      const fuge = Math.min(pv, 1 - pv) * N / P < 1.2 ? 0.55 : 1;
      return [(c[0] + kr) * fuge, (c[1] + kr) * fuge, (c[2] + kr) * fuge, 90 + maser * 60];
    });
  },
  wellblech() {
    const f = wolke(3, 5, 51), g = wolke(10, 4, 52), W = 12;
    const lauf = feld((u, v) => fbm(u * 24, v * 2, 4, 53, 0));
    return pixel((u, v, x, y, i) => {
      const s = Math.sin(u * W * 6.283), li = Math.cos(u * W * 6.283);
      let k = 188 + li * 38 + s * 16 + g[i] * 12 + korn(x, y, 7) * 6;
      const naht = v < 0.012 ? 0.62 : v < 0.02 ? 1.12 : 1;
      let c = [k, k, k - 2];
      const ro = smooth(0.34, 0.7, f[i] * 0.8 + lauf[i] * 0.5 + (v < 0.1 ? (0.1 - v) * 2 : 0));
      const rc = mix3([128, 74, 38], [88, 48, 28], 0.5 + g[i]);
      c = mix3(c, rc.map((q) => q * (0.72 + li * 0.24)), ro * 0.75);
      // Schrauben
      const sx = ((u * W) % 2) / 2 - 0.37, sy = v - 0.045;
      if (Math.hypot(sx / W * 2, sy) < 0.007) c = [92, 90, 86];
      return [c[0] * naht, c[1] * naht, c[2] * naht, 190 * (1 - ro) + 20];
    });
  },
  rost() {
    const a = wolke(4, 6, 61), b = wolke(13, 5, 62), r = wolke(30, 3, 63);
    return pixel((u, v, x, y, i) => {
      let c = mix3([120, 62, 30], [74, 42, 30], clamp(0.5 + a[i] * 1.6));
      c = mix3(c, [172, 96, 44], smooth(0.12, 0.5, b[i]) * 0.8);
      c = mix3(c, [98, 96, 94], smooth(0.3, 0.52, a[i] - b[i] * 0.5) * 0.8);
      const k = r[i] * 26 + korn(x, y, 8) * 22;
      return [c[0] + k, c[1] + k * 0.8, c[2] + k * 0.7, 40 + smooth(0.3, 0.52, a[i] - b[i] * 0.5) * 120];
    });
  },
  stahl() {
    const a = wolke(3, 4, 71);
    const st = feld((u, v, x, y) => fbm(u * 3, v * 200, 3, 72, 0) * 0.7 + (hash2(0, y, 73) - 0.5) * 0.7);
    return pixel((u, v, x, y, i) => {
      const kr = ridge(u * 2 + 5, v * 9 + u * 3, 2, 74, 0) > 0.985 ? 22 : 0;
      const k = 178 + st[i] * 40 + a[i] * 18 + kr + korn(x, y, 9) * 5;
      return [k - 1, k, k + 3, 200 + st[i] * 50 - a[i] * 40];
    });
  },
  lack() {
    const a = wolke(3, 5, 81), b = wolke(16, 4, 82);
    return pixel((u, v, x, y, i) => {
      const kr = smooth(0.978, 0.992, ridge(u * 3, v * 3 + u * 2, 3, 83, 0)) * 26;
      const ab = smooth(0.4, 0.5, b[i] * 0.75 + a[i] * 0.55);
      const k = 224 + a[i] * 14 - kr + korn(x, y, 10) * 4;
      const c = mix3([k, k, k], [112, 104, 98], ab * 0.9);
      return [c[0], c[1], c[2], 225 - kr * 3 - ab * 170 + a[i] * 30];
    });
  },
  ziegel() {
    const R = 16, C = 6, f = wolke(4, 5, 91), g = wolke(20, 3, 92);
    return pixel((u, v, x, y, i) => {
      const r = Math.floor(v * R), uu = (u + (r % 2) * (0.5 / C)) % 1, c0 = Math.floor(uu * C);
      const pu = (uu * C - c0) * (N / C), pv = (v * R - r) * (N / R);
      const rand = Math.min(pu, N / C - pu, pv, N / R - pv) + g[i] * 1.6;
      const h = hash2(c0, r, 93);
      let c = mix3([146, 78, 58], [108, 60, 50], h);
      c = c.map((k) => k * (0.86 + hash2(c0, r, 94) * 0.24) + g[i] * 26 + f[i] * 18 + korn(x, y, 11) * 12);
      const m = 1 - smooth(1.6, 3.2, rand), mo = 150 + g[i] * 26 + f[i] * 20;
      return [...mix3(c, [mo, mo - 6, mo - 14], m), 40];
    });
  },
  putz() {
    const a = wolke(2, 5, 101), b = wolke(26, 3, 102), l = feld((u, v) => fbm(u * 18, v * 2, 4, 103, 0));
    return pixel((u, v, x, y, i) => {
      const k = 214 + a[i] * 22 + b[i] * 18 + korn(x, y, 12) * 8 - smooth(0.2, 0.6, l[i] + a[i] * 0.4) * 34;
      return [k, k - 4, k - 13, 30];
    });
  },
  dachziegel() {
    const R = 8, C = 8, f = wolke(4, 5, 111), m = wolke(7, 4, 112);
    return pixel((u, v, x, y, i) => {
      v = 1 - v - 1e-6; const r = Math.floor(v * R), c0 = Math.floor(u * C), pu = u * C - c0, pv = v * R - r;
      const rund = Math.sin(pu * 3.14159), h = hash2(c0, r, 113);
      let k = 0.52 + rund * 0.4 + (pv > 0.92 ? -0.38 : pv < 0.12 ? 0.12 : 0) + h * 0.16;
      let c = [150 * k + f[i] * 14, 78 * k + f[i] * 10, 58 * k + f[i] * 8];
      c = mix3(c, [84, 92, 60], smooth(0.22, 0.5, m[i]) * 0.55);
      return [c[0] + korn(x, y, 13) * 10, c[1] + korn(x, y, 13) * 10, c[2] + korn(x, y, 13) * 8, 70 * rund];
    });
  },
  gummi() {
    return pixel((u, v, x, y) => {
      const w = worley(u * 60, v * 60, 121, 60), k = 190 + w[0] * 60 + korn(x, y, 14) * 18;
      return [k, k, k, 120 - w[0] * 60];
    });
  },
  fels() {
    const a = feld((u, v) => ridge(u * 4, v * 4, 6, 131, 4)), b = wolke(6, 6, 132), s = feld((u, v) => perlin(u * 3 + fbm(u * 4, v * 4, 3, 134, 4) * 1.4, v * 16, 133, 0));
    return pixel((u, v, x, y, i) => {
      const riss = smooth(0.62, 0.86, a[i]);
      let k = 128 + b[i] * 46 + s[i] * 16 - riss * 54 + korn(x, y, 15) * 16;
      let c = [k + 2, k, k - 5];
      c = mix3(c, [104, 108, 82], smooth(0.2, 0.55, b[(i + 9000) % (N * N)]) * 0.35);
      return [...c, 128 + b[i] * 90 - riss * 80];
    });
  },
  plane() {
    const a = feld((u, v) => ridge(u * 3, v * 2, 3, 141, 0)), b = wolke(4, 4, 142);
    return pixel((u, v, x, y, i) => {
      const web = ((x + y) % 4 < 2 ? 9 : -9) + ((x - y + 4096) % 4 < 2 ? 5 : -5);
      const k = 188 + web + a[i] * 34 - 20 + b[i] * 26;
      return [k, k, k - 4, 30];
    });
  },
  rinde() {
    const a = feld((u, v) => ridge(u * 8 + fbm(u * 4, v * 4, 3, 152, 4) * 0.9, v * 2, 4, 151, 0)), b = wolke(5, 5, 153);
    return pixel((u, v, x, y, i) => {
      const k = clamp(a[i] * 1.25);
      let c = mix3([44, 34, 27], [138, 116, 94], 1 - k * 0.9);
      c = mix3(c, [104, 112, 78], smooth(0.18, 0.5, b[i]) * 0.4);
      const g = korn(x, y, 16) * 18; return [c[0] + g, c[1] + g, c[2] + g, 20];
    });
  },
  gitter() {
    const f = wolke(5, 4, 161);
    return pixel((u, v, x, y, i) => {
      const G = 8, gx = Math.floor(u * G), gy = Math.floor(v * G), pu = u * G - gx - 0.5, pv = v * G - gy - 0.5;
      const s = (gx + gy) % 2 ? 1 : -1, d = (pu * s + pv) * 0.707, q = (pu - pv * s * 1) * 0.707;
      const e = Math.hypot(d * 2.4, ((pu * -s + pv) * 0.707) * 7.5);
      const erh = 1 - smooth(0.75, 0.98, e), kante = smooth(0.7, 0.85, e) * (1 - smooth(0.92, 1.12, e));
      const k = 138 + f[i] * 34 + erh * 34 - kante * (d + q > 0 ? 58 : -26) + korn(x, y, 17) * 9;
      return [k, k + 1, k + 3, 110 + erh * 130 + f[i] * 40];
    });
  },
  fenster() {
    const f = wolke(3, 5, 171);
    return pixel((u, v, x, y, i) => {
      const pu = (u * 2) % 1, pv = (v * 2) % 1, r = Math.min(pu, 1 - pu, pv, 1 - pv), au = Math.min(u, 1 - u, v, 1 - v);
      if (r < 0.035 || au < 0.03) { const k = 70 + f[i] * 16 + (r > 0.028 && r < 0.035 ? -24 : 0); return [k, k + 2, k + 3, 60]; }
      const st = smooth(0.1, 0.6, f[i]) * 26 + (1 - smooth(0.035, 0.12, r)) * 18;
      return [40 + st + v * 8, 50 + st + v * 9, 56 + st + v * 9, 240 - st * 4];
    });
  },
  carbon() {
    return pixel((u, v, x, y) => {
      const G = 16, gx = Math.floor(u * G * 2), gy = Math.floor(v * G * 2);
      const t = ((gx + gy) % 4 + 4) % 4 < 2, pu = (u * G * 2) % 1, pv = (v * G * 2) % 1;
      const k = (t ? 58 + Math.sin(pu * 3.14) * 44 : 34 + Math.sin(pv * 3.14) * 28) + korn(x, y, 18) * 8;
      return [k, k + 1, k + 3, t ? 230 : 150];
    });
  },
  glatt() { const f = wolke(6, 4, 191); return pixel((u, v, x, y, i) => { const k = 236 + f[i] * 10 + korn(x, y, 19) * 5; return [k, k, k, 200 + f[i] * 40]; }); },
  fell() {
    return leinwand('#a8a8a8', (g, wrap) => {
      const r = mulberry(201);
      for (let i = 0; i < 9000; i++) { const x = r() * N, y = r() * N, l = 14 + r() * 26, k = 120 + r() * 135, a = 1.45 + (r() - 0.5) * 0.7;
        wrap(x, y, 44, (q) => { q.strokeStyle = rgb([k, k, k], 0.6); q.lineWidth = 1 + r() * 1.2; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(a) * l * 0.5 + 4, Math.sin(a) * l * 0.5, Math.cos(a) * l, Math.sin(a) * l); q.stroke(); }); }
    });
  },
  pflaster() {
    const f = wolke(5, 5, 211), g = wolke(22, 3, 212);
    return pixel((u, v, x, y, i) => {
      const w = worley(u * 12, v * 12, 213, 12), r = w[1] - w[0];
      const fu = 1 - smooth(0.05, 0.14, r + g[i] * 0.05), k = 108 + w[2] * 50 + g[i] * 30 + f[i] * 18 + smooth(0.1, 0.5, r) * 18;
      return [...mix3([k + 2, k, k - 5], [72, 66, 54], fu), 80 * (1 - fu)];
    });
  },
  reet() {
    return leinwand('#6b5a41', (g, wrap) => {
      const r = mulberry(221);
      for (let i = 0; i < 7000; i++) { const x = r() * N, y = r() * N, l = 20 + r() * 50, k = 0.55 + r() * 0.75;
        wrap(x, y, 72, (q) => { q.strokeStyle = rgb([150 * k, 128 * k, 92 * k], 0.8); q.lineWidth = 0.8 + r() * 1.3; q.beginPath(); q.moveTo(0, 0); q.lineTo((r() - 0.5) * 6, l); q.stroke(); }); }
    });
  },
  tarn() {
    const f = wolke(5, 4, 231), g = wolke(7, 4, 232), h = wolke(9, 3, 233);
    return pixel((u, v, x, y, i) => {
      let c = [92, 98, 66];
      if (f[i] > 0.08) c = [58, 68, 44]; if (g[i] > 0.16) c = [116, 100, 70]; if (h[i] > 0.22) c = [38, 40, 34];
      const netz = (x % 16 < 2 || y % 16 < 2) ? 0.7 : 1, k = korn(x, y, 20) * 14;
      return [c[0] * netz + k, c[1] * netz + k, c[2] * netz + k, 20];
    });
  }
};

function streu(seed, grund, n, farbe, form) {
  return leinwand(grund, (g, wrap) => { const r = mulberry(seed); for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N; wrap(x, y, 40, form(r, i / n)); } });
}
const halm = (r, t, farben, lmin, lmax, b) => {
  const f = farben[(r() * farben.length) | 0], k = 0.55 + t * 0.55 + r() * 0.2, l = lmin + r() * (lmax - lmin), a = r() * 6.283, kr = (r() - 0.5) * l * 0.6, w = b * (0.6 + r() * 0.8);
  return (q) => { q.rotate(a); q.strokeStyle = rgb(f.map((c) => c * k), 0.92); q.lineWidth = w; q.lineCap = 'round'; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(l * 0.5, kr, l, 0); q.stroke(); };
};
const mitHoehe = (d, fn) => { for (let i = 0; i < N * N; i++) d[i * 4 + 3] = fn ? fn(i) : clamp((d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3 * 1.6, 0, 255); return d; };
const toene = (d, f, st, farbe) => { for (let i = 0; i < N * N; i++) { const t = clamp(f[i] * st); for (let k = 0; k < 3; k++) d[i * 4 + k] = lerp(d[i * 4 + k], farbe[k], t); } return d; };

const G = {
  gras() {
    const d = streu(301, '#2e3320', 15000, 0, (r, t) => halm(r, t, [[100, 110, 62], [86, 98, 54], [118, 120, 76], [134, 122, 86], [74, 86, 48]], 10, 26, 1.8));
    return mitHoehe(toene(d, wolke(4, 4, 302), 0.7, [96, 92, 54]));
  },
  waldboden() {
    const d = streu(311, '#30281f', 11000, 0, (r, t) => {
      if (r() > 0.93) { const k = 0.6 + r() * 0.6, a = r() * 6.28, s = 5 + r() * 8, f = r() > 0.5 ? [122, 88, 56] : [100, 76, 50]; return (q) => { q.rotate(a); q.fillStyle = rgb(f.map((c) => c * k)); q.beginPath(); q.ellipse(0, 0, s, s * 0.55, 0, 0, 6.3); q.fill(); q.strokeStyle = 'rgba(40,26,16,.6)'; q.lineWidth = 1; q.beginPath(); q.moveTo(-s, 0); q.lineTo(s, 0); q.stroke(); }; }
      return halm(r, t, [[112, 90, 66], [92, 72, 52], [128, 106, 80], [76, 62, 46]], 9, 24, 1.4);
    });
    const m = wolke(5, 5, 312);
    for (let i = 0; i < N * N; i++) m[i] = smooth(0.18, 0.42, m[i]) * 0.62;
    return mitHoehe(toene(d, m, 1, [72, 88, 40]));
  },
  erde() {
    const a = wolke(4, 6, 321), b = wolke(18, 4, 322);
    return pixel((u, v, x, y, i) => {
      const w = worley(u * 26, v * 26, 323, 26), st = w[2] > 0.72 ? 1 - smooth(0.16, 0.3, w[0]) : 0;
      let c = mix3([122, 96, 70], [88, 68, 49], clamp(0.5 + a[i] * 1.3));
      const g = b[i] * 26 + korn(x, y, 24) * 18; c = c.map((k) => k + g);
      const sk = 92 + (w[2] - 0.72) * 120 + (0.2 - w[0]) * 60; c = mix3(c, [sk + 4, sk - 5, sk - 18], st * 0.75);
      return [...c, 110 + b[i] * 70 + st * 120];
    });
  },
  fels() { return T.fels(); },
  sand() {
    const a = wolke(3, 5, 341), r = feld((u, v) => Math.sin((v * 13 + fbm(u * 3, v * 3, 3, 342, 3) * 2.2) * 6.283));
    return pixel((u, v, x, y, i) => { const k = 1 + a[i] * 0.1 + r[i] * 0.045 + korn(x, y, 25) * 0.12; return [198 * k, 178 * k, 140 * k, 128 + r[i] * 50 + a[i] * 40]; });
  },
  schnee() {
    const a = wolke(3, 5, 351), b = wolke(14, 4, 352);
    return pixel((u, v, x, y, i) => { const k = 226 + a[i] * 20 + b[i] * 12 + (hash2(x, y, 26) > 0.993 ? 26 : 0); return [k - 4, k, k + 7, 128 + a[i] * 80]; });
  },
  acker() {
    const a = wolke(5, 5, 361), b = wolke(20, 4, 362);
    return pixel((u, v, x, y, i) => {
      const f = Math.sin((u * 8 + a[i] * 0.16) * 6.283), k = 0.78 + f * 0.24 + b[i] * 0.34 + korn(x, y, 27) * 0.12;
      return [116 * k, 88 * k, 62 * k, 128 + f * 70 + b[i] * 40];
    });
  },
  kies() {
    const a = wolke(4, 4, 371);
    return pixel((u, v, x, y, i) => {
      const w = worley(u * 44, v * 44, 372, 44), r = smooth(0.02, 0.2, w[1] - w[0]), k = (88 + w[2] * 78 + a[i] * 22) * (0.42 + r * 0.6) + korn(x, y, 28) * 10;
      return [k + 4, k, k - 8, r * 190 + 30];
    });
  }
};

// ---------------------------------------------------------------- Laub-Atlas
const A = 2048;
function laubAtlas() {
  const c = createCanvas(A, A), g = c.getContext('2d');
  const r = mulberry(400);
  const F = (name, fn) => { const [u, v, w, h] = LAUB[name]; g.save(); g.beginPath(); g.rect(u * A + 6, v * A + 6, w * A - 12, h * A - 12); g.clip(); g.translate(u * A, v * A); fn(w * A, h * A); g.restore(); };
  const w = (a, b) => a + r() * (b - a);
  const strich = (x0, y0, x1, y1, f, b) => { g.strokeStyle = rgb(f); g.lineWidth = b; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const nadelzweig = (x0, y0, ang, len, nl, dichte, farben, haengen = 0) => {
    const n = len / dichte; let x = x0, y = y0, a = ang;
    for (let i = 0; i < n; i++) {
      const t = i / n, nx = x + Math.cos(a) * dichte, ny = y + Math.sin(a) * dichte;
      strich(x, y, nx, ny, [66, 48, 34], 3.2 * (1 - t) + 1);
      for (const s of [-1, 1]) for (let q = 0; q < 2; q++) {
        const na = a + s * w(0.55, 1.15), l = nl * (1 - t * 0.35) * w(0.75, 1.1), k = w(0.62, 1.15), f = farben[(r() * farben.length) | 0];
        strich(x, y, x + Math.cos(na) * l, y + Math.sin(na) * l, f.map((v) => v * k), w(1.6, 2.8));
      }
      x = nx; y = ny; a += haengen * 0.012 + (r() - 0.5) * 0.05;
    }
  };
  const FI = [[74, 92, 58], [62, 80, 52], [88, 104, 66], [52, 70, 48]];
  F('fichte', (W, H) => { // Ast waagerecht, Ansatz links, Nebenzweige hängend
    strich(0, H * 0.4, W * 0.94, H * 0.5, [70, 52, 38], 9);
    for (let i = 0; i < 26; i++) { const t = i / 26, x = W * (0.03 + t * 0.88), y = H * (0.4 + t * 0.1), l = H * (0.62 - t * 0.36) * w(0.8, 1.1); nadelzweig(x, y, w(0.45, 1.15), l, 22, 4.2, FI, 1); nadelzweig(x, y, -w(0.3, 0.8), l * 0.62, 20, 4.4, FI, 1.6); }
    nadelzweig(W * 0.7, H * 0.47, 0.05, W * 0.27, 24, 4, FI);
  });
  F('kiefer', (W, H) => { const f = [[74, 92, 56], [90, 104, 62], [60, 80, 52]]; strich(0, H * 0.55, W * 0.7, H * 0.5, [96, 70, 48], 10);
    for (let i = 0; i < 34; i++) { const x = W * w(0.14, 0.86), y = H * w(0.16, 0.84), n = 46; strich(W * 0.3, H * 0.52, x, y, [90, 66, 46], 2.4); for (let q = 0; q < n; q++) { const a = w(0, 6.283), l = w(26, 48), k = w(0.6, 1.15), c0 = f[(r() * 3) | 0]; strich(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.9, c0.map((v) => v * k), 1.9); } } });
  const blatt = (x, y, l, br, a, f) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = rgb(f); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -br, l, 0); g.quadraticCurveTo(l * 0.4, br, 0, 0); g.fill(); g.strokeStyle = rgb(f.map((v) => v * 0.72)); g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); g.restore(); };
  const laubwolke = (W, H, n, lg, bv, farben, aeste = [74, 58, 44]) => {
    for (let i = 0; i < 9; i++) strich(W * 0.5, H * 0.98, W * w(0.12, 0.88), H * w(0.1, 0.6), aeste, w(2, 5));
    for (let i = 0; i < n; i++) { const a = w(0, 6.283), q = Math.sqrt(r()) * 0.46, x = W * (0.5 + Math.cos(a) * q), y = H * (0.5 + Math.sin(a) * q * 0.94), l = lg * w(0.7, 1.25), t = i / n, k = (0.52 + t * 0.6) * w(0.85, 1.12) * (1.12 - y / H * 0.3), f = farben[(r() * farben.length) | 0]; blatt(x, y, l, l * bv, w(0, 6.283), f.map((v) => v * k)); }
  };
  F('birke', (W, H) => laubwolke(W, H, 900, 27, 0.42, [[116, 136, 62], [132, 146, 72], [98, 122, 54]], [180, 172, 160]));
  F('buche', (W, H) => laubwolke(W, H, 720, 38, 0.4, [[84, 112, 50], [98, 124, 56], [72, 98, 46], [112, 126, 60]]));
  F('busch', (W, H) => laubwolke(W, H, 820, 28, 0.36, [[84, 100, 54], [70, 88, 48], [98, 108, 62]]));
  F('kahl', (W, H) => { const ast = (x, y, a, l, b) => { if (b < 0.7) return; const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; strich(x, y, x1, y1, [98, 82, 68], b); const n = 2 + (r() * 2 | 0); for (let i = 0; i < n; i++) ast(x1, y1, a + w(-0.7, 0.7), l * w(0.66, 0.86), b * 0.62); }; ast(W * 0.5, H * 0.99, -1.57, H * 0.22, 14); });
  F('farn', (W, H) => { for (let i = 0; i < 9; i++) { const a0 = -1.57 + (i - 4) * 0.33; let x = W * 0.5, y = H * 0.97, a = a0; for (let s = 0; s < 34; s++) { const t = s / 34, nx = x + Math.cos(a) * 13, ny = y + Math.sin(a) * 13; const k = w(0.7, 1.1), f = [86 * k, 116 * k, 48 * k]; for (const q of [-1, 1]) blatt(x, y, 46 * Math.sin(3.14 * Math.min(1, t * 0.9 + 0.12)), 7, a + q * 1.15, f); strich(x, y, nx, ny, [86, 92, 46], 2.4); x = nx; y = ny; a += (a0 + 1.57) * 0.05 + 0.004; } } });
  const buschel = (W, H, n, farben, hmin, hmax, b, streu = 0.44, neig = 0.5, kopf) => { for (let i = 0; i < n; i++) { const t = i / n, x = W * (0.5 + (r() - 0.5) * streu), h = H * w(hmin, hmax), dx = (x / W - 0.5) * W * 0.7 + (r() - 0.5) * W * neig * 0.5, k = 0.5 + t * 0.62, f = farben[(r() * farben.length) | 0]; const x1 = clamp(x + dx, 14, W - 14), br = b * w(0.7, 1.2); const gr = g.createLinearGradient(0, H, 0, H - h); gr.addColorStop(0, rgb(f.map((v) => v * k * 0.45))); gr.addColorStop(0.5, rgb(f.map((v) => v * k))); gr.addColorStop(1, rgb(f.map((v) => v * k * 1.18))); g.fillStyle = gr; g.beginPath(); g.moveTo(x - br, H); g.quadraticCurveTo(x - br * 0.6, H - h * 0.6, x1, H - h); g.quadraticCurveTo(x + br * 0.8, H - h * 0.55, x + br, H); g.fill(); if (kopf && r() < kopf[0]) kopf[1](x1, H - h, k); } };
  const GR = [[108, 128, 60], [92, 114, 50], [124, 134, 74]];
  F('gras1', (W, H) => buschel(W, H, 120, GR, 0.35, 0.92, 6));
  F('gras2', (W, H) => buschel(W, H, 90, [[134, 136, 84], [116, 126, 66], [150, 140, 96]], 0.4, 0.95, 5, 0.5, 0.7, [0.25, (x, y, k) => { for (let i = 0; i < 9; i++) blatt(x, y + i * 6, 11, 3, -1.57 + (i % 2 ? 0.6 : -0.6), [168 * k, 150 * k, 104 * k]); }]));
  F('gras3', (W, H) => buschel(W, H, 150, [[82, 104, 46], [96, 118, 52]], 0.2, 0.6, 7, 0.6, 0.8));
  F('schilf', (W, H) => buschel(W, H, 60, [[122, 128, 72], [142, 138, 88]], 0.6, 0.96, 6, 0.6, 0.25, [0.3, (x, y) => { g.fillStyle = 'rgb(84,58,38)'; g.beginPath(); g.ellipse(x, y + 26, 7, 30, 0, 0, 6.3); g.fill(); }]));
  F('korn', (W, H) => buschel(W, H, 110, [[190, 164, 100], [172, 148, 88], [204, 178, 116]], 0.6, 0.92, 3.4, 0.8, 0.2, [0.9, (x, y, k) => { for (let i = 0; i < 12; i++) blatt(x, y + i * 5, 13, 3.2, -1.57 + (i % 2 ? 0.45 : -0.45), [206 * k, 176 * k, 112 * k]); }]));
  F('heide', (W, H) => buschel(W, H, 130, [[90, 92, 62], [104, 84, 72]], 0.3, 0.78, 3.4, 0.7, 0.6, [0.9, (x, y, k) => { for (let i = 0; i < 9; i++) { g.fillStyle = rgb([146 * k + w(0, 30), 84 * k, 128 * k]); g.beginPath(); g.arc(x + w(-5, 5), y + i * 7, w(2.5, 5), 0, 6.3); g.fill(); } }]));
  F('duene', (W, H) => buschel(W, H, 110, [[162, 160, 110], [142, 146, 96], [178, 168, 122]], 0.45, 0.95, 4, 0.36, 1));
  F('blume', (W, H) => buschel(W, H, 80, GR, 0.3, 0.8, 4, 0.7, 0.4, [0.4, (x, y) => { const f = r() > 0.5 ? 'rgb(226,220,206)' : 'rgb(214,176,66)'; g.fillStyle = f; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 0.9) * 7, y + Math.sin(i * 0.9) * 7, 6, 4, i * 0.9, 0, 6.3); g.fill(); } g.fillStyle = 'rgb(150,110,40)'; g.beginPath(); g.arc(x, y, 4.5, 0, 6.3); g.fill(); }]));
  const d = g.getImageData(0, 0, A, A).data;
  // Durchsichtige Pixel mit der Feldfarbe füllen: verhindert helle Säume in den Mip-Stufen
  for (const [u, v, bw, bh] of Object.values(LAUB)) {
    const x0 = u * A, y0 = v * A, x1 = x0 + bw * A, y1 = y0 + bh * A; let s = [0, 0, 0], n = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * A + x) * 4; if (d[i + 3] > 200) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } }
    s = s.map((q) => q / Math.max(1, n));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * A + x) * 4; const a = d[i + 3] / 255; if (a < 0.6) for (let k = 0; k < 3; k++) d[i + k] = lerp(s[k], d[i + k], a); }
  }
  return d;
}
function rauschkarte() { // R,G: Wolken; B,A: Wellennormalen
  const a = wolke(4, 6, 501), b = wolke(9, 5, 502), h = feld((u, v) => fbm(u * 7, v * 7, 4, 503, 7));
  const at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  return pixel((u, v, x, y, i) => [128 + a[i] * 190, 128 + b[i] * 190, 128 + (at(x - 1, y) - at(x + 1, y)) * 1700, 128 + (at(x, y - 1) - at(x, y + 1)) * 1700]);
}

async function schreibe(name, data, groesse, srgb = true, uastc = true) {
  const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  await sharp(buf, { raw: { width: groesse, height: groesse, channels: 4 } }).png().toFile(VORSCHAU + name + '.png');
  const ktx = await encodeToKTX2(new Uint8Array(buf), {
    isUASTC: uastc, generateMipmap: true, needSupercompression: true, isSetKTX2SRGBTransferFunc: srgb, isPerceptual: srgb,
    enableRDO: true, rdoQualityLevel: 1.2, uastcLDRQualityLevel: 1,
    imageDecoder: async () => ({ data: new Uint8Array(buf), width: groesse, height: groesse })
  });
  fs.writeFileSync(AUS + name + '.ktx2', ktx);
  console.log(name.padEnd(18), (ktx.length / 1024).toFixed(0) + ' KB');
}

// Ohne Namen: auf mehrere Prozesse verteilen (ein Prozess je Kern)
const nur = process.argv.slice(2).filter((a) => a !== '--bogen');
if (!nur.length && !process.argv.includes('--bogen')) {
  const { spawn } = await import('node:child_process'); const os = await import('node:os');
  const auftraege = ['laub', 'rauschen', ...BODEN_EBENEN.map((n) => 'b_' + n), ...BAU_EBENEN], k = os.cpus().length;
  await Promise.all(Array.from({ length: k }, async () => { while (auftraege.length) { const teil = auftraege.splice(0, auftraege.length > 20 ? 1 : 2); await new Promise((ok, no) => spawn(process.execPath, [process.argv[1], ...teil], { stdio: ['ignore', 'pipe', 'inherit'] }).on('exit', (c) => (c ? no(new Error(teil.join())) : ok())).stdout.on('data', (d) => process.stdout.write(String(d).split('\n').filter((z) => / KB$/.test(z)).map((z) => z + '\n').join('')))); } }));
}
const will = (n) => nur.includes(n);
for (const n of BAU_EBENEN) if (will(n)) await schreibe('bau_' + n, T[n](), N);
for (const n of BODEN_EBENEN) if (will('b_' + n)) await schreibe('boden_' + n, G[n](), N);
if (will('laub')) await schreibe('laub', laubAtlas(), A);
if (will('rauschen')) await schreibe('rauschen', rauschkarte(), N, false);

// Kontaktbogen zur Sichtprüfung
if (nur.length) process.exit(0);
const alle = [...BAU_EBENEN.map((n) => 'bau_' + n), ...BODEN_EBENEN.map((n) => 'boden_' + n), 'laub', 'rauschen'];
const bogen = await Promise.all(alle.map(async (n, i) => ({ input: await sharp(VORSCHAU + n + '.png').removeAlpha().resize(250, 250).png().toBuffer(), left: (i % 7) * 254, top: Math.floor(i / 7) * 254 })));
await sharp({ create: { width: 7 * 254, height: 5 * 254, channels: 3, background: '#000' } }).composite(bogen).png().toFile(VORSCHAU + '_bogen.png');
await sharp(VORSCHAU + 'laub.png').flatten({ background: '#8a8f96' }).resize(1200).png().toFile(VORSCHAU + '_laub.png');
