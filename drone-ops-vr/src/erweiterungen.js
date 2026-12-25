// Baut die Erweiterungen an das Grundspiel an. Jede hängt nur an Ereignissen der App.
import { Parkplatz } from './fahrzeuge/parken.js';
import { seiteGarage } from './ui/seiten/garage.js';
import { STELLPLATZ } from './fahrzeuge/daten.js';

export function erweitere(a) {
  a.parkplatz = new Parkplatz(a); a.on('garage', (o = {}) => a.oeffne(seiteGarage, { ...o }));
  a.on('punkte', (r) => { r.push(...a.parkplatz.punkte()); const p = STELLPLATZ[a.gebiet.def.id].schild || STELLPLATZ[a.gebiet.def.id].punkt; if (p) r.push({ id: 'garage', x: p[0], y: a.gebiet.kol.boden(p[0], p[1], a.gebiet.h(p[0], p[1]) + 1) + 1.3, z: p[1], r: 2.8, name: a.gebiet.def.basisgebiet ? 'Garage' : 'Fahrzeuge', text: 'Kaufen, warten, beladen, losfahren', fn: () => a.melde('garage') }); });
}
