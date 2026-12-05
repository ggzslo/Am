"""Gemeinsame Bausteine für Webhafen-Visitenkarten (Vektor): Schriften, Logo, Symbole, Text, PDF-Ausgabe."""
import json, os, sys, functools
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely import affinity
from svg.path import parse_path, Move, Line, Arc, Close, CubicBezier
import xml.etree.ElementTree as ET
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white, black
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))

FONTS = os.path.join(HERE, 'fonts')
for name, f in (('Mona', 'MonaSans-Regular.ttf'), ('MonaSB', 'MonaSans-Bold.ttf'),
                ('MonaMed', 'MonaSans-Medium.ttf'), ('Wide', 'MonaSans-Wide720.ttf'),
                ('WideX', 'MonaSans-Wide860.ttf'), ('Semi', 'MonaSans-SemiWide600.ttf'),
                ('Young', 'YoungSerif-Regular.ttf'), ('Geist', 'GeistMono-Medium.ttf')):
    pdfmetrics.registerFont(TTFont(name, os.path.join(FONTS, f)))

# ------------------------------------------------------------------ Daten (Webhafen-Wissen)
NAME = 'Maik Tusch'
ROLLE = 'WEBDESIGN & ENTWICKLUNG'
TELEFON, MAIL, WEB = '0160 43 23 105', 'info@web-hafen.de', 'web-hafen.de'
ADRESSE = 'Waldstraße 38 · 49733 Haren (Ems)'
ADRESSE_2Z = ['Waldstraße 38', '49733 Haren (Ems)']
SLOGAN = 'Websites, die Kunden begeistern.'
LEISTUNGEN = ['Website-Erstellung', 'Website-Relaunch', 'SEO & Google-Profil', 'Hosting & Betreuung']

# ------------------------------------------------------------------ Farben (web-hafen.de)
MARINE = HexColor('#0B1E3B')   # Vorderseite: dunkles Marineblau, druckt sauber und satt
LICHT = HexColor('#6F9BE0')    # Welle auf dunklem Grund
TINTE = HexColor('#071220')    # Schrift auf Weiß (fast Schwarz, leicht blau)
BLAU = HexColor('#0B4AA0')     # Akzente auf Weiß (Kontrast 8:1)
WELLE = HexColor('#2F6BD6')    # Welle im Logo auf Weiß
GRAU = HexColor('#4F5A6A')     # Adresse
LINIE = HexColor('#C9D3E0')    # feine Trennlinie

CW, CH, BLEED = 85.0, 55.0, 2.0
ORIGIN = [0.0, 0.0]            # linke untere Ecke des Endformats auf der Seite (pt)


def T(x, y):
    """Karten-Koordinaten (mm, von oben links im Endformat) -> PDF-Punkte."""
    return ORIGIN[0] + x * mm, ORIGIN[1] + (CH - y) * mm


# ------------------------------------------------------------------ Vektor-Logo aus den Website-Pfaden
PATHS = json.load(open(os.path.join(HERE, 'logo_paths.json')))


def path_polys(d, per_curve=32):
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
            m = 64 if isinstance(seg, Arc) else (1 if isinstance(seg, (Line, Close)) else per_curve)
            pts += [(p.real, p.imag) for p in (seg.point(t) for t in np.linspace(0, 1, m, endpoint=False))]
        out.append(Polygon(pts).buffer(0))
    return out


_BF = path_polys(PATHS['bf'])
BF_L, BF_R = unary_union(_BF[:3]), unary_union(_BF[3:])
WAVE = unary_union(path_polys(PATHS['wf']))
LETTERS = functools.reduce(lambda a, b: a.symmetric_difference(b), path_polys(PATHS['wm']))
MARK_B = unary_union([BF_L, BF_R, WAVE]).bounds     # (4, 7.28, 60, 39.09) SVG-Einheiten
LET_B = LETTERS.bounds                              # Wortmarke, Grundlinie bei y = 0


def place(geom, sx, ox, oy):
    """SVG-Einheiten (y nach unten) -> PDF-Punkte: skalieren, y spiegeln, verschieben."""
    return affinity.translate(affinity.scale(geom, xfact=sx, yfact=-sx, origin=(0, 0)), ox, oy)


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
    c.drawPath(p, stroke=0, fill=1, fillMode=0)


def draw_lockup(c, x, y_top, width, ink, wave):
    """Bildmarke + Wortmarke nebeneinander (wie Kopfzeile von web-hafen.de), Breite in mm."""
    s = width / 167.0 * mm
    x0, y0 = T(x, y_top)
    yc = y0 - 14.5 * s
    k = 0.59375 * s
    for g, col in ((BF_L, ink), (BF_R, ink), (WAVE, wave)):
        draw_geom(c, place(g, k, x0, yc + 24 * k), col)
    kw = 19 / 739 * s
    draw_geom(c, place(LETTERS, kw, x0 + 48 * s, yc - 359.5 * kw), ink)


