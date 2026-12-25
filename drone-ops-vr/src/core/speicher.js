// Spielstand: lokal im Browser, doppelt gesichert, versionsfest.
import { neueDrohne, KLASSE, TEIL, berechne } from '../drone/daten.js';

export const RAENGE = [[1, 'Flugschülerin'], [5, 'Hobbypilotin'], [10, 'Konstrukteurin'], [15, 'Rennpilotin'], [20, 'Rettungspilotin'], [30, 'Testpilotin'], [40, 'Chefentwicklerin'], [50, 'Master of the Sky']];
export const MAXLEVEL = 50;
export const epFuer = (l) => Math.round(90 * Math.pow(Math.max(0, l - 1), 1.55));
export const levelAus = (ep) => { let l = 1; while (l < MAXLEVEL && ep >= epFuer(l + 1)) l++; return l; };
export const rangAus = (l) => { let r = RAENGE[0][1]; for (const [g, n] of RAENGE) if (l >= g) r = n; return r; };

const VERSION = 1, SCHLUESSEL = 'droneops';
export const EINST_VORGABE = { flugstufe: 0, ansicht: 'verfolger', qualitaet: 'auto', laut: 0.8, musik: 0.5, stimme: true, untertitel: true, vignette: 0.6, drehart: 'schritt', schritt: 30, bewegung: 'teleport', groesse: 1.52, sitzend: false, tempo: 1, pause: 45, haendig: 'rechts', maus: 1, invertiert: false, vibration: true, autolicht: true, schirm: 1 };

export function neuerStand(kreativ = false) {
  const s = { v: VERSION, name: 'Leni', kreativ, ep: 0, geld: 2500, tag: 1, uhr: 8.5, drohnen: [neueDrohne('scout', 1, 'Erste')], aktiv: 1, uid: 2, lager: {}, missionen: {}, strecken: [], rekorde: {}, werkstatt: { boden: 0, licht: 0, waende: 0, moebel: 0, aussen: 0, hund: 0, pflanze: 0, poster: 0, wandfarbe: 0 }, bauten: {}, fahrzeuge: { gelaendewagen: { farbe: '#59603f', zustand: 62, km: 0 } }, funde: [], pokale: [], album: [], fotoNr: 0, fotos: 0, statistik: { flugzeit: 0, strecke: 0, landungen: 0, sanft: 0, abstuerze: 0, tore: 0, lieferungen: 0, rennen: 0, siege: 0, fahrt: 0, montagen: 0, gebiete: ['wald'], hoechste: 0, schnellste: 0 }, gesehen: {}, jobs: null, jobSaat: 1, einst: { ...EINST_VORGABE }, spielzeit: 0, letzteSicherung: 0, introGesehen: false };
  s.drohnen[0].montiert = false; s.drohnen[0].zustand = { motor: 88, propeller: 82, rahmen: 90, akku: 85 };
  if (kreativ) { Object.assign(s, { ep: epFuer(50), geld: 9999999, introGesehen: true }); s.drohnen[0].montiert = true; s.drohnen[0].zustand = { motor: 100, propeller: 100, rahmen: 100, akku: 100 }; for (const k of Object.keys(KLASSE)) if (k !== 'scout') s.drohnen.push(neueDrohne(k, s.uid++)); for (const k of Object.keys(s.werkstatt)) s.werkstatt[k] = 1; s.werkstatt.wandfarbe = 1; for (const f of ['quad', 'transporter', 'motocross', 'boot', 'schneemobil', 'anhaenger']) s.fahrzeuge[f] = { farbe: '#e2661c', zustand: 100, km: 0 }; s.fahrzeuge.gelaendewagen.zustand = 100; }
  return s;
}
const pruef = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };

/** Fehlende oder beschädigte Felder ergänzen, unbekannte Teile ersetzen */
export function repariere(roh) {
  const v = neuerStand(!!roh?.kreativ); if (!roh || typeof roh !== 'object') return v; const s = { ...v, ...roh };
  for (const k of ['werkstatt', 'einst', 'statistik']) s[k] = { ...v[k], ...(roh[k] || {}) }; for (const k of ['lager', 'missionen', 'rekorde', 'bauten', 'fahrzeuge', 'gesehen']) if (!s[k] || typeof s[k] !== 'object') s[k] = v[k]; for (const k of ['drohnen', 'strecken', 'funde', 'pokale', 'album']) if (!Array.isArray(s[k])) s[k] = v[k];
  for (const k of ['ep', 'geld', 'uid', 'spielzeit']) if (!Number.isFinite(s[k])) s[k] = v[k]; if (!Array.isArray(s.statistik.gebiete)) s.statistik.gebiete = ['wald'];
  s.drohnen = s.drohnen.filter((d) => d && KLASSE[d.klasse]).map((d) => { const n = neueDrohne(d.klasse, d.uid, d.name), r = { ...n, ...d, teile: { ...n.teile, ...d.teile }, zustand: { ...n.zustand, ...d.zustand } }; for (const [a, id] of Object.entries(r.teile)) if (!TEIL[id] || TEIL[id].art !== a) r.teile[a] = n.teile[a]; if (!Array.isArray(r.farben) || r.farben.length < 3) r.farben = n.farben; return r; });
  if (!s.drohnen.length) s.drohnen = v.drohnen; if (!s.drohnen.some((d) => d.uid === s.aktiv)) s.aktiv = s.drohnen[0].uid; s.uid = Math.max(s.uid, ...s.drohnen.map((d) => d.uid + 1)); s.v = VERSION; return s;
}

