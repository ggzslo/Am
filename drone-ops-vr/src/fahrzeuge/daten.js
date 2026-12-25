// Fahrzeuge der Garage. Alle Werte sind frei erfunden und vereinfacht.
export const FAHRZEUGE = [
  { id: 'gelaendewagen', name: 'Geländewagen', level: 1, preis: 0, text: 'Der alte Wagen vom Flugplatz. Rostig, zäh und mit Platz für zwei Drohnen.', v: 21, rueck: 7, kraft: 6.2, lenk: 0.56, rad: 2.6, spur: 1.5, haft: 0.95, masse: 1700, laedt: 2, gelaende: 0.9, medium: 'land', breite: 1.8, lang: 4.1, sitz: [-0.38, 1.18, 0.05], ton: 0.5, r: 0.39, zieht: true },
  { id: 'quad', name: 'Quad', level: 2, preis: 1800, text: 'Klein, wendig und im Gelände kaum aufzuhalten.', v: 19, rueck: 5, kraft: 8.5, lenk: 0.66, rad: 1.35, spur: 1, haft: 1, masse: 320, laedt: 1, gelaende: 0.97, medium: 'land', breite: 1.15, lang: 2, sitz: [0, 1.02, 0.22], ton: 0.85, r: 0.3 },
  { id: 'motocross', name: 'Motocross-Motorrad', level: 3, preis: 2600, text: 'Für Schanzen gebaut. Die Drohne reist im Rucksack mit.', v: 27, rueck: 2, kraft: 11, lenk: 0.6, rad: 1.45, spur: 0.2, haft: 1.05, masse: 120, laedt: 1, gelaende: 0.94, medium: 'land', breite: 0.7, lang: 2.1, sitz: [0, 1.2, 0.18], ton: 1, r: 0.34, neigt: true },
  { id: 'anhaenger', name: 'Anhänger', level: 5, preis: 2200, text: 'Mobile Werkbank für Geländewagen und Transporter: drei Drohnen mehr und Reparaturen vor Ort.', v: 0, laedt: 3, medium: 'zug', breite: 1.6, lang: 2.8, r: 0.32, rad: 2.3 },
  { id: 'transporter', name: 'Transporter', level: 6, preis: 6800, text: 'Rollende Einsatzzentrale. Vier Drohnen, viel Stauraum, liebt die Straße.', v: 25, rueck: 6, kraft: 4.6, lenk: 0.5, rad: 3.2, spur: 1.65, haft: 0.85, masse: 2400, laedt: 4, gelaende: 0.6, medium: 'land', breite: 2, lang: 5.2, sitz: [-0.42, 1.5, -1.0], ton: 0.4, r: 0.36, zieht: true },
  { id: 'boot', name: 'Motorboot', level: 7, preis: 5200, text: 'Für See, Fluss und Küste. Liegt am Steg.', v: 17, rueck: 3, kraft: 5, lenk: 0.5, rad: 2.6, spur: 1.4, haft: 0.6, masse: 700, laedt: 1, gelaende: 1, medium: 'wasser', breite: 1.9, lang: 4.8, sitz: [0.25, 1.15, 0.3], ton: 0.55, r: 0.3 },
  { id: 'schneemobil', name: 'Schneemobil', level: 9, preis: 5800, text: 'Zieht auf Schnee allen davon. Auf Asphalt schleicht es.', v: 26, rueck: 4, kraft: 10, lenk: 0.55, rad: 1.7, spur: 0.95, haft: 0.9, masse: 280, laedt: 1, gelaende: 1, medium: 'schnee', breite: 1.1, lang: 2.7, sitz: [0, 1.02, 0.3], ton: 0.95, r: 0.2 }
];
export const FAHRZEUG = Object.fromEntries(FAHRZEUGE.map((f) => [f.id, f]));
export const FARBEN = ['#59603f', '#e2661c', '#ece7db', '#1b1c1e', '#35607a', '#a8332a', '#d8a92c', '#8a8d8e'];
/** Stellplätze in den Gebieten: [x, z, gier]; Einfahrt für die Anreise: Straßenpunkt und Blickrichtung zum nächsten Punkt */
export const STELLPLATZ = {
  wald: { gelaendewagen: [-96.2, -5, Math.PI], transporter: [-89.8, -5, Math.PI], quad: [-83.4, 1, Math.PI], motocross: [-81.2, 1, Math.PI], schneemobil: [-79, 1, Math.PI], anhaenger: [-103.5, 1, Math.PI], boot: [160, -188, -0.9], schild: [-85.4, -0.4], punkt: [-87, 3] },
  emsland: { basis: [96, 30], boot: [-72, 112, 2.6], punkt: [94, 26] }, rennpark: { basis: [-18, 116], punkt: [-20, 111] }, berge: { basis: [88, 270], boot: [150, 330, 0], punkt: [92, 268] }, industrie: { basis: [-18, 158], punkt: [-18, 152] }, kueste: { basis: [-84, -18], boot: [20, 74, Math.PI], punkt: [-88, -20] }
};
export const EINFAHRT = { wald: [[-300, 250], [-240, 150]], emsland: [[380, -14], [200, -10]], rennpark: [[-40, 340], [-60, 250]], berge: [[84, 400], [118, 300]], industrie: [[10, 380], [0, 240]], kueste: [[-330, -90], [-180, -60]] };
export const wartungskosten = (f) => Math.round((100 - f.zustand) * 4 / 5) * 5;
/** Rundkurse für die Zeitfahrt. Land: Abschnitte der vorhandenen Wege [Weg, von, bis]; Wasser: Punkte */
export const RUNDEN = {
  wald: { land: [[6, 0, 2], [1, 0, 2], [5, 5, 0], [0, 2, 0]], wasser: [[165, -178], [215, -161], [270, -186], [289, -235], [270, -284], [215, -309], [160, -287], [146, -240], [165, -178]] },
  rennpark: { land: [[0, 0, 20]] }, emsland: { land: [[2, 0, 2], [4, 0, 3]], wasser: [[-90, 40], [-70, 120], [10, 190], [40, 280], [10, 190], [-70, 120], [-100, 20], [-50, -70], [30, -140]] },
  berge: { land: [[3, 0, 6]] }, industrie: { land: [[2, 0, 1], [1, 2, 4], [1, 4, 0], [1, 0, 2], [2, 1, 0]] }, kueste: { land: [[0, 3, 6]] }
};
/** Torpunkte eines Rundkurses im Abstand von rund 45 m */
export function rundkurs(g, art) {
  const R = RUNDEN[g.def.id]?.[art]; if (!R) return null; let P = []; if (art === 'wasser') P = R; else for (const [w, a, b] of R) { const q = g.d.wege[w].pts, i = Math.min(a, b) * 5, j = Math.max(a, b) * 5, t = q.slice(i, j + 1); P.push(...(a > b ? t.reverse() : t)); }
  if (art === 'wasser') return P; const r = [P[0]]; let l = 0; for (let i = 1; i < P.length; i++) { l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l > 32) { r.push(P[i]); l = 0; } } const e = P[P.length - 1], v = r[r.length - 1]; if (Math.hypot(e[0] - v[0], e[1] - v[1]) > 12) r.push(e); return r;
}
