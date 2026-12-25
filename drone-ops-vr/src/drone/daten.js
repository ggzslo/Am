// Drohnenklassen und Bauteile. Alle Werte sind vereinfachte Spielwerte.
// Massen in kg, Schub in Newton je Rotor, Kapazität in Wattstunden (Spielmaßstab).

export const KLASSEN = [
  { id: 'scout', nr: 1, name: 'Scout', art: 'Einsteigerdrohne', level: 1, preis: 0, rotoren: 4, masse: 0.42, k: 0.030, agil: 7, neig: 38, stabil: 74, robust: 1.0, last: 0.8, radius: 0.34, faehigkeit: 'Gutmütig: verzeiht harte Landungen.', farben: ['#e2661c', '#1b1c1e', '#ece7db'] },
  { id: 'falcon', nr: 2, name: 'Falcon', art: 'Renndrohne', level: 3, preis: 2400, rotoren: 4, masse: 0.30, k: 0.0105, agil: 13, neig: 62, stabil: 38, robust: 0.7, last: 0.3, radius: 0.27, faehigkeit: 'Schubreserve: kurzer Turbo auf Geraden.', turbo: 1.45, farben: ['#1b1c1e', '#e2661c', '#ece7db'] },
  { id: 'titan', nr: 3, name: 'Titan', art: 'Transportdrohne', level: 5, preis: 4200, rotoren: 8, masse: 3.4, k: 0.105, agil: 4.2, neig: 30, stabil: 88, robust: 1.7, last: 9, radius: 0.85, faehigkeit: 'Seilwinde: nimmt Lasten bis 9 kg auf.', farben: ['#59603f', '#1b1c1e', '#d8a92c'] },
  { id: 'rescue', nr: 4, name: 'Rescue', art: 'Rettungsdrohne', level: 8, preis: 5600, rotoren: 6, masse: 1.9, k: 0.052, agil: 6.4, neig: 40, stabil: 84, robust: 1.3, last: 4, radius: 0.62, faehigkeit: 'Wärmebild: Suchziele werden aus größerer Entfernung erkannt.', scan: 1.7, farben: ['#a8332a', '#ece7db', '#1b1c1e'] },
  { id: 'aqua', nr: 5, name: 'Aqua', art: 'Wasserdrohne', level: 11, preis: 6400, rotoren: 4, masse: 1.5, k: 0.048, agil: 6, neig: 36, stabil: 80, robust: 1.2, last: 3, radius: 0.55, faehigkeit: 'Schwimmt: kann auf Wasser landen und starten.', schwimmt: true, dicht: true, farben: ['#35607a', '#ece7db', '#e2661c'] },
  { id: 'ranger', nr: 8, name: 'Ranger', art: 'Naturbeobachtungsdrohne', level: 14, preis: 7000, rotoren: 4, masse: 0.8, k: 0.026, agil: 6.8, neig: 38, stabil: 86, robust: 0.95, last: 1, radius: 0.42, faehigkeit: 'Flüsterpropeller: Tiere bleiben ruhig, die Kamera zoomt weiter.', leise: true, zoom: 2, farben: ['#59603f', '#7a6248', '#1b1c1e'] },
  { id: 'alpine', nr: 6, name: 'Alpine', art: 'Gebirgsdrohne', level: 17, preis: 8200, rotoren: 6, masse: 1.7, k: 0.036, agil: 7.2, neig: 46, stabil: 90, robust: 1.35, last: 3, radius: 0.6, faehigkeit: 'Höhenmotoren: voller Schub in dünner Luft, hält Böen stand.', hoehe: true, windschutz: 0.45, farben: ['#ece7db', '#e2661c', '#35506a'] },
  { id: 'storm', nr: 7, name: 'Storm', art: 'Wetterforschungsdrohne', level: 21, preis: 9800, rotoren: 6, masse: 2.3, k: 0.040, agil: 6.2, neig: 44, stabil: 94, robust: 1.5, last: 2.5, radius: 0.66, faehigkeit: 'Wetterfest: Regen und Sturm schaden nicht, misst schneller.', dicht: true, windschutz: 0.65, messen: 2, farben: ['#3a3d40', '#d8a92c', '#ece7db'] },
  { id: 'builder', nr: 9, name: 'Builder', art: 'Konstruktionsdrohne', level: 25, preis: 11500, rotoren: 8, masse: 3.2, k: 0.085, agil: 5, neig: 32, stabil: 95, robust: 1.8, last: 8, radius: 0.82, faehigkeit: 'Präzisionsgreifer: setzt Bauteile zentimetergenau ab.', greif: 2, farben: ['#d8a92c', '#1b1c1e', '#8a8d8e'] },
  { id: 'explorer', nr: 10, name: 'Explorer', art: 'Expeditionsdrohne', level: 30, preis: 15000, rotoren: 6, masse: 2.0, k: 0.030, agil: 7.5, neig: 48, stabil: 90, robust: 1.5, last: 4.5, radius: 0.66, faehigkeit: 'Langstrecke: doppelte Energieausbeute, erweitertes Suchradar.', effizient: 1.8, scan: 1.4, dicht: true, windschutz: 0.3, farben: ['#c4c8cb', '#1b1c1e', '#e2661c'] }
];
export const KLASSE = Object.fromEntries(KLASSEN.map((k) => [k.id, k]));

