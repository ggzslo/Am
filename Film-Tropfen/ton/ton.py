"""TROPFEN - Tonspur, vollstaendig synthetisiert (keine Samples).

Physikalische Bausteine
  * Minnaert-Resonanz: das "Plink" eines Tropfens ist eine schwingende Luftblase,
    f = sqrt(3*gamma*p/rho)/(2*pi*r) ~ 3.26 m/s / r, mit leicht steigender Tonhoehe
  * Glas: inharmonische Biegemoden eines Zylinders (n^2-Gesetz), gedaempft durch das Wasser
  * Oberflaechenschwingung des Tropfens (Rayleigh) moduliert das Fallgeraeusch
Zeitpunkte kommen aus denselben Zeitlupen-Kurven wie das Bild (film.py).
"""
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, sosfiltfilt
from scipy.io import wavfile

import ast, os, re
from scipy.interpolate import PchipInterpolator
SR = 48000; rng = np.random.default_rng(3)
# Schnittzeiten und Zeitlupen-Kurven direkt aus film.py, damit Bild und Ton immer zusammenpassen
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../render/film.py')).read(); CUTS = {}; at = 0
for k, v in re.findall(r'(\w+)=([\d.]+)', re.search(r'^DUR = dict\((.*)\)', SRC, re.M)[1]): CUTS[k] = at/24; at += round(float(v)*24)
CUTS['ende'] = at/24; CUTS['schluss'] = at/24+3
TP = float(np.load(sys.argv[2])['tpinch'])
def wann(shot, zeit):
    """Filmsekunde, zu der in der Einstellung die physikalische Zeit (s) erreicht wird."""
    p = np.array(eval(re.search(rf'^\s+{shot}=(\[\(.*?\)\])', SRC, re.M)[1], {'TP': TP}), float); x = np.linspace(p[0, 0], p[-1, 0], 20001)
    return CUTS[shot]+x[np.argmax(PchipInterpolator(p[:, 0], p[:, 1])(x) >= zeit)]
N = int(CUTS['schluss']*SR); t = np.arange(N)/SR
dry = np.zeros((N, 2)); wet = np.zeros((N, 2))

def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'bandpass', fs=SR, output='sos'), x, axis=0)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'lowpass', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'highpass', fs=SR, output='sos'), x, axis=0)
def env(n, a, d): x = np.arange(n)/SR; return np.minimum(1, x/max(a, 1e-4))*np.exp(-np.maximum(0, x-a)/d)
def add(x, at, gain=1., pan=0., send=.4):
    i = int(at*SR); 
    if x.ndim == 1: a = (pan+1)*np.pi/4; x = np.stack([x*np.cos(a), x*np.sin(a)], 1)*np.sqrt(2)
    if i < 0: x = x[-i:]; i = 0
    x = x[:max(0, N-i)]; dry[i:i+len(x)] += x*gain*(1-send*.5); wet[i:i+len(x)] += x*gain*send
def swell(t0, t1, a, b): return np.clip((t-t0)/max(a, 1e-3), 0, 1)**1.5*np.clip((t1-t)/max(b, 1e-3), 0, 1)**1.5
def fade(x, sec=.02):
    k = int(sec*SR); x = x.copy(); x[-k:] *= np.linspace(1, 0, k); return x

def plink(r_mm, dur=.5, q=28., rise=.10):
    """Luftblase mit Radius r_mm (Minnaert)."""
    f0 = 3.26/(r_mm*1e-3); x = np.arange(int(dur*SR))/SR; d = q/(np.pi*f0)
    f = f0*(1+rise*(1-np.exp(-x/(d*1.2)))); y = np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-x/d)*np.minimum(1, x/.0008)
    click = rng.standard_normal(len(x))*np.exp(-x/.0012)*.35; return fade(y+bp(click, 1500, 9000))
def glass(f0=1890., dur=3., bright=1.):
    x = np.arange(int(dur*SR))/SR; y = 0
    for k, n in enumerate((2, 3, 4, 5, 6)):
        f = f0*(n*n-1)*n/np.sqrt(n*n+1)/(3*2/np.sqrt(5)); 
        if f > 15000: break
        y = y+np.sin(2*np.pi*f*x+k)*np.exp(-x/(.9/(1+k*.8)))*bright**k/(1+k)**1.3+.5*np.sin(2*np.pi*f*1.0018*x)*np.exp(-x/(.8/(1+k)))/(1+k)**1.4
    return fade(y)*np.minimum(1, x/.002)

