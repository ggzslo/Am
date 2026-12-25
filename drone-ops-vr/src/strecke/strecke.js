// Flugstrecken: Bauteile, Tore, Zeitmessung, Gegner. Dieselben Teile stecken in
// den Rennen der Gebiete und im Streckeneditor.
import * as THREE from 'three';

// hb/hh = halbe Breite und Höhe der Durchflugöffnung, my = Mittelpunkt über dem Fuß
export const STRECKENTEILE = {
  ring: { name: 'Leuchtring', tor: { hb: 2.1, hh: 2.1, my: 2.5, rund: true }, text: 'Freischwebend, zählt als Tor.' },
  tor: { name: 'Tor', tor: { hb: 2.2, hh: 1.6, my: 1.7 }, text: 'Rahmen mit Banner, zählt als Tor.' },
  tunnel: { name: 'Tunnel', tor: { hb: 1.7, hh: 1.6, my: 1.7 }, tief: 5, text: 'Zehn Meter lange Röhre.' },
  wasserfall: { name: 'Wasserfall', tor: { hb: 2.4, hh: 1.8, my: 2.0 }, text: 'Wasservorhang, zählt als Tor.' },
  zeit: { name: 'Zeitmessanlage', tor: { hb: 2.8, hh: 2.0, my: 2.1 }, text: 'Misst eine Zwischenzeit.' },
  start: { name: 'Startplattform', start: true, text: 'Hier beginnt die Strecke.' },
  ziel: { name: 'Zielbereich', tor: { hb: 3.2, hh: 2.2, my: 2.3 }, ziel: true, text: 'Zieltor der Strecke.' },
  slalom: { name: 'Slalomstange', text: 'Hindernis, fünf Meter hoch.' },
  pendel: { name: 'Schiebehindernis', bewegt: true, text: 'Fährt quer hin und her.' },
  rotor: { name: 'Drehbalken', bewegt: true, text: 'Dreht sich langsam im Kreis.' },
  container: { name: 'Container', text: 'Hindernis aus Stahl.' },
  bruecke: { name: 'Brücke', text: 'Darunter oder darüber fliegen.' },
  markierung: { name: 'Leuchtmarkierung', text: 'Pfeil als Richtungshinweis.' }
};

/** Baut eine Strecke aus der Kurzform der Gebiete: tore = [x, z, höhe, typ?, größe?] */
export function ausGebiet(def, hoehe) {
  const T = def.tore, n = T.length, zu = def.zu !== false; const teile = T.map((t, i) => { const v = T[zu ? (i + n - 1) % n : Math.max(0, i - 1)], w = T[zu ? (i + 1) % n : Math.min(n - 1, i + 1)], typ = t[3] || 'ring', M = STRECKENTEILE[typ].tor, s = t[4] || 1; return { t: typ, x: t[0], z: t[1], y: (t[5] ?? hoehe(t[0], t[1])) + t[2] - M.my * s, ry: Math.atan2(w[0] - v[0], w[1] - v[1]), s }; });
  return { id: def.id, name: def.name, gebiet: def.gebiet, runden: def.runden || 1, zu, teile: [...teile, ...(def.extra || []).map((e) => ({ s: 1, ry: 0, ...e, y: e.y ?? hoehe(e.x, e.z) }))], start: def.start, tempo: def.tempo };
}