// g = Größenklasse der Motoren/Propeller/Akkus: 1 leicht, 2 mittel, 3 schwer
export const TEILE = {
  motor: { name: 'Elektromotoren', slot: 'Motor', liste: [
    { id: 'm1', name: 'M-2206 Standard', level: 1, preis: 0, masse: 0.030, schub: 7.2, zug: 1, haltbar: 1, text: 'Zuverlässiger Grundmotor.' },
    { id: 'm2', name: 'M-2306 Sport', level: 3, preis: 420, masse: 0.034, schub: 10.5, zug: 1.18, haltbar: 0.85, text: 'Spricht schnell an, braucht mehr Strom.' },
    { id: 'm3', name: 'M-2812 Drehmoment', level: 5, preis: 680, masse: 0.070, schub: 17, zug: 1.05, haltbar: 1.15, text: 'Für große Propeller und schwere Rahmen.' },
    { id: 'm4', name: 'M-3510 Langlauf', level: 12, preis: 1150, masse: 0.085, schub: 21, zug: 0.84, haltbar: 1.5, text: 'Sparsam und langlebig.' },
    { id: 'm5', name: 'M-4014 Meister', level: 24, preis: 2400, masse: 0.095, schub: 30, zug: 0.95, haltbar: 1.3, text: 'Höchste Leistung für jede Klasse.' } ] },
  propeller: { name: 'Propeller', slot: 'Propeller', liste: [
    { id: 'p1', name: 'Zweiblatt Kunststoff', level: 1, preis: 0, masse: 0.004, schub: 1, zug: 1, blatt: 2, haltbar: 1, text: 'Günstig und leicht zu ersetzen.' },
    { id: 'p2', name: 'Dreiblatt Renn', level: 3, preis: 160, masse: 0.006, schub: 1.12, zug: 1.14, agil: 1.15, blatt: 3, haltbar: 0.8, text: 'Mehr Griff in Kurven.' },
    { id: 'p3', name: 'Carbon Langblatt', level: 7, preis: 380, masse: 0.008, schub: 1.08, zug: 0.86, agil: 0.95, blatt: 2, haltbar: 1.2, text: 'Ruhiger Lauf, längere Flugzeit.' },
    { id: 'p4', name: 'Flüsterpropeller', level: 13, preis: 620, masse: 0.007, schub: 1.0, zug: 0.92, blatt: 2, haltbar: 1, leise: true, text: 'Kaum hörbar, ideal für Tierbeobachtung.' },
    { id: 'p5', name: 'Vierblatt Schwerlast', level: 9, preis: 540, masse: 0.012, schub: 1.24, zug: 1.12, agil: 0.92, blatt: 4, haltbar: 1.3, text: 'Hebt mehr, dreht träger.' } ] },
  akku: { name: 'Akkus', slot: 'Akku', liste: [
    { id: 'a1', name: 'LiPo 1500', level: 1, preis: 0, masse: 0.17, wh: 26, text: 'Genug für die ersten Flüge.' },
    { id: 'a2', name: 'LiPo 2200', level: 2, preis: 280, masse: 0.23, wh: 38, text: 'Der Allrounder.' },
    { id: 'a3', name: 'LiPo 5000', level: 6, preis: 760, masse: 0.52, wh: 88, text: 'Für lange Einsätze.' },
    { id: 'a4', name: 'Festkörper 8000', level: 15, preis: 1700, masse: 0.68, wh: 150, text: 'Leicht im Verhältnis zur Kapazität.' },
    { id: 'a5', name: 'Festkörper 16000', level: 27, preis: 3400, masse: 1.25, wh: 310, text: 'Für Expeditionen und Schwerlast.' } ] },
  kamera: { name: 'Kameras', slot: 'Kamera', liste: [
    { id: 'k1', name: 'Analogkamera', level: 1, preis: 0, masse: 0.02, sicht: 1, rausch: 0.12, text: 'Leichtes Bildrauschen, geringe Verzögerung.' },
    { id: 'k2', name: 'HD-Kamera', level: 2, preis: 240, masse: 0.045, sicht: 1.15, rausch: 0.03, text: 'Klares Bild.' },
    { id: 'k3', name: 'Gimbal 4K', level: 8, preis: 890, masse: 0.12, sicht: 1.35, rausch: 0, gimbal: true, foto: 1.3, text: 'Hält den Horizont, bessere Fotos.' },
    { id: 'k4', name: 'Wärmebild', level: 12, preis: 1500, masse: 0.11, sicht: 1.7, rausch: 0.02, waerme: true, text: 'Findet Menschen und Tiere im Dickicht.' } ] },
  fahrwerk: { name: 'Fahrwerke', slot: 'Fahrwerk', liste: [
    { id: 'f1', name: 'Kufen kurz', level: 1, preis: 0, masse: 0.03, hart: 1, text: 'Einfach und leicht.' },
    { id: 'f2', name: 'Federbeine', level: 4, preis: 260, masse: 0.07, hart: 1.7, text: 'Schluckt harte Landungen.' },
    { id: 'f3', name: 'Einziehfahrwerk', level: 10, preis: 780, masse: 0.11, hart: 1.4, k: 0.93, einziehbar: true, text: 'Klappt im Flug ein, weniger Luftwiderstand.' },
    { id: 'f4', name: 'Geländekufen breit', level: 6, preis: 340, masse: 0.12, hart: 1.5, k: 1.04, text: 'Sicherer Stand auf unebenem Boden.' } ] },
  schutz: { name: 'Schutzbügel', slot: 'Schutz', liste: [
    { id: 's0', name: 'Ohne', level: 1, preis: 0, masse: 0, robust: 1, text: 'Leicht und schnell.' },
    { id: 's1', name: 'Propellerbügel', level: 1, preis: 120, masse: 0.05, robust: 1.45, k: 1.07, text: 'Schützt bei leichten Berührungen.' },
    { id: 's2', name: 'Vollkäfig Carbon', level: 9, preis: 720, masse: 0.13, robust: 2.2, k: 1.18, text: 'Für enge Hallen und Höhlen.' } ] },
  licht: { name: 'Beleuchtung', slot: 'Licht', liste: [
    { id: 'l1', name: 'Positionslichter', level: 1, preis: 0, masse: 0.006, hell: 0.4, text: 'Rot links, grün rechts.' },
    { id: 'l2', name: 'LED-Scheinwerfer', level: 3, preis: 180, masse: 0.03, hell: 1, text: 'Leuchtet bei Nacht den Boden aus.' },
    { id: 'l3', name: 'Suchscheinwerfer', level: 11, preis: 640, masse: 0.08, hell: 1.8, sicht: 1.15, text: 'Weiter Lichtkegel für Nachteinsätze.' } ] },
  gehaeuse: { name: 'Gehäuse', slot: 'Gehäuse', liste: [
    { id: 'g1', name: 'Kunststoffhaube', level: 1, preis: 0, masse: 0.04, robust: 1, text: 'Standardabdeckung.' },
    { id: 'g2', name: 'Wetterschutz IP54', level: 5, preis: 460, masse: 0.08, robust: 1.15, dicht: true, text: 'Regenfest. Pflicht bei Sturm.' },
    { id: 'g3', name: 'Carbon-Aeroschale', level: 14, preis: 1300, masse: 0.05, robust: 1.3, k: 0.88, text: 'Strömungsgünstig und leicht.' },
    { id: 'g4', name: 'Expeditionsgehäuse', level: 20, preis: 2100, masse: 0.16, robust: 1.8, dicht: true, text: 'Stoßfest, staub- und wasserdicht.' } ] },
  behaelter: { name: 'Transportbehälter', slot: 'Behälter', liste: [
    { id: 'b0', name: 'Ohne', level: 1, preis: 0, masse: 0, last: 0, text: 'Kein zusätzlicher Stauraum.' },
    { id: 'b1', name: 'Lasthaken', level: 1, preis: 90, masse: 0.03, last: 0.4, text: 'Erhöht die zulässige Last leicht.' },
    { id: 'b2', name: 'Transportbox', level: 5, preis: 520, masse: 0.2, last: 1.5, k: 1.06, ruhig: 1.6, text: 'Schützt empfindliche Fracht.' },
    { id: 'b3', name: 'Seilwinde', level: 9, preis: 980, masse: 0.26, last: 2.4, winde: true, text: 'Setzt Lasten sanft aus der Höhe ab.' } ] },
  greifer: { name: 'Greifarme', slot: 'Greifer', liste: [
    { id: 'r0', name: 'Ohne', level: 1, preis: 0, masse: 0, greif: 1, text: 'Lasten werden am Haken aufgenommen.' },
    { id: 'r1', name: 'Zweifingergreifer', level: 7, preis: 560, masse: 0.1, greif: 1.5, text: 'Größerer Fangbereich beim Aufnehmen.' },
    { id: 'r2', name: 'Präzisionsarm', level: 18, preis: 1900, masse: 0.2, greif: 2.2, text: 'Setzt Bauteile zentimetergenau ab.' } ] },
  schwimmer: { name: 'Schwimmkörper', slot: 'Schwimmer', liste: [
    { id: 'w0', name: 'Ohne', level: 1, preis: 0, masse: 0, text: 'Nicht für Wasserlandungen.' },
    { id: 'w1', name: 'Schaumschwimmer', level: 6, preis: 420, masse: 0.14, k: 1.12, schwimmt: true, text: 'Erlaubt Landungen auf dem Wasser.' } ] }
};
export const TEIL = Object.fromEntries(Object.entries(TEILE).flatMap(([art, a]) => a.liste.map((t) => [t.id, { ...t, art }])));
export const MUSTER = ['Einfarbig', 'Rallyestreifen', 'Zweigeteilt', 'Tarnmuster', 'Carbon', 'Metallic'];
export const LACKE = ['#e2661c', '#1b1c1e', '#ece7db', '#59603f', '#3a3d40', '#c4c8cb', '#a8332a', '#d8a92c', '#35607a', '#7a6248', '#2f5d50', '#6b4a7d'];
export const DRUCKTEILE = [ // Vorlagen des 3D-Druckers
  { id: 'd0', name: 'Keine', masse: 0, zeit: 0, preis: 0, level: 1, text: 'Ohne Anbauteil.' },
  { id: 'd1', name: 'Rennhaube', masse: 0.012, zeit: 9, preis: 60, level: 1, k: 0.97, text: 'Flache Haube, etwas weniger Luftwiderstand.' },
  { id: 'd2', name: 'Kameraschutz', masse: 0.015, zeit: 7, preis: 40, level: 1, robust: 1.08, text: 'Schützt die Linse bei Berührungen.' },
  { id: 'd3', name: 'Heckflosse', masse: 0.014, zeit: 8, preis: 70, level: 4, stabil: 4, text: 'Beruhigt den Geradeausflug.' },
  { id: 'd4', name: 'Antennenhalter', masse: 0.01, zeit: 6, preis: 50, level: 6, sicht: 1.06, text: 'Bessere Verbindung, größere Suchreichweite.' },
  { id: 'd5', name: 'Kühlrippen', masse: 0.02, zeit: 10, preis: 90, level: 9, haltbar: 1.12, text: 'Motoren verschleißen langsamer.' }
];
export const DRUCK = Object.fromEntries(DRUCKTEILE.map((d) => [d.id, d]));

