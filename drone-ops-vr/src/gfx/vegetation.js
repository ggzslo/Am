import * as THREE from 'three';
import { baumMaterial, fernbaumMaterial, krautMaterial } from './materialien.js';
import { LAUB } from './layers.js';
import { TEX } from './texturen.js';
import { mulberry, hash2 } from '../core/noise.js';

export const ARTEN = ['fichte', 'kiefer', 'birke', 'buche', 'busch', 'kahl'];

// Baumnetze in Einheitsgröße (Höhe 1, Breite 1). aDet = Biegung, Umgebungsverdeckung, Rinde
function baumNetz(art) {
  const P = [], N = [], T = [], D = [], I = [], r = mulberry(77 + ARTEN.indexOf(art) * 13);
  const V = (p, n, u, v, d) => { P.push(...p); const l = Math.hypot(...n) || 1; N.push(n[0] / l, n[1] / l, n[2] / l); T.push(u, v); D.push(...d); return P.length / 3 - 1; };
  const stamm = (r0, h, rinde = 1, seg = 6) => { for (let j = 0; j < 3; j++) { const y = [0, h * 0.4, h][j], R = [r0, r0 * 0.72, r0 * 0.18][j]; for (let i = 0; i <= seg; i++) { const a = i / seg * 6.283; V([Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(a), 0, Math.sin(a)], i / seg * 2, y * 9, [y * y, 0.55 + 0.4 * (1 - y), rinde]); } } for (let j = 0; j < 2; j++) for (let i = 0; i < seg; i++) { const q = j * (seg + 1) + i; I.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); } };
  const F = (n) => { const [u, v, w, h] = LAUB[n], e = 0.006; return [u + e, 1 - v - h + e, u + w - e, 1 - v - e]; }; // KTX2 ist oben-links, V wird unten gespiegelt
  const karte = (feld, o, x, y, b, h, ao, biege, na) => { const [u0, v0, u1, v1] = F(feld); const E = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([s, t]) => [o[0] + x[0] * s * b + y[0] * t * h, o[1] + x[1] * s * b + y[1] * t * h, o[2] + x[2] * s * b + y[2] * t * h]); const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; const q = E.map((e, i) => V(e, na || [e[0] * 2, 0.55, e[2] * 2], uv[i][0], 1 - uv[i][1], [biege, ao[i < 2 ? 0 : 1], 0])); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  if (art === 'fichte') {
    stamm(0.032, 0.97); const E = 10;
    for (let e = 0; e < E; e++) { const t = e / (E - 1), y = 0.25 + t * 0.67, l = (0.5 - t * 0.42) * (0.92 + r() * 0.16), n = t > 0.75 ? 4 : 5, a0 = r() * 6.28; for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283 + (r() - 0.5) * 0.3, f = [Math.cos(a), 0, Math.sin(a)], neig = -0.16 + t * 0.16; const [u0, v0, u1, v1] = F('fichte'), q = [Math.sin(a) * 0.45, 0.88, -Math.cos(a) * 0.45]; const hh = l * 0.46;
      const A = [0, y, 0], M = (s, w) => [A[0] + f[0] * l * s + q[0] * hh * w * 0.5, A[1] + neig * l * s + q[1] * hh * w * 0.34, A[2] + f[2] * l * s + q[2] * hh * w * 0.5]; const c = [[M(0, 1.1), 0, 0], [M(1, 1.1), 1, 0], [M(1, -1.4), 1, 1], [M(0, -1.4), 0, 1]].map(([p, u, v]) => V(p, [f[0] * 0.8 * u + q[0] * 0.2, 0.75, f[2] * 0.8 * u + q[2] * 0.2], u0 + (u1 - u0) * u, (1 - v1) + (v1 - v0) * v, [y * y * 0.5 + u * 0.15, 0.46 + 0.54 * u * (0.7 + 0.3 * t), 0])); I.push(c[0], c[3], c[2], c[0], c[2], c[1]); } }
    karte('fichte', [0, 0.86, 0], [0, 1, 0], [0.7, 0, 0.7], 0.15, 0.03, [0.8, 1], 0.6); // Spitze
  } else if (art === 'kiefer') {
    stamm(0.03, 0.9); for (let k = 0; k < 17; k++) { const t = k / 17, y = 0.52 + t * 0.4, a = k * 2.4 + r(), R = 0.2 * (1 - t * 0.6) + 0.05, g = 0.44 * (1.1 - t * 0.35); const x = [Math.cos(a), 0.05, Math.sin(a)], up = [-Math.sin(a) * 0.35, 0.8, Math.cos(a) * 0.35]; karte('kiefer', [Math.cos(a) * R, y - 0.05, Math.sin(a) * R], x, up, g, g * 0.42, [0.5, 1], y * 0.6); }
  } else if (art === 'kahl') { stamm(0.02, 0.5); for (let k = 0; k < 3; k++) { const a = k * 1.05; karte('kahl', [0, 0.12, 0], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], 1, 0.9, [0.6, 1], 0.3); } }
  else if (art === 'busch') { for (let k = 0; k < 5; k++) { const a = k * 1.26 + r() * 0.4; karte('busch', [Math.cos(a) * 0.14, -0.05, Math.sin(a) * 0.14], [Math.cos(a), 0, Math.sin(a)], [Math.sin(a) * 0.16, 1, Math.cos(a) * 0.16], 0.95, 1.05, [0.35, 1], 0.12); } }
  else { const f = art, n = 22, birke = art === 'birke'; stamm(birke ? 0.018 : 0.026, 0.82, birke ? 2 : 1); const yo = birke ? 0.6 : 0.58, H = birke ? 0.4 : 0.42;
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, ph = Math.acos(1 - 2 * u), th = k * 2.399963, R = 0.3, d = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], c = [d[0] * R, yo + d[1] * H * 0.68, d[2] * R], g = birke ? 0.4 : 0.48, a = r() * 6.28; const x = [Math.cos(a), (r() - 0.5) * 0.5, Math.sin(a)], y = [(r() - 0.5) * 0.7, 0.85, (r() - 0.5) * 0.7]; const gh = g * 0.52; karte(f, [c[0] - y[0] * gh / 2, c[1] - y[1] * gh / 2, c[2] - y[2] * gh / 2], x, y, g, gh, [0.42 + 0.35 * (d[1] * 0.5 + 0.5), 0.62 + 0.38 * (d[1] * 0.5 + 0.5)], c[1] * 0.4, [d[0], d[1] * 0.8 + 0.35, d[2]]); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aDet', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I); return g;
}
const inst = (g, name, n, s = 4) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a.array; };

