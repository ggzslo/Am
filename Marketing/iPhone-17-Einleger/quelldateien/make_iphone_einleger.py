"""Webhafen-Einleger für eine durchsichtige iPhone-17-Hülle – Druckblatt A4.

Motiv: 3D-Logo über nächtlichem Hafenwasser (render_logo.py --fmt phone).
Umriss und Kamera-Ausschnitt nach Apples Maßzeichnung (iphone17_geom.py).

Aufruf: python make_iphone_einleger.py ausgabe-ordner [motiv.png]
Erzeugt: webhafen-iphone17-einleger_a4.pdf (2 Einleger, einer als Reserve) und vorschau.png
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cardlib import new_canvas, black, white, HexColor, mm   # Schriften (Mona Sans) registrieren
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import Color
from reportlab import rl_config
import iphone17_geom as G

rl_config.useA85 = 0
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
MOTIV = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'motiv_iphone17.png')

BLEED = 2.0                                 # Bild läuft 2 mm über die Schnittlinie
IMG = (-1.0, -1.0, 72.45, 150.61)           # Bildfläche in Geräte-mm (Einleger + 2 mm Beschnitt)
outer, cut, INS = G.insert_shapes()
assert all(abs(a - b) < 0.05 for a, b in zip(INS.buffer(BLEED).bounds, IMG)), (INS.buffer(BLEED).bounds, IMG)

PW, PH = A4
GAP = 12.0
OX = [(PW / mm - 2 * G.PW - GAP) / 2, (PW / mm - 2 * G.PW - GAP) / 2 + G.PW + GAP]
OY = 52.0                                    # Oberkante Gerät (mm von oben)


def xy(ox, x, y):
    return (ox + x) * mm, PH - (OY + y) * mm


def path_of(c, ox, geom):
    p = c.beginPath()
    for g in (geom.geoms if hasattr(geom, 'geoms') else [geom]):
        for ring in [g.exterior] + list(g.interiors):
            pts = list(ring.coords)
            p.moveTo(*xy(ox, *pts[0]))
            for q in pts[1:]:
                p.lineTo(*xy(ox, *q))
            p.close()
    return p


def draw_image(c, ox):
    x0, y0, x1, y1 = IMG
    c.drawImage(MOTIV, *xy(ox, x0, y1), (x1 - x0) * mm, (y1 - y0) * mm)


def einleger(c, ox):
    # 1) Beschnittzone: Bild aufgehellt -> die Schnittkante ist als Hell/Dunkel-Grenze gut zu sehen
    c.saveState()
    c.clipPath(path_of(c, ox, INS.buffer(BLEED, 64)), stroke=0, fill=0, fillMode=0)
    draw_image(c, ox)
    c.setFillColor(Color(1, 1, 1, alpha=0.55))
    c.drawPath(path_of(c, ox, INS.buffer(BLEED + 0.5, 64)), stroke=0, fill=1)
    c.restoreState()
    # 2) Einleger selbst: Bild in voller Stärke
    c.saveState()
    c.clipPath(path_of(c, ox, INS), stroke=0, fill=0, fillMode=0)
    draw_image(c, ox)
    c.restoreState()
    # 3) feine Schnittlinie genau auf der Kante
    c.setStrokeColor(white); c.setLineWidth(0.2); c.setLineJoin(1)
    c.drawPath(path_of(c, ox, INS), stroke=1, fill=0)
    # 4) Hinweis im Kamera-Ausschnitt
    cx, cy = 14.5, 24.0
    c.setFillColor(HexColor('#8A96A8'))
    for i, s in enumerate(['Kamera', 'ausschneiden']):
        c.setFont('MonaSB' if i == 0 else 'Mona', 6.5)
        c.drawCentredString(*xy(ox, cx, cy + i * 3.0), s)


c = new_canvas(os.path.join(OUT, 'webhafen-iphone17-einleger_a4.pdf'), A4, 'Webhafen Einleger iPhone 17')
grau = HexColor('#444444')
c.setFillColor(black); c.setFont('MonaSB', 12)
c.drawString(20 * mm, PH - 20 * mm, 'Webhafen – Einleger für iPhone 17 (durchsichtige Hülle)')
c.setFillColor(grau); c.setFont('Mona', 8.5)
for i, s in enumerate([
        'Drucken: Größe „Tatsächliche Größe“ bzw. 100 % (nicht „An Seite anpassen“), Qualität „Hoch“/„Beste“.',
        'Papier: dünn, 80–120 g/m² (mattes Fotopapier oder gutes Druckerpapier) – dicker Karton passt nicht in die Hülle.',
        'Zwei Einleger – der zweite ist Reserve. Kontrollmaß unten nachmessen: genau 50 mm?']):
    c.drawString(20 * mm, PH - (27 + i * 4.6) * mm, s)

for ox in OX:
    einleger(c, ox)

y = OY + G.PH + 12
c.setFillColor(black); c.setFont('MonaSB', 9)
c.drawString(20 * mm, PH - y * mm, 'So geht’s')
c.setFillColor(grau); c.setFont('Mona', 8.5)
for i, s in enumerate([
        '1. Außenkontur ausschneiden: genau an der Grenze zwischen dunklem Bild und aufgehelltem Rand (feine weiße Linie).',
        '   Lieber minimal innen als außen schneiden. Schere geht; Ecken und Kamera-Ausschnitt am saubersten mit Cutter.',
        '2. Kamera-Ausschnitt (oben links, mit Blitz) ebenso an der Kante ausschneiden.',
        '3. Probe: Einleger mit dem Bild nach außen in die Hülle legen, Handy einsetzen.',
        '   Wölbt er sich, rundum ca. 0,5 mm nachschneiden. Kamera und Blitz müssen ganz frei sein.',
        '4. Das Logo sitzt genau in der Gerätemitte – im MagSafe-Ring der Hülle. MagSafe und kabelloses Laden',
        '   funktionieren weiter (Papier ist dünn und leitet nicht).']):
    c.drawString(20 * mm, PH - (y + 5.5 + i * 4.4) * mm, s)

# Kontrollmaß
ky = PH - 280 * mm
c.setStrokeColor(black); c.setLineWidth(0.4)
c.line(20 * mm, ky, 70 * mm, ky)
for x in (20, 70):
    c.line(x * mm, ky - 1.5 * mm, x * mm, ky + 1.5 * mm)
c.setFont('Mona', 8); c.setFillColor(grau)
c.drawString(74 * mm, ky - 1.0 * mm, 'Kontrollmaß: genau 50 mm? Dann stimmt die Druckgröße.')
c.setFont('Mona', 6.5)
c.drawString(20 * mm, ky - 6.0 * mm, 'Umriss und Kamera-Ausschnitt nach Apples offizieller Maßzeichnung iPhone 17 (09/2025); '
             'Einleger rundum 1 mm kleiner als das Gerät.')
c.showPage()
c.save()
print('ok pdf')

try:
    import pymupdf
    from PIL import Image, ImageDraw
    DPI = 300
    pg = pymupdf.open(os.path.join(OUT, 'webhafen-iphone17-einleger_a4.pdf'))[0]
    b = INS.bounds
    m = 3.0
    r = pymupdf.Rect((OX[0] + b[0] - m) * mm, (OY + b[1] - m) * mm, (OX[0] + b[2] + m) * mm, (OY + b[3] + m) * mm)
    pix = pg.get_pixmap(dpi=DPI, clip=r)
    im = Image.frombytes('RGB', (pix.w, pix.h), pix.samples)
    k = DPI / 25.4
    P = lambda x, y: ((x - b[0] + m) * k, (y - b[1] + m) * k)
    # so wie ausgeschnitten: außerhalb des Einlegers weiß
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).polygon([P(x, y) for x, y in INS.exterior.coords], fill=255)
    cut_im = Image.new('RGB', im.size, 'white'); cut_im.paste(im, (0, 0), mask)
    cut_im.save(os.path.join(OUT, 'vorschau.png'))
    # Simulation MagSafe-Ring + Ausrichtungsstrich der Hülle (Maße ungefähr, je nach Hülle verschieden)
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    cx, cy = G.MAGSAFE_C
    ring = (236, 239, 243, 175)
    d.ellipse([*P(cx - 27, cy - 27), *P(cx + 27, cy + 27)], fill=ring)
    d.ellipse([*P(cx - 23, cy - 23), *P(cx + 23, cy + 23)], fill=(0, 0, 0, 0))
    d.rounded_rectangle([*P(cx - 1.6, cy + 31), *P(cx + 1.6, cy + 42)], radius=int(1.6 * k), fill=ring)
    ms = Image.alpha_composite(cut_im.convert('RGBA'), ov).convert('RGB')
    ms.save(os.path.join(OUT, 'vorschau_mit_magsafe-ring.png'))
    print('ok vorschau')
except ImportError:
    pass
