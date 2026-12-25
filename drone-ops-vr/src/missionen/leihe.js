// Stellt eine passende Leihdrohne aus dem Bestand von Henrik zusammen.
import { neueDrohne, berechne, KLASSEN, TEILE, TEIL } from '../drone/daten.js';
import { eignung } from './einsatz.js';

const WUNSCH = [['licht', 'l2', (b) => b.licht], ['gehaeuse', 'g2', (b) => b.dicht], ['schwimmer', 'w1', (b) => b.schwimmt], ['kamera', 'k4', (b) => b.waerme]];
export function leihdrohne(m) {
  const b = m.braucht || {}; for (const kl of ['scout', 'rescue', 'titan', 'alpine', 'storm', 'builder', 'explorer']) { const d = neueDrohne(kl, 0, `Leihdrohne ${KLASSEN.find((k) => k.id === kl).name}`); for (const [a, id, f] of WUNSCH) if (f(b)) d.teile[a] = id; for (const akku of [d.teile.akku, 'a2', 'a3', 'a4', 'a5']) { d.teile.akku = akku; const w = berechne(d); if (!eignung(m, w).length && w.minuten >= (b.minuten || 3.5) && minutenMitLast(w, b.last || 0) >= 4.5) return d; } } return neueDrohne('explorer', 0, 'Leihdrohne Explorer');
}
/** Flugzeit in Minuten, wenn dauerhaft eine Last am Haken hängt */
export const minutenMitLast = (w, last) => w.wh / (6 + w.kP * Math.pow((w.masse + last) * 9.81, 1.5) / 10) * 6;
/** Vorschläge, welche Teile eine ungeeignete Drohne tauglich machen */
export function vorschlaege(m, d) { const r = []; for (const [art, A] of Object.entries(TEILE)) for (const t of A.liste) { if (d.teile[art] === t.id) continue; const alt = eignung(m, berechne(d)).length, neu = eignung(m, berechne({ ...d, teile: { ...d.teile, [art]: t.id } })).length; if (neu < alt) { r.push(TEIL[t.id]); break; } } return r; }