let fernAtlas = null, fernMat = null, nahMat = null;
/** Rendert jede Baumart einmal in einen Atlas; daraus entstehen die Fernbäume */
function backeFernbaeume(renderer) {
  if (fernAtlas) return; nahMat = baumMaterial(); const B = 256, H = 512, n = ARTEN.length, rt = new THREE.WebGLRenderTarget(B * n, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace });
  const alb = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uLaub: { value: TEX.laub }, uBau: { value: TEX.bau } }, vertexShader: nahMat.vertexShader.replace(/w \+= windVersatz[^;]+;/, ''), fragmentShader: `precision highp sampler2DArray; uniform sampler2D uLaub; uniform sampler2DArray uBau; varying vec2 vUv; varying vec3 vN, vW, vD; varying float vTon;
    void main() { vec4 t; if (vD.z > 0.5) { t = texture(uBau, vec3(vUv, 15.0)); t.a = 1.0; if (vD.z > 1.5) t.rgb = mix(vec3(0.62, 0.6, 0.56), t.rgb * 0.7, smoothstep(0.42, 0.3, t.r + 0.12)); } else { t = texture2D(uLaub, vUv); if (t.a < 0.35) discard; } gl_FragColor = vec4(t.rgb * (0.45 + 0.55 * vD.y), 1.0); }` });
  Object.assign(alb.uniforms, Object.fromEntries(Object.entries(nahMat.uniforms).filter(([k]) => !alb.uniforms[k])));
  const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-0.5, 0.5, 1, 0, 0.1, 10); c.position.set(0, 0, 5);
  const alt = renderer.getRenderTarget(), xr = renderer.xr.enabled, tm = renderer.toneMapping, ac = renderer.autoClear, cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha(); renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.setClearColor(0, 0);
  renderer.setRenderTarget(rt); renderer.clear();
  ARTEN.forEach((a, i) => { const g = baumNetz(a); inst(g, 'aOrt', 1).set([0, 0, 0, 1]); inst(g, 'aArt', 1).set([1, 0, 0.5, 1]); g.instanceCount = 1; const m = new THREE.Mesh(g, alb); m.frustumCulled = false; s.add(m); rt.viewport.set(i * B, 0, B, H); rt.scissor.set(i * B, 0, B, H); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(s, c); s.remove(m); g.dispose(); });
  rt.scissorTest = false; renderer.setRenderTarget(alt); renderer.xr.enabled = xr; renderer.toneMapping = tm; renderer.autoClear = ac; renderer.setClearColor(cc, ca);
  fernAtlas = rt.texture; fernMat = fernbaumMaterial(fernAtlas, n);
}

