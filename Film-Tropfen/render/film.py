"""TROPFEN - Szene, Kamerafahrten und Rendering mit Blender Cycles (bpy).

Aufruf: film.py <einstellung> <bild|start:ende[:schritt]> [--breite 1536] [--spp 48] [--aus ordner]
Einheiten der Szene: 1 Blender-Einheit = 10 mm. z = 0 ist der innere Glasboden.
"""
import argparse, math, os, sys, time
import numpy as np
import bpy
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument('shot'); ap.add_argument('frames'); ap.add_argument('--breite', type=int, default=1536)
ap.add_argument('--spp', type=int, default=48); ap.add_argument('--aus', default='bilder'); ap.add_argument('--daten', default='.')
ap.add_argument('--netze', default='netze'); ap.add_argument('--schwelle', type=float, default=.02); ap.add_argument('--threads', type=int, default=0)
A = ap.parse_args()
FPS = 24; MM = .1
META = {l.split()[0]: float(l.split()[1]) for l in open(f'{A.daten}/{A.netze}/meta.txt')}
SURF = META['depth']*1e3; RIM = SURF+META['rim']*1e3; RI = META['R']*1e3; FIL = META['fillet']*1e3
V0 = META['V']; TOUCH_GAP = (META['dcz']-META['surf'])*META['dx']-META['D']/2       # Tropfenunterkante ueber Wasser bei t=0
OFF = ((META['dcx']-META['c0x'])*META['dx']*1e3, (META['dcy']-META['c0y'])*META['dx']*1e3)
AB = np.load(f'{A.daten}/abriss.npz'); TP = float(AB['tpinch'])
smooth = lambda x: (lambda t: t*t*(3-2*t))(min(1, max(0, x)))
lerp = lambda a, b, t: a+(b-a)*t

def ramp(x, pts):
    """Monotone, weiche Zeitabbildung Filmsekunde -> physikalische Sekunde."""
    from scipy.interpolate import PchipInterpolator
    p = np.array(pts, float); return float(PchipInterpolator(p[:, 0], p[:, 1])(np.clip(x, p[0, 0], p[-1, 0])))

# ---------- Einstellungen: Dauer, Zeitverlauf, Kamera ----------
DUR = dict(haengen=6.0, fall=2.6, krone=4.8, unterwasser=4.2, strahl=4.6, still=6.0)
def T(shot, s):
    return ramp(s, dict(
        haengen=[(0, .45), (1.7, .80), (3.0, TP-.030), (4.2, TP-.004), (5.0, TP+.004), (6.0, TP+.052)],
        fall=[(0, .10), (1.5, .235), (2.6, .3035)],            # Fallzeit seit Abriss
        krone=[(0, 0), (1.2, .0055), (4.8, .036)],
        unterwasser=[(0, .003), (1.6, .020), (4.2, .051)],
        strahl=[(0, .046), (4.6, .120)],
        still=[(0, .112), (6.0, .238)])[shot])

EXPO = dict(haengen=-.45, fall=-.1, krone=-.15, unterwasser=-.25, strahl=-.3, still=-.1)
# ---------- Blender-Grundeinstellung ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'; cy.samples = A.spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = A.schwelle; cy.adaptive_min_samples = 6
cy.use_denoising = True; cy.use_light_tree = False; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; cy.denoising_prefilter = 'ACCURATE'; cy.denoising_quality = 'BALANCED'
cy.max_bounces = 12; cy.transmission_bounces = 12; cy.glossy_bounces = 5; cy.diffuse_bounces = 2; cy.transparent_max_bounces = 8
cy.caustics_reflective = True; cy.caustics_refractive = True; cy.blur_glossy = .3; cy.sample_clamp_indirect = 12; cy.sample_clamp_direct = 0
if A.threads: sc.render.threads_mode = 'FIXED'; sc.render.threads = A.threads
sc.render.resolution_x = A.breite; sc.render.resolution_y = int(round(A.breite/2.39/2))*2
sc.render.use_persistent_data = False
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = EXPO.get(A.shot, 0)
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.color_depth = '16'

def nodes(m):
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); return t, t.nodes, t.links
def tex(n, path, linear=False):
    i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.abspath(path)); i.interpolation = 'Cubic'
    if linear: i.image.colorspace_settings.name = 'Non-Color'
    return i

