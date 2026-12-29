"""Schnitt, Farbkorrektur, Titel und Ton -> fertiger Film (2560x1072, 24 B/s).
Aufruf: schnitt.py <bilder_ordner> <ton.wav> <ausgabe.mp4>
"""
import os, re, subprocess, sys
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw, ImageFont, ImageFilter
SRC, WAV, OUT = sys.argv[1:4]; W, H, FPS = 2560, 1072, 24; Z = W/1920
DUR = re.search(r'^DUR = dict\((.*)\)', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'film.py')).read(), re.M)[1]
SHOTS = [(k, round(float(v)*24)) for k, v in re.findall(r'(\w+)=([\d.]+)', DUR)]; HOLD = 72
FONT = '/usr/share/fonts/opentype/inter/InterDisplay-ExtraLight.otf'
g = np.random.default_rng(1); yy, xx = np.mgrid[:H, :W]
vig = (1-.22*(((xx/W-.5)**2*2.0+(yy/H-.5)**2*1.2)/.8)**1.25)[..., None].astype('f4')
grain = [gaussian_filter(g.standard_normal((H, W)).astype('f4'), .6*Z)[..., None]*Z**.7 for _ in range(8)]

def text_mask(s, size, y, track):
    size, y, track = round(size*Z), round(y*Z), track*Z
    f = ImageFont.truetype(FONT, size); im = Image.new('L', (W*2, H*2)); d = ImageDraw.Draw(im); f2 = ImageFont.truetype(FONT, size*2)
    w = sum(d.textlength(c, font=f2)+track*2 for c in s)-track*2; x = W-w/2
    for c in s: d.text((x, y*2), c, font=f2, fill=255); x += d.textlength(c, font=f2)+track*2
    return (np.asarray(im.resize((W, H), Image.LANCZOS))/255.)[..., None].astype('f4')

def load(p):
    im = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vf', f'scale={W}:{H}:flags=lanczos+accurate_rnd,unsharp=5:5:0.55:5:5:0', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(im, '<u2').reshape(H, W, 3).astype('f4')/65535

weich = lambda x: (lambda t: t*t*(3-2*t))(np.clip(x, 0, 1))

def grade(a):
    # Leuchten um Glanzlichter, dichte Wasserfarben, warme Lichter gegen tiefblaue Schatten, Kontrast, Vignette
    b = np.clip(a-.70, 0, 1); im = Image.fromarray((np.clip(b*3.3, 0, 1)*255).astype('u1')).resize((W//4, H//4), Image.BOX)
    s = sum(np.asarray(im.filter(ImageFilter.GaussianBlur(q*Z)).resize((W, H), Image.BICUBIC), 'f4')/255*g for q, g in ((3, .14), (14, .16)))
    a = 1-(1-a)*(1-s); l = a@np.array([.25, .60, .15], 'f4'); l = l[..., None]
    # Grauer Sonnendunst bekommt die Farbe des Meeres; dunkle Kanten und echte Glanzlichter bleiben neutral
    m = a.max(2, keepdims=True); sat = (m-a.min(2, keepdims=True))/np.maximum(m, .02)
    d = weich((.45-sat)/.35)*weich((l-.12)/.2)*weich((.86-l)/.22); a = a*(1+d*np.array([-.30, .035, .10], 'f4'))
    a = l+(a-l)*(1.42-.25*l); w = np.clip((l-.55)*2, -1, 1); a = a*(1+np.where(w > 0, w*np.array([-.045, .012, .02], 'f4'), -w*np.array([-.22, -.03, .10], 'f4')))
    a = np.clip(a*1.06, 0, 1); a = a+.42*(a*a*(3-2*a)-a)
    return a*(1-(1-vig)*(1-weich((a.min(2, keepdims=True)-.45)/.4)))      # Randabdunklung laesst helle Lichter leuchten
smooth = lambda x: (lambda t: t*t*(3-2*t))(float(np.clip(x, 0, 1)))

if __name__ == '__main__':
    t1 = text_mask('TROPFEN', 92, 286, 46); t2 = text_mask('70 Mikroliter Wasser  ·  240 Millisekunden', 23, 424, 5)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', WAV,
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-x264-params', 'aq-mode=3:aq-strength=1.0', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv',
        '-af', 'loudnorm=I=-17:TP=-1.5:LRA=14,aresample=48000,alimiter=limit=0.76:level=false:attack=3:release=60', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
    total = sum(n for _, n in SHOTS)+HOLD; k = 0; last = None
    for name, n in SHOTS+[('titel', HOLD)]:
        for i in range(n):
            if name != 'titel':
                last = grade(load(f'{SRC}/{name}_{i:04d}.png')); a = last
                if name == 'haengen': a = a*smooth(i/30)
                if name == 'still': a = a*(1-smooth((i-(n-24))/23)*.93)
            else: a = last*.07*(1-smooth(i/40))
            tt = k-(total-HOLD)+4                             # Titel erscheint mit dem Schluss-Plink
            if tt > 0:
                o = smooth(tt/14)*(1-smooth((tt-54)/20)); o2 = smooth((tt-14)/18)*(1-smooth((tt-54)/20))
                a = a+(np.array([.96, .93, .87], 'f4')-a)*np.clip(t1*o+t2*o2*.62, 0, 1)
            a = a+grain[k % 8]*.011*(.35+a.mean(2, keepdims=True))*(1 if k < total-6 else 0)
            p.stdin.write((np.clip(a, 0, 1)*65535).astype('<u2').tobytes()); k += 1
    p.stdin.close(); sys.exit(p.wait())