const FZ = 32;
export class Vegetation {
  constructor(renderer, daten, q) {
    backeFernbaeume(renderer); this.d = daten; this.gruppe = new THREE.Group(); this.gruppe.name = 'Vegetation'; this.nahR = q.baumNah; this.letzte = new THREE.Vector3(1e9, 0, 0);
    this.zellen = new Map(); for (const b of daten.baeume) { b.i = ARTEN.indexOf(b.art); const s = Math.floor(b.x / FZ) + ',' + Math.floor(b.z / FZ); if (!this.zellen.has(s)) this.zellen.set(s, []); this.zellen.get(s).push(b); }
    this.nah = {}; const zahl = {}; for (const b of daten.baeume) zahl[b.art] = (zahl[b.art] || 0) + 1;
    for (const a of Object.keys(zahl)) { const max = Math.min(zahl[a], 420), g = baumNetz(a), m = new THREE.Mesh(g, nahMat); this.nah[a] = { m, max, ort: inst(g, 'aOrt', max), art: inst(g, 'aArt', max), n: 0 }; m.frustumCulled = false; m.name = 'Baum-' + a; this.gruppe.add(m); }
    const n = daten.baeume.length, pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); pg.setIndex([0, 1, 2, 0, 2, 3]);
    this.fern = { m: new THREE.Mesh(pg, fernMat), ort: inst(pg, 'aOrt', n || 1), art: inst(pg, 'aArt', n || 1), feld: inst(pg, 'aFeld', n || 1, 1), n: 0 }; this.fern.m.frustumCulled = false; this.fern.m.name = 'Fernbaeume'; this.gruppe.add(this.fern.m);
    this._kraut(q);
  }
  /** Flächen ohne Bewuchs, zum Beispiel unter neuen Gebäuden: [{x, z, hx, hz}] */
  sperre(L) { this.sperren = L; if (this.kr) this.kr.zx.fill(1e9); } _gesperrt(x, z) { return this.sperren?.some((r) => Math.abs(x - r.x) < r.hx && Math.abs(z - r.z) < r.hz); }
  _kraut(q) {
    if (!this.d.def.kraut || !q.kraut) return; const K = this.K = q.kraut, S = this.S = q.krautAbstand, n = K * K, g = new THREE.InstancedBufferGeometry(); const P = [], T = [], I = [];
    for (let k = 0; k < 2; k++) { const a = k * 1.57 + 0.4, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, o = P.length / 3; P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); T.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
    this.kr = { g, ort: inst(g, 'aOrt', n), art: inst(g, 'aArt', n), feld: inst(g, 'aFeld', n), zx: new Int32Array(n).fill(1e9), zz: new Int32Array(n) }; const mat = krautMaterial(); mat.uniforms.uReich.value = K * S * 0.47; const m = this.kr.m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'Kraut'; g.instanceCount = n; this.gruppe.add(m);
  }
  aktualisiere(p, sofort = false) {
    if (sofort || Math.hypot(p.x - this.letzte.x, p.z - this.letzte.z) > 7) {
      this.letzte.copy(p); for (const a in this.nah) this.nah[a].n = 0; const F = this.fern; F.n = 0; const R2 = this.nahR * this.nahR;
      for (const [, l] of this.zellen) for (const b of l) { const dx = b.x - p.x, dz = b.z - p.z, N = this.nah[b.art]; if (dx * dx + dz * dz < R2 && N.n < N.max) { const k = N.n++ * 4; N.ort[k] = b.x; N.ort[k + 1] = b.y; N.ort[k + 2] = b.z; N.ort[k + 3] = b.h; N.art[k] = Math.cos(b.dreh); N.art[k + 1] = Math.sin(b.dreh); N.art[k + 2] = b.ton; N.art[k + 3] = b.b; } else { const k = F.n * 4; F.ort[k] = b.x; F.ort[k + 1] = b.y; F.ort[k + 2] = b.z; F.ort[k + 3] = b.h; F.art[k] = Math.cos(b.dreh); F.art[k + 1] = 0; F.art[k + 2] = b.ton; F.art[k + 3] = b.b; F.feld[F.n++] = b.i; } }
      for (const N of [...Object.values(this.nah), F]) { const g = N.m.geometry; g.instanceCount = N.n; for (const a of ['aOrt', 'aArt', 'aFeld']) if (g.attributes[a]) { const at = g.attributes[a]; at.clearUpdateRanges(); at.addUpdateRange(0, N.n * at.itemSize); at.needsUpdate = true; } N.m.visible = N.n > 0; }
    }
    if (!this.kr) return; const kr = this.kr, d = this.d, S = this.S, K = this.K; const ueber = p.y - d.hoehe(p.x, p.z); kr.m.visible = ueber < 26; if (!kr.m.visible) return;
    const cx = Math.floor(p.x / S), cz = Math.floor(p.z / S); let rest = sofort ? 1e9 : 260; const h = K >> 1;
    let neu = false; for (let j = 0; j < K && rest > 0; j++) for (let i = 0; i < K && rest > 0; i++) { const q = j * K + i, zx = cx - h + (((i - cx + h) % K) + K) % K, zz = cz - h + (((j - cz + h) % K) + K) % K; if (kr.zx[q] === zx && kr.zz[q] === zz) continue; kr.zx[q] = zx; kr.zz[q] = zz; rest--; neu = true;
      const x = (zx + hash2(zx, zz, 5)) * S, z = (zz + hash2(zx, zz, 6)) * S, a = d.frei(x, z, 0.6) && !this._gesperrt(x, z) ? d.def.kraut(x, z, hash2(zx, zz, 7), d) : null, k = q * 4; if (!a) { kr.ort[k + 3] = 0; kr.ort[k + 1] = -999; continue; }
      const f = LAUB[a[0]], s = a[1] * (0.7 + hash2(zx, zz, 8) * 0.6), w = hash2(zx, zz, 9) * 6.283; kr.ort[k] = x; kr.ort[k + 1] = d.hoehe(x, z) - 0.05; kr.ort[k + 2] = z; kr.ort[k + 3] = s; kr.art[k] = Math.cos(w); kr.art[k + 1] = Math.sin(w); kr.art[k + 2] = hash2(zx, zz, 10); kr.art[k + 3] = s * (a[2] || 1.2); kr.feld[k] = f[0] + 0.004; kr.feld[k + 1] = f[1] + 0.004; kr.feld[k + 2] = f[2] - 0.008; kr.feld[k + 3] = f[3] - 0.008; }
    if (neu) for (const a of ['aOrt', 'aArt', 'aFeld']) kr.g.attributes[a].needsUpdate = true;
  }
  entsorge() { this.gruppe.traverse((o) => o.geometry?.dispose()); this.kr?.m.material.dispose(); }
}
