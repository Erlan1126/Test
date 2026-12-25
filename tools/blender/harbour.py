# Makes the harbour's solid things (boat, rocks, ship's hull, lighthouse) in Blender, lit for real but in our own flat colours and
# seen side-on, so they sit in the drawn picture. Every thing is made here from scratch; nothing is downloaded.
# Run: <python with bpy> tools/blender/harbour.py <out folder> <what> [samples]     what: boat:<yaw> | rock:<n> | ship | light
import bpy, sys, math, random, json, os
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view
OUT, WHAT = sys.argv[1], sys.argv[2]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 48
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def lin(h): return tuple(((int(h[i:i+2], 16)/255+.055)/1.055)**2.4 if int(h[i:i+2], 16) > 10 else int(h[i:i+2], 16)/255/12.92 for i in (1, 3, 5))
MATS = {}
def mat(h, glow=0, rough=.75):
    k = (h, glow, rough)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(h); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(h), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .25
    if glow: b.inputs['Emission Color'].default_value = (*lin(h), 1); b.inputs['Emission Strength'].default_value = glow
    MATS[k] = m; return m
root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
def add(name, vs, fs, ms, idx=None, smooth=True, bevel=0, solid=0):
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); [me.materials.append(m) for m in ms]
    if idx: [setattr(p, 'material_index', idx[i]) for i, p in enumerate(me.polygons)]
    [setattr(p, 'use_smooth', smooth) for p in me.polygons]; me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.parent = root
    if solid: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = solid; s.offset = 0
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def box(x, y, z, w, d, h, c, bevel=.4, glow=0, taper=0):
    t = 1 - taper; vs = [(x+a*w/2*k, y+b*d/2*k, z+e*h) for e, k in ((0, 1), (1, t)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return add('box', vs, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [mat(c, glow)], smooth=False, bevel=bevel)
def tube(p, q, r, c, r2=None, n=20, glow=0, cap=True):
    p, q = Vector(p), Vector(q); d = (q-p).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); r2 = r if r2 is None else r2
    vs = [tuple(o + (u*math.cos(a) + v*math.sin(a))*k) for o, k in ((p, r), (q, r2)) for a in [2*math.pi*i/n for i in range(n)]]
    fs = [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)] + ([tuple(range(n))[::-1], tuple(range(n, 2*n))] if cap else [])
    return add('tube', vs, fs, [mat(c, glow)])
def torus(x, y, z, r, k, c, rot=(math.pi/2, 0, 0)):
    n, m = 32, 12; vs = [((r+k*math.cos(b))*math.cos(a), (r+k*math.cos(b))*math.sin(a), k*math.sin(b)) for a in [2*math.pi*i/n for i in range(n)] for b in [2*math.pi*j/m for j in range(m)]]
    o = add('t', vs, [(i*m+j, ((i+1) % n)*m+j, ((i+1) % n)*m+(j+1) % m, i*m+(j+1) % m) for i in range(n) for j in range(m)], [mat(c)]); o.location = (x, y, z); o.rotation_euler = rot; return o
def ball(x, y, z, r, c, glow=0):
    n, m = 24, 12; vs = [(x+r*math.sin(math.pi*j/m)*math.cos(2*math.pi*i/n), y+r*math.sin(math.pi*j/m)*math.sin(2*math.pi*i/n), z+r*math.cos(math.pi*j/m)) for j in range(m+1) for i in range(n)]
    return add('ball', vs, [(j*n+i, (j+1)*n+i, (j+1)*n+(i+1) % n, j*n+(i+1) % n) for j in range(m) for i in range(n)], [mat(c, glow)])
