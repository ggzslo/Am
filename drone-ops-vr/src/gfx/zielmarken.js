// Zielhilfen im Raum (Ringe, Lichtsäulen, Richtungspfeil) und sichtbare Streckenbauteile.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { leuchtMaterial, U, tafelMaterial, fallMaterial } from './materialien.js';
import { leinwandTextur, TEX } from './texturen.js';
import { STRECKENTEILE } from '../strecke/strecke.js';
import { S, schrift } from '../ui/stil.js';

const OR = 0xff7a1f;
let saeuleMat; const saeule = () => saeuleMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uZeit: U.uZeit, uF: { value: new THREE.Vector3(1, 0.3, 0.05) } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform float uZeit; uniform vec3 uF; varying vec2 u; void main(){float a=pow(1.0-u.y,1.6)*(0.3+0.12*sin(u.y*40.0-uZeit*5.0)); gl_FragColor=vec4(uF*a,1.0);}' });

export class Zielmarken {
  constructor(szene) {
    this.g = new THREE.Group(); this.g.name = 'Zielmarken'; szene.add(this.g); const m = leuchtMaterial({ farbe: OR, staerke: 1.5, deck: 0.9, doppelt: true }), m2 = leuchtMaterial({ farbe: 0xffb27a, staerke: 0.9, deck: 0.35, doppelt: true });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 8, 48), m); this.ring2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 48), m2); this.platz = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), m); this.fang = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 40).rotateX(-Math.PI / 2), m2); this.saeule = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), saeule()); this.saeule.renderOrder = 7;
    const p = new THREE.Shape(); p.moveTo(0, 0.5); p.lineTo(0.3, 0); p.lineTo(0.1, 0.06); p.lineTo(0.1, -0.42); p.lineTo(-0.1, -0.42); p.lineTo(-0.1, 0.06); p.lineTo(-0.3, 0); p.closePath(); this.pfeil = new THREE.Mesh(new THREE.ExtrudeGeometry(p, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035).rotateX(-Math.PI / 2), leuchtMaterial({ farbe: OR, staerke: 1.25 })); this.pfeil.name = 'Zielpfeil'; this.pfeil.visible = false; szene.add(this.pfeil);
    this.punkte = Array.from({ length: 12 }, () => { const q = new THREE.Mesh(this.ring2.geometry, m2); q.visible = false; this.g.add(q); return q; }); this.g.add(this.ring, this.ring2, this.platz, this.fang, this.saeule); this.aus();
  }
  aus() { for (const o of [this.ring, this.ring2, this.platz, this.fang, this.saeule, ...this.punkte]) o.visible = false; this.pfeil.visible = false; }
  /** z = Ziel des Einsatzes, von = Blickpunkt (Kamera), extra = weitere offene Punkte */
  zeige(z, von, extra = [], zeit = 0) {
    this.aus(); if (!z) return; const d = Math.atan2(von.x - z.x, von.z - z.z); const saeule = (x, y, zz, r, h) => { this.saeule.visible = true; this.saeule.position.set(x, y, zz); this.saeule.scale.set(r, h, r); };
    if (z.art === 'punkt' || z.art === 'messen' || z.art === 'hoehe') { const r = z.r * (z.art === 'messen' ? 1 : 0.62); this.ring.visible = this.ring2.visible = true; this.ring.position.set(z.x, z.y, z.z); this.ring.rotation.set(0, d, 0); this.ring.scale.setScalar(r); this.ring2.position.copy(this.ring.position); this.ring2.rotation.set(0, d + Math.PI / 2 * 0, zeit * 0.4); this.ring2.scale.setScalar(r * (1.12 + Math.sin(zeit * 2.4) * 0.05)); if (z.art === 'messen') { this.ring2.rotation.set(Math.PI / 2, 0, 0); } }
    else if (z.art === 'platz' || z.art === 'fracht') { this.platz.visible = true; this.platz.position.set(z.x, z.y + 0.06, z.z); this.platz.scale.setScalar(Math.max(1, z.r)); this.fang.visible = true; this.fang.position.copy(this.platz.position); this.fang.scale.setScalar(Math.max(1, z.r) * (0.35 + (zeit * 0.5 % 1) * 0.6)); saeule(z.x, z.y, z.z, z.art === 'fracht' ? 0.5 : Math.max(1, z.r), 26); }
    else if (z.art === 'foto' || z.art === 'folgen' || z.art === 'fuehren') { this.fang.visible = true; this.fang.position.set(z.x, z.y - 0.4, z.z); this.fang.scale.setScalar(1.6 + Math.sin(zeit * 3) * 0.15); }
    extra.forEach((p, i) => { const q = this.punkte[i]; if (!q || (p.x === z.x && p.z === z.z)) return; q.visible = true; q.position.set(p.x, p.y, p.z); q.rotation.set(0, Math.atan2(von.x - p.x, von.z - p.z), 0); q.scale.setScalar(p.r * 0.62); });
  }
  zeigePfeil(z, ort, skala = 1) { if (!z) { this.pfeil.visible = false; return; } const dx = z.x - ort.x, dy = z.y - ort.y, dz = z.z - ort.z, h = Math.hypot(dx, dz); this.pfeil.visible = Math.hypot(h, dy) > Math.max(5, (z.r || 3) * 1.1); this.pfeil.position.copy(ort); this.pfeil.rotation.set(Math.atan2(dy, h) * 0.75, Math.atan2(-dx, -dz), 0, 'YXZ'); this.pfeil.scale.setScalar(skala); }
}

