// Gebiet 2: Motocross- und Rennpark
import { fbm, smooth, lerp, perlin, hash2 } from '../../core/noise.js';
import * as BT from '../bauteile.js';
const { F } = BT;
const H = 10;
// Motocrosskurs (Mittellinie) und Sprunghügel [x, z, Radius, Höhe, Richtung]
const KURS = [[-170, 40], [-120, 62], [-40, 60], [60, 66], [150, 50], [205, 5], [190, -60], [130, -84], [70, -56], [20, -30], [-10, -70], [20, -120], [90, -150], [80, -200], [0, -212], [-80, -190], [-110, -130], [-150, -90], [-205, -70], [-214, -10]];
const HUEGEL = [[-40, 60, 11, 2.6], [30, 63, 9, 1.8], [44, 63, 9, 2.2], [100, 60, 13, 3.2], [198, -40, 11, 2.4], [40, -42, 9, 2], [52, -174, 12, 3], [-40, -204, 12, 2.8], [-60, -198, 9, 1.9], [-190, -74, 10, 2.2]];
const TUNNEL = { x: 150, z: -78 };
const nahKurs = (x, z) => { let b = 1e9; for (let i = 0; i < KURS.length; i++) { const [ax, az] = KURS[i], [bx, bz] = KURS[(i + 1) % KURS.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
const platz = (x, z) => smooth(20, -10, Math.max(Math.abs(x) - 250, Math.abs(z + 50) - 205) + perlin(x * 0.02, z * 0.02, 3) * 18);

export default {
  id: 'rennpark', name: 'Motocross- und Rennpark', kurz: 'Rennpark', saat: 31, wasserY: undefined, vogel: 0.5, startGier: 0,
  schichten: ['gras', 'erde', 'sand', 'fels'], farbton: [1.02, 1, 0.94],
  hoehe(x, z) {
    let h = 13 + fbm(x * 0.004, z * 0.004, 4, 31) * 14 + fbm(x * 0.02, z * 0.02, 2, 32) * 2; const r = Math.hypot(x, z + 40); h += smooth(310, 620, r) * 22; h = lerp(h, H + perlin(x * 0.02, z * 0.02, 33) * 0.9, platz(x, z));
    for (const [a, b, q, k] of HUEGEL) { const d = Math.hypot(x - a, z - b); if (d < q) h += k * smooth(q, q * 0.2, d); } return h;
  },
  wege: [{ b: 11, zu: true, glatt: 0, spur: 0, pts: KURS }, { b: 4, pts: [[0, 130], [-10, 180], [-60, 250], [-40, 340], [20, 512]] }, { b: 5, pts: [[-130, 118], [-40, 122], [40, 122], [140, 116]] }],
  flaechen: [{ x: 0, z: 104, b: 250, t: 34, h: H, rand: 16 }, { x: -20, z: 88, b: 230, t: 12, h: H, rand: 6 }, { x: 150, z: -78, b: 46, t: 34, rand: 4, nurFrei: true }, { x: -30, z: -10, b: 60, t: 40, h: H + 0.2, rand: 12 }],
  zwei(x, z) { return smooth(16, 5, nahKurs(x, z)) * 0.7 + smooth(0.1, 0.4, perlin(x * 0.03, z * 0.03, 34)) * 0.35 * platz(x, z); },
  baumraster: 7, baeume: [
    { art: 'kiefer', hoehe: [14, 22], breite: 0.4, dichte: (x, z) => Math.max(0, 1 - platz(x, z) * 1.6) * 0.55 }, { art: 'birke', hoehe: [9, 16], breite: 0.42, dichte: (x, z) => Math.max(0, 1 - platz(x, z) * 1.5) * 0.25 + (nahKurs(x, z) > 20 ? 0.02 : 0) }, { art: 'busch', hoehe: [1.2, 2.4], breite: 1.1, ohneK: true, abstand: 1.4, dichte: (x, z) => (nahKurs(x, z) > 11 ? 0.05 : 0) }
  ],
  kraut(x, z, w) { if (nahKurs(x, z) < 7.5) return null; const p = platz(x, z); if (p > 0.5) return w < 0.36 ? ['gras3', 0.3, 1.8] : w < 0.42 ? ['gras2', 0.5, 1.2] : w < 0.45 ? ['blume', 0.4, 1.1] : null; return w < 0.3 ? ['heide', 0.45, 1.4] : w < 0.5 ? ['gras1', 0.5, 1.3] : null; },
  ankunft: { x: -8, z: 112, ry: 0 }, pad: { x: 0, z: 100 },
  orte: { start: [0, 100], tribuene: [-20, 84], tunnel: [150, -78], schanze1: [100, 60], schanze2: [52, -174], fahrerlager: [-90, 112], sanitaet: [100, 108], huegel: [-30, -10], kurveOst: [205, -10], kurveWest: [-212, -40], nordkurve: [-80, -190], regieturm: [30, 92], waldweg: [-60, 250] },
  strecken: [
    { id: 'rp_kurz', name: 'Tribünenkurs', runden: 2, tempo: 1, start: [-60, 50], tore: [[-20, 60, 6.5, 'tor'], [40, 64, 5.6], [98, 60, 7.4], [160, 44, 4.6], [150, 6, 3.4, 'tor'], [104, -14, 3.2], [58, -8, 4.4], [12, -16, 5.4], [-34, -12, 3.6, 'tor'], [-84, 6, 3.4], [-112, 38, 3.6], [-72, 56, 3.4, 'ziel']] },
    { id: 'rp_nacht', name: 'Nachtkurs', runden: 2, start: [-104, 60], tore: [[-60, 61, 4], [-6, 61, 3.4, 'tor'], [44, 64, 6.4], [100, 60, 7.2], [158, 47, 4], [203, 6, 3.4, 'tor'], [198, -40, 5.6], [172, -72, 3], [150, -78, 1.75, 'tunnel', 1, 10], [122, -84, 3.2], [72, -58, 4], [22, -32, 4.6], [-10, -68, 3.4, 'tor'], [16, -118, 4], [84, -148, 4.6], [84, -196, 4], [2, -211, 5, 'tor'], [-60, -199, 5.4], [-106, -140, 3.6], [-150, -90, 3.4, 'tor'], [-204, -68, 4.4], [-212, -10, 3.4], [-170, 38, 3.6], [-122, 60, 2.9, 'ziel']] },
    { id: 'rp_finale', name: 'Finalkurs', runden: 2, start: [-60, 74], tore: [[-10, 72, 3.4, 'tor'], [44, 66, 8], [100, 60, 5.4], [150, 40, 9], [186, 0, 5], [160, -40, 3.2, 'tor'], [110, -30, 6], [66, -52, 3.4], [30, -90, 7], [60, -130, 3.4, 'tor'], [96, -164, 6], [52, -200, 6.6], [-10, -180, 3.4], [-40, -140, 5], [-90, -160, 9], [-126, -120, 3.4, 'wasserfall'], [-100, -70, 3.6], [-52, -56, 6], [-30, -12, 3.6, 'tor'], [-90, 0, 6], [-150, -20, 3.4], [-176, 30, 5], [-120, 66, 2.9, 'ziel']], extra: [{ t: 'pendel', x: 135, z: -34, ry: 1.4 }, { t: 'slalom', x: 10, z: -176 }, { t: 'slalom', x: -24, z: -164 }, { t: 'rotor', x: -72, z: -34, ry: 0 }] },
    { id: 'rp_slalom', name: 'Slalomgasse', runden: 1, zu: false, start: [-120, 100], tore: [[-96, 97, 1.9], [-78, 103, 1.9], [-60, 97, 1.9], [-42, 103, 1.9], [-20, 98, 2.4, 'ziel']].map((t) => [...t.slice(0, 3), t[3] || 'tor', 0.8]), extra: [[-96, 100.4], [-78, 99.6], [-60, 100.4], [-42, 99.6]].map(([x, z]) => ({ t: 'slalom', x, z })) }
  ],
  bauen(g) {
    const k = g.kit('Rennpark'), fl = g.kit('Flachbau', 'flach'); fl.box('asphalt', 220, 0.1, 22, 0, H - 0.02, 106, { teile: 16 }); fl.zyl('beton', 2.8, 2.8, 0.12, 0, H + 0.05, 100, { seg: 32 }); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; if (i % 4 === 3) continue; fl.box('lack', 0.6, 0.02, 0.16, Math.cos(a) * 2.4, H + 0.17, 100 + Math.sin(a) * 2.4, { ry: -a + 1.571, farbe: F.orange, ohne: ['ny'] }); } g.kollider({ typ: 'zyl', x: 0, y: H, z: 100, r: 2.8, h: 0.17 });
    // Tribünen und Regieturm
    k.in(-62, H, 84, 0, () => BT.tribuene(k, 44, 7)); k.in(-14, H, 84, 0, () => BT.tribuene(k, 36, 7)); k.in(204, g.h(204, 60) - 0.2, 66, 0.9, () => BT.tribuene(k, 28, 5)); k.in(-245, g.h(-245, -40) - 0.2, -40, -1.5708, () => BT.tribuene(k, 30, 5));
    k.in(30, H, 90, 0, () => { for (const x of [-2, 2]) for (const z of [-2, 2]) k.box('stahl', 0.24, 7, 0.24, x, 0, z, { farbe: F.anthrazit, k: true }); k.box('stahl', 4.8, 0.2, 4.8, 0, 7, 0, { farbe: F.anthrazit, k: true }); k.box('fenster', 4, 2.3, 4, 0, 7.2, 0, { uv: 1, glut: 150, farbe: 0xffdfae, k: true }); k.box('lack', 5, 0.3, 5, 0, 9.5, 0, { farbe: F.orange, k: true }); for (const s of [-1, 1]) k.in(0, 7.2, s * 2.35, 0, () => BT.gelaender(k, 4.7, 1, F.anthrazit)); k.in(2.7, 0, 2, 0, () => { for (let i = 0; i < 24; i++) k.box('gitter', 1, 0.05, 0.3, 0, 0.29 * (i + 1), -i * 0.2, { farbe: F.grau }); }); });
    // Tunnel: Betonröhre mit Erdwall
    k.in(150, g.h(150, -78) - 0.15, -78, -0.24, () => { const L = 26, W = 4.4, HH = 4; for (const s of [-1, 1]) { k.box('beton', L, HH, 0.5, 0, 0, s * (W + 0.25), { k: true, teile: 2 }); k.profil('fels', [[0, 0], [7, 0], [0, HH + 0.8]], L - 0.4, 0, 0, s * (W + 0.5), { ry: s > 0 ? -Math.PI / 2 : Math.PI / 2, farbe: 0x8f7a5a }); } k.box('beton', L, 0.5, W * 2 + 1, 0, HH, 0, { k: true, teile: 2 }); k.box('fels', L - 1, 0.5, W * 2 + 1.2, 0, HH + 0.45, 0, { farbe: 0x8a9a60, teile: 2 }); for (const s of [-1, 1]) k.box('lack', 0.2, 0.7, W * 2 + 1.4, s * (L / 2 + 0.05), HH - 0.1, 0, { farbe: F.orange }); for (let i = 0; i < 6; i++) k.box('glatt', 1.4, 0.05, 0.2, -10 + i * 4, HH - 0.08, 0, { farbe: 0xffe0b0, glut: 200 }); });
    // Fahrerlager: Container, Zelte, Werkbereiche
    for (let i = 0; i < 4; i++) k.in(-104 + i * 13, H, 122, 0, () => { k.box('plane', 6, 0.05, 5, 0, 2.7, 0, { farbe: [F.orange, 0x59603f, 0x35607a, 0x3a3d40][i], rx: 0.08 }); for (const x of [-2.8, 2.8]) for (const z of [-2.3, 2.3]) k.box('stahl', 0.06, 2.7, 0.06, x, 0, z, { farbe: F.alu, k: true }); BT.tisch(k, 2, 0.85, 0.8); BT.kiste(k, 0.8, 0.5, 0.5, -1.9, 0, -1.2, 0.3); BT.fass(k, 2, 0, -1.4, [F.blau, F.rostrot][i % 2]); }); k.in(52, H, 122, 0, () => BT.container(k, F.orange)); k.in(60, H, 122, 0.05, () => BT.container(k, F.anthrazit)); k.in(100, H, 118, 0, () => { BT.halle(k, { b: 12, t: 8, h: 3.4, first: 0, wandE: 'wellblech', wandF: F.weiss, dachE: 'wellblech', tor: [{ seite: 'n', b: 4, h: 3 }], fenster: 2, nachtlicht: 3 }); });
    // Masten mit Flutlicht, Reifenstapel, Strohballen
    const lam = []; for (const [x, z] of [[-130, 76], [-70, 72], [0, 74], [70, 78], [130, 70], [222, 20], [215, -70], [100, -100], [40, -62], [-34, -92], [60, -150], [110, -190], [20, -228], [-96, -206], [-132, -120], [-190, -92], [-232, -30], [-190, 54], [-60, 100], [60, 100]]) { const y = g.h(x, z); lam.push(BT.mast(k, x, y, z, 9)); }
    for (let i = 0; i < 70; i++) { const q = i / 70 * KURS.length, a = KURS[Math.floor(q)], b = KURS[(Math.floor(q) + 1) % KURS.length], t = q % 1, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), s = i % 2 ? 1 : -1, x = a[0] + dx * t - dz / l * s * 8.4, z = a[1] + dz * t + dx / l * s * 8.4; if (nahKurs(x, z) < 6.6 || Math.hypot(x - 150, z + 78) < 26) continue; if (i % 3 === 0) BT.strohballen(k, x, g.h(x, z), z, i); else if (i % 3 === 1) for (let j = 0; j < 3; j++) BT.reifen(k, x, g.h(x, z) + 0.12 + j * 0.22, z, 0.38, { rx: Math.PI / 2 }); }
    BT.zaun(k, [[-130, H, 134], [-40, H, 134], [-9, H, 134]], { h: 1.6 }); BT.zaun(k, [[7, H, 134], [50, H, 134], [140, H, 132]], { h: 1.6 }); for (const [x, z] of [[-40, 118], [18, 118], [76, 112]]) BT.bank(k, x, H, z, 0);
    // Startanlage des Motocrosskurses
    k.in(-170, g.h(-170, 40), 44, 0.4, () => { for (let i = 0; i < 9; i++) k.box('stahl', 0.9, 0.5, 0.06, -4 + i, 0, 0, { farbe: i % 2 ? F.orange : F.weiss }); }); for (let i = 0; i < 26; i++) { const x = (hash2(i, 71) - 0.5) * 880, z = (hash2(i, 72) - 0.5) * 880; if (!g.d.frei(x, z, 4) || nahKurs(x, z) < 14) continue; BT.felsen(k, x, g.h(x, z), z, 0.5 + hash2(i, 73) * 1.4, { fein: 1 }); }
    k.backe(lam); g.windsack(BT.windsack(k, 84, H, 94)); g.schild(0, H + 5.6, 82.5, 0, 8, 1.1, 'RENNPARK', { grund: '#1b1c1e' }); g.schild(100, H + 2.9, 113.85, Math.PI, 3.4, 0.6, 'Sanitätsstation', { grund: '#a8332a' }); g.schild(-85, H + 3.1, 118.9, Math.PI, 3, 0.5, 'Fahrerlager');
  }
};
