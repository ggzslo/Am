"""Webhafen-Visitenkarte "Design & Code" – Druckdaten.

Vorderseite: unser 3D-Logo (Porzellan + Glaswelle) über nächtlichem Hafenwasser mit Spiegelung
             und Hafenlichtern, randlos (Rendering 1200 dpi, vorderseite_wasser.png).
             Optional: --mit-rahmen (Auswahlrahmen + Maiks Mauszeiger) oder --raster
             (freigestelltes Logo auf Arbeitsfläche mit Punktraster, logo3d.png).
Rückseite:   Kontaktdaten und Leistungen als aufgeräumter Code (Werte bündig in einer Spalte).
Rückseite, Texte und Rahmen sind Vektor.

Aufruf: python make_card_design_code.py ausgabe-ordner [--wasser bild.png] [--mit-rahmen] [--raster]
Erzeugt: Druck-PDF (Druckerei), A4-Bogen (10 Stück), Probedruck (1 Karte auf A4), Vorschaubilder.
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cardlib import *          # noqa
from reportlab.lib.colors import Color
from reportlab import rl_config
rl_config.useA85 = 0          # Bilddaten binär (Flate) statt ASCII85 -> kleinere Dateien

import argparse, json
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('out')
ap.add_argument('--wasser', default=os.path.join(HERE, 'vorderseite_wasser.png'))  # Hafenwasser-Szene, 89 x 59 mm (+ .json mit Logo-Umriss)
ap.add_argument('--raster', action='store_true')    # statt Wasser: Arbeitsfläche mit Punktraster + freigestelltes Logo
ap.add_argument('--mit-rahmen', dest='mit_rahmen', action='store_true')     # Wasser-Vorderseite zusätzlich mit Auswahlrahmen + Mauszeiger
ap.add_argument('--logo3d', default=os.path.join(HERE, 'logo3d.png'))             # freigestellt, RGBA (nur mit --raster)
A = ap.parse_args()
OUT = A.out
os.makedirs(OUT, exist_ok=True)
LOGO3D, WASSER = A.logo3d, A.wasser

# ------------------------------------------------------------------ Daten (Webhafen-Wissen)
NAME = 'Maik Tusch'
TELEFON, MAIL, WEB = '0160 43 23 105', 'info@web-hafen.de', 'web-hafen.de'
ORT = 'Waldstraße 38, 49733 Haren (Ems)'
LEISTUNGEN = 'Website-Erstellung · SEO · Hosting'

# ------------------------------------------------------------------ Farben
CANVAS = HexColor('#0C1424')      # Arbeitsfläche
DOT = HexColor('#22314B')         # Punktraster
SEL = HexColor('#4C8DFF')         # Auswahl
SEL_W = HexColor('#8CB8FF')       # Auswahl auf dem Wasserbild (heller, damit sie sich vom Blau abhebt)
PINK = HexColor('#FF5C8A')        # Maß-Linie
CYAN, ELEKTRO = HexColor('#39C6FF'), HexColor('#2F6BFF')
EDITOR = HexColor('#0A101C')
TAG, PUN, VAL = LICHT, HexColor('#6A7E9E'), HexColor('#F3F6FA')
NUM, NUM_AKT, COM = HexColor('#3E5070'), HexColor('#9FB2CF'), HexColor('#7489A8')


def rgba(hexs, a):
    c = HexColor(hexs)
    return Color(c.red, c.green, c.blue, alpha=a)


# ------------------------------------------------------------------ Helfer
def geom_path(c, geom):
    p = c.beginPath()
    for pg in (geom.geoms if hasattr(geom, 'geoms') else [geom]):
        for ring in [pg.exterior] + list(pg.interiors):
            xy = list(ring.coords)
            p.moveTo(*xy[0])
            for q in xy[1:]:
                p.lineTo(*q)
            p.close()
    return p


def fill_gradient(c, geom, x0, y0, x1, y1, colors):
    c.saveState()
    c.clipPath(geom_path(c, geom), stroke=0, fill=0, fillMode=0)
    c.linearGradient(x0, y0, x1, y1, colors, extend=True)
    c.restoreState()


def logo_parts_stacked(cx, cy, word_w, mark_ratio=0.52, gap_ratio=0.28):
    kw = word_w * mm / (LET_B[2] - LET_B[0])
    word_h = (LET_B[3] - LET_B[1]) * kw
    km = word_w * mark_ratio * mm / (MARK_B[2] - MARK_B[0])
    mark_h = (MARK_B[3] - MARK_B[1]) * km
    total = mark_h + mark_h * gap_ratio + word_h
    px, py = T(cx, cy)
    top = py + total / 2
    mx = px - (MARK_B[0] + MARK_B[2]) / 2 * km
    br = [place(g, km, mx, top + MARK_B[1] * km) for g in (BF_L, BF_R)]
    wave = place(WAVE, km, mx, top + MARK_B[1] * km)
    base = top - mark_h - mark_h * gap_ratio - (-LET_B[1]) * kw
    letters = place(LETTERS, kw, px - (LET_B[0] + LET_B[2]) / 2 * kw, base)
    return br, wave, letters


def dot_grid(c, clip, step=2.5, r=0.14):
    """Punktraster; 85 und 55 mm sind Vielfache von 2,5 mm -> läuft auf dem Bogen nahtlos weiter."""
    l, b, rr, t = clip if clip else (0, 0, 0, 0)
    xs = np.arange(step / 2 - np.ceil(l / step) * step, CW + rr, step)
    ys = np.arange(step / 2 - np.ceil(t / step) * step, CH + b, step)
    c.setFillColor(DOT)
    p = c.beginPath()
    for X in xs:
        for Y in ys:
            p.circle(*T(X, Y), r * mm)
    c.drawPath(p, stroke=0, fill=1)


def canvas_bg(c, clip):
    full_bleed(c, clip, CANVAS)
    clip_card(c, clip)
    dot_grid(c, clip)
    c.restoreState()


def label_pill(c, x, y, s, font, size, fill, ink, center=False, pad=1.2, h=3.0):
    w = width_mm(s, font, size) + 2 * pad
    if center:
        x -= w / 2
    rect(c, x, y, w, h, fill, r=0.7)
    text(c, x + pad, y + h / 2 + cap_mm(font, size) / 2, s, font, size, ink)
    return w


def handle(c, x, y, s=1.2, col=None):
    px, py = T(x - s / 2, y + s / 2)
    c.setFillColor(white); c.setStrokeColor(col or SEL); c.setLineWidth(0.45)
    c.rect(px, py, s * mm, s * mm, stroke=1, fill=1)


def cursor(c, x, y, color, name):
    pts = [(0, 0), (0, 4.6), (1.15, 3.55), (2.0, 5.4), (2.75, 5.05), (1.95, 3.25), (3.45, 3.2)]
    p = c.beginPath()
    for i, (a, b) in enumerate(pts):
        (p.moveTo if i == 0 else p.lineTo)(*T(x + a, y + b))
    p.close()
    c.setFillColor(color); c.setStrokeColor(white); c.setLineWidth(0.45); c.setLineJoin(1)
    c.drawPath(p, stroke=1, fill=1)
    return label_pill(c, x + 3.2, y + 4.8, name, 'Semi', 5.4, color, NACHT, pad=1.3, h=3.3)


# ------------------------------------------------------------------ Vorderseite
def front(c, clip):
    """Arbeitsfläche mit Punktraster, 3D-Logo ausgewählt, Maiks Mauszeiger am Anfasser."""
    canvas_bg(c, clip)
    from PIL import Image as _I
    w_px, h_px = _I.open(LOGO3D).size
    lw = 40.0                                   # Breite des 3D-Logos auf der Karte (mm)
    lh = lw * h_px / w_px
    lx, ly = (CW - lw) / 2, 25.6 - lh / 2       # oben links (Karten-mm)
    c.drawImage(LOGO3D, *T(lx, ly + lh), lw * mm, lh * mm, mask='auto')
    pad = 2.2
    selection(c, lx - pad, ly - pad, lx + lw + pad, ly + lh + pad)


def selection(c, X0, Y0, X1, Y1, sel=None, lw=0.5):
    """Auswahlrahmen mit vier Anfassern und Maiks Mauszeiger unten rechts."""
    sel = sel or SEL
    c.setStrokeColor(sel); c.setLineWidth(lw)
    c.rect(*T(X0, Y1), (X1 - X0) * mm, (Y1 - Y0) * mm, stroke=1, fill=0)
    for hx in (X0, X1):
        for hy in (Y0, Y1):
            handle(c, hx, hy, 1.4, sel)
    cursor(c, X1 + 0.5, Y1 + 0.5, GOLD, 'Maik')
    assert Y1 + 0.5 + 4.8 + 3.3 <= CH - 3.0 and X1 + 0.5 + 3.2 + 9 <= CW - 3.0, 'Mauszeiger zu nah am Rand'
    assert X0 - 0.7 >= 3.0 and Y0 - 0.7 >= 3.0, 'Rahmen zu nah am Rand'


def front_wasser(c, clip):
    """3D-Logo über nächtlichem Hafenwasser (randlos); mit --mit-rahmen zusätzlich ausgewählt wie im Design-Programm."""
    bb = json.load(open(os.path.splitext(WASSER)[0] + '.json'))
    clip_card(c, clip)
    c.drawImage(WASSER, *T(-BLEED, CH + BLEED), (CW + 2 * BLEED) * mm, (CH + 2 * BLEED) * mm)
    c.restoreState()
    FW, FH = CW + 2 * BLEED, CH + 2 * BLEED           # Bild = Karte inkl. Beschnitt
    lx0, lx1 = bb['x0'] * FW - BLEED, bb['x1'] * FW - BLEED
    ly0, ly1 = bb['y0'] * FH - BLEED, bb['y1'] * FH - BLEED
    if not A.mit_rahmen:
        return
    pad = 2.2
    selection(c, lx0 - pad, ly0 - pad, lx1 + pad, ly1 + pad, sel=SEL_W, lw=0.55)


FRONT = front if A.raster else front_wasser


# ------------------------------------------------------------------ Rückseite
KEY, STR, PUNKT = HexColor('#8DB0E8'), HexColor('#F3F6FA'), HexColor('#55688A')


def code_line(c, x, y, parts, size):
    for s, col in parts:
        text(c, x, y, s, 'Geist', size, col)
        x += width_mm(s, 'Geist', size)
    return x


def back(c, clip):
    felder = [('name', NAME), ('leistungen', LEISTUNGEN), ('tel', TELEFON),
              ('mail', MAIL), ('web', WEB), ('ort', ORT)]
    size, lh = 6.3, 4.4
    breite = max(len(k) for k, _ in felder) + 1          # Werte bündig in einer Spalte
    full_bleed(c, clip, EDITOR)
    L = 6.0
    for i in range(3):
        c.setFillColor(HexColor('#2B3A55'))
        c.circle(*T(L + 0.75 + i * 2.6, 6.6), 0.75 * mm, stroke=0, fill=1)
    text(c, L + 9.0, 7.6, 'webhafen.js', 'Geist', 5.6, MUTE)
    clip_card(c, clip)
    c.setStrokeColor(HexColor('#1B2840')); c.setLineWidth(0.4)
    c.line(*T(-BLEED, 10.8), *T(CW + BLEED, 10.8))
    c.restoreState()
    zeilen = [[('const ', KEY), ('webhafen', STR), (' = {', PUNKT)]]
    for k, v in felder:
        zeilen.append([('  ' + k, KEY), (':' + ' ' * (breite - len(k)), PUNKT), ('"', PUNKT),
                       (v, GOLD if k == 'name' else STR), ('",', PUNKT)])
    zeilen.append([('};', PUNKT)])
    y = 17.4
    for i, parts in enumerate(zeilen):
        text(c, L, y, f'{i + 1:>2}', 'Geist', size, NUM)
        xe = code_line(c, L + 5.2, y, parts, size)
        assert xe <= CW - 4.5, f'Code-Zeile zu lang: {xe:.1f} mm'
        last = (xe, y)
        y += lh
    assert last[1] <= CH - 5.0, f'Code zu hoch: {last[1]:.1f} mm'
    ch = cap_mm('Geist', size)
    rect(c, last[0] + 0.6, last[1] - ch - 0.3, 1.3, ch + 0.9, GOLD)   # Text-Cursor


# ------------------------------------------------------------------ Probedruck: 1 Karte mittig auf A4
def probe_pdf(path, back, title):
    PW, PH = A4
    ox, oy = (PW / mm - CW) / 2, (PH / mm - CH) / 2
    c = new_canvas(path, A4, title)
    for n, fn in enumerate((FRONT, back)):
        ORIGIN[:] = [ox * mm, oy * mm]
        fn(c, (BLEED,) * 4)
        # Schnittmarken
        c.setStrokeColor(black); c.setLineWidth(0.25)
        for x in (ox, ox + CW):
            c.line(x * mm, (oy + CH + 3) * mm, x * mm, (oy + CH + 9) * mm)
            c.line(x * mm, (oy - 3) * mm, x * mm, (oy - 9) * mm)
        for y in (oy, oy + CH):
            c.line((ox - 3) * mm, y * mm, (ox - 9) * mm, y * mm)
            c.line((ox + CW + 3) * mm, y * mm, (ox + CW + 9) * mm, y * mm)
        grau = HexColor('#555555')
        if n == 0:
            c.setFillColor(grau); c.setFont('Mona', 9)
            c.drawString(20 * mm, (PH / mm - 20) * mm, 'Webhafen – Probedruck Visitenkarte "Design & Code"')
            c.setFont('Mona', 8)
            for i, s in enumerate(['Drucken: Größe "Tatsächliche Größe" bzw. 100 %, beidseitig, Wenden an der langen Kante,',
                                   'Qualität "Hoch". Danach an den Schnittmarken ausschneiden (85 x 55 mm).']):
                c.drawString(20 * mm, (PH / mm - 26 - i * 4.2) * mm, s)
            # Kontrollmaß: muss nachgemessen genau 50 mm lang sein
            y = 30 * mm
            c.setStrokeColor(black); c.setLineWidth(0.4)
            c.line(20 * mm, y, 70 * mm, y)
            for x in (20, 70):
                c.line(x * mm, y - 1.5 * mm, x * mm, y + 1.5 * mm)
            c.setFont('Mona', 8); c.setFillColor(grau)
            c.drawString(74 * mm, y - 1.0 * mm, 'Kontrollmaß: genau 50 mm? Dann stimmt die Druckgröße.')
        c.showPage()
    c.save()


# ------------------------------------------------------------------ Ausgabe
card_pdf(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), FRONT, back,
         'Webhafen Visitenkarte Design & Code')
sheet_pdf(os.path.join(OUT, 'webhafen-visitenkarten-a4-bogen.pdf'), [FRONT, FRONT], [back, back],
          'Webhafen Visitenkarten Design & Code – A4-Bogen 10 Stück',
          front_bg=(HexColor('#081428') if FRONT is front_wasser else CANVAS), back_bg=EDITOR)
probe_pdf(os.path.join(OUT, 'probedruck-1-karte.pdf'), back, 'Webhafen Probedruck Visitenkarte')
print('ok pdf')
try:
    preview(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), 0, os.path.join(OUT, 'vorschau_vorne.png'), dpi=1200)
    preview(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), 1, os.path.join(OUT, 'vorschau_hinten.png'), dpi=1200)
    print('ok vorschau')
except ImportError:
    pass
