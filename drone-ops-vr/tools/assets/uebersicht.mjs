// Zeichnet je Gebiet eine topografische Übersichtskarte (1024², 1 m/Pixel) für Einsatzkarte und Smartphone.
import fs from 'node:fs';
import sharp from 'sharp';
import { maleLinien } from '../../src/world/gelaendedaten.js';
import { Gebiet } from '../../src/world/gebiet.js';
import { fbm, clamp, smooth } from '../../src/core/noise.js';
const AUS = new URL('../../public/assets/karten/', import.meta.url).pathname, alle = ['wald', 'industrie', 'berge', 'kueste', 'rennpark', 'emsland'], nur = process.argv.slice(2);
if (!nur.length) { const { spawn } = await import('node:child_process'); await Promise.all(alle.map((n) => new Promise((ok, no) => spawn(process.execPath, [process.argv[1], n], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(n)) : ok()))))); }
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
for (const id of nur) {
  const g = await Gebiet.daten(id), d = g.d, def = g.def, N = 1024; g.baueWelt(); const L = maleLinien(N, d.wege, 5), px = Buffer.alloc(N * N * 3), H = new Float32Array(N * N); let lo = 1e9, hi = -1e9; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = H[j * N + i] = d.hoehe(i - 511.5, j - 511.5); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const WY = def.wasserY ?? -1e9, stufe = hi - lo > 90 ? 10 : hi - lo > 40 ? 5 : 2; const wiese = [96, 106, 72], hoch = [132, 128, 112];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = j * N + i, h = H[q], hx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], hz = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i], s = clamp(0.86 + (hx + hz) * 0.24, 0.45, 1.25); let c = mix(wiese, hoch, smooth(lo + (hi - lo) * 0.45, hi, h)); const r = fbm(i * 0.05, j * 0.05, 3, 7); c = c.map((v) => v * (1 + r * 0.09) * s);
    if (h < WY) c = mix([92, 132, 146], [38, 66, 82], clamp((WY - h) / 6)); else { if (Math.floor(h / stufe) !== Math.floor(H[Math.min(N * N - 1, q + 1)] / stufe) || (j < N - 1 && Math.floor(h / stufe) !== Math.floor(H[q + N] / stufe))) c = c.map((v) => v * (Math.floor(h / stufe) % 5 ? 0.86 : 0.7)); if (h < WY + 0.5) c = mix(c, [196, 184, 150], 0.6); }
    if (L.D[q] < 0.6 && !d.wege[L.W[q]].ohneFarbe) c = d.wege[L.W[q]].b > 5 ? [150, 148, 142] : [168, 150, 118]; px[q * 3] = c[0]; px[q * 3 + 1] = c[1]; px[q * 3 + 2] = c[2];
  }
  // Bauten und Beläge von oben, höchste Fläche gewinnt
  const Z = new Float32Array(N * N).fill(-1e9), dach = new Uint8Array(N * N); for (const { k } of g.kits) for (let t = 0; t < k.i.length; t += 3) {
    const [a, b, c] = [k.i[t], k.i[t + 1], k.i[t + 2]], P = (v) => [k.p[v * 3] + 512, k.p[v * 3 + 1], k.p[v * 3 + 2] + 512], A = P(a), B = P(b), C = P(c), ny = k.n[a * 3 + 1]; if (ny < 0.3) continue; const D = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]); if (Math.abs(D) < 0.3) continue;
    for (let j = Math.max(0, Math.floor(Math.min(A[2], B[2], C[2]))); j <= Math.min(N - 1, Math.max(A[2], B[2], C[2])); j++) for (let i = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); i <= Math.min(N - 1, Math.max(A[0], B[0], C[0])); i++) { const x = i + 0.5, z = j + 0.5, u = ((x - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (z - A[2])) / D, v = ((B[0] - A[0]) * (z - A[2]) - (x - A[0]) * (B[2] - A[2])) / D; if (u < 0 || v < 0 || u + v > 1) continue; const y = A[1] + u * (B[1] - A[1]) + v * (C[1] - A[1]), q = j * N + i; if (y < Z[q] || y < H[q] - 0.4) continue; Z[q] = y; const ue = y - H[q], l = (0.62 + k.n[a * 3] * -0.3 + ny * 0.3) * (ue > 2 ? 1.15 : 0.95); dach[q] = ue > 2 ? 1 : 0; for (let e = 0; e < 3; e++) px[q * 3 + e] = clamp((k.t[a * 4 + e] * 0.75 + 34) * l * (ue < 1.5 && k.t[a * 4] > 190 ? 0.62 : 1), 0, 235); }
  }
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i; if (!dach[q] && (dach[q - 1] || dach[q - N])) for (let e = 0; e < 3; e++) px[q * 3 + e] *= 0.45; }
  const f = (v) => v.toFixed(1), o = [`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><g transform="translate(512 512)">`]; for (const b of d.baeume) { o.push(`<circle cx="${f(b.x + 1)}" cy="${f(b.z + 1.2)}" r="${f(b.b * 0.42)}" fill="#1d2718" fill-opacity=".5"/><circle cx="${f(b.x)}" cy="${f(b.z)}" r="${f(b.b * 0.4)}" fill="${['#43543a', '#4b5d3d', '#3c4d38'][Math.floor(Math.abs(b.x * 7)) % 3]}"/>`); }
  if (id === 'wald') o.push('<rect x="-75" y="-18" width="30" height="24" fill="#6d7072" stroke="#1b1e20"/><path d="M-75 -6h30" stroke="#4a4e50"/>');
  o.push('</g></svg>'); await sharp(px, { raw: { width: N, height: N, channels: 3 } }).composite([{ input: Buffer.from(o.join('')) }]).webp({ quality: 74 }).toFile(AUS + id + '.webp'); console.log(id, (fs.statSync(AUS + id + '.webp').size / 1024).toFixed(0) + ' KB', 'Höhen', lo.toFixed(0), hi.toFixed(0));
}
