"""Baut die blaue Welt des Films: Meer im Gegenlicht (Umgebungsbild) und flaches tuerkises
Wasser mit berechneter Kaustik (Untergrund). Aufruf: umgebung.py <assets_ordner>
"""
import sys
import numpy as np
import bpy
from scipy.ndimage import gaussian_filter, grey_closing, map_coordinates
from PIL import Image
D = sys.argv[1]; rng = np.random.default_rng(11)
lum = lambda c: c[..., 0]*.2126+c[..., 1]*.7152+c[..., 2]*.0722

def farbrampe(L):
    """Helligkeit -> Wasserfarbe (Nachtblau, Petrol, Tuerkis, Weiss), Helligkeit bleibt erhalten."""
    st = np.array([-7, -3.2, -1.2, .4, 2.2, 5.]); c = np.array([(.02, .14, .60), (.015, .24, .74), (.02, .44, .90), (.12, .80, 1.), (.74, .97, .98), (1., .92, .76)])
    c = c/lum(c)[:, None]; x = np.log2(np.maximum(L, 1e-4)); return np.stack([np.interp(x, st, c[:, k]) for k in range(3)], -1)*L[..., None]

# ---------- Himmel aus der HDR-Aufnahme, in Wasserfarben ----------
im = bpy.data.images.load(D+'/env.hdr'); W, H = im.size; px = np.empty(W*H*4, 'f4'); im.pixels.foreach_get(px); px = px.reshape(H, W, 4)[..., :3].astype('f8')
L = lum(px); j, i = np.unravel_index(np.argmax(L), L.shape); az_s, el_s = ((i+.5)/W-.5)*2*np.pi, ((j+.5)/H-.5)*np.pi
# Baeume, Masten, Leitungen entfernen: klaren Himmel als f(Abstand zur Sonne) + h(Hoehe) robust anpassen und unten einsetzen
el = ((np.arange(H)+.5)/H-.5)*np.pi; az = ((np.arange(W)+.5)/W-.5)*2*np.pi; AZ, EL = np.meshgrid(az, el)
TH = np.degrees(np.arccos(np.clip(np.sin(EL)*np.sin(el_s)+np.cos(EL)*np.cos(el_s)*np.cos(AZ-az_s), -1, 1))); Ed = np.degrees(EL)
q = (slice(H//2+4, int(H*.5+H*70/180), 4), slice(None, None, 4)); Y0 = np.log(np.maximum(L[q], 1e-4)); tq = TH[q]; eq = Ed[q]
tb = np.concatenate([np.arange(0, 20, 1.), np.arange(20, 181, 5.)]); eb = np.arange(0, 71, 3.5); it = np.digitize(tq, tb)-1; ie = np.digitize(eq, eb)-1
f = np.zeros(len(tb)); hh = np.zeros(len(eb)); ok = np.ones(Y0.shape, bool)
for _ in range(14):
    for arr, ix, oth in ((f, it, lambda: hh[ie]), (hh, ie, lambda: f[it])):
        R = Y0-oth()
        for k in range(len(arr)):
            m = ok & (ix == k)
            if m.sum() > 20: arr[k] = np.percentile(R[m], 62)
    hh -= hh[8]; ok = Y0-f[it]-hh[ie] > -.22
fc = tb+np.r_[np.diff(tb), 5]/2; f[fc > 140] = f[np.argmin(abs(fc-140))]                     # Gegenseite der Sonne: konstant
m = (fc > 14) & (fc < 27); sl, c0 = np.polyfit(fc[m], f[m], 1); f = np.where(fc < 15, c0+sl*fc, f)           # weicher Schein bis zur Sonne statt harter Scheibe
g1 = np.interp(TH, fc, gaussian_filter(f, .8, mode='nearest')); g2 = np.interp(Ed, eb+1.75, gaussian_filter(hh, 1., mode='nearest')); F0 = np.exp(g1+g2)
F0 = F0+45*np.exp(-(TH/1.5)**2)+5*np.exp(-(TH/3.6)**2)
w = np.clip((Ed-34)/12, 0, 1)*np.clip((TH-24)/10, 0, 1); w = w*w*(3-2*w); neu = np.where(Ed > 0, np.exp(np.log(np.maximum(L, 1e-4))*w+np.log(F0)*(1-w)), L)
L = neu; print('Himmel: verworfen %.0f %%' % (100*(~ok).mean()))
L = np.minimum(L, 60.); el = ((np.arange(H)+.5)/H-.5)*np.pi; az = ((np.arange(W)+.5)/W-.5)*2*np.pi; AZ, EL = np.meshgrid(az, el)
L = .62*L**1.22                                              # mehr Kontrast: hell leuchtender Horizont, tiefer Zenit
sky = farbrampe(L); up = EL > 0; hz = sky[H//2+int(H*.035):H//2+int(H*.05)].mean(0); hz = gaussian_filter(hz, (60, 0), mode='wrap')
def himmel(a, e): return np.stack([map_coordinates(sky[..., k], [np.clip((e/np.pi+.5)*H-.5, H//2+6, H-1), ((a/2/np.pi+.5)*W-.5) % W], order=1, mode='grid-wrap') for k in range(3)], -1)

# ---------- Meer: Wellen spiegeln den Himmel, Glitzerbahn unter der Sonne ----------
J = np.where(el < 0)[0]; a, e = AZ[J], EL[J]; r = 1/np.tan(np.maximum(-e, 1e-3)); X, Y = r*np.cos(a), r*np.sin(a); fp = np.maximum(r*r, 1)*np.pi/H*1.3
sx = np.zeros_like(X); sy = np.zeros_like(X)
for _ in range(90):
    lam = np.exp(rng.uniform(np.log(.05), np.log(5.))); th = rng.normal(az_s+np.pi/2*0, .9); k = 2*np.pi/lam; s = .040*(lam/.6)**.10
    c = s*np.cos(k*(np.cos(th)*X+np.sin(th)*Y)+rng.uniform(0, 6.283))*np.exp(-(fp/lam)**2*1.5); sx += c*np.cos(th); sy += c*np.sin(th)
nf = np.clip(1-np.exp(-(fp/.25)), 0, 1)*.11; sx += rng.standard_normal(X.shape)*nf; sy += rng.standard_normal(X.shape)*nf   # unaufgeloeste Wellen
n = np.stack([-sx, -sy, np.ones_like(sx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
d = np.stack([np.cos(e)*np.cos(a), np.cos(e)*np.sin(a), np.sin(e)], -1); dn = (d*n).sum(-1, keepdims=True); q = d-2*dn*n; q[..., 2] = np.abs(q[..., 2])+1e-3
q /= np.linalg.norm(q, axis=-1, keepdims=True); F = .02+.98*(1-np.clip(-dn, 0, 1))**5
ref = himmel(np.arctan2(q[..., 1], q[..., 0]), np.arcsin(np.clip(q[..., 2], -1, 1)))
sun = np.array([np.cos(el_s)*np.cos(az_s), np.cos(el_s)*np.sin(az_s), np.sin(el_s)]); g = np.exp(-(1-(q*sun).sum(-1))/.0011)
steep = np.clip(-e/(np.pi/2), 0, 1)[..., None]; body = np.array([.004, .105, .150])*(1-steep)+np.array([.006, .16, .19])*steep
sea = F*ref+(1-F)*body*(1+1.2*np.clip(sx+sy, -.5, .7))[..., None]+g[..., None]*np.array([1., .97, .9])*150*np.clip(F, .05, 1)
fog = np.exp(-(-e)/.012)[..., None]*.75; out = sky.copy(); out[J] = sea*(1-fog)+np.minimum(hz, 1.6)[None]*fog
out = np.minimum(out, 150.); np.save(D+'/meer.npy', out.astype('f4'))
np.save(D+'/sonne.npy', np.array([az_s, el_s]))
part = out[H//2-80:H//2+420, int(W*.4):]; Image.fromarray((np.clip(part[::-1]/(1+part[::-1]*.6), 0, 1)**(1/2.2)*255).astype('u1')).save(D+'/ausschnitt.png')
Image.fromarray((np.clip(out[::-2, ::2]/(1+out[::-2, ::2]*.6), 0, 1)**(1/2.2)*255).astype('u1')).save(D+'/meer_vorschau.png')

# ---------- Flaches Wasser: Wellenbild + dadurch gebuendeltes Licht am Grund (Photonen zaehlen) ----------
M = 2048; T = 1.; y, x = np.mgrid[:M, :M]/M; h = np.zeros((M, M)); hx = np.zeros((M, M)); hy = np.zeros((M, M))
for _ in range(70):
    kx, ky = rng.integers(-15, 16, 2); k = np.hypot(kx, ky)
    if k < 3: continue
    am = k**-1.75; p = 2*np.pi*(kx*x+ky*y)+rng.uniform(0, 6.283); h += am*np.cos(p); hx -= am*2*np.pi*kx*np.sin(p); hy -= am*2*np.pi*ky*np.sin(p)
S = 4; C = np.zeros(M*M); gain = .0135/np.sqrt((hx**2+hy**2).mean())
for _ in range(S*S):
    u = (np.arange(M)+rng.random())/M; ux, uy = np.meshgrid(u, u); co = [uy*M-.5, ux*M-.5]
    lx = (ux-gain*map_coordinates(hx, co, order=1, mode='grid-wrap')) % 1; ly = (uy-gain*map_coordinates(hy, co, order=1, mode='grid-wrap')) % 1
    C += np.bincount(((ly*M).astype(int).clip(0, M-1)*M+(lx*M).astype(int).clip(0, M-1)).ravel(), minlength=M*M)
C = C.reshape(M, M)/S/S; fein = np.tile(np.rot90(C)[::2, ::2], (2, 2))                    # zweite, feinere Lage: natuerlicher als ein einzelnes Netz
C = gaussian_filter(C, 1., mode='wrap'); weich = gaussian_filter(C, 14, mode='wrap'); fein = gaussian_filter(fein, 1.3, mode='wrap')
C = np.minimum(C, 9)*(.45+.55*np.clip(weich, .3, 1.7))*.80+np.minimum(fein, 5)*.20
low = np.array([.000, .045, .080]); mid = np.array([.003, .30, .40]); hi = np.array([.66, 1., 1.]); t = (np.clip(C/5.2, 0, 1)**.85)[..., None]
col = np.where(t < .33, low+(mid-low)*t/.33, mid+(hi-mid)*(t-.33)/.67); np.save(D+'/grund.npy', col.astype('f4'))
Image.fromarray((np.clip(col, 0, 1)**(1/2.2)*255).astype('u1')).save(D+'/grund.png')
nn = np.stack([-hx*gain*9, -hy*gain*9, np.ones_like(h)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); Image.fromarray(((nn*.5+.5)*255).round().astype('u1')).save(D+'/grund_n.png')
print('fertig', W, H, 'Sonne', np.degrees(az_s), np.degrees(el_s), 'Kaustik max', C.max())
