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
ap.add_argument('--netze', default='netze'); ap.add_argument('--schwelle', type=float, default=.02); ap.add_argument('--threads', type=int, default=0); ap.add_argument('--zeit', type=float); ap.add_argument('--min', type=int, default=4); ap.add_argument('--stufen', type=int, default=12); ap.add_argument('--filter', default='ACCURATE'); ap.add_argument('--guete', default='BALANCED')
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
DUR = dict(haengen=5.0, fall=2.6, krone=8.0, quer=3.6, unterwasser=4.0, auge=3.8, strahl=4.4, still=5.6)
def T(shot, s):
    return ramp(s, dict(
        haengen=[(0, .62), (1.0, .84), (2.1, TP-.030), (3.2, TP-.004), (4.0, TP+.004), (5.0, TP+.050)],
        fall=[(0, .10), (1.5, .235), (2.6, .3035)],            # Fallzeit seit Abriss
        krone=[(0, 0), (1.1, .0045), (2.4, .0125), (2.9, .0134), (3.0, .0134), (6.4, .0134), (6.5, .0134), (7.0, .0155), (8.0, .028)],
        quer=[(0, .0006), (1.3, .012), (3.6, .047)],
        unterwasser=[(0, .003), (1.5, .020), (4.0, .051)],
        auge=[(0, .059), (3.8, .0802)],
        strahl=[(0, .048), (4.4, .120)],
        still=[(0, .116), (5.6, .238)])[shot])

EXPO = dict(haengen=-.2, fall=.25, krone=.2, quer=-.05, unterwasser=0, auge=.25, strahl=.1, still=.1)
# ---------- Blender-Grundeinstellung ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'; cy.samples = A.spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = A.schwelle; cy.adaptive_min_samples = A.min
cy.use_denoising = True; cy.use_light_tree = False; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; cy.denoising_prefilter = A.filter; cy.denoising_quality = A.guete
cy.max_bounces = A.stufen; cy.transmission_bounces = A.stufen; cy.glossy_bounces = 5; cy.diffuse_bounces = 2; cy.transparent_max_bounces = 8
cy.caustics_reflective = True; cy.caustics_refractive = True; cy.blur_glossy = .3; cy.sample_clamp_indirect = 12; cy.sample_clamp_direct = 0
if A.threads: sc.render.threads_mode = 'FIXED'; sc.render.threads = A.threads
sc.render.resolution_x = A.breite; sc.render.resolution_y = int(round(A.breite/2.39/2))*2
sc.render.use_persistent_data = False
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = EXPO.get(A.shot, 0)
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.color_depth = '16'

def nodes(m):
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); return t, t.nodes, t.links
def tex(n, path, linear=False):
    i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.abspath(path)); i.interpolation = 'Cubic'
    if linear: i.image.colorspace_settings.name = 'Non-Color'
    return i

# ---------- Umgebung: Morgensonne ueber nebliger Wiese ----------
def world():
    px = np.load(f'{A.daten}/assets/meer.npy'); H, W = px.shape[:2]; az, el = np.load(f'{A.daten}/assets/sonne.npy')
    out = bpy.data.images.new('env', W, H, float_buffer=True); out.pixels.foreach_set(np.concatenate([px, np.ones((H, W, 1), 'f4')], 2).ravel()); out.update()
    la = bpy.data.lights.new('sonne', 'SUN'); la.energy = SONNE_STAERKE; la.color = (1., .97, .92); la.angle = math.radians(SONNE_WINKEL)
    so = bpy.data.objects.new('sonne', la); sc.collection.objects.link(so); hoch = el+math.radians(0 if A.shot == 'unterwasser' else 7)
    so.rotation_euler = Vector((math.cos(SONNE)*math.cos(hoch), math.sin(SONNE)*math.cos(hoch), math.sin(hoch))).to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); sc.world = w; t, n, l = nodes(w)
    e = n.new('ShaderNodeTexEnvironment'); e.image = out; m = n.new('ShaderNodeMapping'); c = n.new('ShaderNodeTexCoord')
    b = n.new('ShaderNodeBackground'); o = n.new('ShaderNodeOutputWorld')
    m.inputs['Rotation'].default_value = (0, 0, -az-SONNE)
    l.new(c.outputs['Generated'], m.inputs[0]); l.new(m.outputs[0], e.inputs[0]); l.new(e.outputs[0], b.inputs[0]); l.new(b.outputs[0], o.inputs[0])
    b.inputs[1].default_value = 1.; w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 2048

