# Makes Downtown's solid things in Blender: the boy's room behind the big window, and people who walk in the street. Everything is made
# here from scratch; nothing is downloaded. Run: <python with bpy> tools/blender/downtown.py <out folder> <what> [samples]
# what: room | walk:<who>:<frame of 16>
import bpy, sys, math, random, os, json
from mathutils import Vector, noise, Matrix
OUT, WHAT = sys.argv[1], sys.argv[2].split(':'); SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 64
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; pi = math.pi; mix = lambda a, b, k: a+(b-a)*k
def smooth(k): k = max(0, min(1, k)); return k*k*(3-2*k)
def lin(h): return tuple(((int(h[i:i+2], 16)/255+.055)/1.055)**2.4 if int(h[i:i+2], 16) > 10 else int(h[i:i+2], 16)/255/12.92 for i in (1, 3, 5))
MATS = {}
def mat(h, glow=0, rough=.85, bump=0, bs=60, sheen=0):
    k = (h, glow, rough, bump, bs, sheen)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(h); m.use_nodes = True; N = m.node_tree; b = N.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(h), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .2
    if sheen: b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .5
    if glow: b.inputs['Emission Color'].default_value = (*lin(h), 1); b.inputs['Emission Strength'].default_value = glow
    if bump: n = N.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bs; q = N.nodes.new('ShaderNodeBump'); q.inputs['Strength'].default_value = bump; q.inputs['Distance'].default_value = .02; N.links.new(n.outputs[0], q.inputs['Height']); N.links.new(q.outputs[0], b.inputs['Normal'])
    MATS[k] = m; return m
def add(vs, fs, ms, idx=None, smooth_=True, bevel=0, sub=0, solid=0, seg=3):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in vs], [], fs); [me.materials.append(m) for m in ms]
    if idx: [setattr(p, 'material_index', idx[i]) for i, p in enumerate(me.polygons)]
    [setattr(p, 'use_smooth', smooth_) for p in me.polygons]; me.update(); o = bpy.data.objects.new('o', me); sc.collection.objects.link(o)
    if solid: q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = solid; q.offset = 0
    if bevel: q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = seg; q.limit_method = 'ANGLE'
    if sub: q = o.modifiers.new('u', 'SUBSURF'); q.levels = q.render_levels = sub
    return o
def box(x, y, z, w, d, h, m, bevel=.02, rot=0, tilt=0, turn=0):   # x, y: middle; z: bottom
    vs = [(a*w/2, b*d/2, e*h) for e in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o = add(vs, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [m if not isinstance(m, str) else mat(m)], smooth_=False, bevel=bevel); o.location = (x, y, z); o.rotation_euler = (tilt, rot, turn); return o
def ball(p, r, m, n=32, k=16):   # r: one number or three
    r = (r,)*3 if isinstance(r, (int, float)) else r; vs = [(p[0]+r[0]*math.sin(pi*j/k)*math.cos(2*pi*i/n), p[1]+r[1]*math.sin(pi*j/k)*math.sin(2*pi*i/n), p[2]+r[2]*math.cos(pi*j/k)) for j in range(k+1) for i in range(n)]
    return add(vs, [(j*n+i, (j+1)*n+i, (j+1)*n+(i+1) % n, j*n+(i+1) % n) for j in range(k) for i in range(n)], [m if not isinstance(m, str) else mat(m)])
def path(pts, rs, m, n=20, sub=0):   # a round limb along points, a radius for each (or two: across, along the picture)
    pts = [Vector(p) for p in pts]; vs, fs = [], []; ref = Vector((0, 1, 0))
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized(); u = ref.cross(d).normalized() if abs(d.dot(ref)) < .95 else Vector((1, 0, 0)); v = d.cross(u); r = rs[i]; r = (r, r) if isinstance(r, (int, float)) else r
        vs += [p+u*math.cos(2*pi*k/n)*r[0]+v*math.sin(2*pi*k/n)*r[1] for k in range(n)]
    for i in range(len(pts)-1): fs += [(i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k) for k in range(n)]
    fs += [tuple(range(n))[::-1], tuple(range((len(pts)-1)*n, len(pts)*n))]; return add(vs, fs, [m if not isinstance(m, str) else mat(m)], sub=sub)
def lathe(p, prof, m, n=64, solid=0): vs = [(p[0]+r*math.cos(2*pi*i/n), p[1]+r*math.sin(2*pi*i/n), p[2]+z) for r, z in prof for i in range(n)]; return add(vs, [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(prof)-1) for i in range(n)], [m if not isinstance(m, str) else mat(m)], solid=solid)
def sheet(f, nu, nv, ms, idx=None, solid=0, sub=0): return add([f(i/nu, j/nv) for j in range(nv+1) for i in range(nu+1)], [(j*(nu+1)+i, j*(nu+1)+i+1, (j+1)*(nu+1)+i+1, (j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)], ms, [idx(i, j) for j in range(nv) for i in range(nu)] if idx else None, solid=solid, sub=sub)
def light(kind, p, c, e, size=.1, to=None): l = bpy.data.lights.new('l', kind); l.color = lin(c); l.energy = e; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = p; (setattr(l, 'angle', size) if kind == 'SUN' else setattr(l, 'size', size) if kind == 'AREA' else setattr(l, 'shadow_soft_size', size)); (setattr(o, 'rotation_euler', (Vector(to)-Vector(p)).to_track_quat('-Z', 'Y').to_euler()) if to is not None else None); return o
def world(c, k): w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*lin(c), 1); b.inputs[1].default_value = k; return b
def setup(w, h, clear):
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; r.film_transparent = clear; sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if clear else 'RGB'; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THREADS', '4')); r.resolution_x = w; r.resolution_y = h; r.resolution_percentage = 100
def shoot(n): sc.render.filepath = f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)