def text(s, x, y, z, size, c):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = .25; cu.align_x = 'CENTER'; cu.materials.append(mat(c)); o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); o.parent = root; o.location = (x, y, z); o.rotation_euler = (math.pi/2, 0, 0); return o
def hull(stations, rows, half, sheer, keel, colour, thick, flare=.62, closed=True):
    # one curved skin for both sides; rows are painted by height
    vs, fs, idx, ms = [], [], [], []
    for i in range(stations+1):
        u = i/stations; x, b, zt, zb = half(u)[0], half(u)[1], sheer(u), keel(u)
        for side in (-1, 1):
            for j in range(rows+1):
                v = j/rows; vs.append((x + half(u)[2]*(v-1), side*b*(v**flare), zb+(zt-zb)*v))
    R = rows+1; at = lambda i, s, j: i*2*R + s*R + j
    for i in range(stations):
        for s in (0, 1):
            for j in range(rows):
                f = (at(i, s, j), at(i+1, s, j), at(i+1, s, j+1), at(i, s, j+1)); fs.append(f if s == 0 else f[::-1]); c = colour((i+.5)/stations, (j+.5)/rows); m = mat(c); ms.append(m) if m not in ms else None; idx.append(ms.index(m))
    if closed: fs.append(tuple(at(0, 0, j) for j in range(rows, -1, -1)) + tuple(at(0, 1, j) for j in range(1, R))); idx.append(idx[rows//2])
    return add('hull', vs, fs, ms, idx, solid=thick)

# ---- Windows and doors are built ON their wall: every point is given as (along the wall, height, out of the wall), and the wall says
# where that is. So they follow a round, leaning wall all the way, instead of being straight boxes that sink in on one side.
PANE = '#24434d'
def loop(w, h, r, z=0, n=5):
    out = []; c = [(w/2-r, h-r, 0), (-w/2+r, h-r, 90), (-w/2+r, r, 180), (w/2-r, r, 270)]
    for x, y, a in c: out += [(x+r*math.cos(math.radians(a+90*i/n)), z+y+r*math.sin(math.radians(a+90*i/n))) for i in range(n+1)]
    fine = []
    for (a, b), (c2, d) in zip(out, out[1:]+out[:1]): k = max(1, int(math.hypot(c2-a, d-b)/.12)); fine += [(a+(c2-a)*i/k, b+(d-b)*i/k) for i in range(k)]
    return fine
def rings(wall, ls, c, cap=False, glow=0):
    # ls: [(outline, how far out)], every outline with as many points as the first
    n = len(ls[0][0]); vs = [wall(u, z, d) for l, d in ls for u, z in l]; fs = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(ls)-1) for i in range(n)]
    if cap: fs.append(tuple((len(ls)-1)*n+i for i in range(n)))
    o = add('onwall', vs, fs, [mat(c, glow, .35 if c == PANE else .75)], smooth=True); e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = .6; return o
def shrink(l, k, q=None):
    u0 = (min(p[0] for p in l)+max(p[0] for p in l))/2; z0 = (min(p[1] for p in l)+max(p[1] for p in l))/2; return [(u0+(u-u0)*k, z0+(z-z0)*(k if q is None else q)) for u, z in l]
def inset(l, m): w = max(p[0] for p in l)-min(p[0] for p in l); h = max(p[1] for p in l)-min(p[1] for p in l); return shrink(l, 1-2*m/w, 1-2*m/h)
def slab(wall, l, d0, d1, c, b=.04): return rings(wall, [(l, d0), (l, d1-b), (inset(l, b), d1)] + [(shrink(inset(l, b), k), d1) for k in (.75, .5, .25)], c, cap=True)
def window(wall, w, h, z, frame, k=.17, out=.2, sill=True):
    l = loop(w, h, .16, z); a = inset(l, k); rings(wall, [(l, -.3), (l, out-.04), (inset(l, .04), out), (inset(l, k-.03), out), (a, out-.05), (a, .03)], frame)
    rings(wall, [(a, .04)] + [(shrink(a, q), .04) for q in (.75, .5, .25)], PANE, cap=True)
    if sill: slab(wall, loop(w+.5, .24, .05, z-.2), -.3, out+.2, frame)
def door(wall, w, h, z, frame, leaf, dark):
    l = loop(w, h, .12, z); a = inset(l, .2); rings(wall, [(l, -.3), (l, .18), (inset(l, .04), .22), (inset(l, .17), .22), (a, .17), (a, .02)], frame)
    slab(wall, a, 0, .06, leaf, .02); m = (w-.4)/5
    for i in (-1.5, -.5, .5, 1.5): slab(wall, [(u+i*m, q) for u, q in loop(.035, h-.5, .01, z+.25)], 0, .075, dark, .005)
    for q in (.62, h-.85): slab(wall, loop(w-.5, .16, .04, z+q), 0, .1, dark, .02)
    k = wall(w/2-.42, z+h*.47, .16); ball(*k, .09, '#d8b06a')