# ---------- Musik: weicher Flaechenklang, d-Moll add9 -> F-Dur beim Schlussbild ----------
def pad(freqs, t0, t1, a, b, g, cutoff):
    e = swell(t0, t1, a, b); out = np.zeros((N, 2))
    for k, f in enumerate(freqs):
        for dt in (-.0017, .0, .0021):
            ph = rng.uniform(0, 6.28, 2); vib = 1+.0008*np.sin(2*np.pi*(.11+.03*k)*t+ph[0]); p = 2*np.pi*np.cumsum(f*(1+dt)*vib)/SR
            s = sum(np.sin(h*p+ph[1]*h)/h**1.9 for h in range(1, 7)); pn = np.sin(k*2.1+dt*900)*.6
            out[:, 0] += s*(1-pn)/2; out[:, 1] += s*(1+pn)/2
    return lp(out*e[:, None]*g/len(freqs), cutoff)
n = lambda m: 440*2**((m-69)/12)
C = CUTS; HALT0, HALT1 = C['krone']+2.75, C['krone']+6.55                    # Zeitstillstand
music = pad([n(38), n(50), n(57), n(64)], 0, C['krone']+.4, 3.2, 1.0, .42, 900)
music += pad([n(34), n(46), n(53), n(60), n(62)], C['krone'], HALT0+.7, .4, .9, .40, 1000)
music += pad([n(62), n(69), n(74), n(76), n(81)], HALT0-.3, HALT1+.15, 1.3, .25, .34, 4200)        # Stillstand: schwebend, hell
music += pad([n(43), n(50), n(57)], HALT0+1.2, HALT1+.1, 2.4, .12, .22, 700)
music += pad([n(34), n(41), n(46), n(53), n(62), n(65)], HALT1-.02, C['unterwasser']+.6, .06, 1.8, .62, 2100)   # die Zeit laeuft wieder
music += pad([n(31), n(43), n(50), n(58), n(65)], C['unterwasser']-.6, C['auge']+.8, 1., 1.4, .42, 800)
music += pad([n(36), n(48), n(55), n(62), n(64)], C['auge']-.3, C['strahl']+.3, 2.2, .3, .46, 2000)
music += pad([n(29), n(41), n(48), n(57), n(60), n(67)], C['strahl']-.05, C['schluss'], .25, 5., .54, 1900)
music += pad([n(72), n(77), n(79)], C['still']-1.5, C['schluss'], 3., 4.5, .13, 3200)
# sparsames Motiv aus gestimmten "Tropfen" (Blasenklang)
def ton(at, m, g, p, d=.55):
    f = n(m); x = np.arange(int(2.6*SR))/SR; y = (np.sin(2*np.pi*f*x*(1+.004*np.exp(-x/.03)))+.25*np.sin(2*np.pi*2.76*f*x)*np.exp(-x/.12))*np.exp(-x/d)*np.minimum(1, x/.002); add(fade(y), at, g*1.8, p, .85)
for at, m, g, p in [(.8, 81, .10, -.5), (2.0, 76, .11, .4), (3.0, 74, .10, -.2)]: ton(at, m, g, p)
for k, m in enumerate([86, 88, 93, 98, 93, 88, 86, 93, 98, 100, 105, 100, 98, 105]): ton(HALT0+.25+k*.255, m, .030+.0035*k, .8*np.sin(k*1.7), .9)       # Kreisfahrt
for k, (m, g, p) in enumerate([(72, .10, -.4), (77, .10, .4), (79, .11, -.2), (84, .12, .3)]): ton(C['auge']+.9+k*.62, m, g, p)
for k, (m, g, p) in enumerate([(84, .13, -.3), (81, .11, .4), (79, .11, -.5), (77, .12, .2), (84, .12, -.1), (89, .11, .3), (84, .10, -.3), (81, .10, .4), (77, .12, 0)]): ton(C['strahl']+.35+k*.98, m, g, p)