let banner; const bannerMat = (t) => (banner ||= {})[t] ||= tafelMaterial(leinwandTextur(512, 64, (g, b, h) => { g.fillStyle = t === 'ZIEL' ? S.papier : S.grund; g.fillRect(0, 0, b, h); if (t === 'ZIEL') { g.fillStyle = S.grund; for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 16 + (i > 7 && i < 24 ? 1e4 : 0), j * 16, 16, 16); } g.fillStyle = t === 'ZIEL' ? S.grund : S.orange; g.font = schrift(42, true); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, b / 2, h / 2 + 3); }), { leuchtet: 0.25 });

/** Zeichnet ein Streckenbauteil in den Kit k (statischer Teil) */
export function baueTeil(k, p, o = {}) {
  const A = STRECKENTEILE[p.t], s = p.s || 1, ST = o.farbe || 0x2b2f32, W = 0xece7db, O = 0xe2661c;
  const B = (e, b, h, t, x, y, z, q = {}) => k.box(e, b * s, h * s, t * s, x * s, y * s, z * s, q), Z = (e, r1, r2, h, x, y, z, q = {}) => k.zyl(e, r1 * s, r2 * s, h * s, x * s, y * s, z * s, q), R = (e, pts, r, q) => k.rohr(e, pts.map((v) => v.map((w) => w * s)), r * s, q);
  k.in(p.x, p.y, p.z, p.ry, () => {
    if (p.t === 'ring') { const { hb, my } = A.tor; k.netz('lack', new THREE.TorusGeometry((hb + 0.12) * s, 0.09 * s, 8, 40), 0, my * s, 0, { farbe: ST }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; B('stahl', 0.1, 0.26, 0.22, Math.cos(a) * (hb + 0.14), my + Math.sin(a) * (hb + 0.14) - 0.13, 0, { farbe: O }); } }
    else if (A.tor && p.t !== 'tunnel') { const { hb, hh, my } = A.tor, h = my + hh; for (const x of [-1, 1]) { B('stahl', 0.2, h, 0.2, x * (hb + 0.12), 0, 0, { farbe: ST }); B('beton', 0.6, 0.14, 0.7, x * (hb + 0.12), 0, 0); for (let i = 0; i < 4; i++) B('lack', 0.21, h / 9, 0.21, x * (hb + 0.12), (i * 2 + 0.6) * h / 8.4, 0, { farbe: O }); } B('lack', hb * 2 + 0.5, 0.44, 0.16, 0, h + 0.03, 0, { farbe: ST }); if (p.t === 'zeit') B('lack', 0.3, 0.22, 0.3, 0, h + 0.47, 0, { farbe: O }); if (p.t === 'wasserfall') Z('stahl', 0.09, 0.09, hb * 2, 0, h - 0.06, 0, { achse: 'x', farbe: 0x35607a }); }
    else if (p.t === 'tunnel') { for (let i = 0; i <= 5; i++) { const z = -5 + i * 2; for (const x of [-1, 1]) B('stahl', 0.14, 3.5, 0.14, x * 1.95, 0, z, { farbe: ST }); B('stahl', 4.04, 0.14, 0.14, 0, 3.5, z, { farbe: ST }); } for (const x of [-1, 1]) B('plane', 0.04, 3.4, 10, x * 1.98, 0, 0, { farbe: 0x59603f, teile: 1.2 }); B('plane', 4, 0.04, 10, 0, 3.6, 0, { farbe: 0x59603f, teile: 1.2 }); for (const z of [-5, 5]) for (const x of [-1, 1]) B('lack', 0.18, 3.5, 0.06, x * 1.95, 0, z, { farbe: O }); }
    else if (p.t === 'slalom') { for (let i = 0; i < 10; i++) Z('lack', 0.06, 0.06, 0.5, 0, i * 0.5, 0, { farbe: i % 2 ? W : O, seg: 9 }); Z('gummi', 0.2, 0.26, 0.12, 0, 0, 0); } else if (p.t === 'container') { B('wellblech', 6.06, 2.6, 2.44, 0, 0, 0, { farbe: 0x8a4a2c, uv: 1 }); for (const x of [-1, 1]) for (const z of [-1, 1]) B('stahl', 0.16, 2.62, 0.16, x * 2.98, 0, z * 1.17, { farbe: 0x6b3a24 }); }
    else if (p.t === 'bruecke') { B('bretter', 10, 0.16, 2.6, 0, 3.6, 0, { quer: true }); for (const z of [-1, 1]) { B('stahl', 10, 0.24, 0.12, 0, 3.4, z * 1.24, { farbe: ST }); R('stahl', [[-5, 4.7, z * 1.24], [5, 4.7, z * 1.24]], 0.035, { farbe: O, seg: 6 }); for (let i = 0; i <= 5; i++) B('stahl', 0.05, 1, 0.05, -5 + i * 2, 3.7, z * 1.24, { farbe: O }); for (const x of [-1, 1]) { Z('stahl', 0.12, 0.14, 3.6, x * 4.7, 0, z * 1.1, { farbe: ST }); } } for (const x of [-1, 1]) R('stahl', [[x * 4.7, 0.3, -1.1], [x * 4.7, 3.3, 1.1]], 0.04, { farbe: ST, seg: 5 }); }
    else if (p.t === 'start') { B('stahl', 3.2, 0.24, 3.2, 0, 0, 0, { farbe: ST, teile: 0.8 }); B('gummi', 2.8, 0.01, 2.8, 0, 0.24, 0, { farbe: 0x24272a }); for (const [x, z, b, t] of [[0, 1.45, 3, 0.1], [0, -1.45, 3, 0.1], [1.45, 0, 0.1, 3], [-1.45, 0, 0.1, 3]]) B('glatt', b, 0.014, t, x, 0.242, z, { farbe: O, glut: 90 }); }
    else if (p.t === 'markierung') { for (const x of [-1, 1]) Z('stahl', 0.04, 0.04, 1.2, x * 0.7, 0, 0, { farbe: ST }); B('lack', 1.9, 0.75, 0.07, 0, 1.2, 0, { farbe: 0x1b1c1e }); for (let i = 0; i < 3; i++) for (const y of [-1, 1]) B('glatt', 0.09, 0.36, 0.02, -0.5 + i * 0.5, 1.4 + y * 0.12, 0.045, { rz: y * 0.7, farbe: O, glut: 120 }); }
    else if (p.t === 'rotor') { Z('stahl', 0.14, 0.18, 2.25, 0, 0, 0, { farbe: ST }); Z('gummi', 0.5, 0.6, 0.12, 0, 0, 0); } else if (p.t === 'pendel') { B('stahl', 6.8, 0.1, 0.2, 0, 0, 0, { farbe: ST }); B('stahl', 6.8, 0.1, 0.12, 0, 3.2, 0, { farbe: ST }); for (const x of [-1, 1]) B('stahl', 0.14, 3.3, 0.14, x * 3.4, 0, 0, { farbe: ST }); }
  });
}
function beweglich(p) { const k = new Kit(), s = p.s || 1; if (p.t === 'pendel') { for (let i = 0; i < 5; i++) k.box('lack', 1.4 * s, 0.6 * s, 0.7 * s, 0, (-1.5 + i * 0.6) * s, 0, { farbe: i % 2 ? 0xece7db : 0xe2661c }); } else for (let i = 0; i < 7; i++) k.box('lack', 0.75 * s, 0.28 * s, 0.28 * s, (-2.25 + i * 0.75) * s, -0.14 * s, 0, { farbe: i % 2 ? 0xece7db : 0xe2661c }); return k; }

