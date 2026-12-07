"""Webhafen-Logo als hyperrealistische Makro-Aufnahme (Blender/Cycles, 1 BU = 1 mm).

Aufruf:  python render_logo.py --shot lockup|mark --res 960x540 --samples 64 --out bild.png
"""
import argparse, json, math, os, random, sys
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix
import shapely
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from svg.path import parse_path, Move, Line, QuadraticBezier, CubicBezier, Arc, Close

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('--shot', default='lockup')
ap.add_argument('--res', default='960x540')
ap.add_argument('--samples', type=int, default=64)
ap.add_argument('--out', default=os.path.join(HERE, 'out.png'))
ap.add_argument('--threads', type=int, default=0)
ap.add_argument('--seed', type=int, default=7)
ap.add_argument('--blend', default='')
ap.add_argument('--border', default='')
ap.add_argument('--fmt', default='square')  # square | wide (Querformat) | card (Visitenkarte 89x59 mm) | phone (Hochformat)
ap.add_argument('--nologo', action='store_true')  # leere Hafenszene (z. B. Kartenrueckseite)
ap.add_argument('--transparent', action='store_true')  # nur das Logo, Hintergrund transparent (freigestellt)
ap.add_argument('--nodof', action='store_true')        # keine Tiefenunschaerfe -> alles gestochen scharf
ap.add_argument('--nodrops', action='store_true')      # ohne Wassertropfen
ap.add_argument('--field', type=float, default=0)    # Bildbreite in der Schaerfeebene (mm) ueberschreiben -> Logogroesse
ap.add_argument('--fstop', type=float, default=0)    # Blende ueberschreiben (groesser = Logo sicher scharf)
ap.add_argument('--shifty', type=float, default=0)   # Objektiv-Shift vertikal (Anteil der Bildbreite), verschiebt Logo ohne Perspektivwechsel
ap.add_argument('--bbox', default='')                # JSON: Umriss des Logos im Bild (0..1, von oben links)
ap.add_argument('--mask', action='store_true')        # Schwarz-Weiss-Maske: nur die sichtbare Logo-Silhouette (fuer Lackform)
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
RX, RY = map(int, args.res.split('x'))
rng = random.Random(args.seed)
nrng = np.random.default_rng(args.seed)

PATHS = json.load(open(os.path.join(HERE, 'logo_paths.json')))
import re as _re
# Innenform der beiden "e": kleine Selbstueberschneidung am Querbalken (Font-Export) glaetten
PATHS['wm'] = _re.sub(r'M([\d.]+) -307\.6 [\d.]+ -321\.18H[\d.]+L([\d.]+) -307\.15Q',
                      lambda m: f'M{m.group(1)} -321.18H{m.group(2)}Q', PATHS['wm'])
PATHS['wm'] = _re.sub(r'Q([\d.]+) -351\.97 ([\d.]+) -307\.6Z', lambda m: f'Q{m.group(1)} -351.97 {m.group(2)} -321.18Z', PATHS['wm'])
assert PATHS['wm'].count('-307.6') == 0, 'e-Korrektur fehlgeschlagen'


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 0.001  # 1 BU = 1 mm -> physikalisch korrekte Tiefenschaerfe


def srgb(h, s=1.0):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (lin[0] * s, lin[1] * s, lin[2] * s, 1.0)

# Markenfarben (web-hafen.de, Stand Nov. 2026)
BLAU, LICHT, NACHT, GOLD = '#0B4AA0', '#6F9BE0', '#071220', '#FFC24A'

# ---------------------------------------------------------------- Geometrie
# Masse aus Maiks Logo-Datei (1080 x 1080 px) gemessen: Bildmarke ueber Wortmarke, zentriert.
P = 0.09                   # mm pro Pixel der Vorlage -> Wortmarke ca. 60 mm breit
BASE = 769.2               # Grundlinie der Wortmarke (px)
LIFT = 3.0                 # Logo schwebt 3 mm ueber dem Wasser


def map_wm(p):
    return ((203.5 + p.real * 0.14568 - 540) * P, (-p.imag * 0.14568) * P + LIFT)


def map_mk(p):
    return ((325.9 + p.real * 6.74 - 540) * P, (BASE - (259.8 + p.imag * 6.74)) * P + LIFT)


def subpaths(d):
    out, cur = [], []
    for seg in parse_path(d):
        if isinstance(seg, Move):
            if cur:
                out.append(cur)
            cur = []
        else:
            cur.append(seg)
    if cur:
        out.append(cur)
    return out


def seg_cubic(seg):
    if isinstance(seg, CubicBezier):
        return seg.start, seg.control1, seg.control2, seg.end
    if isinstance(seg, QuadraticBezier):
        p0, q, p2 = seg.start, seg.control, seg.end
        return p0, p0 + 2 / 3 * (q - p0), p2 + 2 / 3 * (q - p2), p2
    p0, p3 = seg.start, seg.end
    return p0, p0 + (p3 - p0) / 3, p0 + 2 * (p3 - p0) / 3, p3


