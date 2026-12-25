// Ablauf eines Einsatzes: Schritte, Ziele, Fracht, Wertung. Läuft ohne Grafik,
// damit der Testpilot jede Mission vollständig durchspielen kann.
import * as THREE from 'three';
import { Strecke, Lauf, Bahn, Gegner, ausGebiet } from '../strecke/strecke.js';

const abst = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), v1 = new THREE.Vector3();
export const FAHRERNAMEN = ['Jonte', 'Mieke', 'Bent', 'Svea', 'Arne', 'Tomke', 'Fiete', 'Lina'];
export const GEGNERTEMPO = [0.62, 0.74, 0.86]; // Anteil des Tempos der eigenen Klasse

export class Einsatz {
  /** m = Mission, g = Gebiet (mit baueWelt), fk = Flugkörper, umg = {kol, wasserY, wind}, stufe = Flugstufe */
  constructor(m, g, fk, umg, { stufe = 0, strecken = {} } = {}) {
    this.m = m; this.g = g; this.fk = fk; this.umg = umg; this.stufe = stufe; this.i = -1; this.zeit = 0; this.status = 'laeuft'; this.ereignisse = []; this.objekte = {}; this.halt = 0; this.fortschritt = 0; this.eigene = strecken; this.funkVersatz = 0; this.fotos = 0; this.start = fk.pos.clone(); this.schadenStart = 0; this.gesamt = m.schritte.length;
    for (const [id, o] of Object.entries(m.objekte || {})) this._objekt(id, o); this._weiter();
  }
  ort(o, h = 0) { // Name, [x,z], [x,z,h] oder {x,z,h,y,oben}
    if (typeof o === 'string') { const p = this.g.def.orte[o]; if (!p) throw new Error(`Ort fehlt: ${this.g.def.id}.${o}`); o = p; } if (Array.isArray(o)) o = { x: o[0], z: o[1], h: o[2] }; if (o.y !== undefined) return { x: o.x, y: o.y + h, z: o.z }; const gel = this.g.d.hoehe(o.x, o.z), wy = this.umg.wasserY; let y = o.oben ? this.umg.kol.boden(o.x, o.z) : this.umg.kol.boden(o.x, o.z, gel + 1.6); if (wy !== undefined && y < wy) y = wy; return { x: o.x, y: y + (o.h || 0) + h, z: o.z };
  }
  /** Zufallsaufträge: Gesuchtes nie in ein Gebäude, unter ein Dach oder in einen Baum stellen */
  _freiPlatz(p) { const K = this.umg.kol, frei = (x, z) => { const q = this.ort([x, z]); return K.boden(x, z) - q.y < 0.6 && !K.kugel({ x, y: q.y + 1.2, z }, 0.95) ? q : null; }; for (let r = 0; r < 26; r += 2) for (let i = 0; i < (r ? 12 : 1); i++) { const q = frei(p.x + Math.cos(i * 0.5236) * r, p.z + Math.sin(i * 0.5236) * r); if (q) return q; } return p; }
  _objekt(id, o) { let p = this.ort(o.ort, o.h || 0); if (this.m.auftrag && !o.h && this.m.schritte.some((s) => s.t === 'suche' && s.objekt === id)) p = this._freiPlatz(p); return this.objekte[id] = { id, typ: o.typ, x: p.x, y: p.y, z: p.z, ry: o.ry || 0, an: o.an !== false, masse: o.masse, ...(o.d || {}) }; }
  get schritt() { return this.m.schritte[this.i]; }
  melde(typ, d = {}) { this.ereignisse.push({ typ, ...d }); }
  _weiter() {
    const vor = this.schritt; if (vor?.nach) this._folge(vor.nach); this.i++; this.halt = 0; this.fortschritt = 0; this.t = 0; const s = this.schritt; if (!s) { this._fertig(); return; }
    if (vor) this.melde('schritt', { i: this.i }); if (s.vor) this._folge(s.vor); this.ziel = null; this.punkte = null; const w = this.fk.w;
    switch (s.t) {
      case 'start': this.ziel = { ...this.fk.pos, y: this.fk.pos.y + (s.h || 4), r: 3, art: 'hoehe' }; this.ziel.x = this.fk.pos.x; this.ziel.z = this.fk.pos.z; break;
      case 'flieg': { const p = this.ort(s.ort, s.h ?? 8); this.ziel = { ...p, r: s.r || 6, art: 'punkt' }; break; }
      case 'tore': { this.punkte = s.tore.map((o) => ({ ...this.ort(o), r: s.r || 4, da: true })); this.pi = 0; this.ziel = { ...this.punkte[0], art: 'punkt' }; break; }
      case 'sammeln': { this.punkte = s.orte.map((o) => ({ ...this.ort(o, s.h ?? 6), r: s.r || 5, da: true })); this.ziel = { ...this.punkte[0], art: 'punkt' }; break; }
      case 'suche': { const o = this.objekte[s.objekt]; this.gesucht = o; const p = this.ort(s.gebiet || s.objektOrt || [o.x, o.z]); this.ziel = { ...p, r: s.radius || 80, art: 'suchgebiet' }; break; }
      case 'aufnehmen': { const o = this.objekte[s.objekt]; this.ziel = { x: o.x, y: o.y, z: o.z, r: 0.5 + 1.2 * w.greif, art: 'fracht' }; break; }
      case 'absetzen': { const p = this.ort(s.ort, s.h || 0); this.ziel = { ...p, r: s.r || 3, art: 'platz' }; break; }
      case 'landen': { const p = this.ort(s.ort || [this.start.x, this.start.z]); this.ziel = { ...p, r: s.r || 3, art: 'platz' }; break; }
      case 'foto': { const o = s.objekt ? this.objekte[s.objekt] : null, p = o ? { x: o.x, y: o.y + (s.h || 0.8), z: o.z } : this.ort(s.ort, s.h || 4); this.motiv = o; this.ziel = { ...p, r: s.max || 30, art: 'foto' }; break; }
      case 'messen': { const p = this.ort(s.ort, s.h ?? 12); this.ziel = { ...p, r: s.r || 5, art: 'messen' }; break; }
      case 'folgen': case 'fuehren': { const o = this.objekte[s.objekt]; o.pfad = (s.pfad || []).map((p) => this.ort(p)); o.pi = 0; o.v = s.v || 3; this.ziel = { x: o.x, y: o.y, z: o.z, r: s.abstand || 25, art: s.t }; if (s.t === 'fuehren') this.heim = this.ort(s.ort); break; }
      case 'rennen': this._rennen(s); break;
      case 'warte': break;
      default: throw new Error('Unbekannter Schritt ' + s.t);
    }
    if (s.funk) this.melde('funk', { id: `${this.m.id}_${this.i}`, wer: s.funk[0], text: s.funk[1] });
  }
  _folge(f) { for (const [id, d] of Object.entries(f)) { const o = this.objekte[id]; if (!o) continue; const { ort, h, ...r } = d; if (ort) Object.assign(o, this.ort(ort, h || 0)); Object.assign(o, r); } }
  _rennen(s) {
    const def = this.eigene[s.strecke] || (this.g.def.strecken || []).find((q) => q.id === s.strecke); if (!def) throw new Error('Strecke fehlt: ' + s.strecke); const daten = def.teile ? def : ausGebiet({ ...def, gebiet: this.g.def.id }, (x, z) => Math.max(this.g.d.hoehe(x, z), this.umg.wasserY ?? -99)); this.strecke = new Strecke(daten, this.umg.kol); const runden = s.runden || this.strecke.runden; this.lauf = new Lauf(this.strecke, { runden });
    const t0 = this.strecke.tore[0], st = daten.start ? this.ort(daten.start) : this.strecke.start ? { x: this.strecke.start.x, y: this.strecke.start.y + 0.24, z: this.strecke.start.z } : { x: t0.x - Math.sin(t0.ry) * 14, y: this.umg.kol.boden(t0.x - Math.sin(t0.ry) * 14, t0.z - Math.cos(t0.ry) * 14, this.g.d.hoehe(t0.x - Math.sin(t0.ry) * 14, t0.z - Math.cos(t0.ry) * 14) + 2), z: t0.z - Math.cos(t0.ry) * 14 };
    const gier = Math.atan2(-(t0.x - st.x), -(t0.z - st.z)); this.fk.setze(st.x, st.y + this.fk.w.radius * 0.72, st.z, gier); this.melde('aufstellung', { gier }); this.countdown = 3.99; this.sperre = true; this.gegner = [];
    if (s.gegner) { const v = Math.min(17, this.fk.w.vMax * 0.62) * [1, 1.15, 1.32][this.stufe] * (s.tempo || 1); for (let i = 0; i < s.gegner; i++) { const seite = (i % 2 ? 1 : -1) * (1.6 + Math.floor(i / 2) * 1.6), von = { x: st.x + Math.cos(gier) * seite, y: st.y + 0.4, z: st.z - Math.sin(gier) * seite }; this.gegner.push(new Gegner(new Bahn(this.strecke, runden, (x, z) => this.g.d.hoehe(x, z), von), { name: FAHRERNAMEN[(i + this.m.id.length) % 8], tempo: v * GEGNERTEMPO[Math.max(0, 2 - i) % 3] * (0.97 + i * 0.01), versatz: seite * 0.25, saat: i + 1, lauf: this.lauf })); } }
  }
  get platz() { if (!this.gegner?.length) return 1; const e = this.lauf.fortschritt(this.fk.pos); return 1 + this.gegner.filter((g) => g.fortschritt > e).length; }
  /** ein: {aktion(Kante), foto(Kante), blick(Vektor)} */
  aktualisiere(dt, ein = {}) {
    if (this.status !== 'laeuft') return; const s = this.schritt, f = this.fk, p = f.pos, z = this.ziel; if (s.t !== 'rennen' || !this.sperre) this.zeit += dt; this.t += dt; this._objekte(dt); const frachtAn = f.last;
    if (this.m.zeit && this.zeit > this.m.zeit) return this._fehl('Die Zeit ist abgelaufen.'); if (f.imWasser) return this._fehl('Die Drohne ist ins Wasser gefallen.'); if (f.energie <= 0 && f.gelandet && s.t !== 'landen') return this._fehl('Der Akku ist leer.');
    const d3 = z ? Math.hypot(p.x - z.x, p.y - z.y, p.z - z.z) : 0, dh = z ? abst(p, z) : 0; this.abstand = d3;
    switch (s.t) {
      case 'start': if (p.y > z.y - 0.6) this._weiter(); break;
      case 'warte': if (this.t > s.s) this._weiter(); break;
      case 'flieg': if (d3 < z.r) this._weiter(); break;
      case 'tore': if (d3 < z.r) { this.pi++; this.melde('punkt', { i: this.pi, n: this.punkte.length }); this.punkte[this.pi - 1].da = false; this.fortschritt = this.pi / this.punkte.length; if (this.pi >= this.punkte.length) this._weiter(); else this.ziel = { ...this.punkte[this.pi], art: 'punkt' }; } break;
      case 'sammeln': { let n = null, bd = 1e9; for (const q of this.punkte) if (q.da) { const e = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); if (e < q.r) { q.da = false; this.melde('punkt', { i: this.punkte.filter((k) => !k.da).length, n: this.punkte.length }); } else if (e < bd) { bd = e; n = q; } } this.fortschritt = this.punkte.filter((k) => !k.da).length / this.punkte.length; if (!n) this._weiter(); else this.ziel = { ...n, art: 'punkt' }; break; }
      case 'suche': { const o = this.gesucht, q = v1.set(o.x, o.y + 0.5, o.z), e = q.distanceTo(p), R = 36 * f.w.sicht; this.signal = Math.max(0, 1 - e / (150 * f.w.sicht)); let ok = e < R; if (ok && ein.blick) { const w = v1.sub(p).normalize().dot(ein.blick); ok = w > (this.stufe ? 0.9 : 0.8); } if (ok && !this.umg.kol.sichtfrei({ x: p.x, y: p.y, z: p.z }, { x: o.x, y: o.y + 0.8, z: o.z })) ok = false; this.halt = ok ? this.halt + dt * f.w.messen : Math.max(0, this.halt - dt * 2); this.imBild = ok; this.fortschritt = this.halt / 1.4; if (this.halt > 1.4) { this.signal = 0; o.gefunden = true; this.melde('gefunden', { objekt: o }); this._weiter(); } break; }
      case 'aufnehmen': { const o = this.objekte[s.objekt], hoch = p.y - o.y, nah = dh < z.r && hoch > -0.3 && hoch < 3.2 + (f.w.winde ? 3 : 0); this.halt = nah && f.tempo < 2.2 ? this.halt + dt : 0; this.bereit = nah; this.fortschritt = this.stufe === 0 ? Math.min(1, this.halt / 1.2) : 0; if (nah && (ein.aktion || (this.stufe === 0 && this.halt > 1.2))) { const seil = Math.min(3.4, Math.max(1.0, f.w.radius * 1.4 + (f.w.winde ? 1.6 : 0.5))); f.haenge({ masse: s.masse ?? o.masse ?? 0.5, pos: new THREE.Vector3(o.x, o.y + 0.25, o.z), seil, r: 0.25, empfindlich: !!o.empfindlich, objekt: o }); o.haengt = true; this.melde('aufgenommen', { objekt: o }); this._weiter(); } break; }
      case 'absetzen': {
        const L = f.last; if (!L) return this._fehl('Die Fracht ist verloren gegangen.'); const e = abst(L.pos, z), tief = L.pos.y - z.y; this.bereit = e < z.r && tief < 1.6 && tief > -1.5; this.halt = this.bereit && tief < 0.75 && f.tempo < 1.6 ? this.halt + dt : 0; this.fortschritt = this.stufe === 0 ? Math.min(1, this.halt / 0.9) : 0;
        if (this.bereit && (ein.aktion || (this.stufe === 0 && this.halt > 0.9))) { const o = L.objekt; f.haenge(null); o.haengt = false; o.x = s.genau ? z.x : L.pos.x; o.z = s.genau ? z.z : L.pos.z; o.y = z.y; this.genau = Math.max(0, 1 - e / z.r); this.melde('abgesetzt', { objekt: o, genau: this.genau }); if (s.weg) o.an = false; this._weiter(); } else if (ein.aktion && !this.bereit) this.melde('hinweis', { text: e < z.r ? 'Tiefer gehen, dann absetzen.' : 'Erst über die Zielfläche fliegen.' }); break; }
      case 'landen': if (f.gelandet && dh < z.r) { this._weiter(); } else if (f.gelandet && this.t > 2 && !this._hinweisL) { this._hinweisL = true; this.melde('hinweis', { text: 'Bitte auf der markierten Fläche landen.' }); } else if (!f.gelandet) this._hinweisL = false; break;
      case 'foto': { if (this.motiv) { z.x = this.motiv.x; z.y = this.motiv.y + (s.h || 0.8); z.z = this.motiv.z; } const w = v1.set(z.x, z.y, z.z).sub(p), e = w.length(); let ok = e < (s.max || 30) * (f.w.zoom > 1 ? 1.6 : 1) && e > (s.min || 3); if (ok && ein.blick) ok = w.normalize().dot(ein.blick) > 0.9; if (ok) ok = this.umg.kol.sichtfrei(p, { x: z.x, y: z.y + 0.3, z: z.z }); this.bereit = ok; if (this.motiv?.scheu && e < this.motiv.scheu * (f.w.leise ? 0.45 : 1) && !this.motiv.weg) { this.motiv.weg = true; this.melde('hinweis', { text: 'Zu nah. Das Tier ist aufgeschreckt, warte einen Moment auf Abstand.' }); this.motiv.ruhe = 0; } if (this.motiv?.weg) { this.motiv.ruhe += e > this.motiv.scheu * 1.3 ? dt : 0; if (this.motiv.ruhe > 4) this.motiv.weg = false; this.bereit = false; } this.halt = this.bereit ? this.halt + dt : 0; if (this.bereit && ein.foto) { this.fotos++; this.melde('foto', { ziel: z }); if (this.fotos >= (s.anzahl || 1)) { this.fotos = 0; this._weiter(); } } else if (ein.foto) this.melde('hinweis', { text: e > (s.max || 30) ? 'Näher heranfliegen.' : e < (s.min || 3) ? 'Mehr Abstand halten.' : 'Das Motiv in die Bildmitte nehmen.' }); break; }
      case 'messen': { const da = d3 < z.r; this.halt = da ? this.halt + dt * f.w.messen : Math.max(0, this.halt - dt * 0.6); this.fortschritt = this.halt / (s.zeit || 6); if (this.fortschritt >= 1) { this.melde('gemessen'); this._weiter(); } break; }
      case 'folgen': { const o = this.objekte[s.objekt]; Object.assign(z, { x: o.x, y: o.y + 1, z: o.z }); const e = Math.hypot(p.x - o.x, p.z - o.z); const nah = e < z.r; if (!nah) { this.weg = (this.weg || 0) + dt; if (this.weg > 9) return this._fehl('Du hast den Kontakt verloren.'); if (this.weg > 1.5 && !this._w) { this._w = true; this.melde('hinweis', { text: 'Dranbleiben. Der Abstand ist zu groß.' }); } } else { this.weg = 0; this._w = false; } this.fortschritt = o.pfad.length ? o.pi / o.pfad.length : 0; if (o.pi >= o.pfad.length) this._weiter(); break; }
      case 'fuehren': { const o = this.objekte[s.objekt], e = Math.hypot(p.x - o.x, p.z - o.z), h = abst(o, this.heim); Object.assign(z, e > z.r * 0.8 ? { x: o.x, y: o.y + 3, z: o.z } : { x: this.heim.x, y: this.heim.y + 4, z: this.heim.z }); this.wartet = e > z.r; if (h < (s.r || 5)) this._weiter(); break; }
      case 'rennen': this._rennLauf(dt, s); break;
    }
    if (frachtAn && !f.last && s.t !== 'absetzen') void 0;
  }
  _rennLauf(dt, s) {
    this.strecke.aktualisiere(dt); if (this.sperre) { const v = Math.floor(this.countdown); this.countdown -= dt; const n = Math.floor(this.countdown); if (n !== v && n >= 0) this.melde('countdown', { n }); if (this.countdown <= 0.05) { this.sperre = false; this.lauf.starte(); this.melde('los'); } }
    const L = this.lauf; L.aktualisiere(dt, this.fk.pos); for (const e of L.ereignisse) this.melde('lauf_' + e.typ, e); L.ereignisse.length = 0; const me = L.fortschritt(this.fk.pos); for (const g of this.gegner) g.aktualisiere(dt, !this.sperre, g.fortschritt - me); this.ziel = L.ziel ? { x: L.ziel.x, y: L.ziel.y, z: L.ziel.z, r: L.ziel.hb, art: 'tor' } : null; this.fortschritt = L.geschafft / L.gesamt;
    if (L.fertig) { this.endplatz = this.platz; this.endzeit = L.zeit; if (s.platz && this.endplatz > s.platz) return this._fehl(`Platz ${this.endplatz}. Für die Wertung brauchst du mindestens Platz ${s.platz}.`); if (s.limit && L.zeit > s.limit) return this._fehl('Die Zielzeit wurde knapp verpasst.'); this._raeume(); this._weiter(); }
  }
  _raeume() { if (this.strecke) { this.strecke.entferne(); this.streckeAlt = this.strecke; this.strecke = null; } }
  _objekte(dt) {
    const f = this.fk, s = this.schritt; for (const o of Object.values(this.objekte)) {
      if (o.haengt && f.last) { o.x = f.last.pos.x; o.y = f.last.pos.y - 0.25; o.z = f.last.pos.z; o.ry += dt * 0.2; continue; } o.geht = 0; if (!o.pfad) continue; const folgt = s?.t === 'fuehren' && s.objekt === o.id; let zx, zz, v = o.v;
      if (folgt) { const e = Math.hypot(f.pos.x - o.x, f.pos.z - o.z); if (e > (s.abstand || 25) || e < 2.2) continue; zx = f.pos.x; zz = f.pos.z; } else if (s?.t === 'folgen' && s.objekt === o.id) { if (this.weg > 1 || o.pi >= o.pfad.length) continue; zx = o.pfad[o.pi].x; zz = o.pfad[o.pi].z; } else continue;
      const dx = zx - o.x, dz = zz - o.z, l = Math.hypot(dx, dz); if (l < v * dt * 2 + 0.3 && !folgt) { o.pi++; continue; } o.x += dx / l * v * dt; o.z += dz / l * v * dt; o.geht = v; const g = Math.atan2(dx, dz); let dg = g - o.ry; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); o.ry += dg * Math.min(1, dt * 5); const q = { x: o.x, y: o.y, z: o.z }; if (!o.wasser) { this.umg.kol.person(q, 0.35, 0.8); o.x = q.x; o.z = q.z; o.y = this.umg.kol.boden(o.x, o.z, o.y + 0.8); } else o.y = this.umg.wasserY + (o.hy || 0);
    }
  }
  _fertig() { this.status = 'geschafft'; this._raeume(); this.wertung = this._werte(); this.melde('fertig', this.wertung); if (this.m.ende) this.melde('funk', { id: `${this.m.id}_ende`, wer: this.m.ende[0], text: this.m.ende[1] }); }
  _fehl(grund) { this.status = 'gescheitert'; this.grund = grund; this._raeume(); this.melde('fehl', { grund }); }
  /** Medaille aus Zeit und Sauberkeit */
  _werte() { const m = this.m, sch = Object.values(this.fk.schaden).reduce((a, b) => a + b, 0), t = this.endzeit ?? this.zeit; let p = 0; const g = m.gold || 120; if (t <= g) p += 2; else if (t <= g * 1.6) p += 1; const sauber = sch < 4 + this.fk.flugzeit * 0.05; if (sauber) p += 1; if (this.endplatz !== undefined) p = Math.min(p + 1, 4 - this.endplatz + (sauber ? 0 : -0.5)); const medaille = p >= 3 ? 'gold' : p >= 1.5 ? 'silber' : 'bronze'; return { medaille, zeit: t, sauber, schaden: sch, platz: this.endplatz }; }
  /** Kurzer Text für die Anzeige */
  get text() { const s = this.schritt; if (!s) return ''; if (s.t === 'rennen') return s.text || 'Fliege alle Tore der Reihe nach ab.'; if (s.t === 'fuehren' && this.wartet) return s.warteText || 'Zu weit weg. Fliege zurück und führe langsam.'; return s.text || ''; }
}