# ---------- Atmosphaere: Meer, langsame Brandung ----------
sea = rng.standard_normal((N, 2)); wave = np.stack([.5+.5*np.sin(2*np.pi*t/7.3+q)*np.sin(2*np.pi*t/4.9+1+q) for q in (0, .9)], 1)**1.6
offen = swell(0, C['krone']+.3, 1.5, 1.2)+swell(C['strahl']-.2, C['schluss'], 1.6, 3.)+.22
dry += (lp(hp(sea, 90), 520)*(.030+.045*wave)+bp(sea, 900, 5200)*(.0015+.0085*wave**2))*offen[:, None]

# ---------- 1. Haengender Tropfen: feines Quellen, dann Abriss ----------
T_PINCH = wann('haengen', TP)
x = rng.standard_normal(N); ten = bp(x, 250, 900)*swell(1.7, T_PINCH+.02, 1.7, .02)
add(ten*.05, 0, 1, 0, .7); sub = np.sin(2*np.pi*np.cumsum(46+16*np.clip((t-1.9)/1.6, 0, 1))/SR)*swell(1.9, T_PINCH+.05, 1.6, .05); add(sub*.10, 0, 1, 0, .2)
add(plink(1.55, .4, 20, .25), T_PINCH, .42, 0, .8); add(plink(.8, .3, 16, .3), T_PINCH+.17, .17, .15, .8)
# ---------- 2. Fall: vorbeistreichende Luft, lauter und heller mit der Geschwindigkeit ----------
F0, F1 = CUTS['fall'], CUTS['krone']; u = np.clip((t-F0+.7)/(F1-F0+.7), 0, 1); e = u**2.3*(t < F1+.03)
nz = rng.standard_normal((N, 2)); wob = 1+.35*np.sin(2*np.pi*np.cumsum(7+4*u)/SR)
wind = (lp(hp(nz, 90), 420)*(1-u)[:, None]+bp(nz, 260, 1500)*u[:, None])*(e*wob)[:, None]; add(wind*.55, 0, 1, 0, .35)
rs = np.sin(2*np.pi*np.cumsum(70*2**(u*2.2))/SR)*e; add(rs*.10, 0, 1, 0, .4)
# ---------- 3. Aufprall und Krone (Zeitlupe -> tief und gross) ----------
gap = float(sys.argv[3]); I = wann('krone', gap)                             # Beruehrung
def boom(f0, f1, d, dur): x = np.arange(int(dur*SR))/SR; return fade(np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-x/.09))/SR)*np.exp(-x/d)*np.minimum(1, x/.004))
add(boom(150, 36, .75, 3.2), I, .62, 0, .25); add(boom(310, 72, .28, 1.2), I, .35, 0, .4)
x = np.arange(int(3.6*SR))/SR; s = rng.standard_normal((len(x), 2)); spl = bp(s, 500, 5200)*(np.exp(-x/.30)*np.minimum(1, x/.006))[:, None]+bp(s, 180, 1300)*(np.exp(-x/1.05)*np.minimum(1, x/.12))[:, None]*.8; spl *= np.clip((HALT0+.35-I-x)/.5, 0, 1)[:, None]
add(spl*1.15, I, 1, 0, .5); add(glass(1890, 3., .7), I+.03, .045, .2, .8)
for _ in range(46):                               # Spritzer der Krone: viele winzige Blasen, verlangsamt
    at = I+.15+rng.gamma(2., .55); 
    if at < HALT0: add(plink(rng.uniform(1.0, 3.2), .35, rng.uniform(12, 24), .2), at, rng.uniform(.06, .20), rng.uniform(-.8, .8), .6)
# ---------- 3b. Zeitstillstand: alles wird langsamer und tiefer, dann Leere, Herzschlag, glaeserner Schimmer ----------
def zieh(a, b, f0, f1, g):                        # gleitender Ton mit Rauschen (Zeit bremst / zieht an)
    e = np.clip((t-a)/(b-a), 0, 1); m = (t >= a) & (t < b); f = f0*(f1/f0)**e; y = (np.sin(2*np.pi*np.cumsum(f)/SR)+.5*np.sin(2*np.pi*np.cumsum(f*1.503)/SR))*m*np.minimum(1, np.minimum((t-a)/.05, (b-t)/.05).clip(0)); return y*g