export class Speicher {
  constructor(ablage = (typeof localStorage !== 'undefined' ? localStorage : null)) { this.ablage = ablage; this.platz = 'karriere'; this.s = neuerStand(); this.offen = false; this.hoerer = new Set(); this.fehler = null; }
  _k(p, t) { return `${SCHLUESSEL}.${p}.${t}`; }
  _lies(p) { for (const t of ['a', 'b']) { try { const r = this.ablage?.getItem(this._k(p, t)); if (!r) continue; const i = r.indexOf('|'), d = r.slice(i + 1); if (pruef(d) !== r.slice(0, i)) continue; return JSON.parse(d); } catch { /* nächste Kopie versuchen */ } } return null; }
  gibt(p = 'karriere') { return !!this._lies(p); }
  lade(p = 'karriere') { this.platz = p; const r = this._lies(p); this.s = r ? repariere(r) : neuerStand(p === 'kreativ'); return !!r; }
  neu(p = 'karriere') { const e = this.s?.einst; this.platz = p; this.s = neuerStand(p === 'kreativ'); if (e) this.s.einst = { ...e }; this.sichere(); return this.s; }
  geaendert() { this.offen = true; for (const h of this.hoerer) h(this.s); }
  sichere() { this.offen = false; if (!this.ablage) return false; this.s.letzteSicherung = Date.now(); const d = JSON.stringify(this.s), z = pruef(d) + '|' + d; try { const alt = this.ablage.getItem(this._k(this.platz, 'a')); if (alt) this.ablage.setItem(this._k(this.platz, 'b'), alt); this.ablage.setItem(this._k(this.platz, 'a'), z); this.fehler = null; return true; } catch (e) { this.fehler = e.name; return false; } }
  aktualisiere(dt) { this.s.spielzeit += dt; this.t = (this.t || 0) + dt; if ((this.offen && this.t > 1.2) || this.t > 45) { this.t = 0; this.sichere(); } }
  ausgabe() { return JSON.stringify({ spiel: 'DRONE OPS VR', stand: this.s }); }
  einlesen(text) { const j = JSON.parse(text); if (j?.spiel !== 'DRONE OPS VR' || !j.stand) throw new Error('Das ist kein Spielstand von DRONE OPS VR.'); this.s = repariere(j.stand); this.sichere(); }
  // ---- Spielregeln rund um den Stand
  get level() { return levelAus(this.s.ep); }
  get rang() { return rangAus(this.level); }
  get drohne() { return this.s.drohnen.find((d) => d.uid === this.s.aktiv) || this.s.drohnen[0]; }
  boni() { const b = this.s.bauten; return { akku: b.solar ? 1.05 : 1, reparatur: b.arbeitsplatz ? 0.2 : 0, teile: b.container ? 0.05 : 0, verschleiss: b.untergrund ? 0.75 : 1, jobs: b.kontrollzentrum ? 2 : 0, ep: b.training ? 1.1 : 1, drohnen: b.hangar2 ? 0.1 : 0, wartung: b.fahrzeughalle ? 0.5 : 0, abnutzung: b.tarnnetz ? 0.5 : 1, anreise: b.zufahrt ? 3 : 1 }; }
  drohnenpreis(kl) { return Math.round(KLASSE[kl].preis * (1 - this.boni().drohnen)); }
  werte(d = this.drohne) { return berechne(d, { boni: this.boni() }); }
  zahle(n) { if (this.s.kreativ) return true; if (this.s.geld < n) return false; this.s.geld -= n; this.geaendert(); return true; }
  verdiene(geld = 0, ep = 0) { const v = this.level; this.s.geld += Math.round(geld); this.s.ep += Math.round(ep * (this.boni().ep || 1)); const n = this.level; this.geaendert(); return n > v ? { von: v, auf: n, rang: rangAus(n) !== rangAus(v) ? rangAus(n) : null } : null; }
  // Teile: Lager zählt freie Exemplare, Grundteile sind immer vorhanden
  frei(id) { return TEIL[id].preis === 0 || this.s.kreativ ? Infinity : this.s.lager[id] || 0; }
  kaufeTeil(id) { const t = TEIL[id], p = Math.round(t.preis * (1 - this.boni().teile)); if (this.level < t.level && !this.s.kreativ) return 'level'; if (!this.zahle(p)) return 'geld'; this.s.lager[id] = (this.s.lager[id] || 0) + 1; this.geaendert(); return true; }
  baueEin(d, id) { const t = TEIL[id], alt = d.teile[t.art]; if (alt === id) return true; if (this.frei(id) < 1) return false; if (TEIL[alt].preis > 0 && !this.s.kreativ) this.s.lager[alt] = (this.s.lager[alt] || 0) + 1; if (t.preis > 0 && !this.s.kreativ) this.s.lager[id]--; d.teile[t.art] = id; if (['motor', 'propeller', 'akku'].includes(t.art)) d.zustand[t.art] = 100; if (t.art === 'akku') d.ladung = 100; this.geaendert(); return true; }
  kaufeDrohne(kl) { const k = KLASSE[kl]; if (this.level < k.level && !this.s.kreativ) return 'level'; if (!this.zahle(this.drohnenpreis(kl))) return 'geld'; const d = neueDrohne(kl, this.s.uid++); this.s.drohnen.push(d); this.s.aktiv = d.uid; this.geaendert(); return d; }
}
