import * as THREE from 'three';
import { GROESSE, RASTER, ZELLE } from '../world/gelaendedaten.js';
import { bodenMaterial, wasserMaterial, U } from './materialien.js';
import { B } from './layers.js';

const CH = 32; // Zellen je Abschnitt

export class Gelaende {
  constructor(daten, karte) {
    this.d = daten; this.gruppe = new THREE.Group(); this.gruppe.name = 'Gelaende'; const def = daten.def;
    this.mat = bodenMaterial({ schichten: def.schichten.map((s) => B[s]), karte, groesse: GROESSE, farbton: def.farbton });
    this.abschnitte = []; const n = (RASTER - 1) / CH;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const nah = new THREE.Mesh(this._netz(i * CH, j * CH, 1), this.mat), mit = new THREE.Mesh(this._netz(i * CH, j * CH, 4), this.mat);
      for (const m of [nah, mit]) { m.matrixAutoUpdate = false; m.visible = false; this.gruppe.add(m); }
      this.abschnitte.push({ x: (i + 0.5) * CH * ZELLE - GROESSE / 2, z: (j + 0.5) * CH * ZELLE - GROESSE / 2, nah, mit });
    }
    this.gruppe.add(this._ferne());
  }
  _netz(i0, j0, s) {
    const m = CH / s + 1, P = [], N = [], I = [], d = this.d, e = ZELLE * s;
    const V = (i, j, ab) => { const x = i * ZELLE - GROESSE / 2, z = j * ZELLE - GROESSE / 2; P.push(x, d.hoehe(Math.min(x, GROESSE / 2 - 0.01), Math.min(z, GROESSE / 2 - 0.01)) - ab, z); const k = d.normal(x, z, ZELLE); N.push(k[0] * 127, k[1] * 127, k[2] * 127, 0); };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) V(i0 + i * s, j0 + j * s, 0);
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const q = j * m + i; I.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); }
    // Schürze gegen Risse zwischen Detailstufen
    const rand = [[(k) => [k, 0], 0], [(k) => [m - 1, k], 0], [(k) => [m - 1 - k, m - 1], 0], [(k) => [0, m - 1 - k], 0]];
    for (const [f] of rand) for (let k = 0; k < m - 1; k++) { const [a, b] = f(k), [c, g] = f(k + 1), st = P.length / 3; V(i0 + a * s, j0 + b * s, e * 0.35 + 0.5); V(i0 + c * s, j0 + g * s, e * 0.35 + 0.5); const A = b * m + a, B0 = g * m + c; I.push(A, B0, st, B0, st + 1, st); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(N.map(Math.round)), 4), 3, 0, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); g.computeBoundingSphere(); return g;
  }
  /** Landschaft jenseits des spielbaren Gebiets bis zum Horizont */
  _ferne() {
    const P = [], N = [], I = [], ro = this.d.def.hoehe, R = [0, 60, 150, 280, 460, 700, 1050, 1500], S = 24; const K = GROESSE / 2;
    const pkt = (r, k) => { const s = Math.floor(k / S) % 4, t = (k % S) / S * 2 - 1, q = K + r; return [[t * q, -q], [q, t * q], [-t * q, q], [-q, -t * q]][s]; };
    R.forEach((r, ri) => { for (let k = 0; k <= S * 4; k++) { const [x, z] = pkt(r, k % (S * 4)), y = (ri ? ro(x, z) : this.d.hoehe(Math.max(-K, Math.min(K - 0.01, x)), Math.max(-K, Math.min(K - 0.01, z)))) + (this.d.def.ferne?.(r) || 0) - (ri ? 0 : 0.4); P.push(x, y, z); const e = 12, a = ro(x - e, z) - ro(x + e, z), b = ro(x, z - e) - ro(x, z + e), l = Math.hypot(a, 2 * e, b); N.push(a / l, 2 * e / l, b / l); if (ri && k) { const q = P.length / 3 - 1, w = q - (S * 4 + 1); I.push(w - 1, w, q - 1, w, q, q - 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const m = new THREE.Mesh(g, this.mat); m.name = 'Ferne'; return m;
  }
  /** Detailstufen nach Kameraabstand */
  aktualisiere(p, reich = 190) { for (const a of this.abschnitte) { const d = Math.max(Math.abs(p.x - a.x), Math.abs(p.z - a.z)), nah = d < reich; a.nah.visible = nah; a.mit.visible = !nah; } }
  entsorge() { this.gruppe.traverse((o) => o.geometry?.dispose()); this.mat.dispose(); }
}

export function baueWasser(daten, o) {
  const n = RASTER, t = new Uint8Array(n * n), y = daten.def.wasserY; for (let i = 0; i < n * n; i++) t[i] = Math.max(0, Math.min(255, (y - daten.H[i]) / 8 * 255));
  const tex = new THREE.DataTexture(t, n, n, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const G = o.weit ? 3600 : GROESSE, m = new THREE.Mesh(new THREE.PlaneGeometry(G, G, 1, 1).rotateX(-Math.PI / 2), wasserMaterial({ ...o, tiefe: tex, groesse: GROESSE })); m.position.y = y; m.renderOrder = 2; m.name = 'Wasser'; return m;
}
export { U };