def boat():
    TEAL, CREAM, RED, DARK, WOOD = '#2b8486', '#e9efe8', '#b5543c', '#33282c', '#9a6f55'
    half = lambda u: (-74+150*u, 25*(max(0, 1-u**5.5)**.62)*(.8+.2*min(1, u*5)), 10*u*u)
    sheer = lambda u: 34 - 40*u + 36*u*u*1.02 if u < .6 else 34-40*u+36.7*u*u; keel = lambda u: -14 + 8*u**6
    hull(48, 18, half, sheer, keel, lambda u, v: CREAM if v > .88 else (RED if v < .16 else TEAL), 1.6)
    n = 40; vs = []; [vs.extend([(half(i/n*.95)[0]-half(i/n*.95)[2]*.5+1.5*(1-i/n), -half(i/n*.95)[1]*.6, 7), (half(i/n*.95)[0]-half(i/n*.95)[2]*.5+1.5*(1-i/n), half(i/n*.95)[1]*.6, 7)]) for i in range(n+1)]; add('deck', vs, [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(n)], [mat(WOOD)])
    # a rubbing strake along each side, wheelhouse with lit windows, mast, winch, life ring, fenders, crates
    for s in (-1, 1):
        for i in range(60):
            a, b = .015+i/60*.92, .015+(i+1.3)/60*.92; f = lambda u: (half(u)[0]-half(u)[2]*.2, s*(half(u)[1]*.965+.9), keel(u)+(sheer(u)-keel(u))*.8); tube(f(a), f(b), 1, WOOD, n=8)
    box(41, 0, 14, 30, 22, 31, CREAM, 1.6); box(41, 0, 44, 38, 30, 4.4, RED, 1.6); box(41, 0, 41.5, 33, 26, 2.4, '#8a3f33', .5)
    for s in (-1, 1): box(35, s*10.9, 26, 8.6, 1.4, 11, '#ffd99a', .5, 1.5); box(47, s*10.9, 26, 8.6, 1.4, 11, '#ffd99a', .5, 1.5); box(41, s*11.4, 24.2, 25, 1.4, 1.3, WOOD, .3)
    box(56.2, 0, 26, 1.2, 16, 11, '#ffd99a', .4, 1.5); box(25.8, 0, 14, 1.2, 9, 26, '#6d8f8f', .4); tube((53, 6, 48), (53, 6, 62), 2.4, DARK); tube((53, 6, 58), (53, 6, 60), 2.7, RED)
    tube((8, 0, 6), (8, 0, 124), 2, '#6e4a3e', 1.3); tube((8, 0, 92), (-34, 0, 76), 1.3, '#6e4a3e'); ball(8, 0, 126, 3.2, '#fff0c8', 3); box(8, 0, 7, 9, 9, 6, '#54413f', .8)
    tube((-52, -8, 14), (-52, 8, 14), 5, '#7d6a62'); box(-60, 0, 7, 4, 20, 10, '#54413f', .6)
    for x, z, c in ((-32, 7, '#c08a4e'), (-22, 7, '#a56f3f'), (-28, 15, '#c08a4e')): box(x, 9, z, 10, 9, 8, c, .7)
    for x in (-44, -16, 14): tube((x, -26.4-(.4 if x > -30 else -2.6), 13), (x, -26.4-(.4 if x > -30 else -2.6), 1), 2.7, '#e6d6bc'); 
    for x in (-32, -4): torus(x, -23.6, 7, 3.6, 1, CREAM)
    text('June', 43, -24.2, 8.5, 12.5, '#f3f6f0').rotation_euler = (math.pi/2+.1, 0, .17)
    p = {'father': (18, -6, 7), 'mate': (-8, -2, 7), 'masthead': (8, 0, 126), 'boom': (-34, 0, 76), 'boomroot': (8, 0, 92), 'flag': (8, 0, 114), 'stack': (53, 6, 63), 'window': (44, -14, 32), 'net0': (-44, 0, 16), 'net1': (-10, 0, 16), 'stern': (-72, 0, 33), 'bow': (74, 0, 30), 'cut': (74, 0, -6)}
    rail = [(half(i/24)[0], -half(i/24)[1], sheer(i/24)) for i in range(25)]
    return p, rail, (0, 0, 52), 206, 176, 10