def draw_stacked(c, cx, cy, word_w, ink, wave, mark_ratio=0.50, gap_ratio=0.30):
    """Bildmarke zentriert über der Wortmarke (wie das Webhafen-Logo). cx, cy = Mitte in mm."""
    kw = word_w * mm / (LET_B[2] - LET_B[0])                 # pt pro Wortmarken-Einheit
    word_h = (LET_B[3] - LET_B[1]) * kw
    km = word_w * mark_ratio * mm / (MARK_B[2] - MARK_B[0])  # pt pro Bildmarken-Einheit
    mark_h = (MARK_B[3] - MARK_B[1]) * km
    gap = mark_h * gap_ratio
    total = mark_h + gap + word_h
    px, py = T(cx, cy)
    top = py + total / 2
    mx = px - (MARK_B[0] + MARK_B[2]) / 2 * km
    for g, col in ((BF_L, ink), (BF_R, ink), (WAVE, wave)):
        draw_geom(c, place(g, km, mx, top + MARK_B[1] * km), col)
    base = top - mark_h - gap - (-LET_B[1]) * kw   # Grundlinie der Wortmarke
    wx = px - (LET_B[0] + LET_B[2]) / 2 * kw
    draw_geom(c, place(LETTERS, kw, wx, base), ink)


def draw_wave_bullet(c, x, y_base, width, color):
    b = WAVE.bounds
    k = width * mm / (b[2] - b[0])
    px, py = T(x, y_base)
    draw_geom(c, place(WAVE, k, px - b[0] * k, py + 1.15 * mm + (b[1] + b[3]) / 2 * k), color)


# ------------------------------------------------------------------ Symbole (Lucide, ISC-Lizenz)
def _icon_d(el):
    tag = el.tag.split('}')[-1]
    a = el.attrib
    if tag == 'path':
        return a['d']
    if tag == 'circle':
        cx, cy, r = float(a['cx']), float(a['cy']), float(a['r'])
        return f'M{cx - r} {cy}a{r} {r} 0 1 0 {2 * r} 0a{r} {r} 0 1 0 {-2 * r} 0Z'
    if tag == 'rect':
        x, y, w, h = (float(a[k]) for k in ('x', 'y', 'width', 'height'))
        r = float(a.get('rx', 0))
        return (f'M{x + r} {y}H{x + w - r}A{r} {r} 0 0 1 {x + w} {y + r}V{y + h - r}'
                f'A{r} {r} 0 0 1 {x + w - r} {y + h}H{x + r}A{r} {r} 0 0 1 {x} {y + h - r}'
                f'V{y + r}A{r} {r} 0 0 1 {x + r} {y}Z')
    if tag == 'line':
        return f"M{a['x1']} {a['y1']}L{a['x2']} {a['y2']}"
    return None


def load_icon(name):
    root = ET.parse(os.path.join(HERE, 'icons', name + '.svg')).getroot()
    subpaths = []
    for el in root.iter():
        d = _icon_d(el)
        if not d:
            continue
        cur, closed = [], False
        for seg in parse_path(d):
            if isinstance(seg, Move):
                if len(cur) > 1:
                    subpaths.append((cur, closed))
                cur, closed = [seg.end], False
                continue
            if isinstance(seg, Close):
                closed = True
                continue
            if isinstance(seg, Line):
                cur.append(seg.end)
            elif isinstance(seg, CubicBezier):
                cur.append(('c', seg.control1, seg.control2, seg.end))
            else:  # Bogen / Quadratisch -> fein abtasten
                cur += [seg.point(t) for t in np.linspace(0, 1, 25)[1:]]
        if len(cur) > 1:
            subpaths.append((cur, closed))
    return subpaths


ICONS = {n: load_icon(n) for n in ('phone', 'mail', 'globe', 'map-pin')}


def draw_icon(c, name, x, y_base, size, color, cap_mm):
    """Symbol (24er-Raster) mit Kantenlänge size (mm), mittig zur Versalhöhe der Textzeile."""
    k = size * mm / 24.0
    px, py = T(x, y_base)
    oy = py + cap_mm * mm / 2 + 12 * k          # Mitte des Symbols = Mitte der Versalhöhe
    tf = lambda z: (px + z.real * k, oy - z.imag * k)
    c.saveState()
    c.setStrokeColor(color)
    c.setLineWidth(2.0 * k)                     # Lucide-Strichstärke
    c.setLineCap(1)
    c.setLineJoin(1)
    p = c.beginPath()
    for pts, closed in ICONS[name]:
        p.moveTo(*tf(pts[0]))
        for q in pts[1:]:
            if isinstance(q, tuple):
                p.curveTo(*tf(q[1]), *tf(q[2]), *tf(q[3]))
            else:
                p.lineTo(*tf(q))
        if closed:
            p.close()
    c.drawPath(p, stroke=1, fill=0)
    c.restoreState()


# ------------------------------------------------------------------ Text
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


