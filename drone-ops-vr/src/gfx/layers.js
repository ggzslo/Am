// Ebenen der Textur-Arrays. Reihenfolge = Index im Shader. Gemeinsame Quelle
// für die Bauzeit-Werkzeuge und die Laufzeit.
export const BAU_EBENEN = [
  'beton', 'estrich', 'asphalt', 'bretter', 'holzhell', 'wellblech', 'rost', 'stahl',
  'lack', 'ziegel', 'putz', 'dachziegel', 'gummi', 'fels', 'plane', 'rinde',
  'gitter', 'fenster', 'carbon', 'glatt', 'fell', 'pflaster', 'reet', 'tarn'
];
export const BODEN_EBENEN = ['gras', 'waldboden', 'erde', 'fels', 'sand', 'schnee', 'acker', 'kies'];
export const L = Object.fromEntries(BAU_EBENEN.map((n, i) => [n, i]));
export const B = Object.fromEntries(BODEN_EBENEN.map((n, i) => [n, i]));

// Glanzverhalten je Bauebene: [Spiegelstärke der Umgebung, Glanzlicht, Schärfe]
export const GLANZ = {
  beton: [0.02, 0.03, 8], estrich: [0.1, 0.15, 24], asphalt: [0.02, 0.05, 10], bretter: [0.0, 0.03, 8],
  holzhell: [0.03, 0.08, 16], wellblech: [0.1, 0.2, 20], rost: [0.02, 0.05, 8], stahl: [0.5, 0.6, 40],
  lack: [0.16, 0.45, 48], ziegel: [0, 0.02, 6], putz: [0, 0.02, 6], dachziegel: [0.03, 0.08, 14],
  gummi: [0.03, 0.12, 14], fels: [0, 0.03, 8], plane: [0, 0.02, 6], rinde: [0, 0.01, 6],
  gitter: [0.25, 0.35, 28], fenster: [0.75, 0.9, 90], carbon: [0.2, 0.5, 60], glatt: [0.05, 0.15, 24],
  fell: [0, 0.02, 6], pflaster: [0.02, 0.05, 10], reet: [0, 0.01, 6], tarn: [0, 0.02, 6]
};
// Kachelgröße in Metern je Bauebene (1 Texturwiederholung)
export const KACHEL = {
  beton: 3, estrich: 4, asphalt: 2.4, bretter: 1.6, holzhell: 1.2, wellblech: 2.2, rost: 2, stahl: 1,
  lack: 1.5, ziegel: 1.6, putz: 3, dachziegel: 2, gummi: 0.5, fels: 5, plane: 2, rinde: 1,
  gitter: 0.6, fenster: 3, carbon: 0.12, glatt: 1, fell: 0.3, pflaster: 2, reet: 1.5, tarn: 3
};
// Rechtecke im Laub-Atlas (u, v, Breite, Höhe; Ursprung oben links; Atlas 4x4 Felder)
export const LAUB = {
  fichte: [0, 0, 0.5, 0.25], kiefer: [0.5, 0, 0.25, 0.25], birke: [0.75, 0, 0.25, 0.25],
  buche: [0, 0.25, 0.25, 0.25], busch: [0.25, 0.25, 0.25, 0.25], farn: [0.5, 0.25, 0.25, 0.25], kahl: [0.75, 0.25, 0.25, 0.25],
  gras1: [0, 0.5, 0.25, 0.25], gras2: [0.25, 0.5, 0.25, 0.25], gras3: [0.5, 0.5, 0.25, 0.25], schilf: [0.75, 0.5, 0.25, 0.25],
  korn: [0, 0.75, 0.25, 0.25], heide: [0.25, 0.75, 0.25, 0.25], duene: [0.5, 0.75, 0.25, 0.25], blume: [0.75, 0.75, 0.25, 0.25]
};
