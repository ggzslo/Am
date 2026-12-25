// Zeichenfläche für alle Menüs. Dieselbe Tafel erscheint am Desktop als Bildschirm-
// ebene und in VR als Panel im Raum. Jede Seite ist eine Funktion (ui) => void,
// die bei Änderungen neu gezeichnet wird; Bedienelemente melden ihre Trefferfläche an.
import { S, schrift } from './stil.js';

const canvas = (b, h) => { if (typeof document === 'undefined') return { width: b, height: h, getContext: () => stummerKontext() }; const c = document.createElement('canvas'); c.width = b; c.height = h; return c; };
function stummerKontext() { const f = () => ({ addColorStop() {}, width: 10 }); return new Proxy({}, { get: (_, k) => (k === 'measureText' ? (t) => ({ width: String(t).length * 9 }) : f), set: () => true }); }

export class Tafel {
  constructor(b = 1280, h = 800) { this.b = b; this.h = h; this.c = canvas(b, h); this.g = this.c.getContext('2d'); this.stapel = []; this.treffer = []; this.fokus = -1; this.zeiger = null; this.version = 0; this.neu = true; this.takt = 0; this.gezogen = null; this.klang = () => {}; }
  get seite() { return this.stapel[this.stapel.length - 1]; }
  get offen() { return this.stapel.length > 0; }
  oeffne(seite, daten = {}) { this.stapel = []; this.dazu(seite, daten); }
  dazu(seite, daten = {}) { this.stapel.push({ seite, d: daten }); this.fokus = -1; this.neu = true; }
  zurueck() { const s = this.stapel.pop(); s?.d.beimSchliessen?.(); this.fokus = -1; this.neu = true; if (!this.stapel.length) this.beimLeeren?.(); }
  schliesse() { while (this.stapel.length) { const s = this.stapel.pop(); s.d.beimSchliessen?.(); } this.neu = true; this.fokus = -1; }
  male() { this.neu = true; }
  /** Neu zeichnen, falls nötig; liefert true bei Änderung */
  aktualisiere(dt) { const s = this.seite; if (!s) return false; this.takt += dt; if (s.d.live && this.takt > (s.d.live === true ? 0.25 : s.d.live)) this.neu = true; if (!this.neu) return false; this.takt = 0; this.neu = false; this._zeichne(); this.version++; return true; }
  _zeichne() { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.b, this.h); this.treffer = []; this.seite.seite(this, this.seite.d); if (this.fokus >= this.treffer.length) this.fokus = -1; if (this.fokus >= 0) { const t = this.treffer[this.fokus]; g.strokeStyle = S.papier; g.lineWidth = 4; this._rund(t.x - 5, t.y - 5, t.b + 10, t.h + 10, 9); g.stroke(); } }
  _rund(x, y, b, h, r = 6) { const g = this.g; g.beginPath(); g.roundRect ? g.roundRect(x, y, b, h, r) : g.rect(x, y, b, h); }
  // ---- Zeiger (Pixelkoordinaten der Tafel)
  trefferBei(x, y) { for (let i = this.treffer.length - 1; i >= 0; i--) { const t = this.treffer[i]; if (x >= t.x && x <= t.x + t.b && y >= t.y && y <= t.y + t.h) return t; } return null; }
  druecke(x, y) { const t = this.trefferBei(x, y); if (!t) return false; if (t.zieh) { this.gezogen = t; t.zieh((x - t.x) / t.b, true); this.male(); return true; } if (t.aus) { this.klang('nein'); return true; } this.klang('klick'); t.fn(); this.male(); return true; }
  ziehe(x) { if (this.gezogen) { const t = this.gezogen; t.zieh(Math.max(0, Math.min(1, (x - t.x) / t.b)), false); this.male(); } }
  lasse() { this.gezogen = null; }
  // ---- Tastatur und Gamepad: räumlicher Fokus
  bewegeFokus(dx, dy) { const T = this.treffer; if (!T.length) return; if (this.fokus < 0) { this.fokus = Math.max(0, T.findIndex((t) => t.primaer)); this.male(); return; } const a = T[this.fokus], ax = a.x + a.b / 2, ay = a.y + a.h / 2; let best = -1, bw = 1e9; T.forEach((t, i) => { if (i === this.fokus) return; const x = t.x + t.b / 2 - ax, y = t.y + t.h / 2 - ay, l = x * dx + y * dy; if (l < 4) return; const q = Math.abs(x * dy) + Math.abs(y * dx); const w = l + q * 2.4; if (w < bw) { bw = w; best = i; } }); if (best >= 0) { this.fokus = best; this.klang('tick'); this.male(); } }
  waehleFokus() { const t = this.treffer[this.fokus]; if (!t) return this.bewegeFokus(0, 1); if (t.zieh) return; if (t.aus) { this.klang('nein'); return; } this.klang('klick'); t.fn(); this.male(); }
  schiebeFokus(d) { const t = this.treffer[this.fokus]; if (t?.schritt) { t.schritt(d); this.male(); return true; } return false; }
  // ---- Bausteine
  grund(titel, o = {}) {
    const g = this.g, B = this.b, H = this.h; this._rund(0, 0, B, H, 18); g.fillStyle = S.grund; g.fill(); g.lineWidth = 3; g.strokeStyle = S.linie; this._rund(1.5, 1.5, B - 3, H - 3, 17); g.stroke();
    for (const [x, y] of [[22, 22], [B - 22, 22], [22, H - 22], [B - 22, H - 22]]) { g.fillStyle = '#4b5356'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.strokeStyle = '#121516'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 5, y - 3); g.lineTo(x + 5, y + 3); g.stroke(); }
    if (titel) { this.text(52, 74, titel, { g: 40, fett: true }); if (o.unter) this.text(52, 108, o.unter, { g: 21, farbe: S.leise }); }
    if (o.status) this.text(B - (o.zurueck === false ? 52 : 200), 70, o.status, { g: 23, mono: true, a: 'right', farbe: S.alu });
    if (o.zurueck !== false) this.knopf(B - 176, 36, 124, 52, o.zurueckText || 'Zurück', o.zurueck || (() => this.zurueck()), { klein: true });
    if (titel) { g.fillStyle = S.linie; g.fillRect(52, 124, B - 104, 2); }
  }
  text(x, y, t, o = {}) {
    const g = this.g; g.font = schrift(o.g || 24, o.fett, o.mono); g.fillStyle = o.farbe || S.papier; g.textAlign = o.a || 'left'; g.textBaseline = 'alphabetic'; t = String(t);
    if (!o.b) { let s = o.g || 24; if (o.max) while (g.measureText(t).width > o.max && s > 11) { s -= 1; g.font = schrift(s, o.fett, o.mono); } g.fillText(t, x, y); return y; }
    const zh = (o.g || 24) * (o.zh || 1.38); let yy = y, n = 0; for (const abs of t.split('\n')) { let z = ''; for (const w of abs.split(' ')) { const v = z ? z + ' ' + w : w; if (g.measureText(v).width > o.b && z) { if (o.zeilen && ++n >= o.zeilen) { g.fillText(z + ' …', x, yy); return yy; } g.fillText(z, x, yy); yy += zh; z = w; } else z = v; } g.fillText(z, x, yy); yy += zh; n++; } return yy;
  }
  flaeche(x, y, b, h, o = {}) { const g = this.g; this._rund(x, y, b, h, o.r ?? 8); g.fillStyle = o.farbe || S.flaeche; g.fill(); if (o.rand) { g.strokeStyle = o.rand; g.lineWidth = o.dick || 2; g.stroke(); } }
  linie(x, y, b, farbe = S.linie) { this.g.fillStyle = farbe; this.g.fillRect(x, y, b, 2); }
  knopf(x, y, b, h, t, fn, o = {}) {
    const g = this.g, zg = this.zeiger && x <= this.zeiger[0] && this.zeiger[0] <= x + b && y <= this.zeiger[1] && this.zeiger[1] <= y + h; const f = o.aus ? S.flaeche : o.primaer ? S.orange : o.aktiv ? '#4a3a2c' : zg ? '#3a4144' : S.flaeche2;
    this._rund(x, y, b, h, 7); g.fillStyle = f; g.fill(); if (!o.primaer) { g.strokeStyle = o.aktiv ? S.orange : zg && !o.aus ? S.alu : S.linie; g.lineWidth = 2; g.stroke(); } else if (zg) { g.strokeStyle = S.papier; g.lineWidth = 3; g.stroke(); }
    const farbe = o.aus ? '#6d7575' : o.primaer ? '#17110b' : S.papier, gr = o.g || (o.klein ? 21 : 25); if (o.sub) { this.text(o.links ? x + 20 : x + b / 2, y + h / 2 - 3, t, { g: gr, fett: true, farbe, a: o.links ? 'left' : 'center', max: b - 32 }); this.text(o.links ? x + 20 : x + b / 2, y + h / 2 + 23, o.sub, { g: 18, farbe: o.primaer ? '#4a2a10' : S.leise, a: o.links ? 'left' : 'center', max: b - 32 }); }
    else this.text(o.links ? x + 20 : x + b / 2, y + h / 2 + gr * 0.36, t, { g: gr, fett: o.primaer || o.fett, farbe, a: o.links ? 'left' : 'center', max: b - (o.links ? 34 : 18) });
    if (o.rechts) this.text(x + b - 18, y + h / 2 + (o.sub ? -3 : 8), o.rechts, { g: 20, mono: true, a: 'right', farbe: o.rechtsF || S.alu });
    this.treffer.push({ x, y, b, h, fn, aus: o.aus, primaer: o.primaer, aktiv: o.aktiv, name: t || o.name });
  }
  balken(x, y, b, h, v, farbe = S.orange, o = {}) { const g = this.g; this._rund(x, y, b, h, 3); g.fillStyle = S.flaeche2; g.fill(); const w = Math.max(0, Math.min(1, v)) * b; if (o.alt !== undefined) { const a = Math.max(0, Math.min(1, o.alt)) * b; g.fillStyle = v >= o.alt ? S.gruen : S.rot; g.fillRect(x + Math.min(a, w), y, Math.abs(w - a), h); g.fillStyle = farbe; g.fillRect(x, y, Math.min(a, w), h); } else { this._rund(x, y, w, h, 3); g.fillStyle = farbe; if (w > 1) g.fill(); } }
  werte(x, y, b, daten, alt) { const n = Object.keys(daten); n.forEach((k, i) => { const yy = y + i * 40; this.text(x, yy + 16, k, { g: 20, farbe: S.alu }); this.balken(x + 200, yy + 3, b - 270, 14, daten[k] / 100, S.orange, alt ? { alt: alt[k] / 100 } : {}); this.text(x + b, yy + 17, daten[k], { g: 20, mono: true, a: 'right' }); }); return y + n.length * 40; }
  regler(x, y, b, t, wert, min, max, schritt, fn, format = (v) => v) { const g = this.g, q = (wert - min) / (max - min); this.text(x, y + 22, t, { g: 23 }); this.text(x + b, y + 22, format(wert), { g: 22, mono: true, a: 'right', farbe: S.orange }); this.balken(x, y + 42, b, 10, q); g.fillStyle = S.papier; g.beginPath(); g.arc(x + q * b, y + 47, 15, 0, 7); g.fill(); const setze = (v) => fn(Math.max(min, Math.min(max, Math.round((min + v * (max - min)) / schritt) * schritt))); this.treffer.push({ x: x - 12, y: y + 28, b: b + 24, h: 40, zieh: (v) => setze(v), schritt: (d) => fn(Math.max(min, Math.min(max, +(wert + d * schritt).toFixed(4)))), fn() {}, name: t }); }
  schalter(x, y, b, t, an, fn, o = {}) { this.text(x, y + 34, t, { g: 23, max: b - 110 }); const g = this.g, X = x + b - 84; this._rund(X, y + 8, 84, 40, 20); g.fillStyle = an ? S.orange : S.flaeche2; g.fill(); g.strokeStyle = S.linie; g.lineWidth = 2; g.stroke(); g.fillStyle = an ? '#17110b' : S.alu; g.beginPath(); g.arc(X + (an ? 63 : 21), y + 28, 14, 0, 7); g.fill(); if (o.text) this.text(x, y + 60, o.text, { g: 17, farbe: S.leise, max: b }); this.treffer.push({ x, y, b, h: 56, fn: () => fn(!an), name: t }); }
  auswahl(x, y, b, t, optionen, wert, fn) { if (t) this.text(x, y + 22, t, { g: 23 }); const n = optionen.length, w = (b - (n - 1) * 8) / n; optionen.forEach(([v, name], i) => this.knopf(x + i * (w + 8), y + (t ? 36 : 0), w, 50, name, () => fn(v), { klein: true, aktiv: v === wert, g: 19 })); }
  reiter(x, y, b, liste, aktiv, fn) { const w = b / liste.length; liste.forEach(([id, name], i) => { const g = this.g; const an = id === aktiv; if (an) { g.fillStyle = S.flaeche; g.fillRect(x + i * w, y, w, 54); g.fillStyle = S.orange; g.fillRect(x + i * w, y + 50, w, 4); } this.text(x + i * w + w / 2, y + 35, name, { g: 22, a: 'center', farbe: an ? S.papier : S.leise, fett: an, max: w - 16 }); this.treffer.push({ x: x + i * w, y, b: w, h: 54, fn: () => fn(id), name, aktiv: an }); }); this.linie(x, y + 52, b); }
  /** Blätterbare Liste; zeichne(eintrag, x, y, b, h, i) */
  liste(x, y, b, zeilen, zh, eintraege, d, zeichne, schluessel = 'blatt') { const seiten = Math.max(1, Math.ceil(eintraege.length / zeilen)); d[schluessel] = Math.min(d[schluessel] || 0, seiten - 1); const s = d[schluessel]; eintraege.slice(s * zeilen, s * zeilen + zeilen).forEach((e, i) => zeichne(e, x, y + i * zh, b, zh - 8, s * zeilen + i)); if (seiten > 1) { const yy = y + zeilen * zh + 4; this.knopf(x, yy, 120, 46, 'Vorige', () => { d[schluessel] = s - 1; }, { klein: true, aus: s === 0 }); this.text(x + b / 2, yy + 31, `Seite ${s + 1} von ${seiten}`, { g: 20, a: 'center', farbe: S.leise }); this.knopf(x + b - 120, yy, 120, 46, 'Nächste', () => { d[schluessel] = s + 1; }, { klein: true, aus: s >= seiten - 1 }); } }
}
export { S, schrift, canvas };
export const fmtZeit = (s) => { if (s === undefined || s === null || !isFinite(s)) return '–'; const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(2).padStart(5, '0').replace('.', ',')}`; };
export const fmtGeld = (n) => `${Math.round(n).toLocaleString('de-DE')} Münzen`;
export const fmtDauer = (s) => s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
