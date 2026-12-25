// Hangar 01: begehbare Werkstatt mit allen Arbeitsstationen.
import * as THREE from 'three';
import { Kit } from '../gfx/kit.js';
import { bauMaterial, tafelMaterial, glasMaterial, U } from '../gfx/materialien.js';
import { leinwandTextur } from '../gfx/texturen.js';
import { F, wand, satteldach, tisch, regal, fass, reifen, kiste, palette, tuer, fenster } from './bauteile.js';
import { mulberry } from '../core/noise.js';
import { S, schrift } from '../ui/stil.js';

const B = 24, T = 18, H = 5.6, FIRST = 2.6, TORB = 9, TORH = 4.7;

// Arbeitsstationen: Ort, Blickrichtung (Gier) und Titel
export const STATIONEN = [
  { id: 'montage', name: 'Montagetisch', x: -2, z: -2.35, y: 1.25, text: 'Drohne zusammenbauen' },
  { id: 'konstruktion', name: 'Konstruktionspult', x: -5.9, z: -4.1, y: 1.3, text: 'Drohne konfigurieren' },
  { id: 'mission', name: 'Missionsbildschirm', x: 3.2, z: -7.3, y: 1.4, text: 'Aufträge ansehen' },
  { id: 'diagnose', name: 'Diagnosecomputer', x: 8.1, z: -7.9, y: 1.35, text: 'Zustand prüfen, reparieren' },
  { id: 'karte', name: 'Wandkarte', x: 11.2, z: -3.6, y: 1.6, text: 'Gebiet wechseln' },
  { id: 'akku', name: 'Akkuladestation', x: 11.0, z: -0.2, y: 1.3, text: 'Akkus laden' },
  { id: 'spind', name: 'Spind LENI', x: 11.2, z: 2.6, y: 1.4, text: 'Profil, Rekorde, Pokale' },
  { id: 'regal', name: 'Ersatzteilregal', x: -11.0, z: -5.4, y: 1.4, text: 'Bauteile kaufen' },
  { id: 'drucker', name: '3D-Drucker', x: -11.0, z: -0.2, y: 1.35, text: 'Gehäuseteile drucken' },
  { id: 'lack', name: 'Lackierstation', x: -10.2, z: 4.2, y: 1.4, text: 'Drohne lackieren' },
  { id: 'pruefstand', name: 'Prüfstand', x: 6.2, z: 1.4, y: 1.3, text: 'Schub und Laufzeit messen' },
  { id: 'tor', name: 'Rolltor', x: 5.5, z: 8.4, y: 1.35, text: 'Tor öffnen oder schließen' }
];

