// Spielerfigur: Kamera, Hände, Zeigestrahl, Teleport, Komfortblende. Am Desktop
// trägt das Rig dieselbe Kamera auf Augenhöhe.
import * as THREE from 'three';
import { Kit } from '../gfx/kit.js';
import { dynMaterial } from '../drone/modell.js';
import { leuchtMaterial } from '../gfx/materialien.js';

const V = () => new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);
function handschuh(pose) { // Arbeitshandschuh; pose: offen, zeigen, greifen
  const k = new Kit(), L = 0x3a3d40, P = 0x24272a, O = 0xe2661c;
  k.box('gummi', 0.078, 0.028, 0.09, 0, -0.014, 0.03, { farbe: L }); k.box('gummi', 0.06, 0.012, 0.05, 0, 0.013, 0.03, { farbe: P }); k.zyl('gummi', 0.034, 0.04, 0.07, 0, 0, 0.075, { achse: 'z', farbe: P, seg: 12 }); k.zyl('lack', 0.0415, 0.0415, 0.012, 0, 0, 0.1, { achse: 'z', farbe: O, seg: 14 });
  const finger = (x, z, l, beug, d = 0.0085) => { let p = [x, 0, z], a = 0; const pts = [p]; for (let i = 0; i < 3; i++) { a += beug * (i ? 1.15 : 0.7); const s = l * [0.45, 0.32, 0.26][i]; p = [p[0], p[1] - Math.sin(a) * s, p[2] - Math.cos(a) * s]; pts.push(p); } k.rohr('gummi', pts, d, { farbe: L, seg: 7 }); k.kugel('gummi', d * 1.04, ...p, { farbe: P }); };
  const b = { offen: [0.22, 0.2, 0.22, 0.28], zeigen: [0.05, 1.35, 1.4, 1.4], greifen: [1.05, 1.1, 1.15, 1.2] }[pose]; [-0.028, -0.009, 0.01, 0.028].forEach((x, i) => finger(x, -0.012, [0.078, 0.086, 0.08, 0.064][i], b[i]));
  k.rohr('gummi', pose === 'offen' ? [[-0.036, 0, 0.04], [-0.062, -0.006, 0.012], [-0.068, -0.012, -0.018]] : [[-0.036, 0, 0.04], [-0.05, -0.02, 0.01], [-0.03, -0.036, -0.018]], 0.0095, { farbe: L, seg: 7 }); return k.geometrie();
}

