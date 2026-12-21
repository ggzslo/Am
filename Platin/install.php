<?php
/**
 * Platin – Installer
 * 1. install.php und website.zip in denselben Ordner hochladen
 * 2. install.php im Browser aufrufen und auf „Jetzt installieren“ klicken
 * 3. Der Installer prüft PHP, entpackt website.zip und löscht danach sich selbst und das ZIP.
 */
declare(strict_types=1);

const MIN_PHP   = '7.4.0';
const ZIP_DATEI = 'website.zip';
const ERLAUBTE_ENDUNGEN = ['html', 'css', 'js', 'woff', 'txt', 'svg', 'png', 'jpg', 'webp', 'ico', 'htaccess'];

header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');

$ordner  = __DIR__;
$zipPfad = $ordner . DIRECTORY_SEPARATOR . ZIP_DATEI;

function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }

/** Prüft einen Pfad aus dem ZIP: nur relative Pfade ohne „..“, nur bekannte Dateiarten. */
function sichererPfad(string $name): bool {
    if ($name === '' || strpos($name, "\0") !== false || strpos($name, '\\') !== false) return false;
    if ($name[0] === '/' || preg_match('~^[A-Za-z]:~', $name)) return false;
    foreach (explode('/', rtrim($name, '/')) as $teil) {
        if ($teil === '..' || $teil === '.') return false;
    }
    if (substr($name, -1) === '/') return true; // Ordner
    $basis = basename($name);
    if (strtolower($basis) === 'install.php') return false;
    $endung = strtolower(pathinfo($basis, PATHINFO_EXTENSION));
    if ($basis === '.htaccess') $endung = 'htaccess';
    return in_array($endung, ERLAUBTE_ENDUNGEN, true);
}

/* ---------- Prüfungen ---------- */
$pruefungen = [
    ['PHP-Version ' . PHP_VERSION . ' (mindestens ' . MIN_PHP . ')', version_compare(PHP_VERSION, MIN_PHP, '>=')],
    ['ZIP-Funktion des Servers vorhanden', class_exists('ZipArchive')],
    ['Datei ' . ZIP_DATEI . ' liegt im selben Ordner', is_file($zipPfad)],
    ['Ordner ist beschreibbar', is_writable($ordner)],
];
$allesOk = !in_array(false, array_column($pruefungen, 1), true);

$meldung = '';
$erfolg  = false;

/* ---------- Installation (nur per Knopfdruck) ---------- */
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $allesOk) {
    $zip = new ZipArchive();
    if ($zip->open($zipPfad) !== true) {
        $meldung = 'Das ZIP lässt sich nicht öffnen. Bitte website.zip neu hochladen (im Binärmodus).';
    } else {
        $fehler = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);
            if (strpos($name, '__MACOSX/') === 0) continue;
            if (!sichererPfad($name)) { $fehler[] = $name; }
        }
        if ($fehler) {
            $meldung = 'Abgebrochen: Das ZIP enthält unerwartete Dateien (' . count($fehler) . '). Es wurde nichts verändert.';
        } else {
            $anzahl = 0;
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $name = (string) $zip->getNameIndex($i);
                if (strpos($name, '__MACOSX/') === 0) continue;
                $ziel = $ordner . '/' . $name;
                if (substr($name, -1) === '/') { if (!is_dir($ziel)) mkdir($ziel, 0755, true); continue; }
                if (!is_dir(dirname($ziel))) mkdir(dirname($ziel), 0755, true);
                $inhalt = $zip->getFromIndex($i);
                if ($inhalt === false || file_put_contents($ziel, $inhalt, LOCK_EX) === false) {
                    $fehler[] = $name; continue;
                }
                @chmod($ziel, 0644);
                $anzahl++;
            }
            $zip->close();
            if ($fehler) {
                $meldung = 'Einige Dateien konnten nicht geschrieben werden: ' . implode(', ', array_slice($fehler, 0, 5));
            } else {
                $erfolg  = true;
                @unlink($zipPfad);
                $selbst  = @unlink(__FILE__);
                $meldung = $anzahl . ' Dateien installiert. ' . ($selbst
                    ? 'Der Installer und das ZIP wurden gelöscht.'
                    : 'Bitte install.php jetzt von Hand löschen – der Server hat das Löschen nicht erlaubt.');
            }
        }
    }
}
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Platin – Installation</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#061430;color:#E8ECF3;font:16px/1.5 system-ui,sans-serif;padding:20px}
  main{max-width:520px;width:100%;background:#0B1D40;border:1px solid rgba(197,203,211,.18);border-radius:16px;padding:32px}
  h1{margin:0 0 6px;font-size:24px;font-weight:650}
  p{color:#B8C2D4;margin:0 0 20px}
  ul{list-style:none;padding:0;margin:0 0 24px}
  li{display:flex;gap:10px;padding:9px 0;border-bottom:1px solid rgba(197,203,211,.12)}
  .ok::before{content:"✓";color:#7FD1A6;font-weight:700}
  .nein::before{content:"✗";color:#FF8A7A;font-weight:700}
  button,a.knopf{display:inline-block;background:#0B4AA0;color:#fff;border:0;border-radius:40px;padding:14px 24px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
  button:disabled{opacity:.4;cursor:not-allowed}
  .meldung{padding:14px 16px;border-radius:10px;margin-bottom:20px;background:rgba(63,123,224,.16)}
  .meldung.fehler{background:rgba(255,138,122,.14)}
</style>
</head>
<body>
<main>
  <h1>Platin installieren</h1>
  <?php if ($meldung !== ''): ?>
    <div class="meldung<?= $erfolg ? '' : ' fehler' ?>"><?= e($meldung) ?></div>
  <?php endif; ?>

  <?php if ($erfolg): ?>
    <p>Fertig. Die Seite ist jetzt online.</p>
    <a class="knopf" href="./">Seite öffnen</a>
  <?php else: ?>
    <p>Der Installer prüft den Server, entpackt die Website in diesen Ordner und löscht sich danach selbst. Vorhandene Dateien mit gleichem Namen werden überschrieben.</p>
    <ul>
      <?php foreach ($pruefungen as [$text, $ok]): ?>
        <li class="<?= $ok ? 'ok' : 'nein' ?>"><?= e($text) ?></li>
      <?php endforeach; ?>
    </ul>
    <form method="post">
      <button type="submit" <?= $allesOk ? '' : 'disabled' ?>>Jetzt installieren</button>
    </form>
  <?php endif; ?>
</main>
</body>
</html>
