"""Drei Design-Richtungen für die Webhafen-Visitenkarte (reine Vektorgrafik).

A "Seide"   – Seidenband fließt durch die Code-Klammern, ein Goldfaden
B "Startseite" – die Karte als Mini-Website: Navigation, Hero-Satz, Buttons
C "Plakat"  – riesige Klammern, angeschnitten, goldene Welle

Aufruf: python entwurf.py ausgabe-ordner [A B C]
"""
import os, sys, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cardlib import *          # noqa
from reportlab.lib.colors import Color

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
WHICH = sys.argv[2:] or ['A', 'B', 'C']

CHIP = HexColor('#ECF0F6')
TIEF = HexColor('#1C3B6B')


def lerp(c1, c2, t):
    t = min(max(t, 0.0), 1.0)
    return Color(c1.red + (c2.red - c1.red) * t, c1.green + (c2.green - c1.green) * t,
                 c1.blue + (c2.blue - c1.blue) * t)


# ------------------------------------------------------------------ Seidenband
def ribbon(c, fn, x0, x1, n, lw, palette, gold_i=None, steps=220, levels=10, by_index=False):
    """Band aus n Linien. fn(x) -> (mitte_y, breite, drehwinkel) in mm.
    palette(z) -> Farbe, z in [0, 1] (0 = hinten, 1 = vorne). Linien werden nach Tiefe sortiert gezeichnet."""
    xs = np.linspace(x0, x1, steps)
    cy, w, th = (np.array(v) for v in zip(*[fn(x) for x in xs]))
    c.saveState()
    c.setLineWidth(lw)
    c.setLineCap(1)
    c.setLineJoin(1)
    segs = []
    for i in range(n):
        s = i / (n - 1) - 0.5
        ys = cy + s * w * np.cos(th)
        z = 0.5 + s * np.sin(th)                     # 0..1
        q = np.clip(np.round(z * (levels - 1)), 0, levels - 1).astype(int)
        if by_index:
            q[:] = round(i / (n - 1) * (levels - 1))
        start = 0
        for k in range(1, steps + 1):
            if k == steps or q[k] != q[start]:
                e = min(k, steps - 1)
                segs.append((q[start], i, xs[start:e + 1], ys[start:e + 1]))
                start = k - 1 if k < steps else k
    segs.sort(key=lambda t: t[0])
    for lev, i, sx, sy in segs:
        col = GOLD if i == gold_i else palette(lev / (levels - 1))
        c.setStrokeColor(col)
        p = c.beginPath()
        p.moveTo(*T(sx[0], sy[0]))
        for a, b in zip(sx[1:], sy[1:]):
            p.lineTo(*T(a, b))
        c.drawPath(p, stroke=1, fill=0)
    c.restoreState()


def stacked_geom(cx, cy, word_w, mark_ratio=0.5, gap_ratio=0.30):
    """Lage der gestapelten Bildmarke (mm): Einheit, Oberkante Marke, Spitzen der Klammern."""
    u = word_w * mark_ratio / (MARK_B[2] - MARK_B[0])          # mm pro Logo-Einheit
    kw = word_w / (LET_B[2] - LET_B[0])
    mark_h = (MARK_B[3] - MARK_B[1]) * u
    total = mark_h + mark_h * gap_ratio + (LET_B[3] - LET_B[1]) * kw
    top = cy - total / 2
    tip_y = top + (24 - MARK_B[1]) * u
    return u, top, (cx - 28 * u, tip_y), (cx + 28 * u, tip_y)


# ================================================================== A  "Seide"
A_BG = KARTE