# ---------- Umgebung: Morgensonne ueber nebliger Wiese ----------
def world():
    img = bpy.data.images.load(os.path.abspath(f'{A.daten}/assets/env.hdr')); W, H = img.size
    px = np.empty(W*H*4, 'f4'); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
    L = px[..., :3].max(2); j, i = np.unravel_index(np.argmax(L), L.shape)
    # Sonnenscheibe auf eine sinnvolle Helligkeit begrenzen: haelt Kaustiken rauscharm
    k = np.minimum(1, 60/np.maximum(L, 1e-6))[..., None]; elv = ((np.arange(H)+.5)/H-.5)*math.pi
    dw = (np.cos(elv)*(math.pi/H)*(2*math.pi/W))[:, None, None]; E = (px[..., :3]*(1-k)*dw).sum((0, 1))   # abgeschnittene Energie
    px[..., :3] *= k
    out = bpy.data.images.new('env', W, H, float_buffer=True); out.pixels.foreach_set(px.ravel()); out.update()
    az = (i/W-.5)*2*math.pi; el = (j/H-.5)*math.pi
    w = bpy.data.worlds.new('w'); sc.world = w; t, n, l = nodes(w)
    e = n.new('ShaderNodeTexEnvironment'); e.image = out; m = n.new('ShaderNodeMapping'); c = n.new('ShaderNodeTexCoord')
    b = n.new('ShaderNodeBackground'); o = n.new('ShaderNodeOutputWorld')
    m.inputs['Rotation'].default_value = (0, 0, -az-SONNE)
    l.new(c.outputs['Generated'], m.inputs[0]); l.new(m.outputs[0], e.inputs[0]); l.new(e.outputs[0], b.inputs[0]); l.new(b.outputs[0], o.inputs[0])
    b.inputs[1].default_value = .85; w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 2048
    # ... und als Sonnenlampe exakt in derselben Richtung zurueckgeben
    la = bpy.data.lights.new('sonne', 'SUN'); la.energy = float(E.max())*SONNE_STAERKE; la.color = E/E.max(); la.angle = math.radians(SONNE_WINKEL)
    so = bpy.data.objects.new('sonne', la); sc.collection.objects.link(so)
    so.rotation_euler = Vector((math.cos(SONNE)*math.cos(el), math.sin(SONNE)*math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_euler(); print('E', E)
    print('Sonne: Azimut %.1f Grad, Hoehe %.1f Grad, max %.0f' % (math.degrees(az), math.degrees(el), L.max()))
SONNE_STAERKE, SONNE_WINKEL = .8, 2.5
SONNE = math.radians(112)      # Himmelsrichtung der Sonne: hinter dem Motiv, leicht links

def dielectric(name, ior, color=(1, 1, 1, 1), density=0):
    m = bpy.data.materials.new(name); t, n, l = nodes(m); g = n.new('ShaderNodeBsdfGlass'); o = n.new('ShaderNodeOutputMaterial')
    g.inputs['IOR'].default_value = ior; g.inputs['Roughness'].default_value = 0; g.inputs['Color'].default_value = color
    l.new(g.outputs[0], o.inputs[0])
    if density:
        v = n.new('ShaderNodeVolumeAbsorption'); v.inputs['Density'].default_value = density; v.inputs['Color'].default_value = (.72, .93, .88, 1); l.new(v.outputs[0], o.inputs[1])
    return m

def copper():
    m = bpy.data.materials.new('kupfer'); t, n, l = nodes(m); p = n.new('ShaderNodeBsdfPrincipled'); o = n.new('ShaderNodeOutputMaterial')
    p.inputs['Base Color'].default_value = (.93, .47, .28, 1); p.inputs['Metallic'].default_value = 1; p.inputs['Anisotropic'].default_value = .6
    c = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, 1.2, 60)
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 3; ns.inputs['Detail'].default_value = 6
    r = n.new('ShaderNodeMapRange'); r.inputs[3].default_value = .16; r.inputs[4].default_value = .36
    b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .06; b.inputs['Distance'].default_value = .02
    l.new(c.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], ns.inputs[0]); l.new(ns.outputs[0], r.inputs[0]); l.new(r.outputs[0], p.inputs['Roughness'])
    l.new(ns.outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal']); l.new(p.outputs[0], o.inputs[0]); return m

def wood():
    a = f'{A.daten}/assets/{WOOD}_'; m = bpy.data.materials.new('holz'); t, n, l = nodes(m); p = n.new('ShaderNodeBsdfPrincipled'); o = n.new('ShaderNodeOutputMaterial')
    c = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1/42,)*3; mp.inputs['Location'].default_value = (.31, .18, 0); l.new(c.outputs['Object'], mp.inputs[0])
    d, r, nm = tex(n, a+'Diffuse.jpg'), tex(n, a+'Rough.jpg', True), tex(n, a+'nor_gl.jpg', True)
    for x in (d, r, nm): l.new(mp.outputs[0], x.inputs[0])
    hs = n.new('ShaderNodeHueSaturation'); hs.inputs['Value'].default_value = .55; hs.inputs['Saturation'].default_value = .8; hs.inputs['Hue'].default_value = .522; p.inputs['Specular IOR Level'].default_value = .22; l.new(d.outputs[0], hs.inputs['Color']); l.new(hs.outputs[0], p.inputs['Base Color'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs[3].default_value = .2; mr.inputs[4].default_value = .7; l.new(r.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], p.inputs['Roughness'])
    k = n.new('ShaderNodeNormalMap'); k.inputs['Strength'].default_value = .7; l.new(nm.outputs[0], k.inputs['Color']); l.new(k.outputs[0], p.inputs['Normal'])
    l.new(p.outputs[0], o.inputs[0]); return m
WOOD = 'dark_wood'

def set_mesh(name, v, f, mat, smooth_=True):
    ob = bpy.data.objects.get(name); old = ob.data if ob else None
    me = bpy.data.meshes.new(name); k = f.shape[1]; me.vertices.add(len(v)); me.vertices.foreach_set('co', np.asarray(v, 'f4').ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype('i4').ravel()); me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype='i4')); me.update(calc_edges=True)
    if smooth_: me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.materials.append(mat)
    if ob: ob.data = me; bpy.data.meshes.remove(old)
    else: ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    ob.hide_render = False; return ob

