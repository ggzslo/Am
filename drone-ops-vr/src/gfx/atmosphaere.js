import * as THREE from 'three';
import { U, himmelMaterial, niederschlagMaterial, strahlenMaterial } from './materialien.js';
import { hash2, lerp, smooth, clamp, mulberry } from '../core/noise.js';

// Lichtstimmungen nach Sonnenhöhe in Grad: Zenit, Horizont, Sonne, Umgebungslicht, Bodenlicht
const S = [
  [-14, [0.003, 0.006, 0.016], [0.010, 0.016, 0.032], [0.055, 0.075, 0.12], [0.030, 0.040, 0.066], [0.012, 0.014, 0.018]],
  [-7, [0.016, 0.032, 0.085], [0.105, 0.105, 0.150], [0.0, 0.0, 0.0], [0.115, 0.140, 0.215], [0.042, 0.046, 0.056]],
  [-2, [0.045, 0.085, 0.190], [0.480, 0.270, 0.170], [0.10, 0.04, 0.015], [0.150, 0.160, 0.220], [0.050, 0.044, 0.040]],
  [3, [0.095, 0.175, 0.350], [0.850, 0.540, 0.330], [1.25, 0.58, 0.24], [0.270, 0.280, 0.330], [0.085, 0.072, 0.058]],
  [12, [0.125, 0.255, 0.510], [0.780, 0.690, 0.560], [1.95, 1.32, 0.78], [0.380, 0.420, 0.470], [0.120, 0.105, 0.082]],
  [30, [0.110, 0.270, 0.590], [0.560, 0.680, 0.800], [2.20, 1.86, 1.44], [0.440, 0.520, 0.600], [0.150, 0.138, 0.110]],
  [58, [0.095, 0.250, 0.590], [0.500, 0.640, 0.790], [2.40, 2.16, 1.82], [0.480, 0.570, 0.660], [0.165, 0.155, 0.125]]
];
export const WETTER = {
  klar: { name: 'Klar', wolken: 0.12, sonne: 1, grau: 0, nebel: 0.0008, tief: 0, wind: 1.5, nass: 0, schnee: 0, regen: 0, flocken: 0, sicht: 'über 10 km' },
  heiter: { name: 'Heiter', wolken: 0.42, sonne: 0.95, grau: 0.08, nebel: 0.0010, tief: 0, wind: 3, nass: 0, schnee: 0, regen: 0, flocken: 0, sicht: '10 km' },
  morgennebel: { name: 'Morgennebel', wolken: 0.2, sonne: 0.85, grau: 0.05, nebel: 0.0032, tief: 0.013, wind: 0.8, nass: 0.25, schnee: 0, regen: 0, flocken: 0, sicht: '400 m' },
  nebel: { name: 'Dichter Nebel', wolken: 0.9, sonne: 0.3, grau: 0.7, nebel: 0.0085, tief: 0.006, wind: 1.2, nass: 0.4, schnee: 0, regen: 0, flocken: 0, sicht: '250 m' },
  bewoelkt: { name: 'Bewölkt', wolken: 0.85, sonne: 0.34, grau: 0.65, nebel: 0.0017, tief: 0, wind: 4.5, nass: 0, schnee: 0, regen: 0, flocken: 0, sicht: '8 km' },
  regen: { name: 'Regen', wolken: 0.97, sonne: 0.12, grau: 0.85, nebel: 0.0030, tief: 0, wind: 5.5, nass: 1, schnee: 0, regen: 1, flocken: 0, sicht: '3 km' },
  sturm: { name: 'Sturm', wolken: 1, sonne: 0.08, grau: 0.9, nebel: 0.0034, tief: 0, wind: 10, nass: 1, schnee: 0, regen: 1, flocken: 0, sicht: '2 km' },
  schneefall: { name: 'Schneefall', wolken: 0.95, sonne: 0.18, grau: 0.8, nebel: 0.0042, tief: 0, wind: 3, nass: 0, schnee: 1, regen: 0, flocken: 1, sicht: '1 km' },
  winterklar: { name: 'Winterlich klar', wolken: 0.15, sonne: 0.95, grau: 0.05, nebel: 0.0013, tief: 0, wind: 2, nass: 0, schnee: 1, regen: 0, flocken: 0, sicht: '10 km' }
};
const misch = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export class Atmosphaere {
  constructor(q) {
    this.stunde = 10; this.wetter = 'heiter'; this.w = { ...WETTER.heiter }; this.lauf = 0; // Spielstunden je Echtminute
    this.gruppe = new THREE.Group(); this.gruppe.name = 'Atmosphaere';
    this.kuppel = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), himmelMaterial()); this.kuppel.frustumCulled = false; this.kuppel.renderOrder = -10; this.gruppe.add(this.kuppel);
    const mk = (schnee, n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const r = mulberry(5), a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('aZ', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = n; const m = new THREE.Mesh(g, niederschlagMaterial(schnee)); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; this.gruppe.add(m); return m; };
    this.regen = mk(false, q.regen); this.flocken = mk(true, q.regen); this.windPhase = 0; this.wind = new THREE.Vector3(); this.boe = 0; this.windRichtung = 0.6; this.ueberdacht = 0;
    this.stelle();
  }
  baueStrahlen(orte) { // Lichtstrahlen zwischen den Bäumen
    if (this.strahlen) { this.gruppe.remove(this.strahlen); this.strahlen.geometry.dispose(); this.strahlen = null; } if (!orte.length) return;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(orte.length * 4); orte.forEach((o, i) => a.set([o[0], o[1], o[2], 1 + hash2(i, 1) * 2.2], i * 4)); g.setAttribute('aOrt', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = orte.length; this.strahlen = new THREE.Mesh(g, strahlenMaterial()); this.strahlen.frustumCulled = false; this.strahlen.renderOrder = 5; this.gruppe.add(this.strahlen);
  }
  setze({ stunde, wetter, sofort = true }) { if (stunde !== undefined) this.stunde = stunde; if (wetter) this.wetter = wetter; if (sofort) this.w = { ...WETTER[this.wetter] }; this.stelle(); this.geaendert = true; }
  get sonnenhoehe() { return Math.sin((this.stunde - 6) / 12 * Math.PI) * 54; }
  stelle() {
    const e = this.sonnenhoehe, w = this.w; let i = 0; while (i < S.length - 2 && e > S[i + 1][0]) i++; const t = clamp((e - S[i][0]) / (S[i + 1][0] - S[i][0])); const k = [1, 2, 3, 4, 5].map((q) => misch(S[i][q], S[i + 1][q], t));
    const nacht = 1 - smooth(-9, -1, e), hell = lerp(0.02, 0.62, smooth(-9, 25, e)), gr = [hell * 0.62, hell * 0.68, hell * 0.74];
    k[0] = misch(k[0], gr.map((v) => v * 0.55), w.grau); k[1] = misch(k[1], gr.map((v) => v * 0.9), w.grau); k[3] = misch(k[3], gr.map((v) => v * 0.82), w.grau * 0.7);
    U.uZenit.value.set(...k[0]); U.uHorizont.value.set(...k[1]); U.uSonnenfarbe.value.set(...k[2].map((v) => v * w.sonne)); U.uUmgebung.value.set(...k[3]);
    const sn = w.schnee * 0.8; U.uBodenlicht.value.set(...k[4].map((v, j) => lerp(v, k[3][j] * 0.7, sn))); U.uNacht.value = nacht; U.uWolken.value = w.wolken;
    const az = (this.stunde - 12) / 12 * Math.PI, el = e * Math.PI / 180; const s = U.uSonne.value;
    if (e > -5) s.set(-Math.sin(az) * Math.cos(el), Math.max(Math.sin(el), 0.035), Math.cos(az) * Math.cos(el)).normalize(); else s.set(-0.42, 0.62, -0.55).normalize();
    if (this.kuppel) this.kuppel.material.uniforms.uMond.value.set(-0.42, 0.62, -0.55).normalize();
    U.uNebel.value = w.nebel; U.uNebelTief.value = w.tief * (this.wetter === 'morgennebel' ? 1 - smooth(9, 11, this.stunde) : 1); U.uNass.value = w.nass; U.uSchnee.value = w.schnee;
  }
  /** Windvektor am Ort inkl. Böen (m/s) */
  windAn(p, hoehe, ziel) {
    const k = this.w.wind * (0.55 + 0.45 * Math.min(1, hoehe / 25)) * (1 + this.boe * 0.55); const w = this.windRichtung + Math.sin(this.windPhase * 0.23 + p.x * 0.01) * 0.35; return ziel.set(Math.cos(w) * k, Math.sin(this.windPhase * 1.7 + p.z * 0.05) * k * 0.08, Math.sin(w) * k);
  }
  aktualisiere(dt, kamera) {
    U.uZeit.value += dt; this.windPhase += dt; const p = this.windPhase; this.boe = Math.max(0, Math.sin(p * 0.41) * Math.sin(p * 0.173 + 1) * 1.4 + Math.sin(p * 1.3) * 0.25);
    const Z = WETTER[this.wetter]; let bew = false; for (const f of ['wolken', 'sonne', 'grau', 'nebel', 'tief', 'wind', 'nass', 'schnee', 'regen', 'flocken']) { const d = Z[f] - this.w[f]; if (Math.abs(d) > 1e-5) { this.w[f] += d * Math.min(1, dt * 0.12); bew = true; } }
    if (this.lauf) { this.stunde = (this.stunde + dt / 60 * this.lauf) % 24; bew = true; } if (bew) this.stelle();
    U.uWind.value.set(Math.cos(this.windRichtung), Math.sin(this.windRichtung), clamp(this.w.wind * 0.11 * (1 + this.boe * 0.5), 0.06, 1.3), 0);
    const aus = 1 - this.ueberdacht; this.regen.visible = this.w.regen > 0.05 && aus > 0.5; this.regen.material.uniforms.uMenge.value = this.w.regen; this.flocken.visible = this.w.flocken > 0.05 && aus > 0.5; this.flocken.material.uniforms.uMenge.value = this.w.flocken;
    if (this.strahlen) { const e = this.sonnenhoehe, k = smooth(1, 6, e) * (1 - smooth(18, 32, e)) * this.w.sonne * (1 - this.w.grau); this.strahlen.visible = k > 0.03; this.strahlen.material.uniforms.uKraft.value = k; }
    void kamera;
  }
  /** Vorhersage für die Wetterstation: deterministisch aus Spieltag und Stunde */
  static vorhersage(tag, stunden = 6) { const r = []; const f = ['klar', 'heiter', 'heiter', 'bewoelkt', 'regen', 'heiter', 'morgennebel', 'sturm']; for (let i = 0; i < stunden; i++) { const h = Math.floor(hash2(tag, i, 91) * f.length); r.push({ in: i * 4, wetter: f[h], wind: Math.round(WETTER[f[h]].wind * (0.8 + hash2(tag, i, 92) * 0.5) * 3.6) }); } return r; }
}