def a_front(c, clip):
    full_bleed(c, clip, A_BG)
    cx, cy, ww, mr = CW / 2, 25.5, 38.0, 0.56
    u, top, tl, tr = stacked_geom(cx, cy, ww, mr)
    D = tl[0] + BLEED                       # Strecke Spitze -> Außenkante (inkl. Beschnitt)
    gap = 1.9 * u

    def side(sign):
        def fn(x):
            t = min(abs(x - (tl[0] if sign > 0 else tr[0])) / D, 1.0)
            y = tl[1] + sign * 7.0 * math.sin(math.pi * t) * (1 - 0.25 * t)
            w = 15.5 * t ** 0.7
            th = 0.35 + math.pi * 1.15 * t
            return y, w, th
        return fn

    pal = lambda z: lerp(TIEF, LICHT, z / 0.75) if z < 0.75 else lerp(LICHT, FLIEDER, (z - 0.75) / 0.25)
    clip_card(c, clip)
    ribbon(c, side(+1), -BLEED, tl[0] - gap, 40, 0.45, pal, gold_i=12)
    ribbon(c, side(-1), tr[0] + gap, CW + BLEED, 40, 0.45, pal, gold_i=12)
    c.restoreState()
    draw_stacked(c, cx, cy, ww, white, LICHT, mark_ratio=mr, gap_ratio=0.30)


def a_back(c, clip):
    L, R = 6.0, 47.5
    draw_lockup(c, L, 5.8, 26.0, TINTE, WELLE)
    text(c, L, 17.4, NAME, 'Wide', 11.0, TINTE, -0.3)
    text(c, L, 21.2, ROLLE, 'Geist', 5.5, BLAU, 0.55)
    # Seidenfaden quer über die Karte (an beiden Rändern gleich hoch -> nahtlos auf dem Bogen)
    pal = lambda z: lerp(HexColor('#B7C8E6'), BLAU, z)
    fn = lambda x: (25.2 + 0.9 * math.sin(2 * math.pi * x / CW + 0.4), 2.2 + 0.8 * math.sin(4 * math.pi * x / CW),
                    0.6 + 2 * math.pi * x / CW)
    clip_card(c, clip)
    ribbon(c, fn, -BLEED, CW + BLEED, 7, 0.4, pal, gold_i=None, levels=7, by_index=True)
    c.restoreState()
    ys = [31.0, 34.9, 38.8, 42.7, 46.4]
    size = 7.4
    contact_rows(c, L, ys, size, 2.55, 1.5, ADRESSE_2Z)
    text(c, R, ys[0], 'LEISTUNGEN', 'Geist', 5.5, BLAU, 0.55)
    for i, s in enumerate(LEISTUNGEN):
        draw_wave_bullet(c, R, ys[1 + i], 2.2, WELLE)
        text(c, R + 3.3, ys[1 + i], s, 'Mona', size, TINTE)
        check(s, 'Mona', size, R + 3.3, LIMIT_R)
    text(c, L, 51.4, SLOGAN, 'Young', 7.4, BLAU)


# ================================================================== B  "Startseite"
B_BG = NACHT2


def nav(c, items, x_right, y, size, color, active=None, active_fill=None, active_ink=None):
    """Mini-Navigation, rechtsbündig. Aktiver Punkt als Pillen-Button."""
    x = x_right
    for s in reversed(items):
        w = width_mm(s, 'MonaMed', size)
        if s == active:
            pw = w + 3.6
            rect(c, x - pw, y - 2.75, pw, 3.9, active_fill, r=1.95)
            text(c, x - pw + 1.8, y, s, 'MonaMed', size, active_ink)
            x -= pw + 2.6
        else:
            text(c, x - w, y, s, 'MonaMed', size, color)
            x -= w + 2.6


