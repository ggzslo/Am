"""Gibt die Simulationsbilder aus, die die Einstellungen brauchen (Zeitkurven aus film.py).
Aufruf: bilderliste.py <meta.txt> <einstellung> [...]"""
import ast, re, sys
import numpy as np
from scipy.interpolate import PchipInterpolator
src = open(__file__.replace('bilderliste.py', 'film.py')).read()
dt = {l.split()[0]: float(l.split()[1]) for l in open(sys.argv[1])}['dt_dump']; ks = set()
dur = dict((k, float(v)) for k, v in re.findall(r'(\w+)=([\d.]+)', re.search(r'^DUR = dict\((.*)\)', src, re.M)[1]))
for s in sys.argv[2:]:
    p = np.array(ast.literal_eval(re.search(rf'^\s+{s}=(\[\(.*?\)\])', src, re.M)[1]), float)
    f = np.arange(round(dur[s]*24))/24; ks |= set(np.rint(PchipInterpolator(p[:, 0], p[:, 1])(np.clip(f, p[0, 0], p[-1, 0]))/dt).astype(int))
print(','.join(str(k) for k in sorted(ks)))