export const MEDAILLEN = { bronze: { name: 'Bronze', faktor: 1, farbe: '#b8763a' }, silber: { name: 'Silber', faktor: 1.25, farbe: '#c3c9cc' }, gold: { name: 'Gold', faktor: 1.6, farbe: '#e0b13c' } };
/** Prüft, ob die Drohne für die Mission taugt; liefert eine Liste fehlender Eigenschaften */
export function eignung(m, w) { const b = m.braucht || {}, r = []; if (!w.flugfaehig) r.push('Die Drohne ist zu schwer zum Fliegen'); if (b.last && w.last < b.last) r.push(`Tragfähigkeit ${b.last.toLocaleString('de-DE')} kg nötig, vorhanden ${w.last.toFixed(1).replace('.', ',')} kg`); if (b.dicht && !w.dicht) r.push('Wetterschutzgehäuse nötig'); if (b.licht && w.hell < 0.9) r.push('Scheinwerfer nötig'); if (b.schwimmt && !w.schwimmt) r.push('Schwimmkörper nötig'); if (b.minuten && w.minuten < b.minuten) r.push(`Mindestens ${b.minuten} Minuten Flugzeit nötig`); if (b.tempo && w.vMax < b.tempo) r.push(`Mindestens ${Math.round(b.tempo * 3.6)} km/h nötig`); if (b.waerme && !w.waerme && !(w.klasse.scan > 1.5)) r.push('Wärmebildkamera oder Klasse Rescue nötig'); return r; }
