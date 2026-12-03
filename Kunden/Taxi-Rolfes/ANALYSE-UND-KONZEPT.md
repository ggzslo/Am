# Taxi Rolfes Haren – Analyse und Konzept für den Relaunch

Stand: 03.12.2026 · Quelle: www.taxi-rolfes.de (abgerufen am 03.12.2026)

## Eckdaten (laut Impressum)
| | |
|---|---|
| Firma | Taxi-Rolfes GmbH, HRB 120648 (AG Osnabrück) |
| Geschäftsführung | Heike Neehoff (auf der Startseite: „Heike & Jens Neehoff“) |
| Anschrift | Neulande 4 · 49733 Haren |
| Kontakt | 05932 / 3366 (auch WhatsApp, 24/7 für Vorbestellungen) · neehoff.haren@freenet.de |
| Büro | Mo–Fr 06:00–18:00 Uhr |
| Schwerpunkt | Rollstuhl- und Krankenfahrten (Dialyse, Bestrahlung, Chemo, Tagesklinik, OP, Reha), dazu Taxi, Flughafentransfer, Kurier, Boten, Anhängervermietung |
| Gebiet | Haren, Meppen, Lingen, Lathen, Papenburg, Fernfahrten bis Berlin |
| Slogan | „Hier zählt noch der Mensch“ |
| Zweitstandort | Taxi Rolfes Werlte – eigene Website taxirolfes.de (ohne Bindestrich) |
| Jetzige Seite | WordPress 7.1 + Nicepage, 2025 von IT Plaggenborg erstellt |

## Was auffällt

### Kritisch, also kostet Fahrten oder bringt rechtliches Risiko
1. **Die Telefonnummer ist auf dem Handy nicht antippbar.** Es gibt keinen einzigen `tel:`-Link und keinen WhatsApp-Link. Bei einem Taxi ist das der wichtigste Knopf.
2. **Das Cookie-Banner (Cookiebot) füllt das ganze Handy aus.** Es spricht von „Anzeigen“, „sozialen Medien“ und „Partnern“, obwohl die Seite nichts davon nutzt. Die Datenschutzerklärung erwähnt Cookiebot gar nicht. Ohne Tracker bräuchte man kein Banner.
3. **Keine Weiterleitung von http auf https.** Wer `http://taxi-rolfes.de` aufruft, landet unverschlüsselt auf der Seite.
4. **Das Impressum ist veraltet.** Es nennt noch „§ 5 TMG“, gilt aber seit Mai 2024 nach § 5 DDG. Außerdem verlinkt es die EU-Streitschlichtungsplattform, die im Juli 2025 eingestellt wurde.
5. **Die Datenschutzerklärung ist unvollständig.** Es fehlen Cookiebot, Contact Form 7 und das Statistik-Plugin „wp-stats-manager“. WooCommerce (Shop-Plugin) ist geladen, aber ungenutzt.
6. **Eine inhaltliche Aussage ist so nicht richtig:** „Ab Pflegestufe 3 werden Krankenfahrten immer von der Krankenkasse übernommen.“ Den Begriff Pflegestufe gibt es seit 2017 nicht mehr. Die Regel gilt außerdem nur mit Verordnung, und bei Pflegegrad 3 nur, wenn zusätzlich eine dauerhafte Mobilitätseinschränkung vorliegt. Weitere Fälle sind Pflegegrad 4 und 5 sowie die Merkzeichen aG, Bl und H. *(Neue Formulierung im Entwurf von Maik fachlich geprüft, 03.12.2026.)*

### Sichtbarkeit bei Google
- Der Seitentitel lautet nur „Startseite“. Es fehlen also „Taxi“, „Haren“ und „Krankenfahrten“.
- Die Beschreibung steht viermal doppelt im Code, einmal davon mit kaputtem `&amp;amp;`.
- Es gibt zwei H1-Überschriften. Alle 25 Bilder haben keine Bildbeschreibung (alt-Text).
- Es fehlt ein Vorschaubild für WhatsApp und Facebook (og:image).
- Alles steht auf einer einzigen Seite. Dadurch gibt es keine eigene Seite, die bei Google für „Krankenfahrt Haren“, „Rollstuhlfahrt Meppen“ oder „Dialysefahrt Emsland“ gefunden werden kann.

