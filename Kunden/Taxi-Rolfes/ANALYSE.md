# Taxi Rolfes – Analyse der bestehenden Website und Konzept

Stand: 03.12.2026 · geprüft: https://www.taxirolfes.de (Startseite, Impressum, Datenschutz)
Screenshots der jetzigen Seite: `bestand/`

## Steckbrief (laut Website)
| | |
|---|---|
| Firma | Rolfes Fahrdienst GmbH & Co. KG (Impressum sagt nur „GmbH“) |
| Inhaber/Ansprechpartner | Uwe Rolfes |
| Adresse | Am Zirkel 46, 49757 Werlte |
| Telefon / Mail | 05951 9300 · info@rolfes-fahrdienst.de |
| Facebook | facebook.com/taxirolfes |
| Leistungen | Busreisen/Ausflüge, Rollstuhlfahrten, Krankenfahrten (alle Kassen), Schülerfahrten, Chauffeur-/Flughafendienst, Kurierdienst, Wagenvermietung |
| Fuhrpark | 4 Linienbusse, 1× 9-Sitzer, 2× 6-Sitzer, 1× 5-Sitzer, 1 Rollstuhlfahrzeug (bis 4 Begleitpersonen) |
| Technik | WordPress 6.5.3 + Baukasten-Plugin „Nicepage“, Cookiebot, Contact Form 7; erstellt von IT Plaggenborg |
| Verwandte Seite | „Taxi Rolfes Haren“ (taxi-rolfes.de, Heike & Jens Neehoff, 05932 3366) – eigene Seite, im Menü verlinkt |

## Befund – was Kunden und Google auffällt

### Kritisch
1. **Auf dem Handy kaputt:** Seite ist breiter als der Bildschirm (≈ 1.190 px statt 390 px). Menü liegt über dem Logo, „Fuhrpark“ abgeschnitten, alles winzig. → Bei einem Taxi suchen die meisten am Handy.
2. **Telefonnummer nicht antippbar:** Die Nummer steht 4× groß auf der Seite, ist aber nirgends als Anruf-Link hinterlegt. Für ein Taxiunternehmen der wichtigste Knopf.
3. **Impressum unvollständig:** Firma heißt im Impressum „GmbH“, unten „GmbH & Co. KG“. Für eine GmbH & Co. KG fehlen Handelsregister/Registergericht, die Komplementär-GmbH (mit Register und Geschäftsführer) und ggf. USt-IdNr. Verweis noch auf „§ 5 TMG“ (seit Mai 2024: § 5 DDG). Link zur EU-Streitschlichtungsplattform veraltet (Plattform seit 20.07.2025 eingestellt). → *vor Verwendung im Gespräch nochmals aktuell prüfen; keine Rechtsberatung.*
4. **Datenschutzerklärung passt nicht zur Seite:** Beschreibt Newsletter, Google-Maps-API und reCAPTCHA (Generator-Textbausteine), nennt aber Cookiebot nicht, der tatsächlich geladen wird. Cookie-Banner spricht von „Werbung, sozialen Medien und Analyse“ – für eine Taxi-Seite unnötig und abschreckend.

### Wichtig
5. **Veraltete Software:** WordPress 6.5.3 (aktuell 7.x) – fehlende Sicherheitsupdates.
6. **Langsam:** ca. 2,5 MB, 30 Anfragen, Ladezeit 4–7 s (eigene Messung). Fotos unkomprimiert (WhatsApp-Dateien, je 100–220 KB, mehrfach eingebunden).
7. **19× „Sample Title / Sample Text“** im Fuhrpark-Bereich im Quelltext (Platzhalter aus der Vorlage – Google und Vorleseprogramme lesen das).
8. **Google-Grundlagen fehlen:** Seitentitel nur „Taxi Rolfes“ (kein Ort, keine Leistung); Überschriften durcheinander (Telefonnummer, „01“, „4“ sind Hauptüberschriften); 62 Bilder ohne Bildbeschreibung; keine Strukturdaten (Ort, Öffnungszeiten); Adressen `?page_id=58` statt sprechender Adressen.
9. **Kontaktformular halb Englisch:** „Message“, „Thank you! Your message has been sent.“

