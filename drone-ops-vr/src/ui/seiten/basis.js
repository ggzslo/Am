// Gemeinsame Hilfen der Menüseiten.
import * as THREE from 'three';
import { Drohnenmodell, dynMaterial } from '../../drone/modell.js';
import { U } from '../../gfx/materialien.js';
export { S, schrift, fmtZeit, fmtGeld, fmtDauer } from '../tafel.js';
export let A = null;
export const setzeApp = (a) => { A = a; };
export const T = () => A.tafel;
export const ko = (v, n = 1) => v.toFixed(n).replace('.', ',');
export const MED = { bronze: ['Bronze', '#b0713d'], silber: ['Silber', '#c4c8cb'], gold: ['Gold', '#e8b83a'] };

// Standbild einer Drohne für Karten und Konfiguration
const bilder = new Map(); let ziel = null, szene, kamera;
export function drohnenbild(d, b = 560, h = 360, winkel = 0.7) { return modellbild([d.klasse, d.teile, d.farben, d.muster, d.druck, d.druckfarbe], () => { const m = new Drohnenmodell(d); m.animiere(0, { leistung: 0, an: false, zeit: 0 }); return [m, (m.K?.radius || 0.34) * 1.35, 0]; }, b, h, winkel); }
/** Bild eines beliebigen Modells: bau() liefert [Modell mit gruppe und entsorge(), Radius, Mittelhöhe] */
export function modellbild(schluessel, bau, b = 560, h = 360, winkel = 0.7) {
  const k = JSON.stringify([schluessel, b, h, winkel]); if (bilder.has(k)) return bilder.get(k); if (bilder.size > 40) bilder.delete(bilder.keys().next().value);
  const r = A.renderer; if (!ziel || ziel.width !== b * 2 || ziel.height !== h * 2) { ziel?.dispose(); ziel = new THREE.WebGLRenderTarget(b * 2, h * 2, { samples: 0 }); } szene ||= new THREE.Scene(); kamera ||= new THREE.PerspectiveCamera(26, 1, 0.05, 200); const [m, R, my] = bau(); szene.add(m.gruppe); kamera.aspect = b / h; const D = Math.max(R / Math.tan(0.227), R * h / b / Math.tan(0.227) * 1.3) * (b / h < 1.5 ? 1.25 : 0.86); kamera.position.set(Math.sin(winkel) * D * 0.9, my + D * (my ? 0.26 : 0.42), -Math.cos(winkel) * D * 0.9); kamera.lookAt(0, my, 0); kamera.updateProjectionMatrix();
  const u = dynMaterial().uniforms, alt = [u.uDynLampe.value.clone(), u.uDynSonne.value, r.getRenderTarget(), r.xr.enabled, r.toneMapping, r.getClearAlpha(), r.getClearColor(new THREE.Color())], welt = { s: U.uSonnenfarbe.value.clone(), r: U.uSonne.value.clone(), u: U.uUmgebung.value.clone(), b: U.uBodenlicht.value.clone(), nb: U.uNebel.value, nt: U.uNebelTief.value, sc: U.uSchnee?.value, n: U.uNass?.value };
  u.uDynLampe.value.set(0.12, 0.12, 0.13); u.uDynSonne.value = 1; U.uSonnenfarbe.value.set(1.25, 1.15, 1.02); U.uSonne.value.set(Math.sin(winkel + 0.7) * 0.7, 0.75, -Math.cos(winkel + 0.7) * 0.7).normalize(); U.uUmgebung.value.set(0.3, 0.33, 0.37); U.uBodenlicht.value.set(0.17, 0.16, 0.15); U.uNebel.value = 0; U.uNebelTief.value = 0; if (U.uSchnee) U.uSchnee.value = 0; if (U.uNass) U.uNass.value = 0; const sa = U.uSchattenAn?.value; if (U.uSchattenAn) U.uSchattenAn.value = 0;
  r.xr.enabled = false; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(ziel); r.setClearColor(0, 0); r.clear(); r.render(szene, kamera); const B = b * 2, H = h * 2, px = new Uint8Array(B * H * 4); r.readRenderTargetPixels(ziel, 0, 0, B, H, px);
  r.setRenderTarget(alt[2]); r.xr.enabled = alt[3]; r.toneMapping = alt[4]; r.setClearColor(alt[6], alt[5]); u.uDynLampe.value.copy(alt[0]); u.uDynSonne.value = alt[1]; U.uSonnenfarbe.value.copy(welt.s); U.uSonne.value.copy(welt.r); U.uUmgebung.value.copy(welt.u); U.uBodenlicht.value.copy(welt.b); U.uNebel.value = welt.nb; U.uNebelTief.value = welt.nt; if (U.uSchnee) U.uSchnee.value = welt.sc; if (U.uNass) U.uNass.value = welt.n; if (U.uSchattenAn) U.uSchattenAn.value = sa; m.entsorge();
  const c = document.createElement('canvas'); c.width = B; c.height = H; const g = c.getContext('2d'), I = g.createImageData(B, H); const f = drohnenbild.f ||= Uint8Array.from({ length: 256 }, (_, i) => { const x = i / 255 * 1.15; const t = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); return Math.round(255 * Math.min(1, Math.pow(t, 1 / 2.2))); }); for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { const q = ((H - 1 - y) * B + x) * 4, z = (y * B + x) * 4; I.data[z] = f[px[q]]; I.data[z + 1] = f[px[q + 1]]; I.data[z + 2] = f[px[q + 2]]; I.data[z + 3] = px[q + 3] ? 255 : 0; } g.putImageData(I, 0, 0); bilder.set(k, c); return c;
}
/** Zeichnet das Drohnenbild in einen Rahmen */
export function zeigeDrohne(ui, d, x, y, b, h, winkel, rand = 0) { ui.flaeche(x, y, b, h, { farbe: '#22272a' }); const g = ui.g, v = g.createLinearGradient?.(0, y, 0, y + h); if (v?.addColorStop) { v.addColorStop(0, 'rgba(124,133,87,.10)'); v.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = v; g.fillRect(x, y, b, h); } try { g.drawImage(d.gruppenbild ? d.gruppenbild(Math.round(b - rand * 2), Math.round(h), winkel) : drohnenbild(d, Math.round(b), Math.round(h), winkel), x + rand * 2, y, b - rand * 2, h); } catch (e) { console.warn('Drohnenbild', e.message); } }
/** Rückfrage */
export function frage(titel, text, ja, fn, nein = 'Abbrechen') { T().dazu((ui) => { ui.grund(titel, { zurueck: false }); ui.text(52, 210, text, { g: 27, b: 1100 }); ui.knopf(52, 660, 420, 84, nein, () => ui.zurueck()); ui.knopf(808, 660, 420, 84, ja, () => { ui.zurueck(); fn(); }, { primaer: true }); }); }
export function hinweis(text, art = 'info') { A.hud.meldung(text, art); const s = T().seite; if (s) { s.d.hinweis = { text, art, bis: performance.now() + 4000 }; T().male(); } }
export function hinweiszeile(ui, d) { if (d.hinweis && d.hinweis.bis > performance.now()) { const f = { gut: '#7fb069', warn: '#e8b83a', schlecht: '#d9523b' }[d.hinweis.art] || '#a9b0b3'; ui.text(52, 784, d.hinweis.text, { g: 21, fett: true, farbe: f, max: 1170 }); } }
const TASTEN = ['1234567890', 'QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNMß- '];
/** Eingabe eines kurzen Namens, am Desktop auch mit der echten Tastatur */
export function tastatur(titel, wert, fn, max = 18) {
  const d = { w: wert, gross: !wert }; const setze = (z) => { if (d.w.length < max) d.w += d.gross ? z : z.toLowerCase(); d.gross = z === ' ' || z === '-'; T().male(); }, weg = () => { d.w = d.w.slice(0, -1); d.gross = !d.w; T().male(); }, fertig = () => { const w = d.w.trim(); if (!w) return; T().zurueck(); fn(w); };
  A.ein.text = (e) => { if (e.key === 'Backspace') { weg(); return true; } if (e.key === 'Enter') { fertig(); return true; } if (e.key.length === 1 && /[\p{L}\p{N} \-]/u.test(e.key) && !e.ctrlKey && !e.metaKey) { if (d.w.length < max) d.w += e.key; T().male(); return true; } return false; }; d.beimSchliessen = () => { A.ein.text = null; };
  T().dazu((ui, q) => { ui.grund(titel); ui.flaeche(52, 160, 1176, 92, { rand: S0.orange }); ui.text(80, 222, q.w + '|', { g: 46, fett: true }); TASTEN.forEach((z, r) => [...z].forEach((t, i) => { const n = z.length, w = 98, x0 = 640 - (n * 106 - 8) / 2; ui.knopf(x0 + i * 106, 290 + r * 88, w, 78, t === ' ' ? 'Leer' : q.gross ? t : t.toLowerCase(), () => setze(t), { klein: t === ' ', g: t === ' ' ? 21 : 30 }); })); ui.knopf(52, 670, 260, 74, q.gross ? 'Kleinbuchstaben' : 'Großbuchstaben', () => { q.gross = !q.gross; }, { klein: true }); ui.knopf(328, 670, 260, 74, 'Löschen', weg); ui.knopf(868, 670, 360, 74, 'Übernehmen', fertig, { primaer: true, aus: !q.w.trim() }); }, d);
}
import { S as S0 } from '../tafel.js';
