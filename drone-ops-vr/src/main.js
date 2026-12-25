import './stil.css';
import { App, istHeadset } from './core/app.js';
import { Spiel } from './core/spiel.js';
import { Titel } from './modi/titel.js';
import { Speicher } from './core/speicher.js';
import { erweitere } from './erweiterungen.js';

const $ = (id) => document.getElementById(id);
function standtext() { const p = new Speicher(); return p.lade('karriere') ? `Level ${p.level}, ${p.rang}, Tag ${p.s.tag}` : 'Neu beginnen'; }
async function los() {
  $('stand').textContent = standtext(); const c = document.createElement('canvas'); if (!c.getContext('webgl2')) { $('laden').hidden = true; $('hinweis').textContent = 'Dieser Browser unterstützt kein WebGL 2. Bitte nimm eine aktuelle Version von Chrome, Edge, Firefox oder Safari.'; return; }
  await Promise.all(['400 20px B612', '700 20px B612', '400 20px "B612 Mono"', '700 20px "B612 Mono"'].map((f) => document.fonts.load(f, 'DroneÄöüß0'))).catch(() => {});
  const app = new App({ leinwand: $('bild'), hudEbene: $('hud'), tafelEbene: $('menue') }); window.app = app; const spiel = new Spiel(app); erweitere(app); app.starte();
  await app.lade((v, t) => { $('balken').style.width = `${Math.round(v * 100)}%`; $('ladetext').textContent = t; });
  const vrDa = await (navigator.xr?.isSessionSupported?.('immersive-vr') ?? Promise.resolve(false)).catch(() => false); const zeige = async () => { spiel.titel = true; document.body.classList.add('start'); $('stand').textContent = standtext(); $('hinweis').textContent = vrDa ? '' : istHeadset() ? 'Bitte öffne die Seite im Meta Quest Browser über https.' : 'Für VR öffne diese Adresse im Browser der Meta Quest.'; await app.wechsleGebiet('wald'); await app.setzeModus(new Titel(app)); }; $('vr').hidden = !vrDa; if (!vrDa) $('schirm').className = 'haupt'; await zeige(); app.on('startseite', zeige); $('laden').hidden = true; $('knoepfe').hidden = false; app.bereit = true;
  const beginne = async (vr) => { if (spiel.startet) return; spiel.startet = true; const platz = document.querySelector('input[name=platz]:checked').value; app.ton.starte(); try { if (app.sp.platz !== platz || !app.sp.gibt(platz)) { if (!app.sp.lade(platz)) app.sp.neu(platz); } if (vr) await app.starteVR(); document.body.classList.remove('start'); spiel.titel = false; spiel.uebernehme(); if (!app.sp.s.introGesehen) await spiel.intro(); else await spiel.zurWerkstatt(); } catch (e) { document.body.classList.add('start'); spiel.titel = true; $('hinweis').textContent = vr ? 'VR konnte nicht gestartet werden. Setz das Headset auf und versuch es noch einmal.' : 'Der Start hat nicht geklappt: ' + e.message; console.error(e); } finally { spiel.startet = false; } };
  $('vr').onclick = () => beginne(true); $('schirm').onclick = () => beginne(false);
}
los().catch((e) => { console.error(e); (window.__fehler ||= []).push(e.stack); $('ladetext').textContent = 'Laden fehlgeschlagen. Bitte lade die Seite neu. ' + e.message; });