def rock(n):
    random.seed(n*7+3); off = Vector((n*13.7, n*5.1, 2)); N, M = 96, 48; vs, fs = [], []; w, d, h = (46, 30, 34) if n == 0 else (47, 30, 28) if n == 1 else (44, 30, 42)
    for j in range(M+1):
        for i in range(N):
            a, b = 2*math.pi*i/N, math.pi*j/M; p = Vector((math.sin(b)*math.cos(a), math.sin(b)*math.sin(a), math.cos(b)))
            q = p*1.5+off; cell = noise.voronoi(q*1.15)[0]; r = .86 + .34*(cell[1]-cell[0]) + .22*noise.noise(q*.9) + .04*noise.noise(q*3)
            peak = 1 + .35*math.exp(-((p.x-(.25-.25*n))/.4)**2); vs.append((p.x*r*w, p.y*r*d, max(-.35, p.z)*r*h*peak))
    fs = [(j*N+i, (j+1)*N+i, (j+1)*N+(i+1) % N, j*N+(i+1) % N) for j in range(M) for i in range(N)]
    cols = ['#5d7f85', '#46656c', '#36584f', '#28434b']; idx = []
    for f in fs:
        z = sum(vs[k][2] for k in f)/4; v = noise.noise(Vector(vs[f[0]])*.09); idx.append(3 if z < 2+3*v else 2 if z < 7+5*v else 1 if v > .12 else 0)
    o = add('rock', vs, fs, [mat(c, rough=.5 if i > 1 else .7) for i, c in enumerate(cols)], idx); dm = o.modifiers.new('d', 'DECIMATE'); dm.ratio = .085; bv = o.modifiers.new('b', 'BEVEL'); bv.width = .7; bv.segments = 3; bv.angle_limit = .2
    return {}, [], (0, 0, 21), 112, 78, 9

def ship():
    DK, HL, GOLD = '#4b3b40', '#5b474a', '#b98348'
    half = lambda u: (-32+40.6*u, 5.2*(max(0, 1-u**7)**.55)*(.72+.28*min(1, u*4)), 2.6*u**3); sheer = lambda u: 6.4-6.2*u+6.9*u*u; keel = lambda u: -2.4+1.2*u**8
    hull(72, 26, half, sheer, keel, lambda u, v: GOLD if v > .945 else ('#d8cfbb' if .55 < v < .61 else ('#7b3f36' if v < .3 else (DK if int(v*26) % 2 else HL))), .3)
    for k in (.5, .8):
        for i in range(90):
            a, b = i/90*.97, (i+1.4)/90*.97; f = lambda u: (half(u)[0]+half(u)[2]*(k-1), -(half(u)[1]*k**.62+.2), keel(u)+(sheer(u)-keel(u))*k); tube(f(a), f(b), .1, '#6d5550', n=6)
    n = 40; vs = []; [vs.extend([(half(i/n)[0]-.4, -half(i/n)[1]*.95, sheer(i/n)-1), (half(i/n)[0]-.4, half(i/n)[1]*.95, sheer(i/n)-1)]) for i in range(n+1)]; add('deck', vs, [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(n)], [mat('#8a6a58')])
    for i in range(10):
        # each porthole lies flat on the planks: turned to face the way the hull faces there
        u = .1+.082*i; k = .73; skin = lambda u, k: Vector((half(u)[0]+half(u)[2]*(k-1), -half(u)[1]*k**.62, keel(u)+(sheer(u)-keel(u))*k)); q = skin(u, k); nn = (skin(u+.005, k)-skin(u-.005, k)).cross(skin(u, k+.01)-skin(u, k-.01)).normalized(); on = i % 4 == 1
        tube(q, q+nn*.23, .44, GOLD, .4, 32); tube(q, q+nn*.25, .29, '#ffd99a' if on else '#16242c', n=32, glow=2 if on else 0)
    box(-27.6, 0, 5, 7.6, 8.2, 2.2, '#6b5148', .15); box(-27.6, 0, 7.1, 8.4, 9, .4, GOLD, .1)
    for i in range(3): box(-30+i*2.4, -4.1, 6.28, 1.3, .16, .8, '#4a3730', .05); box(-30+i*2.4, -4.14, 6.38, 1.1, .16, .6, '#ffd99a', .04, 1.6)
    tube((7, 0, 6.6), (14, 0, 9.4), .34, DK, .16); box(-9, 0, 3.6, 4, 4, 1.4, '#6b5148', .12); box(-20, 0, 3.8, 3, 4, 1.4, '#6b5148', .12)
    return {}, [], (-8.5, 0, 3.6), 48, 15, 8

