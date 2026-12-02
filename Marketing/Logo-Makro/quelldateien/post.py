"""Fotografische Nachbearbeitung: Bloom, leichte chromatische Aberration, Vignette, Filmkorn.

Aufruf: python post.py eingabe.png ausgabe.png [--jpg ausgabe.jpg]
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

src, dst = sys.argv[1], sys.argv[2]
jpg = sys.argv[sys.argv.index('--jpg') + 1] if '--jpg' in sys.argv else None

im = Image.open(src)
a = np.asarray(im).astype(np.float32)
if a.max() > 255:
    a /= 65535.0
else:
    a /= 255.0
a = a[..., :3]
H, W = a.shape[:2]
s = W / 1080.0  # Effektgroessen relativ zur Bildbreite

# 1) Bloom: helle Bereiche weich ueberstrahlen (Glaswelle, Glanzlichter, Lichtschein)
lum = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
mask = np.clip((lum - 0.72) / 0.28, 0, 1)[..., None]
hi = a * mask
bloom = np.zeros_like(a)
for sig, w in ((2.5, 0.35), (9, 0.25), (28, 0.18)):
    for c in range(3):
        bloom[..., c] += gaussian_filter(hi[..., c], sig * s) * w
a = 1 - (1 - a) * (1 - np.clip(bloom * 0.55, 0, 1))  # Screen-Mischung

# 2) leichte chromatische Aberration zum Rand hin (wie echtes Objektiv)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cx, cy = (W - 1) / 2, (H - 1) / 2
dx, dy = (xx - cx) / cx, (yy - cy) / cy
k = 0.0009
out = np.empty_like(a)
for c, f in ((0, 1 + k), (1, 1.0), (2, 1 - k)):
    out[..., c] = map_coordinates(a[..., c], [cy + (yy - cy) * f, cx + (xx - cx) * f], order=1, mode='nearest')
a = out

# 3) Vignette
r2 = dx ** 2 + dy ** 2
vig = 1 - 0.22 * np.clip(r2 / 2, 0, 1) ** 1.3
a *= vig[..., None]

# 4) feines Filmkorn (luminanzbetont, in Schatten etwas staerker)
rng = np.random.default_rng(3)
g = gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 0.6 * max(s / 2, 1))
g /= g.std() + 1e-6
lum = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
amt = 0.012 * (1.2 - lum)
a += (g * amt)[..., None]

a = np.clip(a, 0, 1)
Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(dst, optimize=True)
if jpg:
    Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(jpg, quality=93, subsampling=0, optimize=True)
print('ok', dst, a.shape)