def build_shape(name, d, mapper, extrude, bevel, res=12, split=False):
    if split:
        obs, polys = [], []
        for i, dd in enumerate('M' + part for part in d.split('M') if part.strip()):
            o, p = build_shape(f'{name}{i}', dd, mapper, extrude + 0.006 * (i % 3), bevel, res)
            obs.append(o); polys += p
        return obs, polys
    """SVG-Pfad -> extrudierte, gefaste Kurve -> Mesh-Objekt. Liefert auch Polygone fuer Tropfen."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.resolution_u = res
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 5
    cu.offset = -bevel
    polys = []
    for sp in subpaths(d):
        segs = [s for s in sp if not (isinstance(s, (Line, Close)) and abs(s.end - s.start) < 1e-9)]
        if any(isinstance(s, Arc) for s in segs):  # Punkt -> Kreis
            pts = [s.point(t) for s in segs for t in np.linspace(0, 1, 16)]
            c = sum(pts) / len(pts)
            r = abs(pts[0] - c)
            k = 0.5523 * r
            spl = cu.splines.new('BEZIER')
            spl.bezier_points.add(3)
            dirs = [1, 1j, -1, -1j]
            for bp, dv in zip(spl.bezier_points, dirs):
                p = c + r * dv
                t = dv * 1j
                for attr, q in (('co', p), ('handle_left', p - k * t), ('handle_right', p + k * t)):
                    x, y = mapper(q)
                    setattr(bp, attr, (x, y, 0))
                bp.handle_left_type = bp.handle_right_type = 'FREE'
            spl.use_cyclic_u = True
            polys.append(np.array([mapper(c + r * np.exp(1j * a)) for a in np.linspace(0, 2 * np.pi, 48, endpoint=False)]))
            continue
        cubics = [seg_cubic(s) for s in segs]
        if abs(cubics[-1][3] - cubics[0][0]) > 1e-6:
            p = cubics[-1][3]; q = cubics[0][0]
            cubics.append((p, p + (q - p) / 3, p + 2 * (q - p) / 3, q))
        n = len(cubics)
        spl = cu.splines.new('BEZIER')
        spl.bezier_points.add(n - 1)
        for i, (p0, c1, c2, p3) in enumerate(cubics):
            bp = spl.bezier_points[i]
            prev = cubics[i - 1]
            for attr, q in (('co', p0), ('handle_right', c1), ('handle_left', prev[2])):
                x, y = mapper(q)
                setattr(bp, attr, (x, y, 0))
            bp.handle_left_type = bp.handle_right_type = 'FREE'
        spl.use_cyclic_u = True
        poly = []
        for s in segs:
            m = 2 if isinstance(s, (Line, Close)) else 10
            poly += [mapper(s.point(t)) for t in np.linspace(0, 1, m, endpoint=False)]
        polys.append(np.array(poly))
    tmp = bpy.data.objects.new(name + '_crv', cu)
    scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(32))
    ob = bpy.data.objects.new(name, me)
    ob.rotation_euler = (math.radians(90), 0, 0)
    scene.collection.objects.link(ob)
    return ob, polys


def build_poly(name, geom, extrude, bevel):
    """Shapely-(Multi)Polygon -> extrudierte, gefaste Kurve aus einem Stueck."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 5
    cu.offset = -bevel
    polys = list(geom.geoms) if hasattr(geom, 'geoms') else [geom]
    for pg in polys:
        for ring in [pg.exterior] + list(pg.interiors):
            c = np.array(ring.coords)[:-1]
            spl = cu.splines.new('POLY')
            spl.points.add(len(c) - 1)
            for p, (x, y) in zip(spl.points, c):
                p.co = (x, y, 0, 1)
            spl.use_cyclic_u = True
    tmp = bpy.data.objects.new(name + '_crv', cu)
    scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(32))
    ob = bpy.data.objects.new(name, me)
    ob.rotation_euler = (math.radians(90), 0, 0)
    scene.collection.objects.link(ob)
    return ob


def sample_path_polys(d, mapper, per_curve=24):
    out = []
    for sp in subpaths(d):
        pts = []
        for seg in sp:
            if isinstance(seg, Arc):
                m = 48
            elif isinstance(seg, (Line, Close)):
                m = 1
            else:
                m = per_curve
            pts += [mapper(seg.point(t)) for t in np.linspace(0, 1, m, endpoint=False)]
        out.append(Polygon(pts).buffer(0))
    return out


def resample(pts, n):
    seg = np.hypot(*np.diff(pts, axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)]) / seg.sum()
    t = np.linspace(0, 1, n)
    return np.column_stack([np.interp(t, s, pts[:, 0]), np.interp(t, s, pts[:, 1])])


