// Flugsimulation: Schub, Trägheit, Luftwiderstand, Wind, Akku, Kollision.
// Fester Zeitschritt, keine Abhängigkeit von der Darstellung.
import * as THREE from 'three';

const G = 9.81, UP = new THREE.Vector3(0, 1, 0);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), e1 = new THREE.Euler();
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

export const FLUGSTUFEN = [
  { id: 0, name: 'Anfänger', text: 'Die Drohne bremst von selbst, hält Höhe und gleicht Wind aus.' },
  { id: 1, name: 'Fortgeschritten', text: 'Du steuerst die Neigung. Schwung und Wind wirken.' },
  { id: 2, name: 'Profi', text: 'Direkte Drehraten und direkter Schub. Rollen und Loopings möglich.' }
];
export const leereEingabe = () => ({ schub: 0, gier: 0, nick: 0, roll: 0, turbo: false });

export class Flugkoerper {
  constructor(werte, ort = { x: 0, y: 0, z: 0 }, gier = 0) {
    this.w = werte; this.pos = new THREE.Vector3(ort.x, ort.y, ort.z); this.vel = new THREE.Vector3(); this.q = new THREE.Quaternion().setFromAxisAngle(UP, gier); this.om = new THREE.Vector3(); this.gier = gier;
    this.schub = 0; this.energie = werte.wh; this.gelandet = true; this.an = false; this.notlandung = false; this.auto = null; this.last = null; this.ereignisse = []; this.schaden = { motor: 0, propeller: 0, rahmen: 0, akku: 0 }; this.flugzeit = 0; this.strecke = 0; this.beruehrungen = 0; this.taumeln = 0; this.imWasser = false; this.sturzT = 0; this.tempoFaktor = 1; this.turboT = 3; this.rest = 0; this.maxTempo = 0;
  }
  get akku() { return cl(this.energie / this.w.wh, 0, 1) * 100; }
  get tempo() { return this.vel.length(); }
  setze(x, y, z, gier = this.gier) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.om.set(0, 0, 0); this.gier = gier; this.q.setFromAxisAngle(UP, gier); this.schub = 0; this.gelandet = true; this.an = false; this.notlandung = false; this.imWasser = false; this.sturzT = 0; if (this.last) this.last.pos.set(x, y, z); }
  melde(typ, d = {}) { this.ereignisse.push({ typ, ...d }); }
  /** Mehrere feste Schritte je Bild; umg = {wind, kol, wasserY, dichte?} */
  aktualisiere(dt, ein, umg, stufe) { this.rest = Math.min(this.rest + dt, 0.1); const h = 1 / 120; while (this.rest >= h) { this.schritt(h, ein, umg, stufe); this.rest -= h; } }
  schritt(dt, ein, umg, stufe) {
    const w = this.w, m = w.masse + (this.last ? this.last.masse : 0), auto = this.auto; if (auto) { ein = auto; stufe = 0; }
    if (this.notlandung) stufe = 0;
    // Start: Schub nach oben genügt
    if (!this.an) { if (ein.schub > 0.15 && this.energie > 0) { this.an = true; this.gelandet = false; this.melde('start'); if (stufe < 2) this.vel.y = Math.max(this.vel.y, 0.6); } else { this.schub *= 0.9; this._ruhe(dt, umg); return; } }
    this.flugzeit += dt; const leer = this.energie <= 0, dichte = w.hoehe ? 1 : cl(1 - Math.max(0, this.pos.y - 60) * 0.0016, 0.7, 1), saft = this.akku > 15 ? 1 : 0.8 + this.akku / 75;
    const Tmax = leer ? 0 : w.schubMax * dichte * saft; let turbo = 1; if (ein.turbo && w.turbo > 1.2 && this.turboT > 0 && !auto) { turbo = w.turbo; this.turboT -= dt; } else this.turboT = Math.min(3, this.turboT + dt * 0.35);
    // Drehlage und Gier auslesen
    e1.setFromQuaternion(this.q, 'YXZ'); this.gier = e1.y; const sy = Math.sin(this.gier), cy = Math.cos(this.gier); const wind = umg.wind || v3.set(0, 0, 0);
    const vx = this.vel.x - wind.x * (1 - w.windschutz * 0.6), vy = this.vel.y - (wind.y || 0), vz = this.vel.z - wind.z * (1 - w.windschutz * 0.6), vr = Math.hypot(vx, vy, vz), dr = w.k * vr + 0.05 * w.masse;
    const Fx = -dr * vx, Fy = -dr * vy * 1.3, Fz = -dr * vz; let Tz; const rate = Math.min(9, w.agil);
    if (stufe === 2) { // direkte Raten
      const r = w.agil * 0.62; v1.set(-ein.nick * r, -ein.gier * r * 0.55, -ein.roll * r); this.om.lerp(v1, Math.min(1, dt * (8 + w.agil))); const sch = m * G; Tz = ein.schub < 0 ? sch * (1 + ein.schub) : sch + ein.schub * (Math.max(Tmax, sch) - sch);
    } else {
      const tm = w.neig * (stufe ? 1 : 0.86); let ax, az; const fx = -sy, fz = -cy, rx = cy, rz = -sy; // vorn, rechts
      if (stufe === 0) {
        const vm = (auto ? (auto.v || w.vMax * 0.75) : Math.min(w.vMax * 0.62, 17) * this.tempoFaktor) * turbo, ziX = (fx * ein.nick + rx * ein.roll) * vm, ziZ = (fz * ein.nick + rz * ein.roll) * vm, nl = Math.hypot(ein.nick, ein.roll) > 1 ? 1 / Math.hypot(ein.nick, ein.roll) : 1; const kv = 1.9 + w.agil * 0.09;
        ax = (ziX * nl - this.vel.x) * kv - Fx / m * 0.92; az = (ziZ * nl - this.vel.z) * kv - Fz / m * 0.92;
      } else { const a = Math.tan(tm) * G * turbo * (0.55 + 0.45 * this.tempoFaktor), n = Math.hypot(ein.nick, ein.roll), nl = n > 1 ? 1 / n : 1; ax = (fx * ein.nick + rx * ein.roll) * a * nl; az = (fz * ein.nick + rz * ein.roll) * a * nl; }
      const amax = Math.tan(tm) * G * turbo, al = Math.hypot(ax, az); if (al > amax) { ax *= amax / al; az *= amax / al; }
      if (stufe === 0 && this.taumeln > 0) { const s = this.taumeln * 3; ax += Math.sin(this.flugzeit * 13) * s; az += Math.cos(this.flugzeit * 11) * s; }
      const steig = this.notlandung ? (this.pos.y - umg.kol.boden(this.pos.x, this.pos.z, this.pos.y) > 9 ? -3.2 : -1.3) : ein.schub >= 0 ? ein.schub * (5.2 + (stufe ? 2 : 0)) : ein.schub * (3.6 + (stufe ? 1.6 : 0)); let ay = cl((steig - this.vel.y) * 4.2, -7, 11) - Fy / m;
      v1.set(ax, Math.max(1.5, G + ay), az); Tz = v1.length() * m; const nach = v1.normalize(); // gewünschte Schubrichtung
      q1.setFromUnitVectors(UP, nach); q2.setFromAxisAngle(UP, this.gier - ein.gier * 0.001); q1.multiply(q2); // Soll-Lage
      q2.copy(this.q).invert().premultiply(q1); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); // Fehlerdrehung in Weltkoordinaten
      const s = 2 * (4.2 + rate * 1.15); v2.set(q2.x * s, 0, q2.z * s); v2.applyQuaternion(q1.copy(this.q).invert()); v2.y += -ein.gier * (stufe ? 1.9 + w.agil * 0.09 : 1.7); this.om.lerp(v2, Math.min(1, dt * (9 + w.agil * 1.6)));
    }
    if (this.taumeln > 0) { this.taumeln = Math.max(0, this.taumeln - dt * 1.4); this.om.x += Math.sin(this.flugzeit * 31) * this.taumeln * dt * 60; this.om.z += Math.cos(this.flugzeit * 27) * this.taumeln * dt * 60; }
    // Lage fortschreiben
    const o = this.om, ol = o.length(); if (ol > 1e-5) { q1.setFromAxisAngle(v1.copy(o).divideScalar(ol), ol * dt); this.q.multiply(q1).normalize(); }
    // Schub mit Motorträgheit
    this.schub += (cl(Tz * (stufe === 2 ? turbo : 1), 0, Tmax * (turbo > 1 ? 1.1 : 1)) - this.schub) * Math.min(1, dt * (11 + w.agil)); v1.set(0, 1, 0).applyQuaternion(this.q).multiplyScalar(this.schub / m);
    let lx = 0, lz = 0; if (this.last) { const L = this._seil(dt, wind, umg); lx = L.x / m; lz = L.z / m; }
    this.vel.x += (v1.x + Fx / m + lx) * dt; this.vel.y += (v1.y + Fy / m - G) * dt; this.vel.z += (v1.z + Fz / m + lz) * dt;
    this.pos.addScaledVector(this.vel, dt); const t = this.vel.length(); this.strecke += t * dt; if (t > this.maxTempo) this.maxTempo = t;
    // Energie
    if (!this.unendlich) { const vor = this.akku; const P = 6 + w.kP * Math.pow(this.schub, 1.5) / 10; this.energie = Math.max(this.notlandung ? this.w.wh * 0.004 : 0, this.energie - P * dt / 360); const n = this.akku; for (const g of [30, 20, 10, 3]) if (vor > g && n <= g) this.melde('akku', { stand: g }); if (n < 3 && !this.notlandung && !this.gelandet) { this.notlandung = true; this.auto = null; this.melde('notlandung'); } }
    this._abnutzung(dt); this._kollision(dt, ein, umg, stufe);
  }
  _abnutzung(dt) { const s = this.schub / Math.max(1, this.w.schubMax), h = this.w.haltbar; this.schaden.motor += dt * 0.012 * (0.4 + s * 1.6) / h; this.schaden.propeller += dt * 0.010 * (0.4 + s) / h; this.schaden.akku += dt * 0.0045; }
  /** Pendelnde Last am Seil; liefert die waagerechte Rückwirkung */
  _seil(dt, wind, umg) {
    const L = this.last, l = L.seil; L.vel.y -= G * dt; const k = 0.12 / L.masse; L.vel.x -= (L.vel.x - wind.x) * k * dt * 3; L.vel.z -= (L.vel.z - wind.z) * k * dt * 3; L.vel.multiplyScalar(1 - dt * 0.35 * (this.w.ruhig || 1)); L.pos.addScaledVector(L.vel, dt);
    v2.copy(L.pos).sub(this.pos); const d = v2.length(); let r = v3.set(0, 0, 0); if (d > l) { v2.divideScalar(d); L.pos.copy(this.pos).addScaledVector(v2, l); const rel = (L.vel.x - this.vel.x) * v2.x + (L.vel.y - this.vel.y) * v2.y + (L.vel.z - this.vel.z) * v2.z; if (rel > 0) L.vel.addScaledVector(v2, -rel); r = v3.set(v2.x, 0, v2.z).multiplyScalar(L.masse * G * 0.8); }
    const h = umg.kol.boden(L.pos.x, L.pos.z, L.pos.y + 1) + L.r; if (L.pos.y < h) { const v = -L.vel.y; if (v > 4 && L.empfindlich) this.melde('fracht', { wucht: v }); L.pos.y = h; L.vel.multiplyScalar(0.8); L.vel.y = Math.max(0, L.vel.y); } return r;
  }
  _kollision(dt, ein, umg, stufe) {
    const w = this.w, r = w.radius * 0.72, c = umg.kol.kugel(this.pos, r, this.eigen); const wy = umg.wasserY;
    if (wy !== undefined && this.pos.y - r * 0.5 < wy && umg.kol.hoehe(this.pos.x, this.pos.z) < wy - 0.05) {
      if (w.schwimmt) { this.pos.y = wy + r * 0.5; if (this.vel.y < 0) { if (this.vel.y < -4) this._aufprall(-this.vel.y * 0.5); this.vel.y = 0; } this.vel.multiplyScalar(1 - dt * 2.5); if (ein.schub < 0.1 && this.tempo < 1.2) this._gelandet('wasser'); }
      else if (!this.imWasser) { this.imWasser = true; this.an = false; this.vel.multiplyScalar(0.2); this.schaden.akku += 12 / w.robust; this.schaden.motor += 8 / w.robust; this.melde('wasser'); }
      return;
    }
    if (c) {
      const vn = this.vel.x * c.nx + this.vel.y * c.ny + this.vel.z * c.nz;
      if (vn < 0) { const landung = c.ny > 0.75; const wucht = -vn; this.vel.addScaledVector(v1.set(c.nx, c.ny, c.nz), -vn * (landung ? 1.05 : 1.35)); const re = landung ? 0.9 : 0.8; this.vel.x *= re; this.vel.z *= re; const grenze = landung ? 2.6 * w.hart : 2.2; if (wucht > grenze) this._aufprall(wucht - grenze + 0.6, c); else if (!landung && wucht > 0.7) { this.beruehrungen++; this.melde('beruehrung', { wucht }); } }
      if (c.ny > 0.75) { const flach = Math.abs(this.q.x) + Math.abs(this.q.z); if (stufe === 2 && flach > 0.65 && this.tempo < 3) { this.sturzT += dt; if (this.sturzT > 0.8) { this.setze(this.pos.x, this.pos.y + 0.05, this.pos.z, this.gier); this.melde('aufgerichtet'); } } else this.sturzT = 0; if ((ein.schub < -0.1 || this.notlandung || (Math.abs(ein.schub) < 0.05 && stufe < 2) || this.energie <= 0) && this.tempo < 1.6) this._gelandet(c.k ? 'plattform' : 'boden'); }
    } else this.sturzT = 0;
  }
  _gelandet(auf) { this.an = false; this.gelandet = true; this.vel.set(0, 0, 0); this.om.set(0, 0, 0); this.q.setFromAxisAngle(UP, this.gier); this.melde('landung', { auf, not: this.notlandung }); if (this.notlandung) { this.energie = 0; this.notlandung = false; } }
  _aufprall(v, c) { const s = Math.min(38, v * v * 0.42 + v * 0.8) / this.w.robust; this.schaden.propeller += s * 1.15; this.schaden.rahmen += s * 0.85; this.schaden.motor += s * 0.3; this.taumeln = Math.min(1, this.taumeln + v * 0.12); this.beruehrungen++; this.melde('aufprall', { wucht: v, schaden: s, k: c?.k }); }
  _ruhe(dt, umg) { this.vel.y -= G * dt; this.vel.x *= 0.9; this.vel.z *= 0.9; this.pos.addScaledVector(this.vel, dt); const r = this.w.radius * 0.72, wy = umg.wasserY; const c = umg.kol.kugel(this.pos, r, this.eigen); if (c && this.vel.y < 0) this.vel.y = 0; if (wy !== undefined && this.w.schwimmt && this.pos.y < wy + r * 0.5) { this.pos.y = wy + r * 0.5; this.vel.y = 0; } else if (wy !== undefined && this.pos.y < wy - 1) { this.pos.y = wy - 1; this.vel.set(0, 0, 0); } if (this.last) { this._seil(dt, umg.wind || v3.set(0, 0, 0), umg); } }
  haenge(last) { this.last = last; if (last) { last.vel ||= new THREE.Vector3(); last.vel.copy(this.vel); } }
}