export class Strecke {
  /** daten: {id,name,runden,teile:[{t,x,y,z,ry,s}]}; Reihenfolge der Tore = Reihenfolge der Liste, Ziel zuletzt */
  constructor(daten, kol) {
    this.d = daten; this.kol = kol; this.kollider = []; this.zeit = 0; const tore = []; let ziel = null;
    for (const p of daten.teile) { const A = STRECKENTEILE[p.t], s = p.s || 1; if (A?.tor) { const g = { x: p.x, y: p.y + A.tor.my * s, z: p.z, ry: p.ry, hb: A.tor.hb * s, hh: A.tor.hh * s, rund: A.tor.rund, teil: p, zeit: p.t === 'zeit' }; if (A.ziel) ziel = g; else tore.push(g); } if (A?.start) this.start = p; }
    if (ziel) tore.push(ziel); this.tore = tore; this.runden = daten.runden || 1; if (kol) for (const p of daten.teile) this._kollider(p); this.bewegt = daten.teile.filter((p) => STRECKENTEILE[p.t]?.bewegt);
  }
  _add(p, k) { const c = Math.cos(p.ry), si = Math.sin(p.ry), s = p.s || 1, x = p.x + (k.x * c + k.z * si) * s, z = p.z + (-k.x * si + k.z * c) * s, y = p.y + k.y * s; const q = k.typ === 'zyl' ? { typ: 'zyl', x, y, z, r: k.r * s, h: k.h * s } : { typ: 'box', x, y, z, hx: k.hx * s, hy: k.hy * s, hz: k.hz * s, ry: p.ry + (k.ry || 0) }; q.strecke = true; this.kol.add(q); this.kollider.push(q); return q; }
  _kollider(p) {
    const A = STRECKENTEILE[p.t], B = (x, y, z, hx, hy, hz, ry) => this._add(p, { typ: 'box', x, y, z, hx, hy, hz, ry }), Z = (x, y, z, r, h) => this._add(p, { typ: 'zyl', x, y, z, r, h });
    if (p.t === 'tor' || p.t === 'zeit' || p.t === 'ziel' || p.t === 'wasserfall') { const { hb, hh, my } = A.tor; for (const s of [-1, 1]) B(s * (hb + 0.12), (my + hh) / 2, 0, 0.1, (my + hh) / 2, 0.1); B(0, my + hh + 0.25, 0, hb + 0.2, 0.22, 0.12); }
    else if (p.t === 'ring') { const { hb, my } = A.tor; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; B(Math.cos(a) * (hb + 0.1), my + Math.sin(a) * (hb + 0.1), 0, 0.12, 0.12, 0.1); } }
    else if (p.t === 'tunnel') { for (const s of [-1, 1]) B(s * 1.95, 1.75, 0, 0.12, 1.75, 5); B(0, 3.55, 0, 2, 0.12, 5); }
    else if (p.t === 'slalom') Z(0, 0, 0, 0.08, 5); else if (p.t === 'container') B(0, 1.3, 0, 3.03, 1.3, 1.22); else if (p.t === 'bruecke') { B(0, 3.6, 0, 5, 0.16, 1.3); for (const s of [-1, 1]) for (const q of [-1, 1]) Z(s * 4.7, 0, q * 1.1, 0.14, 3.6); } else if (p.t === 'start') B(0, 0.12, 0, 1.6, 0.12, 1.6);
    else if (p.t === 'pendel') { p._k = B(0, 1.6, 0, 0.7, 1.5, 0.35); } else if (p.t === 'rotor') { Z(0, 0, 0, 0.16, 2.2); p._k = B(0, 2.4, 0, 2.6, 0.14, 0.14); }
  }
  stand(p) { // aktuelle Lage beweglicher Teile
    const s = p.s || 1; if (p.t === 'pendel') { const v = Math.sin(this.zeit * 0.9 + p.x) * 2.6 * s; return { x: p.x + Math.cos(p.ry) * v, z: p.z - Math.sin(p.ry) * v, ry: p.ry }; } return { x: p.x, z: p.z, ry: p.ry + this.zeit * 0.8 };
  }
  aktualisiere(dt) { this.zeit += dt; if (this.kol) for (const p of this.bewegt) if (p._k) { const q = this.stand(p); this.kol.bewege(p._k, q.x, p._k.y, q.z, q.ry); } }
  entferne() { for (const k of this.kollider) this.kol.entferne(k); this.kollider = []; for (const p of this.d.teile) delete p._k; }
  /** Durchflug prüfen: 1 getroffen, -1 knapp vorbei, 0 nichts */
  static pruefe(t, a, b) {
    const c = Math.cos(t.ry), s = Math.sin(t.ry), za = (a.x - t.x) * s + (a.z - t.z) * c, zb = (b.x - t.x) * s + (b.z - t.z) * c; if ((za < 0) === (zb < 0) || za === zb) return 0; const q = za / (za - zb), x = a.x + (b.x - a.x) * q - t.x, y = a.y + (b.y - a.y) * q - t.y, z = a.z + (b.z - a.z) * q - t.z, lx = x * c - z * s;
    if (t.rund ? Math.hypot(lx, y) < t.hb : Math.abs(lx) < t.hb && Math.abs(y) < t.hh) return 1; return Math.hypot(lx, y) < t.hb * 4 ? -1 : 0;
  }
}

