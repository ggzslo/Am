"""Rekonstruiert aus den Fuellgraden der Simulation eine glatte Wasseroberflaeche (Dreiecksnetz).

Jede Grenzflaechenzelle liefert eine exakte Ebene (PLIC); daraus entsteht per gewichteter
Mittelung (IMLS) ein Abstandsfeld, das mit dem Glasinneren verschnitten und vernetzt wird.
Aufruf: oberflaeche.py <sim_ordner> <ausgabe_ordner> <bild,bild,...|start:ende:schritt> [prozesse]
"""
import os, sys
from multiprocessing import Pool
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter1d, label, map_coordinates
from skimage.measure import marching_cubes

def meta(d): return {l.split()[0]: float(l.split()[1]) for l in open(f'{d}/meta.txt')}

def load(path):
    b = open(path, 'rb').read(); nx, ny, nz, ni = (int(v) for v in np.frombuffer(b, '<i8', 4)); t = np.frombuffer(b, '<f8', 1, 32)[0]
    N = nx*ny*nz; o = 40; nb = (N+7)//8
    p = np.unpackbits(np.frombuffer(b, 'u1', nb, o), bitorder='little')[:N].astype('f4'); o += nb
    ix = np.frombuffer(b, '<u4', ni, o).astype(np.int64); o += 4*ni
    p[ix] = np.frombuffer(b, '<u2', ni, o)/65535.
    return p.reshape(nz, ny, nx), ix, t

@njit(cache=True)
def plic(V, a, b, c):
    a, b, c = abs(a), abs(b), abs(c); l1 = a+b+c; a /= l1; b /= l1; c /= l1
    # Fuellvolumen als Funktion der Ebenenlage, invertiert per Bisektion (robust, schnell genug)
    m = [max(a, 1e-4), max(b, 1e-4), max(c, 1e-4)]; s = m[0]+m[1]+m[2]; m = [m[0]/s, m[1]/s, m[2]/s]
    lo, hi = 0., 1.; pr = 6*m[0]*m[1]*m[2]
    for _ in range(26):
        al = .5*(lo+hi); v = al**3
        for i in range(3):
            if al > m[i]: v -= (al-m[i])**3
            q = al-1+m[i]
            if q > 0: v += q**3
        if v/pr < V: lo = al
        else: hi = al
    return (al-.5)*l1

@njit(cache=True)
def imls(p, solid, ix, h, D, Wt):
    nz, ny, nx = p.shape; H = int(np.ceil(h))
    for n in ix:
        z = n//(nx*ny); y = n//nx % ny; x = n % nx; p0 = p[z, y, x]; gx = gy = gz = 0.; empty = True
        for k in range(-1, 2):
            for j in range(-1, 2):
                for i in range(-1, 2):
                    q = p0 if solid[z+k, y+j, x+i] else p[z+k, y+j, x+i]
                    w = (2-abs(i))*(2-abs(j))*(2-abs(k)); gx -= w*i*q; gy -= w*j*q; gz -= w*k*q
                    if q > .3: empty = False
        l = np.sqrt(gx*gx+gy*gy+gz*gz)
        if l < 1e-3 or empty: continue
        gx /= l; gy /= l; gz /= l; d0 = plic(p0, gx, gy, gz)
        for k in range(max(0, z-H), min(nz, z+H+1)):
            for j in range(max(0, y-H), min(ny, y+H+1)):
                for i in range(max(0, x-H), min(nx, x+H+1)):
                    a, b, c = i-x, j-y, k-z; r2 = (a-gx*d0)**2+(b-gy*d0)**2+(c-gz*d0)**2
                    if r2 >= h*h: continue
                    w = (1-r2/(h*h))**3; D[k, j, i] += w*(a*gx+b*gy+c*gz-d0); Wt[k, j, i] += w

@njit(cache=True)
def taubin(v, f, w, it):
    n = len(v); cnt = np.zeros(n)
    for a in f:
        for i in range(3): cnt[a[i]] += 2
    for s in range(2*it):
        lam = .5 if s % 2 == 0 else -.52
        acc = np.zeros((n, 3))
        for a in f:
            for i in range(3):
                for c in range(3): acc[a[i], c] += v[a[(i+1) % 3], c]+v[a[(i+2) % 3], c]
        for i in range(n):
            if cnt[i] > 0:
                for c in range(3): v[i, c] += lam*w[i]*(acc[i, c]/cnt[i]-v[i, c])

