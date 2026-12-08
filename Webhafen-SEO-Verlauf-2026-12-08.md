# web-hafen.de – SEO-Check: Verlauf und Stand

Stand: 08.12.2026

## 1. Ausgangslage (Search-Console-Export vom 17.11.2026)

Zeitraum ab 10.10.2026, nur Websuche.

- **Gesamt:** 21 Klicks, ca. 1.040 Impressionen, CTR ca. 2 %, Ø-Position 28
- **Sichtbarkeit wächst:** Mitte Oktober 2–6 Impressionen am Tag, Mitte November 50–70
- **Ø-Position 50–60 vom 9. bis 13.11.:** kein Absturz. Neue Rankings ganz hinten ziehen den Durchschnitt nach oben, vor allem „was kostet eine website“ (Position ca. 92) und „webdesign meppen“ (Position 74).

| Suchbegriff | Impr. | Position |
|---|---|---|
| webdesign emsland | 233 | 16,9 |
| webdesign haren | 120 | 14,7 |
| webdesign meppen | 81 | 74 |
| was kostet eine website | 71 | 92 |
| website erstellen lassen haren | 23 | 13,7 |
| webdesign lingen | 21 | 53 |
| webdesign sögel | 18 | 7,6 |
| webdesign haselünne | 17 | 11,8 |

Auffälligkeiten:

- Fast alle Klicks gehen auf die Startseite oder kommen über die Suche nach dem Markennamen.
- `/webdesign-emsland.html`: 322 Impressionen, 0 Klicks, Position 18.
- Das Impressum hatte 220 Impressionen. Es stand aber schon auf `noindex`, die Zahl stammt also von früher.

## 2. Technische Analyse der Live-Seite (17.11.)

**In Ordnung:**

- Weiterleitung von http auf https (301)
- Sitemap und robots.txt
- Canonical-Tags
- Alt-Texte bei allen Bildern
- Strukturierte Daten: ProfessionalService, FAQ, Breadcrumbs, Bewertung
- Impressum und Datenschutz auf `noindex`

**Probleme:**

1. **Kannibalisierung:** Startseite, Emsland-Seite und Haren-Seite konkurrierten um „Webdesign Emsland“ und „Webdesign Haren“.
2. **Ortsseiten als Vorlagen:** Haselünne, Lingen, Meppen und Sögel sind sich zu 56–64 % gleich und haben je rund 700 Wörter. Dazu passen die schwachen Rankings in Meppen, Lingen, Nordhorn und Papenburg.
3. **Kosten-Thema doppelt:** `/preise.html` und der Ratgeber „Was kostet eine Website“ besetzten dasselbe Thema.
4. **Produkt-Snippets:** Die `Offer`-Einträge mit Preis auf Startseite und Preisseite wertet Google als Produkt. Das hat geringe Priorität.

## 3. Gefilterter Export für „webdesign haren“

Zusammen 120 Impressionen, 0 Klicks, verteilt auf 5 URLs:

| Seite | Impr. | Position |
|---|---|---|
| Startseite `/` | 59 | 10,0 |
| /impressum.html | 56 | 21,8 |
| /webdesign-haren.html | 28 | 14,1 |
| /datenschutz.html | 26 | 67,7 |
| /webdesign-emsland.html | 20 | 13,3 |

Ergebnis: Die Startseite ist die stärkste Seite für diesen Begriff.

## 4. Abgestimmte Strategie (mit Rückmeldung von außen geschärft)