def light():
    # the rock, the tower, its gallery and the lamp room (the lamp itself is lit by the game); metres, 0 = the tower's middle at the waterline
    n, m = 110, 40; vs = []; random.seed(4)
    for j in range(m+1):
        for i in range(n):
            a, b = 2*math.pi*i/n, math.pi/2*j/m*1.25; p = Vector((math.sin(b)*math.cos(a), math.sin(b)*math.sin(a), math.cos(b))); q = p*2.2+Vector((3.3, 9, 1)); cell = noise.voronoi(q)[0]; r = .8+.42*(cell[1]-cell[0])+.16*noise.noise(q*.8)+.09*noise.noise(q*3)
            z = p.z*r*4.7; vs.append((p.x*r*15.5, p.y*r*9, min(z, 4.05) if abs(p.x*r*15.5) < 6 else z*.92))
    fs = [(j*n+i, (j+1)*n+i, (j+1)*n+(i+1) % n, j*n+(i+1) % n) for j in range(m) for i in range(n)]; idx = [2 if sum(vs[k][2] for k in f)/4 < .9 else 1 if noise.noise(Vector(vs[f[0]])*.5) > .1 else 0 for f in fs]
    o = add('rock', vs, fs, [mat('#5b7c82'), mat('#46656c'), mat('#2c4a4a', rough=.5)], idx, smooth=True); o.modifiers.new('d', 'DECIMATE').ratio = .24; bv = o.modifiers.new('b', 'BEVEL'); bv.width = .1; bv.segments = 3; bv.angle_limit = .2
    H = 17; ring = [(3.6, 5.9), (7, 5.35), (11.2, 4.85), (H-1.9, 4.4)]
    for (a, r), (b, r2), c in zip(ring, ring[1:], ('#dfe7df', '#b5543c', '#dfe7df')): tube((0, 0, a), (0, 0, b), r, c, r2, 72)
    # the gallery sits on a stepped ring and stone brackets, with a proper railing: posts, a middle rail and a top rail
    tube((0, 0, H-2.1), (0, 0, H-1.7), 4.75, '#86a5a6', n=72); tube((0, 0, H-1.7), (0, 0, H-.6), 4.5, '#5b7d84', 5.6, 72); tube((0, 0, H-.6), (0, 0, H), 7.7, '#86a5a6', n=72); tube((0, 0, H-.72), (0, 0, H-.58), 7.5, '#36545c', n=72)
    for i in range(22):
        a = 2*math.pi*(i+.5)/22; b = box(0, 0, 0, .5, 2.6, 1.3, '#9db4b5', .08); b.location = (5.9*math.cos(a), 5.9*math.sin(a), H-1.9); b.rotation_euler = (0, 0, a-math.pi/2)
    R2 = 7.5; at = lambda i, z: (R2*math.cos(math.pi*i/36), R2*math.sin(math.pi*i/36), H+z)
    for i in range(36):
        for z, k in ((2.1, .13), (1.1, .07)): tube(at(i, z), at(i+1, z), k, '#b9cdca', n=8)
    for i in range(0, 37, 3): tube(at(i, 0), at(i, 2.1), .1, '#9db4b5', n=8)
    def round_wall(a):
        def at_(u, z, d):
            zz = min(max(z, ring[0][0]), ring[-1][0]); R = next(r+(r2-r)*(zz-q)/(q2-q) for (q, r), (q2, r2) in zip(ring, ring[1:]) if zz <= q2); t = a+u/R; return ((R+d)*math.sin(t), -(R+d)*math.cos(t), z)
        return at_
    STONE = '#5f8086'; W0, W1 = round_wall(-.42), round_wall(.34); window(W0, 1.3, 1.95, 7.7, STONE); window(W1, 1.3, 1.95, 12.3, STONE)
    D0 = round_wall(0); door(D0, 2.1, 3.05, 3.95, STONE, '#8a4a38', '#6b3528'); slab(D0, loop(3, .3, .05, 3.68), -.3, .75, STONE)
    for i in range(7): box(6.2+i*1.05, -4.2-i*.45, 3.3-i*.42, 1.3, 2, .4, '#8ba5a6', .06)
    box(9.2, 2, 3, 5, 4, 2.6, '#cfd9d1', .1); add('roof', [(6.3, -.5, 5.6), (12.1, -.5, 5.6), (12.1, 4.5, 5.6), (6.3, 4.5, 5.6), (7.3, 2, 7.4), (11.1, 2, 7.4)], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], [mat('#b5543c')], smooth=False); flat = lambda x0: (lambda u, z, d: (x0+u, -d, z)); window(flat(8.2), 1.1, 1.15, 3.85, STONE, .13, .12); door(flat(10.5), 1.25, 2.1, 3.05, STONE, '#8a4a38', '#6b3528')
    return {'w0': W0(0, 8.67, .04), 'w1': W1(0, 13.27, .04), 'w2': (8.2, -.04, 4.42)}, [], (0, 0, 8.6), 34, 23.5, 5

