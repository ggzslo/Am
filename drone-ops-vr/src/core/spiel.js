// Spielablauf: verbindet Werkstatt, Einsätze, Reisen und Menüs.
import { WERKSTATT_ORT as W, GEBIET_INFO } from './app.js';
import { Gehen } from '../modi/gehen.js';
import { Flug } from '../modi/flug.js';
import { Montage } from '../modi/montage.js';
import { Intro } from '../modi/intro.js';
import { Anleitung } from '../modi/anleitung.js';
import { Werkstattleben } from '../world/leben.js';
import { setzeApp, hinweis } from '../ui/seiten/basis.js';
import { seitePause, seiteErgebnis, seiteProfil, seitePausenzeit } from '../ui/seiten/allgemein.js';
import { seiteEinsaetze, seiteDetail, seiteKarte } from '../ui/seiten/einsatz.js';
import { seiteTeile, seiteLack, seiteDrucker, seiteDiagnose, seiteAkku, seitePruefstand, seiteDrohnen, seiteAusbau } from '../ui/seiten/werk.js';
import { MISSION, MISSIONEN, verfuegbar } from '../missionen/missionen.js';
import { FUNDORTE, FUND_LOHN } from '../missionen/fundorte.js';
import { KLASSEN, TEILE, DRUCK } from '../drone/daten.js';
import { neuerTag } from '../missionen/auftraege.js';
import { maleBildschirme } from '../ui/bildschirme.js';
import { Editor } from '../modi/editor.js';
import { Fahrt } from '../modi/fahrt.js';
import { FAHRZEUG, EINFAHRT } from '../fahrzeuge/daten.js';

