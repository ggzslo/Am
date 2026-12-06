"""Zwei Visitenkarten-Richtungen mit mehr Effekt – Schrift, Logo und Linien bleiben Vektor (scharf).

D "Aurora"        – leuchtendes Farbband (Blau/Cyan/Violett/Gold), 3D-Logo mit Glanz, Glas-Kacheln
E "Design & Code" – vorne Design-Arbeitsfläche (Auswahlrahmen, Zeichenstift, Cursor "Maik"),
                    hinten Code-Editor mit den Kontaktdaten

Aufruf: python entwurf2.py ausgabe-ordner [D E] [--variant kontakt|leistungen]
"""
import os, sys, math
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cardlib import *          # noqa
from reportlab.lib.colors import Color

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
args = sys.argv[2:]
VARIANT = 'leistungen'
if '--variant' in args:
    VARIANT = args[args.index('--variant') + 1]
    args = [a for a in args if a not in ('--variant', VARIANT)]
WHICH = args or ['D', 'E']

NAME = 'Maik Tusch'
ROLLE = 'WEBDESIGN & ENTWICKLUNG'
TELEFON, MAIL, WEB = '0160 43 23 105', 'info@web-hafen.de', 'web-hafen.de'
ADRESSE_2Z = ['Waldstraße 38', '49733 Haren (Ems)']
LEISTUNGEN = ['Website-Erstellung', 'Website-Relaunch', 'SEO & Google-Profil', 'Hosting & Betreuung']

CYAN = HexColor('#39C6FF')
ELEKTRO = HexColor('#2F6BFF')
VIOLETT = HexColor('#7B5CFF')
ORANGE = HexColor('#FF9F2E')


def rgba(hexs, a):
    c = HexColor(hexs)
    return Color(c.red, c.green, c.blue, alpha=a)


# ------------------------------------------------------------------ Geometrie-Helfer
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


def fill_gradient(c, geom, x0, y0, x1, y1, colors, positions=None):
    """Fläche (shapely, in pt) mit linearem Verlauf füllen; Koordinaten in pt."""
    c.saveState()
    c.clipPath(geom_path(c, geom), stroke=0, fill=0, fillMode=0)
    c.linearGradient(x0, y0, x1, y1, colors, positions, extend=True)
    c.restoreState()


def logo_parts_stacked(cx, cy, word_w, mark_ratio=0.5, gap_ratio=0.30):
    """Logo-Teile (shapely, in pt auf der Seite) für gestapeltes Logo, Mitte cx, cy in mm."""
    kw = word_w * mm / (LET_B[2] - LET_B[0])
    word_h = (LET_B[3] - LET_B[1]) * kw
    km = word_w * mark_ratio * mm / (MARK_B[2] - MARK_B[0])
    mark_h = (MARK_B[3] - MARK_B[1]) * km
    gap = mark_h * gap_ratio
    total = mark_h + gap + word_h
    px, py = T(cx, cy)
    top = py + total / 2
    mx = px - (MARK_B[0] + MARK_B[2]) / 2 * km
    br = [place(g, km, mx, top + MARK_B[1] * km) for g in (BF_L, BF_R)]
    wave = place(WAVE, km, mx, top + MARK_B[1] * km)
    base = top - mark_h - gap - (-LET_B[1]) * kw
    letters = place(LETTERS, kw, px - (LET_B[0] + LET_B[2]) / 2 * kw, base)
    return br, wave, letters, (top, top - total)


def extrude(geom, dx, dy, steps):
    """Seitenflächen einer Extrusion (Vereinigung verschobener Kopien), dx/dy in pt."""
    parts = [affinity.translate(geom, dx * k / steps, dy * k / steps) for k in range(1, steps + 1)]
    return unary_union(parts)


