// Lädt und verwaltet ein Spielgebiet: Gelände, Wasser, Bewuchs, Bauten, Kollision.
import * as THREE from 'three';
import { baueGelaendedaten, GROESSE } from './gelaendedaten.js';
import { Gelaende, baueWasser } from '../gfx/gelaende.js';
import { Vegetation } from '../gfx/vegetation.js';
import { Kit } from '../gfx/kit.js';
import { bauMaterial, tafelMaterial, U, glasMaterial, bodenMaterial, fallMaterial, leuchtMaterial } from '../gfx/materialien.js';
import { leinwandTextur } from '../gfx/texturen.js';
import { Kollisionswelt } from '../core/kollision.js';
import { hash2 } from '../core/noise.js';
import { B } from '../gfx/layers.js';
import { S, schrift } from '../ui/stil.js';

export const GEBIETE = {
  wald: () => import('./gebiete/wald.js'), industrie: () => import('./gebiete/industrie.js'), berge: () => import('./gebiete/berge.js'),
  kueste: () => import('./gebiete/kueste.js'), rennpark: () => import('./gebiete/rennpark.js'), emsland: () => import('./gebiete/emsland.js')
};
export const GEBIET_INFO = [
  { id: 'wald', name: 'Wald und Flugplatz', level: 1, text: 'Dein Heimatplatz mit Hangar 01, dichtem Wald und dem See.' }, { id: 'rennpark', name: 'Motocross- und Rennpark', level: 3, text: 'Sprungschanzen, Tribünen, ein Tunnel und beleuchtete Flugtore.' },
  { id: 'emsland', name: 'Flusslandschaft Emsland', level: 5, text: 'Fluss, Kanal, Schleuse, Felder, Höfe und Windräder.' }, { id: 'berge', name: 'Berglandschaft', level: 8, text: 'Schluchten, Wasserfall, Berghütten, Seilbahn und Schneegipfel.' },
  { id: 'industrie', name: 'Verlassenes Industriegelände', level: 10, text: 'Fabrikhallen, Rohrleitungen, Kräne und ein Förderturm.' }, { id: 'kueste', name: 'Küstenregion', level: 12, text: 'Leuchtturm, Hafen, Inseln, Strand und ein Schiffswrack.' }
];

let matBau, matFlach, matInnen; export const nachtLampen = [0, 1, 2, 3].map(() => new THREE.Vector3());
export function weltMaterialien(relief = false) {
  if (!matBau) { matBau = bauMaterial({ lampen: nachtLampen, relief }); matFlach = bauMaterial({ lampen: nachtLampen }); matFlach.polygonOffset = true; matFlach.polygonOffsetFactor = -3; matFlach.polygonOffsetUnits = -8; matInnen = matBau; }
  return { bau: matBau, flach: matFlach, innen: matInnen };
}