def wave_loft(name, d, mapper, depth_k, depth_max, scale=1.0, n=360, ring=56):
    """Glas-Tilde: Querschnitt-Ellipsen zwischen Unter- und Oberkante -> Silhouette = Originalkontur."""
    pts = [complex(*map(float, xy.split())) for xy in d.replace('M', '').replace('Z', '').split('L')]
    k = int(np.argmin([abs(p - complex(42.18, 25.18)) for p in pts]))
    A = np.array([mapper(p) for p in pts[:k + 1]])
    B = np.array([mapper(p) for p in pts[k + 1:]])[::-1]
    A, B = resample(A, n), resample(B, n)
    C = (A + B) / 2
    U = (A - B) / 2 * scale
    w = np.hypot(U[:, 0], U[:, 1])
    t = np.linspace(0, 1, n)
    taper = np.clip(np.minimum(t, 1 - t) / 0.06, 0, 1) ** 0.5
    D = np.minimum(w * depth_k, depth_max) * np.maximum(taper, 0.15)
    bm = bmesh.new()
    rings = []
    for i in range(n):
        rv = []
        for j in range(ring):
            ph = 2 * math.pi * j / ring
            x = C[i, 0] + math.cos(ph) * U[i, 0]
            y = C[i, 1] + math.cos(ph) * U[i, 1]
            rv.append(bm.verts.new((x, y, math.sin(ph) * D[i])))
        rings.append(rv)
    for i in range(n - 1):
        for j in range(ring):
            a, b = rings[i][j], rings[i][(j + 1) % ring]
            c, e = rings[i + 1][(j + 1) % ring], rings[i + 1][j]
            bm.faces.new((a, b, c, e))
    for idx, sgn in ((0, -1), (n - 1, 1)):  # abgerundete Enden
        tg = C[min(idx + 1, n - 1)] - C[max(idx - 1, 0)]
        tg = tg / (np.hypot(*tg) + 1e-9) * sgn
        tip = bm.verts.new((C[idx, 0] + tg[0] * w[idx] * 0.8, C[idx, 1] + tg[1] * w[idx] * 0.8, 0))
        for j in range(ring):
            f = (rings[idx][j], rings[idx][(j + 1) % ring], tip)
            bm.faces.new(f if sgn > 0 else f[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    ob.rotation_euler = (math.radians(90), 0, 0)
    scene.collection.objects.link(ob)
    ob['loft'] = True
    LOFTS[name] = (C, U, D)
    return ob


LOFTS = {}


def inside(pts, polys, union=False):
    if len(pts) > 3000:
        res = [inside(pts[i:i + 3000], polys, union) for i in range(0, len(pts), 3000)]
        return np.concatenate([r[0] for r in res]), np.concatenate([r[1] for r in res])
    """Even-odd (oder Vereinigung) Punkt-in-Form + Abstand zur Kontur."""
    x, y = pts[:, 0][:, None], pts[:, 1][:, None]
    cnt = np.zeros(len(pts), int)
    anyin = np.zeros(len(pts), bool)
    dmin = np.full(len(pts), 1e9)
    for P in polys:
        a = P; b = np.roll(P, -1, axis=0)
        ax, ay, bx, by = a[:, 0][None], a[:, 1][None], b[:, 0][None], b[:, 1][None]
        cond = ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / (by - ay + 1e-12) + ax)
        cnt += cond.sum(1)
        anyin |= (cond.sum(1) % 2 == 1)
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1)
        d = np.hypot(x - (ax + t * dx), y - (ay + t * dy)).min(1)
        dmin = np.minimum(dmin, d)
    return (anyin if union else (cnt % 2 == 1)), dmin


