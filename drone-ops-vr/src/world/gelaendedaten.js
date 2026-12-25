// Reine Geländedaten eines Gebiets ohne Grafikbezug. Wird vom Spiel, vom
// Kartenwerkzeug (gebackene Bodenkarte) und von den Tests gleich benutzt.
import { hash2, clamp, lerp, smooth, perlin } from '../core/noise.js';

export const GROESSE = 1024, RASTER = 257, ZELLE = GROESSE / (RASTER - 1);

/** Malt Abstandsfelder von Linienzügen in ein Raster. Liefert Abstand/Breite und nächsten Mittelpunkt. */
export function maleLinien(n, linien, maxRand) {
  const z = GROESSE / (n - 1), D = new Float32Array(n * n).fill(99), PX = new Float32Array(n * n), PZ = new Float32Array(n * n), W = new Int16Array(n * n).fill(-1);
  linien.forEach((l, li) => {
    const R = l.b / 2 + maxRand;
    for (let s = 0; s < l.pts.length - 1; s++) {
      const [ax, az] = l.pts[s], [bx, bz] = l.pts[s + 1], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + GROESSE / 2) / z)), i1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + R + GROESSE / 2) / z));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - R + GROESSE / 2) / z)), j1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + R + GROESSE / 2) / z));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * z - GROESSE / 2, zz = j * z - GROESSE / 2, t = clamp(((x - ax) * vx + (zz - az) * vz) / l2), px = ax + vx * t, pz = az + vz * t;
        const d = Math.hypot(x - px, zz - pz) - l.b / 2, q = j * n + i; if (d < D[q]) { D[q] = d; PX[q] = px; PZ[q] = pz; W[q] = li; }
      }
    }
  });
  return { D, PX, PZ, W };
}
/** Weiche Kurve durch Stützpunkte (Catmull-Rom), damit Wege natürlich wirken */
export function kurve(pts, schritte = 5, zu = false) {
  if (pts.length < 3) return pts; const n = pts.length, r = [], P = (i) => zu ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < (zu ? n : n - 1); i++) for (let k = 0; k < schritte; k++) { const t = k / schritte, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); r.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); }
  r.push(zu ? pts[0] : pts[n - 1]); return r;
}
export function rechteckAbstand(f, x, z) { // <0 innen
  const c = Math.cos(f.ry || 0), s = Math.sin(f.ry || 0), dx = x - f.x, dz = z - f.z, a = Math.abs(dx * c - dz * s) - f.b / 2, b = Math.abs(dx * s + dz * c) - f.t / 2;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
}