const GN = Object.fromEntries(GEBIET_INFO.map((g) => [g.id, g.name]));
export class Spiel {
  constructor(app) {
    this.a = app; app.spiel = this; setzeApp(app); app.pause = () => this.pause(); this.leben = new Werkstattleben(app); app.anleitung = new Anleitung(app); const a = app;
    a.on('station', (id) => this.station(id)); a.on('freiflug', () => this.freiflug()); a.on('fund', (f) => this.fund(f)); a.on('einsatzEnde', (d) => this.ergebnis(d)); a.on('auftragFertig', (m) => { const s = a.sp.s; if (m.id.startsWith('job_') && s.jobs) { s.jobs.fertig.push(m.id); a.sp.geaendert(); } }); a.on('flugEnde', () => this.aussteigen()); a.on('montageFertig', (m) => setTimeout(() => { if (a.modus === m) this.zurWerkstatt({ x: W.x - 0.4, z: W.z - 1.2, gier: -0.45 }); }, 1600)); a.on('pausenzeit', (min) => a.oeffne(seitePausenzeit, { min })); a.on('gehenBeginn', (g) => { if (g.o.ziel === undefined && a.anleitung.an) g.o.ziel = null; }); a.on('welt', () => this._uhr());
  }
  pause() { const a = this.a; if (!a.modus || a.tafel.offen || a.modus.eigenesMenue || a.laden || this.titel) return; a.oeffne(seitePause); }
  _uhr() { const a = this.a, h = a.atmos.stunde; if (this.h !== undefined && this.h > 20 && h < 4 && a.modus?.id !== 'intro' && !a.modus?.mission && !this.gestellt) { neuerTag(a.sp); a.sp.s.uhr = h; a.hud.meldung(`Tag ${a.sp.s.tag} beginnt`); } this.h = h; this.gestellt = false; }
  uhrzeit() { const a = this.a; this.gestellt = true; a.zeitUndWetter(a.sp.s.uhr, a.tageswetter()); if (a.werkstatt) maleBildschirme(a); }
  // ---- Wege
  async wechsle(id) { const a = this.a; if (a.gebiet?.def.id === id) return; await a.rig.verblasse(true); a.hud.d = null; a.hud.meldung(`Unterwegs: ${GN[id]}`, 'ziel', 30); a.hud.neu = true; document.body.classList.add('laedt'); await new Promise((r) => setTimeout(r, 60)); try { await a.wechsleGebiet(id); } finally { document.body.classList.remove('laedt'); a.hud.meldungen = []; } }
  async _mit(fn) { if (this.beschaeftigt) return; this.beschaeftigt = true; try { await fn(); } finally { this.beschaeftigt = false; } }
  einsatz(m, d, leih) { return this._mit(async () => { const a = this.a; a.ton.schweig(); await this.wechsle(m.gebiet); await a.setzeModus(new Flug(a, { drohne: d || a.sp.drohne, mission: m, leih })); }); }
  training(q) { const a = this.a; a.tafel.schliesse(); const e = a.sp.s.strecken.find((z) => z.id === q.id), std = e ? { tag: 13, abend: 19.3, nacht: 22 }[e.licht || 'tag'] : q.id === 'rp_nacht' ? 22 : 13, wahl = a.sp.s.wetterwahl; const m = { id: 'training_' + q.id, auftrag: true, name: q.name, kurz: 'Freies Training gegen deine Bestzeit.', gebiet: q.gebiet, level: 1, wetter: wahl?.tag === a.sp.s.tag ? wahl.w : std > 20 ? 'klar' : 'heiter', stunde: std, geld: 60, ep: 25, gold: 90, schritte: [{ t: 'rennen', strecke: q.id, text: 'Fliege alle Tore der Reihe nach ab.' }] }; return this.einsatz(m, a.sp.drohne.montiert === false ? undefined : a.sp.drohne); }
  reise(id, o) { return this._mit(async () => { const a = this.a; await this.wechsle(id); this.uhrzeit(); await a.setzeModus(new Gehen(a, o || {})); }); }
  zurWerkstatt(o) { return this.reise('wald', o ? { ort: { x: o.x, y: o.y, z: o.z }, gier: o.gier } : { ort: { x: W.x + 0.4, z: W.z + 0.6 }, gier: 0 }); }
  gehe(o) { return this._mit(() => this.a.setzeModus(new Gehen(this.a, o))); }
  /** Mit einem Fahrzeug losfahren; mit ziel geht es in ein anderes Gebiet */
  fahre(id, o = {}) { return this._mit(async () => { const a = this.a; a.tafel.schliesse(); if (o.ziel) { const [p, q] = EINFAHRT[o.ziel]; await this.wechsle(o.ziel); this.uhrzeit(); await a.setzeModus(new Fahrt(a, { id, ziel: true, ort: { x: p[0], z: p[1], gier: Math.atan2(-(q[0] - p[0]), -(q[1] - p[1])) } })); } else await a.setzeModus(new Fahrt(a, { id, ...o })); }); }
  /** Startet eine geladene Drohne direkt neben dem Fahrzeug */
  startVomFahrzeug(id) { const a = this.a, P = a.parkplatz, d = P.drohnen(id)[0], o = P.ort(id); if (!d) return; if (d.montiert === false) return a.hud.meldung('Diese Drohne liegt noch in Einzelteilen', 'warn'); a.sp.s.aktiv = d.uid; const l = FAHRZEUG[id].lang / 2 + 2.6, k = a.gebiet.kol; let ort = null; for (const w of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) { const x = o.x + Math.sin(o.gier + w) * l, z = o.z + Math.cos(o.gier + w) * l, y = k.boden(x, z, a.gebiet.h(x, z) + 1.4), p = { x, y, z }; k.person(p, 0.6, 1.2, 0.2); if (Math.hypot(p.x - x, p.z - z) < 0.05 && !(y < (a.gebiet.def.wasserY ?? -1e9))) { ort = { x, y, z }; break; } } if (!ort) { a.ton.spiele('nein'); return a.hud.meldung('Neben dem Fahrzeug ist kein Platz zum Starten', 'warn'); } return this._mit(() => a.setzeModus(new Flug(a, { drohne: d, ort, gier: o.gier + Math.PI }))); }
  editor(id) { return this._mit(async () => { const a = this.a, q = a.sp.s.strecken.find((z) => z.id === id); a.tafel.schliesse(); if (q) await this.wechsle(q.gebiet); this.uhrzeit(); await a.setzeModus(new Editor(a, { id })); }); }
  aussteigen() { const E = this.a.editorNach; this.a.editorNach = null; if (E && this.a.modus?.mission?.id === 'training_' + E) return this.editor(E); return this._mit(async () => { const a = this.a, g = a.gebiet, F = a.modus?.id === 'flug' ? a.modus : null; let o = {}; if (F && !F.mission) { const h = F.standort; o = { ort: { x: h.x, y: h.y, z: h.z }, gier: F.kamGier }; } else { const p = g.def.pad, w = g.def.startGier || 0; o = { ort: { x: p.x + Math.sin(w) * 5, z: p.z + Math.cos(w) * 5 }, gier: w }; } this.uhrzeitNach = !!F?.mission; if (F?.mission) { a.sp.s.uhr = Math.min(23.9, a.sp.s.uhr + 0.5); } await a.setzeModus(new Gehen(a, o)); this.uhrzeit(); }); }
  freiflug() { const a = this.a, s = a.sp.s; if (a.sp.drohne.montiert === false) { a.ton.spiele('nein'); a.hud.meldung('Bau zuerst deine Drohne am Montagetisch zusammen', 'warn'); return; } if (!s.kreativ && !s.missionen.w01?.geschafft && a.gebiet.def.id === 'wald') return a.oeffne(seiteDetail, { m: MISSION.w01 }); return this._mit(() => a.setzeModus(new Flug(a, { drohne: a.sp.drohne }))); }
  montage() { return this._mit(async () => { const a = this.a; await this.wechsle('wald'); this.uhrzeit(); await a.setzeModus(new Montage(a)); }); }
  station(id) {
    const a = this.a, S = { konstruktion: seiteDrohnen, mission: seiteEinsaetze, diagnose: seiteDiagnose, karte: seiteKarte, akku: seiteAkku, spind: seiteProfil, regal: seiteTeile, drucker: seiteDrucker, lack: seiteLack, pruefstand: seitePruefstand, ausbau: seiteAusbau }; if (id === 'montage') return this.montage(); if (['drucker', 'lack', 'diagnose', 'pruefstand'].includes(id) && a.sp.drohne.montiert === false) { a.ton.spiele('nein'); a.hud.meldung('Erst die Drohne am Montagetisch zusammenbauen', 'warn'); return; } if (S[id]) a.oeffne(S[id]);
  }
  fund(f) { const a = this.a, s = a.sp.s; if (s.funde.includes(f.id)) return; s.funde.push(f.id); const L = FUNDORTE.filter((q) => q.gebiet === f.gebiet), n = L.filter((q) => s.funde.includes(q.id)).length, alle = n === L.length; a.ton.spiele('fund'); const auf = a.sp.verdiene(FUND_LOHN.geld + (alle ? 1000 : 0), FUND_LOHN.ep + (alle ? 200 : 0)); a.hud.meldung(`${f.name} gefunden, ${n} von ${L.length}`, 'gut', 5); if (alle) a.hud.meldung('Alle Plaketten in diesem Gebiet: 1.000 Münzen Prämie', 'ziel', 6); if (auf) this.levelauf(auf); a.sp.sichere(); }
  levelauf(auf) { const a = this.a; a.ton.spiele('level'); a.hud.meldung(`Level ${auf.auf}${auf.rang ? ', neuer Rang: ' + auf.rang : ''}`, 'ziel', 6); }
  ergebnis(d) { this.a.oeffne(seiteErgebnis, { ...d, fest: true }); }
  /** Neuigkeiten zwischen zwei Leveln */
  neuBei(von, bis) { const n = (l) => l > von && l <= bis; return [...GEBIET_INFO.filter((g) => n(g.level)).map((g) => `Gebiet ${g.name}`), ...KLASSEN.filter((k) => n(k.level)).map((k) => `Klasse ${k.name}`), ...MISSIONEN.filter((m) => n(m.level)).map((m) => `Einsatz ${m.name}`), ...Object.values(TEILE).flatMap((t) => t.liste.filter((q) => n(q.level)).map((q) => q.name))]; }
  // ---- Hangar
  drohneNeu() { const a = this.a; if (a.modus?.id === 'gehen') a.modus._drohnen(); if (a.werkstatt) maleBildschirme(a); }
  werkstattNeu() { const a = this.a; if (!a.werkstatt) return; a.baueWerkstatt(); maleBildschirme(a); }
  drucke(id, farbe) { const a = this.a; a.druck = { id, farbe, t: 0, dauer: DRUCK[id].zeit, uid: a.sp.s.aktiv }; }
  neuAusrichten() { const a = this.a, r = a.rig; r.setze(r.fuss.x, r.fuss.y, r.fuss.z); if (a.rig.vr && a.tafel.offen) a.schirm.platziere(); }
  // ---- Spielstand
  exportiere() { const b = new Blob([this.a.sp.ausgabe()], { type: 'application/json' }), u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = `drone-ops-spielstand-tag${this.a.sp.s.tag}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  importiere() { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { const d = f.files?.[0]; if (!d) return; try { if (d.size > 3e6) throw new Error('Die Datei ist zu groß.'); this.a.sp.einlesen(await d.text()); this.a.tafel.schliesse(); this.uebernehme(); await this.zurWerkstatt(); this.a.hud.meldung('Spielstand eingelesen', 'gut'); } catch (e) { hinweis(e instanceof SyntaxError ? 'Die Datei ist kein lesbarer Spielstand.' : e.message, 'schlecht'); } }; f.click(); }
  /** Einstellungen des geladenen Standes anwenden */
  uebernehme() { const a = this.a, e = a.sp.s.einst; a.ein.haendig = e.haendig; a.ton.stelle(e.laut, e.musik); a.ton.stimmeAn = e.stimme; if (a.stufeName !== e.qualitaet) { a.stufeName = e.qualitaet; a.setzeQualitaet(e.qualitaet); } a.passeGroesseAn(); a.rig.richteAus(); if (a.werkstatt) a.baueWerkstatt(); this.uhrzeit(); a.melde('stand'); }
  async startseite() { const a = this.a; a.sp.sichere(); a.tafel.schliesse(); a.ton.schweig(); const s = a.renderer.xr.getSession?.(); if (s) try { await s.end(); } catch { /* bereits beendet */ } a.tafel.schliesse(); this.a.melde('startseite'); }
  // ---- Vorspann und Einführung
  intro() { return this._mit(async () => { const a = this.a; await this.wechsle('wald'); await a.setzeModus(new Intro(a, () => this.nachIntro())); }); }
  async nachIntro() { const a = this.a; a.sp.s.introGesehen = true; a.sp.geaendert(); this.beschaeftigt = false; await this.zurWerkstatt({ x: W.x + 0.2, z: W.z + 1.6, gier: 0.3 }); }
  anleitungNeu() { const a = this.a, s = a.sp.s; s.gesehen.anleitung = false; s.gesehen.gehen = false; s.gesehen.flugtipps = false; a.anleitung.sagte = {}; a.hud.meldung('Einführung gestartet'); if (a.modus?.id === 'gehen') a.modus.t = 0; a.anleitung.pruefe(); }
  wiederholung(F, erg) { this.a.melde('wiederholung', { flug: F, erg }); }
}
void verfuegbar;
