// Klangerzeugung vollständig mit WebAudio: Motoren, Wind, Regen, Vögel, Werkzeug, Musik.
// Sprachaufnahmen kommen aus public/assets/sprache.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Ton {
  constructor() { this.an = false; this.stimmen = {}; this.laut = 0.8; this.musikLaut = 0.5; this.sprache = null; this.warte = []; this.beimSprechen = null; this.texte = null; }
  starte() { // erst nach einer Nutzergeste erlaubt
    if (this.an) { this.c.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.an = true; this.haupt = c.createGain(); const kp = c.createDynamicsCompressor(); kp.threshold.value = -14; kp.ratio.value = 4; this.haupt.connect(kp).connect(c.destination); this.effekt = c.createGain(); this.effekt.connect(this.haupt); this.umwelt = c.createGain(); this.umwelt.connect(this.haupt); this.musik = c.createGain(); this.musik.gain.value = 0; this.musik.connect(this.haupt);
    const n = c.sampleRate * 2, b = this.rausch = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = l * 0.96 + w * 0.04; d[i] = w * 0.5 + l * 3; } this._umwelt(); this.stelle(this.laut, this.musikLaut);
  }
  stelle(laut, musik) { this.laut = laut; this.musikLaut = musik; if (this.an) { this.haupt.gain.setTargetAtTime(laut, this.c.currentTime, 0.05); } }
  pause(an) { if (this.an) { if (an) this.umwelt.gain.setTargetAtTime(0.12, this.c.currentTime, 0.1); else this.umwelt.gain.setTargetAtTime(1, this.c.currentTime, 0.2); } }
  _rausch(filter, f, q, ziel) { const s = this.c.createBufferSource(); s.buffer = this.rausch; s.loop = true; const b = this.c.createBiquadFilter(); b.type = filter; b.frequency.value = f; b.Q.value = q; const g = this.c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(ziel); s.start(); return { b, g }; }
  _umwelt() { const u = this.umwelt; this.wind = this._rausch('bandpass', 320, 0.5, u); this.regen = this._rausch('highpass', 1800, 0.3, u); this.wasser = this._rausch('bandpass', 620, 0.7, u); this.halle = this._rausch('lowpass', 110, 0.4, u); this.zeitVogel = 0; }
  _huelle(g, v, a, d, t = this.c.currentTime) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _ton(f, d, { v = 0.12, typ = 'sine', a = 0.004, zu = f, t = 0, ziel } = {}) { if (!this.an) return; const o = this.c.createOscillator(), g = this.c.createGain(), z = this.c.currentTime + t; o.type = typ; o.frequency.setValueAtTime(f, z); if (zu !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, zu), z + d); this._huelle(g, v, a, d, z); o.connect(g).connect(ziel || this.effekt); o.start(z); o.stop(z + a + d + 0.05); }
  _stoss(f, d, { v = 0.2, q = 0.8, typ = 'bandpass', t = 0, zu } = {}) { if (!this.an) return; const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.c.createGain(), z = this.c.currentTime + t; s.buffer = this.rausch; s.loop = true; b.type = typ; b.frequency.setValueAtTime(f, z); if (zu) b.frequency.exponentialRampToValueAtTime(zu, z + d); b.Q.value = q; this._huelle(g, v, 0.004, d, z); s.connect(b).connect(g).connect(this.effekt); s.start(z, Math.random()); s.stop(z + d + 0.1); }
  spiele(n, k = 1) {
    if (!this.an) return; const T = (...a) => this._ton(...a), R = (...a) => this._stoss(...a);
    switch (n) {
      case 'klick': R(2600, 0.03, { v: 0.16, q: 2 }); T(620, 0.04, { v: 0.05, typ: 'triangle' }); break; case 'tick': R(3400, 0.015, { v: 0.07, q: 3 }); break; case 'nein': T(170, 0.13, { v: 0.1, typ: 'square', zu: 130 }); break;
      case 'tor': T(880, 0.12, { v: 0.12, typ: 'triangle' }); T(1320, 0.2, { v: 0.1, typ: 'triangle', t: 0.06 }); break; case 'torfehl': T(240, 0.25, { v: 0.13, typ: 'sawtooth', zu: 150 }); break; case 'runde': [660, 880, 1100].forEach((f, i) => T(f, 0.18, { v: 0.1, typ: 'triangle', t: i * 0.07 })); break;
      case 'ziel': [523, 659, 784, 1047].forEach((f, i) => T(f, 0.55, { v: 0.1, typ: 'triangle', t: i * 0.11 })); break; case 'schritt': T(740, 0.1, { v: 0.09, typ: 'triangle' }); T(988, 0.22, { v: 0.09, typ: 'triangle', t: 0.09 }); break; case 'fehl': [330, 262, 196].forEach((f, i) => T(f, 0.35, { v: 0.09, typ: 'triangle', t: i * 0.16 })); break;
      case 'level': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => T(f, 0.7, { v: 0.09, typ: 'triangle', t: i * 0.09 })); break; case 'geld': R(5200, 0.05, { v: 0.1, q: 6 }); T(1568, 0.12, { v: 0.05, t: 0.02 }); T(2093, 0.2, { v: 0.05, t: 0.08 }); break; case 'fund': [784, 988, 1175].forEach((f, i) => T(f, 0.4, { v: 0.08, t: i * 0.08 })); break;
      case 'aufprall': R(260, 0.24, { v: Math.min(0.6, 0.18 * k), q: 0.6 }); R(2400, 0.09, { v: Math.min(0.3, 0.1 * k), q: 1 }); break; case 'streif': R(1900, 0.07, { v: 0.12, q: 1 }); break; case 'platsch': R(900, 0.6, { v: 0.4, q: 0.5, zu: 250 }); break; case 'landung': R(180, 0.12, { v: 0.2, q: 0.8 }); break;
      case 'einrasten': R(1800, 0.035, { v: 0.3, q: 1.4 }); R(420, 0.06, { v: 0.25, t: 0.03 }); break; case 'greifen': R(900, 0.04, { v: 0.16 }); break; case 'ablegen': R(320, 0.08, { v: 0.22 }); break; case 'ratsche': R(3000, 0.018, { v: 0.16, q: 4 }); break; case 'fest': R(700, 0.07, { v: 0.3, q: 2 }); T(220, 0.08, { v: 0.1, typ: 'square' }); break;
      case 'foto': R(4200, 0.03, { v: 0.25, q: 1 }); R(2400, 0.05, { v: 0.2, q: 1, t: 0.07 }); break; case 'ping': T(1480, 0.5, { v: 0.09 * k }); break; case 'warnung': T(980, 0.12, { v: 0.1, typ: 'square' }); T(980, 0.12, { v: 0.1, typ: 'square', t: 0.2 }); break; case 'haken': R(1400, 0.05, { v: 0.3, q: 2 }); T(300, 0.07, { v: 0.12, typ: 'square', t: 0.04 }); break;
      case 'licht': R(1500, 0.02, { v: 0.35, q: 1 }); T(100, 0.5, { v: 0.05, typ: 'sawtooth' }); break; case 'spray': R(5200, 0.5, { v: 0.12, q: 0.5 }); break; case 'start': T(440, 0.16, { v: 0.12, typ: 'square' }); break; case 'los': T(880, 0.5, { v: 0.13, typ: 'square' }); break; case 'teleport': R(700, 0.1, { v: 0.08, q: 0.6, zu: 1800 }); break; case 'fuss': R(280 + Math.random() * 120, 0.06, { v: 0.05 * k, q: 0.7 }); break; case 'bellen': for (const t of [0, 0.24]) { T(420, 0.1, { v: 0.16, typ: 'sawtooth', zu: 230, t }); R(900, 0.09, { v: 0.12, t }); } break; case 'hupe': T(330, 0.45, { v: 0.12, typ: 'square' }); T(415, 0.45, { v: 0.1, typ: 'square' }); break;
    }
  }
  /** Dauertöne: Drohnen und Fahrzeuge. id -> {f, laut, pan} jedes Bild setzen, sonst verstummen sie */
  motor(id, art, drehzahl, laut, pan = 0) {
    if (!this.an) return; let m = this.stimmen[id]; const c = this.c, t = c.currentTime;
    if (!m) { if (laut < 0.002) return; m = this.stimmen[id] = { o: [], g: c.createGain(), p: c.createStereoPanner?.() || c.createGain(), f: c.createBiquadFilter() }; m.g.gain.value = 0; m.f.type = 'lowpass'; m.f.frequency.value = art === 'drohne' ? 2600 : 900; const n = art === 'drohne' ? [1, 1.013, 2.02, 0.5] : [1, 0.5, 1.5, 2.01]; n.forEach((v, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 80 * v; g.gain.value = [0.3, 0.26, 0.12, 0.16][i]; o.connect(g).connect(m.f); o.start(); m.o.push([o, v]); }); m.f.connect(m.g).connect(m.p).connect(this.umwelt); }
    m.da = true; const f = art === 'drohne' ? 95 + drehzahl * 190 : 26 + drehzahl * 78; for (const [o, v] of m.o) o.frequency.setTargetAtTime(f * v, t, 0.05); m.f.frequency.setTargetAtTime((art === 'drohne' ? 900 : 420) + drehzahl * 2200, t, 0.08); m.g.gain.setTargetAtTime(laut * 0.14, t, 0.06); if (m.p.pan) m.p.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, pan)), t, 0.08);
  }
  stille() { for (const k of Object.keys(this.stimmen)) this.motor(k, '', 0, 0); }
  /** Umgebung je Bild: wind 0..1, regen 0..1, wasser 0..1, innen 0..1, tag 0..1, wald 0..1 */
  welt(dt, { wind = 0, regen = 0, wasser = 0, innen = 0, tag = 1, wald = 1 } = {}) {
    if (!this.an) return; const t = this.c.currentTime, s = (g, v) => g.gain.setTargetAtTime(v, t, 0.3), d = 1 - innen * 0.7; s(this.wind.g, (0.02 + wind * 0.2) * d); this.wind.b.frequency.setTargetAtTime(240 + wind * 700, t, 0.4); s(this.regen.g, regen * 0.1 * (1 - innen * 0.4)); s(this.wasser.g, wasser * 0.12 * d); s(this.halle.g, innen * 0.05);
    for (const k of Object.keys(this.stimmen)) { const m = this.stimmen[k]; if (!m.da) m.g.gain.setTargetAtTime(0, t, 0.08); m.da = false; }
    this.zeitVogel -= dt; if (this.zeitVogel < 0) { this.zeitVogel = 1.5 + Math.random() * 6; if (tag > 0.3 && regen < 0.2 && innen < 0.5 && Math.random() < wald) { const f = 2200 + Math.random() * 2200, n = 2 + Math.random() * 5 | 0; for (let i = 0; i < n; i++) this._ton(f * (0.9 + Math.random() * 0.25), 0.07 + Math.random() * 0.08, { v: 0.012 + Math.random() * 0.016, t: i * 0.13, zu: f * (0.8 + Math.random() * 0.5), ziel: this.umwelt }); } else if (tag < 0.2 && regen < 0.2 && innen < 0.5 && Math.random() < wald * 0.5) for (let i = 0; i < 2; i++) this._ton(390, 0.5, { v: 0.014, a: 0.08, zu: 330, t: i * 0.8, ziel: this.umwelt }); }
    this._musik(dt);
  }
  /** Ruhige generative Begleitung; stimmung: hangar, flug, rennen, stille */
  setzeMusik(s) { this.stimmung = s; }
  _musik(dt) {
    const c = this.c, z = this.stimmung && this.stimmung !== 'stille' ? this.musikLaut * (this.sprache ? 0.35 : 1) : 0; this.musik.gain.setTargetAtTime(z * 0.5, c.currentTime, 0.8); if (z <= 0) return; this.mt = (this.mt ?? 0) - dt; if (this.mt > 0) return;
    const R = this.stimmung === 'rennen', akk = [[45, 52, 57, 60], [41, 48, 57, 60], [48, 52, 55, 64], [43, 50, 55, 59]], i = this.mi = ((this.mi ?? -1) + 1); if (R) { const a = akk[(i >> 4) % 4], s = i % 16; this.mt = 0.112; if (s % 4 === 0) this._ton(hz(a[0] - 12), 0.16, { v: 0.3, typ: 'triangle', ziel: this.musik, zu: hz(a[0] - 12) * 0.9 }); if (s % 2 === 0) this._ton(hz(a[(s >> 1) % 4] + 12), 0.09, { v: 0.1, typ: 'square', ziel: this.musik }); if (s === 4 || s === 12) this._ton(180, 0.08, { v: 0.12, typ: 'triangle', zu: 90, ziel: this.musik }); }
    else { const a = akk[i % 4]; this.mt = 6.4; a.forEach((n, j) => this._ton(hz(n), 6.2, { v: 0.1, a: 1.6, typ: j ? 'sine' : 'triangle', ziel: this.musik })); for (let j = 0; j < 3; j++) if (Math.random() < 0.6) this._ton(hz(a[(Math.random() * 4) | 0] + 12 + (Math.random() < 0.3 ? 12 : 0)), 1.6, { v: 0.05, a: 0.02, t: 0.8 + j * 1.7 + Math.random(), ziel: this.musik }); }
  }
  // ---- Sprache
  sprich(id, { text, wer, sofort = false, fertig } = {}) { const e = { id, text: text || this.texte?.[id]?.text || '', wer: wer || this.texte?.[id]?.wer || '', fertig }; if (!e.text) { fertig?.(); return; } if (sofort) this.schweig(); this.warte.push(e); this._naechste(); }
  schweig() { this.warte = []; const s = this.sprache; this.sprache = null; if (s) { try { s.el?.pause(); } catch { /* schon beendet */ } clearTimeout(s.timer); } this.beimSprechen?.(null); }
  _naechste() {
    if (this.sprache || !this.warte.length) return; const e = this.warte.shift(); this.sprache = e; this.beimSprechen?.(e); const dauer = 900 + e.text.length * 62; const weiter = () => { if (this.sprache !== e) return; clearTimeout(e.timer); this.sprache = null; this.beimSprechen?.(null); e.fertig?.(); this._naechste(); };
    const p = this.stimmeAn !== false && this.texte?.[e.id]?.text === e.text && this.texte[e.id].datei; if (p && this.an) { const a = new Audio('./assets/sprache/' + p); a.volume = Math.min(1, this.laut * 1.1); e.el = a; a.onended = () => setTimeout(weiter, 250); a.onerror = () => { e.timer = setTimeout(weiter, dauer); }; a.play().catch(() => { e.timer = setTimeout(weiter, dauer); }); } else e.timer = setTimeout(weiter, dauer);
  }
}