# ---------------------------------------------------------------- Materialien
def principled(name, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return m, nt, b


def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        if k.startswith('_'):
            setattr(n, k[1:], v)
        else:
            n.inputs[k].default_value = v
    return n


def porcelain_mat():
    """Hochglanz-Porzellan/Lack in Weiss: liest sich wie das weisse Logo, mit Glanzreflexen."""
    m, nt, b = principled('Porzellan', **{'Base Color': (0.78, 0.8, 0.83, 1), 'Roughness': 0.25,
                                         'Subsurface Weight': 0.12, 'Subsurface Scale': 0.15,
                                         'Coat Weight': 1.0, 'Coat Roughness': 0.025, 'Coat IOR': 1.5})
    tc = nt.nodes.new('ShaderNodeTexCoord')
    # leichte "Orangenhaut" der Glasur
    nz = node(nt, 'ShaderNodeTexNoise', Scale=3.0, Detail=4.0, Roughness=0.5)
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    bump = node(nt, 'ShaderNodeBump', Strength=0.05, Distance=0.004)
    nt.links.new(nz.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Coat Normal'])
    # feine Koernung der Keramik (sichtbar im Makro)
    nz3 = node(nt, 'ShaderNodeTexNoise', Scale=14.0, Detail=8.0, Roughness=0.65)
    nt.links.new(tc.outputs['Object'], nz3.inputs['Vector'])
    bump2 = node(nt, 'ShaderNodeBump', Strength=0.12, Distance=0.003)
    nt.links.new(nz3.outputs['Fac'], bump2.inputs['Height'])
    nt.links.new(bump2.outputs['Normal'], b.inputs['Normal'])
    # vereinzelte Glasur-Poren / Staubpunkte
    vor = node(nt, 'ShaderNodeTexVoronoi', Scale=9.0)
    nt.links.new(tc.outputs['Object'], vor.inputs['Vector'])
    mrp = node(nt, 'ShaderNodeMapRange', **{'From Min': 0.0, 'From Max': 0.035, 'To Min': 0.55, 'To Max': 1.0})
    nt.links.new(vor.outputs['Distance'], mrp.inputs['Value'])
    tint = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='MULTIPLY', Factor=1.0)
    tint.inputs[6].default_value = (0.78, 0.8, 0.83, 1)
    nt.links.new(mrp.outputs['Result'], tint.inputs[7])
    nt.links.new(tint.outputs[2], b.inputs['Base Color'])
    # Mikro-Kratzer / Staub in der Klarlackschicht
    nz2 = node(nt, 'ShaderNodeTexNoise', Scale=0.6, Detail=10.0, Roughness=0.7)
    nt.links.new(tc.outputs['Object'], nz2.inputs['Vector'])
    mr = node(nt, 'ShaderNodeMapRange', **{'From Min': 0.4, 'From Max': 0.7, 'To Min': 0.012, 'To Max': 0.07})
    nt.links.new(nz2.outputs['Fac'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], b.inputs['Coat Roughness'])
    return m


def glass_mat():
    m, nt, b = principled('Glaswelle', **{'Base Color': srgb('#B8CEFF'), 'Roughness': 0.0,
                                         'IOR': 1.52, 'Transmission Weight': 1.0,
                                         'Transmission Dispersion Scale': 0.4})
    out = nt.nodes['Material Output']
    em = node(nt, 'ShaderNodeEmission', Color=srgb(GLASS_EMIT), Strength=GLASS_GLOW)
    ab = node(nt, 'ShaderNodeVolumeAbsorption', Color=srgb('#3D6FF2'), Density=0.5)
    add = nt.nodes.new('ShaderNodeAddShader')
    nt.links.new(em.outputs[0], add.inputs[0])
    nt.links.new(ab.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs['Volume'])
    return m


def water_mat():
    m, nt, b = principled('Tropfen', **{'Base Color': (1, 1, 1, 1), 'Roughness': 0.0, 'IOR': 1.333,
                                       'Transmission Weight': 1.0})
    # Schattenstrahlen durchlassen -> Untergrund unter dem Tropfen bleibt hell (sonst graue Flecken)
    lp = nt.nodes.new('ShaderNodeLightPath')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    out = nt.nodes['Material Output']
    k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = DROP_SHADOW_PASS
    nt.links.new(lp.outputs['Is Shadow Ray'], k.inputs[0])
    nt.links.new(k.outputs[0], mx.inputs['Fac'])
    nt.links.new(b.outputs[0], mx.inputs[1])
    nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m


def sea_mat():
    """Naechtliches Hafenwasser: tiefes Blau, spiegelnd, feine Kraeuselwellen -> Seidenlinien."""
    m, nt, b = principled('Hafenwasser', **{'Base Color': srgb('#03101F'), 'Roughness': 0.012,
                                           'IOR': 1.333, 'Specular IOR Level': 0.5})
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = node(nt, 'ShaderNodeMapping')
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    # lange, leicht geschwungene Wellenzuege quer zum Blick
    w1 = node(nt, 'ShaderNodeTexWave', Scale=WAVE_SCALE, Distortion=5.5, Detail=3.0, **{'Detail Scale': 0.6, 'Detail Roughness': 0.5},
              _wave_type='BANDS', _bands_direction='Y', _wave_profile='SIN')
    nt.links.new(mp.outputs['Vector'], w1.inputs['Vector'])
    w2 = node(nt, 'ShaderNodeTexWave', Scale=WAVE_SCALE * 2.7, Distortion=9.0, Detail=2.0,
              _wave_type='BANDS', _bands_direction='Y', _wave_profile='SIN')
    nt.links.new(mp.outputs['Vector'], w2.inputs['Vector'])
    nz = node(nt, 'ShaderNodeTexNoise', Scale=0.08, Detail=6.0, Roughness=0.55)
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    mix = node(nt, 'ShaderNodeMath', _operation='MULTIPLY_ADD', **{})
    mix.inputs[1].default_value = 0.35
    nt.links.new(w2.outputs['Fac'], mix.inputs[0])
    nt.links.new(w1.outputs['Fac'], mix.inputs[2])
    add = node(nt, 'ShaderNodeMath', _operation='MULTIPLY_ADD')
    add.inputs[1].default_value = 0.25
    nt.links.new(nz.outputs['Fac'], add.inputs[0])
    nt.links.new(mix.outputs[0], add.inputs[2])
    bump = node(nt, 'ShaderNodeBump', Strength=1.0, Distance=WAVE_BUMP)
    nt.links.new(add.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def emit_mat(name, col, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = col
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m



WAVE_SCALE, WAVE_BUMP = 0.012, 0.35
KEY, FILL, RIM, KICK, GLOW, BOKEH_N, FSTOP = 3.0e5, 1.2e5, 1.6e6, 1.8e6, 0.35, 7, 13
# Bildausschnitt: Sensorhoehe folgt dem Seitenverhaeltnis, Horizont-Lage als Anteil von oben
SENSOR_H = 36 * RY / RX
if args.fmt == 'wide':
    HORIZON, FIELD_W, FSTOP, GLOW_ELEV = 0.20, 164.0, 10.0, 0.036   # Logo ~45 % der Bildhoehe
elif args.fmt == 'card':
    HORIZON, FIELD_W, FSTOP, GLOW_ELEV = 0.19, 120.0, 10.0, 0.036   # Wortmarke ~50 % der Kartenbreite
elif args.fmt == 'phone':
    HORIZON, FIELD_W, FSTOP, GLOW_ELEV = 0.41, 141.0, 16.0, 0.036   # Hochformat (Handy-Rueckseite): Logo ~31 mm, passt in den MagSafe-Ring
else:
    HORIZON, FIELD_W, GLOW_ELEV = 240 / 1080, 1080 * P, 0.035
if args.field:
    FIELD_W = args.field
if args.fstop:
    FSTOP = args.fstop
CORE = 11.0
SPARK = 2.2e4
DROP_SHADOW_PASS = 0.72
BEV_WM, BEV_BF, BEV_WF, TILT, YAW = 0.36, 0.24, 0.22, 0.5, -7.0
if args.fmt == 'phone':
    TILT = 1.0                 # Logo genau senkrecht zur Blickachse -> von oben bis unten in der Schaerfeebene
GLASS_EMIT, GLASS_GLOW = '#2F66FF', 0.25
M_WHITE, M_GLASS, M_WATER, M_SEA = porcelain_mat(), glass_mat(), water_mat(), sea_mat()
M_CORE = emit_mat('Leuchtkern', srgb('#7FA8FF'), CORE)

# ---------------------------------------------------------------- Logo bauen
EX = 1.4
logo = bpy.data.collections.new('Logo')
scene.collection.children.link(logo)
wm, wm_polys = build_shape('Wortmarke', PATHS['wm'], map_wm, EX, BEV_WM)
_parts = sample_path_polys(PATHS['bf'], map_mk)
BF_L, BF_R = unary_union(_parts[:3]), unary_union(_parts[3:])
bfs = [build_poly('KlammerLinks', BF_L, EX, BEV_BF), build_poly('KlammerRechts', BF_R, EX, BEV_BF)]
import functools
WM_GEOM = functools.reduce(lambda a, b: a.symmetric_difference(b), sample_path_polys(PATHS['wm'], map_wm))
wf = wave_loft('Welle', PATHS['wf'], map_mk, 0.9, 1.9)
core = wave_loft('WellenKern', PATHS['wf'], map_mk, 0.9, 1.9, scale=0.32)
LOGO_OBS = [wm, wf, core] + bfs
for ob in LOGO_OBS:
    ob.data.materials.append(M_GLASS if ob is wf else (M_CORE if ob is core else M_WHITE))
    scene.collection.objects.unlink(ob)
    logo.objects.link(ob)

# Kamera-Neigung: Horizont wie in der Vorlage bei ca. 22 % von oben
PITCH = math.atan((0.5 - HORIZON) * SENSOR_H / 100)
ZC = (BASE - 540) * P + LIFT          # Bildmitte (Hoehe) = Logomitte
rig = bpy.data.objects.new('LogoRig', None)
rig.location = (0, 0, ZC)
scene.collection.objects.link(rig)
for ob in LOGO_OBS:
    ob.parent = rig
    ob.location = (0, 0, -ZC)
rig.rotation_euler = (-PITCH * TILT, 0, math.radians(YAW))   # Logo steht senkrecht zur Blickachse -> alles im Fokus


# ---------------------------------------------------------------- Tropfen
def dome_template(seg, rings):
    """Offene Halbkugel (Basis z=0, Pol z=1) als numpy-Vorlage."""
    v = []
    for i in range(rings):
        lat = i / rings * math.pi / 2
        for j in range(seg):
            u = 2 * math.pi * j / seg
            v.append((math.cos(lat) * math.cos(u), math.cos(lat) * math.sin(u), math.sin(lat)))
    v.append((0, 0, 1))
    f = []
    for i in range(rings - 1):
        for j in range(seg):
            a_, b_ = i * seg + j, i * seg + (j + 1) % seg
            f.append((a_, b_, b_ + seg, a_ + seg))
    pole = rings * seg
    for j in range(seg):
        f.append(((rings - 1) * seg + j, (rings - 1) * seg + (j + 1) % seg, pole))
    return np.array(v, np.float64), f


TEMPL = {k: dome_template(*k) for k in ((28, 12), (16, 7), (10, 4))}


def droplet_mesh(name, items, parent=None):
    """items: (center, radius, height, 'Y-' = haftet auf Vorderseite | Vector = Flaechennormale)"""
    allv, allf, off = [], [], 0
    for c, r, h, kind in items:
        key = (28, 12) if r > 0.2 else ((16, 7) if r > 0.06 else (10, 4))
        tv, tf = TEMPL[key]
        v = tv.copy()
        if kind == 'Y-':
            v[:, 1] -= 0.18 * v[:, 2] * (1 - v[:, 1]) * 0.5   # Schwerkraft: leicht birnenfoermig
            M = Matrix.Translation(c) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Diagonal((r, r * 1.1, h, 1))
        else:
            M = Matrix.Translation(c) @ kind.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((r, r, h, 1))
        Mn = np.array(M)
        v = v @ Mn[:3, :3].T + Mn[:3, 3]
        allv.append(v)
        allf.extend([tuple(i + off for i in face) for face in tf])
        off += len(v)
    V = np.vstack(allv)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], allf)
    me.update()
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    if parent:
        ob.parent = parent
        ob.location = (0, 0, -ZC)
    ob.data.materials.append(M_WATER)
    if parent:
        scene.collection.objects.unlink(ob)
        logo.objects.link(ob)
    print('Tropfen-Mesh:', len(items), 'Tropfen,', len(V), 'Punkte')
    return ob

items = []


def scatter(geom, n_try, bev, rdist, front_y):
    """Tropfen auf ebener Vorderseite: Grossenverteilung ~ viele winzige, wenige grosse."""
    x0, z0, x1, z1 = geom.bounds
    px = nrng.uniform(x0, x1, n_try)
    pz = nrng.uniform(z0, z1, n_try)
    ok = shapely.contains_xy(geom, px, pz)
    px, pz = px[ok], pz[ok]
    dist = shapely.distance(geom.boundary, shapely.points(px, pz))
    taken = {}
    out = []
    for x, z, dd in zip(px, pz, dist):
        r = rdist()
        if dd < r + bev * 0.55 + 0.015:
            continue
        gx, gz = int(x / 1.2), int(z / 1.2)
        near = [q for a_ in (-1, 0, 1) for b_ in (-1, 0, 1) for q in taken.get((gx + a_, gz + b_), [])]
        if any((x - tx) ** 2 + (z - tz) ** 2 < (r + tr + 0.02) ** 2 for tx, tz, tr in near):
            continue
        taken.setdefault((gx, gz), []).append((x, z, r))
        out.append((Vector((x, front_y, z)), r, r * nrng.uniform(0.68, 0.88), 'Y-'))
    return out


def rdist():
    u = nrng.random()
    if u < 0.55:
        return nrng.uniform(0.02, 0.05)        # Kondens-Perlen
    if u < 0.90:
        return nrng.uniform(0.06, 0.16)
    return nrng.uniform(0.17, 0.42)            # einzelne grosse Tropfen


# Vorderflaeche liegt bei Extrusion + Fase
items += scatter(WM_GEOM, 9000, BEV_WM, rdist, -(EX + BEV_WM) - 0.002)
items += scatter(BF_L, 3400, BEV_BF, rdist, -(EX + BEV_BF) - 0.002)
items += scatter(BF_R, 3400, BEV_BF, rdist, -(EX + BEV_BF) - 0.002)
n_flat = len(items)

# Tropfen auf der gewoelbten Glaswelle (Vorderseite, entlang der Flaechennormalen)
C, U, D = LOFTS['Welle']
nW = len(C)
glass_items = []
for _ in range(260):
    i = int(nrng.uniform(0.08, 0.92) * nW)
    ph = math.pi / 2 + nrng.uniform(-1.1, 1.1)
    p = np.array([C[i, 0] + math.cos(ph) * U[i, 0], C[i, 1] + math.cos(ph) * U[i, 1], math.sin(ph) * D[i]])
    # Normale ueber Nachbarpunkte
    dp = np.array([C[i + 1, 0] - C[i - 1, 0], C[i + 1, 1] - C[i - 1, 1], 0.0])
    dq = np.array([-math.sin(ph) * U[i, 0], -math.sin(ph) * U[i, 1], math.cos(ph) * D[i]])
    nrm = np.cross(dq, dp)
    if nrm[2] < 0:
        nrm = -nrm
    nrm /= np.linalg.norm(nrm) + 1e-9
    r = rdist() * 0.8
    if r > 0.25:
        continue
    # lokale Kurvenkoordinate (x, y, z) -> Rig-Koordinate (x, -z, y)
    glass_items.append((Vector((p[0], -p[2], p[1])), r, r * 0.6, Vector((nrm[0], -nrm[2], nrm[1]))))
for c, r, h, n in glass_items:
    items.append((c, r, h, n))
print('Tropfen: Flaechen', n_flat, 'Glas', len(glass_items))
drops = droplet_mesh('TropfenLogo', items, parent=rig)
if args.nodrops:
    drops.hide_render = True

# ---------------------------------------------------------------- Wasser, Himmel, Licht
bpy.ops.mesh.primitive_plane_add(size=60000)
sea = bpy.context.active_object
sea.data.materials.append(M_SEA)

world = bpy.data.worlds.new('Nacht')
scene.world = world
world.use_nodes = True
wn = world.node_tree
bg = wn.nodes['Background']
tc = wn.nodes.new('ShaderNodeTexCoord')
sep = wn.nodes.new('ShaderNodeSeparateXYZ')
wn.links.new(tc.outputs['Generated'], sep.inputs[0])
ramp = wn.nodes.new('ShaderNodeValToRGB')
cr = ramp.color_ramp
cr.elements[0].position, cr.elements[0].color = 0.0, srgb('#1D3A6E')
cr.elements[1].position, cr.elements[1].color = 0.35, srgb('#071220')
e = cr.elements.new(0.08); e.color = srgb('#12295A')
wn.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
gdir = Vector((-0.045, 1.0, GLOW_ELEV)).normalized()
nrm = wn.nodes.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'
wn.links.new(tc.outputs['Generated'], nrm.inputs[0])
dot = wn.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
dot.inputs[1].default_value = gdir
wn.links.new(nrm.outputs[0], dot.inputs[0])
cl = wn.nodes.new('ShaderNodeMath'); cl.operation = 'MAXIMUM'; cl.inputs[1].default_value = 0.0
wn.links.new(dot.outputs['Value'], cl.inputs[0])
mixc = ramp.outputs['Color']
for expo, colr, k in ((1400.0, '#CFE0FF', GLOW), (90.0, '#6F9BE0', GLOW * 0.18), (10.0, '#2A57A0', GLOW * 0.06)):
    pw = wn.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = expo
    wn.links.new(cl.outputs[0], pw.inputs[0])
    ml = wn.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = k
    wn.links.new(pw.outputs[0], ml.inputs[0])
    sc = wn.nodes.new('ShaderNodeMix'); sc.data_type = 'RGBA'; sc.blend_type = 'ADD'
    sc.inputs['Factor'].default_value = 1.0
    wn.links.new(mixc, sc.inputs[6])
    cc = wn.nodes.new('ShaderNodeMix'); cc.data_type = 'RGBA'; cc.blend_type = 'MULTIPLY'
    cc.inputs['Factor'].default_value = 1.0
    cc.inputs[6].default_value = srgb(colr)
    wn.links.new(ml.outputs[0], cc.inputs[7])
    wn.links.new(cc.outputs[2], sc.inputs[7])
    mixc = sc.outputs[2]
wn.links.new(mixc, bg.inputs['Color'])
bg.inputs['Strength'].default_value = 1.0


def area(name, loc, target, size, size_y, power, col, spread=180):
    L = bpy.data.lights.new(name, 'AREA')
    L.shape = 'RECTANGLE'
    L.size, L.size_y = size, size_y
    L.energy = power
    L.color = col[:3]
    L.spread = math.radians(spread)
    ob = bpy.data.objects.new(name, L)
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(ob)
    ob.light_linking.receiver_collection = logo
    return ob


T = (0, 0, ZC)
area('Key', (-95, -105, 120), T, 70, 50, KEY, (0.95, 0.97, 1.0), 100)          # nahe Softbox oben links -> Verlauf
area('Fill', (150, -220, 10), T, 160, 160, FILL, srgb('#9DBBF2'), 120)          # kuehle Aufhellung
area('RimL', (-170, 190, 110), T, 160, 24, RIM, srgb('#A9C8FF'), 70)            # kuehle Kante hinten links
area('RimR', (175, 140, 45), T, 110, 24, KICK, srgb(GOLD), 70)                  # goldene Kante hinten rechts
area('Top', (0, 40, 260), T, 240, 40, RIM * 0.5, (1, 1, 1), 60)                 # Oberkanten
area('Funkeln', (-60, -200, 170), T, 30, 30, SPARK * 4, (1, 1, 1), 40)               # Glanzpunkte in Tropfen

# Grosses Licht am Horizont (Lichtschein oben in der Vorlage) + Hafenlichter
def glow(name, loc, r, col, strength):
    m = emit_mat(name, col, strength)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=32, ring_count=16, location=loc)
    o = bpy.context.active_object
    o.data.materials.append(m)
    o.visible_shadow = False
    return o