add(zieh(HALT0-.55, HALT0+.75, 330, 41, .22)*np.clip((HALT0+.75-t)/1.1, 0, 1), 0, 1, 0, .5)
for k in range(4): add(boom(62, 38, .16, .6), HALT0+.75+k*.86, .20, 0, .25); add(boom(56, 36, .13, .5), HALT0+.75+k*.86+.21, .13, 0, .25)
sch = bp(rng.standard_normal((N, 2)), 5200, 11000)*(swell(HALT0+.1, HALT1, 2.6, .10)*(1+.6*np.sin(2*np.pi*np.cumsum(3+1.5*np.clip((t-HALT0)/3.8, 0, 1))/SR)))[:, None]; add(sch*.055, 0, 1, 0, .8)
for k in range(7): add(glass(1890*(1+.12*k), 2.4, .9), HALT0+.2+k*.5, .012+.002*k, (-1)**k*.7, .9)
u = np.clip((t-HALT1+1.5)/1.5, 0, 1); sog = (bp(rng.standard_normal((N, 2)), 300, 1200)*(1-u)[:, None]+bp(rng.standard_normal((N, 2)), 900, 6500)*u[:, None])*(u**3*(t < HALT1))[:, None]; add(sog*.62, 0, 1, 0, .25)
add(boom(170, 33, .9, 3.4), HALT1, .72, 0, .3); add(boom(340, 80, .22, 1.), HALT1, .32, 0, .4); add(glass(1890, 3., .8), HALT1, .05, -.2, .8)
x = np.arange(int(3.*SR))/SR; w2 = bp(rng.standard_normal((len(x), 2)), 260, 4200)*(np.exp(-x/.7)*np.minimum(1, x/.01))[:, None]; add(w2*.75, HALT1, 1, 0, .5)
for _ in range(30):
    at = HALT1+.05+rng.gamma(1.8, .4)
    if at < CUTS['unterwasser']: add(plink(rng.uniform(1.0, 3.2), .35, rng.uniform(12, 24), .2), at, rng.uniform(.06, .18), rng.uniform(-.8, .8), .6)
# ---------- 3c. Wasserlinie: Aufprall noch einmal, halb ueber, halb unter Wasser ----------
Q = wann('quer', max(gap, .0008)); x = np.arange(int(3.2*SR))/SR; add(boom(130, 40, .7, 3.), Q, .60, 0, .25)
q1 = rng.standard_normal((len(x), 2)); add(bp(q1, 160, 1900)*(np.exp(-x/.8)*np.minimum(1, x/.01))[:, None]*.85+bp(q1, 1500, 5000)*(np.exp(-x/.22)*np.minimum(1, x/.006))[:, None]*.5, Q, 1, 0, .4)
# ---------- 4. Unter Wasser: gedaempft, Krater als grosse langsam schwingende Blase ----------
U0, U1 = CUTS['unterwasser'], CUTS['auge']; e = swell(U0-.05, U1+.15, .12, .35)
rum = lp(rng.standard_normal((N, 2)), 170, 3)*(e*(1+.4*np.sin(2*np.pi*.9*t)))[:, None]; add(rum*.9, 0, 1, 0, .2)
ph = 2*np.pi*np.cumsum(58+34*np.sin(np.clip((t-U0)/(U1-U0), 0, 1)*np.pi)**2)/SR; add((np.sin(ph)+.4*np.sin(2*ph)+.15*np.sin(3.01*ph))*e*.17, 0, 1, 0, .3)
at = U0+.25
while at < U1-.1:
    r = rng.uniform(2.6, 9.0); y = lp(plink(r, .6, rng.uniform(14, 30), .3), 1500); add(y, at, rng.uniform(.10, .30), rng.uniform(-.9, .9), .7); at += rng.exponential(.16)
