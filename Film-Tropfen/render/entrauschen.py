"""Beruhigt den unscharfen Hintergrund der Einstellung 'auge': Nachbarbilder werden mit der bekannten Kamerabewegung
(Drehung + Abstand) deckungsgleich gelegt und gemittelt; der scharfe Tropfen in der Mitte bleibt unveraendert.
Aufruf: entrauschen.py <ein> <aus> [bild ...]"""
import os, subprocess, sys
import numpy as np
from scipy.ndimage import affine_transform, gaussian_filter, median_filter, zoom
EIN, AUS = sys.argv[1:3]; W, H, N = 1920, 804, 91; F = 45/36*W
glatt = lambda x: x*x*(3-2*x); U = np.arange(N)/24/3.8; WI = np.radians(-30+55*glatt(U)); D = 66-(66-49.4)*glatt(U)
from scipy.interpolate import PchipInterpolator
Tz = PchipInterpolator([0, 3.8], [.059, .0802])(np.arange(N)/24)
ts = [.034, .052, .056, .060, .064, .0682, .0722, .0762, .0802]; XF = np.interp(Tz, ts, [1.2, 1.2, 1.2, 1.4, 2.0, 2.7, 3.3, 3.95, 4.6]); ZF = np.interp(Tz, ts, [0, 4.2, 11.5, 17.4, 21.8, 27.8, 32.9, 38.2, 42.8])
yy, xx = np.mgrid[:H, :W].astype('f4'); weich = lambda x: (lambda t: t*t*(3-2*t))(np.clip(x, 0, 1))
def lies(k): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{EIN}/auge_{k:04d}.png', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-'], capture_output=True, check=True).stdout, '<u2').reshape(H, W, 3).astype('f4')/65535
def maske(k):
    e = D[k]-ZF[k]+1; r = F*1.3/e; m = np.array([0, .6]); c, s = np.cos(-WI[k]), np.sin(-WI[k]); p = F/e*np.array([c*m[0]-s*m[1], s*m[0]+c*m[1]])
    R = np.hypot(xx-W/2-p[0], yy-H/2+p[1]); return weich((r*1.55+14-R)/(r*.35+10))[..., None], r
rot = lambda a: np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
def lege(b, j, k, tief=2.):
    """Bild j so verschieben, drehen und skalieren, dass seine Wasserebene auf Bild k passt."""
    # Bildpunkt in k (x rechts, y oben) -> Wasserebene -> Bildpunkt in j
    A = rot(-WI[j])@rot(WI[k])*(D[k]+tief)/(D[j]+tief); v = rot(-WI[j])@np.array([XF[k]-XF[j], 0])*F/(D[j]+tief)
    # auf Feldindizes (Zeile nach unten, Spalte) umrechnen
    M = np.array([[A[1, 1], -A[1, 0]], [-A[0, 1], A[0, 0]]]); o = np.array(b.shape[:2])/2; v = v*b.shape[1]/W; off = o-M@o+np.array([-v[1], v[0]])
    return np.stack([affine_transform(b[..., q], M, off, order=1, mode='nearest') for q in range(b.shape[2])], -1)
halb = lambda a: a.reshape(H//2, 2, W//2, 2, -1).mean((1, 3))      # der Hintergrund ist unscharf: halbe Aufloesung genuegt
if __name__ == '__main__':
    os.makedirs(AUS, exist_ok=True); lager = {}
    def vor(k):
        if k not in lager:
            a = lies(k); h = halb(a); lager[k] = (a, np.stack([gaussian_filter(median_filter(h[..., q], 5), 1.6) for q in range(3)], -1), halb(maske(k)[0]))
        return lager[k]
    for k in ([int(x) for x in sys.argv[3:]] or range(N)):
        a, g, mh = vor(k); m, r = maske(k); s = g.copy(); w = 1.
        for j, v in ((k-1, .9), (k+1, .9), (k-2, .7), (k+2, .7), (k-3, .4), (k+3, .4)):
            if 0 <= j < N:
                b = lege(np.concatenate([vor(j)[1], vor(j)[2]], -1), j, k); d = np.abs(b[..., :3]-g).mean(2)
                v = v*(1-b[..., 3:])*np.exp(-(gaussian_filter(d, 2)[..., None]/.05)**2); s = s+b[..., :3]*v; w = w+v
        s = np.stack([zoom((s/w)[..., q], 2, order=1, mode='nearest', grid_mode=True) for q in range(3)], -1)
        o = a*m+s*(1-m); [lager.pop(q) for q in list(lager) if q < k-3]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-s', f'{W}x{H}', '-i', '-', '-frames:v', '1', f'{AUS}/auge_{k:04d}.png'], input=(np.clip(o, 0, 1)*65535+.5).astype('<u2').tobytes(), check=True)
