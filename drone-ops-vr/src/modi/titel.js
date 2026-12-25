// Hintergrundbild der Startseite: der Hangar am frühen Morgen.
import { WERKSTATT_ORT as W } from '../core/app.js';
export class Titel {
  id = 'titel'; eigenesMenue = true;
  constructor(app) { this.app = app; this.t = 0; }
  betrete() { const a = this.app, w = a.werkstatt; a.zeitUndWetter(6.75, 'morgennebel'); a.atmos.lauf = 0; if (w) { w.torZiel = w.torAuf = 1; w._torStand(); w.torKoll.an = false; w.lichtZiel.fill(1); w.licht.fill(1); } a.hud.d = null; this.aktualisiere(0); }
  aktualisiere(dt) { const a = this.app, r = a.rig; this.t += dt; if (r.vr) return; const w = Math.sin(this.t * 0.05) * 0.05, x = W.x - 9 + Math.sin(this.t * 0.04) * 0.8, z = W.z + 27; r.gruppe.position.set(x, W.y + 1.9 - r.hoehe + 0.2, z); r.gier = Math.atan2(-(W.x - 6.2 - x), -(W.z - z)) + w * 0.3; r.nick = 0.05; r.roll = 0; }
  verlasse() {}
}
