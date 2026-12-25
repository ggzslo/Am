// Backt je Gebiet eine Bodenkarte (1024², 1 m/Pixel): R = Weg, G = Zweitboden, B = vorberechnete
// Umgebungsverdeckung durch Bäume, Bauten und Senken. Aufruf: node tools/assets/karten.mjs [gebiet ...]
import fs from 'node:fs';
import sharp from 'sharp';
import { encodeToKTX2 } from 'ktx2-encoder';
import { baueGelaendedaten, maleLinien, GROESSE } from '../../src/world/gelaendedaten.js';
import { Gebiet } from '../../src/world/gebiet.js';
import { fbm, perlin, smooth, clamp, hash2 } from '../../src/core/noise.js';

const AUS = new URL('../../public/assets/karten/', import.meta.url).pathname, VOR = new URL('../../.cache/vorschau/', import.meta.url).pathname;
fs.mkdirSync(AUS, { recursive: true }); fs.mkdirSync(VOR, { recursive: true });
const alle = ['wald', 'industrie', 'berge', 'kueste', 'rennpark', 'emsland'].filter((n) => fs.existsSync(new URL(`../../src/world/gebiete/${n}.js`, import.meta.url)));
const nur = process.argv.slice(2);
if (!nur.length) { const { spawn } = await import('node:child_process'); await Promise.all(alle.map((n) => new Promise((ok, no) => spawn(process.execPath, [process.argv[1], n], { stdio: ['ignore', 'pipe', 'inherit'] }).on('exit', (c) => (c ? no(new Error(n)) : ok())).stdout.on('data', (d) => process.stdout.write(String(d).split('\n').filter((z) => /KB$/.test(z)).map((z) => z + '\n').join('')))))); }
for (const id of nur) {
  const g = await Gebiet.daten(id), d = g.d, def = g.def, N = 1024; g.baueWelt();
  const L = maleLinien(N, d.wege, 5), px = new Uint8Array(N * N * 4), ao = new Float32Array(N * N).fill(1);
  const fleck = (x, z, r, k, kern = 0) => { const i0 = Math.max(0, Math.floor(x - r + 512)), i1 = Math.min(N - 1, Math.ceil(x + r + 512)), j0 = Math.max(0, Math.floor(z - r + 512)), j1 = Math.min(N - 1, Math.ceil(z + r + 512)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = Math.hypot(i - 512 - x, j - 512 - z) / r; if (q < 1) ao[j * N + i] *= 1 - k * (1 - smooth(kern, 1, q)); } };
  for (const b of d.baeume) { fleck(b.x, b.z, b.b * 0.62, 0.42); fleck(b.x, b.z, 0.9, 0.5); }
  for (const { k } of g.kits) for (const c of k.kollider) if (c.typ === 'box') { const u = c.y - c.hy - d.hoehe(c.x, c.z); if (u > 0.8 || c.hy < 0.25 || Math.max(c.hx, c.hz) > 30) continue; const co = Math.cos(c.ry), si = Math.sin(c.ry), R = Math.min(2.4, c.hy * 1.2), W = Math.hypot(c.hx, c.hz) + R; for (let j = Math.floor(c.z - W + 512); j <= c.z + W + 512; j++) for (let i = Math.floor(c.x - W + 512); i <= c.x + W + 512; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const x = i - 512 - c.x, z = j - 512 - c.z, lx = Math.max(0, Math.abs(x * co - z * si) - c.hx), lz = Math.max(0, Math.abs(x * si + z * co) - c.hz), q = Math.hypot(lx, lz) / R; if (q < 1) ao[j * N + i] = Math.min(ao[j * N + i], 0.5 + 0.5 * smooth(0, 1, q)); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * GROESSE / (N - 1) - 512, z = j * GROESSE / (N - 1) - 512, q = j * N + i, h = d.hoehe(x, z), n = d.normal(x, z, 3), rau = fbm(x * 0.13, z * 0.13, 3, 91);
    let r = 0; if (L.D[q] < 4) { const w = d.wege[L.W[q]]; if (!w.ohneFarbe) { r = smooth(0.9, -0.7, L.D[q] + rau * 1.5); if (w.spur !== 0 && w.b < 5) { const m = L.D[q] + w.b / 2; r *= 0.62 + 0.38 * smooth(0.35, 0.9, m) * 1; } r *= w.kraft ?? 1; } }
    if (def.pfad) r = Math.max(r, def.pfad(x, z, h, n[1], d));
    if (def.wasserY !== undefined) r = Math.max(r, smooth(def.wasserY + (def.uferBreite ?? 0.55), def.wasserY - 0.1, h + rau * 0.4) * (def.uferPfad ?? 0.95));
    const g2 = clamp((def.zwei ? def.zwei(x, z, h, n[1], d) : 0) + rau * 0.14 * (def.zwei ? 1 : 0));
    const mulde = clamp((d.hoehe(x + 9, z) + d.hoehe(x - 9, z) + d.hoehe(x, z + 9) + d.hoehe(x, z - 9)) / 4 - h, -1.5, 3) * 0.08;
    px[q * 4] = r * 255; px[q * 4 + 1] = g2 * 255; px[q * 4 + 2] = clamp(ao[q] * (1 - mulde) * (0.95 + perlin(x * 0.4, z * 0.4, 92) * 0.07), 0.16, 1) * 255; px[q * 4 + 3] = 255;
  }
  await sharp(Buffer.from(px), { raw: { width: N, height: N, channels: 4 } }).png().toFile(VOR + 'karte_' + id + '.png');
  const k = await encodeToKTX2(px, { isUASTC: true, generateMipmap: true, needSupercompression: true, isSetKTX2SRGBTransferFunc: false, isPerceptual: false, enableRDO: true, rdoQualityLevel: 1.5, uastcLDRQualityLevel: 1, imageDecoder: async () => ({ data: px, width: N, height: N }) });
  fs.writeFileSync(AUS + id + '.ktx2', k); console.log(id, d.baeume.length, 'Bäume', g.kol.alle.length, 'Kollider', (k.length / 1024).toFixed(0) + ' KB');
  void hash2; process.exitCode = 0;
}
