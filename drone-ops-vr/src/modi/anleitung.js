// Interaktive Einführung: führt Schritt für Schritt bis zum ersten Flug.
import { WERKSTATT_ORT as W } from '../core/app.js';
export class Anleitung {
  constructor(app) { this.app = app; this.sagte = {}; app.on('gehenBeginn', () => this.pruefe()); }
  get an() { const s = this.app.sp.s; return !s.kreativ && !s.gesehen.anleitung; }
  get stand() { const s = this.app.sp.s; return this.app.sp.drohne.montiert === false ? 0 : !s.missionen.w01?.geschafft ? 1 : 2; }
  sag(id, text, wer = 'Ida') { if (this.sagte[id]) return; this.sagte[id] = true; this.app.ton.sprich(id, { text, wer }); }
  pruefe() { if (!this.an || !this.app.werkstatt) return; const n = this.stand; if (n === 0) this.sag('tut_montage', 'Hallo, ich bin Ida. Ich habe deine Drohne zerlegt und gereinigt. Bau sie am Montagetisch selbst zusammen, dann kennst du jede Schraube.'); if (n === 1) this.sag('tut_start', 'Sehr gut, sie ist fertig. Geh zum Missionsbildschirm und starte deinen ersten Flug. Henrik wartet am Funk.'); if (n === 2) { this.app.sp.s.gesehen.anleitung = true; this.app.sp.geaendert(); this.sag('tut_ende', 'Ab jetzt entscheidest du. Neue Einsätze stehen auf dem Missionsbildschirm, Teile liegen im Regal, und an der Wandkarte wählst du andere Gebiete.'); } }
  text() { if (!this.an || !this.app.werkstatt) return null; return ['Geh zum Montagetisch in der Hallenmitte und bau deine Drohne zusammen.', 'Geh zum großen Missionsbildschirm und starte „Der erste Flug“.'][this.stand] ?? null; }
  ziel() { if (!this.an) return null; return [{ x: W.x - 2, y: W.y + 1.25, z: W.z - 2.6 }, { x: W.x + 3.2, y: W.y + 1.5, z: W.z - 7.3 }][this.stand] || null; }
}