export class Rig {
  constructor(app) {
    this.app = app; this.gruppe = new THREE.Group(); this.gruppe.name = 'Rig'; this.kamera = new THREE.PerspectiveCamera(72, 1, 0.06, 2600); this.gruppe.add(this.kamera); this.gier = 0; this.nick = 0; this.roll = 0; this.hoehe = 1.42; this.versatz = 0; this.vr = false; this.vignetteZiel = 0; this.hocke = 0; this.fuss = V();
    const mv = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uV: { value: 0 }, uS: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){vU=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform float uV,uS; varying vec2 vU; void main(){float r=length(vU); float a=max(uS, smoothstep(mix(1.0,0.26,uV),mix(1.2,0.42,uV),r)*step(0.01,uV)); if(a<0.004)discard; gl_FragColor=vec4(0.0,0.0,0.0,a);}' });
    this.blende = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), mv); this.blende.position.z = -0.24; this.blende.renderOrder = 999; this.blende.frustumCulled = false; this.blende.name = 'Blende'; this.kamera.add(this.blende); this.blende.visible = false; this.schwarz = 0; this.schwarzZiel = 0;
    this.haende = []; const r = app.renderer; this.geo = Object.fromEntries(['offen', 'zeigen', 'greifen'].map((p) => [p, handschuh(p)])); const strahlGeo = new THREE.CylinderGeometry(0.0016, 0.0028, 1, 6, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5); const sm = leuchtMaterial({ farbe: 0xff8a3a, staerke: 1.3, deck: 0.55 }), hm = dynMaterial().clone(); hm.uniforms = dynMaterial().uniforms; hm.side = THREE.DoubleSide;
    for (let i = 0; i < 2; i++) {
      const ziel = r.xr.getController(i), griff = r.xr.getControllerGrip(i), h = { ziel, griff, seite: null, quelle: null, haelt: null }; const m = new THREE.Mesh(this.geo.offen, hm); m.name = 'Hand'; m.rotation.x = -0.5; m.position.z = 0.02; griff.add(m); h.netz = m;
      h.strahl = new THREE.Mesh(strahlGeo, sm); h.strahl.visible = false; h.strahl.frustumCulled = false; ziel.add(h.strahl); h.punkt = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), leuchtMaterial({ farbe: 0xffb070, staerke: 2 })); h.punkt.visible = false; h.punkt.renderOrder = 60; this.gruppe.add(h.punkt);
      ziel.addEventListener('connected', (e) => { h.quelle = e.data; h.seite = e.data.handedness === 'left' ? 'links' : 'rechts'; m.scale.x = h.seite === 'links' ? -1 : 1; }); ziel.addEventListener('disconnected', () => { h.quelle = null; h.seite = null; h.strahl.visible = h.punkt.visible = false; }); this.gruppe.add(ziel, griff); this.haende.push(h);
    }
    // Teleportbogen
    const bg = new THREE.BufferGeometry(); this.bogenN = 26; bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.bogenN * 6), 3)); const ix = []; for (let i = 0; i < this.bogenN - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bg.setIndex(ix); this.bogen = new THREE.Mesh(bg, leuchtMaterial({ farbe: 0xff7a1f, staerke: 1.6, deck: 0.8, doppelt: true })); this.bogen.frustumCulled = false; this.bogen.visible = false;
    this.marke = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 32).rotateX(-Math.PI / 2), leuchtMaterial({ farbe: 0xff7a1f, staerke: 1.8, deck: 0.9, doppelt: true })); this.marke.add(new THREE.Mesh(new THREE.CircleGeometry(0.1, 3, Math.PI / 6 + Math.PI).rotateX(-Math.PI / 2).translate(0, 0, -0.42), this.marke.material)); this.marke.visible = false; this.teleport = null; app.szene.add(this.bogen, this.marke);
  }
  hand(s) { return this.haende.find((h) => h.seite === s && h.quelle) || null; }
  quellen() { return this.vr ? { links: this.hand('links')?.quelle, rechts: this.hand('rechts')?.quelle } : null; }
  kopf(z = V()) { return this.kamera.getWorldPosition(z); }
  blick(z = V()) { return this.kamera.getWorldDirection(z); }
  kopfGier() { const d = this.blick(); return Math.atan2(-d.x, -d.z); }
  /** Setzt den Spieler so, dass der Kopf über (x,z) steht und nach gier blickt */
  setze(x, y, z, gier) {
    if (this.vr) {
      if (gier !== undefined) { const d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.kamera.quaternion); this.gruppe.rotation.y = gier - Math.atan2(-d.x, -d.z); }
      const o = new THREE.Vector3(this.kamera.position.x, 0, this.kamera.position.z).applyAxisAngle(OBEN, this.gruppe.rotation.y); this.gruppe.position.set(x - o.x, y + this.versatz, z - o.z);
    } else { this.gruppe.position.set(x, y, z); if (gier !== undefined) { this.gier = gier; this.nick = 0; } this.gruppe.rotation.set(0, this.gier, 0); this.kamera.position.set(0, this.hoehe, 0); this.kamera.rotation.set(this.nick, 0, 0, 'YXZ'); }
    this.fuss.set(x, y, z); this.gruppe.updateMatrixWorld(true);
  }
  /** Augenhöhe an die eingestellte Körpergröße anpassen (Sitzen und Stehen) */
  richteAus() { const e = this.app.sp.s.einst; this.hoehe = e.groesse - 0.11; if (this.vr) { const h = this.kamera.position.y; this.versatz = h > 0.2 ? this.hoehe - h : 0; if (!e.sitzend && Math.abs(this.versatz) < 0.12) this.versatz = 0; } else this.versatz = 0; }
  dreheVR(w) { const p = this.kopf(), g = this.gruppe; g.rotation.y += w; g.updateMatrixWorld(true); const n = this.kopf(); g.position.x += p.x - n.x; g.position.z += p.z - n.z; g.updateMatrixWorld(true); }
  /** Strahl der Hand in Weltkoordinaten; am Desktop Mausstrahl */
  strahl(h, o = V(), d = V()) {
    if (h) { h.ziel.updateWorldMatrix(true, false); o.setFromMatrixPosition(h.ziel.matrixWorld); d.set(0, 0, -1).transformDirection(h.ziel.matrixWorld); }
    else { this.kamera.updateWorldMatrix(true, false); o.setFromMatrixPosition(this.kamera.matrixWorld); const m = this.app.ein.maus; if (this.app.ein.gesperrt || this.app.ein.letztes === 'gamepad') d.set(0, 0, 0.5); else d.set(m.x / innerWidth * 2 - 1, 1 - m.y / innerHeight * 2, 0.5); d.unproject(this.kamera).sub(o).normalize(); } return { o, d };
  }
  zeigeStrahl(h, laenge, punkt) { h.strahl.visible = laenge > 0; h.strahl.scale.z = Math.max(0.01, laenge); h.punkt.visible = !!punkt; if (punkt) { h.punkt.position.copy(punkt); this.gruppe.worldToLocal(h.punkt.position); } }
  pose(h, p) { if (h.p !== p) { h.p = p; h.netz.geometry = this.geo[p]; } }
  zieleTeleport(h, bodenFn, frei) {
    const { o, d } = this.strahl(h), v = d.clone().multiplyScalar(7.5), p = o.clone(), a = this.bogen.geometry.attributes.position, quer = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(0.012); let ziel = null, n = 0; const pts = [];
    for (let i = 0; i < 60; i++) { pts.push(p.clone()); const b = bodenFn(p.x, p.z, p.y + 0.3); if (p.y <= b && i > 0) { p.y = b; pts[pts.length - 1].copy(p); ziel = p.clone(); break; } p.addScaledVector(v, 0.033); v.y -= 9.81 * 0.033; }
    for (let i = 0; i < this.bogenN; i++) { const q = pts[Math.min(pts.length - 1, Math.round(i / (this.bogenN - 1) * (pts.length - 1)))]; a.setXYZ(n++, q.x - quer.x, q.y - quer.y, q.z - quer.z); a.setXYZ(n++, q.x + quer.x, q.y + quer.y, q.z + quer.z); } a.needsUpdate = true; this.bogen.visible = true;
    const ok = ziel && frei(ziel); this.marke.visible = !!ok; if (ok) { this.marke.position.copy(ziel); this.marke.position.y += 0.02; this.marke.rotation.y = this.kopfGier(); } this.teleport = ok ? ziel : null; this.bogen.material.uniforms.uFarbe.value.set(...(ok ? [1, 0.2, 0.014] : [0.6, 0.04, 0.02]));
  }
  endeTeleport() { this.bogen.visible = this.marke.visible = false; const t = this.teleport; this.teleport = null; return t; }
  /** Weiches Abdunkeln; das Versprechen erfüllt sich, wenn der Übergang fertig ist */
  verblasse(an) { this.schwarzZiel = an ? 1 : 0; this.warteBlende?.r(); return new Promise((r) => { this.warteBlende = { ziel: this.schwarzZiel, r }; }); }
  aktualisiere(dt) {
    const u = this.blende.material.uniforms, z = this.vr ? this.vignetteZiel * this.app.sp.s.einst.vignette : 0; u.uV.value += (z - u.uV.value) * Math.min(1, dt * 7); if (u.uV.value < 0.01) u.uV.value = 0; this.schwarz += Math.sign(this.schwarzZiel - this.schwarz) * Math.min(Math.abs(this.schwarzZiel - this.schwarz), dt * 3.6); u.uS.value = this.schwarz; this.blende.visible = u.uV.value > 0 || this.schwarz > 0.001; const s = this.vr ? 1 : 3; this.blende.scale.set(s * Math.max(1, this.kamera.aspect || 1), s, 1);
    if (this.warteBlende && Math.abs(this.schwarz - this.warteBlende.ziel) < 0.01) { const w = this.warteBlende; this.warteBlende = null; w.r(); } this.vignetteZiel = 0;
    if (!this.vr) { this.gruppe.rotation.set(0, this.gier, 0); this.kamera.rotation.set(this.nick, 0, this.roll, 'YXZ'); this.kamera.position.set(0, this.hoehe - this.hocke, 0); }
  }
  vibriere(s, staerke = 0.5, ms = 30) { if (!this.app.sp.s.einst.vibration) return; const a = this.hand(s)?.quelle?.gamepad?.hapticActuators?.[0]; try { a?.pulse?.(staerke, ms); } catch { /* Gerät ohne Vibration */ } const p = this.app.ein.pad?.vibrationActuator; if (!this.vr && p) p.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: staerke, weakMagnitude: staerke * 0.6 })?.catch?.(() => {}); }
}