def lathe(r, z, seg=256):
    """Rotationskoerper aus Profil (r, z), Reihenfolge: Material liegt links der Laufrichtung."""
    n = len(r); a = np.linspace(0, 2*np.pi, seg, endpoint=False)
    v = np.stack([np.outer(np.cos(a), r), np.outer(np.sin(a), r), np.tile(z, (seg, 1))], 2).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(seg), np.arange(n-1), indexing='ij'); p = i*n+j; q = (i+1) % seg*n+j
    return v, np.stack([p, q, q+1, p+1], 2).reshape(-1, 4)

def arc(cx, cz, r, a0, a1, n=14):
    a = np.radians(np.linspace(a0, a1, n)); return cx+r*np.cos(a), cz+r*np.sin(a)

BASE, WALL = 10., 2.4                                             # Glasboden- und Wandstaerke in mm
def build_glass():
    ro = RI+WALL; w = WALL/2; e = 1e-3
    parts = [(np.array([e, ro-4]), np.array([-BASE+1.6, -BASE])),    # leicht gewoelbter Boden
             arc(ro-4, -BASE+4, 4, -90, 0), (np.linspace(ro, ro, 12), np.linspace(-BASE+6, RIM-w-1, 12)),
             arc(RI+w, RIM-w, w, 0, 180, 20), (np.full(14, RI), np.linspace(RIM-w-1, FIL+.5, 14)),
             arc(RI-FIL, FIL, FIL, 0, -90, 28), (np.linspace(RI-FIL-1, e, 10), np.zeros(10))]
    r = np.concatenate([p[0] for p in parts]); z = np.concatenate([p[1] for p in parts])
    v, f = lathe(r*MM, z*MM, 360); set_mesh('glas', v, f, M['glas'])

def build_table():
    x0, x1, y0, y1, zt, h = -70, 70, -60, 17, (-BASE-.05)*MM, 3.
    v = np.array([(x0, y0, zt), (x1, y0, zt), (x1, y1, zt), (x0, y1, zt), (x0, y0, zt-h), (x1, y0, zt-h), (x1, y1, zt-h), (x0, y1, zt-h)])
    f = np.array([(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 4, 5, 1), (1, 5, 6, 2), (0, 3, 7, 4)])
    set_mesh('tisch', v, f, M['holz'], False)

