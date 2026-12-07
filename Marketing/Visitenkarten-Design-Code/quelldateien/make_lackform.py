"""Lackform für partiellen UV-Lack (Onlineprinters) aus der Logo-Maske erzeugen.

Eingabe:  maske_logo.png – Schwarz-Weiß-Maske der sichtbaren Logo-Silhouette, gleiche Kamera wie
          vorderseite_wasser.png (render_logo.py ... --mask), deckt die Karte inkl. Beschnitt ab (89 x 59 mm).
Ausgabe:  lackform_logo.json – Polygone in mm, Ursprung unten links an der Beschnittkante.

Lack nur auf dem Signet (Klammern + Glaswelle). Die Wortmarke bleibt ohne Lack: Bei 40 mm Logobreite
stehen ihre Buchstaben nur 0,4–0,6 mm auseinander und einzelne Striche sind dünner als 1,06 mm –
das unterschreitet die Vorgaben von Onlineprinters (Linien und Abstände mind. 3 pt = 1,06 mm).

Lackform = Signet-Umriss, deckungsgleich. Wo das Signet schmaler als 1,06 mm wird (Enden der unteren
Klammerarme, Wellenspitzen), wird der Lack um höchstens SPREAD verbreitert, damit er die Mindestbreite
hält; was selbst damit zu schmal bliebe (äußerste Wellenspitzen), bleibt ohne Lack.

Aufruf: python make_lackform.py maske_logo.png lackform_logo.json
"""
import json, sys
import numpy as np
import cv2
from PIL import Image
from shapely.geometry import Polygon, mapping
from shapely.ops import unary_union

BW, BH = 89.0, 59.0          # Bild = Karte 85 x 55 mm + 2 mm Beschnitt
CW, CH, BLEED = 85.0, 55.0, 2.0
SPREAD = 0.13                # max. Überstand an zu schmalen Stellen (unter der üblichen Passertoleranz)
MIN_LINE = 1.06              # Onlineprinters: Linienstärke mind. 3 pt
MIN_GAP = 1.06               # Onlineprinters: Leerraum zwischen Lackelementen mind. 3 pt
MIN_EDGE = 3.0               # Onlineprinters: Abstand zum Endformat mind. 3 mm
UP = 4                       # Subpixel-Kontur: Maske 4-fach hochgerechnet (1200 dpi -> 4800 dpi)


def mask_polygons(png):
    m = np.array(Image.open(png).convert('L')).astype(np.float32)
    H, W = m.shape
    up = cv2.resize(m, (W * UP, H * UP), interpolation=cv2.INTER_LINEAR)
    cnt, hier = cv2.findContours((up > 127.5).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    hier = hier[0]

    def tomm(c):
        c = c[:, 0, :].astype(float)
        return list(zip((c[:, 0] + 0.5) / UP / W * BW, BH - (c[:, 1] + 0.5) / UP / H * BH))

    polys = []
    for i, h in enumerate(hier):
        if h[3] != -1 or len(cnt[i]) < 4:
            continue
        holes = [tomm(cnt[j]) for j in range(len(cnt)) if hier[j][3] == i and len(cnt[j]) >= 4]
        polys.append(Polygon(tomm(cnt[i]), holes).buffer(0))
    return unary_union(polys).simplify(0.004)


def main(png, out):
    G = mask_polygons(png)
    parts = sorted(G.geoms, key=lambda p: p.bounds[1])
    # Wortmarke = untere Zeile (Teile unterhalb der Lücke zwischen Wortmarke und Signet)
    y_top = max(p.bounds[3] for p in parts)
    y_bot = min(p.bounds[1] for p in parts)
    split = y_bot + 0.45 * (y_top - y_bot)
    wort = [p for p in parts if p.centroid.y < split]
    signet = [p for p in parts if p.centroid.y >= split]
    assert len(wort) == 8 and len(signet) == 3, (len(wort), len(signet))   # w e b h a f e n | < ~ >

    sig = unary_union(signet)
    r = MIN_LINE / 2
    opening = lambda g: g.buffer(-r).buffer(r)        # entfernt alles, was schmaler als 1,06 mm ist
    dick = opening(sig)
    duenn = [z for z in getattr(sig.difference(dick), 'geoms', []) if z.area > 0.08]   # Armenden, Wellenspitzen
    zone = unary_union(duenn).buffer(SPREAD + 0.25)
    breiter = opening(sig.buffer(SPREAD)).intersection(zone)
    lack = opening(unary_union([dick, breiter]).buffer(0.02).buffer(-0.02)).simplify(0.003)
    over = max(sig.distance(__import__('shapely').geometry.Point(q))
               for g in getattr(lack, 'geoms', [lack]) for q in g.exterior.coords)
    assert over <= SPREAD + 0.01, over
    geoms = sorted(getattr(lack, 'geoms', [lack]), key=lambda p: p.centroid.x)
    assert len(geoms) == 3, len(geoms)

    # Prüfungen nach Onlineprinters-Vorgaben
    for g in geoms:   # nochmaliges Öffnen mit 1,06 mm darf nichts mehr wegnehmen (Rest = Rundungsfehler der Kreisbögen)
        assert g.difference(g.buffer(-r + 1e-3).buffer(r - 1e-3)).area < 0.02
    gap = min(geoms[i].distance(geoms[j]) for i in range(3) for j in range(i + 1, 3))
    assert gap >= MIN_GAP, gap
    x0, y0, x1, y1 = lack.bounds
    edge = min(x0 - BLEED, (BLEED + CW) - x1, y0 - BLEED, (BLEED + CH) - y1)
    assert edge >= MIN_EDGE, edge

    data = dict(
        info='Lackform partieller UV-Lack, mm, Ursprung unten links an der Beschnittkante (Bild 89 x 59 mm)',
        max_ueberstand_mm=round(over, 3), abdeckung_signet=round(lack.intersection(sig).area / sig.area, 3),
        min_line_mm=MIN_LINE, min_gap_mm=round(gap, 2), min_edge_mm=round(edge, 2),
        area_mm2=round(lack.area, 2),
        polygons=[mapping(g)['coordinates'] for g in geoms])
    json.dump(data, open(out, 'w'))
    print(f'Lackform: {len(geoms)} Teile, {lack.area:.1f} mm², deckt {lack.intersection(sig).area / sig.area:.1%} '
          f'des Signets, Überstand max. {over:.2f} mm, kleinster Abstand {gap:.2f} mm, '
          f'Abstand zum Endformat {edge:.1f} mm; Wortmarke ohne Lack ({len(wort)} Buchstaben)')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
