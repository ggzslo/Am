"""Webhafen-Visitenkarten im Makro-Design.

Erzeugt aus den gerenderten Bildern (vorne/hinten):
  - Druck-PDFs fuer die Druckerei (89 x 59 mm = 85 x 55 mm + 2 mm Beschnitt), je Rueckseiten-Variante
  - A4-Boegen mit 10 Karten zum Selbstdrucken (Seite 1 Vorderseiten, Seite 2 Rueckseiten)
  - Vorschaubilder

Aufruf: python make_card.py vorne.png hinten.png ausgabe-ordner
"""
import json, os, sys, functools
import numpy as np
from PIL import Image
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely import affinity
from svg.path import parse_path, Move, Line, Arc, Close
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white, black
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FRONT, BACK, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)

FONTS = os.path.join(HERE, 'fonts')
for name, f in (('Mona', 'MonaSans-Regular.ttf'), ('MonaSB', 'MonaSans-Bold.ttf'),
                ('Young', 'YoungSerif-Regular.ttf'), ('Geist', 'GeistMono-Medium.ttf')):
    pdfmetrics.registerFont(TTFont(name, os.path.join(FONTS, f)))

# ------------------------------------------------------------------ Daten (Webhafen-Wissen)
NAME = 'Maik Tusch'
ROLLE = 'WEBDESIGN & ENTWICKLUNG'
KONTAKT = ['0160 43 23 105', 'info@web-hafen.de', 'web-hafen.de']
ADRESSE = 'Waldstraße 38 · 49733 Haren (Ems)'
ADRESSE_2Z = ['Waldstraße 38', '49733 Haren (Ems)']
SLOGAN = 'Websites, die Kunden begeistern.'
LEISTUNGEN = ['Website-Erstellung', 'Website-Relaunch', 'SEO & Google-Profil', 'Hosting & Betreuung']

LICHT, NACHT, MUTE = HexColor('#6F9BE0'), HexColor('#071220'), HexColor('#AFC0D6')

CW, CH, BLEED = 85.0, 55.0, 2.0      # Endformat und Beschnitt (mm)
ORIGIN = [0.0, 0.0]                  # linke untere Ecke des Endformats auf der Seite (pt)


def T(x, y):
    """Karten-Koordinaten (mm, von oben links im Endformat) -> PDF-Punkte auf der aktuellen Seite."""
    return ORIGIN[0] + x * mm, ORIGIN[1] + (CH - y) * mm


# ------------------------------------------------------------------ Hintergruende
def prep_back(src, dst, mode):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
    h, w = a.shape[:2]
    x = np.linspace(0, 1, w)[None, :, None]
    if mode == 'kontakt':   # links dunkel fuer Text, rechts bleibt Hafenstimmung sichtbar
        k = 0.42 + 0.55 * np.clip((x - 0.38) / 0.45, 0, 1) ** 1.2
    else:                   # Text auf ganzer Breite -> gleichmaessig ruhiger, Lichter nur angedeutet
        y = np.linspace(0, 1, h)[:, None, None]
        k = 0.40 + 0.16 * np.clip((x - 0.5) / 0.5, 0, 1) * np.clip(1 - y / 0.35, 0, 1)
    nacht = np.array([7, 18, 32], np.float32) / 255
    a = a * k + nacht * (1 - k) * 0.6
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(dst, quality=95, subsampling=0)


# ------------------------------------------------------------------ Vektor-Logo aus den Website-Pfaden
PATHS = json.load(open(os.path.join(HERE, 'logo_paths.json')))


def path_polys(d, per_curve=24):
    out, sub, cur = [], [], []
    for seg in parse_path(d):
        if isinstance(seg, Move):
            if cur:
                sub.append(cur)
            cur = []
        else:
            cur.append(seg)
    if cur:
        sub.append(cur)
    for sp in sub:
        pts = []
        for seg in sp:
            m = 48 if isinstance(seg, Arc) else (1 if isinstance(seg, (Line, Close)) else per_curve)
            pts += [(p.real, p.imag) for p in (seg.point(t) for t in np.linspace(0, 1, m, endpoint=False))]
        out.append(Polygon(pts).buffer(0))
    return out


_BF = path_polys(PATHS['bf'])
BF_L, BF_R = unary_union(_BF[:3]), unary_union(_BF[3:])
WAVE = unary_union(path_polys(PATHS['wf']))
LETTERS = functools.reduce(lambda a, b: a.symmetric_difference(b), path_polys(PATHS['wm']))


def place(geom, sx, ox, oy):
    """SVG-Einheiten (y nach unten) -> PDF-Punkte: skalieren, y spiegeln, verschieben."""
    g = affinity.scale(geom, xfact=sx, yfact=-sx, origin=(0, 0))
    return affinity.translate(g, ox, oy)


