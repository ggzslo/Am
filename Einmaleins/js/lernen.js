/* Lernlogik der Malinsel. Kein DOM, kein 3D: läuft auch in Node (siehe tests/).
 *
 * Aus 100 Aufgaben werden 55, weil 6 × 7 und 7 × 6 dieselbe Aufgabe sind.
 * Jede hat eine Stufe:
 *   0 leer, 1 Keim (wird gerade gelernt), 2 Spross, 3 wächst, 4 groß, 5 blüht (sitzt)
 */
(function (root) {
  'use strict';

  const ABSTAND = [0, 0, 1, 2, 4, 10]; // Tage bis zur nächsten Wiederholung je Stufe
  const SCHRITTE = [2, 4, 8];          // Abstand (in Fragen) beim Einprägen innerhalb einer Runde
  const TEMPO = { ruhig: 3, normal: 5, flott: 8 }; // neue, noch nicht gekonnte Aufgaben pro Runde

  const key = (a, b) => (a <= b ? a + 'x' + b : b + 'x' + a);
  const teile = k => k.split('x').map(Number);
  const heute = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };

  const ETAPPEN = [
    { id: 'einer', name: 'Einer und Zehner', pflanze: 'Gänseblümchen', deko: 'ein Segelboot', dekoSatz: 'Am Steg liegt jetzt ein Segelboot.',
      trick: 'Mal 1 bleibt jede Zahl gleich. Bei mal 10 hängst du eine Null an.', passt: (a, b) => a === 1 || b === 10 },
    { id: 'zweier', name: 'Verdoppeln', pflanze: 'Zwillingstulpen', deko: 'ein Bienenstock', dekoSatz: 'Summa hat jetzt einen eigenen Bienenstock.',
      trick: 'Mal 2 heißt: das Doppelte. 2 × 7 ist 7 + 7.', passt: a => a === 2 },
    { id: 'fuenfer', name: 'Fünfer', pflanze: 'Palmen', deko: 'eine Windmühle', dekoSatz: 'Auf der kleinen Insel dreht sich eine Windmühle.',
      trick: 'Mal 5 ist immer die Hälfte von mal 10. 10 × 8 ist 80, also ist 5 × 8 gleich 40.', passt: (a, b) => a === 5 || b === 5 },
    { id: 'quadrate', name: 'Quadratzahlen', pflanze: 'Würfelbäume', deko: 'ein Leuchtturm', dekoSatz: 'Der Leuchtturm ist fertig und leuchtet.',
      trick: 'Eine Zahl mal sich selbst ergibt ein Quadrat. Diese Aufgaben sind Anker, von denen du dich weiterhangelst.', passt: (a, b) => a === b },
    { id: 'neuner', name: 'Neuner', pflanze: 'Kirschbäume', deko: 'ein Heißluftballon', dekoSatz: 'Ein Heißluftballon ist aufgestiegen.',
      trick: 'Rechne mal 10 und zieh die Zahl einmal ab. 9 × 7 ist 70 − 7, also 63.', passt: (a, b) => b === 9 },
    { id: 'dreivier', name: 'Dreier und Vierer', pflanze: 'Orangenbäume', deko: 'ein Regenbogen', dekoSatz: 'Über der Insel steht ein Regenbogen.',
      trick: 'Mal 3 ist das Doppelte plus noch einmal. Mal 4 ist das Doppelte vom Doppelten.', passt: a => a === 3 || a === 4 },
    { id: 'nuesse', name: 'Harte Nüsse', pflanze: 'Nussbäume', deko: 'eine Krone für Summa', dekoSatz: 'Summa trägt jetzt eine Krone.',
      trick: 'Nur noch drei Aufgaben: 6 × 7, 6 × 8 und 7 × 8. Starte bei mal 5 und zähl den Rest dazu.', passt: () => true }
  ];

  const ALLE = [];
  for (let a = 1; a <= 10; a++) for (let b = a; b <= 10; b++) ALLE.push(key(a, b));
  const etappeVon = {};
  ETAPPEN.forEach(e => (e.keys = []));
  ALLE.forEach(k => {
    const [a, b] = teile(k);
    const i = ETAPPEN.findIndex(e => e.passt(a, b));
    etappeVon[k] = i; ETAPPEN[i].keys.push(k);
  });
  // Die leichten Einer und Zehner abwechselnd, damit die Regel schnell klar ist
  ETAPPEN[0].keys.sort((x, y) => { const r = k => { const [a, b] = teile(k); return a === 1 ? b * 2 : a * 2 + 1; }; return r(x) - r(y); });
  const REIHENFOLGE = ETAPPEN.flatMap(e => e.keys);

  /* Rechentrick zu jeder Aufgabe. zeilen × n Klötze, in Gruppen gefärbt:
   * gruppen = Zeilen je Farbe, geist = Zeilen, die gedacht dazugehören und wieder wegfallen */
  function trick(a, b) {
    const lo = Math.min(a, b), hi = Math.max(a, b), p = lo * hi;
    const t = (m, n, gruppen, geist, rechnung, satz) => ({ m, n, p, gruppen, geist, rechnung, satz });
    if (lo === 1) return t(1, hi, [1], 0, `1 × ${hi} = ${hi}`, 'Mal 1 bleibt die Zahl, wie sie ist.');
    if (hi === 10) return t(10, lo, [5, 5], 0, `10 × ${lo} = ${p}`, `Häng an die ${lo} eine Null an.`);
    if (lo === 2) return t(2, hi, [1, 1], 0, `${hi} + ${hi} = ${p}`, `Das Doppelte von ${hi}.`);
    if (lo === 5 || hi === 5) { const n = lo === 5 ? hi : lo; return t(5, n, [5], 5, `10 × ${n} = ${10 * n}, die Hälfte ist ${p}`, 'Mal 5 ist die Hälfte von mal 10.'); }
    if (hi === 9) return t(9, lo, [9], 1, `${10 * lo} − ${lo} = ${p}`, `Rechne 10 × ${lo} und nimm eine Reihe weg.`);
    if (lo === 3) return t(3, hi, [2, 1], 0, `${2 * hi} + ${hi} = ${p}`, `Erst das Doppelte von ${hi}, dann noch einmal ${hi}.`);
    if (lo === 4) return t(4, hi, [2, 2], 0, `${2 * hi} + ${2 * hi} = ${p}`, `Verdopple ${hi} zweimal: ${hi}, ${2 * hi}, ${p}.`);
    if (lo === 6) return t(6, hi, [5, 1], 0, `${5 * hi} + ${hi} = ${p}`, `Erst 5 × ${hi}, dann noch einmal ${hi}.`);
    if (lo === 7) return t(7, hi, [5, 2], 0, `${5 * hi} + ${2 * hi} = ${p}`, hi === 8 ? 'Zähl einfach weiter: 5, 6, 7, 8. Denn 56 = 7 × 8.' : `Erst 5 × ${hi}, dann noch 2 × ${hi}.`);
    return t(8, 8, [4, 4], 0, '32 + 32 = 64', 'Verdopple 4 × 8.');
  }

  function neuerStand() {
    return { v: 1, f: {}, tage: [], blitz: 0, intro: [], deko: [], ein: { ton: true, sprache: false, tempo: 'normal', zeit: true, umkehr: true } };
  }
  // Nimmt auch beschädigte oder fremde Daten an und behält nur, was gültig ist
  function ladeStand(roh) {
    const s = neuerStand();
    if (!roh || typeof roh !== 'object') return s;
    const zahl = (x, d, lo, hi) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : d);
    for (const k of ALLE) {
      const r = roh.f && roh.f[k];
      if (!r) continue;
      s.f[k] = { s: zahl(r.s, 0, 0, 5), due: zahl(r.due, 0, 0, 1e6), iv: zahl(r.iv, 0, 0, 90), n: zahl(r.n, 0, 0, 1e6), ok: zahl(r.ok, 0, 0, 1e6),
        ms: Array.isArray(r.ms) ? r.ms.filter(Number.isFinite).slice(-5) : [] };
    }
    const liste = (l, max) => (Array.isArray(l) ? [...new Set(l.filter(x => Number.isInteger(x) && x >= 0 && x <= max))] : []);
    s.tage = liste(roh.tage, 1e6).sort((x, y) => x - y); s.intro = liste(roh.intro, 6); s.deko = liste(roh.deko, 6);
    s.blitz = zahl(roh.blitz, 0, 0, 9999);
    const e = roh.ein || {};
    for (const k of ['ton', 'sprache', 'zeit', 'umkehr']) if (typeof e[k] === 'boolean') s.ein[k] = e[k];
    if (Object.hasOwn(TEMPO, e.tempo)) s.ein.tempo = e.tempo;
    return s;
  }

  const fakt = (st, k) => st.f[k] || (st.f[k] = { s: 0, due: 0, iv: 0, n: 0, ok: 0, ms: [] });
  const stufe = (st, k) => (st.f[k] ? st.f[k].s : 0);
  const median = l => { const s = [...l].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

  /* Was als „schnell“ gilt, richtet sich nach dem Kind: Die Einer und Zehner muss man
   * nicht ausrechnen, ihre Zeit ist also reine Lese- und Tippzeit. */
  function zeitgrenze(st) {
    if (!st.ein.zeit) return Infinity;
    const l = ETAPPEN[0].keys.flatMap(k => (st.f[k] ? st.f[k].ms : []));
    return l.length < 5 ? 5000 : Math.min(8000, Math.max(3200, median(l) + 1700));
  }

  const faellig = (st, tag) => ALLE.filter(k => stufe(st, k) > 0 && st.f[k].due <= tag);
  const etappeFertig = (st, i) => ETAPPEN[i].keys.every(k => stufe(st, k) >= 3);
  const bluehen = st => ALLE.filter(k => stufe(st, k) === 5).length;

  function serie(st, tag) {
    let t = st.tage.includes(tag) ? tag : tag - 1, n = 0;
    while (st.tage.includes(t)) { n++; t--; }
    return n;
  }

  function plan(st, tag) {
    const w = faellig(st, tag).length;
    const neu = w > 30 ? 0 : Math.min(TEMPO[st.ein.tempo], ALLE.filter(k => stufe(st, k) === 0).length);
    return { wieder: w, neu };
  }

  const mische = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

  /* Eine Übungsrunde. naechste() liefert { k, art }, antwort() verbucht das Ergebnis. */
  class Runde {
    constructor(st, opt = {}) {
      this.st = st; this.tag = opt.tag ?? heute(); this.rnd = opt.rnd || Math.random;
      this.reihen = opt.reihen || null;
      this.schritt = 0; this.lern = []; this.letzte = null; this.akt = null;
      this.fertigK = new Set(); this.gewachsen = new Set(); this.gelernt = new Set(); this.richtig = 0; this.fragen = 0; this.fehler = new Set();
      this.max = 45;
      if (this.reihen) {
        const pool = mische(ALLE.filter(k => teile(k).some(x => this.reihen.includes(x))), this.rnd);
        this.wieder = pool.filter(k => stufe(st, k) > 0);
        this.neue = REIHENFOLGE.filter(k => pool.includes(k) && stufe(st, k) === 0);
        this.budget = 10;
      } else {
        const w = faellig(st, this.tag).sort((x, y) => st.f[x].s - st.f[y].s || st.f[x].due - st.f[y].due).slice(0, this.max);
        this.wieder = mische(w, this.rnd);
        this.neue = REIHENFOLGE.filter(k => stufe(st, k) === 0);
        this.budget = w.length > 30 ? 0 : TEMPO[st.ein.tempo];
      }
      this.umfang = this.wieder.length + Math.min(this.budget, this.neue.length);
    }

    naechste() {
      this.schritt++;
      const dran = this.lern.filter(l => l.at <= this.schritt && l.k !== this.letzte).sort((x, y) => x.at - y.at)[0];
      const platz = this.schritt <= this.max;
      const neuOk = platz && this.budget > 0 && this.neue.length && this.lern.length < 4;
      const wiederOk = platz && this.wieder.length;
      let k, art;
      if (dran) { k = dran.k; art = 'lernen'; }
      else if (neuOk && (!wiederOk || this.schritt % 3 === 0)) { k = this.neue.shift(); art = 'neu'; }
      else if (wiederOk) { k = this.wieder.shift(); art = stufe(this.st, k) === 1 ? 'lernen' : 'wieder'; if (art === 'lernen') this.lern.push({ k, r: 1, at: 0 }); }
      else if (this.lern.length) {
        // Noch nicht dran: Lücke mit etwas Bekanntem füllen, damit wirklich erinnert wird
        const da = ALLE.filter(x => stufe(this.st, x) >= 2 && x !== this.letzte && !this.lern.some(l => l.k === x));
        const schwer = da.filter(x => etappeVon[x] > 0);
        const l = schwer.length > 3 ? schwer : da;
        if (l.length > 2 && this.schritt < 70) { k = l[Math.floor(this.rnd() * l.length)]; art = 'fuellen'; }
        else { const o = [...this.lern].sort((x, y) => x.at - y.at); k = (o.find(x => x.k !== this.letzte) || o[0]).k; art = 'lernen'; }
      } else { this.akt = null; return null; }
      this.letzte = k;
      return (this.akt = { k, art });
    }

    /* ok: richtig beantwortet, ms: Antwortzeit. Rückgabe beschreibt, was passiert ist. */
    antwort(ok, ms) {
      const { k, art } = this.akt, f = fakt(this.st, k), vor = f.s, tag = this.tag;
      const schnell = ok && ms <= zeitgrenze(this.st);
      f.n++; this.fragen++;
      if (ok) { f.ok++; this.richtig++; f.ms = [...f.ms, Math.min(ms, 30000)].slice(-5); } else this.fehler.add(k);
      const setze = (s, tage) => { f.s = s; f.iv = tage; f.due = tag + tage; };
      const raus = () => { this.lern = this.lern.filter(l => l.k !== k); this.fertigK.add(k); };
      const rein = r => {
        const l = this.lern.find(x => x.k === k) || (this.lern.push({ k, r: 0, at: 0 }), this.lern[this.lern.length - 1]);
        l.r = r; l.at = this.schritt + SCHRITTE[Math.min(r, 2)];
      };
      let was = 'ok', extra = [];
      if (!ok) {
        // Was schon einmal saß, fällt nur eine Stufe zurück, muss heute aber neu eingeprägt werden
        if (!this.lern.some(x => x.k === k)) { if (art === 'neu') this.budget--; }
        f.zurueck = Math.max(2, f.zurueck || 0, vor - 1); f.s = Math.max(1, Math.min(vor || 1, f.zurueck === 2 ? 1 : f.zurueck)); f.due = tag;
        rein(0); was = 'falsch';
      } else if (art === 'neu') {
        if (schnell) { setze(3, 2); raus(); was = 'gekonnt'; extra = this.regel(); }
        else { this.budget--; f.s = 1; f.due = tag; rein(1); was = 'nochmal'; }
      } else if (art === 'lernen') {
        const l = this.lern.find(x => x.k === k);
        if (l.r >= 2) { setze(Math.max(2, f.zurueck || 0), 1); delete f.zurueck; raus(); this.gelernt.add(k); was = 'gelernt'; }
        else { rein(l.r + 1); was = 'nochmal'; }
      } else if (f.due <= tag) {
        if (f.s < 4 || schnell) {
          const s = Math.min(5, f.s + 1);
          setze(s, !schnell ? 1 : vor === 5 ? Math.min(60, Math.max(10, f.iv * 2)) : ABSTAND[s]);
        } else setze(f.s, 2); // richtig, aber noch gerechnet: bald wieder
        raus(); was = f.s > vor ? 'gewachsen' : 'langsam';
      } else this.fertigK.add(k);
      if (f.s > vor) this.gewachsen.add(k);
      if (!this.st.tage.includes(tag)) this.st.tage.push(tag);
      return { was, vor, nach: f.s, schnell, extra };
    }

    // Einer und Zehner sind eine Regel: Wer sie dreimal zeigt, bekommt den Rest geschenkt
    regel() {
      const l = [];
      for (const passt of [k => k.startsWith('1x'), k => k.endsWith('x10') && k !== '1x10']) {
        const g = ETAPPEN[0].keys.filter(passt);
        if (g.filter(k => stufe(this.st, k) >= 3).length < 3) continue;
        g.filter(k => stufe(this.st, k) === 0).forEach((k, i) => {
          const f = fakt(this.st, k); f.s = 3; f.iv = 2; f.due = this.tag + 2 + (i % 3); l.push(k); this.gewachsen.add(k);
        });
      }
      this.neue = this.neue.filter(k => !l.includes(k));
      return l;
    }

    anteil() {
      const offen = this.wieder.length + Math.min(this.budget, this.neue.length) + this.lern.reduce((s, l) => s + 1 - l.r / 3, 0);
      const zu = this.fertigK.size;
      this._a = Math.max(this._a || 0, zu / Math.max(1, zu + offen));
      return this._a;
    }
  }

  /* Welche Form hat die Frage? Sicher Gelerntes wird auch rückwärts gefragt. */
  function frageform(st, k, art, rnd = Math.random) {
    let [a, b] = teile(k);
    if (rnd() < 0.5) [a, b] = [b, a];
    const p = a * b;
    if (st.ein.umkehr && (art === 'wieder' || art === 'fuellen') && stufe(st, k) >= 4 && rnd() < 0.35)
      return rnd() < 0.5 ? { k, a, b, form: 'luecke', text: [a, '×', null, '=', p], antwort: b } : { k, a, b, form: 'geteilt', text: [p, ':', a, '=', null], antwort: b };
    return { k, a, b, form: 'mal', text: [a, '×', b, '=', null], antwort: p };
  }

  const api = { ETAPPEN, ALLE, TEMPO, REIHENFOLGE, key, teile, heute, etappeVon, trick, neuerStand, ladeStand, stufe, faellig, zeitgrenze, etappeFertig, bluehen, serie, plan, Runde, frageform, mische, median };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Lernen = api;
})(typeof window !== 'undefined' ? window : globalThis);