- **Kleine Datenmenge:** Rund 1–2 Impressionen am Tag. Tageswerte und der Vergleich Handy gegen Desktop sagen nichts aus. Ein Teil der Desktop-Impressionen stammt vermutlich von eigenen Suchen.
- **Eine einzige Haren-Seite:** Die Startseite wird die Zielseite für „Webdesign Haren“. `/webdesign-haren.html` wird per 301 auf `/` weitergeleitet, die besten Inhalte wandern auf die Startseite. Die Seite nur auf „Website erstellen lassen Haren“ umzustellen, hätte die Konkurrenz nicht gelöst, weil beide Begriffe für Google dasselbe meinen.
- **Unternehmensprofil auf Platz 2:** Bei „webdesign haren“ stehen oben die Karte und die Unternehmensprofile. Deshalb kommt das Profil direkt nach dem Titel der Startseite:
  - vollständig ausfüllen: Kategorie „Webdesigner“, Leistungen, Fotos, Website-Link auf `/`
  - Bewertungen sammeln, als erste bei Hübers fragen, ohne Gegenleistung
- **Vorgehen:** Alles in einem Durchgang ändern und danach **4 Wochen nichts mehr anfassen**.
  - Am Tag der Änderung die Startseite in der Search Console über „URL-Prüfung“ neu indexieren lassen und das Datum notieren.
  - Zum Vergleich denselben Filter „webdesign haren“ nutzen, mit einem Zeitraum von 28 Tagen.

## 5. Re-Check der Live-Seite (08.12.2026)

**Umgesetzt:**

- Startseite:
  - Titel „Webdesign Haren (Ems) – Websites zum Festpreis | Webhafen“, „Emsland“ ist aus dem Titel raus
  - neue Meta-Beschreibung, H1 mit „Webdesign in Haren (Ems)“
  - neuer Abschnitt „Zu Hause in Haren“ mit Altharen und allen zehn Ortschaften, rund 1.580 Wörter
- Link von der Startseite zur Emsland-Seite mit dem Ankertext „Webdesign im Emsland“
- `/preise.html` heißt jetzt „Preise & Pakete …“, die Kosten-Frage steht nur noch im Ratgeber

**Offen, das ist aktuell das Hauptproblem:**

- `/webdesign-haren.html` ist unverändert online: Status 200, eigener Canonical, steht in der Sitemap, Titel „Webdesign Haren (Ems) …“.
- Damit tragen zwei Seiten ausdrücklich „Webdesign Haren (Ems)“ im Titel, die Konkurrenz ist stärker geworden.
- Die Startseite verlinkt noch zweimal auf die Haren-Seite, im Text und im Footer.

## 6. Nächste Schritte (ein Durchgang)

1. `.htaccess`: `Redirect 301 /webdesign-haren.html https://web-hafen.de/`
2. Alle Links auf `webdesign-haren.html` auf allen Seiten auf `/` umstellen: Footer, Ortslisten und die Startseite.
3. `webdesign-haren.html` aus der `sitemap.xml` entfernen.
4. Die Startseite in der Search Console neu indexieren lassen, das Datum notieren und dann 4 Wochen warten.
5. Unternehmensprofil pflegen und Bewertungen sammeln.

**Später:**

- Meppen- und Lingen-Seite mit eigenem Inhalt ausbauen: Projekt aus dem Ort, örtliche Branchen, eigene FAQs.
- Den Kosten-Ratgeber regional ergänzen, etwa mit „Was kostet eine Website im Emsland?“.
- `Offer` im Schema auf `Service` umstellen.

## 7. Wo liegt der Code? (Suche am 08.12.)

- **GitHub `ggzslo/Webhafen-App`:** Das ist die iOS-Kunden-App und der Server für `app.web-hafen.de`, nicht die Website. Dort wurde nichts geändert.
- **Ordner Downloads auf dem Rechner „Webhafen“:** Die verbundene Sitzung hat dort nichts verändert.
  - `webhafen-website-v4.zip` ist vom 15.10. und noch ohne Ortsseiten und Sitemap, also veraltet.
  - `website.zip` und `website(3).zip` sind andere Projekte.
- **Vermutlich im Ordner „Webhafen“ auf dem Rechner.** Für die Umsetzung von Schritt 1–3 muss die Sitzung mit diesem Ordner verbunden werden, oder die aktuellen Website-Dateien werden als ZIP hochgeladen.
