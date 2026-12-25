// Baut die Erweiterungen an das Grundspiel an. Jede hängt nur an Ereignissen der App.
import { Parkplatz } from './fahrzeuge/parken.js';
import { seiteGarage } from './ui/seiten/garage.js';
import { STELLPLATZ } from './fahrzeuge/daten.js';
import { Basisbau } from './world/basisbau.js';
import { seiteBasisbau, seiteWetter, seiteRuhe } from './ui/seiten/basisbau.js';

import { Verbindung } from './papa/verbindung.js';
import { richteAufnahmenEin } from './modi/aufnahme.js';

export function erweitere(a) {
  richteAufnahmenEin(a); a.verbindung = new Verbindung(a);
  a.parkplatz = new Parkplatz(a); a.on('garage', (o = {}) => a.oeffne(seiteGarage, { ...o }));
  a.basisbau = new Basisbau(a); a.on('editor', (id) => a.spiel.editor(typeof id === 'string' ? id : a.sp.s.strecken.filter((q) => q.gebiet === a.gebiet.def.id).at(-1)?.id)); a.on('basisbau', () => a.oeffne(seiteBasisbau)); a.on('wetter', () => a.oeffne(seiteWetter)); a.on('ruhe', () => a.oeffne(seiteRuhe)); a.on('parcours', () => a.spiel.training(a.gebiet.def.strecken.find((q) => q.id === 'wa_training') && { id: 'wa_training', name: 'Trainingsparcours', gebiet: 'wald' }));
  a.on('punkte', (r) => { r.push(...a.basisbau.punkte()); r.push(...a.parkplatz.punkte()); const p = STELLPLATZ[a.gebiet.def.id].schild || STELLPLATZ[a.gebiet.def.id].punkt; if (p) r.push({ id: 'garage', x: p[0], y: a.gebiet.kol.boden(p[0], p[1], a.gebiet.h(p[0], p[1]) + 1) + 1.3, z: p[1], r: 2.8, name: a.gebiet.def.basisgebiet ? 'Garage' : 'Fahrzeuge', text: 'Kaufen, warten, beladen, losfahren', fn: () => a.melde('garage') }); });
}