def draw_geom(c, geom, color):
    c.setFillColor(color)
    p = c.beginPath()
    for pg in (geom.geoms if hasattr(geom, 'geoms') else [geom]):
        for ring in [pg.exterior] + list(pg.interiors):
            xy = list(ring.coords)
            p.moveTo(*xy[0])
            for q in xy[1:]:
                p.lineTo(*q)
            p.close()
    c.drawPath(p, stroke=0, fill=1, fillMode=0)  # even-odd


def draw_lockup(c, x, y_top, width):
    """Bildmarke + Wortmarke nebeneinander (wie Kopfzeile von web-hafen.de), Breite in mm."""
    s = width / 167.0 * mm           # pt pro CSS-Pixel (38 + 10 + 119 px)
    x0, y0 = T(x, y_top)
    yc = y0 - 14.5 * s
    k = 0.59375 * s
    for g, col in ((BF_L, white), (BF_R, white), (WAVE, LICHT)):
        draw_geom(c, place(g, k, x0, yc + 24 * k), col)
    kw = 19 / 739 * s
    draw_geom(c, place(LETTERS, kw, x0 + 48 * s, yc - 359.5 * kw), white)


def draw_wave_bullet(c, x, y_base, width, color):
    """Kleine Welle aus dem Logo als Aufzaehlungszeichen."""
    b = WAVE.bounds
    k = width * mm / (b[2] - b[0])
    px, py = T(x, y_base)
    g = place(WAVE, k, px - b[0] * k, py + 1.05 * mm + (b[1] + b[3]) / 2 * k)
    draw_geom(c, g, color)


def text(c, x, y, s, font, size, color, spacing=0.0):
    c.setFillColor(color)
    px, py = T(x, y)
    t = c.beginText(px, py)
    t.setFont(font, size)
    t.setCharSpace(spacing)
    t.textOut(s)
    c.drawText(t)


def width_mm(s, font, size, spacing=0.0):
    return (pdfmetrics.stringWidth(s, font, size) + spacing * (len(s) - 1)) / mm


# ------------------------------------------------------------------ Kartenseiten
def draw_image(c, path, clip):
    """Bild mit Beschnitt hinter das Endformat legen; clip = (links, unten, rechts, oben) Zugabe in mm."""
    c.saveState()
    l, b, r, t = clip
    p = c.beginPath()
    p.rect(ORIGIN[0] - l * mm, ORIGIN[1] - b * mm, (CW + l + r) * mm, (CH + b + t) * mm)
    c.clipPath(p, stroke=0, fill=0)
    c.drawImage(path, ORIGIN[0] - BLEED * mm, ORIGIN[1] - BLEED * mm, (CW + 2 * BLEED) * mm, (CH + 2 * BLEED) * mm)
    c.restoreState()


def back_kontakt(c):
    draw_lockup(c, 6.0, 6.2, 27.0)
    text(c, 6.0, 21.0, NAME, 'MonaSB', 11.5, white)
    text(c, 6.0, 25.2, ROLLE, 'Geist', 5.6, LICHT, 0.75)
    for i, line in enumerate(KONTAKT):
        text(c, 6.0, 32.0 + i * 3.9, line, 'Mona', 7.3, white)
    text(c, 6.0, 32.0 + 3 * 3.9, ADRESSE, 'Mona', 6.6, MUTE)
    text(c, 6.0, 49.6, SLOGAN, 'Young', 7.4, LICHT)


def back_leistungen(c):
    L, R = 6.0, 48.5                 # linke / rechte Spalte (mm)
    draw_lockup(c, L, 5.6, 25.0)
    # linke Spalte: Person + Kontakt
    text(c, L, 18.2, NAME, 'MonaSB', 10.5, white)
    text(c, L, 22.0, ROLLE, 'Geist', 4.9, LICHT, 0.55)
    for i, line in enumerate(KONTAKT):
        text(c, L, 28.4 + i * 3.6, line, 'Mona', 6.9, white)
    for i, line in enumerate(ADRESSE_2Z):
        text(c, L, 28.4 + 3 * 3.6 + 0.4 + i * 3.1, line, 'Mona', 6.3, MUTE)
    # feine Trennlinie (Seidenlinie)
    c.setStrokeColor(LICHT)
    c.setStrokeAlpha(0.45)
    c.setLineWidth(0.35)
    x1, y1 = T(R - 3.2, 19.6)
    x2, y2 = T(R - 3.2, 43.0)
    c.line(x1, y1, x2, y2)
    c.setStrokeAlpha(1)
    # rechte Spalte: Leistungen (Grundlinien wie linke Spalte)
    text(c, R, 22.0, 'LEISTUNGEN', 'Geist', 4.9, LICHT, 0.55)
    for i, item in enumerate(LEISTUNGEN):
        y = 28.4 + i * 3.6
        draw_wave_bullet(c, R, y, 2.1, LICHT)
        text(c, R + 3.2, y, item, 'Mona', 6.9, white)
    # Fusszeile
    text(c, L, 49.6, SLOGAN, 'Young', 7.4, LICHT)
    # Breiten pruefen (Sicherheitsabstand 5 mm rechts)
    for s, f, z, x0 in [(i, 'Mona', 6.9, R + 3.2) for i in LEISTUNGEN] + [(KONTAKT[1], 'Mona', 6.9, L)]:
        right = x0 + width_mm(s, f, z)
        limit = CW - 5.0 if x0 >= R else R - 4.5
        assert right <= limit, f'Text zu breit: {s} endet bei {right:.1f} mm (Grenze {limit:.1f})'


