"""iPhone 17 – Rückseite als Geometrie (mm, Blick auf die Rückseite, Ursprung oben links, y nach unten).

Alle Maße aus Apples offizieller Maßzeichnung "iPhone 17 Dimensional Drawings" (2025-09-09),
developer.apple.com/download/files/accessories/dimensional-drawings/iphone-17.pdf:
  Gerät 71,45 x 149,61 mm, Eckprofil "Detail A" (alle vier Ecken gleich),
  Kamera-Plateau, Objektive, Mikrofon und Blitz aus "Detail D".
"""
import numpy as np
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
from shapely import affinity

PW, PH = 71.45, 149.61                      # Gerät Breite x Höhe

# Eckprofil Detail A: Punkte der Eckkurve, gemessen von den Außenkanten (0,00)
_C = [0.0, 0.02, 0.48, 2.26, 5.56, 9.87, 14.53, 19.23]
CORNER = [(_C[i], _C[len(_C) - 1 - i]) for i in range(len(_C))]   # (0,19.23) ... (19.23,0)


def _smooth_corner(n=60):
    """Glatte Kurve (Catmull-Rom, zentripetal) durch die Apple-Eckpunkte."""
    P = np.array([(-0.0, 30.0)] + CORNER + [(30.0, -0.0)], float)
    P[0] = (0.0, 24.0); P[-1] = (24.0, 0.0)          # Verlängerung entlang der Kanten (tangential)
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        t0 = 0.0
        t1 = t0 + np.linalg.norm(p1 - p0) ** 0.5
        t2 = t1 + np.linalg.norm(p2 - p1) ** 0.5
        t3 = t2 + np.linalg.norm(p3 - p2) ** 0.5
        for t in np.linspace(t1, t2, n, endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    out.append(P[-2])
    return np.array(out)


def phone_outline():
    c = _smooth_corner()                              # oben links, von (0,19.23) nach (19.23,0)
    tl = c
    tr = np.column_stack([PW - c[::-1, 0], c[::-1, 1]])
    br = np.column_stack([PW - c[:, 0], PH - c[:, 1]])
    bl = np.column_stack([c[::-1, 0], PH - c[::-1, 1]])
    return Polygon(np.vstack([tl, tr, br, bl])).buffer(0).intersection(box(0, 0, PW, PH))


def stadium(x0, y0, x1, y1, n=96):
    r = (x1 - x0) / 2
    cx = (x0 + x1) / 2
    return unary_union([Point(cx, y0 + r).buffer(r, n // 4), Point(cx, y1 - r).buffer(r, n // 4),
                        box(x0, y0 + r, x1, y1 - r)])


# Detail D
PLATEAU = stadium(1.18, 1.34, 26.06, 43.62)          # Kamera-Plateau (ragt 1,78 mm über das Rückglas)
LENSES = [Point(13.62, 13.62).buffer(8.0, 64), Point(13.62, 31.34).buffer(8.0, 64)]   # 2x Ø16,00
MIC = Point(20.54, 22.48).buffer(0.5, 32)            # Ø1,00
FLASH = Point(30.41, 22.48).buffer(3.14, 64)         # Ø6,28
MAGSAFE_C = (35.72, 74.81)                          # Mitte MagSafe = Gerätemitte (Sheet 4: Ø57,50 Freihaltezone)


def insert_shapes(inset=1.0, cam_clear=0.8, flash_clear=1.0, min_web=1.2):
    """Einleger: Geräteumriss um `inset` verkleinert, Ausschnitt für Kamera-Plateau + Blitz.
    Ausschnitt = konvexe Hülle aus Plateau (+cam_clear) und Blitz (+flash_clear).
    Papierstege dünner als min_web werden entfernt (würden nur abreißen)."""
    outer = phone_outline().buffer(-inset, 64)
    cut = unary_union([PLATEAU.buffer(cam_clear, 64), FLASH.buffer(flash_clear, 64)]).convex_hull
    ins = outer.difference(cut)
    ins = ins.buffer(-min_web / 2, 64).buffer(min_web / 2, 64)     # dünne Stege weg
    ins = max(ins.geoms, key=lambda g: g.area) if hasattr(ins, 'geoms') else ins
    return outer, cut, ins


if __name__ == '__main__':
    o = phone_outline()
    print('Gerät bbox', [round(v, 2) for v in o.bounds])
    outer, cut, ins = insert_shapes()
    print('Einleger bbox', [round(v, 2) for v in ins.bounds], 'Fläche', round(ins.area, 1))
    print('Ausschnitt bbox', [round(v, 2) for v in cut.bounds])
    # Ecke: Abstand der 45°-Stelle zur Ecke als Plausibilitätsprüfung
    d = o.exterior.distance(Point(0, 0))
    print('Ecke: Abstand Außenecke -> Kontur %.2f mm (Kreis R12 wäre %.2f)' % (d, 12 * (2 ** 0.5 - 1)))