def cap_mm(font, size):
    """Versalhöhe in mm (Mona Sans ~0.70 em)."""
    return 0.70 * size * 25.4 / 72


LIMIT_R = CW - 5.0          # Sicherheitsabstand rechts (mm)
CHECKS = []


def check(s, font, size, x, limit, spacing=0.0):
    right = x + width_mm(s, font, size, spacing)
    assert right <= limit, f'Text zu breit: {s!r} endet bei {right:.1f} mm (Grenze {limit:.1f})'
    CHECKS.append((s, round(right, 1), limit))



# ------------------------------------------------------------------ Website-Farben (hafen.css)
NACHT, NACHT2, KARTE = HexColor('#071220'), HexColor('#0D1E33'), HexColor('#0E2138')
FLIEDER, PAPIER, MUTE = HexColor('#CFDDF2'), HexColor('#DFE6EF'), HexColor('#9EAEC2')
GOLD, BLAU_TIEF = HexColor('#FFC24A'), HexColor('#083A80')


def rect(c, x, y, w, h, color, r=0, stroke=None, lw=0.5):
    """Rechteck in Karten-mm (x, y = oben links)."""
    px, py = T(x, y + h)
    if stroke:
        c.setStrokeColor(stroke)
        c.setLineWidth(lw)
    if color is not None:
        c.setFillColor(color)
    if r:
        c.roundRect(px, py, w * mm, h * mm, r * mm, stroke=1 if stroke else 0, fill=0 if color is None else 1)
    else:
        c.rect(px, py, w * mm, h * mm, stroke=1 if stroke else 0, fill=0 if color is None else 1)


def full_bleed(c, clip, color):
    if clip:
        l, b, r, t = clip
        c.setFillColor(color)
        c.rect(ORIGIN[0] - l * mm, ORIGIN[1] - b * mm, (CW + l + r) * mm, (CH + b + t) * mm, stroke=0, fill=1)


def clip_card(c, clip):
    """Zeichenbereich auf Karte (+ Beschnitt laut clip) begrenzen. Mit restoreState() beenden."""
    c.saveState()
    l, b, r, t = clip if clip else (0, 0, 0, 0)
    p = c.beginPath()
    p.rect(ORIGIN[0] - l * mm, ORIGIN[1] - b * mm, (CW + l + r) * mm, (CH + b + t) * mm)
    c.clipPath(p, stroke=0, fill=0)


def new_canvas(path, size, title):
    c = canvas.Canvas(path, pagesize=size, initialFontName='Mona', initialFontSize=7)
    c.setTitle(title)
    c.setAuthor('Webhafen – Webdesign & Entwicklung')
    return c


def card_pdf(path, front_fn, back_fn, title):
    W, H = (CW + 2 * BLEED) * mm, (CH + 2 * BLEED) * mm
    ORIGIN[:] = [BLEED * mm, BLEED * mm]
    c = new_canvas(path, (W, H), title)
    c.setSubject('Druckdaten 85 x 55 mm, 2 mm Beschnitt umlaufend')
    for fn in (front_fn, back_fn):
        c.setTrimBox((BLEED * mm, BLEED * mm, W - BLEED * mm, H - BLEED * mm))
        c.setBleedBox((0, 0, W, H))
        fn(c, (BLEED,) * 4)
        c.showPage()
    c.save()


def sheet_pdf(path, fronts, backs, title, front_bg=None, back_bg=None):
    """A4 hoch, 2 x 5 Karten Kante an Kante. fronts/backs: Funktion je Spalte.
    *_bg: durchgehende Grundfläche unter allen Karten (vermeidet Haarlinien zwischen Karten)."""
    PW, PH = A4
    cols, rows = 2, 5
    mx = (PW / mm - cols * CW) / 2
    my = (PH / mm - rows * CH) / 2
    c = new_canvas(path, A4, title)
    for side, bg in ((fronts, front_bg), (backs, back_bg)):
        if bg is not None:
            c.setFillColor(bg)
            c.rect((mx - BLEED) * mm, (my - BLEED) * mm, (cols * CW + 2 * BLEED) * mm,
                   (rows * CH + 2 * BLEED) * mm, stroke=0, fill=1)
        for r in range(rows):
            for col in range(cols):
                ORIGIN[:] = [(mx + col * CW) * mm, (my + (rows - 1 - r) * CH) * mm]
                clip = (BLEED if col == 0 else 0, BLEED if r == rows - 1 else 0,
                        BLEED if col == cols - 1 else 0, BLEED if r == 0 else 0)
                side[col](c, clip)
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


def preview(pdf, page, png, dpi=600):
    import pymupdf
    pg = pymupdf.open(pdf)[page]
    r = pymupdf.Rect(BLEED * mm, BLEED * mm, pg.rect.width - BLEED * mm, pg.rect.height - BLEED * mm)
    pg.get_pixmap(dpi=dpi, clip=r).save(png)