NOZ = SURF+(V0*V0/(2*9.81))*1e3+6                                  # Hoehe der Rohrmuendung in mm
def build_pipe():
    ri, ro, L = 2.15, 2.75, 90
    r = np.concatenate([[ri]*2, arc(ri+.3, .3, .3, 180, 270, 8)[0], arc(ro-.3, .3, .3, -90, 0, 8)[0], [ro]*2])
    z = np.concatenate([[L, .6], arc(ri+.3, .3, .3, 180, 270, 8)[1], arc(ro-.3, .3, .3, -90, 0, 8)[1], [.6, L]])
    v, f = lathe(r*MM, z*MM, 128); v += np.array([OFF[0], OFF[1], NOZ])*MM; set_mesh('rohr', v, f, M['kupfer'])

def drop_bodies(t):
    i = int(np.argmin(np.abs(AB['t']-t))); return [(int(AB['body'][k]), bool(AB['pin'][k]), AB['z'][k]*1e3, AB['r'][k]*1e3) for k in np.where(AB['frame'] == i)[0]]

def hide(prefix):
    for o in bpy.data.objects:
        if o.name.startswith(prefix): o.hide_render = True

def put_drops(t, only_main=False, center=None):
    """Tropfenkoerper aus der Abriss-Simulation; center: Schwerpunkt des Haupttropfens hierhin setzen (mm)."""
    hide('tropfen'); bs = drop_bodies(t); shift = np.array([OFF[0], OFF[1], NOZ])
    vol = [np.trapezoid(r*r, z)*(not pin) for _, pin, z, r in bs]; k0 = int(np.argmax(vol))
    zc = np.trapezoid(bs[k0][3]**2*bs[k0][2], bs[k0][2])/max(vol[k0], 1e-9)
    if center is not None: shift = np.array([center[0], center[1], center[2]+zc])
    for k, (bid, pin, z, r) in enumerate(bs):
        if only_main and k != k0: continue
        if pin: z = np.concatenate([[-3.], z]); r = np.concatenate([[2.2], [2.2], r[1:]])
        v, f = lathe(np.maximum(r, 1e-4)[::-1]*MM, -z[::-1]*MM, 160); v += shift*MM; set_mesh(f'tropfen{k}', v, f, M['wasser'])
    return zc

def put_water(t):
    ks = MESHES; k = ks[int(np.argmin(np.abs(ks*META['dt_dump']-t)))]
    d = np.load(f'{A.daten}/{A.netze}/m{k:05d}.npz'); set_mesh('wasser', d['v']*MM, d['f'], M['wasser'])

M = dict(wasser=dielectric('wasser', 1.333), glas=dielectric('glas', 1.5, density=.035), kupfer=copper(), holz=wood())
MESHES = np.array(sorted(int(f[1:6]) for f in os.listdir(f'{A.daten}/{A.netze}') if f.startswith('m0')))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.sensor_width = 36; cam.data.clip_start = .01; cam.data.clip_end = 1000; cam.data.dof.use_dof = True; cam.data.dof.aperture_blades = 0

def camera(pos, look, lens, focus=None, f=4., roll=0):
    p, q = Vector(pos)*MM, Vector(look)*MM; d = q-p; cam.location = p; e = d.to_track_quat('-Z', 'Y'); cam.rotation_euler = e.to_euler()
    cam.data.lens = lens; cam.data.dof.focus_distance = (Vector(focus)*MM-p).dot(d.normalized()) if focus is not None else d.length
    # Blenderlinse rechnet Blende relativ zu Metern; Szene ist 100x vergroessert -> Blende als Oeffnungsradius vorgeben
    cam.data.dof.aperture_fstop = f

def orbit(c, dist, az, el):
    a, e = math.radians(az), math.radians(el); return (c[0]+dist*math.sin(a)*math.cos(e), c[1]-dist*math.cos(a)*math.cos(e), c[2]+dist*math.sin(e))

