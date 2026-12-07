"""Webhafen-Visitenkarte "Design & Code" – Druckdaten.

Vorderseite: das Logo im Design-Programm ausgewählt (Rahmen mit Anfassern), Maiks
             Mauszeiger am Anfasser – auf dunkler Arbeitsfläche mit Punktraster.
Rückseite:   Kontaktdaten als aufgeräumter Code (Werte bündig in einer Spalte).
             Variante "kontakt" oder "leistungen".
Alles Vektor (keine Bilder): Schrift und Linien so scharf, wie der Drucker kann.

Aufruf: python make_card_design_code.py ausgabe-ordner
Erzeugt: Druck-PDFs (Druckerei), A4-Bögen (10 Stück, auch 5 + 5 gemischt),
         Probedruck (1 Karte auf A4), Vorschaubilder.
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cardlib import *          # noqa
from reportlab.lib.colors import Color

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

# ------------------------------------------------------------------ Daten (Webhafen-Wissen)
NAME = 'Maik Tusch'
TELEFON, MAIL, WEB = '0160 43 23 105', 'info@web-hafen.de', 'web-hafen.de'
ORT = 'Waldstraße 38, 49733 Haren (Ems)'
SLOGAN = 'Websites, die Kunden begeistern.'
LEISTUNGEN_Z = ['Website-Erstellung · Website-Relaunch ·', 'SEO & Google-Profil · Hosting & Betreuung']

# ------------------------------------------------------------------ Farben
CANVAS = HexColor('#0C1424')      # Arbeitsfläche
DOT = HexColor('#22314B')         # Punktraster
SEL = HexColor('#4C8DFF')         # Auswahl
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


def handle(c, x, y, s=1.2):
    px, py = T(x - s / 2, y + s / 2)
    c.setFillColor(white); c.setStrokeColor(SEL); c.setLineWidth(0.45)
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
    """Arbeitsfläche mit Punktraster, Logo ausgewählt, Maiks Mauszeiger am Anfasser – sonst nichts."""
    canvas_bg(c, clip)
    br, wave, letters = logo_parts_stacked(CW / 2, 26.0, 40.0)
    for g in br + [letters]:
        draw_geom(c, g, white)
    wb = wave.bounds
    fill_gradient(c, wave, wb[0], wb[3], wb[2], wb[1], [CYAN, ELEKTRO])
    ab = unary_union(br + [wave, letters]).bounds
    pad = 2.2 * mm
    x0, y0, x1, y1 = ab[0] - pad, ab[1] - pad, ab[2] + pad, ab[3] + pad
    c.setStrokeColor(SEL); c.setLineWidth(0.5)
    c.rect(x0, y0, x1 - x0, y1 - y0, stroke=1, fill=0)
    X0, X1 = (x0 - ORIGIN[0]) / mm, (x1 - ORIGIN[0]) / mm
    Y0, Y1 = CH - (y1 - ORIGIN[1]) / mm, CH - (y0 - ORIGIN[1]) / mm
    for hx in (X0, X1):
        for hy in (Y0, Y1):
            handle(c, hx, hy, 1.4)
    cursor(c, X1 + 0.5, Y1 + 0.5, GOLD, 'Maik')


# ------------------------------------------------------------------ Rückseite
KEY, STR, PUNKT = HexColor('#8DB0E8'), HexColor('#F3F6FA'), HexColor('#55688A')


def code_line(c, x, y, parts, size):
    for s, col in parts:
        text(c, x, y, s, 'Geist', size, col)
        x += width_mm(s, 'Geist', size)
    return x


def make_back(variant):
    felder = [('name', NAME), ('rolle', 'Webdesign & Entwicklung'), ('tel', TELEFON),
              ('mail', MAIL), ('web', WEB), ('ort', ORT)]
    if variant == 'leistungen':
        felder.append(('leistungen', 'Website-Erstellung · SEO · Hosting'))
        size, lh = 6.3, 4.0
    else:
        size, lh = 7.0, 4.4
    breite = max(len(k) for k, _ in felder) + 1          # Werte bündig in einer Spalte

    def back(c, clip):
        full_bleed(c, clip, EDITOR)
        L = 6.0
        # Titelzeile: drei Punkte + Dateiname, darunter feine Linie über die ganze Breite
        for i in range(3):
            c.setFillColor(HexColor('#2B3A55'))
            c.circle(*T(L + 0.75 + i * 2.6, 6.6), 0.75 * mm, stroke=0, fill=1)
        text(c, L + 9.0, 7.6, 'webhafen.js', 'Geist', 5.6, MUTE)
        clip_card(c, clip)
        c.setStrokeColor(HexColor('#1B2840')); c.setLineWidth(0.4)
        c.line(*T(-BLEED, 10.8), *T(CW + BLEED, 10.8))
        c.restoreState()
        # Code
        zeilen = [[('const ', KEY), ('webhafen', STR), (' = {', PUNKT)]]
        for k, v in felder:
            zeilen.append([('  ' + k, KEY), (':' + ' ' * (breite - len(k)), PUNKT), ('"', PUNKT),
                           (v, GOLD if k == 'name' else STR), ('",', PUNKT)])
        zeilen.append([('};', PUNKT)])
        y = 17.0
        for i, parts in enumerate(zeilen):
            text(c, L, y, f'{i + 1:>2}', 'Geist', size, NUM)
            xe = code_line(c, L + 5.2, y, parts, size)
            assert xe <= CW - 4.5, f'Code-Zeile zu lang: {xe:.1f} mm'
            last = (xe, y)
            y += lh
        assert last[1] <= CH - 5.0, f'Code zu hoch: {last[1]:.1f} mm'
        ch = cap_mm('Geist', size)
        rect(c, last[0] + 0.6, last[1] - ch - 0.3, 1.3, ch + 0.9, GOLD)   # Text-Cursor
    return back


BACKS = {'kontakt': make_back('kontakt'), 'leistungen': make_back('leistungen')}


# ------------------------------------------------------------------ Probedruck: 1 Karte mittig auf A4
def probe_pdf(path, back, title):
    PW, PH = A4
    ox, oy = (PW / mm - CW) / 2, (PH / mm - CH) / 2
    c = new_canvas(path, A4, title)
    for n, fn in enumerate((front, back)):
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
for v, back in BACKS.items():
    suf = '' if v == 'kontakt' else '-leistungen'
    card_pdf(os.path.join(OUT, f'webhafen-visitenkarte-design-code{suf}_druck.pdf'), front, back,
             f'Webhafen Visitenkarte Design & Code ({v})')
    sheet_pdf(os.path.join(OUT, f'webhafen-visitenkarten-a4-bogen{suf}.pdf'), [front, front], [back, back],
              f'Webhafen Visitenkarten Design & Code – A4-Bogen 10 Stück ({v})', front_bg=CANVAS, back_bg=EDITOR)
    probe_pdf(os.path.join(OUT, f'probedruck-1-karte{suf}.pdf'), back, f'Webhafen Probedruck ({v})')
    print('ok', v)
sheet_pdf(os.path.join(OUT, 'webhafen-visitenkarten-a4-bogen-gemischt.pdf'), [front, front],
          [BACKS['kontakt'], BACKS['leistungen']],
          'Webhafen Visitenkarten Design & Code – A4-Bogen gemischt (5 x Kontakt, 5 x Leistungen)',
          front_bg=CANVAS, back_bg=EDITOR)
print('ok gemischt')
try:
    preview(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), 0, os.path.join(OUT, 'vorschau_vorne.png'))
    preview(os.path.join(OUT, 'webhafen-visitenkarte-design-code_druck.pdf'), 1, os.path.join(OUT, 'vorschau_hinten_kontakt.png'))
    preview(os.path.join(OUT, 'webhafen-visitenkarte-design-code-leistungen_druck.pdf'), 1,
            os.path.join(OUT, 'vorschau_hinten_leistungen.png'))
    print('ok vorschau')
except ImportError:
    pass