# Lichtschein knapp ueber dem Horizont, leicht links der Mitte (wie in der Vorlage)
cols = [srgb(GOLD), srgb(LICHT), srgb('#FFFFFF'), srgb('#FF9F45'), srgb('#9FC0FF')]
# (x-Anteil der Entfernung, Entfernung mm, Hoehe mm, Radius, Farbe, Staerke) - Bildwinkel +-0.18
HARBOUR = [(-0.165, 3200, 70, 7, GOLD, 9), (-0.125, 5200, 60, 8, LICHT, 7), (-0.145, 7000, 120, 10, '#FF9F45', 6),
           (0.155, 3800, 55, 6, '#FFFFFF', 5), (0.13, 6000, 90, 9, GOLD, 8), (0.095, 8000, 140, 10, LICHT, 5),
           (0.175, 4500, 40, 6, '#9FC0FF', 6), (-0.075, 9000, 60, 9, '#9FC0FF', 4)]
for i, (fx, d, z, r_, c_, st) in enumerate(HARBOUR):
    g_ = glow(f'Hafenlicht{i}', (fx * d, d, z), r_ * d / 2500, srgb(c_), st * 0.65)
    if args.transparent:
        g_.hide_render = True
if args.transparent:
    sea.visible_camera = False      # Wasser nur noch fuer Spiegelungen im Logo, nicht im Bild