/** Sonnenschatten in eigener Tiefenkarte. Wird nur bei Bewegung neu gerechnet, nicht in jedem Bild. */
export class Sonnenschatten {
  constructor(renderer, groesse = 1024, reich = 42) {
    this.r = renderer; this.reich = reich; const d = new THREE.DepthTexture(groesse, groesse, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(groesse, groesse, { depthTexture: d, depthBuffer: true }); this.cam = new THREE.OrthographicCamera(-reich, reich, reich, -reich, 1, 220); this.mitte = new THREE.Vector3(1e9, 0, 0); this.sonne = new THREE.Vector3(); this.takt = 0;
    this.tiefe = d; const leer = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); leer.compareFunction = THREE.LessEqualCompare; this.leerRt = new THREE.WebGLRenderTarget(1, 1, { depthTexture: leer, depthBuffer: true }); for (const t of [this.leerRt, this.rt]) { renderer.initRenderTarget(t); } this.leer = leer;
    U.uSchatten.value = leer;
  }
  aktualisiere(szene, p, jedesBild = false) {
    const s = U.uSonne.value, k = U.uSonnenfarbe.value; if (k.x + k.y + k.z < 0.12) { this.aus(); return; }
    const v = p.clone(); if (!jedesBild && this.mitte.distanceTo(v) < 9 && this.sonne.distanceTo(s) < 0.02 && !this.neu) return; this.neu = false;
    this.mitte.copy(v); this.sonne.copy(s); const c = this.cam; c.position.copy(v).addScaledVector(s, 110); c.up.set(0, 1, 0.01); c.lookAt(v); c.updateMatrixWorld(); // auf Texel rasten gegen Flimmern
    const tx = 2 * this.reich / this.rt.width, l = v.clone().applyMatrix4(c.matrixWorldInverse); const ox = Math.round(l.x / tx) * tx - l.x, oy = Math.round(l.y / tx) * tx - l.y; void ox; void oy;
    U.uPass.value = 1; U.uSchattenAn.value = 0; U.uSchatten.value = this.leer; const alt = this.r.getRenderTarget(), xr = this.r.xr.enabled, tm = this.r.toneMapping; this.r.xr.enabled = false; this.r.toneMapping = THREE.NoToneMapping; this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(szene, c); this.r.setRenderTarget(alt); this.r.xr.enabled = xr; this.r.toneMapping = tm; U.uPass.value = 0; U.uSchattenAn.value = 1; U.uSchatten.value = this.tiefe;
    U.uSchattenM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
  aus() { U.uSchattenAn.value = 0; U.uSchatten.value = this.leer; }
}