def b_front(c, clip):
    full_bleed(c, clip, B_BG)
    L = 6.0
    draw_lockup(c, L, 5.2, 23.0, white, LICHT)
    nav(c, ['Leistungen', 'Preise', 'Kontakt'], CW - 6.0, 8.3, 5.2, MUTE, 'Kontakt', LICHT, NACHT)
    # Eyebrow wie auf der Website
    c.setFillColor(GOLD)
    c.circle(*T(L + 0.8, 18.55), 0.8 * mm, stroke=0, fill=1)
    text(c, L + 2.8, 19.2, 'WEBDESIGN IN HAREN (EMS)', 'Geist', 5.2, MUTE, 0.6)
    sz = 15.5
    text(c, L - 0.3, 27.6, 'Wer Sie sucht,', 'Wide', sz, white, -0.035 * sz)
    text(c, L - 0.3, 34.1, 'findet Sie.', 'Wide', sz, white, -0.035 * sz)
    text(c, L - 0.1, 41.0, 'Und bleibt.', 'Young', sz * 0.92, FLIEDER, -0.02 * sz)
    check('Wer Sie sucht,', 'Wide', sz, L - 0.3, LIMIT_R, -0.035 * sz)
    # Button
    s = 'web-hafen.de'
    w = width_mm(s, 'Semi', 6.6) + 9.0
    rect(c, L, 44.6, w, 5.6, GOLD, r=2.8)
    text(c, L + 2.9, 48.45, s, 'Semi', 6.6, NACHT)
    ax, ay = L + w - 3.9, 47.4                              # Pfeil
    c.setStrokeColor(NACHT); c.setLineWidth(0.7); c.setLineCap(1); c.setLineJoin(1)
    p = c.beginPath(); p.moveTo(*T(ax - 1.3, ay)); p.lineTo(*T(ax + 1.1, ay))
    p.moveTo(*T(ax + 0.1, ay - 1.0)); p.lineTo(*T(ax + 1.1, ay)); p.lineTo(*T(ax + 0.1, ay + 1.0))
    c.drawPath(p, stroke=1, fill=0)


def pill(c, x, y, icon, s, filled, size=7.0):
    h = 5.0
    tw = width_mm(s, 'MonaMed', size)
    w = 2.2 + 2.6 + 1.5 + tw + 2.4
    if filled:
        rect(c, x, y, w, h, BLAU, r=h / 2)
        ink, ic = white, white
    else:
        rect(c, x, y, w, h, None, r=h / 2, stroke=HexColor('#AFC0D9'), lw=0.6)
        ink, ic = TINTE, BLAU
    base = y + h / 2 + cap_mm('MonaMed', size) / 2
    draw_icon(c, icon, x + 2.2, base, 2.6, ic, cap_mm('MonaMed', size))
    text(c, x + 2.2 + 2.6 + 1.5, base, s, 'MonaMed', size, ink)
    return x + w


def b_back(c, clip):
    L, R = 6.0, 49.0
    draw_lockup(c, L, 5.2, 23.0, TINTE, WELLE)
    nav(c, ['Leistungen', 'Preise', 'Kontakt'], CW - 6.0, 8.3, 5.2, GRAU, 'Kontakt', BLAU, white)
    text(c, L, 18.0, NAME, 'Wide', 11.0, TINTE, -0.3)
    text(c, L, 21.7, ROLLE, 'Geist', 5.3, BLAU, 0.55)
    pill(c, L, 25.0, 'phone', TELEFON, True)
    pill(c, L, 31.0, 'mail', MAIL, False)
    ch = cap_mm('Mona', 7.0)
    draw_icon(c, 'globe', L + 2.2, 40.2, 2.6, BLAU, ch)
    text(c, L + 6.3, 40.2, WEB, 'MonaMed', 7.0, BLAU)
    c.setStrokeColor(BLAU); c.setLineWidth(0.4)
    c.line(*T(L + 6.3, 40.9), *T(L + 6.3 + width_mm(WEB, 'MonaMed', 7.0), 40.9))
    draw_icon(c, 'map-pin', L + 2.2, 44.6, 2.6, GRAU, ch)
    text(c, L + 6.3, 44.6, ADRESSE_2Z[0] + ',', 'Mona', 6.6, GRAU)
    text(c, L + 6.3, 47.8, ADRESSE_2Z[1], 'Mona', 6.6, GRAU)
    # Leistungen als Karten
    text(c, R, 26.6, 'LEISTUNGEN', 'Geist', 5.3, BLAU, 0.55)
    for i, s in enumerate(LEISTUNGEN):
        y = 28.4 + i * 4.75
        rect(c, R, y, CW - 5.0 - R, 4.1, CHIP, r=1.1)
        draw_wave_bullet(c, R + 1.6, y + 2.95, 2.0, WELLE)
        text(c, R + 4.4, y + 2.95, s, 'MonaMed', 6.5, TINTE)
        check(s, 'MonaMed', 6.5, R + 4.4, CW - 6.0)
    text(c, L, 52.0, SLOGAN, 'Young', 7.0, BLAU)


# ================================================================== C  "Plakat"
C_BG = BLAU


