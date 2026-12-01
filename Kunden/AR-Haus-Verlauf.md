# AR Haus – Website-Entwurf: Verlauf und Stand

Kunde: **AR Haus**, Jägerstraße 4, 49744 Geeste-Dalum (Astrid und Ralph)
Agentur: **Webhafen**, Haren
Vorschau: `arhaus.web-hafen.de` (Subdomain auf IONOS, Ordner `arhaus`)
Dateien: `Kunden/AR-Haus/` (Website), `Kunden/AR-Haus-v4.zip` (aktueller Stand zum Hochladen)

---

## Ausgangslage

Ein bestehender Entwurf (`ar-haus-demo.zip`) mit dunklem Look, Kassenbon-Idee für das Sonntagsbuffet, Vorhang-Übergängen und Reservierung per WhatsApp. Ziel: die Seite auf das Niveau einer Spitzenagentur heben.

## Versionen

### v2: Erstes Redesign
- Dunkles, editoriales Design mit „Gang“-Nummern (Anspielung auf den früheren Supermarkt), Preloader, Live-Countdown zum Buffet, gestapelte Raumkarten, Laufband, großes Footer-Wordmark.
- Schriften: Barlow Condensed, Instrument Serif, JetBrains Mono.
- Nach Feedback: Laufband läuft dauerhaft, Programmliste als Abreißkalender, abgeschnittene Unterlängen (das „g“ in „Biergarten“) behoben.

### v3: Weg vom „KI-Look“
Feedback: Serifen-Kursivschrift, Mono-Etiketten, Pillen-Knöpfe und Linien-Tabellen wirken KI-generiert.

Vier Recherche-Agenten haben Browser-Funktionen, ausgezeichnete Gastro-Websites, Schriften und Bedienelemente untersucht (überwiegend Fachwissen der Agenten, kaum Live-Websuche). Umgesetzt:
- Schriften Big Shoulders Display + Archivo, eckige „Regaletikett“-Knöpfe, Pinnwand mit echten Flyern, Termine als Plakate, Speisekarte mit Punktlinien.
- **Reservierung ohne WhatsApp**: eigene Seite `reservieren.html` mit Formular (für Ralph weniger Stress). Auch die Feier-Anfrage läuft über ein Formular.
- **Notizzettel** an den Kunden auf allen Seiten, an Astrid & Ralph gerichtet, unverbindlich formuliert (kein Auftrag, kein Druck), auch am Handy sichtbar, mit Knopf zum Ein-/Ausblenden.

### v4: Heller, ruhiger Look mit Glasflächen (aktueller Stand)
Feedback: Kassenbon und Preisetiketten immer noch zu „KI“, Weinrot/Petrol unglücklich, Hero-Schrift zu groß, Knöpfe zu sehr Baukasten, Räume und Formular zu schlicht. Wunsch: clean, edel, funktional, mit kleinen Aha-Effekten.

- **Farben:** Weiß, helles Grau, Schwarz, nur das Logo-Rot als Akzent.
- **Schrift:** nur noch Archivo.
- **Knöpfe:** leicht abgerundet, feiner Glanz, heben sich beim Überfahren; dazu rote Textlinks „… ›“.
- **Glasflächen:** schwebende Kopfleiste, Glas-Infofelder auf Bildern, Glasleiste unten am Handy.
- **Aha-Effekte:**
  1. Startbild wächst beim Scrollen auf volle Breite, darauf Live-Status, Preis und nächster Termin.
  2. Einleitungstext hellt sich beim Scrollen Wort für Wort auf.
  3. Sonntagsbuffet als Scroll-Erzählung: Foto bleibt stehen, „13 Uhr“, „16:30“, „29,50 €“ erscheinen nacheinander.
  4. Räume als Karussell mit Pfeilknöpfen.
  5. Geschichte als fünf Jahreskarten.
- **Pinnwand** mit Flyern (gefiel dem Kunden) bleibt.
- **Reservierung:** Anlass, Tag und Uhrzeit per Antippen, Personen mit −/+, schwebende Feldbeschriftungen, Live-Zusammenfassung in einer Glaskarte samt Preis, grüner Haken als Bestätigung.

## Seiten

`index.html`, `buffet.html`, `termine.html`, `raeume.html`, `feiern.html`, `reservieren.html`, `kontakt.html`

Termine pflegen sich selbst: Vergangene Termine wandern automatisch nach unten. Die Termindaten stehen in `assets/site.js` (Liste `EV`).

## Bewusst offen

- **Formular-Versand:** Im Entwurf wird nichts verschickt. Erst wenn der Kunde die Seite haben möchte, kommt ein kleines PHP-Skript auf den IONOS-Webspace, das Anfragen per E-Mail an Ralph schickt. Alternative: Buchungssystem (z. B. resmio) gegen Monatsgebühr.
- **Fotos:** Alle Bilder stammen von der bisherigen Seite und sind teils klein bzw. Handyfotos. Es fehlen Essensfotos und ein großes Porträt von Astrid und Ralph.
- **Öffnungszeiten:** Nur Sonntag bekannt.
- **Impressum und Datenschutz:** im Entwurf bewusst weggelassen.
- **Schriften:** kommen noch von Google Fonts, für den Livebetrieb selbst hosten.
- **Tests:** nur in Chromium per Screenshot geprüft, nicht in Safari oder auf echten Handys.

## Kundenansprache

Facebook-Nachricht an Astrid und Ralph entworfen: locker per „ihr“, Hinweis auf den unverbindlichen Entwurf, ohne die bisherige Seite schlechtzumachen, mit dem Satz zu aktuellen Angeboten wegen der Neueröffnung von Webhafen.

## Hochladen

1. `AR-Haus-v4.zip` herunterladen und entpacken.
2. Inhalt des Ordners `AR-Haus` (nicht den Ordner selbst) in den Ordner `arhaus` auf dem Webspace laden und alte Dateien ersetzen.
3. Subdomain `arhaus.web-hafen.de` zeigt auf `/arhaus/`, SSL aktiviert.

Ein direkter Upload aus der Cloud-Sitzung war nicht möglich (keine Verbindung zum eigenen Rechner).
