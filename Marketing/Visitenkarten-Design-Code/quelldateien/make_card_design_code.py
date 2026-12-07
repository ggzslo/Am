"""Webhafen-Visitenkarte "Design & Code" – Druckdaten.

Vorderseite: unser 3D-Logo (Porzellan + Glaswelle) über nächtlichem Hafenwasser mit Spiegelung
             und Hafenlichtern, randlos (Rendering 1200 dpi, vorderseite_wasser.png).
             Optional: --mit-rahmen (Auswahlrahmen + Maiks Mauszeiger) oder --raster
             (freigestelltes Logo auf Arbeitsfläche mit Punktraster, logo3d.png).
Rückseite:   Code-Editor (webhafen.js) mit Slogan als Kommentar, Kontakt + Leistungen als JS-Objekt,
             Namenszeile als aktive Zeile; unten Hafenwasser (hafen_ohne_logo.png).
Texte, Fensterleiste und Rahmen sind Vektor.

Aufruf: python make_card_design_code.py ausgabe-ordner [--wasser bild.png] [--mit-rahmen] [--raster]
Erzeugt: Druck-PDF (Druckerei), A4-Bogen (10 Stück), Probedruck (1 Karte auf A4), Vorschaubilder,
         dazu (wenn lackform_logo.json vorhanden) Druck-PDF für Onlineprinters mit partiellem UV-Lack
         auf dem Signet: Volltonfarbe "coating" (100 % Cyan), auf Überdrucken.
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cardlib import *          # noqa
from reportlab.lib.colors import Color, CMYKColorSep
from reportlab import rl_config
rl_config.useA85 = 0          # Bilddaten binär (Flate) statt ASCII85 -> kleinere Dateien

import argparse, json
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('out')
ap.add_argument('--wasser', default=os.path.join(HERE, 'vorderseite_wasser.png'))  # Hafenwasser-Szene, 89 x 59 mm (+ .json mit Logo-Umriss)
ap.add_argument('--raster', action='store_true')    # statt Wasser: Arbeitsfläche mit Punktraster + freigestelltes Logo
ap.add_argument('--hafen', default=os.path.join(HERE, 'hafen_ohne_logo.png'))     # Hafenszene ohne Logo (Rückseite unten)
ap.add_argument('--mit-rahmen', dest='mit_rahmen', action='store_true')     # Wasser-Vorderseite zusätzlich mit Auswahlrahmen + Mauszeiger
ap.add_argument('--logo3d', default=os.path.join(HERE, 'logo3d.png'))             # freigestellt, RGBA (nur mit --raster)
ap.add_argument('--lackform', default=os.path.join(HERE, 'lackform_logo.json'))   # partieller UV-Lack (make_lackform.py)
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

# ------------------------------------------------------------------ Partieller UV-Lack (Onlineprinters)
# Vorgabe Onlineprinters: zusätzliches Farbfeld "coating", Farbtyp Vollton, Farbwert 100 % Cyan,
# Lackelemente auf Überdrucken. Im PDF-Betrachter erscheint die Fläche daher cyan – gedruckt wird
# sie als farbloser Glanzlack.
COATING = CMYKColorSep(1, 0, 0, 0, spotName='coating', density=1)


def lack_geom():
    from shapely.geometry import shape
    from shapely.ops import unary_union
    d = json.load(open(A.lackform))
    return unary_union([shape(dict(type='Polygon', coordinates=co)) for co in d['polygons']])


def front_lack(c, clip):
    """Vorderseite wie front_wasser, dazu die Lackform auf dem Signet (Klammern + Glaswelle)."""
    front_wasser(c, clip)
    from shapely import affinity
    g = affinity.affine_transform(lack_geom(), [mm, 0, 0, mm, ORIGIN[0] - BLEED * mm, ORIGIN[1] - BLEED * mm])
    c.saveState()
    c.setFillOverprint(True)
    c.setStrokeOverprint(True)
    c.setOverprintMask(1)
    c.setFillColor(COATING)
    c.drawPath(geom_path(c, g), stroke=0, fill=1, fillMode=0)
    c.restoreState()


def vorschau_lack(png, scale=0.5):
    """Zeigt, wo der Lack hinkommt: Vorderseite abgedunkelt, Lackfläche hell markiert (Endformat)."""
    from PIL import Image, ImageDraw
    im = Image.open(WASSER).convert('RGB')
    W, H = im.size
    k = W / (CW + 2 * BLEED)
    dark = Image.blend(im, Image.new('RGB', im.size, (0, 0, 0)), 0.55)
    mask = Image.new('L', im.size, 0)
    d = ImageDraw.Draw(mask)
    T_ = lambda co: [(x * k, H - y * k) for x, y in co]
    g = lack_geom()
    for pg in getattr(g, 'geoms', [g]):
        d.polygon(T_(pg.exterior.coords), fill=255)
        for h in pg.interiors:
            d.polygon(T_(h.coords), fill=0)
    hell = Image.blend(im, Image.new('RGB', im.size, (0, 200, 255)), 0.55)
    out = Image.composite(hell, dark, mask)
    edge = mask.filter(__import__('PIL.ImageFilter', fromlist=['x']).FIND_EDGES)
    out.paste((0, 230, 255), mask=edge)
    b = round(BLEED * k)
    out = out.crop((b, b, W - b, H - b))
    out.resize((round(out.width * scale), round(out.height * scale)), Image.LANCZOS).save(png)


# ------------------------------------------------------------------ Rückseite
# Code-Editor (webhafen.js), unten Hafenwasser mit Lichtspiegelungen wie auf der Vorderseite
R = dict(bg=HexColor('#101A2D'), bar=HexColor('#0C1424'), tab=HexColor('#18253D'), line=HexColor('#22324F'),
         tabtext=HexColor('#C9D4E5'), kw=HexColor('#C3A6FF'), var=HexColor('#FFFFFF'), key=HexColor('#9BBCF0'),
         pun=HexColor('#7A8EB0'), brace=HexColor('#D6DFEC'), str=HexColor('#E9EEF6'), name=GOLD,
         com=HexColor('#7F94B6'), num=HexColor('#4E6386'), num_akt=HexColor('#C2D0E4'),
         akt=Color(1, 1, 1, alpha=0.065), cursor=GOLD)
AMPEL = [HexColor('#FF5F57'), HexColor('#FEBC2E'), HexColor('#28C840')]
SLOGAN_CODE = '// ' + SLOGAN                    # "Websites, die Kunden begeistern."
BAR_H = 8.6                                     # Fensterleiste (mm)


def code_line(c, x, y, parts, size):
    for s, col in parts:
        text(c, x, y, s, 'Geist', size, col)
        x += width_mm(s, 'Geist', size)
    return x


def rueckseite_hintergrund(src, dst, hell=1.30, anteil=0.40):
    """Editor-Hintergrund mit Hafenwasser im unteren Teil (aus der Hafenszene ohne Logo, 89 x 59 mm).
    Wasser aufgehellt, weich in die Editorfläche überblendet."""
    from PIL import Image as _I
    im = _I.open(src).convert('RGB')
    W, H = im.size
    a = np.asarray(im).astype(np.float32) / 255.0
    a = np.clip(a * hell, 0, 1) ** 0.92 * 255.0
    bg = np.array([R['bg'].red, R['bg'].green, R['bg'].blue], np.float32) * 255
    h = int(anteil * H)
    out = np.tile(bg, (H, W, 1))
    out[H - h:] = a[H - h:]
    yy = np.arange(H)[:, None, None].astype(np.float32)
    t = np.clip((yy - (H - h)) / (0.62 * h), 0, 1)
    t = t * t * (3 - 2 * t)
    out = bg * (1 - t) + out * t
    _I.fromarray(np.clip(np.rint(out), 0, 255).astype(np.uint8)).save(dst)


def back(c, clip):
    """Code-Editor: Fensterleiste mit Ampel und Tab, Slogan als Kommentar, Kontakt als JS-Objekt,
    Namenszeile als aktive Zeile mit Cursor; unten Hafenwasser."""
    clip_card(c, clip)
    c.drawImage(RUECK_BG, *T(-BLEED, CH + BLEED), (CW + 2 * BLEED) * mm, (CH + 2 * BLEED) * mm)
    rect(c, -BLEED, -BLEED, CW + 2 * BLEED, BAR_H + BLEED, R['bar'])
    c.restoreState()
    # Fensterleiste
    cy = BAR_H / 2
    for i, col in enumerate(AMPEL):
        c.setFillColor(col)
        c.circle(*T(4.2 + i * 2.5, cy), 0.8 * mm, stroke=0, fill=1)       # >= 3 mm vom Schnittrand
    tab_x = 14.0
    tw = width_mm('webhafen.js', 'Geist', 5.4) + 7.0
    rect(c, tab_x, 1.6, tw, BAR_H - 1.6, R['tab'], r=0.9)
    rect(c, tab_x, BAR_H - 1.0, tw, 1.0, R['tab'])
    c.setFillColor(GOLD); c.circle(*T(tab_x + 2.3, cy + 0.6), 0.55 * mm, stroke=0, fill=1)
    text(c, tab_x + 4.0, cy + 1.45, 'webhafen.js', 'Geist', 5.4, R['tabtext'])
    clip_card(c, clip)
    c.setStrokeColor(R['line']); c.setLineWidth(0.35)
    c.line(*T(-BLEED, BAR_H), *T(tab_x, BAR_H))
    c.line(*T(tab_x + tw, BAR_H), *T(CW + BLEED, BAR_H))
    c.restoreState()
    # Code
    felder = [('name', NAME), ('leistungen', LEISTUNGEN), ('tel', TELEFON),
              ('mail', MAIL), ('web', WEB), ('ort', ORT)]
    breite = max(len(k) for k, _ in felder) + 1          # Werte bündig in einer Spalte
    zeilen = [[(SLOGAN_CODE, R['com'])],
              [('const ', R['kw']), ('webhafen', R['var']), (' = ', R['pun']), ('{', R['brace'])]]
    for k, v in felder:
        zeilen.append([('  ' + k, R['key']), (':' + ' ' * (breite - len(k)), R['pun']), ('"', R['pun']),
                       (v, R['name'] if k == 'name' else R['str']), ('",', R['pun'])])
    zeilen.append([('};', R['brace'])])
    size, lh, L, y = 6.0, 3.85, 5.0, 13.9
    AKT = 2                                              # Namenszeile = aktive Zeile
    ch = cap_mm('Geist', size)
    clip_card(c, clip)
    for i, parts in enumerate(zeilen):
        if i == AKT:
            c.setFillColor(R['akt'])
            px, py = T(-BLEED, y + (lh - ch) / 2)
            c.rect(px, py, (CW + 2 * BLEED) * mm, lh * mm, stroke=0, fill=1)
        text(c, L, y, f'{i + 1:>2}', 'Geist', size, R['num_akt'] if i == AKT else R['num'])
        xe = code_line(c, L + 5.0, y, parts, size)
        assert xe <= CW - 4.0, f'Code-Zeile {i + 1} zu lang: {xe:.1f} mm'
        if i == AKT:
            cur = (xe, y)
        last = y
        y += lh
    c.restoreState()
    assert last <= CH - 5.0, f'Code zu hoch: {last:.1f} mm'
    rect(c, cur[0] + 0.5, cur[1] - ch - 0.3, 0.45, ch + 0.9, R['cursor'])   # Text-Cursor in der Namenszeile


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
RUECK_BG = os.path.join(OUT, '_rueckseite_hintergrund.png')
rueckseite_hintergrund(A.hafen, RUECK_BG)
card_pdf(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), FRONT, back,
         'Webhafen Visitenkarte Design & Code')
sheet_pdf(os.path.join(OUT, 'webhafen-visitenkarten-a4-bogen.pdf'), [FRONT, FRONT], [back, back],
          'Webhafen Visitenkarten Design & Code – A4-Bogen 10 Stück',
          front_bg=(HexColor('#081428') if FRONT is front_wasser else CANVAS), back_bg=R['bg'])
probe_pdf(os.path.join(OUT, 'probedruck-1-karte.pdf'), back, 'Webhafen Probedruck Visitenkarte')
LACK_PDF = os.path.join(OUT, 'webhafen-visitenkarte-design-code_onlineprinters-uv-lack.pdf')
if os.path.exists(A.lackform) and FRONT is front_wasser:
    card_pdf(LACK_PDF, front_lack, back, 'Webhafen Visitenkarte Design & Code – partieller UV-Lack (Onlineprinters)')
    vorschau_lack(os.path.join(OUT, 'vorschau_uv-lack.png'))
print('ok pdf')
try:
    preview(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), 0, os.path.join(OUT, 'vorschau_vorne.png'), dpi=1200)
    preview(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), 1, os.path.join(OUT, 'vorschau_hinten.png'), dpi=1200)
    print('ok vorschau')
except ImportError:
    pass
os.remove(RUECK_BG)