# ------------------------------------------------------------------ Aurora-Hintergrund (weich gewollt)
def aurora_png(path, mode):
    W, H = 2102, 1394                        # 89 x 59 mm bei 600 dpi
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = x / (W - 1), y / (H - 1)
    base = np.array([6, 16, 40], np.float32) / 255
    img = np.ones((H, W, 3), np.float32) * base
    vio = np.array([0.48, 0.36, 1.00], np.float32)
    blu = np.array([0.16, 0.40, 1.00], np.float32)
    cya = np.array([0.20, 0.80, 1.00], np.float32)
    gold = np.array([1.00, 0.76, 0.29], np.float32)
    t = np.clip(u, 0, 1)[..., None]
    col = np.where(t < 0.5, vio + (blu - vio) * (t / 0.5), blu + (cya - blu) * ((t - 0.5) / 0.5))

    def screen(a, b):
        return 1 - (1 - a) * (1 - b)

    if mode == 'front':
        vc = 0.86 - 0.70 * u + 0.08 * np.sin(2 * np.pi * (1.15 * u + 0.1))
        d = v - vc
        wide = np.exp(-(d / 0.22) ** 2)
        core = np.exp(-(d / 0.045) ** 2)
        d2 = v - (vc + 0.17 + 0.025 * np.sin(2 * np.pi * (1.6 * u + 0.4)))
        g = np.exp(-(d2 / 0.03) ** 2) * np.clip((u - 0.25) / 0.45, 0, 1)
        img = screen(img, col * (wide * 0.80)[..., None])
        img = screen(img, (col * 0.5 + 0.5) * (core * 0.45)[..., None])
        img = screen(img, gold * (g * 0.70)[..., None])
    else:  # Rückseite: Glühen oben rechts und unten links, Mitte ruhig für Text
        r1 = np.sqrt(((u - 1.02) / 0.55) ** 2 + ((v + 0.05) / 0.55) ** 2)
        r2 = np.sqrt(((u + 0.05) / 0.45) ** 2 + ((v - 1.05) / 0.35) ** 2)
        img = screen(img, col * (np.exp(-r1 ** 2 * 1.6) * 0.75)[..., None])
        img = screen(img, vio * (np.exp(-r2 ** 2 * 1.8) * 0.55)[..., None])
        vc = 0.08 + 0.10 * u
        img = screen(img, gold * (np.exp(-((v - vc) / 0.012) ** 2) * np.clip((u - 0.55) / 0.4, 0, 1) * 0.0)[..., None])
    # Vignette + feines Dithering gegen Streifen
    img *= (1 - 0.25 * np.clip(((u - 0.5) ** 2 + (v - 0.5) ** 2) * 1.6, 0, 1) ** 1.2)[..., None]
    img += (np.random.default_rng(1).random((H, W, 1)) - 0.5) / 255
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path)


def draw_bg(c, png, clip):
    clip_card(c, clip)
    c.drawImage(png, ORIGIN[0] - BLEED * mm, ORIGIN[1] - BLEED * mm, (CW + 2 * BLEED) * mm, (CH + 2 * BLEED) * mm)
    c.restoreState()


def sparkle(c, x, y, r, color):
    """Vierzackiger Glanzstern (Vektor)."""
    px, py = T(x, y)
    R, k = r * mm, r * mm * 0.18
    p = c.beginPath()
    p.moveTo(px, py + R)
    p.curveTo(px + k * 0.3, py + k, px + k, py + k * 0.3, px + R, py)
    p.curveTo(px + k, py - k * 0.3, px + k * 0.3, py - k, px, py - R)
    p.curveTo(px - k * 0.3, py - k, px - k, py - k * 0.3, px - R, py)
    p.curveTo(px - k, py + k * 0.3, px - k * 0.3, py + k, px, py + R)
    p.close()
    c.setFillColor(color)
    c.drawPath(p, stroke=0, fill=1)


# ================================================================== D  "Aurora"
AUR_F = os.path.join(OUT, '_aurora_vorne.png')
AUR_B = os.path.join(OUT, '_aurora_hinten.png')


