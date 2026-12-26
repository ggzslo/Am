<?php
/* Malinsel: Installation auf dem Webspace.
 * Diese Datei enthält die komplette Website (hinter __halt_compiler, gepackt).
 * Hochladen, im Browser aufrufen, fertig. Danach löscht sie sich selbst. */
error_reporting(E_ALL);
ini_set('display_errors', '0');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function h($s) { return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8'); }

/* Liest das Paket: Pfad => Inhalt. Wirft eine Ausnahme, wenn der Upload beschädigt ist. */
function paket() {
    if (!function_exists('gzuncompress')) throw new RuntimeException('Auf diesem Server fehlt die PHP-Erweiterung zlib. Schalte sie in der Verwaltung deines Webspace ein.');
    $roh = file_get_contents(__FILE__, false, null, __COMPILER_HALT_OFFSET__);
    $teile = explode(':', preg_replace('/\s+/', '', (string) $roh), 2);
    if (count($teile) !== 2 || !hash_equals($teile[0], hash('sha256', $teile[1]))) throw new RuntimeException('Die Datei install.php ist unvollständig angekommen. Lade sie noch einmal hoch.');
    $liste = json_decode(gzuncompress(base64_decode($teile[1])), true);
    if (!is_array($liste)) throw new RuntimeException('Das Paket lässt sich nicht lesen. Lade install.php noch einmal hoch.');
    return array_map('base64_decode', $liste);
}

function installiere($ordner) {
    if ($ordner !== '' && !preg_match('~^[A-Za-z0-9_-]{1,60}$~', $ordner)) throw new RuntimeException('Der Ordnername darf nur Buchstaben ohne Umlaute, Ziffern, Bindestrich und Unterstrich enthalten.');
    $dateien = paket();
    $ziel = __DIR__ . ($ordner === '' ? '' : '/' . $ordner);
    if (is_link($ziel) || (file_exists($ziel) && !is_dir($ziel))) throw new RuntimeException('Unter diesem Namen gibt es schon etwas anderes. Wähle einen anderen Ordner.');

    // Nur eine vorhandene Malinsel darf überschrieben werden, nie eine fremde Website
    $alt = is_file("$ziel/index.html") ? (string) file_get_contents("$ziel/index.html") : '';
    $update = strpos($alt, '<title>Malinsel</title>') !== false && is_file("$ziel/js/lernen.js");
    if (!$update) {
        $fremd = array_filter(array_keys($dateien), function ($p) use ($ziel) { return file_exists("$ziel/$p"); });
        if (is_file("$ziel/index.php")) $fremd[] = 'index.php';
        if ($fremd) throw new RuntimeException('Dort liegt schon eine andere Website (' . implode(', ', array_slice($fremd, 0, 3)) . '). Es wurde nichts verändert. Wähle einen anderen Ordner.');
    }

    // Erst alles daneben ablegen, dann umbenennen: So bleibt bei einem Fehler nichts Halbes liegen
    $temp = [];
    try {
        foreach ($dateien as $pfad => $inhalt) {
            $voll = "$ziel/$pfad"; $dir = dirname($voll);
            if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) throw new RuntimeException('Der Server darf hier keine Ordner anlegen. Gib dem Ordner, in dem install.php liegt, Schreibrechte (755 oder 775).');
            $t = $voll . '.neu';
            $temp[$t] = $voll;
            if (@file_put_contents($t, $inhalt) !== strlen($inhalt)) throw new RuntimeException("Die Datei $pfad lässt sich nicht schreiben. Prüfe Schreibrechte und freien Speicherplatz.");
            @chmod($t, 0644);
        }
        foreach ($temp as $t => $voll) if (!@rename($t, $voll)) throw new RuntimeException('Eine Datei lässt sich nicht ersetzen: ' . basename($voll) . '. Prüfe die Schreibrechte.');
    } catch (Exception $e) {
        foreach ($temp as $t => $voll) if (is_file($t)) @unlink($t);
        throw $e;
    }
    return [$update, count($dateien)];
}

