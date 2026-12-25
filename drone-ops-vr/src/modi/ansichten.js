// Bordkamerabild, virtuelle Fernbedienung und Leitstand mit fester Leinwand.
import * as THREE from 'three';
import { Kit } from '../gfx/kit.js';
import { dynMaterial } from '../drone/modell.js';
import { bauMaterial, U } from '../gfx/materialien.js';
import { F } from '../world/bauteile.js';

const bildMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, uR: { value: 0.05 }, uZeit: U.uZeit }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: `uniform sampler2D t; uniform float uR,uZeit; varying vec2 u;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uZeit*7.0)*43758.5453);} void main(){ vec2 q=u; q.x+=(h(vec2(floor(u.y*220.0),1.0))-0.5)*uR*0.012; vec3 c=texture2D(t,q).rgb; c+= (h(floor(u*vec2(420.0,240.0)))-0.5)*uR*0.5*(c+0.12); c*=0.94+0.06*sin(u.y*720.0); vec2 v=u-0.5; c*=1.0-dot(v,v)*0.55; gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });

/** Zweites Bild aus Sicht der Drohne in eine Textur */
export class Kamerabild {
  constructor(app) { this.app = app; this.kamera = new THREE.PerspectiveCamera(78, 16 / 9, 0.12, 2200); this.ziel = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 2 }); bildMat.uniforms.t.value = this.ziel.texture; this.n = 0; }
  zeichne(r, flug) {
    const gross = flug.ansicht === 'leinwand', B = gross ? 1280 : 512; if (this.ziel.width !== B) this.ziel.setSize(B, B * 9 / 16); if (!gross && this.n++ % 3) return; bildMat.uniforms.uR.value = flug.w.rausch; const a = this.app, weg = [a.rig.gruppe, a.hud.netz, a.schirm.netz, flug.modell.gruppe, flug.leitstand?.gruppe].filter(Boolean).map((o) => [o, o.visible]); for (const [o] of weg) o.visible = false; const xr = r.xr.enabled, z = r.getRenderTarget(); r.xr.enabled = false; this.kamera.updateMatrixWorld(); r.setRenderTarget(this.ziel); r.clear(); r.render(a.szene, this.kamera); r.setRenderTarget(z); r.xr.enabled = xr; for (const [o, v] of weg) o.visible = v;
  }
  entsorge() { this.ziel.dispose(); }
}

export function baueFernbedienung(app) {
  const k = new Kit(), SW = 0x24272a; k.box('gummi', 0.3, 0.045, 0.17, 0, -0.03, 0.03, { farbe: SW }); for (const s of [-1, 1]) { k.kugel('gummi', 0.05, s * 0.135, -0.015, 0.07, { sk: [0.8, 0.8, 1.6], farbe: SW }); k.zyl('stahl', 0.026, 0.03, 0.012, s * 0.095, 0.014, 0.05, { farbe: 0x4a4f52, seg: 16 }); } k.box('lack', 0.27, 0.165, 0.014, 0, 0.03, -0.075, { farbe: SW, rx: -0.5 }); k.box('glatt', 0.02, 0.006, 0.01, 0, 0.018, 0.09, { farbe: 0xff7a1f, glut: 100 }); for (const s of [-1, 1]) k.rohr('gummi', [[s * 0.12, 0.02, -0.07], [s * 0.14, 0.14, -0.1]], 0.006, { farbe: SW, seg: 6 });
  const g = new THREE.Group(); g.add(k.baue(dynMaterial(), 'Fernbedienung')); const stick = () => { const q = new Kit(); q.zyl('stahl', 0.006, 0.005, 0.032, 0, 0, 0, { farbe: F.alu, seg: 8 }); q.zyl('gummi', 0.012, 0.01, 0.008, 0, 0.032, 0, { farbe: 0xe2661c, seg: 10 }); return q.baue(dynMaterial(), 'Knüppel'); }; const l = stick(), r = stick(); l.position.set(-0.095, 0.022, 0.05); r.position.set(0.095, 0.022, 0.05); g.add(l, r); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.1406), bildMat); s.position.set(0, 0.111, -0.108); s.rotation.x = -0.5; s.position.z += 0.0; g.add(s); s.name = 'Senderbild';
  // Bildschirm sitzt bündig vor dem Rahmen
  const m = new THREE.Matrix4().makeRotationX(-0.5).setPosition(0, 0.03, -0.075), p = new THREE.Vector3(0, 0.0825, 0.0082).applyMatrix4(m); s.position.copy(p); g.visible = false; g.name = 'Sender'; app.rig.gruppe.add(g);
  return { gruppe: g, einblenden() { g.visible = true; }, ausblenden() { g.visible = false; }, aktualisiere(e) { l.rotation.set(-e.schub * 0.45, 0, -e.gier * 0.45); r.rotation.set(-e.nick * 0.45, 0, -e.roll * 0.45); const v = app.rig.vr; if (v) { const h = app.rig.hoehe - app.rig.versatz; g.position.set(0, h - 0.4, -0.36); g.rotation.set(0.5, 0, 0); } else { g.position.set(0, app.rig.hoehe, 0); const n = app.rig.nick; g.position.y += -0.135 * Math.cos(n) + 0.44 * Math.sin(n); g.position.z = -0.44 * Math.cos(n) - 0.135 * Math.sin(n); g.rotation.set(n + 0.35, 0, 0); } } };
}

export function baueLeitstand(app) {
  const X = 0, Y = 1200, Z = 0, k = new Kit(), L = [0, 1, 2, 3].map(() => new THREE.Vector3()); L[0].set(1, 0.72, 0.42); L[1].set(0.35, 0.42, 0.5); k.vorgabe = { sonne: 0 }; const AN = 0x2f3437; k.box('estrich', 7, 0.1, 7, 0, -0.1, 0, { teile: 0.7, farbe: 0x5f6568 }); k.box('putz', 7, 0.1, 7, 0, 3.1, 0, { teile: 0.7, farbe: 0x3a3f42 }); k.box('putz', 7, 3.2, 0.1, 0, 0, -3.5, { teile: 0.7, farbe: AN }); k.box('putz', 7, 3.2, 0.1, 0, 0, 3.5, { teile: 0.7, farbe: AN }); for (const s of [-1, 1]) k.box('bretter', 0.1, 3.2, 7, s * 3.5, 0, 0, { teile: 0.7, farbe: 0x7a6248 });
  k.box('lack', 4.4, 2.56, 0.1, 0, 0.45, -3.38, { farbe: 0x111314, teile: 0.6 }); k.box('stahl', 3, 0.78, 0.7, 0, 0, -1.35, { farbe: AN, teile: 0.4 }); k.box('lack', 3.1, 0.05, 0.8, 0, 0.78, -1.33, { farbe: 0x1f2325, teile: 0.4 }); for (let i = 0; i < 16; i++) k.box('glatt', 0.05, 0.02, 0.04, -1.2 + i * 0.16, 0.83, -1.5, { farbe: [0xff7a1f, 0xece7db, 0x7fb069][i % 3], glut: 40 }); for (const s of [-1, 1]) { k.box('glatt', 0.05, 2.4, 0.03, s * 2.35, 0.5, -3.4, { farbe: 0xffb27a, lampe: [0, 2.6] }); k.box('stahl', 0.7, 1.9, 0.5, s * 2.95, 0, -2.6, { farbe: 0x24272a, teile: 0.5 }); for (let i = 0; i < 9; i++) k.box('glatt', 0.03, 0.015, 0.01, s * 2.95 - 0.2 + (i % 5) * 0.1, 0.5 + Math.floor(i / 5) * 0.5, -2.34, { farbe: i % 3 ? 0x7fb069 : 0xff7a1f, glut: 90 }); }
  k.backe([{ x: -2.3, y: 1.7, z: -3.2, g: 0, s: 1.6, r: 6 }, { x: 2.3, y: 1.7, z: -3.2, g: 0, s: 1.6, r: 6 }, { x: 0, y: 1.6, z: -2.6, g: 1, s: 1.8, r: 7 }, { x: 0, y: 2.8, z: 1, g: 0, s: 1.1, r: 6 }]); const g = new THREE.Group(); g.add(k.baue(bauMaterial({ lampen: L }), 'Leitstand')); const s = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.3625), bildMat); s.position.set(0, 1.73, -3.31); g.add(s); g.position.set(X, Y, Z); g.name = 'Leitstand'; app.szene.add(g); g.visible = false; 
  return { gruppe: g, einblenden() { g.visible = true; app.rig.setze(X, Y, Z + 0.35, 0); app.rig.nick = 0; app.rig.roll = 0; }, ausblenden() { g.visible = false; }, aktualisiere() { if (!app.rig.vr) { app.rig.gier = 0; app.rig.nick = 0.06; app.rig.gruppe.position.set(X, Y, Z - 0.2); app.rig.roll = 0; } } };
}
