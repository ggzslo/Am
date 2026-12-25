// Vorspann: Morgengrauen, Rolltor, Licht, Drohne. Jederzeit überspringbar.
import * as THREE from 'three';
import { WERKSTATT_ORT as W } from '../core/app.js';
import { Drohnenmodell } from '../drone/modell.js';
import { neueDrohne } from '../drone/daten.js';
import { maleBildschirme } from '../ui/bildschirme.js';

const weich = (t) => t * t * (3 - 2 * t), P = (x, y, z) => new THREE.Vector3(W.x + x, W.y + y, W.z + z);
// Einstellungen: Dauer, Standort von/nach, Blickziel von/nach
const SZENEN = [
  { s: 7.5, a: P(116, 5.5, 74), b: P(100, 7, 72), za: P(0, 9, 40), zb: P(-20, 8, 20) },
  { s: 7, a: P(1.5, 1.7, 27), b: P(0.5, 1.7, 20), za: P(0, 2.9, 0), zb: P(0, 2.4, 0) },
  { s: 7.5, a: P(4.6, 1.75, 5.2), b: P(2.6, 1.7, 2.6), za: P(-2, 1.9, -4), zb: P(-1.5, 1.35, -3.4) },
  { s: 6.5, a: P(3.2, 1.75, -3.6), b: P(3.2, 1.9, -4.4), za: P(3.2, 2.6, -8.7), zb: P(3.2, 2.7, -8.7) },
  { s: 9, a: P(-0.2, 1.45, -0.9), b: P(-0.8, 1.5, -1.2), za: P(-2, 1.05, -3), zb: P(-2, 1.75, -3) }
];
export class Intro {
  id = 'intro'; eigenesMenue = true;
  constructor(app, fertig) { this.app = app; this.fertig = fertig; this.t = 0; this.n = -1; }
  betrete() {
    const a = this.app, w = a.werkstatt; a.zeitUndWetter(6.12, 'morgennebel'); a.atmos.lauf = 0; w.torZiel = w.torAuf = 0; w._torStand(); w.torKoll.an = true; w.lichtZiel.fill(0); w.licht.fill(0); const d = neueDrohne('scout', -5); this.d = new Drohnenmodell(d); this.d.gruppe.position.copy(P(-2, 0.932, -3)); this.d.gruppe.position.y += this.d.standhoehe; this.y0 = this.d.gruppe.position.y; this.d.gruppe.rotation.y = 0.6; a.szene.add(this.d.gruppe); a.introBild = { zeilen: 0, t: 0 }; maleBildschirme(a); a.ton.setzeMusik('stille'); a.hud.d = null; this._szene(0);
  }
  _szene(i) { this.n = i; this.st = 0; const S = SZENEN[i], a = this.app; if (!S) return this.ende(); if (a.rig.vr) { const p = S.b, z = S.zb; a.rig.setze(p.x, i === 0 ? a.gebiet.h(p.x, p.z) : W.y, p.z, Math.atan2(-(z.x - p.x), -(z.z - p.z))); } const w = a.werkstatt; if (i === 0) a.ton.setzeMusik('hangar'); if (i === 1) { w.torZiel = 1; a.ton._stoss(130, 3.4, { v: 0.2, q: 0.5 }); } if (i === 4) a.ton.sprich('intro_gruss', { text: `Willkommen, ${a.sp.s.name}. Das ist dein Hangar. Deine Drohne. Dein Himmel.`, wer: 'Hangar 01' }); }
  aktualisiere(dt) {
    const a = this.app, e = a.ein; this.t += dt; this.st += dt; const S = SZENEN[this.n]; if (!S) return; a.atmos.stunde = Math.min(6.95, 6.12 + this.t * 0.024); a.atmos.stelle(); a.schatten.neu = true; const H = e.hand; if (this.t > 0.6 && (['aktion', 'menue', 'bestaetigen', 'zurueck'].some((n) => e.kante(n)) || e.maus.klick || H.links?.triggerNeu || H.rechts?.triggerNeu)) return this.ende();
    if (!a.rig.vr) { const t = weich(Math.min(1, this.st / S.s)), p = new THREE.Vector3().lerpVectors(S.a, S.b, t), z = new THREE.Vector3().lerpVectors(S.za, S.zb, t); if (this.n === 0) p.y = Math.max(p.y, a.gebiet.h(p.x, p.z) + 2.4); const d = z.sub(p), h = Math.hypot(d.x, d.z); a.rig.gruppe.position.copy(p); a.rig.gruppe.position.y -= a.rig.hoehe; a.rig.gier = Math.atan2(-d.x, -d.z); a.rig.nick = Math.atan2(d.y, h); a.rig.roll = 0; }
    if (this.n === 2) { const w = a.werkstatt; [0.8, 2.2, 3.6].forEach((q, i) => { if (this.st > q && !w.lichtZiel[i]) { w.lichtZiel[i] = 1; a.ton.spiele('licht'); } }); } if (this.n === 3) { const z = Math.min(4, Math.floor(this.st / 1.15) + 1); if (z !== a.introBild.zeilen) { a.introBild.zeilen = z; a.ton.spiele(z === 4 ? 'schritt' : 'klick'); } a.introBild.t = this.st; if ((this.bt = (this.bt || 0) + dt) > 0.1) { this.bt = 0; maleBildschirme(a); } }
    const fl = this.n === 4 ? Math.max(0, this.st - 0.8) : 0, an = this.n === 4 && this.st > 0.4; this.d.gruppe.position.y = this.y0 + weich(Math.min(1, fl / 5)) * 0.72; this.d.gruppe.rotation.z = Math.sin(this.t * 2.1) * 0.02 * Math.min(1, fl); this.d.gruppe.rotation.x = Math.cos(this.t * 1.7) * 0.02 * Math.min(1, fl); this.d.animiere(dt, { an, leistung: an ? 0.4 : 0, zeit: this.t, hoehe: 1 }); if (an) a.ton.motor('intro', 'drohne', 0.35 + Math.min(0.3, fl * 0.06), 0.4);
    a.hud.d = { modus: 'intro', titel: this.n === 0 ? Math.min(1, this.st / 1.5) * Math.min(1, (S.s - this.st) / 1) : 0 }; a.hud.tipp = this.t > 1.5 ? (a.rig.vr ? 'Trigger drücken, um den Vorspann zu überspringen' : 'Klicken oder Leertaste: Vorspann überspringen') : null;
    if (this.st > S.s && !this.wechselt) { this.wechselt = true; const n = this.n + 1; if (n >= SZENEN.length) return this.ende(); a.rig.verblasse(true).then(() => { if (a.modus !== this) return; this._szene(n); this.wechselt = false; a.rig.verblasse(false); }); }
  }
  ende() { if (this.vorbei) return; this.vorbei = true; this.fertig(); }
  verlasse() { const a = this.app; this.d.entsorge(); a.introBild = null; a.werkstatt.lichtZiel.fill(1); a.hud.tipp = null; a.hud.d = null; a.rig.roll = 0; if (a.werkstatt) maleBildschirme(a); }
}