def glass_sdf(M, shape):
    nz, ny, nx = shape; dx = M['dx']; x = np.arange(nx)-M['c0x']; y = np.arange(ny)-M['c0y']; z = np.arange(nz)-M['z0']
    r = np.hypot(x[None, :], y[:, None]); R, fr = M['R']/dx, M['fillet']/dx
    qx = r[None]-(R-fr); qz = fr-z[:, None, None]
    d = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0))+np.minimum(np.maximum(qx, qz), 0)-fr
    return d.astype('f4'), r

def gitterfehler(p, M):
    """Relative Vierer-Verformung e(z) der Kraterwand entlang der Gitterachsen.
    Das wuerfelfoermige Rechengitter praegt dem Krater einen quadratischen Anteil auf (bis ca. 6 %,
    Nachbarmoden < 1 %). Physikalisch gibt es ihn nicht; er wird hier gemessen und abgezogen."""
    mm = M['dx']*1e3; th = np.arange(128)*2*np.pi/128; r = np.arange(1/mm, 22/mm, .25); R, T = np.meshgrid(r, th)
    zs = np.arange(int(M['surf']-16/mm), min(len(p)-1, int(M['surf']+11/mm))); e = np.full(len(zs), np.nan); rad = np.full(len(zs), np.nan)
    for i, z in enumerate(zs):
        q = map_coordinates(p[z], [M['dcy']+R*np.sin(T), M['dcx']+R*np.cos(T)], order=1, mode='nearest') < .5
        if z < M['surf']-.3/mm:                      # Kraterwand: aeusserste Luft
            if not q.any(1).all(): continue
            a = r[len(r)-1-q[:, ::-1].argmax(1)]
        else:                                        # Kronenwand: erstes Wasser von innen
            if (~q).any(1).mean() < .97: continue
            a = r[(~q).argmax(1)]; a = np.where((~q).any(1), a, np.median(a))
        if a.mean()*mm < 2.5 or a.max()*mm > 20: continue
        rad[i] = a.mean(); e[i] = 2*(a*np.cos(4*th)).mean()/a.mean()
    ok = np.isfinite(e)
    if ok.sum() < 4: return None
    e = np.interp(zs, zs[ok], e[ok]); rad = np.interp(zs, zs[ok], rad[ok]); e = gaussian_filter1d(np.clip(e, -.12, .12), 3, mode='nearest')
    h = (zs-M['surf'])*mm; top = h[ok].max()                       # ueber der letzten Messung sanft auslaufen
    f = np.clip(1-(h-top)/(6 if top > .5 else 2), 0, 1); return zs-M['z0'], e*f*f*(3-2*f), rad