/** Ein Wertungslauf: Tore der Reihe nach, Runden, Zwischenzeiten */
export class Lauf {
  constructor(strecke, { runden = strecke.runden } = {}) { this.s = strecke; this.runden = runden; this.i = 0; this.runde = 1; this.zeit = 0; this.laeuft = false; this.fertig = false; this.zeiten = []; this.rundenzeiten = []; this.vor = null; this.verfehlt = 0; this.ereignisse = []; }
  get ziel() { return this.fertig ? null : this.s.tore[this.i]; }
  get naechstes() { const n = this.i + 1; return n < this.s.tore.length ? this.s.tore[n] : this.runde < this.runden ? this.s.tore[0] : null; }
  get gesamt() { return this.s.tore.length * this.runden; }
  get geschafft() { return (this.runde - 1) * this.s.tore.length + this.i; }
  /** Streckenfortschritt inkl. Annäherung ans nächste Tor, für die Platzierung */
  fortschritt(p) { if (this.fertig) return this.gesamt + 1e3 - this.zeit; const t = this.ziel, v = this.i ? this.s.tore[this.i - 1] : this.s.tore[this.s.tore.length - 1], d = Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z), l = Math.hypot(v.x - t.x, v.y - t.y, v.z - t.z) || 1; return this.geschafft + Math.max(0, 1 - d / l); }
  starte() { this.laeuft = true; this.zeit = 0; }
  aktualisiere(dt, p) {
    if (this.laeuft && !this.fertig) this.zeit += dt; if (this.fertig) return; const v = this.vor || (this.vor = { ...p }); if (this.laeuft) { const t = this.ziel, e = Strecke.pruefe(t, v, p); if (e > 0) { this.zeiten.push(this.zeit); this.ereignisse.push({ typ: 'tor', i: this.i, zeit: this.zeit, t }); this.i++; if (this.i >= this.s.tore.length) { const vorher = this.rundenzeiten.reduce((a, b) => a + b, 0); this.rundenzeiten.push(this.zeit - vorher); this.i = 0; if (this.runde >= this.runden) { this.fertig = true; this.laeuft = false; this.ereignisse.push({ typ: 'ziel', zeit: this.zeit }); } else { this.runde++; this.ereignisse.push({ typ: 'runde', runde: this.runde, zeit: this.rundenzeiten.at(-1) }); } } } else if (e < 0) { this.verfehlt++; this.ereignisse.push({ typ: 'verfehlt', t }); } } this.vor = { x: p.x, y: p.y, z: p.z };
  }
}