# ---------------------------------------------------------------- Kamera
cam_d = bpy.data.cameras.new('Makro')
cam = bpy.data.objects.new('Makro', cam_d)
scene.collection.objects.link(cam)
scene.camera = cam
cam_d.sensor_width = 36
cam_d.sensor_fit = 'HORIZONTAL'
cam_d.lens = 100
cam_d.clip_start = 1
cam_d.clip_end = 100000
cam_d.dof.use_dof = True
cam_d.dof.aperture_blades = 9
cam_d.dof.aperture_ratio = 1.0
DIST = FIELD_W / 0.36                  # Bildbreite in der Schaerfeebene (mm)
target = Vector((0, -EX, ZC))
cam.location = target + Vector((0, -DIST * math.cos(PITCH), DIST * math.sin(PITCH)))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
focus = bpy.data.objects.new('Fokus', None)
focus.location = target
scene.collection.objects.link(focus)
cam_d.dof.focus_object = focus
# Cycles rechnet die Blende in Szeneneinheiten ohne scale_length -> umrechnen, damit f/FSTOP bei 1 BU = 1 mm stimmt
cam_d.dof.aperture_fstop = FSTOP * scene.unit_settings.scale_length
if args.nodof:
    cam_d.dof.use_dof = False
cam_d.shift_y = args.shifty
print('Kamera', tuple(round(v, 1) for v in cam.location), 'Abstand', round(DIST, 1))

