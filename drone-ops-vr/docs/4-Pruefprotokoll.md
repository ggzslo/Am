# Prüfprotokoll

Stand: 25.12.2026, Version 1.0.0. Diese Datei wird aus den Testergebnissen erzeugt.

## Das Wichtigste zuerst

**Auf einer echten Meta Quest 2 wurde noch nicht getestet.** Die VR-Prüfungen liefen in einem Browser mit einer nachgestellten Quest 2 und zwei Touch-Controllern. Damit ist die Bedienung geprüft, nicht die Bildrate. Ob 72 Bilder pro Sekunde stabil erreicht werden, zeigt erst der Test in der Brille.

| Bereich | Umfang | Ergebnis |
|---|---|---|
| Browser und VR | 136 Prüfpunkte in 14 Läufen | alle bestanden |
| Knöpfe | 4182 automatische Klicks | kein Fehler, kein Knopf ohne Funktion |
| Einsätze | Testpilot fliegt alle Einsätze | 60 von 60 Einsätzen geschafft |
| Zufallsaufträge | Testpilot in sechs Gebieten | 360 von 360 geflogen |
| Einheitstests | Daten, Spielstand, Einsatzleitung | 18 bestanden, 0 nicht bestanden |

Der Testpilot steuert dieselbe Flugphysik und dieselben Einsätze wie im Spiel, aber über berechnete Steuerbefehle. Er beweist, dass jeder Einsatz lösbar ist. Ob der Schwierigkeitsgrad für Leni passt, zeigt nur das Spielen.

## Rechenaufwand je Gebiet

Gemessen auf der Stufe „Mittel“, das ist die Vorgabe für die Brille. Zum Vergleich: Metas Entwicklerseiten nennen für die Quest 2 je nach Spiel etwa 80 bis 600 Zeichenaufrufe und 750.000 bis 1 Million Dreiecke je Bild.

| Gebiet | Zeichenaufrufe | Dreiecke | Spiellogik je Bild |
|---|---|---|---|
| Wald und Flugplatz | 86 | 179.308 | 0,18 ms |
| Industriegelände | 54 | 133.258 | 0,27 ms |
| Berglandschaft | 65 | 121.990 | 0,23 ms |
| Küstenregion | 46 | 106.178 | 0,15 ms |
| Rennpark | 47 | 138.022 | 0,22 ms |
| Emsland | 50 | 119.294 | 0,2 ms |

Die Spiellogik wurde auf dem Testrechner gemessen, nicht in der Brille. Zeichenaufrufe und Dreiecke gelten für ein Auge. In VR verdoppeln sie sich, dazu kommt draußen gelegentlich die Schattenkarte mit etwa 50 Aufrufen.

Erster Start vom Webserver: 10,7 MB übertragen (mit Vorspann und Smartphone-Seite).

## Einheitstests

| Prüfung | Ergebnis |
|---|---|
| mindestens 50 Einsätze, alle mit gültigen Daten | bestanden |
| 500 Zufallsaufträge mit gültigen Daten | bestanden |
| sechs Gebiete, zehn Drohnenklassen, alle flugfähig | bestanden |
| jede Mission der Geschichte ist der Reihe nach erreichbar | bestanden |
| Sprachdateien vollständig und textgleich | bestanden |
| Bauten stehen auf keinem Einsatzort und keiner Strecke des Flugplatzes | bestanden |
| Spielstand: neu, sichern, einlesen, beschädigt | bestanden |
| Rundkurse für Fahrzeuge vorhanden | bestanden |
| Einsatzleitung: private Sitzung | bestanden |

## Browser- und VR-Tests

### Karriere am Bildschirm

| Prüfung | Ergebnis |
|---|---|
| Vorspann mit Taste übersprungen | bestanden |
| 2500 Münzen zum Start | bestanden |
| Laufen mit W | bestanden |
| Vier Motoren mit der Maus eingesetzt | bestanden |
| Schrauben mit der Maus festgezogen | bestanden |
| Erste Drohne fertig gebaut | bestanden |
| Flug mit dem Gamepad | bestanden |
| Pause mit Esc | bestanden |
| In der Pause steht alles | bestanden |
| Sicherheitsabfrage bleibt stehen | bestanden |
| Einsatz abgebrochen, wieder zu Fuß | bestanden |
| Startseite zeigt den Spielstand | bestanden |
| Fortschritt nach Neuladen da | bestanden |
| Kein Vorspann beim zweiten Mal | bestanden |
| Meldungen in der Browserkonsole | keine |

### Knöpfe, neuer Spielstand

