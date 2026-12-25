# DRONE OPS VR – Leni: Master of the Sky

WebXR-Drohnenspiel für die Meta Quest 2 und den Bildschirm. Reines JavaScript mit three.js, dazu eine PHP-Datei für die Einsatzleitung am Smartphone.

## Loslegen

```
npm install
npm run dev            # Entwicklungsserver auf http://127.0.0.1:5173
php -S 127.0.0.1:8099 -t public   # nur für die Einsatzleitung
```

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run build` | baut das Spiel nach `dist` |
| `npm test` | Einheitstests |
| `npm run test:missionen` | Testpilot fliegt alle Einsätze |
| `npm run test:browser` | Knöpfe, Spielabläufe, nachgestellte Quest 2 (Entwicklungsserver muss laufen, Playwright nötig) |
| `npm run assets` | Oberflächen und Karten neu erzeugen |
| `npm run sprache` | Sprachdateien neu erzeugen (Piper nötig, siehe Kopf der Datei) |
| `npm run protokoll` | Prüfprotokoll aus den letzten Testergebnissen schreiben |
| `npm run zip` | fertiges Lieferpaket nach `lieferung` |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/core` | App, Spielablauf, Eingabe, Kollision, Speicher, Ton |
| `src/drone` | Bauteile, Flugphysik, Modelle |
| `src/world` | Gelände, sechs Gebiete, Werkstatt, Basisbau |
| `src/gfx` | Materialien, Himmel und Wetter, Vegetation |
| `src/modi` | Fliegen, Gehen, Montage, Fahren, Editor, Foto, Vorspann |
| `src/missionen` | 60 Einsätze und Zufallsaufträge |
| `src/strecke`, `src/fahrzeuge` | Rennstrecken, Fahrzeuge |
| `src/ui`, `src/vr` | Bedientafeln, Anzeigen, VR-Hände |
| `src/papa`, `public/api` | Einsatzleitung am Smartphone |
| `tests`, `tools` | Prüfungen, Werkzeuge |

Anleitungen stehen in `docs`.
