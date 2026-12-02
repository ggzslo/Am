"""Setzt die 8 gerenderten Streifen (mit 32 px Ueberlappung) zu einem 4096er-Bild zusammen."""
import sys
import numpy as np
from PIL import Image

D, out = sys.argv[1], sys.argv[2]
H = W = 4096
rows = []
for i in range(8):
    im = np.asarray(Image.open(f'{D}/strip_{i}.png'))
    r0 = max(0, i * 512 - 32)
    r1 = min(H, (i + 1) * 512 + 32)
    assert im.shape[0] == r1 - r0 and im.shape[1] == W, (i, im.shape, r1 - r0)
    off = i * 512 - r0
    rows.append(im[off:off + 512])
full = np.concatenate(rows, axis=0)
assert full.shape[:2] == (H, W)
Image.fromarray(full).save(out)
print('ok', full.shape, full.dtype)