/** Ideallinie durch alle Tore mit Geschwindigkeitsprofil */
export class Bahn {
  constructor(strecke, runden, hoehe, von) {
    const T = strecke.tore, P = []; if (von) P.push(new THREE.Vector3(von.x, von.y, von.z)); for (let r = 0; r < runden; r++) for (const t of T) { const vx = Math.sin(t.ry), vz = Math.cos(t.ry); void vx; void vz; P.push(new THREE.Vector3(t.x, t.y, t.z)); } const l = T[T.length - 1]; P.push(new THREE.Vector3(l.x + Math.sin(l.ry) * 14, l.y + 1, l.z + Math.cos(l.ry) * 14)); this.kurve = new THREE.CatmullRomCurve3(P, false, 'centripetal');
    const n = P.length * 14; this.n = n; this.p = this.kurve.getPoints(n); if (hoehe) for (const p of this.p) p.y = Math.max(p.y, hoehe(p.x, p.z) + 1); this.s = [0]; for (let i = 1; i <= n; i++) this.s.push(this.s[i - 1] + this.p[i].distanceTo(this.p[i - 1])); this.v = this.p.map((p, i) => { const a = this.p[Math.max(0, i - 2)], b = this.p[Math.min(n, i + 2)], u = p.clone().sub(a).normalize(), w = b.clone().sub(p).normalize(); const k = u.angleTo(w) / Math.max(0.5, a.distanceTo(b) / 2); return Math.min(1, Math.sqrt(0.035 / Math.max(0.0001, k))); }); for (let i = 1; i <= n; i++) this.v[i] = Math.min(this.v[i], this.v[i - 1] + 0.05); for (let i = n - 1; i >= 0; i--) this.v[i] = Math.min(this.v[i], this.v[i + 1] + 0.08); this.laenge = this.s[n]; this.abschnitt = n / (P.length - 1);
  }
  index(s) { let a = 0, b = this.n; while (b - a > 1) { const m = (a + b) >> 1; if (this.s[m] <= s) a = m; else b = m; } return a + (s - this.s[a]) / (this.s[b] - this.s[a] || 1); }
  ort(s, z) { const q = this.index(Math.min(s, this.laenge - 0.01)), i = Math.floor(q), f = q - i; return z.copy(this.p[i]).lerp(this.p[Math.min(this.n, i + 1)], f); }
  tempo(s) { const i = Math.floor(this.index(Math.min(s, this.laenge - 0.01))); return this.v[i]; }
}
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), e1 = new THREE.Euler();
/** Mitbewerber: fliegt die Ideallinie mit eigenem Tempo und kleinen Fehlern */
export class Gegner {
  constructor(bahn, { name, tempo, versatz = 0, saat = 1, lauf }) { this.b = bahn; this.name = name; this.vMax = tempo; this.versatz = versatz; this.saat = saat; this.s = 0; this.v = 0; this.pos = bahn.ort(0, new THREE.Vector3()); this.q = new THREE.Quaternion(); this.fertig = false; this.zeit = 0; this.t = 0; this.tore = lauf.gesamt; this.start = 0; }
  aktualisiere(dt, laeuft, vorsprung = 0) {
    this.t += dt; const b = this.b; if (laeuft && !this.fertig) { this.zeit += dt; const form = 1 + Math.sin(this.t * 0.35 + this.saat * 2.1) * 0.06 - Math.max(-0.05, Math.min(0.09, vorsprung * 0.012)); const z = this.vMax * form * (0.35 + 0.65 * b.tempo(this.s)); this.v += (z - this.v) * Math.min(1, dt * 1.6); this.s += this.v * dt; if (this.s >= b.laenge - 14.5) { this.fertig = true; } } else if (this.fertig) { this.v *= 1 - dt * 1.2; this.s = Math.min(b.laenge - 0.1, this.s + this.v * dt); }
    b.ort(this.s, this.pos); b.ort(Math.min(b.laenge - 0.02, this.s + 1.2), v1); v2.copy(v1).sub(this.pos); const g = v2.lengthSq() > 1e-4 ? Math.atan2(-v2.x, -v2.z) : this.gier || 0; const a = Math.max(0.15, this.s < 6 ? this.s / 6 : 1); const w = (Math.sin(this.t * 0.7 + this.saat) * 0.4 + this.versatz) * (this.s < 8 ? 1 : 0.55); this.pos.x += Math.cos(g) * w; this.pos.z -= Math.sin(g) * w; this.pos.y += Math.sin(this.t * 1.1 + this.saat * 3) * 0.12 * a;
    let dg = g - (this.gier ?? g); dg = Math.atan2(Math.sin(dg), Math.cos(dg)); this.gier = (this.gier ?? g) + dg * Math.min(1, dt * 8); this.bank = (this.bank || 0) + (Math.max(-0.8, Math.min(0.8, dg * 3)) - (this.bank || 0)) * Math.min(1, dt * 6); this.q.setFromEuler(e1.set(-Math.min(0.6, this.v * 0.022), this.gier, this.bank, 'YXZ'));
  }
  get fortschritt() { return this.fertig ? this.tore + 1e3 - this.zeit : Math.max(0, this.b.index(this.s) / this.b.abschnitt - 1) ; }
}