$ordner = 'malinsel'; $fehler = ''; $fertig = null; $weg = false;
if (PHP_VERSION_ID < 70000) $fehler = 'Dein Server nutzt PHP ' . PHP_VERSION . '. Nötig ist PHP 7 oder neuer.';
elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $ordner = isset($_POST['ordner']) && is_string($_POST['ordner']) ? trim($_POST['ordner'], " /\t\r\n") : '';
    if (isset($_POST['hier'])) $ordner = '';
    try { $fertig = installiere($ordner); $weg = @unlink(__FILE__); }
    catch (Exception $e) { $fehler = $e->getMessage(); }
} else {
    try { paket(); } catch (Exception $e) { $fehler = $e->getMessage(); }
}
$link = $ordner === '' ? './index.html' : './' . rawurlencode($ordner) . '/index.html';
?>
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>Malinsel installieren</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#0a5f7a;color:#12364a;font:17px/1.5 system-ui,sans-serif}
main{width:100%;max-width:480px;background:#fff;border-radius:28px;padding:30px;box-shadow:0 8px 0 #b7dcd9}
h1{margin:0 0 12px;font-size:32px;line-height:1.1}
p{margin:0 0 16px}
label{display:block;font-weight:700}
input[type=text]{width:100%;font:inherit;padding:12px;margin:6px 0 16px;border:2px solid #b7dcd9;border-radius:12px;color:inherit;background:#fff}
.wahl{display:flex;gap:12px;align-items:center;font-weight:400;margin-bottom:24px}
.wahl input{width:24px;height:24px;flex:none;accent-color:#d63c31}
button,.knopf{display:inline-block;font:700 19px/1.2 system-ui,sans-serif;color:#fff;background:#d63c31;border:0;border-radius:18px;padding:15px 26px;box-shadow:0 6px 0 #9c241c;cursor:pointer;text-decoration:none}
:focus-visible{outline:4px solid #083f55;outline-offset:3px}
.fehler{background:#ffe3de;border-radius:14px;padding:13px 16px}
.wichtig{background:#ffefc4;border-radius:14px;padding:13px 16px;margin:24px 0 0}
</style>
</head>
<body>
<main>
<?php if ($fertig): ?>
  <h1><?= $fertig[0] ? 'Malinsel ist aktualisiert' : 'Malinsel ist installiert' ?></h1>
  <p><?= (int) $fertig[1] ?> Dateien liegen jetzt <?= $ordner === '' ? 'direkt in diesem Ordner' : 'im Ordner <b>' . h($ordner) . '</b>' ?>.</p>
  <a class="knopf" href="<?= h($link) ?>">Malinsel öffnen</a>
  <p class="wichtig"><?= $weg ? 'install.php hat sich selbst gelöscht. Du musst nichts weiter tun.' : '<b>Bitte noch erledigen:</b> Lösche install.php von Hand. Der Server hat das automatische Löschen nicht erlaubt.' ?></p>
<?php else: ?>
  <h1>Malinsel installieren</h1>
  <?php if ($fehler !== ''): ?><p class="fehler" role="alert"><?= h($fehler) ?></p><?php endif ?>
  <p>Das Lernspiel braucht keine Datenbank und keine weiteren Einstellungen.</p>
  <form method="post">
    <label for="ordner">Name des Ordners</label>
    <input type="text" id="ordner" name="ordner" value="<?= h($ordner === '' ? 'malinsel' : $ordner) ?>" maxlength="60" autocomplete="off" spellcheck="false">
    <label class="wahl"><input type="checkbox" name="hier" value="1"<?= isset($_POST['hier']) ? ' checked' : '' ?>><span>Ohne eigenen Ordner, direkt neben install.php</span></label>
    <button>Installieren</button>
  </form>
<?php endif ?>
</main>
</body>
</html>
<?php __halt_compiler();