WALLS = [('#a04c58', '#d87f66'), ('#5b5c98', '#a8728c'), ('#85486c', '#c4706a'), ('#4a70a2', '#8d86a4'), ('#aa674a', '#e09a6a')]
IRON, STONE = '#3b2136', '#f2dcc4'
PAPER = ['#e9b57a', '#d9a08a', '#c9a882', '#a9b08c', '#dfb98e']
LIT = [1]
NAMES = json.load(open(os.environ['NAMES'])) if 'NAMES' in os.environ else {}
def wallmat(c, H, brick):
    m = bpy.data.materials.new('wall'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = .15
    g = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sp.inputs[0]); cb = N.new('ShaderNodeCombineXYZ'); L.new(sp.outputs[0], cb.inputs[0]); L.new(sp.outputs[2], cb.inputs[1]); L.new(sp.outputs[1], cb.inputs[2])
    mr = N.new('ShaderNodeMapRange'); L.new(sp.outputs[2], mr.inputs[0]); mr.inputs[1].default_value = 3; mr.inputs[2].default_value = H
    def mixc(f, a, b2, kind='MIX'): q = N.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = kind; [(L.new(v, q.inputs[k]) if hasattr(v, 'links') else setattr(q.inputs[k], 'default_value', v)) for k, v in ((0, f), (6, a), (7, b2))]; return q.outputs[2]
    col = mixc(mr.outputs[0], (*lin(WALLS[c][1]), 1), (*lin(WALLS[c][0]), 1)); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .55; no.inputs['Detail'].default_value = 5; L.new(cb.outputs[0], no.inputs['Vector']); r2 = N.new('ShaderNodeMapRange'); L.new(no.outputs[0], r2.inputs[0]); r2.inputs[1].default_value = .35; r2.inputs[2].default_value = .7; r2.inputs[3].default_value = .0; r2.inputs[4].default_value = .24; col = mixc(r2.outputs[0], col, (*lin('#3a2040'), 1))   # old, uneven paint
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .55 if brick else .3; bp.inputs['Distance'].default_value = .04
    if True:
        q = N.new('ShaderNodeTexBrick'); L.new(cb.outputs[0], q.inputs['Vector']); [setattr(q.inputs[k], 'default_value', v) for k, v in (('Scale', 1), ('Mortar Size', .016), ('Mortar Smooth', .3), ('Brick Width', .5), ('Row Height', .19), ('Color1', (1, 1, 1, 1)), ('Color2', (.62, .56, .6, 1)), ('Mortar', (.42, .36, .42, 1)), ('Bias', -.25))]
        col = mixc(1 if brick else .2, col, q.outputs[0], 'MULTIPLY'); inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; L.new(q.outputs[1], inv.inputs[1]); L.new(inv.outputs[0], bp.inputs['Height'])
    L.new(col, b.inputs['Base Color']); L.new(bp.outputs[0], b.inputs['Normal']); return m
