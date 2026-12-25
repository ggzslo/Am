<?php
// Vermittelt zwischen Brille (Gastgeber) und Smartphone (Einsatzleitung) innerhalb einer privaten Sitzung.
// Speichert nur kurzlebige Spieldaten in Dateien. Keine Namen, keine Texte von Personen, keine Klartext-Adressen.
declare(strict_types=1);
ini_set('display_errors', '0');

const RUHE = 900;              // Sitzung endet nach 15 Minuten ohne Gastgeber
const MAX_SITZUNGEN = 60;
const MAX_LAGE = 12000;        // Byte
const MAX_BILD = 90000;
const MAX_BEFEHLE = 24;
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
$ORDNER = getenv('DRONEOPS_DATEN') ?: __DIR__ . '/daten';

function antwort(int $code, array $daten): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fehler(int $code, string $kennung, string $text): never { antwort($code, ['fehler' => $kennung, 'text' => $text]); }
function stoerung(string $was): never { error_log('[drone-ops sitzung] ' . $was); fehler(500, 'stoerung', 'Der Server kann die Sitzung gerade nicht speichern.'); }

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

// Nur Aufrufe von der eigenen Adresse
if (isset($_SERVER['HTTP_ORIGIN'])) {
    $u = parse_url($_SERVER['HTTP_ORIGIN']);
    $her = strtolower(($u['host'] ?? '') . (isset($u['port']) ? ':' . $u['port'] : ''));
    if ($her !== strtolower($_SERVER['HTTP_HOST'] ?? '')) fehler(403, 'herkunft', 'Aufruf nicht erlaubt.');
}

if (!is_dir($ORDNER) && !@mkdir($ORDNER, 0700, true) && !is_dir($ORDNER)) stoerung('Ordner fehlt');
if (!is_file("$ORDNER/.htaccess")) @file_put_contents("$ORDNER/.htaccess", "Require all denied\n");
$salzdatei = "$ORDNER/salz.php";
if (!is_file($salzdatei)) {
    $h = @fopen($salzdatei, 'x');            // nur der erste Aufruf legt die Datei an
    if ($h) { fwrite($h, "<?php return '" . bin2hex(random_bytes(24)) . "';\n"); fclose($h); }
}
$salz = @include $salzdatei;
if (!is_string($salz) || strlen($salz) < 40) { usleep(60000); $salz = @include $salzdatei; }
if (!is_string($salz) || strlen($salz) < 40) stoerung('Salz fehlt');

