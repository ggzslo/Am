/* Klänge werden live erzeugt (keine Audiodateien). Vorlesen über die Sprachausgabe des Geräts. */
(function () {
  'use strict';
  let ctx, aus;
  const Ton = {
    an: true, sprache: false,
    // Browser erlauben Ton erst nach einer Berührung oder Taste
    wecken() {
      if (!this.an) return;
      try {
        if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); aus = ctx.createGain(); aus.gain.value = 0.32; aus.connect(ctx.destination); }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch (e) { ctx = null; }
    },
    note(hz, wann = 0, dauer = 0.25, laut = 0.5, art = 'triangle') {
      if (!this.an || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + wann, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = art; o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      o.connect(g).connect(aus); o.start(t); o.stop(t + dauer + 0.02);
    },
    // Fünftonleiter: klingt in jeder Kombination
    stufe: n => 392 * Math.pow(2, [0, 2, 4, 7, 9][((n % 5) + 5) % 5] / 12 + Math.floor(n / 5)),
    taste() { this.note(620, 0, 0.05, 0.16, 'sine'); },
    richtig(kette = 0) { const n = Math.min(kette, 8); [0, 2, 4].forEach((d, i) => this.note(this.stufe(n + d), i * 0.07, 0.32, 0.42)); },
    waechst() { [0, 2, 4, 5, 7].forEach((d, i) => this.note(this.stufe(d + 2), i * 0.075, 0.45, 0.4)); },
    falsch() { this.note(247, 0, 0.22, 0.32, 'sine'); this.note(208, 0.13, 0.34, 0.32, 'sine'); },
    reihe(i) { this.note(this.stufe(i - 1), 0, 0.2, 0.32); },
    fanfare() { [0, 2, 4, 5, 4, 5, 7, 9].forEach((d, i) => this.note(this.stufe(d), i * 0.12, 0.5, 0.42)); },
    sag(text) {
      if (!this.sprache || !window.speechSynthesis) return;
      try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 0.95; const v = speechSynthesis.getVoices().find(x => x.lang.startsWith('de')); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) { /* ohne Vorlesen weiter */ }
    },
    still() { try { window.speechSynthesis?.cancel(); } catch (e) { /* egal */ } }
  };
  window.Ton = Ton;
})();