def d_front(c, clip):
    draw_bg(c, AUR_F, clip)
    # feine Lichtlinien entlang des Farbbands (scharf)
    clip_card(c, clip)
    c.setLineCap(1)
    for i in range(14):
        a = 0.10 + 0.45 * (1 - abs(i - 6.5) / 7)
        c.setStrokeColor(rgba('#FFFFFF', a * 0.55))
        c.setLineWidth(0.3)
        p = c.beginPath()
        for j, X in enumerate(np.linspace(-BLEED, CW + BLEED, 160)):
            uu = (X + BLEED) / (CW + 2 * BLEED)
            vc = 0.86 - 0.70 * uu + 0.08 * math.sin(2 * math.pi * (1.15 * uu + 0.1))
            Y = -BLEED + (CH + 2 * BLEED) * (vc + (i - 6.5) * 0.010 * (1 + 0.8 * math.sin(2 * math.pi * uu + i * 0.3)))
            (p.moveTo if j == 0 else p.lineTo)(*T(X, Y))
        c.drawPath(p, stroke=1, fill=0)
    c.restoreState()
    # 3D-Logo
    br, wave, letters, _ = logo_parts_stacked(CW / 2, 26.5, 44.0, 0.52, 0.28)
    solid = unary_union(br + [letters])
    dx, dy = 0.38 * mm, -0.52 * mm
    side = extrude(unary_union(br + [wave, letters]), dx, dy, 12)
    b = side.bounds
    fill_gradient(c, side, b[0], b[3], b[2], b[1], [HexColor('#2A55B8'), HexColor('#0C1D45')])
    tb = solid.bounds
    fill_gradient(c, solid, 0, tb[3], 0, tb[1], [white, HexColor('#E8EFFB'), HexColor('#B9CBEA')], [0, 0.55, 1])
    wb = wave.bounds
    fill_gradient(c, wave, wb[0], wb[3], wb[2], wb[1], [HexColor('#FFE08A'), GOLD, ORANGE], [0, 0.5, 1])
    # Glanzkante oben an den Klammern
    c.saveState(); c.setStrokeColor(rgba('#FFFFFF', 0.9)); c.setLineWidth(0.25)
    for g in br:
        c.drawPath(geom_path(c, g), stroke=1, fill=0)
    c.restoreState()
    sparkle(c, 63.3, 13.4, 1.5, white)
    sparkle(c, 66.0, 17.0, 0.7, rgba('#FFFFFF', 0.8))
    sparkle(c, 19.5, 41.5, 1.0, rgba('#FFE7A8', 0.95))


def icon_bubble(c, name, x, y_base, size_txt, d=4.0):
    """Symbol weiß in einem Kreis mit Blauverlauf, mittig zur Textzeile."""
    ch = cap_mm('Mona', size_txt)
    cy = y_base - ch / 2
    px, py = T(x + d / 2, cy)
    c.saveState()
    p = c.beginPath(); p.circle(px, py, d / 2 * mm)
    c.clipPath(p, stroke=0, fill=0)
    c.linearGradient(px - d / 2 * mm, py + d / 2 * mm, px + d / 2 * mm, py - d / 2 * mm, [ELEKTRO, CYAN])
    c.restoreState()
    s = d * 0.56
    draw_icon(c, name, x + (d - s) / 2, y_base, s, white, ch)   # Symbolmitte = Kreismitte


def gradient_text(c, x, y, s, font, size, colors, spacing=0.0):
    px, py = T(x, y)
    w = width_mm(s, font, size, spacing) * mm
    c.saveState()
    t = c.beginText(px, py)
    t.setFont(font, size)
    t.setCharSpace(spacing)
    t.setTextRenderMode(7)
    t.textOut(s)
    c.drawText(t)
    c.linearGradient(px, py, px + w, py, colors)
    c.restoreState()


def glass(c, x, y, w, h, r=1.2):
    c.saveState()
    c.setFillColor(rgba('#FFFFFF', 0.09))
    c.setStrokeColor(rgba('#FFFFFF', 0.30))
    c.setLineWidth(0.4)
    px, py = T(x, y + h)
    c.roundRect(px, py, w * mm, h * mm, r * mm, stroke=1, fill=1)
    c.restoreState()