/** Zählt Versuche je Schlüssel in einem Zeitfenster; true = noch erlaubt */
function erlaubt(string $art, string $wer, int $max, int $fenster): bool {
    global $ORDNER, $salz;
    $h = @fopen("$ORDNER/z_" . substr(hash_hmac('sha256', "$art|$wer", $salz), 0, 32), 'c+');
    if (!$h || !flock($h, LOCK_EX)) stoerung('Zähler');
    [$n, $ab] = array_map('intval', explode(' ', (string) stream_get_contents($h) . ' 0 0')) + [0, 0];
    if ($ab < time() - $fenster) { $n = 0; $ab = time(); }
    $n++;
    ftruncate($h, 0); rewind($h); fwrite($h, "$n $ab"); fclose($h);
    return $n <= $max;
}
/** Öffnet die Sitzung gesperrt, ruft $fn auf und schreibt bei Rückgabe true zurück */
function mitSitzung(string $code, callable $fn): void {
    global $ORDNER, $salz;
    if (!preg_match('/^[A-HJ-NP-Z2-9]{6}$/', $code)) fehler(404, 'unbekannt', 'Diese Sitzung gibt es nicht.');
    $pfad = "$ORDNER/s_" . substr(hash_hmac('sha256', $code, $salz), 0, 40);
    $h = is_file($pfad) ? @fopen($pfad, 'r+') : false;
    if (!$h || !flock($h, LOCK_EX)) fehler(404, 'unbekannt', 'Diese Sitzung gibt es nicht.');
    $s = json_decode((string) stream_get_contents($h), true);
    if (!is_array($s) || $s['aktiv'] < time() - RUHE) { fclose($h); @unlink($pfad); @unlink("$pfad.jpg"); fehler(404, 'unbekannt', 'Diese Sitzung gibt es nicht.'); }
    if ($fn($s, $pfad)) { ftruncate($h, 0); rewind($h); if (fwrite($h, json_encode($s, JSON_UNESCAPED_UNICODE)) === false) stoerung('Schreiben'); fflush($h); }
    fclose($h);
}
function rolle(array $s, string $token): string {
    $t = hash('sha256', $token);
    if ($token !== '' && hash_equals($s['wirt'], $t)) return 'wirt';
    if ($token !== '' && $s['gast'] !== null && hash_equals($s['gast'], $t)) return 'gast';
    fehler(403, 'kein_zugang', 'Dieses Gerät gehört nicht zu der Sitzung.');
}
function nur(string $ist, string $soll): void { if ($ist !== $soll) fehler(403, 'kein_zugang', 'Das darf dieses Gerät nicht.'); }
function rumpf(int $max): string {
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $max) fehler(413, 'zu_gross', 'Zu viele Daten.');
    $r = (string) file_get_contents('php://input', false, null, 0, $max + 1);
    if (strlen($r) > $max) fehler(413, 'zu_gross', 'Zu viele Daten.');
    return $r;
}
function jsonRumpf(int $max): array { $d = json_decode(rumpf($max), true, 8); if (!is_array($d)) fehler(400, 'ungueltig', 'Die Daten sind nicht lesbar.'); return $d; }
function aufraeumen(): int {
    global $ORDNER; $n = 0;
    foreach (glob("$ORDNER/[sz]_*") ?: [] as $f) { if (@filemtime($f) < time() - RUHE - 60) @unlink($f); elseif (preg_match('/s_[0-9a-f]{40}$/', $f)) $n++; }
    return $n;
}
/** Nur diese Befehle gibt es. Freier Text ist nicht vorgesehen. */
function befehl(array $d): ?array {
    $zahl = fn($k, $a, $b) => isset($d[$k]) && is_numeric($d[$k]) ? round(max($a, min($b, (float) $d[$k])), 1) : null;
    switch ($d['art'] ?? '') {
        case 'punkt': $x = $zahl('x', -512, 512); $z = $zahl('z', -512, 512); return $x === null || $z === null ? null : ['art' => 'punkt', 'x' => $x, 'z' => $z];
        case 'weg': return ['art' => $d['art']];
        case 'funk': $n = $zahl('n', 0, 31); return $n === null ? null : ['art' => 'funk', 'n' => (int) $n];
        case 'auftrag': return is_string($d['id'] ?? null) && preg_match('/^[a-z0-9_]{1,40}$/', $d['id']) ? ['art' => 'auftrag', 'id' => $d['id']] : null;
    }
    return null;
}