if args.nologo:
    for ob in list(logo.objects):
        ob.hide_render = True

# ---------------------------------------------------------------- Render
r = scene.render
r.engine = 'CYCLES'
r.resolution_x, r.resolution_y, r.resolution_percentage = RX, RY, 100
r.image_settings.file_format = 'PNG'
r.image_settings.color_depth = '16'
if args.transparent:
    r.film_transparent = True
    scene.cycles.film_transparent_glass = True
    r.image_settings.color_mode = 'RGBA'
r.filepath = args.out
if args.border:
    r.use_border = True
    r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, args.border.split(','))
cy = scene.cycles
cy.device = 'CPU'
cy.samples = args.samples
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.006
cy.use_denoising = True
cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 24
cy.transmission_bounces = 20
cy.glossy_bounces = 10
cy.transparent_max_bounces = 16
cy.volume_bounces = 2
cy.caustics_reflective = True
cy.caustics_refractive = True
cy.blur_glossy = 0.4
cy.sample_clamp_indirect = 12
cy.seed = args.seed
if args.threads:
    r.threads_mode = 'FIXED'
    r.threads = args.threads
scene.view_settings.view_transform = 'AgX'
try:
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception as ex:
    print('look:', ex)
scene.view_settings.exposure = 0.0

if args.bbox:
    from bpy_extras.object_utils import world_to_camera_view
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys = [], []
    for ob in [wm, wf] + bfs:
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            p = world_to_camera_view(scene, cam, ev.matrix_world @ v.co)
            xs.append(p.x); ys.append(1 - p.y)
        ev.to_mesh_clear()
    bb = dict(x0=min(xs), x1=max(xs), y0=min(ys), y1=max(ys), res=[RX, RY])
    json.dump(bb, open(args.bbox, 'w'), indent=1)
    print('Logo-Umriss', {k: (round(v, 4) if isinstance(v, float) else v) for k, v in bb.items()})
