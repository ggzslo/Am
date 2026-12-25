// Gebiet 1: Wald und Flugplatz
import { fbm, smooth, lerp, perlin, hash2 } from '../../core/noise.js';
import * as BT from '../bauteile.js';
const { F } = BT;

const SEE = [215, -235], PLATZ = { x: 30, z: 42, b: 430, t: 215 };
const seeR = (x, z) => Math.hypot((x - SEE[0]) * 0.92, z - SEE[1]) + perlin(x * 0.018, z * 0.018, 71) * 26;
const INSELN = [[185, -215, 17], [248, -262, 13], [236, -190, 9]];

const platzMaske = (x, z) => { const a = Math.abs(x - PLATZ.x) - PLATZ.b / 2, b = Math.abs(z - PLATZ.z) - PLATZ.t / 2; return smooth(26, -6, Math.max(a, b) + perlin(x * 0.03, z * 0.03, 12) * 12); };
const lichtung = [[-255, -205, 34], [-300, 250, 30], [150, 285, 38], [-120, -330, 26], [345, 60, 30], [-395, -40, 26]];
const lichtMaske = (x, z) => { let m = 0; for (const [a, b, r] of lichtung) m = Math.max(m, smooth(r + 8, r - 8, Math.hypot(x - a, z - b) + perlin(x * 0.05, z * 0.05, 13) * 9)); return m; };

