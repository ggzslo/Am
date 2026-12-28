"""Haengender Tropfen: Wachstum, Einschnuerung und Abriss (inkl. Satellitentropfen).

Achsensymmetrisches Schlankstrahl-Modell in Lagrange-Form: Der Tropfen besteht aus Scheiben
konstanten Volumens. Die Kraefte folgen direkt aus der Ableitung der Oberflaechenenergie,
dazu Schwerkraft und Dehnviskositaet. z zeigt nach unten, Einheiten SI.
Ausgabe: abriss.npz mit Profilen r(z) je Koerper und Zeitpunkt.
"""
import sys
import numpy as np
from numba import njit
from scipy.interpolate import PchipInterpolator

SIG, RHO, G, MU = 0.0728, 998.0, 9.81, 4.0e-3   # MU leicht erhoeht (numerische Glaettung)
R0 = 2.15e-3                                     # Radius der Rohrmuendung (Tate -> Tropfen ca. 5 mm)
T_FALL = 0.36

@njit(cache=True, fastmath=True)
def step(z, v, V, pinned, dt, n, flow):
    N = len(V); F = np.zeros(N + 1); m = np.zeros(N + 1)
    for s in range(n):
        F[:] = 0; m[:] = 0
        for i in range(N):
            m[i] += .5*RHO*V[i]; m[i+1] += .5*RHO*V[i]
        F += m*G
        # Frusta zwischen Scheibenmitten; Randstuecke: Rohrmuendung bzw. Kuppen
        for k in range(-1, N):
            if k >= 0:
                da = z[k+1]-z[k]; ra = np.sqrt(V[k]/(np.pi*da)); za = .5*(z[k]+z[k+1])
            else:
                da = 0.; ra = R0 if pinned else 0.; za = z[0]
            if k+1 < N:
                db = z[k+2]-z[k+1]; rb = np.sqrt(V[k+1]/(np.pi*db)); zb = .5*(z[k+1]+z[k+2])
            else:
                db = 0.; rb = 0.; zb = z[N]
            L = np.sqrt((zb-za)**2+(rb-ra)**2)+1e-30; S = ra+rb
            dEdza = -np.pi*SIG*S*(zb-za)/L; dEdzb = -dEdza
            dEdra = np.pi*SIG*(L - S*(rb-ra)/L); dEdrb = np.pi*SIG*(L + S*(rb-ra)/L)
            if k >= 0:
                F[k] -= .5*dEdza; F[k+1] -= .5*dEdza
                g = dEdra*(-ra/(2*da)); F[k+1] -= g; F[k] += g
            else: F[0] -= dEdza
            if k+1 < N:
                F[k+1] -= .5*dEdzb; F[k+2] -= .5*dEdzb
                g = dEdrb*(-rb/(2*db)); F[k+2] -= g; F[k+1] += g
            else: F[N] -= dEdzb
        for i in range(N):
            d = z[i+1]-z[i]; T = 3*MU*V[i]/(d*d)*(v[i+1]-v[i]); F[i] += T; F[i+1] -= T
        for j in range(N+1): v[j] += dt*F[j]/m[j]
        if pinned: v[0] = 0; V[0] += flow*dt
        for j in range(N+1): z[j] += dt*v[j]

def radii(z, V): return np.sqrt(V/(np.pi*np.diff(z)))

def remesh(z, v, V, pinned):
    r = radii(z, V); zc = .5*(z[1:]+z[:-1]); L = z[-1]-z[0]
    f = lambda x: np.clip(.22*np.interp(x, zc, r), 9e-6, 1.1e-4)
    def size(x):
        s = f(x); e = z[-1]-x; s = min(s, 1.6e-5+.18*e)
        if not pinned: s = min(s, 1.6e-5+.18*(x-z[0]))
        return max(s, 6e-6)
    p = [z[0]]
    while p[-1] < z[-1]: p.append(p[-1]+size(p[-1]))
    p = np.array(p); p = z[0]+(p-z[0])*(L/(p[-1]-z[0]))
    C = PchipInterpolator(z, np.concatenate([[0], np.cumsum(V)]))(p)
    return p, np.interp(p, z, v), np.maximum(np.diff(C), 1e-22)