### Tempo
- 5,2 MB und 54 Dateien für eine einzige Seite. Ein Foto ist allein 420 KB groß, der Flyer als Bild 195 KB.
- Die Seite ist nach 2,6 s (Handy) bzw. 3,4 s (Desktop) geladen. Ziel sind unter 1 s.

### Inhalt und Gestaltung
- Der Abschnitt „5 gute Gründe“ ist allgemeiner Branchentext über „das deutsche Taxi- und Mietwagengewerbe“ und sagt nichts über Rolfes selbst.
- Tippfehler: „behinderten gerechten“, „regelmässig“, „mit hoher Effizient“, „Nachstunden“, „dies Verkehrsmittels“.
- Die Anhängervermietung wird nur in einem Satz erwähnt. Es fehlen Preise und Details.
- Der Werlte-Standort ist nur ein Menülink ohne Erklärung.
- Der Ablauf einer Krankenfahrt (Verordnung → Genehmigung → Termin → Abholung) wird nirgends erklärt. Genau das fragen Patienten und Angehörige aber.
- Gut und erhaltenswert sind: das Logo, das Gelb-Schwarz, echte Fotos der eigenen Flotte, der Slogan, die persönliche Ansprache durch Heike & Jens Neehoff und die WhatsApp-Vorbestellung.

## Konzeptvorschlag

**Leitidee:** „Ein Anruf, und Sie sind mobil.“ Die Seite richtet sich an zwei Gruppen:
1. Patienten und Angehörige, oft älter, oft mit Sorge. Sie brauchen große Schrift, klare Schritte und einen Knopf zum Anrufen.
2. Leute, die schnell ein Taxi oder einen Flughafentransfer wollen. Sie brauchen Telefon und WhatsApp sofort.

**Seiten (8):**
1. **Start:** Fotos der Flotte, „Jetzt anrufen“, „WhatsApp“, die vier Leistungen als Kacheln, das Einsatzgebiet und das Team
2. **Kranken- & Dialysefahrten:** In 4 Schritten zur Fahrt, Kostenübernahme verständlich erklärt, häufige Fragen
3. **Rollstuhlfahrten:** Fahrzeuge, Befestigung nach DIN, Begleitpersonen
4. **Taxi & Flughafentransfer:** Flughäfen und Bahnhöfe, Fahrt vorbestellen
5. **Kurier, Botendienst & Anhänger:** Angebot anfragen
6. **Über uns:** Heike & Jens Neehoff, das Team, die Schulungen, die Flotte und der Standort Werlte
7. **Fahrt anfragen:** Formular mit Datum, Uhrzeit, von, nach, Rollstuhl ja/nein, Verordnung vorhanden ja/nein, Rückfahrt
8. **Impressum und Datenschutz:** aktuell und vollständig

**Technik nach Webhafen-Standard:**
- Feste Leiste unten auf dem Handy: „Anrufen“ und „WhatsApp“
- Schriften lokal eingebunden, keine Tracker, daher kein Cookie-Banner nötig
- https-Weiterleitung
- Schema.org-Daten für „TaxiService“
- Großzügige Schrift und starke Kontraste (Barrierearmut passt hier ganz besonders)
- PageSpeed ≥ 95
- Pflegebereich für Öffnungszeiten und Hinweise, z. B. Feiertage

**Gestaltung:** Das Gelb-Schwarz und das Logo bleiben, aber ruhiger und hochwertiger. Gelb nur als Akzent, viel Weiß, echte Fotos, freundliche Sprache ohne Behördendeutsch.

**Paket-Einordnung (Vorschlag, Entscheidung bei Maik):** Relaunch ab 1.250 € + Anfrageformular ab 225 €. Ab 8 Seiten wäre eher Website Business ab 2.450 € angemessen. Dazu Betreuung Basis 42 €/Monat oder Plus 89 €/Monat (inkl. Google-Profil).

## Geklärt (03.12.2026)
- Kontakt mit Familie Neehoff besteht, Entwurf ist vereinbart.
- Werlte bleibt eine eigene Seite (taxirolfes.de); auf der neuen Seite nur verlinkt.
- Logo und Fotos vorerst von der jetzigen Seite.
- Entwurf Startseite: `entwurf-startseite.html` (siehe `LIESMICH.txt`).

## Noch offen
- Weitere Fahrzeuge/Leistungen (Tragestuhl, Liegendtransport? Schülerfahrten und Clubfahrten laut Flyer noch aktuell?) `[bitte ergänzen]`
