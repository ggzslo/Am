# Malinsel

Lernspiel für das kleine Einmaleins. Jede der 55 Aufgaben ist ein Beet auf einer 3D-Insel und wächst mit dem Können.

**Starten:** `index.html` doppelklicken oder den Ordner auf einen beliebigen Webspace laden. Kein Build, keine externen Dienste, keine Cookies. Der Spielstand liegt im Browser (localStorage).

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/lernen.js` | Lernlogik: Etappen, Rechentricks, Wiederholungsplan (ohne DOM) |
| `js/welt.js` | 3D-Insel mit three.js, alle Modelle entstehen im Code |
| `js/app.js` | Ablauf und Oberfläche |
| `js/ton.js` | Klänge und Vorlesen |
| `malinsel.zip` | Installer für den Webspace (`install.php`), gebaut mit `python3 Einmaleins/paket/bauen.py` |
| `tests/` | `node --test Einmaleins/tests/*.test.js` |

## Lernsystem

1. **55 statt 100:** 6 × 7 und 7 × 6 zählen als eine Aufgabe und wachsen gemeinsam.
2. **Sieben Etappen,** von leicht nach schwer: Einer und Zehner, Verdoppeln, Fünfer, Quadratzahlen, Neuner, Dreier und Vierer, Harte Nüsse (6 × 7, 6 × 8, 7 × 8).
3. **Erst fragen, dann erklären:** Was das Kind schon kann, wird übersprungen. Unbekanntes kommt mit Rechentrick und Klötzen.
4. **Einprägen:** drei richtige Antworten mit wachsendem Abstand in derselben Runde.
5. **Wiederholen:** nach 1, 2, 4 und 10 Tagen, danach immer seltener. Bei Fehlern eine Stufe zurück.
6. **Tempo:** Zum Blühen muss die Antwort schnell kommen. Die Grenze richtet sich nach dem Tipptempo bei Einer- und Zehneraufgaben und ist abschaltbar.

Der Richtwert „zwei Wochen eingeprägt, drei Wochen sicher“ stammt aus einer Simulation mit einem einfachen Vergessensmodell (siehe Tests), nicht aus einer Studie mit Kindern.

## Bibliotheken (liegen in `vendor/`)

- three.js 0.180.0 (MIT), gebündelt mit `esbuild --bundle --minify --format=iife --global-name=THREE` aus `three`, `RoundedBoxGeometry` und `BufferGeometryUtils`
- Schriften Bagel Fat One und Andika (SIL Open Font License)