if args.mask:
    # Maske fuer partiellen UV-Lack: Logo weiss, alles andere schwarz. Die Wasserflaeche bleibt als
    # schwarze Flaeche im Bild, damit verdeckte Teile des Logos auch in der Maske fehlen.
    m_w, m_b = emit_mat('MaskeWeiss', (1, 1, 1, 1), 1.0), emit_mat('MaskeSchwarz', (0, 0, 0, 1), 0.0)
    for ob in scene.objects:
        if ob in (wm, wf) or ob in bfs:
            ob.data.materials.clear(); ob.data.materials.append(m_w)
            ob.hide_render = False
        elif ob is sea:
            ob.data.materials.clear(); ob.data.materials.append(m_b)
        else:
            ob.hide_render = True          # Leuchtkern, Tropfen, Hafenlichter, Lampen
    bg.inputs['Strength'].default_value = 0.0
    cam_d.dof.use_dof = False              # Logo liegt in der Schaerfeebene; Maske = geometrische Kante
    cy.use_denoising = False
    cy.use_adaptive_sampling = False
    cy.max_bounces = 0
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    r.image_settings.color_mode = 'BW'
    r.image_settings.color_depth = '8'
    r.film_transparent = False
if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=args.blend)
bpy.ops.render.render(write_still=True)
print('fertig:', args.out)