def setup(shot, frame):
    s = frame/FPS; D = DUR[shot]; u = s/D; t = T(shot, s); O = OFF
    if shot == 'haengen':
        put_drops(t); hide('wasser'); hide('glas'); hide('tisch')
        c = (O[0], O[1], NOZ-lerp(4.4, 5.6, smooth(u))); camera(orbit(c, lerp(78, 66, smooth(u)), lerp(-7, -2, u), -1.5), c, 100, (O[0], O[1], c[2]), FST[shot])
    elif shot == 'fall':
        z = max(SURF+TOUCH_GAP*1e3+2.55, SURF+2.55+(V0*V0/(2*9.81)-.5*9.81*t*t)*1e3)
        put_drops(TP+t, True, (O[0], O[1], z)); put_water(0) if False else None
        still_water()
        c = (O[0], O[1], z); el = lerp(85.5, 66, smooth(u)**2); az = lerp(-40, -8, smooth(u)); d = lerp(33, 46, smooth(u))
        p = orbit(c, d, az, el); a = math.radians(az); q = lerp(1.6, 3.0, smooth(u))     # Blick etwas unterhalb des Tropfens
        camera(p, (c[0]+q*math.sin(a)*.6, c[1]-q*math.cos(a)*.6, c[2]), 33, c, FST[shot])
    elif shot == 'krone':
        put_water(t) if t >= 0 else put_water(0); c = (O[0]*.7, O[1]*.7, SURF+lerp(1.6, 3.6, smooth(u*1.8)))
        camera(orbit(c, lerp(128, 112, smooth(u)), lerp(-8, 9, u), lerp(27, 22, smooth(u))), c, 80, (O[0], O[1]-4, SURF+3), FST[shot])
    elif shot == 'unterwasser':
        put_water(t); c = (O[0], O[1], SURF-lerp(4.6, 5.6, u)); a = math.radians(lerp(-20, 12, smooth(u)))
        p = (O[0]+23.5*math.sin(a), O[1]-23.5*math.cos(a), lerp(6.5, 9.5, smooth(u))); camera(p, c, 17, (O[0], O[1]-5, SURF-6), FST[shot])
    elif shot == 'strahl':
        put_water(t); c = (O[0]*.8, O[1]*.8, lerp(27, 45, smooth(u*1.8+.08)))
        camera(orbit(c, lerp(168, 228, smooth(u*1.4)), lerp(5, -7, smooth(u)), lerp(21, 13, smooth(u))), c, 72, (O[0], O[1], SURF+5), FST[shot])
    elif shot == 'still':
        put_water(t); c = (0, 0, lerp(28.5, 26, smooth(u)))
        camera(orbit(c, lerp(440, 460, smooth(u)), lerp(-14, -5, smooth(u)), lerp(13, 10.5, smooth(u))), c, 80, (0, -20, 26), FST[shot])
    for o in bpy.data.objects:
        if o.name.startswith('tropfen') and shot not in ('haengen', 'fall'): o.hide_render = True
FST = dict(haengen=.16, fall=.3, krone=.17, unterwasser=.4, strahl=.12, still=.09)

def still_water():
    """Ruhende Wasseroberflaeche mit Meniskus (vor dem Aufprall)."""
    if bpy.data.objects.get('wasser'): return
    o = .12; r = np.concatenate([np.linspace(1e-3, RI-8, 12), np.linspace(RI-7.5, RI+o, 24)]); z = SURF+1.15*np.exp(-np.maximum(RI-r, 0)/1.7)
    ar, az = arc(RI-FIL, FIL, FIL+o, -90, 0, 24)
    R = np.concatenate([[1e-3], ar, np.full(6, RI+o), r[::-1]]); Z = np.concatenate([[-o], az, np.linspace(FIL+1, SURF, 6), z[::-1]])
    v, f = lathe(R*MM, Z*MM, 256); set_mesh('wasser', v, f, M['wasser'])

world(); build_glass(); build_table(); build_pipe()
n = round(DUR[A.shot]*FPS); q = [int(x) if x else None for x in A.frames.split(':')]
rng = [q[0]] if len(q) == 1 else range(q[0] or 0, min(n, q[1] if q[1] is not None else n), q[2] if len(q) > 2 else 1)
os.makedirs(A.aus, exist_ok=True)
for i in rng:
    fn = os.path.abspath(f'{A.aus}/{A.shot}_{i:04d}.png')
    if os.path.exists(fn): continue
    t0 = time.time(); setup(A.shot, i); cy.seed = i; sc.render.filepath = fn[:-4]+'.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(fn[:-4]+'.tmp.png', fn)
    print(f'BILD {A.shot} {i}: {time.time()-t0:.1f} s', flush=True)