### Kleinigkeiten
- Tippfehler: „danch“, „behinderten gerechtem“, „Wir sie“, „Selber Schleppen“.
- Widerspruch: „zahlreiche normalgroße PKW“ – Zählerleiste zeigt aber nur 1× 5-Sitzer.
- Fehlt komplett: Erreichbarkeit/Zeiten (24 h? Vorbestellung?), Einsatzgebiet, Ablauf Krankenfahrt (Verordnung, Genehmigung, Zuzahlung), Anfrage für Busfahrten.

### Was gut ist (übernehmen)
- Starkes, bekanntes **Logo** (Gelb/Schwarz, Zielflaggen-Karo).
- **Echte Fotos vom Fuhrpark** (Taxis, Rollstuhlwagen, Busse mit Beschriftung) – Gold wert, nur zuschneiden und komprimieren.
- Gute Leistungstexte zu Kranken- und Rollstuhlfahrten (sprachlich glätten).

---

## Konzept-Vorschlag (bitte OK geben)

**Ziel:** Wer die Seite am Handy öffnet, soll in 3 Sekunden wissen „Taxi in Werlte, hier anrufen“ – und Patienten/Angehörige sollen verstehen, wie eine Krankenfahrt abläuft.

**Seiten (Relaunch, ca. 7 Seiten):**
1. **Start** – großes Foto, „Ihr Fahrdienst in Werlte und Umgebung“, riesiger Anruf-Knopf (auf dem Handy fest unten am Rand), 6 Leistungs-Kacheln, Fuhrpark-Zahlen, Einsatzgebiet.
2. **Krankenfahrten & Rollstuhlfahrten** – wichtigste Unterseite: Ablauf in 3 Schritten (Verordnung → anrufen → abgeholt werden), Dialyse/Bestrahlung/Chemo/Reha, Rollstuhl-Befestigung nach DIN, häufige Fragen.
3. **Busreisen & Gruppen** – Vereins-, Betriebs-, Schulausflüge, JGA; kurzes Anfrageformular (Datum, Ziel, Personenzahl).
4. **Flughafen & Chauffeur** – Transfer, Gepäck inklusive, Vorbestellung.
5. **Schülerfahrten & Kurier** – kurz.
6. **Fuhrpark** – echte Fotos, schnell ladende Galerie.
7. **Kontakt** – Telefon, Mail, Formular, Anfahrt (Karte erst nach Klick).
+ Impressum, Datenschutz (beide neu und passend).

**Gestaltung:** Taxi-Gelb + Schwarz aus dem Logo, Karo-Muster als Akzent, kräftige, gut lesbare Schrift (große Schrift für ältere Fahrgäste), viel Kontrast.

**Technik:** statische Seiten ohne WordPress (schnell, keine Updates nötig), Schriften lokal, **kein Cookie-Banner nötig** (keine Tracker, Karte erst nach Klick), Kontaktformular per PHP, Strukturdaten „Taxi-Service“ für Google, Ziel PageSpeed ≥ 95.

**Preisrahmen (Preisliste):** Relaunch ab 1.250 € – bei 7 Seiten + Bus-Anfrageformular eher Richtung **Website Business ab 2.450 €** bzw. Relaunch + Anfrageformular (ab 225 €). Dazu Betreuung Basis 42 €/Monat oder Plus 89 €/Monat.

**Nächster Schritt:** Entwurf der Startseite (Handy + PC) mit echtem Logo und Fuhrpark-Fotos.

## Offene Fragen an Maik
- [ ] Wie ist der Stand mit Rolfes? (Auftrag schon da / Gespräch geführt / noch Akquise?)
- [ ] Wer ist Ansprechpartner – Uwe Rolfes?
- [ ] Gehört „Taxi Rolfes Haren“ (Neehoff) dazu? Soll die Haren-Seite mit überarbeitet oder zusammengelegt werden?
- [ ] Erreichbarkeit: rund um die Uhr? Bürozeiten? WhatsApp?
- [ ] Einsatzgebiet (Werlte, Sögel, Lorup, Cloppenburg …?)
- [ ] Wer hat Zugang zu Domain/Hosting (IT Plaggenborg?) – wichtig für den Umzug.
- [ ] Handelsregister-Daten, Komplementär-GmbH, Geschäftsführer, USt-IdNr. für das Impressum.
