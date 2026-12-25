// Kern des Spiels: Grafik, Schleife, Gebiete, Betriebsarten.
import * as THREE from 'three';
import { Eingabe } from './eingabe.js';
import { Ton } from './ton.js';
import { Speicher } from './speicher.js';
import { waehleStufe, istHeadset, STUFEN } from './qualitaet.js';
import { erzeugeLader, ladeTexturen } from '../gfx/texturen.js';
import { Atmosphaere, Sonnenschatten, WETTER } from '../gfx/atmosphaere.js';
import { Gebiet, GEBIET_INFO, weltMaterialien } from '../world/gebiet.js';
import { Werkstatt } from '../world/werkstatt.js';
import { dynMaterial } from '../drone/modell.js';
import { bauMaterial, U } from '../gfx/materialien.js';
import { Zielmarken } from '../gfx/zielmarken.js';
import { Rig } from '../vr/rig.js';
import { Tafel } from '../ui/tafel.js';
import { Schirm } from '../ui/schirm.js';
import { Hud } from '../ui/hud.js';
import { hash2 } from './noise.js';

export const WERKSTATT_ORT = new THREE.Vector3(-60, 12.02, -6);
const v1 = new THREE.Vector3();

export class App {
  constructor({ leinwand, hudEbene, tafelEbene }) {
    this.leinwand = leinwand; this.sp = new Speicher(); this.sp.lade('karriere'); const e = this.sp.s.einst;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__test }); r.toneMapping = THREE.ACESFilmicToneMapping; r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.info.autoReset = false; r.shadowMap.enabled = false;
    this.szene = new THREE.Scene(); this.uhr = { t: 0, getDelta() { const n = performance.now(), d = this.t ? (n - this.t) / 1000 : 0; this.t = n; return d; } }; this.ein = new Eingabe(leinwand); this.ton = new Ton(); this.ton.stelle(e.laut, e.musik); this.tafel = new Tafel(); this.tafel.klang = (n) => this.ton.spiele(n); this.rig = new Rig(this); this.szene.add(this.rig.gruppe); this.schirm = new Schirm(this, tafelEbene); this.hud = new Hud(this, hudEbene); this.szene.add(this.hud.netz);
    this.stufeName = e.qualitaet; this.q = waehleStufe(e.qualitaet); this.wind = new THREE.Vector3(); this.umg = { kol: null, wind: this.wind, wasserY: undefined }; this.modus = null; this.pausiert = false; this.zeit = 0; this.blickpunkt = new THREE.Vector3(); this.hoerer = {}; this.bildzeit = 1 / 72; this.sparT = 0; this.sparstufe = 0; this.fps = 0; this.pauseT = 0; this.tests = null;
    this.ton.beimSprechen = (s) => { this.hud.funkText = s && e2(this).untertitel ? s : null; this.hud.neu = true; }; r.xr.addEventListener('sessionstart', () => this._vrAn()); r.xr.addEventListener('sessionend', () => this._vrAus()); addEventListener('resize', () => this.passeGroesseAn()); addEventListener('visibilitychange', () => { if (document.hidden) { this.sp.sichere(); if (!this.rig.vr) this.pause?.(); this.ton.c?.suspend?.(); } else this.ton.c?.resume?.(); }); addEventListener('pagehide', () => this.sp.sichere()); this.passeGroesseAn();
  }
  on(n, f) { (this.hoerer[n] ||= []).push(f); } melde(n, d) { for (const f of this.hoerer[n] || []) f(d); }
  passeGroesseAn() { if (this.rig?.vr) return; const r = this.renderer, q = Math.min(devicePixelRatio || 1, 2) * Math.min(1, this.q.aufloesung) * (this.sp.s.einst.schirm || 1); r.setPixelRatio(q); r.setSize(innerWidth, innerHeight, false); this.rig.kamera.aspect = innerWidth / innerHeight; this.rig.kamera.updateProjectionMatrix(); this.hud.neu = true; }
  async lade(melde) {
    const r = this.renderer; this.lader = erzeugeLader(r); await ladeTexturen(this.lader, (v) => melde(v * 0.55, 'Oberflächen laden')); const gr = Math.max(256, this.q.schatten || 256); this.schatten = new Sonnenschatten(r, gr, this.q.schattenReich || 40); this.schatten.aus();
    this.atmos = new Atmosphaere(this.q); this.szene.add(this.atmos.gruppe); this.marken = new Zielmarken(this.szene); Werkstatt.aussen = weltMaterialien(this.q.relief).bau; this.ton.texte = await fetch('./assets/sprache/texte.json').then((a) => (a.ok ? a.json() : null)).catch(() => null); melde(0.6, 'Flugplatz aufbauen'); await this.wechsleGebiet('wald', (v) => melde(0.6 + v * 0.4, 'Flugplatz aufbauen')); melde(1, 'Bereit');
  }
  // ---- Gebiete
  async wechsleGebiet(id, melde = () => {}) {
    if (this.gebiet?.def.id === id) return; this.laden = true; await this.verlasseModus(); if (this.gebiet) { this.melde('gebietWeg'); this.gebiet.entsorge(); this.gebiet = null; } if (this.werkstatt) { this.werkstatt.gruppe.removeFromParent(); this.werkstatt.gruppe.traverse((o) => o.geometry?.dispose()); this.werkstatt = null; }
    const g = await Gebiet.daten(id); melde(0.3); await new Promise((r) => setTimeout(r)); g.baueWelt(); melde(0.6); await new Promise((r) => setTimeout(r)); await g.baueGrafik(this.renderer, this.lader, this.q); this.gebiet = g; this.szene.add(g.gruppe); this.umg.kol = g.kol; this.umg.wasserY = g.def.wasserY; this.atmos.baueStrahlen(g.strahlenOrte); if (g.def.basisgebiet) this.baueWerkstatt(); const s = this.sp.s.statistik; if (!s.gebiete.includes(id)) { s.gebiete.push(id); this.sp.geaendert(); } this.melde('gebiet', g); this.spiegelNeu = 2; this.schatten.neu = true; g.veg.aktualisiere(this.blickpunkt, true); melde(1); this.laden = false;
  }
  baueWerkstatt() {
    if (this.werkstatt) { for (const k of this.werkstatt.kollider) if (k._z) this.gebiet.kol.entferne(k); this.werkstatt.gruppe.removeFromParent(); } const alt = this.werkstatt, w = this.werkstatt = new Werkstatt(this.sp.s.werkstatt); if (alt) { w.torAuf = alt.torAuf; w.torZiel = alt.torZiel; w._torStand(); w.licht = alt.licht; w.lichtZiel = alt.lichtZiel; } w.gruppe.position.copy(WERKSTATT_ORT); this.szene.add(w.gruppe); for (const k of w.kollider) { k.x += WERKSTATT_ORT.x; k.y += WERKSTATT_ORT.y; k.z += WERKSTATT_ORT.z; this.gebiet.kol.add(k); } this.schatten.neu = true; this.melde('werkstatt', w);
  }
  zeitUndWetter(stunde, wetter) { this.atmos.setze({ stunde, wetter }); this.schatten.neu = true; this.spiegelNeu = 1; }
  /** Wetter des Spieltags, wenn keine Mission es vorgibt */
  tageswetter() { const w = this.sp.s.wetterwahl; if (w && w.tag === this.sp.s.tag) return w.w; const v = Atmosphaere.vorhersage(this.sp.s.tag, 6); return v[Math.min(5, Math.floor(((this.sp.s.uhr - 6 + 24) % 24) / 4))].wetter; }
  // ---- Betriebsarten
  async verlasseModus() { const m = this.modus; this.modus = null; if (m) await m.verlasse?.(); this.marken?.aus(); this.hud.d = null; this.hud.tipp = null; this.hud.countdown = null; this.ton.stille(); }
  async setzeModus(m, blende = true) { if (blende) await this.rig.verblasse(true); await this.verlasseModus(); this.modus = m; await m.betrete?.(); this.schatten.neu = true; this.gebiet.veg.aktualisiere(this.blickpunkt, true); if (blende) await this.rig.verblasse(false); }
  oeffne(seite, d = {}) { this.tafel.oeffne(seite, d); }
  get angehalten() { return this.tafel.offen && !this.tafel.stapel[0].d.weiter; }
  // ---- VR
  async starteVR() { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'].slice(0, 2) }); const r = this.renderer; r.xr.setFramebufferScaleFactor(this.q.aufloesung); await r.xr.setSession(s); try { r.xr.setFoveation(this.q.foveation); } catch { /* nicht unterstützt */ } s.updateTargetFrameRate?.(72)?.catch?.(() => {}); }
  _vrAn() { this.rig.vr = true; this.ein.frei(); this.vrStart = 6; this.rig.gruppe.rotation.set(0, this.rig.gier, 0); this.hud.neu = true; this.melde('vr', true); }
  _vrAus() { this.rig.vr = false; this.rig.versatz = 0; this.passeGroesseAn(); this.rig.richteAus(); this.rig.setze(this.rig.fuss.x, this.rig.fuss.y, this.rig.fuss.z, this.rig.gier); for (const h of this.rig.haende) { h.strahl.visible = h.punkt.visible = false; } this.melde('vr', false); this.sp.sichere(); this.pause?.(); }
  // ---- Schleife
  starte() { this.renderer.setAnimationLoop(() => { if (this.steht) return; try { this.bild(); } catch (e) { if (this.letzterFehler !== e.message) { this.letzterFehler = e.message; console.error(e); (window.__fehler ||= []).push(e.stack || e.message); } } }); }
  /** Zeitraffer für automatische Prüfungen: rechnet Sekunden der Spiellogik ohne Bildausgabe */
  async vor(sek, dt = 1 / 30, je) { this.steht = true; this.ohneBild = true; const alt = this.festDt; this.festDt = dt; const n = Math.ceil(sek / dt); for (let i = 0; i < n; i++) { if (je && je(i) === false) break; this.bild(); await (i % 12 === 11 ? new Promise((r) => setTimeout(r)) : null); } this.festDt = alt; this.ohneBild = false; }
  zeig() { this.festDt = 1 / 60; this.bild(); this.festDt = 0; }
  bild() {
    const echt = this.uhr.getDelta(), roh = Math.min(0.1, echt), dt = this.festDt || roh; this.zeit += dt; this.bildzeit += (roh - this.bildzeit) * 0.05; this._sparen(Math.min(1, echt)); if (!this.modus && !this.gebiet) return; this.ein.aktualisiere(this.rig.quellen()); const sperre = this.laden || !this.modus;
    if (this.rig.vr && this.vrStart > 0 && --this.vrStart === 0) { const f = this.rig.fuss; this.rig.richteAus(); this.rig.setze(f.x, f.y, f.z, this.rig.gier); }
    if (!sperre) { const war = this.tafel.offen; this.schirm.aktualisiere(dt); if (war && !this.tafel.offen) this.ein.schluckeAlles(); const halt = this.angehalten; if (!this.tafel.offen && this.ein.kante('menue') && !this.modus.eigenesMenue) this.pause(); if (halt !== this.haltAlt) { this.haltAlt = halt; this.ton.pause(halt); } if (!halt) { this.sp.aktualisiere(dt); this.modus.aktualisiere(dt); this._erinnerung(dt); } else this.modus?.imMenue?.(dt); if (this.modus) this.modus.immer?.(dt); }
    this.welt(dt); this.hud.aktualisiere(dt); this.schirm.zeichne(dt); if (!this.ohneBild) this.zeichne(); this.ein.ende();
  }
  _erinnerung(dt) { const m = this.sp.s.einst.pause; this.pauseT += dt; if (m && this.pauseT > m * 60) { this.pauseT = 0; this.melde('pausenzeit', m); } }
  welt(dt) {
    const g = this.gebiet; this.rig.aktualisiere(dt); if (!g) return; const p = this.rig.kopf(this.blickpunkt); if (this.modusOrt) p.copy(this.modusOrt); const halt = this.angehalten, d = halt ? 0 : dt * (this.tempo ?? 1); this.innen = this.werkstatt && this.werkstatt.innenBei(p.x - WERKSTATT_ORT.x, p.z - WERKSTATT_ORT.z) && p.y < 21 ? 1 : (g.loecher.some((l) => p.y < l.y - 0.6 && p.z < l.offen.z + l.offen.hz && l.kammer.some((q) => Math.abs(p.x - q.x) < q.hx + 0.3 && p.z > q.z - q.hz)) ? 2 : 0); this.atmos.ueberdacht = this.innen || (g.def.basisgebiet && this.basisbau?.innenBei(p)) ? 1 : 0; this.atmos.aktualisiere(d, this.rig.kamera); this.atmos.windAn(p, Math.max(2, p.y - g.h(p.x, p.z)), this.wind);
    g.aktualisiere(d, p, this.wind); this.werkstatt?.aktualisiere(dt); this.melde('welt', d); const D = dynMaterial().uniforms; const nahL = this.dynOrt || p; const drin = this.werkstatt?.innenBei(nahL.x - WERKSTATT_ORT.x, nahL.z - WERKSTATT_ORT.z) && nahL.y < 21; D.uDynSonne.value = drin || this.innen === 2 ? 0 : 1; if (drin) this.werkstatt.dynLicht(D.uDynLampe.value); else if (this.innen === 2) D.uDynLampe.value.set(0.9, 0.78, 0.55); else D.uDynLampe.value.set(0, 0, 0);
    if (this.ohneBild) void 0; else if (this.q.schatten && !this.innen && this.schattenAn !== false) { const b = this.rig.blick(v1).setY(0).normalize().multiplyScalar(this.schatten.reich * 0.55).add(p); b.y = g.h(b.x, b.z); this.schatten.aktualisiere(this.szene, b, this.q.schattenLive); } else this.schatten.aus();
    const w = this.atmos.w, wy = g.def.wasserY; this.ton.welt(dt, { wind: Math.min(1, this.wind.length() / 12 + (this.fahrtwind || 0)), regen: w.regen, wasser: wy !== undefined ? Math.max(0, 1 - Math.abs(p.y - wy) / 26) * (g.d.hoehe(p.x, p.z) < wy + 4 ? 1 : 0.15) * (g.def.rausch || 0.6) : 0, innen: this.innen ? 1 : 0, tag: 1 - U.uNacht.value, wald: g.def.vogel ?? 1 }); if (!this.ohneBild) this._spiegel(p);
  }
  /** Umgebungsspiegelung für Wasser: kleine Würfelkarte, nur bei Ortswechsel neu */
  _spiegel(p) {
    const g = this.gebiet; if (!g.wasser || !this.q.spiegel) return; if (!this.wuerfel) { this.wuerfelZiel = new THREE.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.wuerfel = new THREE.CubeCamera(1, 2400, this.wuerfelZiel); this.szene.add(this.wuerfel); this.wPos = new THREE.Vector3(1e9, 0, 0); } const wy = g.def.wasserY, neu = this.spiegelNeu > 0 || Math.hypot(p.x - this.wPos.x, p.z - this.wPos.z) > 70; if (!neu || this.renderer.xr.isPresenting && this.modus?.id === 'rennen') return; if (this.spiegelNeu) this.spiegelNeu--; this.wPos.copy(p); this.wuerfel.position.set(p.x, wy + 3, p.z); g.wasser.visible = false; const L = [this.rig.gruppe, this.marken.g, this.hud.netz, this.schirm.netz].map((o) => [o, o.visible]); for (const [o] of L) o.visible = false; const r = this.renderer, xr = r.xr.enabled, tm = r.toneMapping, z = r.getRenderTarget(); r.xr.enabled = false; r.toneMapping = THREE.NoToneMapping; this.wuerfel.update(r, this.szene); r.xr.enabled = xr; r.toneMapping = tm; r.setRenderTarget(z); for (const [o, v] of L) o.visible = v; g.wasser.visible = true; g.wasser.material.uniforms.uSpiegel.value = this.wuerfelZiel.texture; g.wasser.material.uniforms.uSpiegelAn.value = 1;
  }
  zeichne() { const r = this.renderer; r.info.reset(); this.modus?.vorBild?.(r); const weg = this.modusOrt ? [this.gebiet.gruppe, this.atmos.gruppe, this.marken.g, this.werkstatt?.gruppe].filter(Boolean).map((o) => [o, o.visible]) : []; for (const [o] of weg) o.visible = false; r.render(this.szene, this.rig.kamera); for (const [o, v] of weg) o.visible = v; this.info = { calls: r.info.render.calls, tris: r.info.render.triangles }; }
  /** Stufe „Automatisch“ in VR: Fällt die Bildrate länger unter 62 Bilder, nimmt das Spiel schrittweise Aufwand heraus. */
  _sparen(dt) {
    if (this.stufeName !== 'auto' || !this.rig.vr || this.laden || document.hidden || this.sparstufe >= 2) return; this.sparT = Math.max(0, this.sparT + (this.bildzeit > 1 / 62 ? dt : -dt * 0.5)); if (this.sparT < 5) return; this.sparT = 0; this.sparstufe++; const q = this.sparstufe === 1 ? { ...this.q, schatten: 0, foveation: 1, spiegel: false } : { ...STUFEN.niedrig }; this.q = q; this.gebiet.q = q; this.schatten.aus(); this.renderer.xr.setFoveation?.(q.foveation);
  }
  setzeQualitaet(n) { this.stufeName = n; this.sparstufe = 0; this.sparT = 0; this.sp.s.einst.qualitaet = n; this.sp.geaendert(); this.q = waehleStufe(n); if (this.gebiet) this.gebiet.q = this.q; if (!this.q.schatten) this.schatten.aus(); this.schatten.reich = this.q.schattenReich || 40; this.passeGroesseAn(); this.renderer.xr.setFoveation?.(this.q.foveation); }
}
const e2 = (a) => a.sp.s.einst;
export { STUFEN, istHeadset, WETTER, GEBIET_INFO, bauMaterial, hash2 };
