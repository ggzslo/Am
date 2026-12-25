// Deterministische Rauschfunktionen. Werden zur Bauzeit (Texturen, Karten)
// und zur Laufzeit (Gelände, Wind) identisch verwendet.

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647 - 1640531527);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const GX = new Float32Array(256), GY = new Float32Array(256);
for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i / 256 * 6.283185307); GY[i] = Math.sin(i / 256 * 6.283185307); }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mod = (a, n) => ((a % n) + n) % n;

/** Gradientenrauschen, optional kachelbar mit Periode px/py (ganzzahlig). Bereich ca. -1..1 */
export function perlin(x, y, seed = 0, px = 0, py = px) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const g = (ix, iy, dx, dy) => {
    const a = (hash2(px ? mod(ix, px) : ix, py ? mod(iy, py) : iy, seed) * 256) | 0;
    return GX[a] * dx + GY[a] * dy;
  };
  const u = fade(fx), v = fade(fy);
  const a = g(x0, y0, fx, fy), b = g(x0 + 1, y0, fx - 1, fy);
  const c = g(x0, y0 + 1, fx, fy - 1), d = g(x0 + 1, y0 + 1, fx - 1, fy - 1);
  return (a + (b - a) * u + (c + (d - c) * u - (a + (b - a) * u)) * v) * 1.5;
}

export function fbm(x, y, oct = 4, seed = 0, per = 0, gain = 0.5) {
  let s = 0, a = 1, n = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * perlin(x * f, y * f, seed + i * 17, per ? per * f : 0);
    n += a; a *= gain; f *= 2;
  }
  return s / n;
}

/** Gratrauschen 0..1, für Berge und Risse */
export function ridge(x, y, oct = 4, seed = 0, per = 0) {
  let s = 0, a = 1, n = 0, f = 1, w = 1;
  for (let i = 0; i < oct; i++) {
    let v = 1 - Math.abs(perlin(x * f, y * f, seed + i * 31, per ? per * f : 0));
    v *= v * w; w = Math.min(1, v * 1.6);
    s += v * a; n += a; a *= 0.5; f *= 2;
  }
  return s / n;
}

/** Zellrauschen: [Abstand nächster, Abstand zweitnächster, Zellhash] */
export function worley(x, y, seed = 0, per = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = x0 + i, cy = y0 + j;
    const hx = per ? mod(cx, per) : cx, hy = per ? mod(cy, per) : cy;
    const px = cx + hash2(hx, hy, seed), py = cy + hash2(hx, hy, seed + 7);
    const d = Math.hypot(px - x, py - y);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(hx, hy, seed + 13); } else if (d < d2) d2 = d;
  }
  return [d1, d2, id];
}

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
