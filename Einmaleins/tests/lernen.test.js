// Start: node --test Einmaleins/tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/lernen.js');

const zufall = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('55 Aufgaben, jede in genau einer Etappe', () => {
  assert.equal(L.ALLE.length, 55);
  assert.deepEqual(L.ETAPPEN.map(e => e.keys.length), [19, 8, 7, 6, 5, 7, 3]);
  assert.deepEqual([...L.ETAPPEN[6].keys].sort(), ['6x7', '6x8', '7x8']);
});

test('jeder Trick rechnet richtig', () => {
  for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) {
    const t = L.trick(a, b);
    assert.equal(t.m * t.n, a * b);
    assert.equal(t.gruppen.reduce((s, x) => s + x), t.m);
    assert.ok(t.m + t.geist <= 10 && t.n <= 10);
    const r = t.rechnung.match(/^(\d+) ([+−×]) (\d+) = (\d+)(?:, die Hälfte ist (\d+))?$/);
    assert.ok(r, t.rechnung);
    const w = { '+': +r[1] + +r[3], '−': r[1] - r[3], '×': r[1] * r[3] }[r[2]];
    assert.equal(w, +r[4]);
    assert.equal(r[5] ? r[4] / 2 : w, a * b);
    if (r[5]) assert.equal(+r[5], a * b);
  }
});

test('Frageformen haben die passende Antwort', () => {
  const st = L.neuerStand(), rnd = zufall(3);
  st.f['6x7'] = { s: 5, due: 0, iv: 0, n: 0, ok: 0, ms: [] };
  const formen = new Set();
  for (let i = 0; i < 200; i++) {
    const f = L.frageform(st, '6x7', 'wieder', rnd); formen.add(f.form);
    const [x, op, y, , z] = f.text.map(t => (t === null ? f.antwort : t));
    assert.equal(op === '×' ? x * y : x / y, z);
  }
  assert.equal(formen.size, 3);
});

/* Einfaches Vergessensmodell: Jede richtige Antwort und jede Erklärung festigt die Aufgabe,
 * der Zuwachs ist nach einer Pause größer als direkt danach. */
function kind({ vorwissen, seed, tempo = 'normal', tage = 40 }) {
  const rnd = zufall(seed), st = L.neuerStand(), kraft = {}, zuletzt = {};
  st.ein.tempo = tempo;
  L.ALLE.forEach(k => { kraft[k] = L.etappeVon[k] === 0 ? 30 : rnd() < vorwissen ? 10 : 0; zuletzt[k] = 0; });
  const log = { fragen: [], ende: null, wachsen: 0 };
  for (let tag = 1; tag <= tage; tag++) {
    const r = new L.Runde(st, { tag, rnd });
    let q, n = 0, vorher = null;
    while ((q = r.naechste())) {
      assert.ok(++n < 130, 'Runde endet nicht');
      if (r.lern.length > 1) assert.notEqual(q.k, vorher, 'gleiche Aufgabe direkt hintereinander');
      vorher = q.k;
      const jetzt = tag + n / 1000, pause = jetzt - zuletzt[q.k];
      const weiss = kraft[q.k] > 0 && rnd() < Math.max(0.02, Math.exp(-pause / (kraft[q.k] * 3)));
      const ms = L.etappeVon[q.k] === 0 ? 2000 : kraft[q.k] > 2 ? 2600 : 5200;
      r.antwort(weiss, ms);
      kraft[q.k] += weiss ? 0.25 + Math.min(3, pause) : 0.4;
      zuletzt[q.k] = jetzt;
    }
    log.fragen.push(n);
    if (!log.ende && L.ALLE.every(k => L.stufe(st, k) >= 3)) log.alleGelernt ??= tag;
    if (L.bluehen(st) === 55) { log.ende = tag; break; }
  }
  return log;
}

test('Simulation: nach rund zwei Wochen eingeprägt, nach rund drei Wochen sicher', () => {
  for (const [name, o] of Object.entries({ ohne: { vorwissen: 0 }, halb: { vorwissen: 0.5 }, viel: { vorwissen: 0.9 }, flott: { vorwissen: 0, tempo: 'flott' }, ruhig: { vorwissen: 0, tempo: 'ruhig' } })) {
    const l = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => kind({ ...o, seed }));
    const m = f => L.median(l.map(f));
    console.log(name.padEnd(6), 'alle eingeprägt Tag', m(x => x.alleGelernt), '| alles blüht Tag', m(x => x.ende), '| Fragen/Tag im Mittel', Math.round(m(x => x.fragen.reduce((s, y) => s + y) / x.fragen.length)), 'max', m(x => Math.max(...x.fragen)));
    l.forEach(x => assert.ok(x.ende, name + ': nicht fertig geworden'));
    if (name !== 'ruhig') { assert.ok(m(x => x.alleGelernt) <= 14, name); assert.ok(m(x => x.ende) <= 23, name); }
  }
});

test('Fehler: heute neu einprägen, aber nicht alles verlieren', () => {
  const st = L.neuerStand(); st.f['7x8'] = { s: 4, due: 10, iv: 4, n: 5, ok: 5, ms: [] };
  L.ALLE.filter(k => k !== '7x8').forEach(k => (st.f[k] = { s: 5, due: 99, iv: 10, n: 5, ok: 5, ms: [2000] }));
  const r = new L.Runde(st, { tag: 10, rnd: zufall(1) });
  assert.equal(r.naechste().k, '7x8');
  assert.equal(r.antwort(false, 9000).was, 'falsch');
  let q, n = 0, mal = 0;
  while ((q = r.naechste()) && ++n < 60) { if (q.k === '7x8') mal++; r.antwort(true, 1500); }
  assert.equal(mal, 3);
  assert.deepEqual([st.f['7x8'].s, st.f['7x8'].due], [3, 11]);
  assert.equal(st.f['1x1'].due, 99, 'Füllaufgaben verändern den Plan nicht');
});

test('langsam gerechnet blüht nicht, ohne Zeitmessung schon', () => {
  for (const [zeit, soll] of [[true, 4], [false, 5]]) {
    const st = L.neuerStand(); st.ein.zeit = zeit; st.ein.tempo = 'ruhig';
    L.ALLE.forEach(k => (st.f[k] = { s: 5, due: 99, iv: 10, n: 1, ok: 1, ms: [2000] }));
    st.f['6x8'] = { s: 4, due: 10, iv: 4, n: 5, ok: 5, ms: [] };
    const r = new L.Runde(st, { tag: 10 }); r.naechste(); r.antwort(true, 12000);
    assert.equal(st.f['6x8'].s, soll);
  }
});

test('Spielstand: Unsinn wird aussortiert, Gültiges bleibt', () => {
  assert.deepEqual(L.ladeStand(null), L.neuerStand());
  assert.deepEqual(L.ladeStand('x'), L.neuerStand());
  const s = L.ladeStand({ f: { '6x7': { s: 99, due: 5, ms: ['<b>', 2000] }, boese: { s: 1 } }, tage: [3, 'x', 2, 3], ein: { tempo: 'constructor', ton: false } });
  assert.equal(s.f['6x7'].s, 5); assert.deepEqual(s.f['6x7'].ms, [2000]); assert.equal(s.f.boese, undefined);
  assert.deepEqual(s.tage, [2, 3]); assert.equal(s.ein.tempo, 'normal'); assert.equal(s.ein.ton, false);
});

test('Tage in Folge', () => {
  const st = L.neuerStand(); st.tage = [1, 5, 6, 7];
  assert.equal(L.serie(st, 7), 3); assert.equal(L.serie(st, 8), 3); assert.equal(L.serie(st, 9), 0);
});