kind, _, arg = WHAT.partition(':'); pts, rail, look, wide, tall, elev = {'boat': boat, 'rock': lambda: rock(int(arg)), 'ship': ship, 'light': light}[kind]()
if kind == 'boat': root.rotation_euler = (0, 0, math.radians(float(arg)))
# Camera: far away and flat (no perspective), a few degrees above the water.
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(wide, tall); e = math.radians(elev); L = Vector(look); D = max(wide, tall)*3; cam.location = L + Vector((0, -math.cos(e), math.sin(e)))*D; cam.rotation_euler = (math.pi/2-e, 0, 0); cam.data.clip_end = D*4
def sun(name, d, c, p, soft): l = bpy.data.lights.new(name, 'SUN'); l.color = lin(c); l.energy = p; l.angle = soft; o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); return o
moon = [sun('moon', (.9, .55, -.75), '#cfe9e6', 2.3, .3), sun('fill', (-.5, 1, .05), '#4f8790', .7, 1.2)]; lamp = [sun('lamp', (-.55, .95, -.8), '#ffb765', 3.6, .25)]
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']
r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; r.film_transparent = True; sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THREADS', '4'))
W = {'boat': 620, 'rock': 420, 'ship': 1600, 'light': 1700}[kind]; r.resolution_x = W; r.resolution_y = round(W*tall/wide); r.resolution_percentage = 100
name = f"{kind}{arg.replace('-', 'm')}"
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
def pr(p): v = world_to_camera_view(sc, cam, root.matrix_world @ Vector(p)); return [round(v.x*wide, 2), round((1-v.y)*tall, 2)]
json.dump({'w': wide, 'h': tall, 'o': pr((0, 0, 0)), 'pts': {k: pr(v) for k, v in pts.items()}, 'rail': [pr(p) for p in rail]}, open(f'{OUT}/{name}.json', 'w'))
for tag, on, off, w in (('', moon, lamp, ('#2d5f68', .75)), ('_warm', lamp, moon, ('#000000', 0))):
    for o in on: o.hide_render = False
    for o in off: o.hide_render = True
    bg.inputs[0].default_value = (*lin(w[0]), 1); bg.inputs[1].default_value = w[1]
    if tag: [setattr(m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], 'default_value', 0) for m in MATS.values()]
    r.filepath = f'{OUT}/{name}{tag}.png'; bpy.ops.render.render(write_still=True)
if kind == 'light':   # a third picture: only what the lit windows give, laid over the others when the lamp is lit
    for o in lamp: o.hide_render = True
    P = mat(PANE, 0, .35).node_tree.nodes['Principled BSDF']; P.inputs['Emission Color'].default_value = (*lin('#ffd084'), 1); P.inputs['Base Color'].default_value = (0, 0, 0, 1); P.inputs['Emission Strength'].default_value = 1
    r.filepath = f'{OUT}/{name}_glow.png'; bpy.ops.render.render(write_still=True)