SONNE_STAERKE, SONNE_WINKEL = 13., 2.5
SONNE = math.radians(112)      # Himmelsrichtung der Sonne: hinter dem Motiv, leicht links

def dielectric(name, ior, color=(1, 1, 1, 1), density=0, tint=(.45, .90, 1, 1)):
    m = bpy.data.materials.new(name); t, n, l = nodes(m); g = n.new('ShaderNodeBsdfGlass'); o = n.new('ShaderNodeOutputMaterial')
    g.inputs['IOR'].default_value = ior; g.inputs['Roughness'].default_value = 0; g.inputs['Color'].default_value = color
    l.new(g.outputs[0], o.inputs[0])
    if density:
        v = n.new('ShaderNodeVolumeAbsorption'); v.inputs['Density'].default_value = density; v.inputs['Color'].default_value = tint; l.new(v.outputs[0], o.inputs[1])
    return m

def chrom():
    m = bpy.data.materials.new('chrom'); t, n, l = nodes(m); p = n.new('ShaderNodeBsdfPrincipled'); o = n.new('ShaderNodeOutputMaterial')
    p.inputs['Base Color'].default_value = (.80, .88, .93, 1); p.inputs['Metallic'].default_value = 1; p.inputs['Roughness'].default_value = .07; l.new(p.outputs[0], o.inputs[0]); return m

