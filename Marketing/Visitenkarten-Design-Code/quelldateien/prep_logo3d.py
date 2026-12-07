"""Freigestelltes 3D-Logo (16-bit RGBA aus Blender) auf den Inhalt zuschneiden und als 8-bit RGBA speichern.

Aufruf: python prep_logo3d.py eingabe.png ausgabe.png
"""
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src)).astype(np.float64)
a /= 65535.0 if a.max() > 255 else 255.0
al = a[..., 3]
ys, xs = np.where(al > 0.004)
m = 4                                            # kleiner Rand (px), damit weiche Kanten nicht abgeschnitten werden
y0, y1 = max(ys.min() - m, 0), min(ys.max() + m + 1, a.shape[0])
x0, x1 = max(xs.min() - m, 0), min(xs.max() + m + 1, a.shape[1])
a = a[y0:y1, x0:x1]
out = (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
# fast unsichtbare Reste (Alpha < 1 %) ganz transparent setzen
out[out[..., 3] < 3] = 0
Image.fromarray(out, 'RGBA').save(dst, optimize=True)
print('ok', dst, out.shape[1], 'x', out.shape[0])