add(lp(boom(95, 40, .9, 2.5), 300), U0, .35, 0, .2)
# ---------- 4b. Blick von oben: Krater schliesst sich, der Tropfen steigt bis vor die Linse ----------
A0, A1 = CUTS['auge'], CUTS['strahl']; J = wann('auge', .0525); u = np.clip((t-J)/(A1-J), 0, 1)
add(boom(70, 130, .4, 1.4), J-.1, .42, 0, .35); add(plink(6., .7, 16, .35), J-.05, .30, 0, .6)
zug = (bp(rng.standard_normal((N, 2)), 220, 900)*(1-u)[:, None]+bp(rng.standard_normal((N, 2)), 700, 4200)*u[:, None])*(u**1.8*(t < A1+.01))[:, None]; add(zug*.50, 0, 1, 0, .35)
add(np.sin(2*np.pi*np.cumsum(55*2**(u*2))/SR)*u**1.6*(t < A1+.02)*.16, 0, 1, 0, .4)
for _ in range(9): add(plink(rng.uniform(1.4, 4), .4, 20, .25), J+rng.uniform(0, A1-J-.2), rng.uniform(.05, .13), rng.uniform(-.7, .7), .8)
# ---------- 5. Worthington-Strahl: Kollaps, dann Aufsteigen ----------
S0, S1 = CUTS['strahl'], CUTS['still']; u = np.clip((t-S0)/(S1-S0), 0, 1); e = swell(S0-.5, S1+.6, .9, 2.4)
rise = bp(rng.standard_normal((N, 2)), 350, 2200)*e[:, None]*.17; add(rise*(1+.5*np.sin(2*np.pi*np.cumsum(5-3*u)/SR))[:, None], 0, 1, 0, .7)
add(boom(60, 120, .5, 1.6), S0+.15, .30, 0, .4)
for _ in range(16): add(plink(rng.uniform(1.4, 4), .4, 20, .25), S0+rng.uniform(.1, 3.8), rng.uniform(.05, .13), rng.uniform(-.7, .7), .8)
# ---------- 6. Ruhe: leise Wellen am Glas; Schluss-"Plink" in Echtzeit zum Titel ----------
lap = bp(rng.standard_normal((N, 2)), 300, 1600)*(np.maximum(0, np.sin(2*np.pi*.62*(t-C['still']-.2)))**3*swell(C['still'], C['ende']+.3, .8, 2.))[:, None]; add(lap*.24, 0, 1, 0, .5)
# drei zurueckfallende Tropfen, Zeitpunkte aus der Simulation: 158 ms (57 ul), 208 ms (27 ul), 218 ms (6.5 ul)
PL = []
for ms, rb, g, p in ((158, 3.3, .75, -.1), (208, 2.5, .70, .1), (218, 1.55, .42, -.15)):
    at = wann('still', ms/1e3); PL.append(at); add(plink(rb, .8, 34, .14), at, g, p, .75); add(plink(rb*.62, .4, 20, .25), at+.09, g*.28, -p, .8); add(boom(140, 70, .09, .5), at, g*.30, p, .3)
add(plink(2.35, .8, 34, .12), C['ende']+.18, .34, 0, .85); add(glass(1890, 3, .6), C['ende']+.18, .05, -.2, .9)

# ---------- Raum: synthetische Impulsantwort ----------
L = int(3.4*SR); x = np.arange(L)/SR; ir = rng.standard_normal((L, 2)); hi = hp(ir, 2500)*np.exp(-x/.28)[:, None]; mid = bp(ir, 250, 2500)*np.exp(-x/.62)[:, None]; lo = lp(ir, 250)*np.exp(-x/.5)[:, None]*.6
ir = (hi*.6+mid+lo)*np.minimum(1, x/.012)[:, None]; ir /= np.sqrt((ir**2).sum(0))
rev = np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
duck = 1-.45*np.exp(-np.maximum(0, t-I)/.7)*(t >= I)*(t < HALT0)-.3*np.exp(-np.maximum(0, t-Q)/.5)*(t >= Q)
mix = dry+rev*.55+.62*(music+.25*np.stack([fftconvolve(music[:, c], ir[:, c])[:N] for c in (0, 1)], 1))*duck[:, None]
mix = hp(mix, 28); mix = mix+.45*hp(mix, 1800, 1); mix *= np.clip(t/1.2, 0, 1)[:, None]*np.clip((CUTS['schluss']-t)/2.2, 0, 1)[:, None]
mix = np.tanh(mix/np.percentile(np.abs(mix), 99.97)*.95)*.89
wavfile.write(sys.argv[1], SR, (mix*32767).astype('i2'))
for a, b in zip(list(CUTS.values())[:-1], list(CUTS.values())[1:]): print(f'{a:5.1f}-{b:5.1f}s RMS {20*np.log10(np.sqrt((mix[int(a*SR):int(b*SR)]**2).mean())):.1f} dBFS')
print('MARKEN', dict(Abriss=round(T_PINCH, 2), Aufprall=round(I, 2), Halt=round(HALT0, 2), Weiter=round(HALT1, 2), Wasserlinie=round(Q, 2), Plinks=[round(x, 2) for x in PL], Titel=round(C['ende']+.18, 2)))