def boden():
    """Flaches tuerkises Wasser: Kaustik am Grund, darueber eine spiegelnde, leicht gewellte Oberflaeche."""
    px = np.load(f'{A.daten}/assets/grund.npy'); H, W = px.shape[:2]; g = bpy.data.images.new('grund', W, H, float_buffer=True)
    g.pixels.foreach_set(np.concatenate([px, np.ones((H, W, 1), 'f4')], 2).ravel()); g.update()
    m = bpy.data.materials.new('boden'); t, n, l = nodes(m); p = n.new('ShaderNodeBsdfPrincipled'); o = n.new('ShaderNodeOutputMaterial')
    c = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1/KACHEL,)*3; mp.inputs['Location'].default_value = (.37, .62, 0); l.new(c.outputs['Object'], mp.inputs[0])
    d = n.new('ShaderNodeTexImage'); d.image = g; d.interpolation = 'Cubic'; k = tex(n, f'{A.daten}/assets/grund_n.png', True)
    for x in (d, k): l.new(mp.outputs[0], x.inputs[0])
    nm = n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .22; l.new(k.outputs[0], nm.inputs['Color'])
    # Lichtfleck rund ums Glas, nach aussen faellt der Grund ins tiefe Nachtblau ab
    ge = n.new('ShaderNodeNewGeometry'); vl = n.new('ShaderNodeVectorMath'); vl.operation = 'LENGTH'; l.new(ge.outputs['Position'], vl.inputs[0])
    mr = n.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHERSTEP'; l.new(vl.outputs['Value'], mr.inputs['Value'])
    for i, x in enumerate(FLECK): mr.inputs[i+1].default_value = x
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(mr.outputs[0], mx.inputs['Factor']); a, b = [x for x in mx.inputs if x.type == 'RGBA']
    a.default_value = TIEFE; l.new(d.outputs[0], b); col = [x for x in mx.outputs if x.type == 'RGBA'][0]
    l.new(col, p.inputs['Base Color']); l.new(col, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = LEUCHTEN
    p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = 0
    p.inputs['Coat Weight'].default_value = 1; p.inputs['Coat Roughness'].default_value = .015; p.inputs['Coat IOR'].default_value = 1.333; l.new(nm.outputs[0], p.inputs['Coat Normal'])
    l.new(p.outputs[0], o.inputs[0]); return m
KACHEL, LEUCHTEN = 17., .30
FLECK = (2.5, 17., .85, 0.); TIEFE = (.0004, .010, .030, 1)       # Radius innen/aussen, Staerke innen/aussen; Farbe der Tiefe

def kantenlicht():
    """Zwei schmale Leuchtflaechen hinter dem Glas: zeichnen helle Kanten in Wasser und Glas."""
    for name, az, dist, z, br, ho, st, col in (('kante_l', 148, 17, 6.5, 2.2, 11, 260, (.55, .92, 1.)), ('kante_r', 40, 16, 6.0, 1.6, 10, 200, (1., .86, .66))):
        la = bpy.data.lights.new(name, 'AREA'); la.shape = 'RECTANGLE'; la.size = br; la.size_y = ho; la.energy = st*10; la.color = col
        o = bpy.data.objects.new(name, la); sc.collection.objects.link(o); a = math.radians(az); q = Vector((dist*math.cos(a), dist*math.sin(a), z))
        o.location = q; o.rotation_euler = (q-Vector((0, 0, 2.2))).to_track_quat('Z', 'Y').to_euler(); o.visible_camera = False; LICHTER.append((o, a, dist, z))
LICHTER = []; NASS = bpy.data.collections.new('nass')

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
    x0, x1, y0, y1, zt, h = -400, 400, -400, 400, (-BASE-.05)*MM, 3.
    v = np.array([(x0, y0, zt), (x1, y0, zt), (x1, y1, zt), (x0, y1, zt), (x0, y0, zt-h), (x1, y0, zt-h), (x1, y1, zt-h), (x0, y1, zt-h)])
    f = np.array([(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 4, 5, 1), (1, 5, 6, 2), (0, 3, 7, 4)])
    set_mesh('tisch', v, f, M['boden'], False)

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

M = dict(wasser=dielectric('wasser', 1.333, density=.20, tint=(.12, .86, .97, 1)), glas=dielectric('glas', 1.5, density=.06), kupfer=chrom(), boden=boden())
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
    s = frame/FPS; D = DUR[shot]; u = s/D; t = T(shot, s) if A.zeit is None else A.zeit; O = OFF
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
    elif shot == 'krone':                                          # mit eingefrorener Zeit: volle Kreisfahrt um die Krone
        put_water(t); fr = smooth(np.clip((s-2.75)/3.95, 0, 1)); az = lerp(-10, -4, min(1, s/2.75))+360*fr+lerp(0, 6, np.clip((s-6.7)/1.3, 0, 1))
        w = math.sin(math.pi*fr)**2; sc.view_settings.exposure = EXPO[shot]+.65*w; c = (O[0]*.8, O[1]*.8, SURF+lerp(1.6, 4.4, smooth(s/2.6))+1.0*w)
        camera(orbit(c, lerp(118, 106, smooth(s/3))+6*w, az, lerp(lerp(27, 24, smooth(s/3)), 25, w)), c, 80, (O[0], O[1], SURF+4) if w > .02 else (O[0], O[1]-4, SURF+3), FST[shot])
    elif shot == 'quer':                                           # auf Hoehe der Wasserlinie: Krone oben, Krater unten
        put_water(t); c = (O[0]*.6, O[1]*.6, SURF-lerp(2.2, 1.0, smooth(u)))
        camera(orbit(c, lerp(158, 142, smooth(u)), lerp(-16, -4, u), lerp(-2.5, -1.0, u)), c, 85, (O[0], O[1]-6, SURF), FST[shot])
    elif shot == 'auge':                                           # senkrecht von oben, die Tropfen steigen zur Kamera auf
        put_water(t); ts = [.034, .052, .056, .060, .064, .0682, .0722, .0762, .0802]      # Bahn der obersten Tropfenspitze (gemessen)
        zf = float(np.interp(t, ts, [0, 4.2, 11.5, 17.4, 21.8, 27.8, 32.9, 38.2, 42.8])); xf = float(np.interp(t, ts, [1.2, 1.2, 1.2, 1.4, 2.0, 2.7, 3.3, 3.95, 4.6]))
        d = lerp(66, 49.4, smooth(u)); cam.location = Vector((xf, -.6, SURF+d))*MM; cam.rotation_euler = (0, 0, math.radians(lerp(-30, 25, smooth(u)))); cam.data.lens = 45
        cam.data.dof.focus_distance = (d-zf)*MM; cam.data.dof.aperture_fstop = .045/(FST[shot]*(d-zf)*MM)   # Oeffnung waechst mit dem Abstand: Tiefe immer weich
    elif shot == 'unterwasser':
        put_water(t); c = (O[0], O[1], SURF-lerp(4.6, 5.6, u)); a = math.radians(lerp(-20, 12, smooth(u)))
        p = (O[0]+23.5*math.sin(a), O[1]-23.5*math.cos(a), lerp(6.5, 9.5, smooth(u))); camera(p, c, 17, (O[0], O[1]-5, SURF-6), FST[shot])
    elif shot == 'strahl':
        put_water(t); c = (O[0]*.8, O[1]*.8, lerp(27, 45, smooth(u*1.8+.08)))
        camera(orbit(c, lerp(168, 228, smooth(u*1.4)), lerp(5, -7, smooth(u)), lerp(21, 13, smooth(u))), c, 72, (O[0], O[1], SURF+5), FST[shot])
    elif shot == 'still':
        put_water(t); c = (0, 0, lerp(28.5, 26, smooth(u)))
        camera(orbit(c, lerp(440, 460, smooth(u)), lerp(-14, -5, smooth(u)), lerp(13, 10.5, smooth(u))), c, 80, (0, -20, 26), FST[shot])
    # Kantenlichter stehen immer hinter dem Motiv, von der Kamera aus gesehen; der Boden sieht sie nicht
    ca = math.atan2(cam.location.y, cam.location.x)
    for o, a, dist, z in LICHTER:
        a = a if shot in ('fall', 'auge') else a+ca+math.pi/2; q = Vector((dist*math.cos(a), dist*math.sin(a), z)); o.location = q; o.rotation_euler = (q-Vector((0, 0, 2.2))).to_track_quat('Z', 'Y').to_euler()
        o.light_linking.receiver_collection = NASS; o.hide_render = shot == 'unterwasser'
    for o in bpy.data.objects:
        if o.name.startswith(('wasser', 'glas', 'tropfen')) and o.name not in NASS.objects: NASS.objects.link(o)
    for o in bpy.data.objects:
        if o.name.startswith('tropfen') and shot not in ('haengen', 'fall'): o.hide_render = True
FST = dict(haengen=.40, fall=.50, krone=.65, quer=.75, unterwasser=1.0, auge=.13, strahl=.38, still=.30)

def still_water():
    """Ruhende Wasseroberflaeche mit Meniskus (vor dem Aufprall)."""
    if bpy.data.objects.get('wasser'): return
    o = .12; r = np.concatenate([np.linspace(1e-3, RI-8, 12), np.linspace(RI-7.5, RI+o, 24)]); z = SURF+1.15*np.exp(-np.maximum(RI-r, 0)/1.7)
    ar, az = arc(RI-FIL, FIL, FIL+o, -90, 0, 24)
    R = np.concatenate([[1e-3], ar, np.full(6, RI+o), r[::-1]]); Z = np.concatenate([[-o], az, np.linspace(FIL+1, SURF, 6), z[::-1]])
    v, f = lathe(R*MM, Z*MM, 256); set_mesh('wasser', v, f, M['wasser'])

world(); kantenlicht(); build_glass(); build_table(); build_pipe()
n = round(DUR[A.shot]*FPS); q = [int(x) if x else None for x in A.frames.split(':')]
rng = [q[0]] if len(q) == 1 else range(q[0] or 0, min(n, q[1] if q[1] is not None else n), q[2] if len(q) > 2 else 1)
os.makedirs(A.aus, exist_ok=True)
for i in rng:
    fn = os.path.abspath(f'{A.aus}/{A.shot}_{i:04d}.png')
    if os.path.exists(fn): continue
    t0 = time.time(); setup(A.shot, i); cy.seed = i; sc.render.filepath = fn[:-4]+'.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(fn[:-4]+'.tmp.png', fn)
    print(f'BILD {A.shot} {i}: {time.time()-t0:.1f} s', flush=True)