def pane():   # glass: you see through it, and a little evening lies on it
    if 'pane' in MATS: return MATS['pane']
    m = bpy.data.materials.new('pane'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; a, g, mx = N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeEmission'), N.new('ShaderNodeMixShader'); a.inputs[0].default_value = (.93, .92, .97, 1); g.inputs[0].default_value = (*lin('#9a86c0'), 1); g.inputs[1].default_value = .55; tc, gr = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexWave'); gr.inputs['Scale'].default_value = .28; gr.inputs['Distortion'].default_value = .6; L.new(tc.outputs['Object'], gr.inputs[0]); mr = N.new('ShaderNodeMapRange'); L.new(gr.outputs[1], mr.inputs[0]); mr.inputs[1].default_value = .45; mr.inputs[2].default_value = .75; mr.inputs[3].default_value = .0; mr.inputs[4].default_value = .1; L.new(mr.outputs[0], mx.inputs[0]); L.new(a.outputs[0], mx.inputs[1]); L.new(g.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0]); MATS['pane'] = m; return m
def glass(x, z, w, h, y): o = add([(x-w/2, y, z), (x+w/2, y, z), (x+w/2, y, z+h), (x-w/2, y, z+h)], [(0, 1, 2, 3)], [pane()], smooth_=False); o.visible_shadow = False
def leafy(x, y, z, s, seed, flower=None):
    q = random.Random(seed); g1, g2 = mat('#4d7a50', rough=.6), mat('#88a65a', rough=.6)
    for i in range(16):
        a, e, l = q.uniform(0, 2*pi), q.uniform(.35, 1.35), s*q.uniform(.55, 1.05); p = Vector((x+math.cos(a)*math.cos(e)*l*.8, y+math.sin(a)*math.cos(e)*l*.5, z+math.sin(e)*l)); path([(x, y, z), ((x+p.x)/2, (y+p.y)/2, z+(p.z-z)*.62), p], [s*.02]*3, g1, 6)
        o = ball((0, 0, 0), (s*.2, s*.05, s*.1), g2 if i % 3 == 0 else g1, 12, 8); o.location = p; o.rotation_euler = (q.uniform(-.6, .6), -e if math.cos(a) > 0 else pi+e, a*.2)
        if flower and i % 3 == 0: ball(p+Vector((0, -.05*s, .06*s)), s*.1, mat(flower, rough=.6), 12, 8)
def words(t, x, y, z, size, c, glow=0):
    if 'font' not in MATS: MATS['font'] = bpy.data.fonts.load(os.environ['FONT'])
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.font = MATS['font']; cu.size = size; cu.extrude = .025; cu.offset = .006; cu.align_x = 'CENTER'; cu.materials.append(mat(c, glow=glow)); o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (pi/2, 0, 0)
def shade(x, y, z, s=1, on=True, c='#b9473f', drop=.5):
    path([(x, y, z+.2*s), (x, y, z+drop)], [.012, .012], '#4a2a34', 6); lathe((x, y, z), [(.26*s, 0), (.22*s, .05*s), (.1*s, .18*s), (.04*s, .23*s), (0, .24*s)], mat(c, rough=.45), 28, solid=.012).visible_shadow = False; b = ball((x, y, z+.02), .07*s, mat('#fff1cf', glow=7 if on else 0), 16, 10); b.visible_shadow = False
PAPER = ['#e9b57a', '#d9a08a', '#c9a882', '#a9b08c', '#dfb98e']
def window(cx, z, w, h, k, on, seed):
    # the opening is already in the wall; here is what fills it: a room, its things, a frame with depth, a stone sill
    q = random.Random(seed); D, W2, y0 = 1.7, w+.7, .3; paper = mat(PAPER[q.randrange(5)], rough=.9)
    box(cx, D+y0, z-.55, W2, .06, h+.95, paper, 0); [box(cx+s*W2/2, D/2+y0, z-.55, .06, D, h+.95, paper, 0) for s in (-1, 1)]; box(cx, D/2+y0, z+h+.35, W2, D, .06, '#e9cba4', 0); box(cx, D/2+y0, z-.6, W2, D, .06, '#7a4a3c', 0)
    if k == 1:   # drawn-back curtains
        c = mat(['#b3524a', '#c98a4a', '#6f8a86'][q.randrange(3)], bump=.2, bs=60, sheen=.3)
        for s in (-1, 1): sheet(lambda u, v: Vector((cx+s*(w/2+.05-u*(.4-.1*math.sin(v*pi))), y0+.08+.035*math.sin(u*pi*7), z-.05+v*(h+.1))), 36, 10, [c], solid=.01)
        box(cx, D-.02, z+.62, .5, .05, .66, '#7a4535', .012); box(cx, D-.05, z+.69, .39, .02, .52, mat(['#7aa6a0', '#d9a24a', '#a8586a'][seed % 3]), 0); ball((cx+.05, D-.06, z+.98), (.09, .01, .09), '#fbe6b4', 16, 8)
    if k == 2: shade(cx, .95, z+1.12, .95, on, drop=1.1); box(cx, 1.1, z-.1, .95, .6, .06, '#8a4f3e', .015); lathe((cx-.2, .95, z-.04), [(0, 0), (.09, 0), (.12, .16), (.1, .16), (.08, .03)], mat('#5f8f92'), 20); leafy(cx+.2, 1, z-.02, .4, seed, '#ffcf6b')
    if k == 3:   # books up to the ceiling, a chair
        for j in range(4):
            box(cx-.1, D-.1, z-.5+j*.62, w+.3, .3, .05, '#7a4535', .008); x = cx-w/2-.1
            while x < cx+w/2-.12: b = q.uniform(.05, .1); hh = q.uniform(.3, .5); (box(x+b/2, D-.16, z-.45+j*.62, b*.94, .22, hh, mat(['#8e3440', '#3f6a72', '#c9793f', '#53406b', '#7f8a4e', '#d9b25a', '#34587a'][q.randrange(7)], rough=.6), .008) if q.random() < .86 else 0); x += b
        box(cx+.3, .95, z-.5, .62, .5, .55, mat('#7c9a86', bump=.4, bs=70, sheen=.4), .1); box(cx+.3, 1.2, z-.1, .62, .16, .72, mat('#7c9a86', bump=.4, bs=70, sheen=.4), .07)
    if k == 4: box(cx+.2, y0+.02, z+.0, .5, .3, .03, '#8a4f3e', .01); lathe((cx+.2, y0+.05, z+.02), [(0, 0), (.1, 0), (.15, .24), (.13, .24), (.11, .04)], mat('#c4684a', rough=.7), 24); leafy(cx+.2, y0+.05, z+.24, .72, seed, q.choice([None, '#e87a6a'])); box(cx-.25, D-.02, z+.6, .42, .04, .55, '#7a4535', .01); box(cx-.25, D-.045, z+.65, .32, .02, .45, '#7aa6a0', 0)
    if k == 5:   # fish
        box(cx, 1.25, z-.6, 1.1, .5, .75, '#7a4535', .02); box(cx, 1.25, z+.16, .92, .4, .5, mat('#57b0b4', rough=.1, glow=.55 if on else .02), .03); box(cx, 1.25, z+.65, .96, .44, .06, '#3f2a34', .015); [ball((cx+q.uniform(-.32, .32), 1.03, z+q.uniform(.27, .54)), (.06, .02, .035), mat(q.choice(['#ff8f4a', '#ffd36b']), glow=.5 if on else 0), 12, 8) for _ in range(4)]; box(cx+.1, D-.02, z+1.05, .5, .04, .4, '#e9d9b8', .01)
    if k == 6:   # somebody plays the guitar
        w_ = mat('#c9793f', rough=.3); [ball((cx+.1, D-.12, z+zz), (rr, .06, rr*.95), w_, 24, 14) for zz, rr in ((.42, .25), (.72, .18))]; ball((cx+.1, D-.19, z+.6), (.075, .02, .075), '#3a2230', 16, 8); box(cx+.1, D-.14, z+.8, .07, .05, .72, '#5a3328', .01); box(cx+.1, D-.14, z+1.5, .12, .05, .16, '#3a2230', .01); lathe((cx-.35, 1.1, z-.5), [(0, .55), (.2, .55), (.2, .5), (.03, .5), (.04, 0)], '#8a4f3e', 20)
    if k == 7:   # a kitchen
        box(cx, D-.14, z+.85, w+.4, .28, .05, '#7a4535', .01); [lathe((cx-.45+i*.24, D-.16, z+.9), [(0, 0), (.08, 0), (.09, .16+.03*(i % 2)), (.05, .2), (0, .2)], mat(['#f3e2c4', '#7fa6a8', '#c8586a', '#e8b85a'][i % 4]), 16) for i in range(5)]; [(path([(cx-.32+i*.32, D-.2, z+.84), (cx-.32+i*.32, D-.2, z+.66)], [.012, .012], '#4a2a34', 6), ball((cx-.32+i*.32, D-.2, z+.5), (.12, .03, .12), mat(['#b0603a', '#6a5a66', '#b0603a'][i], rough=.25), 20, 10)) for i in range(3)]; box(cx, 1.2, z-.55, w+.5, .6, .62, '#5f8a86', .02); lathe((cx+.25, 1.0, z+.07), [(0, 0), (.13, 0), (.15, .1), (.08, .22), (0, .25)], mat('#d8483f', rough=.25), 20)
    if k == 8:   # paper blind, half down, and a vase
        box(cx, y0+.05, z+h*.52, w+.04, .02, h*.5, mat('#f0c98c', rough=.8, glow=.35 if on else 0), 0); box(cx, y0+.04, z+h*.5, w+.02, .04, .05, '#8a4f3e', .01); path([(cx, y0+.02, z+h*.5), (cx, y0+.02, z+h*.36)], [.008, .008], '#8a4f3e', 6); lathe((cx-.2, y0+.1, z), [(0, 0), (.08, 0), (.12, .12), (.05, .26), (.06, .32)], mat('#4f7196', rough=.25), 20); leafy(cx-.2, y0+.1, z+.3, .34, seed, '#f0745a')
    if k == 0:   # a cat on the sill, a lamp by the wall
        c = mat('#3a2a34', bump=.6, bs=120, sheen=.4); x = cx-.2; ball((x, y0, z+.2), (.13, .12, .2), c, 20, 12); ball((x+.03, y0-.03, z+.45), (.1, .09, .09), c, 20, 12); [path([(x+.03+s*.06, y0-.02, z+.51), (x+.03+s*.075, y0-.02, z+.6)], [.035, .006], c, 8) for s in (-1, 1)]; path([(x-.08, y0, z+.06), (x-.24, y0-.05, z+.05), (x-.33, y0-.06, z+.14)], [.03, .028, .02], c, 10)
        lathe((cx+.35, 1.3, z+.6), [(.24, 0), (.15, .34)], mat('#f3d9a6', glow=2.2 if on else 0), 24); path([(cx+.35, 1.3, z-.5), (cx+.35, 1.3, z+.65)], [.02, .02], '#4a2a34', 8)
    if on: light('POINT', (cx, .85, z+h+.05), '#ffc684', 62+q.uniform(-14, 18), .16)
    f = mat(STONE, rough=.6, bump=.08, bs=30); y = .1
    for a, b, ww, hh in ((cx-w/2+.045, z, .09, h), (cx+w/2-.045, z, .09, h), (cx, z, w, .1), (cx, z+h-.09, w, .09), (cx, z+h*.62, w, .075), (cx, z, .06, h)): box(a, y+.03+(.006 if ww > hh else 0), b, ww, .1, hh, f, .012)
    glass(cx, z, w, h, y+.05)
    st = mat('#e6cdb6', rough=.85, bump=.25, bs=18); box(cx, -.06, z-.17, w+.42, .36, .16, st, .025); box(cx, -.02, z+h+.02, w+.36, .16, .27, st, .025); box(cx, -.06, z+h+.27, w+.46, .24, .07, st, .015)

LIT = [1]
def upright(o, x, y, z): o.rotation_euler = (pi/2, 0, 0); o.location = (x, y, z); return o

def wood_(): return mat("#8a4f3e", bump=.15, bs=14)