export class Werkstatt {
  constructor(zustand) { this.gruppe = new THREE.Group(); this.gruppe.name = 'Werkstatt'; this.z = zustand; this.kollider = []; this.torAuf = 0; this.torZiel = 0; this.licht = [1, 1, 1]; this.lichtZiel = [1, 1, 1]; this.bild = {}; this.baue(); }
  baue() {
    const z = this.z, a = new Kit(), k = new Kit(), hell = z.licht ? 1 : 0.72; this.hell = hell;
    this._huelle(a, z); this._innen(k, z); this._stationen(k, z); this._einrichtung(k, z);
    // Lampen: zwei Reihen Hallenleuchten, Arbeitslicht, Tageslicht durch Tor und Oberlicht
    const L = []; for (const x of [-7.5, 0, 7.5]) { L.push({ x, y: 4.35, z: -4.6, g: 0, s: 6.4, r: 19 }); L.push({ x, y: 4.35, z: 3.6, g: 1, s: 6.4, r: 19 }); }
    L.push({ x: -2, y: 2.5, z: -2.6, g: 2, s: 1.5, r: 5 }, { x: -3.5, y: 2.35, z: -8.2, g: 2, s: 0.9, r: 4.5 }, { x: 3.2, y: 2.4, z: -8.1, g: 2, s: 0.55, r: 5 }, { x: 10.9, y: 2.6, z: -3.6, g: 2, s: 0.7, r: 4 }, { x: -10.6, y: 2.4, z: 4.2, g: 2, s: 0.7, r: 4 });
    for (const x of [-3, 0, 3]) L.push({ x, y: 2.6, z: 9.6, g: 3, s: 2.6, r: 20 }); for (const x of [-6, 6]) L.push({ x, y: 6.4, z: -1, g: 3, s: 1.8, r: 16 });
    k.backe(L, k.kollider.filter((q) => q.hy > 0.3 || q.hx > 0.5)); // Schattenwurf der Einrichtung
    this.lampen = [0, 1, 2, 3].map(() => new THREE.Vector3()); this.matInnen = bauMaterial({ lampen: this.lampen, relief: this.relief }); this.matAussen = Werkstatt.aussen;
    this.innen = k.baue(this.matInnen, 'Werkstatt-innen'); this.aussen = a.baue(this.matAussen, 'Hangar-aussen'); this.gruppe.add(this.innen, this.aussen); this.kollider.push(...a.kollider, ...k.kollider); this.dreiecke = a.dreiecke + k.dreiecke;
    this._tor(); this._tafeln(z);
  }
  _huelle(k, z) {
    const f = z.aussen ? 0x767b70 : 0x8d8a80, o = { farbe: f, k: true }, d = 0.12;
    k.in(0, 0, T / 2, 0, () => wand(k, 'wellblech', B, H, d, [{ x: 0, b: TORB, h: TORH }, { x: 7.6, b: 1.1, h: 2.15 }], o)); k.in(0, 0, -T / 2, Math.PI, () => wand(k, 'wellblech', B, H, d, [], o));
    for (const s of [-1, 1]) k.in(s * B / 2, 0, 0, s * Math.PI / 2, () => wand(k, 'wellblech', T, H, d, [], o));
    for (const s of [1, -1]) k.profil('wellblech', [[-B / 2, 0], [B / 2, 0], [0, FIRST]], d, 0, H, s * T / 2, { farbe: f });
    satteldach(k, 'wellblech', B, T, H, FIRST, 0.6, { farbe: z.aussen ? 0x4a4e4b : 0x6d6258, quer: true });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.in(s * (B / 2 + 0.07), 2.4, -6.3 + i * 4.2, s * Math.PI / 2, () => fenster(k, 1.8, 1.2, 4));
    k.box('stahl', TORB + 0.5, 0.35, 0.3, 0, TORH, T / 2 + 0.1, { farbe: F.orange }); for (const s of [-1, 1]) k.box('stahl', 0.25, TORH, 0.3, s * (TORB / 2 + 0.12), 0, T / 2 + 0.1, { farbe: F.orange });
    k.in(7.6, 0, T / 2 + 0.02, 0, () => { k.box('lack', 1.1, 2.15, 0.06, 0, 0, 0, { farbe: F.oliv, k: true }); });
    k.box('beton', B + 1, 0.3, T + 1, 0, -0.32, 0, { k: true }); k.box('beton', TORB + 3, 0.1, 6, 0, -0.1, T / 2 + 3, { k: true });
    for (const s of [-1, 1]) { k.zyl('lack', 0.18, 0.18, 0.9, s * (TORB / 2 + 0.7), 0, T / 2 + 0.8, { farbe: F.gelb, k: true }); }
    k.box('lack', 0.6, 0.22, 0.4, 0, H + 0.1, T / 2 + 0.3, { farbe: F.schwarz }); k.box('glatt', 0.5, 0.04, 0.3, 0, H + 0.06, T / 2 + 0.32, { farbe: F.warm, glut: 255 });
    k.zyl('rost', 0.12, 0.12, H, -B / 2 + 0.3, 0, T / 2 + 0.2, { seg: 8 }); fass(k, -B / 2 - 0.8, 0, 5, F.rostrot); fass(k, -B / 2 - 0.9, 0, 5.8, F.blau);
    k.bodenAo(0, 1.2, 0.65);
  }
  _innen(k, z) {
    k.vorgabe = { sonne: 0 }; const T1 = 0.9, hb = B / 2 - 0.08, ht = T / 2 - 0.08, wf = [0x9aa08c, 0x8f9498, 0xb9b2a2, 0xa88f72][z.wandfarbe || 0], oben = z.waende ? 0xc9cdc8 : 0xb0a898, unten = z.waende ? wf : 0x8b7f6c;
    // Boden
    k.box(z.boden ? 'estrich' : 'beton', B - 0.1, 0.04, T - 0.1, 0, -0.03, 0, { teile: 0.75, farbe: z.boden ? 0xb4b8b8 : 0xc2b9aa, k: true, ohne: ['ny'], glanz: z.boden ? 1.8 : 0.5 });
    if (z.boden) for (const s of [-1, 1]) k.box('lack', 0.1, 0.004, T - 2.4, s * 4.4, 0.012, 1.1, { farbe: F.gelb, ohne: ['ny'], teile: 1.2 });
    // Wände innen: gemauerter Sockel, darüber Blech
    const W = (len, x, zz, ry, oe) => k.in(x, 0, zz, ry, () => { const o = { teile: T1 }; wandF(k, z.waende ? 'putz' : 'ziegel', len, 0, 1.5, oe, { ...o, farbe: unten }); wandF(k, 'wellblech', len, 1.5, H - 1.5, oe, { ...o, farbe: oben }); if (!oe.length || oe[0].b < 2) k.box('stahl', len, 0.06, 0.05, 0, 1.48, 0.04, { farbe: z.waende ? F.orange : F.rostrot, teile: 1.2 }); });
    W(B, 0, -ht, 0, []); W(B, 0, ht, Math.PI, [{ x: 0, b: TORB, h: TORH }]); W(T, -hb, 0, Math.PI / 2, []); W(T, hb, 0, -Math.PI / 2, []);
    for (const s of [1, -1]) { const g = [[-hb, 0], [hb, 0], [0, FIRST]]; k.profil('wellblech', g, 0.02, 0, H, s * ht, { farbe: oben }); }
    // Dach innen mit Oberlichtern
    const nx = 8, nz = 7, V = (s, i, j) => [s * hb * i / nx, H + FIRST * (1 - i / nx) - 0.05, -ht + 2 * ht * j / nz]; for (const s of [-1, 1]) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const licht = i >= 3 && i <= 4 && (j === 1 || j === 3 || j === 5); const q = [V(s, i, j), V(s, i + 1, j), V(s, i + 1, j + 1), V(s, i, j + 1)]; if (s < 0) q.reverse(); k.viereck(licht ? 'glatt' : 'wellblech', ...q, { farbe: licht ? 0xdfe9ee : (z.waende ? 0xb9bdb9 : 0x8d8378), ...(licht ? { lampe: [3, 3.4] } : {}) }); }
    // Binder
    for (let i = 0; i <= 4; i++) { const zz = -ht + 0.2 + i * (2 * ht - 0.4) / 4, fa = { farbe: z.waende ? 0x4d5254 : 0x6b4a38, teile: 1.2 }; for (const s of [-1, 1]) { k.box('stahl', 0.24, H, 0.26, s * (hb - 0.14), 0, zz, { ...fa }); k.rohr('stahl', [[s * (hb - 0.1), H - 0.1, zz], [0, H + FIRST - 0.2, zz]], 0.1, { seg: 4, ...fa }); k.rohr('stahl', [[s * hb * 0.5, H, zz], [s * hb * 0.5, H + FIRST / 2 - 0.1, zz]], 0.05, { seg: 4, ...fa }); k.rohr('stahl', [[s * hb * 0.5, H + FIRST / 2 - 0.1, zz], [0, H, zz]], 0.05, { seg: 4, ...fa }); } k.box('stahl', 2 * hb, 0.16, 0.14, 0, H - 0.16, zz, fa); }
    // Hallenleuchten
    for (const x of [-7.5, 0, 7.5]) for (const [zz, g] of [[-4.6, 0], [3.6, 1]]) { k.zyl('stahl', 0.015, 0.015, 1.1, x, 4.62, zz, { seg: 4, farbe: F.schwarz }); k.zyl('lack', 0.36, 0.1, 0.24, x, 4.4, zz, { seg: 18, farbe: z.licht ? F.anthrazit : F.oliv, offen: true }); k.zyl('lack', 0.1, 0.06, 0.14, x, 4.62, zz, { seg: 12, farbe: F.schwarz }); k.zyl('glatt', 0.33, 0.33, 0.02, x, 4.4, zz, { seg: 18, farbe: 0xfff0d2, lampe: [g, 3.9] }); }
    // Kabelkanal und Rohre
    k.rohr('stahl', [[-hb + 0.1, 3.3, -ht + 0.12], [hb - 0.1, 3.3, -ht + 0.12]], 0.03, { seg: 6, farbe: F.alu }); k.rohr('stahl', [[hb - 0.12, 3.6, -ht + 0.2], [hb - 0.12, 3.6, ht - 0.2]], 0.045, { seg: 6, farbe: F.orange }); k.rohr('stahl', [[-hb + 0.12, 2.9, -ht + 0.2], [-hb + 0.12, 2.9, ht - 0.2]], 0.045, { seg: 6, farbe: F.grau });
  }
  _stationen(k, z) {
    const gluehbirne = (x, y, zz, b = 1.2) => { k.box('lack', b + 0.1, 0.07, 0.16, x, y, zz, { farbe: F.schwarz }); k.box('glatt', b, 0.02, 0.1, x, y - 0.015, zz, { farbe: 0xffe3b5, lampe: [2, 3.9] }); };
    // Montagetisch
    k.in(-2, 0, -3, 0, () => { tisch(k, 2.3, 0.92, 1.15, { teile: 0.2 }); k.box('stahl', 2.32, 0.05, 0.05, 0, 0.87, 0.58, { farbe: F.anthrazit }); k.box('stahl', 2.1, 0.03, 0.9, 0, 0.22, 0, { teile: 0.5, farbe: F.grau }); k.box('gummi', 1.0, 0.008, 0.8, 0, 0.92, 0, { farbe: 0x33443c, teile: 0.2 }); for (const s of [-1, 1]) k.box('stahl', 0.04, 1.8, 0.04, s * 1.05, 0.9, -0.5, { farbe: F.anthrazit }); k.box('stahl', 2.14, 0.04, 0.04, 0, 2.66, -0.5, { farbe: F.anthrazit }); gluehbirne(0, 2.6, -0.4, 1.5); k.box('lack', 0.34, 0.24, 0.24, -0.75, 0.24, 0.1, { farbe: F.orange }); k.box('lack', 0.5, 0.2, 0.3, 0.5, 0.24, 0, { farbe: F.anthrazit }); });
    // Konstruktionspult: schräger Bildschirm
    k.in(-5.9, 0, -4.6, 0.35, () => { k.box('stahl', 0.5, 0.95, 0.4, 0, 0, 0, { farbe: F.anthrazit, k: true }); k.box('lack', 1.15, 0.06, 0.62, 0, 0.98, 0.05, { farbe: F.schwarz, rx: 0.5 }); });
    // Lange Werkbank mit Werkzeugwand
    k.in(-4.3, 0, -8.45, 0, () => { tisch(k, 6.4, 0.92, 0.72, { teile: 0.5 }); k.box('stahl', 6.4, 0.03, 0.6, 0, 0.3, 0, { farbe: F.grau, teile: 0.6 }); k.box('bretter', 6.2, 1.35, 0.04, 0, 1.2, -0.33, { farbe: 0xcbb594, quer: true, teile: 0.4 }); gluehbirne(-1.4, 2.7, -0.15, 1.6); gluehbirne(1.6, 2.7, -0.15, 1.6); this._werkzeug(k); const r = mulberry(4); for (let i = 0; i < 9; i++) k.box('lack', 0.3 + r() * 0.2, 0.16 + r() * 0.12, 0.3, -2.9 + i * 0.7, 0.33, 0, { farbe: [F.anthrazit, F.orange, F.oliv, F.blau][i % 4] });
      k.zyl('stahl', 0.09, 0.09, 0.05, -2.6, 0.92, 0.05, { farbe: F.anthrazit }); k.box('stahl', 0.16, 0.14, 0.3, -2.6, 0.97, 0.05, { farbe: F.blau }); k.box('stahl', 0.18, 0.05, 0.05, -2.6, 1.02, 0.22, { farbe: F.alu }); // Schraubstock
      k.box('lack', 0.42, 0.2, 0.24, 2.4, 0.92, 0.05, { farbe: F.orange }); k.box('stahl', 0.3, 0.03, 0.03, 2.4, 1.17, 0.05, { farbe: F.schwarz }); });
    // Missionsbildschirm und Pult
    k.box('lack', 4.3, 2.55, 0.14, 3.2, 1.45, -8.78, { farbe: F.schwarz, teile: 0.7 }); k.in(3.2, 0, -7.6, 0, () => { k.box('stahl', 2.2, 0.9, 0.5, 0, 0, 0, { farbe: F.anthrazit, k: true, teile: 0.5 }); k.box('lack', 2.3, 0.05, 0.66, 0, 0.92, 0.04, { farbe: 0x2a2c2e, rx: 0.22 }); for (let i = 0; i < 12; i++) k.box('glatt', 0.06, 0.02, 0.05, -0.8 + i * 0.145, 0.99, 0.12, { farbe: [F.orange, F.weiss, F.gruen][i % 3], rx: 0.22, glut: 40 }); });
    // Diagnosecomputer
    k.in(8.1, 0, -8.35, 0, () => { tisch(k, 2.6, 0.78, 0.8, { teile: 0.4, platte: 'lack', farbe: 0x4a4d50 }); for (const [x, ry] of [[-0.55, 0.16], [0.55, -0.16]]) k.in(x, 0.78, -0.08, ry, () => { k.box('lack', 0.98, 0.6, 0.04, 0, 0.16, 0, { farbe: F.schwarz }); k.box('stahl', 0.06, 0.2, 0.05, 0, 0, -0.04, { farbe: F.alu }); k.box('stahl', 0.3, 0.015, 0.2, 0, 0, 0, { farbe: F.alu }); }); k.box('lack', 0.5, 0.02, 0.16, 0, 0.78, 0.22, { farbe: F.schwarz }); k.box('lack', 0.24, 0.5, 0.5, 1.05, 0.02, 0, { farbe: F.schwarz }); k.in(0.3, 0, 0.95, 2.7, () => hocker(k)); });
    // Wandkarte
    k.box('holzhell', 0.06, 2.3, 3.3, 11.78, 1.0, -3.6, { farbe: 0x8a6a48, teile: 0.6 });
    // Akkuladestation
    k.in(11.5, 0, -0.2, -Math.PI / 2, () => { k.box('lack', 1.7, 1.9, 0.5, 0, 0, 0, { farbe: F.anthrazit, k: true, teile: 0.4 }); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { k.box('gummi', 0.32, 0.3, 0.06, -0.57 + i * 0.38, 0.72 + j * 0.36, 0.24, { farbe: F.schwarz }); k.box('lack', 0.22, 0.2, 0.08, -0.57 + i * 0.38, 0.76 + j * 0.36, 0.27, { farbe: (i + j) % 3 ? 0x24272a : F.orange }); k.box('glatt', 0.03, 0.02, 0.02, -0.46 + i * 0.38, 0.99 + j * 0.36, 0.275, { farbe: (i * 7 + j) % 4 ? 0x46d06a : 0xff9a2a, glut: 110 }); } });
    // Spind
    k.in(11.55, 0, 2.6, -Math.PI / 2, () => { for (const [i, f] of [[-0.62, F.oliv], [0, F.orange], [0.62, F.oliv]]) { k.box('lack', 0.6, 1.95, 0.5, i, 0.08, 0, { farbe: f, k: true, teile: 0.4 }); k.box('lack', 0.54, 1.85, 0.02, i, 0.13, 0.26, { farbe: f }); for (let q = 0; q < 4; q++) k.box('stahl', 0.24, 0.015, 0.012, i, 1.72 + q * 0.05, 0.272, { farbe: F.schwarz }); k.box('stahl', 0.03, 0.12, 0.03, i + 0.2, 1.0, 0.28, { farbe: F.alu }); } });
    // Ersatzteilregale
    const r = mulberry(9); for (let q = 0; q < 3; q++) k.in(-11.45, 0, -7.3 + q * 2.15, Math.PI / 2, () => { regal(k, 2, 2.3, 0.6, 5, { farbe: z.moebel ? F.anthrazit : F.blau }); for (let e = 0; e < 5; e++) { let x = -0.86; while (x < 0.8) { const b = 0.16 + r() * 0.26, h = 0.1 + r() * 0.2; if (r() > 0.14) k.box(r() > 0.35 ? 'lack' : 'bretter', b, h, 0.4, x + b / 2, 0.21 + e * 0.5, 0, { farbe: [F.anthrazit, F.orange, 0x9b968a, F.oliv, 0xffffff, F.blau][(r() * 6) | 0] }); x += b + 0.04; } } });
    // 3D-Drucker
    k.in(-11.4, 0, -0.2, Math.PI / 2, () => { tisch(k, 1.5, 0.8, 0.7, { teile: 0.4 }); for (const x of [-1, 1]) for (const zz of [-1, 1]) k.box('stahl', 0.04, 0.72, 0.04, x * 0.36, 0.8, zz * 0.28, { farbe: F.anthrazit }); k.box('lack', 0.8, 0.09, 0.62, 0, 0.8, 0, { farbe: F.schwarz }); k.box('lack', 0.8, 0.06, 0.62, 0, 1.5, 0, { farbe: F.schwarz }); k.box('stahl', 0.5, 0.015, 0.4, 0, 0.9, 0, { farbe: 0x5a6a72 }); for (const [x, f] of [[-0.6, F.orange], [0.58, F.schwarz]]) k.netz('lack', new THREE.TorusGeometry(0.09, 0.035, 8, 18), x, 1.0, 0, { farbe: f }); });
    // Lackierkabine
    k.in(-10.9, 0, 4.2, Math.PI / 2, () => { const o = { farbe: 0xc6cac6, teile: 0.5 }; k.box('lack', 2.5, 2.4, 0.06, 0, 0, -0.75, o); for (const s of [-1, 1]) k.box('lack', 0.06, 2.4, 1.5, s * 1.25, 0, 0, { ...o, k: true }); k.box('lack', 2.56, 0.06, 1.5, 0, 2.4, 0, o); k.box('gitter', 2.4, 0.05, 1.4, 0, 0, 0, { teile: 0.5 }); k.zyl('stahl', 0.28, 0.28, 0.08, 0, 0.85, -0.1, { seg: 18 }); k.zyl('stahl', 0.05, 0.05, 0.85, 0, 0, -0.1); for (let i = 0; i < 6; i++) k.zyl('lack', 0.05, 0.05, 0.16, -0.95 + (i % 3) * 0.14, 1.2 + (i > 2 ? 0.35 : 0), -0.62, { farbe: [F.orange, F.schwarz, F.weiss, F.oliv, F.gelb, F.blau][i], seg: 10 }); for (const y of [1.17, 1.52]) k.box('stahl', 0.5, 0.02, 0.2, -0.8, y, -0.62); k.box('glatt', 1.8, 0.03, 0.12, 0, 2.33, 0.2, { farbe: 0xf2f5ff, lampe: [2, 3.9] }); });
    // Prüfstand mit Schutzkäfig
    k.in(6.2, 0, 2.6, 0, () => { k.zyl('stahl', 0.95, 0.95, 0.1, 0, 0, 0, { seg: 24, farbe: F.anthrazit, k: true }); k.box('stahl', 0.3, 0.8, 0.3, 0, 0.1, 0, { farbe: F.orange, k: true }); k.zyl('stahl', 0.34, 0.34, 0.04, 0, 0.9, 0, { seg: 20 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.rohr('stahl', [[Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9], [Math.cos(a) * 0.9, 1.7, Math.sin(a) * 0.9]], 0.018, { seg: 5, farbe: F.gelb }); } for (const y of [0.9, 1.7]) k.netz('stahl', new THREE.TorusGeometry(0.9, 0.02, 5, 28).rotateX(Math.PI / 2), 0, y, 0, { farbe: F.gelb }); k.in(1.35, 0, 0.3, 0.6, () => { k.box('stahl', 0.1, 1.1, 0.1, 0, 0, 0, { farbe: F.anthrazit }); k.box('lack', 0.62, 0.42, 0.06, 0, 1.0, 0.03, { farbe: F.schwarz, rx: -0.2 }); }); });
    // Torschalter
    k.in(5.5, 0, 8.86, Math.PI, () => { k.box('lack', 0.24, 0.42, 0.1, 0, 1.15, 0, { farbe: F.gelb }); k.zyl('lack', 0.045, 0.045, 0.05, 0, 1.45, 0.06, { achse: 'z', farbe: 0x2f8f4a }); k.zyl('lack', 0.045, 0.045, 0.05, 0, 1.27, 0.06, { achse: 'z', farbe: F.rot }); });
  }
  _werkzeug(k) { // Schraubenschlüssel, Hämmer, Zangen, Sägen an der Lochwand
    const y0 = 2.42, w = (x, y, fn) => k.in(x, y, -0.29, 0, fn), st = { farbe: 0xb9bdc0 }, g = (f) => ({ farbe: f });
    for (let i = 0; i < 8; i++) { const l = 0.42 - i * 0.03; w(-2.85 + i * 0.13, y0 - l, () => { k.box('stahl', 0.022, l, 0.012, 0, 0, 0, st); k.zyl('stahl', 0.032, 0.032, 0.014, 0, l, 0, { achse: 'z', seg: 6, ...st }); k.zyl('stahl', 0.028, 0.028, 0.014, 0, 0, 0, { achse: 'z', seg: 8, ...st }); }); }
    for (let i = 0; i < 6; i++) w(-1.6 + i * 0.14, y0 - 0.34, () => { k.zyl('stahl', 0.007, 0.007, 0.2, 0, 0, 0, { seg: 6, ...st }); k.zyl('lack', 0.02, 0.017, 0.12, 0, 0.2, 0, { seg: 8, ...g([F.orange, F.schwarz, F.rot][i % 3]) }); });
    for (const x of [-0.6, -0.25]) w(x, y0 - 0.42, () => { k.zyl('holzhell', 0.016, 0.018, 0.36, 0, 0, 0, { seg: 8 }); k.box('stahl', 0.15, 0.05, 0.045, 0, 0.34, 0, g(0x7a7d80)); });
    w(0.35, y0 - 0.3, () => { k.box('stahl', 0.6, 0.11, 0.006, 0, 0, 0, st); k.box('holzhell', 0.13, 0.15, 0.03, -0.34, -0.01, 0); }); w(0.35, y0 - 0.62, () => { k.box('stahl', 0.42, 0.012, 0.012, 0, 0.16, 0, g(F.orange)); k.box('stahl', 0.42, 0.018, 0.004, 0, 0, 0, st); for (const s of [-1, 1]) k.box('stahl', 0.012, 0.16, 0.012, s * 0.21, 0, 0, g(F.orange)); });
    for (let i = 0; i < 5; i++) w(1.05 + i * 0.17, y0 - 0.34, () => { for (const s of [-1, 1]) { k.box('stahl', 0.016, 0.12, 0.016, s * 0.012, 0.18, 0, { rz: s * 0.1, ...st }); k.box('lack', 0.02, 0.2, 0.016, s * 0.03, -0.02, 0, { rz: s * -0.14, ...g([F.rot, F.blau, F.schwarz, F.orange, F.gelb][i]) }); } });
    w(2.2, y0 - 0.36, () => { k.netz('stahl', new THREE.TorusGeometry(0.13, 0.012, 6, 22), 0, 0.12, 0, g(F.gelb)); k.netz('gummi', new THREE.TorusGeometry(0.1, 0.012, 6, 22), 0, 0.12, 0.02, g(F.schwarz)); }); w(2.65, y0 - 0.4, () => { k.box('lack', 0.2, 0.12, 0.07, 0, 0.16, 0, g(F.oliv)); k.box('gummi', 0.06, 0.17, 0.05, -0.05, 0, 0, g(F.schwarz)); k.zyl('stahl', 0.025, 0.01, 0.1, 0.15, 0.22, 0, { achse: 'x', seg: 8 }); });
    for (let i = 0; i < 9; i++) w(-2.8 + i * 0.16, y0 - 0.86, () => { k.box('lack', 0.13, 0.12, 0.12, 0, 0, 0.05, g(i % 3 ? F.orange : F.anthrazit)); });
  }
  _einrichtung(k, z) {
    reifen(k, -9.6, 0.13, 7.6, 0.4, { rx: Math.PI / 2 }); reifen(k, -9.6, 0.38, 7.6, 0.4, { rx: Math.PI / 2 }); reifen(k, -9.55, 0.63, 7.55, 0.4, { rx: Math.PI / 2 }); fass(k, -8.3, 0.01, 8.0, F.blau); fass(k, -7.6, 0.01, 8.2, F.rostrot); kiste(k, 0.9, 0.6, 0.6, -6.2, 0.01, 8.2, 0.1); if (!z.moebel) { palette(k, 1.5, 0.01, 6.6, 0.4); kiste(k, 0.8, 0.5, 0.6, 1.5, 0.16, 6.6, 0.5); kiste(k, 0.5, 0.4, 0.5, 9.6, 0.01, 6.6, 0.3); }
    if (z.moebel) { k.in(9.9, 0, 6.6, -Math.PI / 2, () => { k.box('plane', 2.1, 0.42, 0.85, 0, 0.02, 0, { farbe: 0x4a4f48, k: true, teile: 0.4 }); k.box('plane', 2.1, 0.45, 0.22, 0, 0.42, -0.32, { farbe: 0x4a4f48, teile: 0.4 }); for (const s of [-1, 1]) k.box('plane', 0.2, 0.62, 0.85, s * 1.05, 0.02, 0, { farbe: 0x41463f }); }); k.in(8.3, 0, 6.6, 0, () => tisch(k, 0.6, 0.42, 1.1)); k.box('plane', 3, 0.012, 2.6, 8.9, 0.012, 6.5, { farbe: 0x6a4a36, teile: 0.5 }); }
    if (z.hund) { k.zyl('plane', 0.46, 0.5, 0.12, 8.6, 0.01, 8.0, { farbe: 0x6d5a45, seg: 18 }); k.zyl('fell', 0.36, 0.36, 0.03, 8.6, 0.11, 8.0, { farbe: 0xbfae96, seg: 18 }); k.zyl('stahl', 0.12, 0.14, 0.07, 7.7, 0.01, 8.3, { seg: 14 }); }
    if (z.pflanze) { k.zyl('lack', 0.2, 0.15, 0.36, 10.9, 0.01, 4.6, { farbe: F.anthrazit, seg: 14 }); for (let i = 0; i < 14; i++) { const a = i * 2.4; k.box('glatt', 0.07, 0.75, 0.01, 10.9 + Math.cos(a) * 0.08, 0.35, 4.6 + Math.sin(a) * 0.08, { ry: -a, rz: -0.35 - (i % 4) * 0.12, farbe: 0x3f6a3a }); } }
    k.box('lack', 0.26, 0.52, 0.2, -11.6, 0.9, 7.3, { farbe: F.rot }); // Feuerlöscherkasten
  }
  _tor() {
    const k = new Kit(); k.box('wellblech', TORB, 0.24, 0.05, 0, 0, 0, { farbe: 0x9ea3a0, quer: true, uv: 1 }); const g = k.geometrie(), n = Math.ceil(TORH / 0.24); this.torNetz = new THREE.InstancedMesh(g, Werkstatt.aussen, n); this.torNetz.name = 'Rolltor'; this.torNetz.frustumCulled = false; this.torN = n; this.gruppe.add(this.torNetz);
    this.torKoll = { typ: 'box', x: 0, y: TORH / 2, z: T / 2, hx: TORB / 2, hy: TORH / 2, hz: 0.12, ry: 0, tor: true }; this.kollider.push(this.torKoll); this._torStand();
  }
  _torStand() { const m = new THREE.Matrix4(); for (let i = 0; i < this.torN; i++) { const y = i * 0.24 + this.torAuf * TORH; const z = y > TORH - 0.2 ? 0 : 1; m.makeScale(z, z, z).setPosition(0, y, T / 2 - 0.1); this.torNetz.setMatrixAt(i, m); } this.torNetz.instanceMatrix.needsUpdate = true; }
  _tafeln(z) {
    const T1 = (b, h, x, y, zz, ry, tex, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), tafelMaterial(tex, o)); m.position.set(x, y, zz); m.rotation.y = ry; this.gruppe.add(m); return m; };
    const bildschirm = (b, h) => leinwandTextur(b, h, (g) => { g.fillStyle = '#07090a'; g.fillRect(0, 0, b, h); });
    const LB = { leuchtet: 1.25, innen: 0.02 };
    this.bild.mission = bildschirm(1024, 576); T1(4.0, 2.25, 3.2, 2.73, -8.7, 0, this.bild.mission, LB);
    this.bild.diag1 = bildschirm(512, 320); this.bild.diag2 = bildschirm(512, 320); for (const [x, ry, t] of [[-0.55, 0.16, 'diag1'], [0.55, -0.16, 'diag2']]) T1(0.92, 0.54, 8.1 + x + Math.sin(ry) * 0.025, 1.24, -8.43 + 0.026, ry, this.bild[t], LB);
    this.bild.pult = bildschirm(512, 288); const p = T1(1.05, 0.55, 0, 0, 0, 0, this.bild.pult, LB); p.rotation.set(-1.07, 0.35, 0, 'YXZ'); p.position.set(-5.9 + Math.sin(0.35) * 0.05, 1.045, -4.6 + Math.cos(0.35) * 0.05); this.gruppe.add(p);
    this.bild.pruef = bildschirm(384, 256); const q = T1(0.56, 0.36, 0, 0, 0, 0, this.bild.pruef, LB); q.rotation.set(-0.2, 0.6, 0, 'YXZ'); q.position.set(6.2 + 1.35 + Math.sin(0.6) * 0.075, 1.225, 2.6 + 0.3 + Math.cos(0.6) * 0.075);
    this.bild.karte = leinwandTextur(1024, 700, () => {}); T1(3.1, 2.1, 11.74, 2.15, -3.6, -Math.PI / 2, this.bild.karte, { innen: 0.62 });
    T1(0.5, 0.17, 11.27, 1.55, 2.6, -Math.PI / 2, leinwandTextur(256, 88, (g, b, h) => { g.fillStyle = S.papier; g.fillRect(0, 0, b, h); g.fillStyle = '#16181a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = schrift(58, true); g.fillText('LENI', b / 2, h / 2 + 3); }), { innen: 0.7 });
    T1(6.2, 0.85, 0, 5.62, T / 2 + 0.1, 0, leinwandTextur(1024, 140, (g, b, h) => { g.clearRect(0, 0, b, h); g.fillStyle = z.aussen ? '#eee9dc' : 'rgba(236,230,214,.82)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = schrift(112, true); g.fillText('HANGAR 01', b / 2, h / 2 + 6); if (!z.aussen) { g.globalCompositeOperation = 'destination-out'; const r = mulberry(3); for (let i = 0; i < 900; i++) { g.globalAlpha = r() * 0.7; g.fillRect(r() * b, r() * h, r() * 10, 1 + r() * 5); } } }), { durch: true });
    if (z.poster) T1(0.9, 1.2, -11.86, 2.3, 1.9, Math.PI / 2, leinwandTextur(384, 512, (g, b, h) => { const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#24343c'); v.addColorStop(0.6, '#c06a34'); v.addColorStop(1, '#1b1c1e'); g.fillStyle = v; g.fillRect(0, 0, b, h); g.fillStyle = '#101214'; g.beginPath(); g.moveTo(0, 400); for (let x = 0; x <= b; x += 24) g.lineTo(x, 380 - Math.abs(Math.sin(x * 0.05)) * 70); g.lineTo(b, h); g.lineTo(0, h); g.fill(); g.strokeStyle = '#eee7d8'; g.lineWidth = 6; g.beginPath(); g.moveTo(120, 170); g.lineTo(264, 210); g.moveTo(264, 170); g.lineTo(120, 210); g.stroke(); for (const [x, y] of [[120, 166], [264, 166], [120, 206], [264, 206]]) { g.beginPath(); g.ellipse(x, y, 42, 9, 0, 0, 7); g.stroke(); } g.fillStyle = '#eee7d8'; g.font = schrift(38, true); g.textAlign = 'center'; g.fillText('Emsland Open', b / 2, 462); }), { innen: 0.7 });
  }
  /** dt in s; tag = Helligkeit des Tageslichts 0..1 */
  aktualisiere(dt) {
    if (this.torAuf !== this.torZiel) { const d = Math.sign(this.torZiel - this.torAuf) * dt * 0.28; this.torAuf = Math.abs(this.torZiel - this.torAuf) <= Math.abs(d) ? this.torZiel : this.torAuf + d; this._torStand(); this.torKoll.an = this.torAuf < 0.45; }
    for (let i = 0; i < 3; i++) { this.licht[i] += (this.lichtZiel[i] - this.licht[i]) * Math.min(1, dt * 7); const f = this.hell * this.licht[i]; const w = i === 2 ? [1.0, 0.8, 0.55] : this.z.licht ? [1.0, 0.86, 0.66] : [1.0, 0.76, 0.48]; this.lampen[i].set(w[0] * f, w[1] * f, w[2] * f); }
    const a = 0.16 + 0.84 * this.torAuf, h = U.uUmgebung.value, s = U.uSonnenfarbe.value; this.lampen[3].set(h.x * 0.9 + s.x * 0.1, h.y * 0.9 + s.y * 0.1, h.z * 0.9 + s.z * 0.1).multiplyScalar(a * 0.95);
  }
  /** Mittleres Lampenlicht für bewegte Gegenstände in der Halle */
  dynLicht(ziel) { return ziel.copy(this.lampen[0]).multiplyScalar(0.55).addScaledVector(this.lampen[1], 0.35).addScaledVector(this.lampen[2], 0.45).addScaledVector(this.lampen[3], 0.5); }
  innenBei(x, z) { return Math.abs(x) < B / 2 - 0.1 && Math.abs(z) < T / 2 - 0.1; }
}
function wandF(k, e, lang, y0, h, oe, o) { let x0 = -lang / 2; const Q = (a, b, y, y1) => { if (b - a > 0.01 && y1 - y > 0.01) k.box(e, b - a, y1 - y, 0.04, (a + b) / 2, y, 0, { ...o, ohne: ['nz', 'px', 'nx', 'ny'] }); }; for (const f of oe) { const a = f.x - f.b / 2, b = f.x + f.b / 2; Q(x0, a, y0, y0 + h); if (y0 + h > f.h) Q(a, b, Math.max(y0, f.h), y0 + h); x0 = b; } Q(x0, lang / 2, y0, y0 + h); }
export function hocker(k) { k.zyl('gummi', 0.2, 0.2, 0.07, 0, 0.56, 0, { farbe: F.schwarz, seg: 16 }); k.zyl('stahl', 0.03, 0.03, 0.5, 0, 0.06, 0, { seg: 8 }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.box('stahl', 0.24, 0.03, 0.04, Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12, { ry: -a }); } return k; }
export { tuer, glasMaterial, B as HB, T as HT };