/** Autopilot: erzeugt Knüppelstellungen für den stabilisierten Modus */
export class Autopilot {
  constructor(fk) { this.fk = fk; this.ein = leereEingabe(); this.ein.v = undefined; }
  /** Fliegt auf ziel zu; v = Höchsttempo. Liefert Abstand. */
  flieg(z, { v = 10, bremse = 1, steig = 1, gierZu = null } = {}) {
    const f = this.fk, dx = z.x - f.pos.x, dy = z.y - f.pos.y, dz = z.z - f.pos.z, dh = Math.hypot(dx, dz), e = this.ein; const wunsch = Math.min(v, dh * 1.05 * bremse + 0.15);
    const wx = dh > 0.01 ? dx / dh * wunsch : 0, wz = dh > 0.01 ? dz / dh * wunsch : 0, sy = Math.sin(f.gier), cy = Math.cos(f.gier); e.v = v; e.nick = (-sy * wx - cy * wz) / v; e.roll = (cy * wx - sy * wz) / v; e.schub = cl(dy * 0.9 * steig, -1, 1);
    const g = gierZu ?? (dh > 2.5 ? Math.atan2(-dx, -dz) : f.gier); let dg = g - f.gier; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); e.gier = cl(-dg * 1.6, -1, 1); return Math.hypot(dh, dy);
  }
}
/** Automatische Rückkehr: steigen, heimfliegen, landen */
export class Rueckkehr {
  constructor(fk, heim, umg) { this.fk = fk; this.heim = heim; this.ap = new Autopilot(fk); this.umg = umg; this.phase = 'steigen'; let h = fk.pos.y; for (let i = 0; i <= 24; i++) { const t = i / 24, x = fk.pos.x + (heim.x - fk.pos.x) * t, z = fk.pos.z + (heim.z - fk.pos.z) * t; h = Math.max(h, freieHoehe(umg.kol, x, z)); } this.h = h + 5; const d = Math.hypot(heim.x - fk.pos.x, heim.z - fk.pos.z); if (d < 6) this.phase = 'landen'; }
  aktualisiere() {
    const f = this.fk, h = this.heim, d = Math.hypot(h.x - f.pos.x, h.z - f.pos.z); const v = Math.min(16, f.w.vMax * 0.7);
    if (this.phase === 'steigen') { this.ap.flieg({ x: f.pos.x, y: this.h, z: f.pos.z }, { v: 4 }); if (f.pos.y > this.h - 1.5) this.phase = 'heim'; } else if (this.phase === 'heim') { this.ap.flieg({ x: h.x, y: this.h, z: h.z }, { v }); if (d < 1.2) this.phase = 'landen'; } else { const hoch = f.pos.y - h.y; this.ap.flieg({ x: h.x, y: h.y - 2, z: h.z }, { v: 3, gierZu: f.gier }); this.ap.ein.schub = hoch > 5 ? -1 : -0.42; if (d > 2.4 && hoch > 3) this.ap.ein.schub = 0; }
    f.auto = this.ap.ein; if (f.gelandet) { f.auto = null; return true; } return false;
  }
}
/** Höhe über allen Hindernissen in der Umgebung eines Punktes */
export function freieHoehe(kol, x, z, r = 9) { let h = kol.hoehe(x, z); kol.nahe(x, z, r, (k) => { if (k.geist) return; const y = k.typ === 'zyl' ? k.y + k.h : k.typ === 'box' ? k.y + k.hy : k.y + k.r; if (y > h) h = y; }); return h; }
