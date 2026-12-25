// Dauertest der Tagesaufträge: viele Zufallsaufträge je Gebiet fliegen lassen.
import { spawn } from 'node:child_process';
import { Gebiet, GEBIETE } from '../../src/world/gebiet.js';
import { auftrag } from '../../src/missionen/auftraege.js';
import { fliege } from './pilot.mjs';
const [r, n = '60'] = process.argv.slice(2);
if (!r || /^\d+$/.test(r)) { let c = 0; await Promise.all(Object.keys(GEBIETE).map((x) => new Promise((ok) => spawn(process.execPath, [process.argv[1], x, r || n], { stdio: 'inherit' }).on('exit', (q) => { c += q ? 1 : 0; ok(); })))); process.exit(c ? 1 : 0); }
const g = await Gebiet.daten(r); g.baueWelt(); let gut = 0, zeit = 0; for (let i = 1; i <= +n; i++) { const m = auftrag(i * 17, 1 + (i * 7) % 40, [r]), e = fliege(m, g, { maxZeit: 600 }); if (e.ok) { gut++; zeit += e.zeit; } else console.log(`  ${r} ${m.id} ${m.name}: ${m.kurz} Schritt ${e.schritt}\n     ${e.log.slice(0, 3).join('\n     ')}`); }
console.log(`${r}: ${gut} von ${n} Aufträgen geflogen, im Schnitt ${(zeit / gut).toFixed(0)} s`); process.exitCode = gut === +n ? 0 : 1;