def new_canvas(path, size, title):
    c = canvas.Canvas(path, pagesize=size, initialFontName='Mona', initialFontSize=7)
    c.setTitle(title)
    c.setAuthor('Webhafen – Webdesign & Entwicklung')
    return c


def card_pdf(path, front_jpg, back_jpg, back_fn, title):
    W, H = (CW + 2 * BLEED) * mm, (CH + 2 * BLEED) * mm
    ORIGIN[:] = [BLEED * mm, BLEED * mm]
    c = new_canvas(path, (W, H), title)
    c.setSubject('Druckdaten 85 x 55 mm, 2 mm Beschnitt umlaufend')
    for img, fn in ((front_jpg, None), (back_jpg, back_fn)):
        c.setTrimBox((BLEED * mm, BLEED * mm, W - BLEED * mm, H - BLEED * mm))
        c.setBleedBox((0, 0, W, H))
        draw_image(c, img, (BLEED,) * 4)
        if fn:
            fn(c)
        c.showPage()
    c.save()


def sheet_pdf(path, front_jpg, backs, title):
    """A4 hoch, 2 x 5 Karten Kante an Kante, zentriert (passt bei beidseitigem Druck deckungsgleich).

    backs: je Spalte ein Paar (Rueckseitenbild, Layoutfunktion) – gleich fuer beide Spalten
    oder gemischt (linke Spalte eine Variante, rechte Spalte die andere)."""
    PW, PH = A4
    cols, rows = 2, 5
    mx = (PW / mm - cols * CW) / 2           # 20 mm
    my = (PH / mm - rows * CH) / 2           # 11 mm
    c = new_canvas(path, A4, title)
    for side in ([(front_jpg, None)] * cols, backs):
        for r in range(rows):
            for col in range(cols):
                img, fn = side[col]
                ORIGIN[:] = [(mx + col * CW) * mm, (my + (rows - 1 - r) * CH) * mm]
                # Beschnitt nur an den Aussenkanten des Bogens
                clip = (BLEED if col == 0 else 0, BLEED if r == rows - 1 else 0,
                        BLEED if col == cols - 1 else 0, BLEED if r == 0 else 0)
                draw_image(c, img, clip)
                if fn:
                    fn(c)
        # Schnittmarken im Rand
        c.setStrokeColor(black)
        c.setLineWidth(0.25)
        for i in range(cols + 1):
            x = (mx + i * CW) * mm
            c.line(x, (PH / mm - my + 3) * mm, x, (PH / mm - my + 8) * mm)
            c.line(x, (my - 3) * mm, x, (my - 8) * mm)
        for j in range(rows + 1):
            y = (my + j * CH) * mm
            c.line((mx - 3) * mm, y, (mx - 9) * mm, y)
            c.line((PW / mm - mx + 3) * mm, y, (PW / mm - mx + 9) * mm, y)
        c.showPage()
    c.save()


# ------------------------------------------------------------------ Ausgabe
fj = os.path.join(OUT, '_vorne.jpg')
Image.open(FRONT).convert('RGB').save(fj, quality=95, subsampling=0)
VARIANTS = {'kontakt': back_kontakt, 'leistungen': back_leistungen}
BACKS = {}
for v, fn in VARIANTS.items():
    bj = os.path.join(OUT, f'_hinten_{v}.jpg')
    prep_back(BACK, bj, v)
    suffix = '' if v == 'kontakt' else '-leistungen'
    card_pdf(os.path.join(OUT, f'webhafen-visitenkarte-makro{suffix}_druck.pdf'), fj, bj, fn,
             f'Webhafen Visitenkarte – Makro-Design ({v})')
    sheet_pdf(os.path.join(OUT, f'webhafen-visitenkarten-a4-bogen{suffix}.pdf'), fj, [(bj, fn)] * 2,
              f'Webhafen Visitenkarten – A4-Bogen 10 Stück ({v})')
    BACKS[v] = (bj, fn)
    print('ok', v)
# Gemischter Bogen: linke Spalte 5 x Kontakt, rechte Spalte 5 x Leistungen
sheet_pdf(os.path.join(OUT, 'webhafen-visitenkarten-a4-bogen-gemischt.pdf'), fj,
          [BACKS['kontakt'], BACKS['leistungen']],
          'Webhafen Visitenkarten – A4-Bogen gemischt (5 x Kontakt, 5 x Leistungen)')
print('ok gemischt')