export const standardTeile = () => ({ motor: 'm1', propeller: 'p1', akku: 'a1', kamera: 'k1', fahrwerk: 'f1', schutz: 's0', licht: 'l1', gehaeuse: 'g1', behaelter: 'b0', greifer: 'r0', schwimmer: 'w0' });
const WERK = { titan: { motor: 'm3', propeller: 'p1', akku: 'a3', behaelter: 'b1' }, rescue: { motor: 'm3', akku: 'a3', kamera: 'k2' }, aqua: { motor: 'm3', akku: 'a2', gehaeuse: 'g2' }, ranger: { motor: 'm2', akku: 'a2', kamera: 'k2' }, alpine: { motor: 'm3', akku: 'a3' }, storm: { motor: 'm3', akku: 'a3', gehaeuse: 'g2' }, builder: { motor: 'm3', propeller: 'p5', akku: 'a3', behaelter: 'b1' }, explorer: { motor: 'm3', akku: 'a3', kamera: 'k2' }, falcon: { motor: 'm2' } };
/** Neue Drohne mit Werksausstattung */
export function neueDrohne(klasse, uid, name) { const k = KLASSE[klasse]; return { uid, klasse, name: name || k.name, teile: { ...standardTeile(), ...(WERK[klasse] || {}) }, farben: [...k.farben], muster: 0, druck: 'd0', druckfarbe: '#e2661c', zustand: { motor: 100, propeller: 100, rahmen: 100, akku: 100 }, ladung: 100, flugzeit: 0, montiert: true, bonus: 0 }; }

