// Stellt die eigenen Fahrzeuge im aktuellen Gebiet ab und meldet ihre Bedienpunkte.
import { FAHRZEUGE, FAHRZEUG, STELLPLATZ } from './daten.js';
import { Fahrzeugmodell } from './modell.js';

export class Parkplatz {
  constructor(app) { this.app = app; this.liste = []; app.on('gebiet', () => this.neu()); app.on('gebietWeg', () => this.leere()); app.on('stand', () => this.neu()); }
  /** Ort eines Fahrzeugs; ohne gespeicherten Ort steht es zu Hause */
  ort(id) { const f = this.app.sp.s.fahrzeuge[id]; if (!f) return null; if (f.ort) return f.ort; const p = STELLPLATZ.wald[id]; return { g: 'wald', x: p[0], z: p[1], gier: p[2] }; }
  drohnen(id) { const s = this.app.sp.s, f = s.fahrzeuge[id]; return (f?.ladung || []).map((u) => s.drohnen.find((d) => d.uid === u)).filter(Boolean); }
  platz(id) { const f = this.app.sp.s.fahrzeuge[id]; return FAHRZEUG[id].laedt + (f?.anhaenger ? FAHRZEUG.anhaenger.laedt : 0); }
  boden(id, x, z, gier) { const g = this.app.gebiet; if (id === 'boot') return g.def.wasserY - 0.02; const y = g.kol.boden(x, z, g.h(x, z) + 1.2); void gier; return y; }
  leere() { for (const e of this.liste) { e.m.entsorge(); if (e.k) this.app.gebiet?.kol.entferne(e.k); } this.liste = []; }
  neu(ohne) {
    const a = this.app; this.leere(); if (!a.gebiet || !a.sp) return; const s = a.sp.s; this.ohne = ohne; for (const F of FAHRZEUGE) { const f = s.fahrzeuge[F.id]; if (!f || F.id === ohne || (F.id === 'anhaenger' && Object.values(s.fahrzeuge).some((q) => q.anhaenger))) continue; const o = this.ort(F.id); if (o.g !== a.gebiet.def.id) continue; this._stelle(F.id, f, o); if (f.anhaenger && s.fahrzeuge.anhaenger) { const l = F.lang / 2 + 0.2 + 2.25; this._stelle('anhaenger', s.fahrzeuge.anhaenger, { ...o, x: o.x + Math.sin(o.gier) * l, z: o.z + Math.cos(o.gier) * l }, true, F.id); } }
  }
  _stelle(id, f, o, zug = false, von = null) {
    const a = this.app, F = FAHRZEUG[id], m = new Fahrzeugmodell(id, f), D = von ? this.drohnen(von).slice(FAHRZEUG[von].laedt) : this.drohnen(id), y = this.boden(id, o.x, o.z, o.gier); m.gruppe.position.set(o.x, y, o.z); m.gruppe.rotation.y = o.gier; const v = [Math.sin(o.gier), Math.cos(o.gier)], r = F.rad / 2 || 1; if (id !== 'boot') { const h = (q) => this.boden(id, o.x + v[0] * q, o.z + v[1] * q); m.gruppe.rotation.order = 'YXZ'; const n = Math.max(-0.4, Math.min(0.4, Math.atan2(h(-r) - h(r), 2 * r))); m.gruppe.rotation.x = n; } m.lade(D); m.animiere(0, {}); if (id === 'motocross') m.innen.rotation.z = m.gruppe.rotation.z = 0.1; a.szene.add(m.gruppe);
    const k = { typ: 'box', x: o.x, y: y + 0.75, z: o.z, hx: F.breite / 2, hy: 0.7, hz: F.lang / 2, ry: o.gier }; a.gebiet.kol.add(k); this.liste.push({ id, f, o: { ...o, y }, m, k, zug, von });
  }
  punkte() { // Bedienpunkte für die Fußgängeransicht
    const a = this.app, r = []; for (const e of this.liste) { if (e.zug || e.id === 'anhaenger') continue; const F = FAHRZEUG[e.id], s = Math.sin(e.o.gier), c = Math.cos(e.o.gier), D = this.drohnen(e.id); r.push({ id: 'fz_' + e.id, x: e.o.x - c * F.breite * 0.3, y: e.o.y + 1.1, z: e.o.z + s * F.breite * 0.3, r: 2.9, name: F.name, text: 'Einsteigen, beladen, warten', fn: () => a.melde('garage', { id: e.id }) }); const l = F.lang / 2 + 0.2; if (D.length) r.push({ id: 'fl_' + e.id, x: e.o.x + s * l, y: e.o.y + 0.9, z: e.o.z + c * l, r: 2.6, name: 'Drohne starten', text: `${D[0].name} vom ${F.name} aus fliegen`, fn: () => a.spiel.startVomFahrzeug(e.id) }); }
    return r;
  }
}