def smooth_profile(z, V, pinned, n=220):
    r = radii(z, V); zc = .5*(z[1:]+z[:-1])
    a = np.concatenate([[z[0]], zc, [z[-1]]]); q = np.concatenate([[R0**2 if pinned else 0], r**2, [0]])
    # Bogenlaengen-gleichmaessige Stuetzstellen, r^2 ist an den Kuppen linear -> runde Enden
    th = .5*(1-np.cos(np.linspace(0, np.pi, n))) if not pinned else np.sin(np.linspace(0, np.pi/2, n))
    x = z[0]+(z[-1]-z[0])*th
    return x, np.sqrt(np.maximum(PchipInterpolator(a, q)(x), 0))

def main(out):
    # Start: kleine Kappe an der Muendung
    z = np.linspace(0, 1.3e-3, 40); xi = z/z[-1]; q = R0**2*(1-xi**2)
    V = np.pi*.5*(q[1:]+q[:-1])*np.diff(z); v = np.zeros_like(z)
    bodies = [dict(z=z, v=v, V=V, pin=True, id=0)]; t = 0.; frames = []; nid = 1; tpinch = None; every = 1e-3; nxt = 0
    flow = 65e-9/0.9
    while True:
        dt = 1e9
        for b in bodies:
            b['z'], b['v'], b['V'] = remesh(b['z'], b['v'], b['V'], b['pin'])
            d = np.diff(b['z']).min(); cf = .16 if tpinch is None else .07
            dt = min(dt, cf*np.sqrt(RHO*d**3/SIG), .08*RHO*d*d/(3*MU))
        n = 40 if tpinch is None else 15; dt = min(dt, 2e-5)
        rem = nxt - t
        if rem > 0: n = max(1, min(n, int(np.ceil(rem/dt))))
        for b in bodies:
            Vtot = b['V'].sum()
            step(b['z'], b['v'], b['V'], b['pin'], dt, n, flow if (b['pin'] and tpinch is None) else 0.)
            if not np.all(np.diff(b['z']) > 0): sys.exit(f'Netz kollabiert t={t}')
        t += n*dt
        new = []
        for b in bodies:
            r = radii(b['z'], b['V']); N = len(r); zc = .5*(b['z'][1:]+b['z'][:-1])
            # innerer Hals: Minimum mit deutlich dickeren Bereichen auf beiden Seiten
            left = np.maximum.accumulate(r); right = np.maximum.accumulate(r[::-1])[::-1]
            neck = np.where((r < 1.6e-5) & (left > 3*r) & (right > 3*r))[0]
            if len(neck) == 0: new.append(b); continue
            k = neck[np.argmin(r[neck])]
            up = dict(z=b['z'][:k+1].copy(), v=b['v'][:k+1].copy(), V=b['V'][:k].copy(), pin=b['pin'], id=b['id'])
            lo = dict(z=b['z'][k+1:].copy(), v=b['v'][k+1:].copy(), V=b['V'][k+1:].copy(), pin=False, id=nid); nid += 1
            if tpinch is None: tpinch = t
            print(f'Abriss t={t*1e3:.2f} ms: unten {lo["V"].sum()*1e9:.2f} ul, oben {up["V"].sum()*1e9:.2f} ul')
            for p in (up, lo):
                if p['V'].sum() > 4e-12 and len(p['V']) > 6: new.append(p)
        bodies = new
        if t >= nxt:
            frames.append((t, [(b['id'], b['pin'], *smooth_profile(b['z'], b['V'], b['pin'])) for b in bodies]))
            # feiner aufzeichnen, sobald sich der Hals bildet
            pb = bodies[0]; rr = radii(pb['z'], pb['V']); every = 1e-3 if tpinch is None and pb['z'][-1] < 5.6e-3 else 1e-4
            if tpinch and t > tpinch+.04: every = 5e-4
            nxt = t+every
        if tpinch and t > tpinch+T_FALL: break
        if t > 3: sys.exit('kein Abriss')
    T = np.array([f[0] for f in frames]); rows = []
    for i, (_, bs) in enumerate(frames):
        for bid, pin, x, r in bs: rows.append((i, bid, pin, x, r))
    np.savez_compressed(out, t=T, tpinch=tpinch, frame=np.array([r[0] for r in rows]), body=np.array([r[1] for r in rows]),
                        pin=np.array([r[2] for r in rows]), z=np.array([r[3] for r in rows]), r=np.array([r[4] for r in rows]))
    print('tpinch', tpinch, 'Bilder', len(T))

if __name__ == '__main__': main(sys.argv[1])