let laternenM;
/** Lichtflecken am Boden und Schein um die Lampenköpfe, nur nachts sichtbar. L: [{x, y, z, u: Bodenhöhe}] */
export function laternen(L) {
  laternenM ||= new THREE.ShaderMaterial({ uniforms: { uNacht: U.uNacht, uNebel: U.uNebel }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12,
    vertexShader: 'attribute vec3 aEcke; uniform float uNacht, uNebel; varying vec2 vE; varying float vS; void main() { vE = aEcke.xy; vS = aEcke.z; vec4 v = viewMatrix * vec4(position, 1.0); if (vS > 0.5) { v.xy += aEcke.xy * (0.9 + 60.0 * uNebel); v.z += 0.4; } gl_Position = uNacht < 0.05 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v; }',
    fragmentShader: 'uniform float uNacht; varying vec2 vE; varying float vS; void main() { float d = 1.0 - min(1.0, length(vE)); gl_FragColor = vec4(vec3(1.0, 0.72, 0.4) * uNacht * (vS > 0.5 ? d * d * d * 0.7 : d * d * (3.0 - 2.0 * d) * 0.42), 1.0); }' });
  const P = [], E = [], I = []; for (const l of L) for (const s of [0, 1]) { const n = P.length / 3, r = 9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { if (s) P.push(l.x, l.y, l.z); else P.push(l.x + a * r, l.u + 0.13, l.z - b * r); E.push(a, b, s); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aEcke', new THREE.Float32BufferAttribute(E, 3)); g.setIndex(I); const m = new THREE.Mesh(g, laternenM); m.name = 'Laternen'; m.renderOrder = 4; m.frustumCulled = false; return m;
}
export class Gebiet {
  constructor(def, daten) { this.def = def; this.d = daten; this.gruppe = new THREE.Group(); this.gruppe.name = 'Gebiet-' + def.id; this.kits = []; this.bewegt = []; this.loecher = []; this.unten = []; this.schilder = []; this.kol = new Kollisionswelt((x, z) => this.d.hoehe(x, z)); }
  /** Aufbau ohne Grafik: genügt für Physik, Bot und Tests */
  static async daten(id) { const def = (await GEBIETE[id]()).default; return new Gebiet(def, baueGelaendedaten(def)); }
  baueWelt() {
    this.def.bauen(this); for (const { k } of this.kits) for (const c of k.kollider) this.kol.add(c);
    for (const b of this.d.baeume) if (!b.ohneK) this.kol.add({ typ: 'zyl', x: b.x, y: b.y, z: b.z, r: Math.max(0.16, b.h * 0.017), h: b.h * 0.92, baum: true });
    if (this.loecher.length) this._untergrundRegeln(); return this;
  }
  _untergrundRegeln() {
    const roh = (x, z) => this.d.hoehe(x, z), L = this.loecher, K = this.kol, in_ = (r, x, z) => Array.isArray(r) ? r.some((q) => in_(q, x, z)) : Math.abs(x - r.x) < r.hx && Math.abs(z - r.z) < r.hz;
    const basis = K.boden.bind(K), kugel = K.kugel.bind(K); K.hoehe = roh;
    K.boden = (x, z, y = 1e9) => { for (const l of L) if (in_(l.offen, x, z) || (in_(l.kammer, x, z) && y < roh(x, z) - 0.4)) { const h = K.hoehe; K.hoehe = () => -999; const r = basis(x, z, y); K.hoehe = h; return r; } return basis(x, z, y); };
    K.kugel = (p, r, a) => { for (const l of L) if (in_(l.offen, p.x, p.z) || (in_(l.kammer, p.x, p.z) && p.y < roh(p.x, p.z) - 0.3)) { const h = K.hoehe; K.hoehe = () => -999; const e = kugel(p, r, a); K.hoehe = h; return e; } return kugel(p, r, a); };
  }
  // ---- Schnittstelle für die Gebietsdefinitionen
  h(x, z) { return this.d.hoehe(x, z); }
  kit(name, mat = 'bau', o = {}) { const k = new Kit(); this.kits.push({ k, name, mat, ...o }); return k; }
  kollider(k) { this.kol.add(k); return k; }
  windsack(p) { this.windsackOrt = p; }
  untergrund(offen, kammer, y) { this.loecher.push({ offen, kammer, y }); }
  schild(x, y, z, ry, b, h, text, o = {}) { this.schilder.push({ x, y, z, ry, b, h, text, o }); }
  dreher(o) { this.bewegt.push(o); return o; } // {kit(k), x,y,z, achse, tempo, ry, kollider?}
  wasserfall(pts, b) { (this.faelle ||= []).push({ pts, b }); } // folgt dem Gelände bergab
  // ---- Grafik
  async baueGrafik(renderer, lader, q) {
    const karte = await lader.loadAsync(`./assets/karten/${this.def.id}.ktx2`); karte.wrapS = karte.wrapT = THREE.ClampToEdgeWrapping; karte.anisotropy = 4; karte.colorSpace = THREE.NoColorSpace;
    this.karte = karte; this.gel = new Gelaende(this.d, karte); this.gruppe.add(this.gel.gruppe); this._schneideLoecher();
    if (this.def.wasserY !== undefined) { this.wasser = baueWasser(this.d, this.def.wasser || {}); this.gruppe.add(this.wasser); }
    this.veg = new Vegetation(renderer, this.d, q); this.gruppe.add(this.veg.gruppe); this.q = q;
    const M = weltMaterialien(q.relief), masten = []; this.dreiecke = 0;
    for (const { k, name, mat, sicht } of this.kits) { if (k.leer) continue; const m = k.baue(M[mat] || M.bau, name); m.matrixAutoUpdate = false; m.userData.sicht = sicht; this.dreiecke += k.dreiecke; this.gruppe.add(m); if (k.masten) masten.push(...k.masten); } if (masten.length) this.gruppe.add(laternen(masten));
    for (const s of this.schilder) this._schild(s);
    for (const b of this.bewegt) { const k = new Kit(); b.kit(k); b.netz = k.baue(M.bau, b.name || 'bewegt'); b.netz.position.set(b.x, b.y, b.z); b.netz.rotation.set(b.rx || 0, b.ry || 0, 0, 'YXZ'); this.gruppe.add(b.netz); }
    for (const f of this.faelle || []) this._fall(f); if (this.leuchtfeuer) this._feuer();
    if (this.windsackOrt) this._windsack(); this.kits = this.kits.map(({ name, mat }) => ({ name, mat }));
    const st = []; for (let i = 0; i < 260 && this.d.baeume.length; i++) { const b = this.d.baeume[Math.floor(hash2(i, 3) * this.d.baeume.length)]; if (b.h > 9) st.push([b.x + 3, b.y, b.z + 2]); } this.strahlenOrte = st; return this;
  }
  /** Wasserstand ändern, z. B. für Hochwasser */
  setzeWasser(y) { if (this.def.wasserY === undefined || this.def.wasserY === y) return; this.pegel ??= this.def.wasserY; this.def.wasserY = y; if (!this.wasser) return; const alt = this.wasser.material.uniforms; this.wasser.removeFromParent(); this.wasser.geometry.dispose(); const n = baueWasser(this.d, this.def.wasser || {}); n.material.uniforms.uSpiegel.value = alt.uSpiegel.value; n.material.uniforms.uSpiegelAn.value = alt.uSpiegelAn.value; this.wasser.material.dispose(); this.wasser = n; this.gruppe.add(n); }
  _schneideLoecher() { // Treppenschacht aus dem Gelände schneiden (nur betroffene Abschnitte bekommen den teureren Shader)
    for (const l of this.loecher) for (const a of this.gel.abschnitte) { if (Math.abs(a.x - l.offen.x) > 70 || Math.abs(a.z - l.offen.z) > 70) continue; const m = this.gel.mat.clone(); m.uniforms = { ...this.gel.mat.uniforms, uLoch: { value: new THREE.Vector4(l.offen.x, l.offen.z, l.offen.hx, l.offen.hz) } }; m.fragmentShader = m.fragmentShader.replace('varying vec3 vW, vN;', 'varying vec3 vW, vN; uniform vec4 uLoch;').replace('void main() {', 'void main() { vec2 lo = abs(vW.xz - uLoch.xy); if (lo.x < uLoch.z && lo.y < uLoch.w) discard;'); a.nah.material = a.mit.material = m; } }
  _schild({ x, y, z, ry, b, h, text, o }) { const px = 220, t = leinwandTextur(Math.min(1024, Math.round(b * px)), Math.round(Math.min(1024, b * px) * h / b), (g, w, hh) => { g.fillStyle = o.grund || S.flaeche; g.fillRect(0, 0, w, hh); g.fillStyle = o.farbe || S.papier; g.fillRect(0, hh * 0.9, w, hh * 0.1); g.fillStyle = o.schrift || S.papier; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = hh * 0.56; g.font = schrift(s, true); const l = g.measureText(text).width; if (l > w * 0.9) s *= w * 0.9 / l; g.font = schrift(s, true); g.fillText(text, w / 2, hh * 0.47); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), tafelMaterial(t, { leuchtet: o.leuchtet || 0 })); m.position.set(x, y, z); m.rotation.y = ry; this.gruppe.add(m); return m; }
  _fall({ pts, b }) { const P = [], T = [], I = [], v = pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), c = new THREE.CatmullRomCurve3(v), n = 48; let l = 0, alt = null; for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n), qx = -t.z * b / 2, qz = t.x * b / 2, mit = this.h(p.x, p.z); if (alt) l += Math.hypot(p.x - alt.x, mit - alt.y, p.z - alt.z); alt = { x: p.x, y: mit, z: p.z }; for (const s of [-1, 1]) { P.push(p.x + qx * s, Math.max(mit, this.h(p.x + qx * s * 0.8, p.z + qz * s * 0.8) * 0.4 + mit * 0.6) + 0.9, p.z + qz * s); T.push((s + 1) / 2, -l / 9); } if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, fallMaterial()); m.name = 'Wasserfall'; m.renderOrder = 4; this.gruppe.add(m); }
  _feuer() { const L = this.leuchtfeuer, g = new THREE.ConeGeometry(7, 130, 20, 1, true); g.translate(0, -65, 0); g.rotateX(-Math.PI / 2); const G = new THREE.Group(); G.position.set(L.x, L.y, L.z); for (const r of [0, Math.PI]) { const m = new THREE.Mesh(g, leuchtMaterial({ farbe: 0xffdf9a, staerke: 0.5, deck: 0.1, additiv: true, doppelt: true })); m.rotation.y = r; G.add(m); } this.gruppe.add(G); this.feuer = G; }
  _windsack() { const k = new Kit(), n = 5; for (let i = 0; i < n; i++) k.zyl('plane', 0.34 - i * 0.045, 0.295 - i * 0.045, 0.55, i * 0.55 + 0.3, 0, 0, { achse: 'x', offen: true, seg: 12, farbe: i % 2 ? 0xe9e7e0 : 0xe2661c }); const m = this.sack = k.baue(weltMaterialien().bau, 'Windsack'); m.material.side = THREE.FrontSide; m.position.set(this.windsackOrt.x, this.windsackOrt.y, this.windsackOrt.z); this.gruppe.add(m); }
  aktualisiere(dt, p, wind) {
    const n = U.uNacht?.value ?? 0, L = nachtLampen; L[0].set(1, 0.76, 0.46).multiplyScalar(n); L[1].set(1, 0.84, 0.62); L[2].copy(U.uUmgebung.value).multiplyScalar(0.9); // Laternen, Innenlicht, Tageslicht im Treppenschacht
    if (this.gel) { this.gel.aktualisiere(p, this.q.sichtNah); this.veg.aktualisiere(p); }
    for (const b of this.bewegt) { b.t = (b.t || 0) + dt; b.zustand?.(b, dt, wind); if (b.netz) { if (b.achse) b.netz.rotation[b.achse] += dt * (typeof b.tempo === 'function' ? b.tempo(b, wind) : b.tempo); if (b.px !== undefined) b.netz.position.set(b.px, b.py, b.pz); } if (b.koll && b.px !== undefined) this.kol.bewege(b.koll, b.px + (b.kox || 0), b.py + (b.koy || 0), b.pz + (b.koz || 0), b.kry); }
    if (this.feuer) { this.feuer.rotation.y += dt * 0.5; this.feuer.visible = (U.uNacht?.value ?? 0) > 0.35; }
    if (this.sack && wind) { const v = Math.hypot(wind.x, wind.z); this.sack.rotation.set(0, -Math.atan2(wind.z, wind.x), -1.25 + Math.min(1.2, v * 0.16) + Math.sin(U.uZeit.value * 5) * 0.03 * v * 0.3, 'YXZ'); }
  }
  entsorge() { if (this.pegel !== undefined) this.def.wasserY = this.pegel; this.gel?.entsorge(); this.veg?.entsorge(); this.karte?.dispose(); this.wasser?.material.dispose(); this.spiegel?.dispose(); this.gruppe.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material?.uniforms?.uBild) { o.material.uniforms.uBild.value?.dispose?.(); o.material.dispose(); } }); this.gruppe.removeFromParent(); }
}
export { glasMaterial, bodenMaterial, B, GROESSE };
