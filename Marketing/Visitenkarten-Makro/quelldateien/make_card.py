"""Webhafen-Visitenkarte im Makro-Design -> Druck-PDF (89 x 59 mm inkl. 2 mm Beschnitt) + Vorschauen.

Aufruf: python make_card.py vorne.png hinten.png ausgabe-ordner
"""
import json, os, sys, functools
import numpy as np
from PIL import Image, ImageFilter
from shapely.geometry import Polygon
from shapely.ops import unary_union
from svg.path import parse_path, Move, Line, Arc, Close
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white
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
SLOGAN = 'Websites, die Kunden begeistern.'

LICHT, NACHT, MUTE = HexColor('#6F9BE0'), HexColor('#071220'), HexColor('#AFC0D6')

BLEED = 2.0
W, H = 85 + 2 * BLEED, 55 + 2 * BLEED  # mm


def T(x, y):
    """Trim-Koordinaten (mm, von oben links) -> PDF-Punkte."""
    return (BLEED + x) * mm, (H - BLEED - y) * mm


# ------------------------------------------------------------------ Hintergrund Rueckseite beruhigen
def prep_back(src, dst):
    im = Image.open(src).convert('RGB')
    a = np.asarray(im).astype(np.float32) / 255
    h, w = a.shape[:2]
    x = np.linspace(0, 1, w)[None, :, None]
    # links dunkel fuer Text, rechts bleibt Hafenstimmung sichtbar
    k = 0.42 + 0.55 * np.clip((x - 0.38) / 0.45, 0, 1) ** 1.2
    nacht = np.array([7, 18, 32], np.float32) / 255
    a = a * k + nacht * (1 - k) * 0.6
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(dst, quality=95, subsampling=0)


def prep_front(src, dst):
    Image.open(src).convert('RGB').save(dst, quality=95, subsampling=0)


# ------------------------------------------------------------------ flaches Logo (Vektor) aus den Website-Pfaden
PATHS = json.load(open(os.path.join(HERE, 'logo_paths.json')))


def path_polys(d, f, per_curve=24):
    out = []
    sub, cur = [], []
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
            pts += [f(seg.point(t)) for t in np.linspace(0, 1, m, endpoint=False)]
        out.append(Polygon(pts).buffer(0))
    return out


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
    c.drawPath(p, stroke=0, fill=1, fillMode=0)  # 0 = even-odd


def draw_lockup(c, x, y_top, width):
    """Bildmarke links + Wortmarke rechts (wie Kopfzeile von web-hafen.de), Breite in mm."""
    s = width / 167.0 * mm           # Punkte pro CSS-Pixel (38 + 10 + 119 px)
    x0, y0 = T(x, y_top)
    yc = y0 - 14.5 * s               # vertikale Mitte (Markenhoehe 29 px)
    mk = lambda p: (x0 + p.real * 0.59375 * s, yc - (p.imag - 24) * 0.59375 * s)
    wm = lambda p: (x0 + (48 + p.real * 19 / 739) * s, yc - (p.imag + 359.5) * 19 / 739 * s)
    bf = path_polys(PATHS['bf'], mk)
    draw_geom(c, unary_union(bf[:3]), white)
    draw_geom(c, unary_union(bf[3:]), white)
    draw_geom(c, unary_union(path_polys(PATHS['wf'], mk)), LICHT)
    letters = functools.reduce(lambda a, b: a.symmetric_difference(b), path_polys(PATHS['wm'], wm))
    draw_geom(c, letters, white)


def text(c, x, y, s, font, size, color, spacing=0.0):
    c.setFillColor(color)
    px, py = T(x, y)
    t = c.beginText(px, py)
    t.setFont(font, size)
    t.setCharSpace(spacing)
    t.textOut(s)
    c.drawText(t)


def text_center(c, xc, y, s, font, size, color, spacing=0.0):
    w = pdfmetrics.stringWidth(s, font, size) + spacing * (len(s) - 1)
    text(c, xc - w / mm / 2, y, s, font, size, color, spacing)


# ------------------------------------------------------------------ PDF
fj, bj = os.path.join(OUT, '_vorne.jpg'), os.path.join(OUT, '_hinten.jpg')
prep_front(FRONT, fj)
prep_back(BACK, bj)

pdf = os.path.join(OUT, 'webhafen-visitenkarte-makro_druck.pdf')
c = canvas.Canvas(pdf, pagesize=(W * mm, H * mm), initialFontName='Mona', initialFontSize=7)
c.setTitle('Webhafen Visitenkarte – Makro-Design')
c.setAuthor('Webhafen – Webdesign & Entwicklung')
c.setSubject('Druckdaten 85 x 55 mm, 2 mm Beschnitt umlaufend')
for page in ('vorne', 'hinten'):
    c.setTrimBox((BLEED * mm, BLEED * mm, (W - BLEED) * mm, (H - BLEED) * mm))
    c.setBleedBox((0, 0, W * mm, H * mm))
    if page == 'vorne':
        c.drawImage(fj, 0, 0, W * mm, H * mm)
    else:
        c.drawImage(bj, 0, 0, W * mm, H * mm)
        draw_lockup(c, 6.0, 6.2, 27.0)
        text(c, 6.0, 21.0, NAME, 'MonaSB', 11.5, white)
        text(c, 6.0, 25.2, ROLLE, 'Geist', 5.6, LICHT, 0.75)
        for i, line in enumerate(KONTAKT):
            text(c, 6.0, 32.0 + i * 3.9, line, 'Mona', 7.3, white)
        text(c, 6.0, 32.0 + 3 * 3.9, ADRESSE, 'Mona', 6.6, MUTE)
        text(c, 6.0, 49.6, SLOGAN, 'Young', 7.4, LICHT)
    c.showPage()
c.save()
print('PDF:', pdf)
