#!/usr/bin/env python3
"""Baut Einmaleins/malinsel.zip mit install.php. Aufruf: python3 Einmaleins/paket/bauen.py"""
import base64, hashlib, json, pathlib, textwrap, zipfile, zlib

hier = pathlib.Path(__file__).resolve().parent
web = hier.parent
dateien = [web / 'index.html'] + sorted(p for d in ('css', 'js', 'vendor') for p in (web / d).rglob('*') if p.is_file())
inhalt = {p.relative_to(web).as_posix(): base64.b64encode(p.read_bytes()).decode() for p in dateien}
daten = base64.b64encode(zlib.compress(json.dumps(inhalt).encode(), 9)).decode()
vorlage = (hier / 'install.vorlage.php').read_text('utf-8').rstrip('\n')
assert vorlage.endswith('__halt_compiler();')
# Base64 mit Zeilenumbrüchen übersteht auch einen FTP-Upload im Textmodus
php = vorlage + '\n' + hashlib.sha256(daten.encode()).hexdigest() + ':\n' + '\n'.join(textwrap.wrap(daten, 120)) + '\n'
lies = (hier / 'LIESMICH.txt').read_text('utf-8').replace('\n', '\r\n')
with zipfile.ZipFile(web / 'malinsel.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for name, text in (('install.php', php), ('LIESMICH.txt', lies)):
        i = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
        z.writestr(i, text.encode('utf-8'))
print(len(dateien), 'Dateien,', (web / 'malinsel.zip').stat().st_size // 1024, 'KB')