export function baueGelaendedaten(def) {
  const N = RASTER, H = new Float32Array(N * N), roh = def.hoehe;
  const wege = (def.wege || []).map((w) => ({ ...w, pts: w.gerade ? w.pts : kurve(w.pts, 5, w.zu) })), fluesse = (def.fluesse || []).map((f) => ({ ...f, pts: kurve(f.pts, 6) }));
  const LW = maleLinien(N, wege, 14), LF = maleLinien(N, fluesse, 26), flaechen = def.flaechen || [];
  for (const f of flaechen) if (f.h === undefined) f.h = roh(f.x, f.z);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = j * N + i, x = i * ZELLE - GROESSE / 2, z = j * ZELLE - GROESSE / 2; let h = roh(x, z);
    if (LW.D[q] < 12) { const w = wege[LW.W[q]]; if (w.glatt !== 0) h = lerp(h, roh(LW.PX[q], LW.PZ[q]) + (w.h || 0), (1 - smooth(1, 10, LW.D[q])) * (w.glatt ?? 0.85)); }
    if (LF.D[q] < 26) { const f = fluesse[LF.W[q]], ufer = f.ufer ?? 14, t = smooth(ufer, -f.b * 0.35, LF.D[q]); h = lerp(h, Math.min(h, f.y - f.tiefe), t); }
    for (const f of flaechen) { if (f.nurFrei) continue; const d = rechteckAbstand(f, x, z), r = f.rand ?? 14; if (d < r) h = lerp(f.h, h, smooth(0, r, d)); }
    H[q] = h;
  }
  const at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
  const hoehe = (x, z) => {
    const fx = (x + GROESSE / 2) / ZELLE, fz = (z + GROESSE / 2) / ZELLE;
    if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return roh(x, z);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * N + i, a = H[q], b = H[q + 1], c = H[q + N], d = H[q + N + 1];
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); // gleiche Dreiecke wie das Netz
  };
  const normal = (x, z, e = 2) => { const nx = hoehe(x - e, z) - hoehe(x + e, z), nz = hoehe(x, z - e) - hoehe(x, z + e), l = Math.hypot(nx, 2 * e, nz); return [nx / l, 2 * e / l, nz / l]; };
  const imRaster = (F, x, z) => { const i = clamp(Math.round((x + GROESSE / 2) / ZELLE), 0, N - 1), j = clamp(Math.round((z + GROESSE / 2) / ZELLE), 0, N - 1); return F[j * N + i]; };
  const wegAbstand = (x, z) => imRaster(LW.D, x, z), flussAbstand = (x, z) => imRaster(LF.D, x, z);
  const frei = (x, z, r = 2) => { // Platz für Bewuchs?
    if (wegAbstand(x, z) < r) return false; if (def.wasserY !== undefined && hoehe(x, z) < def.wasserY + 0.25) return false; if (fluesse.length && flussAbstand(x, z) < r * 0.5) return false;
    for (const f of flaechen) if (!f.bewuchs && rechteckAbstand(f, x, z) < r) return false; return true;
  };
  const d = { def, H, hoehe, normal, wege, fluesse, flaechen, wegAbstand, flussAbstand, frei };
  d.baeume = pflanze(def, d); return d;
}

/** Verteilt Bäume auf einem verrauschten Raster; deterministisch je Gebiet */
function pflanze(def, d) {
  const arten = def.baeume || [], bahnen = (def.strecken || []).filter((s) => s.schneise !== 0).map((s) => ({ b: s.schneise || 4.6, pts: kurve(s.tore.map((t) => [t[0], t[1]]), 4, s.zu !== false) }));
  const inSchneise = (x, z, e) => bahnen.some((s) => { for (let i = 0; i < s.pts.length - 1; i++) { const [ax, az] = s.pts[i], [bx, bz] = s.pts[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < s.b + e) return true; } return false; });
  const r = [], g = def.baumraster || 7, n = Math.floor(GROESSE / g), sd = def.saat || 1;
  if (!arten.length) return r;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.15 + hash2(i, j, sd) * 0.7) * g - GROESSE / 2, z = (j + 0.15 + hash2(i, j, sd + 1) * 0.7) * g - GROESSE / 2;
    let w = hash2(i, j, sd + 2), art = -1;
    for (let k = 0; k < arten.length; k++) { const p = arten[k].dichte(x, z, d); if (w < p) { art = k; break; } w -= p; }
    if (art < 0 || !d.frei(x, z, arten[art].abstand ?? 3.2) || (bahnen.length && inSchneise(x, z, arten[art].ohneK ? -2 : 0))) continue;
    const A = arten[art], h = lerp(A.hoehe[0], A.hoehe[1], hash2(i, j, sd + 3)) * (0.85 + 0.3 * (perlin(x * 0.02, z * 0.02, sd + 9) * 0.5 + 0.5)), dreh = hash2(i, j, sd + 4) * 6.283;
    r.push({ art: A.art, x, z, y: d.hoehe(x, z) - 0.12, h, b: h * (A.breite || 0.34) * (0.88 + hash2(i, j, sd + 5) * 0.26), dreh, ton: hash2(i, j, sd + 6), ohneK: A.ohneK });
  }
  for (const b of def.einzelbaeume || []) r.push({ art: b[0], x: b[1], z: b[2], y: d.hoehe(b[1], b[2]) - 0.12, h: b[3], b: b[3] * (b[4] || 0.4), dreh: b[1] * 7 % 6, ton: 0.5 });
  return r;
}
