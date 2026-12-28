"""Zweiter Tropfen (vom Strahl abgeschnuert): Flugbahn und Eigenschwingung.

Er steigt ueber die obere Grenze des Rechengebiets hinaus. Deshalb werden Wurfparabel und
gedaempfte Rayleigh-Schwingung (l=2) an die ungestoerten Daten angepasst und exakt fortgesetzt.
Aufruf: tropfen2.py <sim_ordner> <ausgabe.npz>
"""
import sys
import numpy as np
from scipy.ndimage import label
from scipy.optimize import least_squares
from oberflaeche import load, meta
d, out = sys.argv[1:3]; M = meta(d); mm = M['dx']*1e3; R = []
for k in range(500, 716, 4):
    p, _, t = load(f'{d}/f{k:05d}.bin'); z0 = int(M['surf']+8/mm); q = p[z0:]; l, n = label(q > .02); c = np.bincount(l.ravel(), weights=q.ravel()); c[0] = 0
    s = [i for i in range(1, n+1) if 9 < c[i]*mm**3 < 13]
    if not s: continue
    i = max(s, key=lambda i: c[i]); z, y, x = np.nonzero(l == i); w = q[z, y, x]; W = w.sum(); cz, cy, cx = (w*z).sum()/W, (w*y).sum()/W, (w*x).sum()/W
    sz, sr = (w*(z-cz)**2).sum()/W, ((w*(x-cx)**2).sum()+(w*(y-cy)**2).sum())/W/2
    R.append((t, W*mm**3, (cx-M['c0x'])*mm, (cy-M['c0y'])*mm, (cz+z0-M['z0'])*mm, np.log(np.sqrt(sz/sr))))
R = np.array(R); t = R[:, 0]; t0 = .14; vol = np.median(R[:, 1]); r0 = (3*vol/(4*np.pi))**(1/3)
px, py = np.polyfit(t-t0, R[:, 2], 1), np.polyfit(t-t0, R[:, 3], 1); pz = np.polyfit(t-t0, R[:, 4], 2)
A = np.stack([t-t0, np.ones_like(t)], 1); lin = np.linalg.lstsq(A, R[:, 4]+.5*9810*(t-t0)**2, rcond=None)[0]   # g fest = 9.81
w0 = np.sqrt(8*.0728/(998*(r0*1e-3)**3)); best = None
for ph in np.linspace(0, 6.28, 9)[:-1]:
    f = least_squares(lambda q: q[0]*np.exp(-q[3]*(t-t0))*np.cos(q[1]*w0*(t-t0)+q[2])+q[4]-R[:, 5], [.15, 1, ph, 5, 0], bounds=([0, .8, -10, 0, -.1], [1, 1.2, 10, 60, .1]))
    if best is None or f.cost < best.cost: best = f
q = best.x; tp = t0+lin[0]/9810; zp = lin[1]+lin[0]**2/2/9810; land = tp+np.sqrt(2*(zp-r0-M['depth']*1e3)/9810)
print(f'{len(t)} Messpunkte {t[0]*1e3:.0f}-{t[-1]*1e3:.0f} ms, Volumen {vol:.2f} ul, Radius {r0:.2f} mm; freie Anpassung g = {-2*pz[0]/1e3:.2f} m/s^2')
print(f'Scheitel {zp:.1f} mm bei {tp*1e3:.0f} ms, Landung {land*1e3:.0f} ms, Abweichung Bahn {np.abs(np.polyval(lin, t-t0)-.5*9810*(t-t0)**2-R[:, 4]).max():.2f} mm')
print(f'Schwingung {q[1]*w0/6.283:.1f} Hz (Rayleigh {w0/6.283:.1f}), Amplitude {q[0]:.3f}, Daempfung {q[3]:.1f}/s, Restfehler {np.sqrt(2*best.cost/len(t)):.3f}')
np.savez(out, t0=t0, r=r0, x=px, y=py, z=lin, amp=q[0], om=q[1]*w0, ph=q[2], dec=q[3], land=land)