/** Leitet aus Klasse, Bauteilen und Zustand alle Flug- und Anzeigewerte ab */
export function berechne(d, { boni = {} } = {}) {
  const K = KLASSE[d.klasse], T = Object.fromEntries(Object.entries(d.teile).map(([a, id]) => [a, TEIL[id]])), D = DRUCK[d.druck] || DRUCK.d0, n = K.rotoren, z = d.zustand;
  const teile = Object.values(T); let masse = K.masse + n * (T.motor.masse + T.propeller.masse) + D.masse; for (const a of ['akku', 'kamera', 'fahrwerk', 'schutz', 'licht', 'gehaeuse', 'behaelter', 'greifer', 'schwimmer']) masse += T[a].masse;
  const kf = teile.reduce((p, t) => p * (t.k || 1), 1) * (D.k || 1), k = K.k * kf;
  const mz = 0.72 + 0.28 * Math.min(1, z.motor / 70), pz = 0.74 + 0.26 * Math.min(1, z.propeller / 70), bonus = 1 + (d.bonus || 0);
  const schubMax = n * T.motor.schub * T.propeller.schub * mz * pz * bonus, twr = schubMax / (masse * 9.81);
  const agil = K.agil * (T.propeller.agil || 1) * Math.min(1.25, Math.max(0.55, twr / 3));
  const wh = T.akku.wh * (0.55 + 0.45 * z.akku / 100) * (boni.akku || 1) * (K.effizient || 1);
  // Schwebeleistung nach der Strahltheorie, im Spielmaßstab
  const zug = T.motor.zug * T.propeller.zug / Math.sqrt(K.radius / 0.34); const kP = 9.2 * zug / Math.sqrt(n); const schwebe = 6 + kP * Math.pow(masse * 9.81, 1.5) / 10;
  const minuten = wh / schwebe * 6; // Spielmaßstab: etwa 5 bis 14 Minuten
  const neig = K.neig * Math.PI / 180, vMax = Math.sqrt(Math.min(masse * 9.81 * Math.tan(neig), Math.sqrt(Math.max(0, schubMax ** 2 - (masse * 9.81) ** 2))) / k);
  const robust = K.robust * T.gehaeuse.robust * T.schutz.robust * (D.robust || 1), stabil = Math.min(100, K.stabil + (D.stabil || 0) - (100 - z.rahmen) * 0.25);
  const last = Math.max(0, Math.min(K.last + T.behaelter.last, (schubMax / 9.81 - masse * 1.25) * 0.82)), r = { klasse: K, T, masse, k, schubMax, twr, agil, neig, vMax, wh, kP, schwebe, minuten, robust, stabil, last, radius: K.radius, rotoren: n,
    schwimmt: !!(K.schwimmt || T.schwimmer.schwimmt), dicht: !!(K.dicht || T.gehaeuse.dicht), leise: !!(K.leise || T.propeller.leise), windschutz: K.windschutz || 0, hart: T.fahrwerk.hart, sicht: T.kamera.sicht * (K.scan || 1) * (T.licht.sicht || 1) * (D.sicht || 1), zoom: K.zoom || 1, foto: T.kamera.foto || 1, greif: (K.greif || 1) * T.greifer.greif, messen: K.messen || 1, turbo: K.turbo || 1.15, hell: T.licht.hell, haltbar: T.motor.haltbar * T.propeller.haltbar * (D.haltbar || 1), winde: K.id === 'titan' || !!T.behaelter.winde, ruhig: T.behaelter.ruhig || 1, hoehe: !!K.hoehe, gimbal: !!T.kamera.gimbal, waerme: !!T.kamera.waerme, rausch: T.kamera.rausch, flugfaehig: twr > 1.35 };
  const p = (v, a, b) => Math.round(Math.max(4, Math.min(100, (v - a) / (b - a) * 100)));
  r.anzeige = { Geschwindigkeit: p(vMax, 6, 42), Wendigkeit: p(agil, 2, 17), Flugstabilität: Math.round(stabil), Akkulaufzeit: p(minuten, 2, 20), Tragfähigkeit: p(last, 0, 11), Widerstand: p(robust, 0.5, 4.5) };
  r.wert = K.preis * 0.5 + teile.reduce((s, t) => s + t.preis * (['motor', 'propeller'].includes(t.art) ? 1 : 0.7), 0); r.reparatur = Math.round(4 + r.wert * 0.006); // Kosten je Prozentpunkt Schaden /10
  return r;
}
export function reparaturkosten(d, rabatt = 0) { const w = berechne(d), s = Object.values(d.zustand).reduce((a, v) => a + (100 - v), 0); return Math.round(s * w.reparatur * 0.1 * (1 - rabatt)); }
