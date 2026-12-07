"""16-bit-Render (PNG aus Blender) -> 8-bit RGB mit leichtem Dithering (keine Stufen in dunklen Verläufen).

Aufruf: python to8bit.py eingabe.png ausgabe.png
"""
import sys
import cv2
import numpy as np
from PIL import Image

a = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)
assert a is not None, sys.argv[1]
a = a[..., :3][..., ::-1].astype(np.float32)          # BGR(A) -> RGB
scale = 65535.0 if a.max() > 255 else 255.0
print('Eingang', a.shape, 'Bittiefe', 16 if scale > 255 else 8)
v = a / scale * 255.0
rng = np.random.default_rng(1)
v += rng.uniform(-0.5, 0.5, v.shape).astype(np.float32)   # Dither +-0,5 Stufen
Image.fromarray(np.clip(np.rint(v), 0, 255).astype(np.uint8), 'RGB').save(sys.argv[2], optimize=True)
print('ok', sys.argv[2])