def d_back(c, clip):
    draw_bg(c, AUR_B, clip)
    L = 6.0
    draw_lockup(c, L, 5.6, 25.0, white, GOLD)
    gradient_text(c, L, 17.6, NAME, 'Wide', 12.5, [white, HexColor('#BFD4FF')], -0.3)
    text(c, L, 21.5, ROLLE, 'Geist', 5.5, GOLD, 0.6)
    size = 7.3
    if VARIANT == 'leistungen':
        ys = [28.6, 33.1, 37.6, 42.1]
        rows = [('phone', TELEFON), ('mail', MAIL), ('globe', WEB), ('map-pin', ADRESSE_2Z[0])]
        for (ic, s), y in zip(rows, ys):
            icon_bubble(c, ic, L, y, size, 3.6)
            text(c, L + 5.0, y, s, 'MonaMed', size, white)
        text(c, L + 5.0, 45.6, ADRESSE_2Z[1], 'MonaMed', size, white)
        R = 50.0
        for i, s in enumerate(LEISTUNGEN):
            y = 25.4 + i * 4.75
            glass(c, R, y, CW - 5.0 - R, 4.05)
            draw_wave_bullet(c, R + 1.5, y + 2.9, 2.0, GOLD)
            text(c, R + 4.2, y + 2.9, s, 'MonaMed', 6.4, white)
            check(s, 'MonaMed', 6.4, R + 4.2, CW - 5.6)
    else:
        ys = [29.6, 34.6, 39.6, 44.6]
        rows = [('phone', TELEFON), ('mail', MAIL), ('globe', WEB),
                ('map-pin', ADRESSE_2Z[0] + ' · ' + ADRESSE_2Z[1])]
        for (ic, s), y in zip(rows, ys):
            icon_bubble(c, ic, L, y, 7.8, 3.9)
            text(c, L + 5.4, y, s, 'MonaMed', 7.8, white)
    s1, s2 = 'Websites, die Kunden ', 'begeistern.'
    text(c, L, 51.3, s1, 'Young', 7.6, white)
    text(c, L + width_mm(s1, 'Young', 7.6), 51.3, s2, 'Young', 7.6, GOLD)
    sparkle(c, 77.0, 9.0, 1.3, white)
    sparkle(c, 73.6, 12.4, 0.6, rgba('#FFFFFF', 0.8))


# ================================================================== E  "Design & Code"
CANVAS = HexColor('#0C1424')
DOT = HexColor('#1F2D45')
SEL = HexColor('#4C8DFF')
PINK = HexColor('#FF5C8A')


def dot_grid(c, clip, step=2.2, r=0.13):
    l, b, rr, t = clip if clip else (0, 0, 0, 0)
    c.setFillColor(DOT)
    xs = np.arange(-l + step / 2, CW + rr, step)
    ys = np.arange(-t + step / 2, CH + b, step)
    p = c.beginPath()
    for X in xs:
        for Y in ys:
            px, py = T(X, Y)
            p.circle(px, py, r * mm)
    c.drawPath(p, stroke=0, fill=1)


def canvas_bg(c, clip):
    full_bleed(c, clip, CANVAS)
    clip_card(c, clip)
    dot_grid(c, clip)
    c.restoreState()


def handle(c, x, y, s=1.15):
    px, py = T(x - s / 2, y + s / 2)
    c.setFillColor(white); c.setStrokeColor(SEL); c.setLineWidth(0.45)
    c.rect(px, py, s * mm, s * mm, stroke=1, fill=1)


def label_pill(c, x, y, s, font, size, fill, ink, center=False, pad=1.2, h=3.0):
    w = width_mm(s, font, size) + 2 * pad
    if center:
        x -= w / 2
    rect(c, x, y, w, h, fill, r=0.7)
    text(c, x + pad, y + h / 2 + cap_mm(font, size) / 2, s, font, size, ink)
    return w


def cursor(c, x, y, color, name):
    """Mauszeiger (Spitze bei x, y) mit Namensschild wie in Design-Programmen."""
    pts = [(0, 0), (0, 4.6), (1.15, 3.55), (2.0, 5.4), (2.75, 5.05), (1.95, 3.25), (3.45, 3.2)]
    p = c.beginPath()
    for i, (a, b) in enumerate(pts):
        (p.moveTo if i == 0 else p.lineTo)(*T(x + a, y + b))
    p.close()
    c.setFillColor(color); c.setStrokeColor(white); c.setLineWidth(0.45); c.setLineJoin(1)
    c.drawPath(p, stroke=1, fill=1)
    label_pill(c, x + 3.2, y + 4.8, name, 'Semi', 5.2, color, NACHT, pad=1.3, h=3.2)