| Prüfung | Ergebnis |
|---|---|
| 1036 Klicks auf 97 Seitenzuständen ohne Fehler | bestanden |
| Kein Knopf ohne Funktion | bestanden |
| Alle Seiten in der Zeit geprüft | bestanden |
| Meldungen in der Browserkonsole | keine |

### Knöpfe, voller Spielstand

| Prüfung | Ergebnis |
|---|---|
| 3146 Klicks auf 239 Seitenzuständen ohne Fehler | bestanden |
| Kein Knopf ohne Funktion | bestanden |
| Alle Seiten in der Zeit geprüft | bestanden |
| Meldungen in der Browserkonsole | keine |

### Kreativmodus und Basisbau

| Prüfung | Ergebnis |
|---|---|
| Kreativmodus: alles frei | bestanden |
| Zu Fuß zu arbeitsplatz | bestanden |
| Zu Fuß zu tarnnetz | bestanden |
| Zu Fuß zu container | bestanden |
| Zu Fuß zu turm | bestanden |
| Zu Fuß zu solar | bestanden |
| Zu Fuß zu holzhaus | bestanden |
| Zu Fuß zu zufahrt | bestanden |
| Zu Fuß zu fahrzeughalle | bestanden |
| Zu Fuß zu wetter | bestanden |
| Zu Fuß zu hangar2 | bestanden |
| Zu Fuß zu training | bestanden |
| Zu Fuß zu kontrollzentrum | bestanden |
| Zu Fuß zu untergrund | bestanden |
| Training mit allen Bauten | bestanden |
| Meldungen in der Browserkonsole | keine |

### Quest 2: Werkstatt

| Prüfung | Ergebnis |
|---|---|
| VR-Knopf ist da | bestanden |
| VR-Sitzung läuft | bestanden |
| Stereobild mit zwei Augen | bestanden |
| Vorspann übersprungen, Werkstatt erreicht | bestanden |
| Beide Controller erkannt | bestanden |
| Augenhöhe passt | bestanden |
| Teleport | bestanden |
| Schrittweise drehen | bestanden |
| Menü mit Y | bestanden |
| Einstellungen per Zeigestrahl | bestanden |
| Menü geschlossen | bestanden |
| Montagetisch | bestanden |
| Bauteil mit der Hand gegriffen und eingesetzt | bestanden |
| Schraubschritt erreicht | bestanden |
| Schrauber in der Hand | bestanden |
| Schraube mit dem Schrauber festgezogen | bestanden |
| Automatik nimmt bei niedriger Bildrate Aufwand heraus | bestanden |
| VR sauber beendet | bestanden |
| Meldungen in der Browserkonsole | keine |

### Quest 2: Fahrzeug und Editor

| Prüfung | Ergebnis |
|---|---|
| VR-Knopf ist da | bestanden |
| VR-Sitzung läuft | bestanden |
| Stereobild mit zwei Augen | bestanden |
| Vorspann übersprungen, Werkstatt erreicht | bestanden |
| Beide Controller erkannt | bestanden |
| Augenhöhe passt | bestanden |
| Am Steuer | bestanden |
| Gas mit dem Trigger | bestanden |
| Streckeneditor | bestanden |
| Bauteil gewählt | bestanden |
| Bauteil abgelegt | bestanden |
| Automatik nimmt bei niedriger Bildrate Aufwand heraus | bestanden |
| VR sauber beendet | bestanden |
| Meldungen in der Browserkonsole | keine |

### Quest 2: Flug, Foto, Zeitlupe

| Prüfung | Ergebnis |
|---|---|
| VR-Knopf ist da | bestanden |
| VR-Sitzung läuft | bestanden |
| Stereobild mit zwei Augen | bestanden |
| Vorspann übersprungen, Werkstatt erreicht | bestanden |
| Beide Controller erkannt | bestanden |
| Augenhöhe passt | bestanden |
| Flug beginnt | bestanden |
| Countdown läuft | bestanden |
| Steigen und Vorwärtsflug mit den Sticks | bestanden |
| Alle vier Ansichten mit B | bestanden |
| Pause hält den Flug an | bestanden |
| Fotokamera in der Hand | bestanden |
| Foto ausgelöst | bestanden |
| Zurück im Flug | bestanden |
| Zeitlupe | bestanden |
| Zeitlupe beendet | bestanden |
| Automatik nimmt bei niedriger Bildrate Aufwand heraus | bestanden |
| VR sauber beendet | bestanden |
| Meldungen in der Browserkonsole | keine |

### Gebiete 1 bis 3

| Prüfung | Ergebnis |
|---|---|
| wald: 86 Zeichenaufrufe, 179 Tsd. Dreiecke | bestanden |
| industrie: 54 Zeichenaufrufe, 133 Tsd. Dreiecke | bestanden |
| berge: 65 Zeichenaufrufe, 122 Tsd. Dreiecke | bestanden |
| Meldungen in der Browserkonsole | keine |