def c_front(c, clip):
    full_bleed(c, clip, C_BG)
    clip_card(c, clip)
    mw = 93.0                                   # Breite der Bildmarke (mm) – etwas breiter als die Karte
    u = mw / (MARK_B[2] - MARK_B[0])
    k = u * mm
    cx, cy = CW / 2, 23.0
    px, py = T(cx, cy)
    ox = px - (MARK_B[0] + MARK_B[2]) / 2 * k
    oy = py + (MARK_B[1] + MARK_B[3]) / 2 * k
    for g, col in ((BF_L, white), (BF_R, white), (WAVE, GOLD)):
        draw_geom(c, place(g, k, ox, oy), col)
    c.restoreState()
    # Wortmarke klein unten
    ww = 30.0
    kw = ww * mm / (LET_B[2] - LET_B[0])
    bx, by = T(CW / 2, 49.0)
    draw_geom(c, place(LETTERS, kw, bx - (LET_B[0] + LET_B[2]) / 2 * kw, by), white)


def c_back(c, clip):
    L, R = 6.0, 49.0
    # kleine Bildmarke oben rechts
    u = 14.0 / (MARK_B[2] - MARK_B[0])
    k = u * mm
    px, py = T(CW - 6.0 - 14.0, 6.2)
    for g, col in ((BF_L, TINTE), (BF_R, TINTE), (WAVE, WELLE)):
        draw_geom(c, place(g, k, px - MARK_B[0] * k, py + MARK_B[1] * k), col)
    text(c, L, 13.0, NAME.split()[0], 'WideX', 15.0, TINTE, -0.5)
    text(c, L, 19.2, NAME.split()[1], 'WideX', 15.0, BLAU, -0.5)
    text(c, L, 24.2, ROLLE, 'Geist', 5.4, GRAU, 0.55)
    ys = [31.0, 34.9, 38.8, 42.7, 46.4]
    size = 7.4
    contact_rows(c, L, ys, size, 2.55, 1.5, ADRESSE_2Z)
    for i, s in enumerate(LEISTUNGEN):
        text(c, R, ys[i], f'0{i + 1}', 'Geist', 5.6, BLAU)
        text(c, R + 4.4, ys[i], s, 'Mona', size, TINTE)
        check(s, 'Mona', size, R + 4.4, LIMIT_R)
    text(c, L, 51.4, SLOGAN, 'Young', 7.4, BLAU)


# ------------------------------------------------------------------ Hilfsfunktionen aus make_card_klar
def contact_rows(c, x, ys, size, icon, gap, address_lines):
    tx = x + icon + gap
    ch = cap_mm('Mona', size)
    for (ic, s), y in zip([('phone', TELEFON), ('mail', MAIL), ('globe', WEB)], ys):
        draw_icon(c, ic, x, y, icon, BLAU, ch)
        text(c, tx, y, s, 'Mona', size, TINTE)
    draw_icon(c, 'map-pin', x, ys[3], icon, BLAU, ch)
    for i, s in enumerate(address_lines):
        text(c, tx, ys[3 + i], s, 'Mona', size, GRAU)
    return tx


NAME = 'Maik Tusch'
ROLLE = 'WEBDESIGN & ENTWICKLUNG'
TELEFON, MAIL, WEB = '0160 43 23 105', 'info@web-hafen.de', 'web-hafen.de'
ADRESSE_2Z = ['Waldstraße 38', '49733 Haren (Ems)']
SLOGAN = 'Websites, die Kunden begeistern.'
LEISTUNGEN = ['Website-Erstellung', 'Website-Relaunch', 'SEO & Google-Profil', 'Hosting & Betreuung']

DESIGNS = {'A': (a_front, a_back), 'B': (b_front, b_back), 'C': (c_front, c_back)}
for key in WHICH:
    f, b = DESIGNS[key]
    pdf = os.path.join(OUT, f'entwurf_{key}.pdf')
    card_pdf(pdf, f, b, f'Webhafen Visitenkarte Entwurf {key}')
    preview(pdf, 0, os.path.join(OUT, f'{key}_vorne.png'), dpi=300)
    preview(pdf, 1, os.path.join(OUT, f'{key}_hinten.png'), dpi=300)
    print('ok', key)