def e_front(c, clip):
    canvas_bg(c, clip)
    # Rahmen-Beschriftung wie im Design-Programm
    text(c, 4.5, 5.0, '# Visitenkarte', 'Geist', 4.8, MUTE)
    text(c, CW - 4.5 - width_mm('100 %', 'Geist', 4.8), 5.0, '100 %', 'Geist', 4.8, MUTE)
    # Logo
    cx, cy, ww = CW / 2, 25.0, 40.0
    br, wave, letters, (top, bot) = logo_parts_stacked(cx, cy, ww, 0.52, 0.28)
    for g in br + [letters]:
        draw_geom(c, g, white)
    wb = wave.bounds
    fill_gradient(c, wave, wb[0], wb[3], wb[2], wb[1], [CYAN, ELEKTRO])
    allb = unary_union(br + [wave, letters]).bounds
    pad = 1.6 * mm
    x0, y0, x1, y1 = allb[0] - pad, allb[1] - pad, allb[2] + pad, allb[3] + pad
    # Mess-Linie links (wie Abstands-Anzeige)
    lx0, ly = ORIGIN[0], (y0 + y1) / 2
    c.setStrokeColor(PINK); c.setLineWidth(0.4)
    c.line(lx0 + 0.0, ly, x0, ly)
    c.line(lx0 + 0.0, ly - 0.8 * mm, lx0, ly + 0.8 * mm)
    dist = (x0 - lx0) / mm
    lbl = f'{dist:.0f}'
    w = width_mm(lbl, 'Geist', 4.6) + 2.0
    mxm = ((lx0 + x0) / 2 - ORIGIN[0]) / mm
    myy = CH - (ly - ORIGIN[1]) / mm
    label_pill(c, mxm, myy - 1.5, lbl, 'Geist', 4.6, PINK, white, center=True, pad=1.0, h=3.0)
    # Auswahlrahmen + Anfasser
    c.setStrokeColor(SEL); c.setLineWidth(0.45)
    c.rect(x0, y0, x1 - x0, y1 - y0, stroke=1, fill=0)
    X0, X1 = (x0 - ORIGIN[0]) / mm, (x1 - ORIGIN[0]) / mm
    Y0, Y1 = CH - (y1 - ORIGIN[1]) / mm, CH - (y0 - ORIGIN[1]) / mm   # oben, unten in Karten-mm
    for hx in (X0, (X0 + X1) / 2, X1):
        for hy in (Y0, (Y0 + Y1) / 2, Y1):
            if not (hx == (X0 + X1) / 2 and hy == (Y0 + Y1) / 2):
                handle(c, hx, hy)
    label_pill(c, X0, Y0 - 4.2, 'Logo', 'Semi', 4.8, SEL, white, pad=1.1, h=2.9)
    size_lbl = f'{X1 - X0:.0f} × {Y1 - Y0:.0f}'
    label_pill(c, (X0 + X1) / 2, Y1 + 1.6, size_lbl, 'Geist', 4.6, SEL, white, center=True, pad=1.1, h=2.9)
    # Zeichenstift-Pfad (Bezier mit Ankerpunkten und Griffen) in Gold
    P0, C1, C2, P1, C3, C4, P2 = (6.0, 46.5), (15.0, 40.0), (25.5, 51.5), (37.5, 47.0), (49.5, 42.5), (56.5, 52.0), (65.0, 45.5)
    c.setStrokeColor(GOLD); c.setLineWidth(0.7); c.setLineCap(1)
    p = c.beginPath(); p.moveTo(*T(*P0)); p.curveTo(*T(*C1), *T(*C2), *T(*P1)); p.curveTo(*T(*C3), *T(*C4), *T(*P2))
    c.drawPath(p, stroke=1, fill=0)
    c.setLineWidth(0.35); c.setStrokeColor(rgba('#FFC24A', 0.85))
    for a, b in ((P1, C2), (P1, C3)):
        c.line(*T(*a), *T(*b))
    for q in (C2, C3):
        c.setFillColor(GOLD); c.circle(*T(*q), 0.55 * mm, stroke=0, fill=1)
    for q, active in ((P0, False), (P1, True), (P2, False)):
        s = 1.25
        px, py = T(q[0] - s / 2, q[1] + s / 2)
        c.setFillColor(GOLD if active else CANVAS); c.setStrokeColor(GOLD); c.setLineWidth(0.45)
        c.rect(px, py, s * mm, s * mm, stroke=1, fill=1)
    cursor(c, 66.2, 46.4, GOLD, 'Maik')
    # Farbfelder unten links
    for i, col in enumerate((ELEKTRO, LICHT, GOLD, white)):
        c.setFillColor(col); c.setStrokeColor(rgba('#FFFFFF', 0.35)); c.setLineWidth(0.3)
        c.circle(*T(6.2 + i * 3.2, 51.0), 1.15 * mm, stroke=1, fill=1)


def code_line(c, x, y, parts, size):
    for s, col in parts:
        text(c, x, y, s, 'Geist', size, col)
        x += width_mm(s, 'Geist', size)
    return x