def mesh(d, k, M):
    p, ix, t = load(f'{d}/f{k:05d}.bin'); dx = M['dx']; mm = dx*1e3
    # Mikrospritzer unter 0.15 ul (< 17 Zellen) sind nicht aufgeloest und fallen im Gitter zu langsam: weglassen
    lb, _ = label(p > 0, np.ones((3, 3, 3), int)); vol = np.bincount(lb.ravel(), weights=p.ravel())*mm**3
    if t > .044: p[(vol < .15)[lb] & (lb > 0)] = 0; ix = ix[p.ravel()[ix] > 0]
    nz = min(p.shape[0], int(ix.max()//(p.shape[1]*p.shape[2]))+6); p = p[:nz]
    g, r = glass_sdf(M, p.shape); rim = M['rimZ']
    solid = (g > 0) & (np.arange(nz)[:, None, None] < rim)
    D = np.zeros(p.shape, 'f4'); W = np.zeros(p.shape, 'f4'); imls(p, solid, ix, 2.7, D, W)
    # Glaswand: Zustand von knapp innerhalb der Wand uebernehmen
    yy, xx = np.mgrid[:p.shape[1], :p.shape[2]]; s = np.minimum(1, (M['R']/dx-1.6)/np.maximum(r, 1e-6))
    iy = np.rint(M['c0y']+(yy-M['c0y'])*s).astype(int); jx = np.rint(M['c0x']+(xx-M['c0x'])*s).astype(int)
    far = np.where(solid, p[:, iy, jx], p); deep = int(M['surf']-12e-3/dx); far[:deep] = np.where(solid[:deep], 1, far[:deep])
    sd = np.where(W > 1e-4, D/np.maximum(W, 1e-4), np.where(far > .5, -2.5, 2.5)).astype('f4')
    sd = np.clip(sd, -2.5, 2.5)
    over = .12e-3/dx                       # 0.12 mm Ueberlappung ins Glas -> sauberer Brechungsuebergang
    clip = np.where(np.arange(nz)[:, None, None] < rim, g-over, -9).astype('f4')
    v, f, _, _ = marching_cubes(np.maximum(sd, clip), 0.)
    v = v[:, ::-1].astype('f8')-[M['c0x'], M['c0y'], M['z0']]; f = f[:, ::-1].astype(np.int64)
    # Kontaktflaeche exakt auf das (um die Ueberlappung vergroesserte) Glasprofil legen
    rr = np.hypot(v[:, 0], v[:, 1])+1e-9; Rg, fr = M['R']/dx, M['fillet']/dx; qx, qz = rr-(Rg-fr), fr-v[:, 2]
    ln = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)); corner = (qx > 0) & (qz > 0)
    gv = ln+np.minimum(np.maximum(qx, qz), 0)-fr
    nr = np.where(corner, qx/np.maximum(ln, 1e-9), qx >= qz); nzv = np.where(corner, qz/np.maximum(ln, 1e-9), qz > qx)
    e = np.where((np.abs(gv-over) < .75) & (v[:, 2] < rim-M['z0']), over-gv, 0)
    v[:, 0] += e*nr*v[:, 0]/rr; v[:, 1] += e*nr*v[:, 1]/rr; v[:, 2] -= e*nzv
    rr = np.hypot(v[:, 0], v[:, 1])
    c = gitterfehler(p, M)
    if c is not None:
        ex, ey = M['dcx']-M['c0x'], M['dcy']-M['c0y']; ax, ay = v[:, 0]-ex, v[:, 1]-ey; q = np.hypot(ax, ay)
        el, rl = np.interp(v[:, 2], c[0], c[1], left=0, right=0), np.interp(v[:, 2], c[0], c[2]); x = q/rl
        g = np.clip((x-.3)/.4, 0, 1)*np.clip((1.9-x)/.6, 0, 1); w = 1-el*np.cos(4*np.arctan2(ay, ax))*g*(rr < Rg-1)
        v[:, 0], v[:, 1] = ex+ax*w, ey+ay*w
    # sanftes, volumenerhaltendes Glaetten der freien Oberflaeche; Glaskontakt bleibt fest
    free = np.clip((Rg-1-rr)/3, 0, 1)*(v[:, 2] > 2.5*M['fillet']/dx*.5)
    taubin(v, f, free, 6)
    v *= mm; rr *= mm
    # Meniskus: Wasser kriecht am Glas hoch (Kapillarlaenge 2.7 mm)
    sf = M['depth']*1e3; zz = v[:, 2]
    fade = np.clip((zz-(sf-11))/8, 0, 1); fade = fade*fade*(3-2*fade)*np.clip((sf+9-zz)/5, 0, 1)
    v[:, 2] += 1.15*np.exp(-np.maximum(M['R']*1e3-rr, 0)/1.7)*fade*(rr < M['R']*1e3+.5)
    return v.astype('f4'), f.astype('i4'), t

def job(a):
    d, o, k = a
    if os.path.exists(f'{o}/m{k:05d}.npz'): return
    v, f, t = mesh(d, k, meta(d)); np.savez(f'{o}/tmp{k:05d}.npz', v=v, f=f, t=t); os.replace(f'{o}/tmp{k:05d}.npz', f'{o}/m{k:05d}.npz')

if __name__ == '__main__':
    d, o, ks = sys.argv[1:4]; os.makedirs(o, exist_ok=True)
    ks = range(*map(int, ks.split(':'))) if ':' in ks else [int(k) for k in ks.split(',')]
    job((d, o, ks[0]))
    with Pool(int(sys.argv[4]) if len(sys.argv) > 4 else 2) as P: P.map(job, [(d, o, k) for k in ks], 1)