$was = is_string($_GET['was'] ?? null) ? $_GET['was'] : '';
$code = is_string($_GET['code'] ?? null) ? strtoupper($_GET['code']) : '';
$token = (string) ($_SERVER['HTTP_X_SITZUNG'] ?? '');
$wer = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
$schreibt = ['neu', 'bei', 'stand', 'bild', 'befehl', 'ende'];
if (in_array($was, $schreibt, true) && ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fehler(405, 'methode', 'Bitte als POST senden.');

switch ($was) {
    case 'gesund':
        antwort(200, ['bereit' => is_writable($ORDNER), 'php' => PHP_MAJOR_VERSION]);

    case 'neu':
        if (!erlaubt('neu', $wer, 20, 3600)) fehler(429, 'zu_oft', 'Zu viele neue Sitzungen. Versuch es später noch einmal.');
        if (aufraeumen() >= MAX_SITZUNGEN) fehler(503, 'voll', 'Gerade sind zu viele Sitzungen offen.');
        for ($i = 0; $i < 8; $i++) {
            $c = ''; for ($k = 0; $k < 6; $k++) $c .= ZEICHEN[random_int(0, strlen(ZEICHEN) - 1)];
            $h = @fopen("$ORDNER/s_" . substr(hash_hmac('sha256', $c, $salz), 0, 40), 'x');
            if (!$h) continue;
            $t = bin2hex(random_bytes(20));
            flock($h, LOCK_EX);
            if (!fwrite($h, json_encode(['wirt' => hash('sha256', $t), 'gast' => null, 'aktiv' => time(), 'gastAktiv' => 0, 'lage' => null, 'lageT' => 0, 'befehle' => [], 'nr' => 0, 'gastNr' => 0, 'bild' => 0]))) stoerung('Anlegen');
            fclose($h);
            antwort(201, ['code' => $c, 'token' => $t]);
        }
        stoerung('Kein freier Code');

    case 'bei':
        if (!erlaubt('bei', $wer, 12, 600) || !erlaubt('bei', 'alle', 400, 600)) fehler(429, 'zu_oft', 'Zu viele Versuche. Warte zehn Minuten.');
        mitSitzung($code, function (array &$s) {
            if ($s['gast'] !== null && $s['gastAktiv'] > time() - 45) fehler(409, 'besetzt', 'In dieser Sitzung ist schon ein Smartphone verbunden.');
            $t = bin2hex(random_bytes(20)); $s['gast'] = hash('sha256', $t); $s['gastAktiv'] = time(); $s['gastNr'] = 0;
            $GLOBALS['neu'] = $t; return true;
        });
        antwort(200, ['token' => $GLOBALS['neu']]);

    case 'stand': // Brille meldet die Lage und holt Befehle ab; "bis" bestätigt schon verarbeitete
        $d = jsonRumpf(MAX_LAGE);
        mitSitzung($code, function (array &$s) use ($d, $token) {
            nur(rolle($s, $token), 'wirt');
            $bis = is_numeric($d['bis'] ?? null) ? (int) $d['bis'] : 0;
            $s['befehle'] = array_values(array_filter($s['befehle'], fn($b) => $b['nr'] > $bis));
            if (is_array($d['lage'] ?? null)) { $s['lage'] = $d['lage']; $s['lageT'] = microtime(true); }
            $s['aktiv'] = time();
            $GLOBALS['aus'] = ['gast' => $s['gastAktiv'] > time() - 12, 'befehle' => $s['befehle']];
            return true;
        });
        antwort(200, $GLOBALS['aus']);

    case 'hol': // Smartphone liest die Lage
        mitSitzung($code, function (array &$s) use ($token) {
            nur(rolle($s, $token), 'gast'); $s['gastAktiv'] = time();
            $GLOBALS['aus'] = ['lage' => $s['lage'], 'alter' => $s['lageT'] ? round(microtime(true) - $s['lageT'], 1) : null, 'bild' => $s['bild']];
            return true;
        });
        antwort(200, $GLOBALS['aus']);

    case 'befehl': // doppelt gesendete Befehle (gleiche laufende Nummer) zählen nur einmal
        $d = jsonRumpf(600); $b = befehl($d); $n = is_numeric($d['nr'] ?? null) ? (int) $d['nr'] : 0;
        if (!$b || $n < 1) fehler(400, 'ungueltig', 'Diesen Befehl gibt es nicht.');
        mitSitzung($code, function (array &$s) use ($token, $b, $n) {
            nur(rolle($s, $token), 'gast'); $s['gastAktiv'] = time();
            if ($n <= $s['gastNr']) return false;
            if (count($s['befehle']) >= MAX_BEFEHLE) fehler(429, 'zu_oft', 'Die Pilotin hat noch nicht alle Befehle erhalten.');
            $s['gastNr'] = $n; $s['befehle'][] = $b + ['nr' => ++$s['nr']];
            return true;
        });
        antwort(200, ['ok' => true]);

    case 'bild':
        $j = rumpf(MAX_BILD);
        if (strlen($j) < 100 || substr($j, 0, 3) !== "\xFF\xD8\xFF") fehler(400, 'ungueltig', 'Kein JPEG-Bild.');
        mitSitzung($code, function (array &$s, string $pfad) use ($token, $j) {
            nur(rolle($s, $token), 'wirt');
            if (@file_put_contents("$pfad.jpg", $j) === false) stoerung('Bild');
            $s['bild']++; $s['aktiv'] = time(); return true;
        });
        antwort(200, ['ok' => true]);

    case 'sicht':
        $j = '';
        mitSitzung($code, function (array &$s, string $pfad) use ($token, &$j) { nur(rolle($s, $token), 'gast'); $j = (string) @file_get_contents("$pfad.jpg"); return false; });
        if ($j === '') fehler(404, 'kein_bild', 'Noch kein Bild.');
        header('Content-Type: image/jpeg'); header('Content-Length: ' . strlen($j)); echo $j; exit;

    case 'ende':
        mitSitzung($code, function (array &$s, string $pfad) use ($token) {
            if (rolle($s, $token) === 'gast') { $s['gast'] = null; $s['gastAktiv'] = 0; return true; }
            @unlink("$pfad.jpg"); @unlink($pfad); return false;
        });
        antwort(200, ['ok' => true]);
}
fehler(404, 'unbekannt', 'Diese Funktion gibt es nicht.');