def e_back(c, clip):
    canvas_bg(c, clip)
    wx, wy, ww, wh = 3.6, 3.6, CW - 7.2, CH - 7.2
    rect(c, wx, wy, ww, wh, HexColor('#0A101C'), r=1.8, stroke=HexColor('#25344E'), lw=0.45)
    # Titelleiste
    for i, col in enumerate(('#FF5F57', '#FEBC2E', '#28C840')):
        c.setFillColor(HexColor(col)); c.circle(*T(wx + 3.0 + i * 2.6, wy + 2.9), 0.75 * mm, stroke=0, fill=1)
    rect(c, wx + 11.0, wy + 1.0, 21.0, 3.8, HexColor('#141E31'), r=0.8)
    text(c, wx + 12.4, wy + 3.65, 'kontakt.html', 'Geist', 5.0, HexColor('#C9D6EA'))
    draw_lockup(c, wx + ww - 19.5, wy + 1.35, 17.0, HexColor('#8FA3C2'), LICHT)
    c.setStrokeColor(HexColor('#1C2940')); c.setLineWidth(0.4)
    c.line(*T(wx, wy + 5.8), *T(wx + ww, wy + 5.8))
    # Code
    TAG, PUN, VAL, NUM, COM = LICHT, HexColor('#5D7090'), HexColor('#F3F6FA'), HexColor('#3A4B67'), HexColor('#6B819F')
    size = 6.15 if VARIANT == 'leistungen' else 6.5
    lh = 3.32 if VARIANT == 'leistungen' else 4.1

    def tag(name, value, indent=1, vcol=VAL):
        return [('  ' * indent, VAL), ('<', PUN), (name, TAG), ('>', PUN), (value, vcol), ('</', PUN), (name, TAG), ('>', PUN)]

    lines = [[('<', PUN), ('visitenkarte', TAG), ('>', PUN)],
             tag('name', NAME, vcol=GOLD),
             [('  <!-- Webdesign & Entwicklung -->', COM)],
             tag('tel', TELEFON),
             tag('mail', MAIL),
             tag('web', WEB),
             tag('ort', 'Waldstraße 38, 49733 Haren (Ems)')]
    if VARIANT == 'leistungen':
        lines += [[('  <', PUN), ('leistungen', TAG), ('>', PUN)],
                  [('    Website-Erstellung · Relaunch ·', VAL)],
                  [('    SEO & Google-Profil · Hosting', VAL)],
                  [('  </', PUN), ('leistungen', TAG), ('>', PUN)]]
    else:
        lines += [[('  <!-- Websites, die Kunden begeistern. -->', COM)]]
    lines += [[('</', PUN), ('visitenkarte', TAG), ('>', PUN)]]
    y = wy + 10.4
    active = 3
    for i, parts in enumerate(lines):
        if i == active:   # aktuelle Zeile hervorgehoben
            rect(c, wx + 0.25, y - lh * 0.72, ww - 0.5, lh, HexColor('#13213A'))
        n = f'{i + 1:>2}'
        text(c, wx + 1.6, y, n, 'Geist', size, NUM if i != active else HexColor('#8FA3C2'))
        xe = code_line(c, wx + 6.4, y, parts, size)
        assert xe <= wx + ww - 1.5, f'Code-Zeile zu lang: {parts} -> {xe:.1f}'
        last_x, last_y = xe, y
        y += lh
    # blinkender Cursor
    rect(c, last_x + 0.5, last_y - cap_mm('Geist', size) - 0.3, 1.3, cap_mm('Geist', size) + 0.9, GOLD)


DESIGNS = {'D': (d_front, d_back), 'E': (e_front, e_back)}
if 'D' in WHICH:
    aurora_png(AUR_F, 'front')
    aurora_png(AUR_B, 'back')
for key in WHICH:
    f, b = DESIGNS[key]
    pdf = os.path.join(OUT, f'entwurf_{key}_{VARIANT}.pdf')
    card_pdf(pdf, f, b, f'Webhafen Visitenkarte Entwurf {key}')
    preview(pdf, 0, os.path.join(OUT, f'{key}_vorne.png'), dpi=300)
    preview(pdf, 1, os.path.join(OUT, f'{key}_hinten_{VARIANT}.png'), dpi=300)
    print('ok', key, VARIANT)
