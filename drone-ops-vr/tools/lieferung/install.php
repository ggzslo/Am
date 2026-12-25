<?php
// Richtet DRONE OPS VR auf dem Webspace ein. Entpackt spiel.zip in diesen Ordner und löscht sich danach selbst.
declare(strict_types=1);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'");
$hier = __DIR__; $zip = $hier . '/spiel.zip'; $merk = $hier . '/api/dateien.json';
$pruef = [
    'PHP 7.4 oder neuer (hier läuft ' . PHP_VERSION . ')' => version_compare(PHP_VERSION, '7.4.0', '>='),
    'PHP kann ZIP-Dateien entpacken' => class_exists('ZipArchive'),
    'spiel.zip liegt neben install.php' => is_file($zip),
    'Der Ordner ist beschreibbar' => is_writable($hier),
];
$gut = !in_array(false, $pruef, true); $fertig = false; $fehler = '';
if ($gut && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    set_time_limit(180); $z = new ZipArchive();
    if ($z->open($zip, ZipArchive::CHECKCONS) !== true) $fehler = 'spiel.zip ist beschädigt. Bitte lade die Datei noch einmal hoch.';
    else {
        $neu = [];
        for ($i = 0; $i < $z->numFiles; $i++) { $n = (string) $z->getNameIndex($i); if ($n === '' || $n[0] === '/' || strpos($n, '..') !== false || strpos($n, '\\') !== false) { $fehler = 'spiel.zip enthält unerwartete Dateien.'; break; } if (substr($n, -1) !== '/') $neu[] = $n; }
        if ($fehler === '' && !in_array('index.html', $neu, true)) $fehler = 'In spiel.zip fehlt das Spiel.';
        $alt = is_file($merk) ? json_decode((string) file_get_contents($merk), true) : [];
        if ($fehler === '' && !$z->extractTo($hier)) $fehler = 'Das Entpacken hat nicht geklappt. Ist noch genug Speicherplatz frei?';
        $z->close();
        if ($fehler === '') {   // Dateien der vorigen Version entfernen, die es nicht mehr gibt
            foreach (is_array($alt) ? array_diff($alt, $neu) : [] as $n) if (is_string($n) && $n !== '' && $n[0] !== '/' && strpos($n, '..') === false && is_file("$hier/$n")) @unlink("$hier/$n");
            file_put_contents($merk, json_encode($neu)); @unlink($zip); @unlink(__FILE__); $fertig = true;
        }
    }
}
?><!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>DRONE OPS VR einrichten</title>
<style>body{margin:0;background:#15181a;color:#ece8df;font:18px/1.5 system-ui,sans-serif}main{max-width:620px;margin:0 auto;padding:48px 24px}h1{font-size:28px;margin:0 0 20px}ul{list-style:none;padding:0;margin:0 0 28px}li{padding:12px 0;border-bottom:1px solid #34393c;display:flex;justify-content:space-between;gap:20px}.ja{color:#8fbf6a}.nein{color:#ff7a1f;font-weight:700}button,a.k{display:inline-block;background:#ff7a1f;color:#15181a;border:0;border-radius:4px;padding:14px 26px;font:700 18px system-ui,sans-serif;text-decoration:none;cursor:pointer}button:focus-visible,a:focus-visible{outline:3px solid #ece8df;outline-offset:3px}</style>
<main><h1><?= $fertig ? 'Das Spiel ist eingerichtet' : 'DRONE OPS VR einrichten' ?></h1>
<?php if ($fertig): ?>
<p>Die Installationsdateien wurden gelöscht<?= is_file(__FILE__) || is_file($zip) ? ' – bis auf Reste. Bitte entferne install.php und spiel.zip von Hand' : '' ?>.</p><p><a class="k" href="./">Spiel öffnen</a></p>
<?php else: ?>
<ul><?php foreach ($pruef as $t => $ok): ?><li><span><?= htmlspecialchars($t) ?></span><span class="<?= $ok ? 'ja' : 'nein' ?>"><?= $ok ? 'passt' : 'fehlt' ?></span></li><?php endforeach ?></ul>
<?php if ($fehler !== ''): ?><p class="nein"><?= htmlspecialchars($fehler) ?></p><?php endif ?>
<?php if ($gut): ?><p>Spielstände liegen in der Brille und bleiben bei einem Update erhalten.</p><form method="post"><button>Jetzt einrichten</button></form><?php else: ?><p>Behebe die markierten Punkte und lade diese Seite neu.</p><?php endif ?>
<?php endif ?></main></html>
