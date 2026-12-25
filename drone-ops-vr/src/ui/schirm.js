// Zeigt die Menütafel am Desktop als Bildschirmebene und in VR als Tafel im Raum.
import * as THREE from 'three';

export class Schirm {
  constructor(app, dom) {
    this.app = app; this.tafel = app.tafel; this.dom = dom; dom.append(this.tafel.c); this.tafel.c.id = 'tafel'; this.b = 1.56; this.h = 1.56 * this.tafel.h / this.tafel.b; this.gesehen = -1; this.hover = null;
    this.tex = new THREE.CanvasTexture(this.tafel.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.netz = new THREE.Mesh(new THREE.PlaneGeometry(this.b, this.h), new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { t: { value: this.tex } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){vec4 c=texture2D(t,u); if(c.a<0.02)discard; gl_FragColor=c;\n#include <colorspace_fragment>\n}' })); this.netz.renderOrder = 95; this.netz.name = 'Menütafel'; this.netz.visible = false; app.szene.add(this.netz); this.ebene = new THREE.Plane(); this.inv = new THREE.Matrix4();
  }
  /** Tafel vor den Spieler stellen */
  platziere() { const r = this.app.rig, k = r.kopf(), g = r.kopfGier(), d = new THREE.Vector3(-Math.sin(g), 0, -Math.cos(g)); this.netz.position.copy(k).addScaledVector(d, 1.45); this.netz.position.y -= 0.1; this.netz.rotation.set(-0.06, g, 0, 'YXZ'); this.netz.updateMatrixWorld(true); }
  _pixel(o, d) { this.inv.copy(this.netz.matrixWorld).invert(); const a = o.clone().applyMatrix4(this.inv), b = d.clone().transformDirection(this.inv); if (Math.abs(b.z) < 1e-5) return null; const t = -a.z / b.z; if (t < 0) return null; const x = a.x + b.x * t, y = a.y + b.y * t; if (Math.abs(x) > this.b / 2 + 0.03 || Math.abs(y) > this.h / 2 + 0.03) return null; return { x: (x / this.b + 0.5) * this.tafel.b, y: (0.5 - y / this.h) * this.tafel.h, t, p: o.clone().addScaledVector(d, t) }; }
  _zeige(x, y) { const T = this.tafel; T.zeiger = [x, y]; const t = T.trefferBei(x, y); if (t !== this.hover && (t?.name !== this.hover?.name || t?.x !== this.hover?.x || t?.y !== this.hover?.y)) { this.hover = t; T.fokus = -1; T.male(); if (t) this.app.ton.spiele('tick'); } }
  aktualisiere(dt) {
    const T = this.tafel, e = this.app.ein, vr = this.app.rig.vr, an = T.offen; const wAn = this.an; this.an = an; if (an && !wAn) { if (vr) this.platziere(); e.frei(); }
    this.dom.classList.toggle('an', an && !vr); this.netz.visible = an && vr; if (!an) return;
    if (vr) { let frei = true; for (const h of this.app.rig.haende) { if (!h.quelle) continue; const { o, d } = this.app.rig.strahl(h), p = this._pixel(o, d), H = e.hand[h.seite]; if (!H) continue; this.app.rig.pose(h, 'zeigen'); if (p && (frei || H.trigger)) { this.app.rig.zeigeStrahl(h, p.t, p.p); this._zeige(p.x, p.y); frei = false; if (H.triggerNeu) { this.zieht = h; if (T.druecke(p.x, p.y)) this.app.rig.vibriere(h.seite, 0.3, 14); } else if (H.trigger && this.zieht === h) T.ziehe(p.x); } else this.app.rig.zeigeStrahl(h, 3, null); if (H.triggerLos) T.lasse(); } }
    else { const r = T.c.getBoundingClientRect(), x = (e.maus.x - r.left) / r.width * T.b, y = (e.maus.y - r.top) / r.height * T.h; if (e.letztes !== 'gamepad' && (this.mx !== x || this.my !== y)) { this.mx = x; this.my = y; this._zeige(x, y); } if (e.maus.klick) T.druecke(x, y); if (e.maus.links) T.ziehe(x); if (e.maus.los) T.lasse(); if (e.pfeil.x && T.schiebeFokus(e.pfeil.x)) void 0; else if (e.pfeil.x || e.pfeil.y) T.bewegeFokus(e.pfeil.x, e.pfeil.y); if (e.kante('bestaetigen')) T.waehleFokus(); if (e.maus.rad) this.seite?.rad?.(e.maus.rad); }
    if (T.offen && (e.kante('menue') || e.kante('zurueck'))) { const d = T.stapel[T.stapel.length - 1].d; e.schlucke('menue', 'zurueck'); if (!d.fest) T.zurueck(); }
  }
  /** Nach dem Zeichnen Textur hochladen */
  zeichne(dt) { const T = this.tafel; T.aktualisiere(dt); if (this.app.rig.vr && T.version !== this.gesehen) { this.gesehen = T.version; this.tex.needsUpdate = true; } }
}