### Gebiete 4 bis 6

| Prüfung | Ergebnis |
|---|---|
| kueste: 46 Zeichenaufrufe, 106 Tsd. Dreiecke | bestanden |
| rennpark: 47 Zeichenaufrufe, 138 Tsd. Dreiecke | bestanden |
| emsland: 50 Zeichenaufrufe, 119 Tsd. Dreiecke | bestanden |
| Meldungen in der Browserkonsole | keine |

## Tests am fertigen Paket

Das Paket wurde mit `install.php` auf einem Apache 2.4 mit PHP 8.3 eingerichtet und dort gespielt, mit denselben Serverregeln wie auf IONOS.

### Karriere am Bildschirm

| Prüfung | Ergebnis |
|---|---|
| Vorspann mit Taste übersprungen | bestanden |
| 2500 Münzen zum Start | bestanden |
| Laufen mit W | bestanden |
| Vier Motoren mit der Maus eingesetzt | bestanden |
| Schrauben mit der Maus festgezogen | bestanden |
| Erste Drohne fertig gebaut | bestanden |
| Flug mit dem Gamepad | bestanden |
| Pause mit Esc | bestanden |
| In der Pause steht alles | bestanden |
| Sicherheitsabfrage bleibt stehen | bestanden |
| Einsatz abgebrochen, wieder zu Fuß | bestanden |
| Startseite zeigt den Spielstand | bestanden |
| Fortschritt nach Neuladen da | bestanden |
| Kein Vorspann beim zweiten Mal | bestanden |
| Meldungen in der Browserkonsole | keine |

### Fertiges Paket auf dem Webserver

| Prüfung | Ergebnis |
|---|---|
| Startseite geladen | bestanden |
| Texturen entpackt (WebAssembly) | bestanden |
| VR startet | bestanden |
| Werkstatt erreicht | bestanden |
| Einsatzleitung: Sitzung angelegt | bestanden |
| Smartphone tritt bei | bestanden |
| Lage kommt an | bestanden |
| Keine fremden Server | bestanden |
| Meldungen in der Browserkonsole | keine |

### Quest 2: Werkstatt

| Prüfung | Ergebnis |
|---|---|
| VR-Knopf ist da | bestanden |
| VR-Sitzung läuft | bestanden |
| Stereobild mit zwei Augen | bestanden |
| Vorspann übersprungen, Werkstatt erreicht | bestanden |
| Beide Controller erkannt | bestanden |
| Augenhöhe passt | bestanden |
| Teleport | bestanden |
| Schrittweise drehen | bestanden |
| Menü mit Y | bestanden |
| Einstellungen per Zeigestrahl | bestanden |
| Menü geschlossen | bestanden |
| Montagetisch | bestanden |
| Bauteil mit der Hand gegriffen und eingesetzt | bestanden |
| Schraubschritt erreicht | bestanden |
| Schrauber in der Hand | bestanden |
| Schraube mit dem Schrauber festgezogen | bestanden |
| Automatik nimmt bei niedriger Bildrate Aufwand heraus | bestanden |
| VR sauber beendet | bestanden |
| Meldungen in der Browserkonsole | keine |

### Gebiete 1 bis 3

| Prüfung | Ergebnis |
|---|---|
| wald: 86 Zeichenaufrufe, 179 Tsd. Dreiecke | bestanden |
| industrie: 54 Zeichenaufrufe, 133 Tsd. Dreiecke | bestanden |
| berge: 65 Zeichenaufrufe, 122 Tsd. Dreiecke | bestanden |
| Meldungen in der Browserkonsole | keine |

### Gebiete 4 bis 6

| Prüfung | Ergebnis |
|---|---|
| kueste: 46 Zeichenaufrufe, 106 Tsd. Dreiecke | bestanden |
| rennpark: 47 Zeichenaufrufe, 138 Tsd. Dreiecke | bestanden |
| emsland: 50 Zeichenaufrufe, 119 Tsd. Dreiecke | bestanden |
| Meldungen in der Browserkonsole | keine |

## Nicht geprüft

- Bildrate, Wärme und Akkulaufzeit auf einer echten Quest 2
- Lesbarkeit der Schrift und Größenverhältnisse in der echten Brille
- Übelkeit beim Gleiten und in der Pilotenansicht
- Der Webspace bei IONOS selbst
- Smartphones mit Safari (iPhone). Getestet wurde mit Chromium in Handygröße.
- Echte Gamepads. Getestet wurde mit nachgestellten Eingaben.
