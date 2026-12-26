/* Ablauf und Oberfläche der Malinsel. Lernlogik: lernen.js, 3D: welt.js, Klang: ton.js */
(function () {
  'use strict';
  const L = window.Lernen, Welt = window.Welt, Ton = window.Ton, $ = id => document.getElementById(id);
  const SPEICHER = 'malinsel.v1';
  const STUFEN = ['Noch leer', 'Keim', 'Spross', 'Wächst', 'Fast geschafft', 'Blüht: sitzt'];
  const mal = k => L.teile(k).join(' × ');
  const fest = t => t.replace(/(\d) ([×+−=]) (?=\d)/g, '$1\u00a0$2\u00a0'); // Formeln nicht umbrechen
  const zahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

  let st = L.neuerStand();
  try { st = L.ladeStand(JSON.parse(localStorage.getItem(SPEICHER))); } catch (e) { /* neuer Stand */ }
  const sichern = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(st)); } catch (e) { /* privater Modus */ } };
  const frisch = () => !Object.values(st.f).some(f => f.n);
  const inselStufen = welle => Welt.stufen((a, b) => L.stufe(st, L.key(a, b)), welle);
  Ton.an = st.ein.ton; Ton.sprache = st.ein.sprache;

  let ansicht = 'start', runde = null, frage = null, phase = '', puffer = '', seit = 0, kette = 0, blitz = null, letzteOpt = {}, uhren = [], da3d = false;
  // Alle Verzögerungen einer Runde lassen sich gemeinsam abbrechen
  const spaeter = (fn, ms) => uhren.push(setTimeout(fn, ms));
  const uhrenAus = () => { uhren.forEach(clearTimeout); uhren = []; };

  /* ---------- Ansichten ---------- */
  function raender() {
    const W = innerWidth, H = innerHeight, hoch = W <= H, r = { l: 0, r: 0, t: 0, b: 0 }, m = el => el.getBoundingClientRect();
    if (ansicht === 'start') {
      const t = m(document.querySelector('.titel')), a = m(document.querySelector('.aktionen')), e = m($('etappen'));
      if (hoch) { r.t = t.bottom; r.b = H - a.top; } else { r.l = Math.max(t.right, a.right); r.b = e.height ? H - e.top - 10 : 0; }
    } else {
      const p = m($(ansicht));
      if (hoch) r.b = H - p.top; else r.r = W - p.left;
    }
    Welt.raender(r);
  }
  function zeige(name, kamera) {
    ansicht = name; document.body.dataset.ansicht = name;
    for (const n of ['spiel', 'ergebnis', 'erkunden']) $(n).hidden = n !== name;
    Welt.ansicht(kamera); raender();
  }
  function banner(titel, text, ms = 3600) {
    const b = $('banner'); b.replaceChildren(Object.assign(document.createElement('b'), { textContent: titel }), text || '');
    b.classList.add('da'); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('da'), ms);
  }

  function start() {
    uhrenAus(); Ton.still(); runde = blitz = frage = null; phase = '';
    Welt.kloetzeWeg();
    const neu = frisch(), tag = L.heute(), p = L.plan(st, tag), bl = L.bluehen(st), heuteDa = st.tage.includes(tag), s = L.serie(st, tag);
    $('extras').hidden = neu;
    $('start-text').textContent = neu ? 'Lerne das kleine Einmaleins. Jede Aufgabe, die du im Kopf hast, wird zu einer Pflanze. So kann deine Insel bald aussehen.'
      : bl === 55 ? 'Alle 55 Aufgaben blühen. Du kannst das kleine Einmaleins auswendig!'
      : `${bl ? `${bl} von 55 Aufgaben ${bl === 1 ? 'blüht' : 'blühen'} schon.` : `${zahl(L.ALLE.filter(k => L.stufe(st, k) > 1).length, 'Aufgabe wächst', 'Aufgaben wachsen')} schon auf deiner Insel.`}${s > 1 ? ` Du übst seit ${s} Tagen jeden Tag.` : ''}`;
    $('los-text').textContent = neu ? 'Losgehen' : p.wieder + p.neu === 0 ? 'Alles auffrischen' : heuteDa && !p.wieder ? 'Noch eine Runde' : 'Heute üben';
    $('los-info').textContent = neu ? '' : [p.wieder && zahl(p.wieder, 'Wiederholung', 'Wiederholungen'), p.neu && zahl(p.neu, 'neue Aufgabe', 'neue Aufgaben')].filter(Boolean).join(', ');
    $('b-los').disabled = false;
    etappenLeiste();
    zeige('start', 'start');
    if (neu) { Welt.stufen(() => 5); for (let i = 0; i < 7; i++) Welt.deko(i, true); }
    else { inselStufen(0.03); for (let i = 0; i < 7; i++) Welt.deko(i, st.deko.includes(i)); }
  }

  function etappenLeiste() {
    const n = $('etappen'); n.replaceChildren(...L.ETAPPEN.map((e, i) => {
      const b = document.createElement('button'), da = e.keys.filter(k => L.stufe(st, k) >= 3).length;
      b.type = 'button'; if (!frisch() && !e.keys.some(k => L.stufe(st, k))) b.className = 'bald';
      if (Welt.bilder[i]) b.append(Object.assign(new Image(), { src: Welt.bilder[i], alt: '' }));
      b.append(e.name, Object.assign(document.createElement('small'), { textContent: frisch() ? zahl(e.keys.length, 'Aufgabe', 'Aufgaben') : da === e.keys.length ? 'Geschafft' : `${da} von ${e.keys.length}` }));
      b.onclick = () => etappeZeigen(i); return b;
    }));
  }
  function etappeZeigen(i, danach) {
    const e = L.ETAPPEN[i], d = $('d-etappe');
    $('et-bild').hidden = !Welt.bilder[i]; if (Welt.bilder[i]) $('et-bild').src = Welt.bilder[i];
    $('et-name').textContent = e.name; $('et-trick').textContent = e.trick;
    $('et-liste').replaceChildren(...e.keys.map(k => Object.assign(document.createElement('li'), { textContent: mal(k), className: L.stufe(st, k) === 5 ? 'sitzt' : '' })));
    $('et-deko').textContent = st.deko.includes(i) ? e.dekoSatz : `Wenn hier alles wächst, kommt ${e.deko} dazu.`;
    $('et-ok').textContent = danach ? 'Weiter' : 'Alles klar';
    d.onclose = danach || null; d.showModal(); $('et-ok').focus();
  }

  /* ---------- Übungsrunde ---------- */
  function los(opt = {}) {
    Ton.wecken(); letzteOpt = opt; uhrenAus();
    const erste = frisch();
    if (!opt.reihen) { const p = L.plan(st, L.heute()); if (p.wieder + p.neu === 0) opt = { reihen: [2, 3, 4, 5, 6, 7, 8, 9] }; }
    runde = new L.Runde(st, opt); blitz = null; kette = 0;
    $('spiel').classList.remove('blitz'); $('zaehler').textContent = '';
    balken(0); leeren(); zeige('spiel', 'frage');
    if (erste) { // Die Vorschau klappt zusammen, übrig bleiben 100 leere Beete
      Welt.ansicht('fertig'); for (let i = 6; i >= 0; i--) Welt.deko(i, false, true);
      Welt.stufen(() => 0, 0.07); $('meldung').innerHTML = '<b>Jetzt bist du dran!</b><span>100 leere Beete warten auf dich.</span>';
      spaeter(weiter, da3d ? 2900 : 1500);
    } else weiter();
  }
  function leeren() { $('art').textContent = ''; $('frage').replaceChildren(); $('meldung').replaceChildren(); tasten(false); }
  function balken(x) { const p = Math.round(x * 100); $('balken').firstElementChild.style.width = p + '%'; $('balken').setAttribute('aria-valuenow', p); }
  function tasten(an, hilfe = an) { document.querySelectorAll('#tastatur button').forEach(b => (b.disabled = b.id === 'b-hilfe' ? !hilfe : !an)); }

  function weiter() {
    const q = runde.naechste();
    if (!q) return ende();
    const e = L.etappeVon[q.k];
    if (q.art === 'neu' && !st.intro.includes(e)) { st.intro.push(e); sichern(); leeren(); Welt.ansicht('frage'); return etappeZeigen(e, () => { if (runde) stelle(L.frageform(st, q.k, q.art), q.art); }); }
    stelle(L.frageform(st, q.k, q.art), q.art);
  }
  const sprich = f => (f.form === 'mal' ? `${f.a} mal ${f.b}` : f.form === 'luecke' ? `${f.a} mal wie viel ist ${f.a * f.b}` : `${f.a * f.b} geteilt durch ${f.a}`);
  function stelle(f, art) {
    frage = f; phase = 'frage'; puffer = '';
    $('art').textContent = art === 'neu' ? 'Neue Aufgabe. Weißt du sie schon?' : '';
    $('b-hilfe').textContent = art === 'neu' ? 'Zeig es mir' : 'Weiß ich nicht';
    $('meldung').replaceChildren(); tasten(true, !blitz); male();
    if (Welt.modus !== 'frage') Welt.ansicht('frage');
    Welt.frage(f); Ton.sag(sprich(f)); seit = performance.now();
  }
  function male(klasse = '') {
    const f = frage, z = $('frage'), w = document.createElement('span'); w.className = f.form === 'mal' ? 'kurz' : 'lang'; w.style.display = 'contents';
    w.append(...f.text.map(t => { const s = document.createElement('span'); if (t === null) { s.className = 'slot ' + klasse; s.textContent = puffer || (klasse ? f.antwort : '\u00a0'); } else s.textContent = t; return s; }));
    z.replaceChildren(w); z.style.fontSize = f.form === 'mal' ? '' : 'clamp(38px,3.9vw,56px)';
  }
  function tippe(d) {
    if (phase !== 'frage' && phase !== 'merken') return;
    Ton.taste();
    if (d === 'weg') { puffer = puffer.slice(0, -1); return male(); }
    const soll = String(frage.antwort); puffer += d; male();
    if (puffer.length < soll.length) return;
    const ok = puffer === soll;
    if (phase === 'merken') {
      if (ok) { phase = ''; male('gut'); Ton.richtig(0); tasten(false); spaeter(() => { Welt.kloetzeWeg(); weiter(); }, 650); }
      else { male('schlecht'); phase = 'x'; spaeter(() => { puffer = ''; phase = 'merken'; male(); }, 420); }
    } else auswerten(ok);
  }

  function auswerten(ok) {
    const ms = performance.now() - seit, f = frage; phase = ''; tasten(false);
    if (blitz) return blitzAntwort(ok, ms);
    const r = runde.antwort(ok, ms); sichern(); balken(runde.anteil());
    if (!ok) { kette = 0; Ton.falsch(); Welt.falsch(); male('schlecht'); return spaeter(() => erklaere(f), puffer ? 650 : 60); }
    kette++; male('gut');
    const gross = ['gekonnt', 'gelernt', 'gewachsen'].includes(r.was);
    const text = r.nach === 5 && r.vor < 5 ? ['Blüht!', 'Diese Aufgabe sitzt.'] : r.was === 'gekonnt' ? ['Kannst du schon!', ''] : r.was === 'gelernt' ? ['Eingepflanzt!', 'Morgen schauen wir wieder nach ihr.']
      : r.was === 'gewachsen' ? ['Gewachsen!', ''] : r.was === 'langsam' ? ['Richtig!', 'Wenn du sie ohne Rechnen weißt, blüht sie.'] : ['Richtig!', ''];
    $('meldung').replaceChildren(Object.assign(document.createElement('b'), { textContent: text[0] }), text[1]);
    if (gross) Ton.waechst(); else Ton.richtig(kette);
    if (Ton.sprache) Ton.sag(String(f.antwort));
    inselStufen(0); Welt.richtig(f, gross);
    let warte = text[1] ? 1300 : gross ? 950 : 700;
    if (r.extra.length) { inselStufen(0.05); banner('Regel verstanden!', `${zahl(r.extra.length, 'weitere Aufgabe wächst', 'weitere Aufgaben wachsen')} gleich mit.`, 2600); warte = 1900; }
    const neu = L.ETAPPEN.findIndex((e, i) => !st.deko.includes(i) && L.etappeFertig(st, i));
    if (neu >= 0) { st.deko.push(neu); sichern(); spaeter(() => { Ton.fanfare(); Welt.ansicht('fertig'); Welt.deko(neu, true, true); banner(`${L.ETAPPEN[neu].name}: geschafft!`, L.ETAPPEN[neu].dekoSatz); }, warte); warte += 3400; }
    if (r.nach === 5 && r.vor < 5 && L.bluehen(st) === 55) { spaeter(() => { Ton.fanfare(); Welt.ansicht('fertig'); Welt.feuerwerk(14); banner('Die ganze Insel blüht!', 'Du kannst das kleine Einmaleins auswendig.', 6000); }, warte); warte += 6200; }
    spaeter(weiter, warte);
  }

  function erklaere(f) {
    const t = L.trick(f.a, f.b); phase = 'merken'; puffer = '';
    $('art').textContent = '';
    const l = f.text.map(x => (x === null ? f.antwort : x)).join(' ');
    const b = Object.assign(document.createElement('b'), { textContent: l }), r = Object.assign(document.createElement('span'), { className: 'rechnung', textContent: t.rechnung }), s = Object.assign(document.createElement('span'), { textContent: fest(t.satz) });
    $('meldung').replaceChildren(b, ...(t.rechnung === l ? [] : [r]), s, Object.assign(document.createElement('span'), { textContent: `Tippe jetzt die ${f.antwort} ein.` }));
    male(); tasten(true, false); Welt.ansicht('zeigen'); Welt.kloetze(t, i => Ton.reihe(i));
    Ton.sag(`${f.a} mal ${f.b} ist ${f.a * f.b}`);
  }

  function werte(l) { const u = document.createElement('ul'); u.className = 'werte'; u.append(...l.map(([n, t]) => { const li = document.createElement('li'); li.append(Object.assign(document.createElement('b'), { textContent: n }), Object.assign(document.createElement('span'), { textContent: t })); return li; })); return u; }
  const fakten = l => { const u = document.createElement('ul'); u.className = 'fakten'; u.append(...l.map(k => { const [a, b] = L.teile(k); return Object.assign(document.createElement('li'), { textContent: `${a} × ${b} = ${a * b}` }); })); return u; };
  const absatz = t => Object.assign(document.createElement('p'), { textContent: t });

  function ende() {
    const r = runde; uhrenAus(); sichern(); phase = ''; runde = null;
    if (!r || !r.fragen) return start();
    $('erg-titel').textContent = r.akt ? 'Gut geübt' : 'Runde geschafft';
    const inhalt = [werte([[r.richtig, `von ${r.fragen} richtig`], ...(r.gewachsen.size ? [[r.gewachsen.size, r.gewachsen.size === 1 ? 'Pflanze ist gewachsen' : 'Pflanzen sind gewachsen']] : [])])];
    if (r.gelernt.size) inhalt.push(absatz('Heute eingeprägt:'), fakten([...r.gelernt]));
    const tag = L.heute(), morgen = L.faellig(st, tag + 1).length;
    inhalt.push(absatz(morgen ? `Morgen ${morgen === 1 ? 'wartet 1 Aufgabe' : `warten ${morgen} Aufgaben`} auf dich. Über Nacht merkst du dir vieles besser, deshalb reicht eine Runde am Tag.` : 'Morgen geht es mit neuen Aufgaben weiter. Eine Runde am Tag reicht.'));
    $('erg-inhalt').replaceChildren(...inhalt); $('b-nochmal').textContent = 'Noch eine Runde'; $('b-nochmal').onclick = () => los(letzteOpt);
    Welt.kloetzeWeg(); inselStufen(0); zeige('ergebnis', 'fertig'); Ton.fanfare(); Welt.feuerwerk(4); $('erg-titel').focus();
  }

  /* ---------- Blitzrunde: 60 Sekunden, nur Bekanntes ---------- */
  function blitzStart() {
    const pool = L.ALLE.filter(k => L.stufe(st, k) >= 2);
    if (pool.length < 10) return banner('Noch zu wenige Pflanzen', 'Die Blitzrunde öffnet, sobald 10 Aufgaben wachsen.');
    Ton.wecken(); uhrenAus(); runde = null; kette = 0;
    const schwer = pool.filter(k => L.etappeVon[k] > 0);
    blitz = { pool: schwer.length >= 10 ? [...schwer, ...schwer, ...pool] : pool, punkte: 0, richtig: 0, ende: 0, fehler: new Set(), letzte: null };
    $('spiel').classList.add('blitz'); $('zaehler').textContent = '0'; balken(1); leeren(); zeige('spiel', 'frage');
    $('art').textContent = '60 Sekunden. Wie viel Honig sammelst du?';
    ['3', '2', '1'].forEach((t, i) => spaeter(() => { $('frage').textContent = t; Ton.note(440, 0, 0.15); }, i * 700));
    spaeter(() => { const b = blitz; b.ende = performance.now() + 60000; const takt = () => { if (blitz !== b) return; const x = (b.ende - performance.now()) / 60000; if (x <= 0) return blitzEnde(); balken(x); requestAnimationFrame(takt); }; blitzFrage(); takt(); }, 2100);
  }
  function blitzFrage() { let k; do k = blitz.pool[Math.floor(Math.random() * blitz.pool.length)]; while (k === blitz.letzte); blitz.letzte = k; stelle(L.frageform(st, k, 'neu'), ''); }
  function blitzAntwort(ok, ms) {
    const f = frage, r = st.f[f.k]; r.n++;
    if (ok) {
      kette++; r.ok++; r.ms = [...r.ms, ms].slice(-5); blitz.richtig++; const p = kette >= 10 ? 3 : kette >= 5 ? 2 : 1; blitz.punkte += p;
      male('gut'); $('zaehler').textContent = blitz.punkte; $('meldung').replaceChildren(Object.assign(document.createElement('b'), { textContent: p > 1 ? `${p} Tropfen Honig` : '1 Tropfen Honig' })); Ton.richtig(kette); Welt.richtig(f, false); spaeter(blitzFrage, 260);
    } else { // In der Blitzrunde fällt nichts zurück, aber die Aufgabe kommt heute noch einmal dran
      kette = 0; blitz.fehler.add(f.k); r.due = Math.min(r.due, L.heute()); male('schlecht'); Ton.falsch(); Welt.falsch();
      $('meldung').replaceChildren(Object.assign(document.createElement('b'), { textContent: `${f.a} × ${f.b} = ${f.a * f.b}` })); spaeter(blitzFrage, 1500);
    }
  }
  function blitzEnde() {
    const b = blitz; uhrenAus(); blitz = null; phase = ''; const rekord = b.punkte > st.blitz; if (rekord) st.blitz = b.punkte; sichern();
    $('erg-titel').textContent = rekord ? 'Neuer Rekord!' : 'Zeit um';
    $('erg-inhalt').replaceChildren(werte([[b.punkte, 'Tropfen Honig gesammelt'], [b.richtig, 'Aufgaben richtig'], [st.blitz, 'ist dein Rekord']]), ...(b.fehler.size ? [absatz('Diese kommen beim Üben noch einmal:'), fakten([...b.fehler])] : []));
    $('b-nochmal').textContent = 'Noch einmal'; $('b-nochmal').onclick = blitzStart;
    zeige('ergebnis', 'fertig'); Ton.fanfare(); if (rekord) Welt.feuerwerk(6); $('erg-titel').focus();
  }

  /* ---------- Insel ansehen ---------- */
  let wahl = [6, 7], klotz = false;
  function erkunde(a, b) {
    wahl = [a, b]; klotz = false; Welt.kloetzeWeg(); Welt.frage({ a, b, form: 'mal' }); erkText();
  }
  function erkText() {
    const [a, b] = wahl, t = L.trick(a, b), k = L.key(a, b);
    $('wa').textContent = a; $('wb').textContent = b; $('wp').textContent = `= ${a * b}`;
    $('erk-text').replaceChildren(Object.assign(document.createElement('span'), { className: 'rechnung', textContent: t.rechnung }), Object.assign(document.createElement('span'), { textContent: fest(t.satz) }), Object.assign(document.createElement('small'), { textContent: `${L.ETAPPEN[L.etappeVon[k]].name}, ${STUFEN[L.stufe(st, k)].toLowerCase()}` }));
    $('b-kloetze').textContent = klotz ? 'Pflanzen zeigen' : 'Mit Klötzen zeigen';
  }
  $('b-erkunden').onclick = () => { Ton.wecken(); zeige('erkunden', 'erkunden'); erkunde(...wahl); };
  $('b-zurueck').onclick = start;
  $('b-kloetze').onclick = () => { Ton.wecken(); klotz = !klotz; if (klotz) Welt.kloetze(L.trick(...wahl), i => Ton.reihe(i)); else Welt.kloetzeWeg(); erkText(); };
  document.querySelectorAll('.dreher button').forEach(b => (b.onclick = () => { const i = b.dataset.d[0] === 'a' ? 0 : 1, w = [...wahl]; w[i] = Math.min(10, Math.max(1, w[i] + +b.dataset.d.slice(1))); erkunde(...w); }));
  Welt.beiTipp((a, b) => { Ton.wecken(); Ton.reihe(a); erkunde(a, b); });

  /* ---------- Reihen, Fortschritt, Eltern ---------- */
  const reihen = new Set([7]);
  $('re-wahl').append(...Array.from({ length: 10 }, (_, i) => { const n = i + 1, b = Object.assign(document.createElement('button'), { type: 'button', textContent: n }); b.setAttribute('aria-label', `${n}er-Reihe`); b.setAttribute('aria-pressed', reihen.has(n)); b.onclick = () => { reihen.has(n) ? reihen.delete(n) : reihen.add(n); b.setAttribute('aria-pressed', reihen.has(n)); $('b-reihen-los').disabled = !reihen.size; }; return b; }));
  $('b-reihen').onclick = () => $('d-reihen').showModal();
  $('b-reihen-los').onclick = () => { $('d-reihen').close(); los({ reihen: [...reihen] }); };

  $('b-fortschritt').onclick = () => {
    const bl = L.bluehen(st), zelle = (t, c, tag = 'td') => Object.assign(document.createElement(tag), { textContent: t, className: c }), z = (...x) => { const r = document.createElement('tr'); r.append(...x); return r; };
    $('fo-name').textContent = `${bl} von 55 Aufgaben sitzen`;
    const n = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    $('fo-tafel').replaceChildren(z(zelle('×', '', 'th'), ...n.map(b => zelle(b, '', 'th'))), ...n.map(a => z(zelle(a, '', 'th'), ...n.map(b => { const s = L.stufe(st, L.key(a, b)), c = zelle(a * b, 's' + s); c.title = `${a} × ${b}: ${STUFEN[s]}`; return c; }))));
    $('fo-legende').replaceChildren(...STUFEN.map((t, i) => { const l = document.createElement('li'); l.append(Object.assign(document.createElement('i'), { className: 's' + i }), t); return l; }));
    const tag = L.heute(), s = L.serie(st, tag), g = Object.entries(st.f).filter(([, f]) => f.n), ges = g.reduce((x, [, f]) => x + f.n, 0), gut = g.reduce((x, [, f]) => x + f.ok, 0);
    const wackel = g.filter(([, f]) => f.n - f.ok > 0 && f.s < 5).sort((x, y) => y[1].n - y[1].ok - (x[1].n - x[1].ok)).slice(0, 6).map(x => x[0]);
    $('fo-text').replaceChildren(...(ges ? [werte([[st.tage.length, st.tage.length === 1 ? 'Tag geübt' : 'Tage geübt'], [s, s === 1 ? 'Tag in Folge' : 'Tage in Folge'], [ges, 'Aufgaben beantwortet'], [`${Math.round((gut / ges) * 100)}%`, 'davon richtig'], [st.blitz, 'Rekord in der Blitzrunde']]), ...(wackel.length ? [absatz('Hier hakt es noch:'), fakten(wackel)] : [])] : [absatz('Noch ist die Tafel leer. Nach der ersten Runde siehst du hier, welche Aufgaben schon wachsen.')]));
    $('d-fortschritt').showModal();
  };

  const tonKnopf = () => $('b-ton').setAttribute('aria-pressed', st.ein.ton);
  $('b-ton').onclick = () => { st.ein.ton = Ton.an = !st.ein.ton; tonKnopf(); sichern(); if (Ton.an) { Ton.wecken(); setTimeout(() => Ton.richtig(2), 80); } }; tonKnopf();

  const elMeldung = t => ($('el-meldung').textContent = t);
  let loeschen = false;
  const einst = () => {
    document.querySelectorAll('#tempo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === st.ein.tempo));
    for (const k of ['zeit', 'umkehr', 'sprache']) $('e-' + k).checked = st.ein[k];
    loeschen = false; $('b-reset').textContent = 'Alles löschen';
  };
  $('b-eltern').onclick = () => { einst(); elMeldung(''); $('code').value = ''; $('d-eltern').showModal(); };
  document.querySelectorAll('#tempo button').forEach(b => (b.onclick = () => { st.ein.tempo = b.dataset.w; einst(); sichern(); }));
  for (const k of ['zeit', 'umkehr', 'sprache']) $('e-' + k).onchange = e => { st.ein[k] = e.target.checked; Ton.sprache = st.ein.sprache; sichern(); if (k === 'sprache' && e.target.checked) Ton.sag('sechs mal sieben'); };
  $('d-eltern').addEventListener('close', () => start());
  $('b-kopieren').onclick = async () => {
    const code = btoa(JSON.stringify(st));
    try { await navigator.clipboard.writeText(code); elMeldung('Code kopiert.'); } catch (e) { $('code').value = code; $('code').select(); elMeldung('Der Code steht im Feld. Kopiere ihn von dort.'); }
  };
  $('b-laden').onclick = () => {
    try { const roh = JSON.parse(atob($('code').value.trim())); if (!roh || roh.v !== 1 || !roh.f) throw 0; st = L.ladeStand(roh); Ton.an = st.ein.ton; Ton.sprache = st.ein.sprache; tonKnopf(); sichern(); einst(); elMeldung('Spielstand geladen.'); }
    catch (e) { elMeldung('Dieser Code ist unvollständig. Kopiere ihn noch einmal ganz.'); }
  };
  $('b-reset').onclick = () => {
    if (!loeschen) { loeschen = true; $('b-reset').textContent = 'Wirklich alles löschen?'; return; }
    const ein = st.ein; st = L.neuerStand(); st.ein = ein; sichern(); einst(); elMeldung('Der Spielstand ist gelöscht.');
  };

  /* ---------- Eingabe ---------- */
  $('b-los').onclick = () => los();
  $('b-blitz').onclick = blitzStart;
  $('b-fertig').onclick = start;
  $('b-ende').onclick = () => { if (runde && runde.fragen) ende(); else start(); };
  $('tastatur').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; e.preventDefault(); druck(b); });
  $('tastatur').addEventListener('click', e => { if (e.detail === 0) { const b = e.target.closest('button'); if (b && !b.disabled) druck(b); } });
  function druck(b) { Ton.wecken(); if (b.dataset.t === 'hilfe') { if (phase === 'frage' && !blitz) { puffer = ''; auswerten(false); } } else tippe(b.dataset.t || b.textContent); }
  addEventListener('click', () => Ton.wecken()); // iOS gibt den Ton erst nach einem vollständigen Tippen frei
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (ansicht === 'spiel') {
      if (/^\d$/.test(e.key)) { e.preventDefault(); Ton.wecken(); tippe(e.key); } else if (e.key === 'Backspace') { e.preventDefault(); tippe('weg'); } else if (e.key === 'Escape') $('b-ende').click();
    } else if (e.key === 'Escape' && ansicht === 'erkunden') start();
  });
  // Wer die Seite kurz verlässt, soll nicht als langsam gelten
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { seit = performance.now(); if (ansicht === 'start' && !document.querySelector('dialog[open]')) start(); } });
  new ResizeObserver(raender).observe(document.body);
  addEventListener('resize', raender);
  // Ändert sich die Höhe der Tafel, rückt die Insel nach
  const tafelMass = new ResizeObserver(raender); for (const i of ['spiel', 'ergebnis', 'erkunden']) tafelMass.observe($(i));

  (async () => {
    da3d = await Welt.start($('welt')).catch(e => { console.error(e); return false; });
    start(); Welt.sofort(); Welt.raender({}, true);
    document.body.classList.remove('laedt');
    if (!da3d) { $('welt').remove(); banner('Ohne 3D-Insel', 'Dieses Gerät kann die Insel nicht anzeigen. Üben klappt trotzdem.', 6000); }
  })();
})();
