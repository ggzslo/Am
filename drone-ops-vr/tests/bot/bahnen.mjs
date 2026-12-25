// Prüft alle Rennstrecken: Ideallinie frei von festen Hindernissen, Tore passierbar.
import * as THREE from 'three';
import { Gebiet, GEBIETE } from '../../src/world/gebiet.js';
import { ausGebiet, Strecke, Bahn } from '../../src/strecke/strecke.js';
let schlecht = 0; const nur = process.argv.slice(2);
for (const id of nur.length ? nur : Object.keys(GEBIETE)) {
  const g = await Gebiet.daten(id); g.baueWelt();
  for (const s of g.def.strecken || []) {
    const S = new Strecke(ausGebiet({ ...s, gebiet: id }, (x, z) => Math.max(g.d.hoehe(x, z), g.def.wasserY ?? -99)), g.kol), st = s.start || [S.tore[0].x - Math.sin(S.tore[0].ry) * 14, S.tore[0].z - Math.cos(S.tore[0].ry) * 14], b = new Bahn(S, 1, (x, z) => g.d.hoehe(x, z), { x: st[0], y: g.d.hoehe(...st) + 0.6, z: st[1] }); const orte = new Map(), q = new THREE.Vector3();
    for (let d = 2; d < b.laenge; d += 0.7) { b.ort(d, q); const p = { x: q.x, y: q.y, z: q.z }, c = g.kol.kugel(p, 0.42); if (c && !c.boden && !(c.k?.strecke && c.k.typ === 'box' && c.k.hy > 0.5 && false)) { const k = `${Math.round(q.x / 6) * 6},${Math.round(q.z / 6) * 6}`; if (!orte.has(k)) orte.set(k, `${c.k.strecke ? 'Streckenteil' : c.k.baum ? 'Baum' : c.k.typ} bei ${q.x.toFixed(0)},${q.y.toFixed(1)},${q.z.toFixed(0)} (Tor ${(b.index(d) / b.abschnitt).toFixed(1)})`); } }
    console.log(`${id}/${s.id}: ${S.tore.length} Tore, ${b.laenge.toFixed(0)} m${orte.size ? '\n   ' + [...orte.values()].join('\n   ') : ', frei'}`); schlecht += orte.size; S.entferne();
  }
}
process.exitCode = schlecht ? 1 : 0;