export default {
  id: 'wald', name: 'Wald und Flugplatz', kurz: 'Heimatgebiet', saat: 11, wasserY: 6.0, basisgebiet: true, wasser: { welle: 0.55 },
  text: 'Der alte Flugplatz mit Hangar 01, dichter Fichtenwald, Waldwege, eine Holzbrücke und der See mit drei Inseln.',
  schichten: ['waldboden', 'erde', 'gras', 'fels'], farbton: [1, 1, 0.97],
  hoehe(x, z) {
    let h = 13 + fbm(x * 0.0042, z * 0.0042, 5, 21) * 17 + fbm(x * 0.021, z * 0.021, 3, 22) * 2.2;
    const r = Math.hypot(x, z); h += smooth(330, 760, r) * (20 + 26 * (fbm(x * 0.003, z * 0.003, 3, 23) + 0.6));
    h = lerp(h, 12, platzMaske(x, z) * 0.97);
    const s = seeR(x, z); h = lerp(h, 3 + Math.max(0, (s - 60) * 0.045), smooth(150, 84, s)); h -= smooth(110, 40, s) * 3.2;
    for (const [ix, iz, ir] of INSELN) { const d = Math.hypot(x - ix, z - iz) + perlin(x * 0.09, z * 0.09, 31) * 4; h = Math.max(h, lerp(-2, 8.6 + ir * 0.06, smooth(ir * 1.7, ir * 0.35, d))); }
    return h;
  },
  fluesse: [{ pts: [[118, -205], [70, -196], [20, -214], [-50, -190], [-130, -205], [-215, -150], [-300, -150], [-400, -190], [-512, -170]], b: 6, y: 6.0, tiefe: 1.3, ufer: 13 }],
  flaechen: [
    { x: 20, z: 60, b: 360, t: 20, h: 12, rand: 24 }, { x: -50, z: 0, b: 170, t: 62, h: 12, rand: 26 }, { x: 110, z: -5, b: 150, t: 80, h: 12, rand: 30 },
    { x: -15, z: 118, b: 260, t: 62, h: 12, rand: 24 }, { x: -330, z: 300, b: 12, t: 10, rand: 12 }, { x: -255, z: -205, b: 10, t: 10, rand: 8, nurFrei: true }
  ],
  wege: [
    { b: 3.2, pts: [[-150, 30], [-190, 10], [-225, -60], [-229, -128], [-231, -164], [-255, -215], [-240, -290], [-120, -330], [10, -320], [70, -260], [75, -150], [60, -60]] },
    { b: 3.2, pts: [[-150, 60], [-205, 85], [-240, 150], [-300, 250], [-318, 306], [-370, 380]] },
    { b: 3.2, pts: [[205, 62], [260, 90], [290, 160], [235, 240], [150, 285], [30, 300], [-80, 270], [-200, 300], [-300, 250]] },
    { b: 2.4, pts: [[205, 30], [270, 20], [345, 60], [400, 160], [300, 160]] },
    { b: 2.4, pts: [[75, -150], [115, -165], [142, -178]] }, { b: 2.2, pts: [[-225, -60], [-320, -70], [-395, -40], [-440, 60], [-370, 130], [-240, 150]] },
    { b: 4, pts: [[-95, 14], [-125, 30], [-150, 60]] }
  ],
  zwei(x, z, h, ny, d) { return Math.max(platzMaske(x, z), lichtMaske(x, z), smooth(9.5, 7, h) * 0.8 * (d ? 1 : 1), smooth(3.5, 0, d.wegAbstand(x, z)) * 0.55); },
  baumraster: 6.4,
  baeume: [
    { art: 'fichte', hoehe: [15, 27], breite: 0.33, dichte: (x, z) => waldDichte(x, z) * smooth(0.2, -0.25, perlin(x * 0.008, z * 0.008, 41)) * 0.8 },
    { art: 'kiefer', hoehe: [15, 23], breite: 0.4, dichte: (x, z) => waldDichte(x, z) * smooth(-0.1, 0.35, perlin(x * 0.008, z * 0.008, 41)) * 0.42 },
    { art: 'birke', hoehe: [10, 17], breite: 0.42, dichte: (x, z) => waldDichte(x, z) * 0.12 + uferMaske(x, z) * 0.22 },
    { art: 'buche', hoehe: [12, 21], breite: 0.5, dichte: (x, z) => waldDichte(x, z) * smooth(0.05, 0.4, perlin(x * 0.011, z * 0.011, 43)) * 0.34 },
    { art: 'busch', hoehe: [1.4, 2.8], breite: 1.1, abstand: 1.6, ohneK: true, dichte: (x, z) => 0.05 + randMaske(x, z) * 0.35 }
  ],
  kraut(x, z, w, d) {
    const p = platzMaske(x, z), l = lichtMaske(x, z), h = d.hoehe(x, z);
    if (h < 7.3 && w < 0.75) return ['schilf', 1.5, 0.8];
    if (p > 0.6) return w < 0.3 ? ['gras3', 0.26, 1.9] : w < 0.42 ? ['gras2', 0.42, 1.2] : w < 0.46 ? ['blume', 0.4, 1.1] : null;
    if (l > 0.4) return w < 0.5 ? ['gras1', 0.55, 1.2] : w < 0.75 ? ['gras2', 0.65, 1.1] : w < 0.86 ? ['blume', 0.5, 1.1] : w < 0.92 ? ['heide', 0.45, 1.3] : null;
    const f = perlin(x * 0.03, z * 0.03, 51); if (f > 0.1) return w < 0.45 ? ['farn', 0.75, 1.5] : w < 0.6 ? ['gras3', 0.4, 1.5] : null; return w < 0.16 ? ['gras3', 0.35, 1.6] : w < 0.22 ? ['farn', 0.6, 1.5] : w < 0.27 ? ['heide', 0.4, 1.3] : null;
  },
  ankunft: { x: -52, z: 24, ry: 0 }, pad: { x: -40, z: 34 },
  orte: {
    start: [-40, 34], see: SEE, steg: [146, -181], insel1: [185, -215], insel2: [248, -262], wetterstation: [-330, 300], hochsitz1: [-268, -218], hochsitz2: [162, 296], bruecke: [-226, -141],
    lichtung1: [-255, -205], lichtung2: [150, 285], lichtung3: [-120, -330], lichtung4: [345, 60], testplatz: [115, -6], landebahn: [20, 60], turm: [-24, -8]
  },
  strecken: [
    { id: 'wa_training', name: 'Trainingsparcours', runden: 2, start: [92, 22], tore: [[104, 14, 2.6, 'tor'], [126, 6, 3], [138, -14, 3.4], [126, -34, 2.8, 'tor'], [100, -36, 4.4], [84, -20, 3], [86, 2, 2.6, 'ziel']] },
    { id: 'wa_rennen', name: 'Waldrennen', runden: 1, zu: false, schneise: 5.2, start: [-120, 78], tore: [[-150, 74, 3.2, 'tor'], [-184, 78, 3.6], [-214, 96, 3.4], [-236, 132, 4], [-240, 168, 3.4, 'tor'], [-258, 200, 4], [-284, 230, 5], [-276, 264, 3.6], [-240, 284, 3.4, 'tor'], [-200, 296, 4.4], [-160, 286, 5.6], [-122, 270, 4], [-84, 268, 3.4, 'tor'], [-46, 284, 4.6], [-6, 296, 5.4], [36, 296, 3.8], [76, 290, 3.4, 'tor'], [112, 282, 4.6], [148, 274, 6], [186, 256, 4.4], [222, 232, 3.4, 'tor'], [252, 200, 4.8], [262, 158, 4], [240, 112, 4.4], [190, 84, 3.2, 'ziel']] }
  ],
  bauen(g) {
    const H = 12, k = g.kit('Flugplatz');
    // Landebahn mit Markierungen
    const fl = g.kit('Flachbau', 'flach'); fl.box('asphalt', 340, 0.1, 18, 20, H - 0.02, 60, { k: false, teile: 20 }); fl.box('asphalt', 14, 0.1, 40, -52, H - 0.03, 34, { teile: 14 }); fl.box('asphalt', 120, 0.1, 24, -50, H - 0.035, 24, { teile: 20 }); fl.box('beton', 6, 0.1, 40, 84, H - 0.03, 32, { teile: 10 }); fl.box('beton', 56, 0.1, 40, 110, H - 0.03, -6, { teile: 14 });
    for (let i = 0; i < 14; i++) fl.box('lack', 11, 0.02, 0.5, -132 + i * 23.5, H + 0.08, 60, { farbe: 0xd8d4c8, ohne: ['ny'] }); for (const s of [-1, 1]) { fl.box('lack', 336, 0.02, 0.25, 20, H + 0.08, 60 + s * 8.6, { farbe: 0xc9c5b8, ohne: ['ny'] }); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) fl.box('lack', 12, 0.02, 1.1, 20 + e * 158, H + 0.08, 60 + s * (1.6 + i * 1.9), { farbe: 0xd8d4c8, ohne: ['ny'] }); }
    for (let i = 0; i < 18; i++) for (const s of [-1, 1]) { k.zyl('lack', 0.08, 0.1, 0.24, -145 + i * 19.4, H, 60 + s * 10, { farbe: F.anthrazit, seg: 8 }); k.zyl('glatt', 0.07, 0.05, 0.1, -145 + i * 19.4, H + 0.24, 60 + s * 10, { farbe: i === 0 ? 0x3bd16f : i === 17 ? 0xff4a33 : F.warm, seg: 8, glut: 255 }); }
    // Start- und Landeplatz
    const pad = (x, z, r, c = F.orange) => { fl.zyl('beton', r, r, 0.12, x, H, z, { seg: 32 }); const n = 32; for (let i = 0; i < n; i++) { const a = i / n * 6.283; if (i % 4 === 3) continue; fl.box('lack', r * 0.2, 0.02, 0.16, x + Math.cos(a) * r * 0.86, H + 0.12, z + Math.sin(a) * r * 0.86, { ry: -a + Math.PI / 2, farbe: c, ohne: ['ny'] }); } fl.box('lack', 0.22, 0.02, r * 0.8, x - r * 0.28, H + 0.12, z, { farbe: 0xe6e0d2, ohne: ['ny'] }); fl.box('lack', 0.22, 0.02, r * 0.8, x + r * 0.28, H + 0.12, z, { farbe: 0xe6e0d2, ohne: ['ny'] }); fl.box('lack', r * 0.5, 0.02, 0.22, x, H + 0.12, z, { farbe: 0xe6e0d2, ohne: ['ny'] }); g.kollider({ typ: 'zyl', x, y: H, z, r, h: 0.12 }); };
    pad(-40, 34, 2.6); pad(-30, 34, 1.7, F.weiss); pad(98, -14, 2.2); pad(122, 2, 1.7, F.weiss);
    // Kontrollturm
    k.in(-24, H, -8, 0, () => { k.box('ziegel', 6, 8, 6, 0, 0, 0, { k: true }); k.box('beton', 6.8, 0.3, 6.8, 0, 8, 0, { k: true }); k.box('fenster', 5.6, 2.1, 5.6, 0, 8.3, 0, { uv: 1.1, glut: 150, farbe: 0xffdfae, k: true }); k.box('beton', 6.8, 0.35, 6.8, 0, 10.4, 0, { farbe: F.anthrazit, k: true }); k.zyl('stahl', 0.06, 0.03, 5, 1.6, 10.7, -1.6, { farbe: F.rot, seg: 7 }); k.kugel('glatt', 0.12, 1.6, 15.8, -1.6, { farbe: 0xff3a22, glut: 250 }); k.in(0, 0.9, 3.02, 0, () => BT.fenster(k, 1.6, 1.4, 2)); k.in(0, 4.4, 3.02, 0, () => BT.fenster(k, 1.6, 1.4, 1)); k.in(-1.9, 0, 3.02, 0, () => BT.tuer(k)); for (const s of [-1, 1]) k.in(0, 8.3, s * 3.3, 0, () => BT.gelaender(k, 6.6, 0.95, F.anthrazit)); for (const s of [-1, 1]) k.in(s * 3.3, 8.3, 0, Math.PI / 2, () => BT.gelaender(k, 6.6, 0.95, F.anthrazit)); BT.leiter(k, 3.1, 0, 0, 9, Math.PI / 2, F.anthrazit); });
    // Garage
    k.in(-93, H, -6, 0, () => { BT.halle(k, { b: 14, t: 11, h: 3.6, first: 1.6, wandE: 'bretter', dachE: 'wellblech', dachF: 0x5a5e58, tor: [{ seite: 's', x: -3.2, b: 4.4, h: 3 }, { seite: 's', x: 3.2, b: 4.4, h: 3 }], fenster: 2, nachtlicht: 3 }); BT.regal(k, 3, 2, 0.5, 4); BT.fass(k, 5.8, 0.1, -4.4); BT.fass(k, 5.1, 0.1, -4.6, F.rostrot); });
    // Abstellflächen, Container, Tank
    k.in(-78, H, -30, 0.04, () => BT.container(k, F.oliv)); k.in(-69.5, H, -30.2, -0.03, () => BT.container(k, 0x7b3f2a)); k.in(-78, H + 2.6, -30, 0.02, () => BT.container(k, F.blau));
    k.zyl('lack', 1.1, 1.1, 4.6, -8, H + 1.2, -22, { achse: 'x', farbe: 0xb9b7ae, seg: 18, k: true }); for (const s of [-1.5, 1.5]) k.box('beton', 0.4, 0.5, 2, -8 + s, H - 0.1, -22); BT.palette(k, -66, H, 4, 0.2); BT.kiste(k, 1, 0.8, 0.8, -66, H + 0.14, 4, 0.3); BT.stapelHolz(k, -112, H, -14, 1.4); BT.bank(k, -34, H, 4.6, 0); BT.bank(k, -45, H, 14, 0);
    const lampen = [[-46, 14], [-72, 14], [-20, 14], [-100, 12], [60, 20], [84, 20], [130, 18], [96, -28], [130, -28]].map(([x, z]) => BT.mast(k, x, H, z, 6.5)); g.windsack(BT.windsack(k, -8, H, 40));
    BT.zaun(k, [[-128, H, -44], [-60, H, -46], [0, H, -46], [60, H, -48], [186, H, -48]], { h: 1.6 });
    // Drohnentestgelände: Hindernisse
    for (let i = 0; i < 5; i++) { k.zyl('lack', 0.09, 0.09, 4, 92 + i * 7, H, -38, { farbe: i % 2 ? F.orange : F.weiss, seg: 10, k: true }); } BT.trainingstor(k, 104, H, -20, 0.3, 3.4, 3.2); BT.trainingstor(k, 128, H, -14, 1.2, 3, 2.8, F.weiss); BT.trainingstor(k, 118, H, 14, -0.4, 3, 4.4); k.in(140, H, -6, 0.5, () => { BT.container(k, F.anthrazit); }); k.in(142, H, 6, 0.1, () => BT.container(k, F.orange, 6.06, false)); for (let i = 0; i < 6; i++) BT.reifen(k, 86, H + 0.13 + i * 0.24, -18, 0.42, { rx: Math.PI / 2 });
    k.backe(lampen); // Lichtkegel der Masten auf Bauteilen
    // Unterirdischer Lagerraum: Treppenschacht und Kammer
    g.untergrund({ x: -34, z: -26.2, hx: 1.1, hz: 3.1 }, [{ x: -34, z: -34, hx: 4.7, hz: 5.6 }, { x: -24.6, z: -34, hx: 4.9, hz: 4.8 }], H);
    const u = g.kit('Lagerraum', 'innen'); const uy = H - 3.6; u.vorgabe = { sonne: 0 }; k.in(-34, H, -26.2, 0, () => { for (const s of [-1, 1]) k.box('beton', 0.22, 0.95, 6.6, s * 1.2, -0.1, 0, { k: true }); k.box('beton', 2.62, 0.95, 0.22, 0, -0.1, -3.25, { k: true }); for (const s of [-1, 1]) k.box('stahl', 0.05, 0.05, 6.4, s * 1.2, 1.55, 0, { farbe: F.gelb }); for (const s of [-1, 1]) for (const q of [-3, 0, 3]) k.box('stahl', 0.05, 0.7, 0.05, s * 1.2, 0.85, q, { farbe: F.gelb }); });
    u.in(-34, H, -23.3, 0, () => BT.treppe(u, 18, 2.2, -0.2, 0.33, 'beton', { teile: 0.8 })); for (const s of [-1, 1]) u.box('beton', 0.1, 3.6, 6.4, -34 + s * 1.12, uy, -26.2, { teile: 0.8, k: true });
    u.in(-34, uy, -34, 0, () => { const o = { teile: 0.8, k: true }; u.box('beton', 9.2, 0.1, 9.4, 0, -0.1, 0, o); u.box('beton', 9.2, 0.2, 9.4, 0, 2.8, 0, o); u.box('ziegel', 0.1, 2.8, 9.4, -4.55, 0, 0, o); u.box('ziegel', 0.1, 2.8, 6.4, 4.55, 0, -1.5, o); u.box('ziegel', 0.1, 2.8, 1.6, 4.55, 0, 3.9, o); u.box('ziegel', 0.1, 0.7, 1.4, 4.55, 2.1, 2.4, { teile: 0.6 }); u.box('ziegel', 9.2, 2.8, 0.1, 0, 0, -4.65, o); for (const s of [-1, 1]) u.box('ziegel', 3.4, 2.8, 0.1, s * 2.85, 0, 4.65, o); u.box('ziegel', 2.3, 0.7, 0.1, 0, 2.1, 4.65, { teile: 0.6 });
      for (const s of [-1, 1]) for (const z of [-2.6, 0.2]) u.in(s * 3.9, 0, z, Math.PI / 2, () => BT.regal(u, 2.2, 2.2, 0.6, 4, { farbe: F.anthrazit })); for (let i = 0; i < 9; i++) BT.kiste(u, 0.5 + hash2(i, 1) * 0.4, 0.4 + hash2(i, 2) * 0.3, 0.5, -3 + (i % 5) * 1.4, i > 5 ? 0.55 : 0, -3.9 + (i % 2) * 0.3, hash2(i, 3) * 0.5); BT.fass(u, 1.6, 0, 1.6); BT.fass(u, 2.2, 0, 1.9, F.oliv); BT.tisch(u, 1.8, 0.85, 0.8); u.rohr('stahl', [[-4.4, 2.5, -4.4], [-4.4, 2.5, 4.4]], 0.06, { farbe: F.rostrot }); for (const z of [-2.4, 1.8]) { u.box('lack', 1.3, 0.08, 0.16, 0, 2.7, z, { farbe: F.anthrazit }); u.box('glatt', 1.2, 0.03, 0.1, 0, 2.67, z, { farbe: 0xffe9c0, lampe: [1, 3.9] }); } });
    u.backe([{ x: -34, y: uy + 2.45, z: -36.4, g: 1, s: 1.5, r: 9 }, { x: -34, y: uy + 2.45, z: -32.2, g: 1, s: 1.5, r: 9 }, { x: -34, y: H + 2, z: -24.6, g: 2, s: 1.6, r: 9 }], u.kollider.filter((q) => q.hy > 0.3));
    // Holzbrücke über den Bach, Hochsitze, Steg
    const w = g.kit('Waldbauten'); const hb = g.h(-230, -132) + 0.05; w.in(-230, hb, -149, Math.PI / 2, () => BT.holzbruecke(w, 34, 2.8, { pfeiler: [-8, 0, 8], tief: 6 })); w.in(76.8, 8.4, -199.5, Math.PI / 2 - 0.02, () => BT.holzbruecke(w, 27, 3, { pfeiler: [-6, 6], tief: 4 }));
    for (const [x, z, ry] of [[-268, -218, 0.6], [162, 296, 2.4], [-405, -52, 1.2], [352, 74, -0.6]]) w.in(x, g.h(x, z), z, ry, () => BT.hochsitz(w)); w.in(140, 6.55, -177, 0.62, () => BT.steg(w, 20, 2.4, 5)); w.in(132, 6.05, -186, 0.5, () => BT.rumpf(w, 3.8, 1.5, 0.6, { farbe: 0x5d6b4a, deck: 0.45 }));
    w.in(-330, g.h(-330, 300), 300, 0.4, () => BT.wetterstation(w)); BT.stapelHolz(w, -246, g.h(-246, -194), -194, 0.5); BT.stapelHolz(w, 158, g.h(158, 268), 268, 1.9, 5); BT.stapelHolz(w, -205, g.h(-205, 92), 92, 0.4, 5); for (const [x, z] of [[-120, -326], [30, 296], [255, 86], [-236, -100], [-296, 238]]) BT.bank(w, x, g.h(x, z), z, hash2(x, z) * 6);
    w.in(-262, g.h(-262, -196) , -196, 2.2, () => { w.box('bretter', 5, 2.3, 4, 0, -0.1, 0, { k: true, farbe: 0xb8a58a }); BT.satteldach(w, 'wellblech', 5, 4, 2.2, 1.4, 0.4, { farbe: 0x5a6152 }); w.in(0, 0, 2.02, 0, () => BT.tuer(w, 0.9, 1.9, 0x5e4a35)); w.in(2.51, 0.9, 0, Math.PI / 2, () => BT.fenster(w, 0.9, 0.8, 4)); });
    for (let i = 0; i < 46; i++) { const x = (hash2(i, 61) - 0.5) * 900, z = (hash2(i, 62) - 0.5) * 900; if (!g.d.frei(x, z, 3) || g.h(x, z) < 6.4) continue; BT.felsen(w, x, g.h(x, z), z, 0.5 + hash2(i, 63) * 1.7, { fein: 1 }); }
    for (const [x, z, r] of [[180, -206, 1.6], [191, -222, 2.2], [250, -270, 1.8], [236, -186, 1.3], [128, -196, 1.1], [152, -160, 1.4]]) BT.felsen(w, x, g.h(x, z), z, r);
    g.schild(-41.5, H + 1.6, 37.4, 0, 1.6, 0.5, 'START 1'); g.schild(98, H + 2.6, 17.4, 0, 4.2, 0.9, 'Testgelände');
  }
};
function randMaske(x, z) { const p = platzMaske(x, z); return smooth(0.02, 0.3, p) * smooth(0.75, 0.4, p); }
function uferMaske(x, z) { const s = seeR(x, z); return smooth(150, 128, s) * smooth(84, 104, s); }
function waldDichte(x, z) { const p = platzMaske(x, z), l = lichtMaske(x, z), d = smooth(-0.62, 0.1, fbm(x * 0.012, z * 0.012, 3, 44)); return Math.max(0, 1 - p * 1.4 - l * 1.3) * (0.35 + 0.65 * d) * smooth(80, 100, seeR(x, z)); }
