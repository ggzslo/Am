# Installation auf dem IONOS-Webspace

Ziel ist die Adresse **https://drone.web-hafen.de**. Du brauchst zwei Dateien aus dem Ordner `1-Hochladen`: `spiel.zip` und `install.php`. Das Ganze dauert etwa zehn Minuten, dazu kommt die Wartezeit, bis die Subdomain und das Zertifikat bereitstehen.

Die Menünamen bei IONOS ändern sich ab und zu. Wenn ein Punkt anders heißt, suche in der IONOS-Hilfe nach dem **fett** gedruckten Begriff.

## 1. Ordner auf dem Webspace anlegen

1. Melde dich bei IONOS an und öffne deinen Hosting-Vertrag.
2. Öffne den **Webspace-Explorer** (oder verbinde dich mit einem SFTP-Programm wie FileZilla).
3. Lege im Hauptverzeichnis einen neuen Ordner `drone` an. Er muss neben deiner Website liegen, nicht darin.

## 2. Subdomain anlegen

1. Öffne **Domains & SSL** und wähle `web-hafen.de`.
2. Wähle **Subdomain erstellen**, trage `drone` ein und speichere.
3. Verbinde die Subdomain mit deinem Webspace und gib als Ziel den Ordner `/drone` an.

## 3. SSL-Zertifikat einschalten

Ohne HTTPS startet VR nicht. Das schreibt der Browser der Brille vor.

1. Öffne in **Domains & SSL** die Subdomain `drone.web-hafen.de`.
2. Weise ihr ein SSL-Zertifikat zu, Verwendung: für die IONOS-Website.
3. Warte, bis `https://drone.web-hafen.de` ohne Warnung öffnet. Eine leere Seite oder eine Fehlermeldung vom Server ist an dieser Stelle in Ordnung.

## 4. PHP-Version prüfen

Öffne im Hosting-Vertrag die **PHP-Einstellungen**. Für die Subdomain sollte **PHP 8.3** eingestellt sein, damit ist getestet. Technisch reicht PHP 7.4.

## 5. Hochladen und einrichten

1. Lade `spiel.zip` und `install.php` in den Ordner `drone`. Entpacke `spiel.zip` nicht selbst.
2. Öffne im Browser `https://drone.web-hafen.de/install.php`.
3. Alle vier Punkte müssen auf „passt“ stehen. Klicke dann auf **Jetzt einrichten**.
4. Klicke auf **Spiel öffnen**. Die Installationsdateien haben sich selbst gelöscht.

## 6. Kurz prüfen

- Die Startseite zeigt „Am Bildschirm spielen“, am PC läuft das Spiel sofort.
- `https://drone.web-hafen.de/api/sitzung.php?was=gesund` antwortet mit `"bereit":true`. Dann funktioniert auch die Einsatzleitung am Smartphone.

## Update einspielen

Lade die neue `spiel.zip` und die neue `install.php` in denselben Ordner und öffne wieder `install.php`. Spielstände bleiben erhalten, denn sie liegen im Browser der Brille und nicht auf dem Server.

## Wenn etwas nicht klappt

| Was du siehst | Was hilft |
|---|---|
| „Verboten“ oder „403“ | Die Subdomain zeigt auf den falschen Ordner. Prüfe das Ziel `/drone`. |
| „PHP kann ZIP-Dateien entpacken: fehlt“ | Stelle eine neuere PHP-Version ein. Oder entpacke `spiel.zip` am PC und lade den Inhalt per SFTP hoch, auch die versteckte Datei `.htaccess`. |
| Interner Serverfehler (500) | Benenne `.htaccess` testweise um. Läuft das Spiel dann, passt eine Zeile nicht zu deinem Tarif. Schick mir in dem Fall die Meldung. |
| Schwarze Seite nach einem Update | Leere den Browser-Cache oder lade mit Strg + F5 neu. |
| Smartphone findet die Sitzung nicht | Beide Geräte müssen dieselbe Adresse benutzen. Eine Sitzung endet nach 15 Minuten ohne Verbindung. |

## Vor dem Veröffentlichen

- Die Seite ist auf `noindex` gestellt, Suchmaschinen sollen sie also nicht aufnehmen.
- Impressum und Datenschutzerklärung sind **nicht** enthalten. Machst du die Adresse öffentlich bekannt, verlinke deine eigenen Seiten von web-hafen.de.
- Der Server speichert nur bei der Einsatzleitung kurzzeitig Daten: Position der virtuellen Drohne, letztes Spielbild und verschlüsselte Zugangskennungen. Nach dem Ende der Sitzung werden sie gelöscht. IP-Adressen speichert das Spiel nicht im Klartext. Die üblichen Server-Protokolle von IONOS laufen unabhängig davon.