export class StreckenBild {
  constructor(szene, strecke, material, { nacht = false } = {}) {
    this.s = strecke; this.g = new THREE.Group(); this.g.name = 'Strecke'; szene.add(this.g); this.mat = material; this.ablage = []; void nacht; this.baue();
  }
  baue() {
    const s = this.s, k = new Kit(); for (const p of s.d.teile) baueTeil(k, p); if (!k.leer) { this.netz = k.baue(this.mat, 'Strecke'); this.g.add(this.netz); } this.bewegt = s.bewegt.map((p) => { const m = beweglich(p).baue(this.mat, 'Hindernis'); this.g.add(m); return { p, m }; });
    for (const p of s.d.teile) { const A = STRECKENTEILE[p.t], q = p.s || 1; if (p.t === 'wasserfall') { const m = new THREE.Mesh(new THREE.PlaneGeometry(A.tor.hb * 2 * q, (A.tor.my + A.tor.hh) * q), fallMaterial()); m.position.set(p.x, p.y + (A.tor.my + A.tor.hh) * q / 2, p.z); m.rotation.y = p.ry; m.renderOrder = 6; this.g.add(m); } if (p.t === 'ziel' || p.t === 'zeit') for (const d of [0, Math.PI]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(A.tor.hb * 1.8 * q, 0.36 * q), bannerMat(p.t === 'ziel' ? 'ZIEL' : 'ZEIT')); m.position.set(p.x + Math.sin(p.ry + d) * 0.1 * q, p.y + (A.tor.my + A.tor.hh + 0.25) * q, p.z + Math.cos(p.ry + d) * 0.1 * q); m.rotation.y = p.ry + d; this.g.add(m); } }
    // Leuchtrahmen: ein Netz je Tor, Material nach Zustand
    const M = this.lm = { an: leuchtMaterial({ farbe: 0xff7a1f, staerke: 2.4 }), nah: leuchtMaterial({ farbe: 0xffc48a, staerke: 1.2 }), ruhig: leuchtMaterial({ farbe: 0xb98a5c, staerke: 0.55 }), fertig: leuchtMaterial({ farbe: 0x3f9a5a, staerke: 0.9 }) };
    this.rahmen = s.tore.map((t) => { let g; if (t.rund) g = new THREE.TorusGeometry(t.hb, 0.05, 6, 40); else { const a = [], q = 0.05; for (const [b, h, x, y] of [[t.hb * 2, q * 2, 0, t.hh], [t.hb * 2, q * 2, 0, -t.hh], [q * 2, t.hh * 2, t.hb, 0], [q * 2, t.hh * 2, -t.hb, 0]]) { const c = new THREE.BoxGeometry(b, h, q * 2.4); c.translate(x, y, 0); a.push(c); } g = verbinde(a); } const m = new THREE.Mesh(g, M.ruhig); m.position.set(t.x, t.y, t.z); m.rotation.y = t.ry; this.g.add(m); return m; });
  }
  /** jetzt = Index des nächsten Tores; -1 = keine Hervorhebung */
  zustand(jetzt, gesamt = false) { const n = this.rahmen.length; this.rahmen.forEach((m, i) => { m.material = jetzt < 0 ? this.lm.nah : i === jetzt ? this.lm.an : i === (jetzt + 1) % n ? this.lm.nah : i < jetzt && !gesamt ? this.lm.fertig : this.lm.ruhig; m.scale.setScalar(1); }); this.jetzt = jetzt; }
  aktualisiere(dt, t) { for (const { p, m } of this.bewegt) { const q = this.s.stand(p); m.position.set(q.x, p.y + (p.t === 'pendel' ? 1.6 : 2.4) * (p.s || 1), q.z); m.rotation.y = q.ry; } const a = this.rahmen[this.jetzt]; if (a) a.scale.setScalar(1 + Math.sin(t * 6) * 0.012); }
  entsorge() { this.g.traverse((o) => o.geometry?.dispose()); this.g.removeFromParent(); }
}
function verbinde(L) { const P = [], N = [], I = [], UV = []; for (const g of L) { const o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); UV.push(...g.attributes.uv.array); for (const i of g.index.array) I.push(i + o); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); r.setIndex(I); return r; }
