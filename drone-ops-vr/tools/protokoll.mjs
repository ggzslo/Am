// Schreibt docs/4-Pruefprotokoll.md aus den Ergebnissen von Einheitstests, Testpiloten und Browsertests (.cache).
import fs from 'node:fs'; const l = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } }, J = (d) => fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(l(`${d}/${f}`))) : [];
const E = l('.cache/einheit.txt'), M = l('.cache/bot1.txt'), A = l('.cache/bot2.txt'), B = J('.cache/lauf'), P = J('.cache/lauf-paket'); const z = (L) => L.map((r) => `### ${r.titel}\n\n| Prüfung | Ergebnis |\n|---|---|\n${r.punkte.map(([n, o]) => `| ${n} | ${o ? 'bestanden' : 'NICHT bestanden'} |`).join('\n')}${r.abbruch ? `\n| Abbruch: ${r.abbruch.split('\n')[0]} | NICHT bestanden |` : ''}\n| Meldungen in der Browserkonsole | ${r.konsole.length ? r.konsole.length : 'keine'} |\n`).join('\n');
const W = B.concat().filter((r) => /welten/.test(r.teil)).flatMap((r) => r.extra || []), N = { wald: 'Wald und Flugplatz', industrie: 'Industriegelände', berge: 'Berglandschaft', kueste: 'Küstenregion', rennpark: 'Rennpark', emsland: 'Emsland' }, S = P.find((r) => r.teil === 'server')?.extra, kn = B.filter((r) => /knoepfe/.test(r.teil)).map((r) => r.extra), alle = [...B, ...P], n = alle.reduce((a, r) => a + r.punkte.length, 0), f = alle.reduce((a, r) => a + r.punkte.filter((q) => !q[1]).length + (r.abbruch ? 1 : 0), 0);
const unit = [...E.matchAll(/^(not )?ok \d+ - (.+)$/gm)].map((m) => `| ${m[2]} | ${m[1] ? 'NICHT bestanden' : 'bestanden'} |`).join('\n');
fs.writeFileSync('docs/4-Pruefprotokoll.md', `# Prüfprotokoll

Stand: ${new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}, Version ${JSON.parse(l('package.json')).version}. Diese Datei wird aus den Testergebnissen erzeugt.

## Das Wichtigste zuerst

**Auf einer echten Meta Quest 2 wurde noch nicht getestet.** Die VR-Prüfungen liefen in einem Browser mit einer nachgestellten Quest 2 und zwei Touch-Controllern. Damit ist die Bedienung geprüft, nicht die Bildrate. Ob 72 Bilder pro Sekunde stabil erreicht werden, zeigt erst der Test in der Brille.

| Bereich | Umfang | Ergebnis |
|---|---|---|
| Browser und VR | ${n} Prüfpunkte in ${alle.length} Läufen | ${f ? f + ' nicht bestanden' : 'alle bestanden'} |
| Knöpfe | ${kn.reduce((a, k) => a + (k?.klicks || 0), 0)} automatische Klicks | ${B.filter((r) => /knoepfe/.test(r.teil)).every((r) => r.punkte.every((q) => q[1])) ? 'kein Fehler, kein Knopf ohne Funktion' : 'siehe unten'} |
| Einsätze | Testpilot fliegt alle Einsätze | ${M.match(/\d+ von \d+ Einsätzen geschafft/)?.[0] || 'kein Ergebnis'} |
| Zufallsaufträge | Testpilot in sechs Gebieten | ${[...A.matchAll(/(\d+) von (\d+) Aufträgen/g)].reduce((a, m) => [a[0] + +m[1], a[1] + +m[2]], [0, 0]).join(' von ')} geflogen |
| Einheitstests | Daten, Spielstand, Einsatzleitung | ${E.match(/# pass (\d+)/)?.[1]} bestanden, ${E.match(/# fail (\d+)/)?.[1]} nicht bestanden |

Der Testpilot steuert dieselbe Flugphysik und dieselben Einsätze wie im Spiel, aber über berechnete Steuerbefehle. Er beweist, dass jeder Einsatz lösbar ist. Ob der Schwierigkeitsgrad für Leni passt, zeigt nur das Spielen.

## Rechenaufwand je Gebiet

Gemessen auf der Stufe „Mittel“, das ist die Vorgabe für die Brille. Zum Vergleich: Metas Entwicklerseiten nennen für die Quest 2 je nach Spiel etwa 80 bis 600 Zeichenaufrufe und 750.000 bis 1 Million Dreiecke je Bild.

| Gebiet | Zeichenaufrufe | Dreiecke | Spiellogik je Bild |
|---|---|---|---|
${W.map((w) => `| ${N[w.gebiet]} | ${w.zeichenaufrufe} | ${w.dreiecke.toLocaleString('de-DE')} | ${String(w.spiellogikMs).replace('.', ',')} ms |`).join('\n')}

Die Spiellogik wurde auf dem Testrechner gemessen, nicht in der Brille. Zeichenaufrufe und Dreiecke gelten für ein Auge. In VR verdoppeln sie sich, dazu kommt draußen gelegentlich die Schattenkarte mit etwa 50 Aufrufen.
${S ? `\nErster Start vom Webserver: ${String(S.uebertragenMB).replace('.', ',')} MB übertragen (mit Vorspann und Smartphone-Seite).\n` : ''}
## Einheitstests

| Prüfung | Ergebnis |
|---|---|
${unit}

## Browser- und VR-Tests

${z(B.filter((r) => r.teil !== 'server'))}
## Tests am fertigen Paket

Das Paket wurde mit \`install.php\` auf einem Apache 2.4 mit PHP 8.3 eingerichtet und dort gespielt, mit denselben Serverregeln wie auf IONOS.

${z(P)}
## Nicht geprüft

- Bildrate, Wärme und Akkulaufzeit auf einer echten Quest 2
- Lesbarkeit der Schrift und Größenverhältnisse in der echten Brille
- Übelkeit beim Gleiten und in der Pilotenansicht
- Der Webspace bei IONOS selbst
- Smartphones mit Safari (iPhone). Getestet wurde mit Chromium in Handygröße.
- Echte Gamepads. Getestet wurde mit nachgestellten Eingaben.
`);
