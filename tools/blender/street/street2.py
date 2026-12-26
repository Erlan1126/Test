# Downtown's road and sidewalk, closer up: the same slabs, kerb and road as street() in dt8.py, with what a real street has on it. Two pieces that fit in any order, and
# the crossing. Looked at from above by 30 degrees. Run: <python with bpy> street2.py <out> <a|b|cross> <samples>
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dt8.py')).read(); K_ = sys.argv[2]; sys.argv[2] = 'none'; exec(compile(src, 'dt8.py', 'exec'))
HH = 4.4; q = random.Random({'a': 11, 'b': 29, 'cross': 5}[K_]); iron = mat('#5a4058', rough=.42, bump=.3, bs=30); dark = mat('#241630', .0, .8)
def ground(c1, c2, rough, puddle=0, scale=1.6, bump=.35, wet=0, fine=26):   # as in dt8.py, and it can have wet places that shine
    m = bpy.data.materials.new('g'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; g = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sp.inputs[0]); cb = N.new('ShaderNodeCombineXYZ'); R_ = T_/(2*pi)
    def ma(op, a, v): x = N.new('ShaderNodeMath'); x.operation = op; L.new(a, x.inputs[0]); x.inputs[1].default_value = v; return x.outputs[0]
    an = ma('MULTIPLY', sp.outputs[0], 2*pi/T_); L.new(ma('MULTIPLY', ma('SINE', an, 0), R_), cb.inputs[0]); L.new(ma('MULTIPLY', ma('COSINE', an, 0), R_), cb.inputs[1]); L.new(sp.outputs[1], cb.inputs[2])
    def noi(sc_, d): x = N.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = sc_; x.inputs['Detail'].default_value = d; L.new(cb.outputs[0], x.inputs['Vector']); return x.outputs[0]
    def rng(a, p, q_, v0, v1): r = N.new('ShaderNodeMapRange'); L.new(a, r.inputs[0]); [setattr(r.inputs[i], 'default_value', v) for i, v in ((1, p), (2, q_), (3, v0), (4, v1))]; return r.outputs[0]
    n1, n2 = noi(scale, 6), noi(fine, 3); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(rng(n1, .35, .65, 0, 1), mx.inputs[0]); mx.inputs[6].default_value = (*lin(c1), 1); mx.inputs[7].default_value = (*lin(c2), 1)
    bp = N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .02; bp.inputs['Strength'].default_value = bump; L.new(n2, bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = rough; col = mx.outputs[2]
    if wet:
        n3 = noi(.62, 2); w = rng(n3, .53, .57, 0, 1); d = N.new('ShaderNodeMix'); d.data_type = 'RGBA'; L.new(ma('MULTIPLY', w, .55*wet), d.inputs[0]); L.new(col, d.inputs[6]); d.inputs[7].default_value = (*lin('#2a1836'), 1); col = d.outputs[2]; L.new(rng(w, 0, 1, rough, .07), b.inputs['Roughness']); L.new(rng(w, 0, 1, bump, .015), bp.inputs['Strength']); L.new(rng(w, 0, 1, .2, .9), b.inputs['Specular IOR Level'])
    L.new(col, b.inputs['Base Color']); return m
def flat(pts, z, m): return add([(x, y, z) for x, y in pts], [tuple(range(len(pts)))], [m], smooth_=False)
def blob(x, y, rx, ry, z, m, n=26): return flat([(x+rx*math.cos(2*pi*i/n)*(1+q.uniform(-.09, .09)), y+ry*math.sin(2*pi*i/n)*(1+q.uniform(-.09, .09))) for i in range(n)], z, m)
def crack(x, y, l, a, z, m, w=.012):   # a thin line that wanders
    p = [(x, y)]
    for i in range(9): a += q.uniform(-.5, .5); p.append((p[-1][0]+l/9*math.cos(a), p[-1][1]+l/9*math.sin(a)))
    n = len(p); flat([(u, v+w*(1-i/n)) for i, (u, v) in enumerate(p)]+[(u, v-w*(1-i/n)) for i, (u, v) in list(enumerate(p))[::-1]], z, m)
def leaves(n, y0, y1, z, near=None):   # what the trees let go of; most of it lies along the kerb
    vs, fs, ix = [], [], []
    for _ in range(n):
        x = q.uniform(.3, T_-.3) if near is None else max(.3, min(T_-.3, q.gauss(near, 1.3))); y = q.uniform(y0, y1); a = q.uniform(0, 6.3); k = q.uniform(.045, .08); u = Vector((math.cos(a), math.sin(a), q.uniform(-.2, .2)))*k; v = Vector((-math.sin(a), math.cos(a), q.uniform(-.2, .2)))*k*.6; p = Vector((x, y, z+.012)); b = len(vs); vs += [p-u*1.2, p-v, p+u*1.2, p+v]; fs.append((b, b+1, b+2, b+3)); ix.append(int(q.random()*4))
    add(vs, fs, [mat(c, rough=.6) for c in ('#c9683c', '#e0904e', '#a84a3c', '#e8b060')], ix, smooth_=False)
if K_ in 'ab':
    # The sidewalk: the same slabs. Now and then one is newer, cracked, or an iron lid.
    slabs = [ground('#a4707a', '#8f5f70', .85), ground('#b07c80', '#96667a', .85), ground('#996874', '#85586c', .85)]; new = ground('#bd8b8a', '#a87a84', .85); skip = {(3, 0), (4, 0)} if K_ == 'a' else {(8, 0), (9, 0)}; fresh = {(6, 1), (10, 0)} if K_ == 'a' else {(2, 1), (5, 0)}
    for i in range(-3, 15):
        for j in range(2):
            k = ((i % 12)*7+j*5) % 3
            if (i % 12, j) in skip and 0 <= i < 12: box((i+.5)*1.7, -.4, -.3, 1.67, .69, .298, slabs[k], .018); continue
            box((i+.5+(j % 2)*.5)*1.7, -.4-j*.72, -.3, 1.67, .69, .3+.004*k, new if (i % 12, j) in fresh and 0 <= i < 12 else slabs[k], .018)
    # the cellar doors: two iron leaves with studs, a brass ring on each
    cx = 6.8 if K_ == 'a' else 15.3; box(cx, -.4, -.03, 2.3, .68, .035, mat('#d3a596', rough=.8), .006)
    for s in (-1, 1): box(cx+s*.53, -.4, -.02, 1.03, .58, .045, iron, .01); [box(cx+s*.53-.42+.14*i, -.6+.1*j, .024, .07, .022, .008, mat('#7d6480', rough=.35), 0, turn=.7 if (i+j) % 2 else -.7) for i in range(7) for j in range(5)]; path([(cx+s*.12+.05*math.cos(a), -.4+.05*math.sin(a), .035) for a in [2*pi*i/14 for i in range(15)]], [.01]*15, mat('#e0ac56', rough=.3), 6)
    for x, y in (((1.6, -.95), (12.6, -.62)) if K_ == 'a' else ((4.4, -.6), (11.4, -.98))):   # small round lids
        lathe((x, y, .002), [(0, .008), (.17, .008), (.18, .014), (.21, .014), (.215, 0)], iron, 36); [path([(x+.05*math.cos(a), y+.05*math.sin(a), .012), (x+.15*math.cos(a), y+.15*math.sin(a), .012)], [.008]*2, mat('#7d6480', rough=.35), 5) for a in [2*pi*i/8 for i in range(8)]]
    dk = mat('#5e3a4c'); [crack(x, y, l, a, .0105, dk) for x, y, l, a in (((9.0, -.2, .8, -.9), (14.7, -.75, .7, -.6)) if K_ == 'a' else ((1.0, -.25, .8, -.7), (7.0, -.8, .8, -.3), (18.3, -.8, .6, -.8)))]
    g_ = mat('#7f9a5a', rough=.7)   # a little green in the joints
    for _ in range(16):
        x, y = round(q.uniform(1, 19)/1.7)*1.7+q.uniform(-.02, .02), q.choice((-.04, -.05, -.76, -1.48)); [path([(x, y, 0), (x+.05*math.cos(a), y+.03*math.sin(a), q.uniform(.05, .1))], [.009, .003], g_, 4) for a in [q.uniform(0, 6.3) for _ in range(6)]]
    # The kerb, with a rounder worn edge, and a drain cut into it
    curb = ground('#d9ac9a', '#bb8e8a', .75); [box((i+.5)*1.7, -1.62, -.34, 1.685, .24, .36, curb, .035) for i in range(-3, 15)]
    # Setts: three rows of small stones make the gutter
    st = [ground('#7a5468', '#644258', .55, wet=.6), ground('#87606f', '#6c485e', .55, wet=.6), ground('#6a475f', '#573850', .5, wet=.6)]; w_ = T_/92
    for j in range(3):
        for i in range(-20, 112): box((i+.5+(j % 2)*.5)*w_, -1.84-j*.17, -.3, w_-.022, .15, .145+.006*(((i % 92)*13+j*7) % 5)/2, st[((i % 92)*5+j*3+((i % 92)//7)) % 3], .02)
    road = ground('#5e3c56', '#4b2f50', .62, scale=.9, bump=.7, fine=30); flat([(-8, -2.26), (-8, -20), (T_+8, -20), (T_+8, -2.26)], -.16, road); flat([(-8, -1.7), (-8, -2.3), (T_+8, -2.3), (T_+8, -1.7)], -.2, mat('#2f1c38'))
    for y_, w2 in ((-3.35, .42), (-5.0, .42), (-6.3, .42), (-7.9, .42)): flat([(-8, y_-w2/2), (T_+8, y_-w2/2), (T_+8, y_+w2/2), (-8, y_+w2/2)][::1], -.1585, ground('#563752', '#472a4b', .46, scale=.9, bump=.35))   # where the wheels go
    tar, tar2 = ground('#432a48', '#38223f', .5, bump=.5), mat('#2f1c36', rough=.35)
    for x, y, w, d in (((8.6, -3.6, 1.9, .9),) if K_ == 'a' else ((14.0, -5.4, 2.4, 1.0), (3.4, -3.0, 1.1, .7))): flat([(x-w/2, y-d/2), (x+w/2, y-d/2+.03), (x+w/2-.03, y+d/2), (x-w/2+.02, y+d/2)], -.156, tar); [path([a, b], [(.022, .006)]*2, tar2, 6) for a, b in (((x-w/2, y-d/2, -.156), (x+w/2, y-d/2, -.156)), ((x+w/2, y-d/2, -.156), (x+w/2, y+d/2, -.156)), ((x+w/2, y+d/2, -.156), (x-w/2, y+d/2, -.156)), ((x-w/2, y+d/2, -.156), (x-w/2, y-d/2, -.156)))]
    for x, y, l, a in (((13.0, -2.6, 3.2, -.35), (3.0, -4.8, 2.6, .2)) if K_ == 'a' else ((8.2, -2.8, 3.0, -.3), (17.0, -3.2, 2.2, -.9))):   # long cracks, filled with tar
        p = [(x, y, -.156)]
        for i in range(12): a += q.uniform(-.35, .35); p.append((min(T_-.4, p[-1][0]+l/12*math.cos(a)), p[-1][1]+l/12*math.sin(a), -.156))
        path(p, [(.024*min(1, .25+i*.4, .25+(12-i)*.4), .006) for i in range(13)], tar2, 6)
    pt = ground('#e6c6a4', '#a9808a', .7, scale=5); [box((i+.25)*3.4, -4.25, -.17, 1.7, .2, .018, pt, .004) for i in range(-1, 8)]
    for X in ((5.1,) if K_ == 'a' else (12.2,)):   # the drain
        box(X, -1.93, -.19, .95, .36, .05, dark, .01); [box(X-.41+.091*k, -1.93, -.15, .04, .33, .03, mat('#7d6480', rough=.4), .005) for k in range(10)]; box(X, -1.735, -.12, .8, .03, .09, dark, 0)
    x, y = (16.2, -3.35) if K_ == 'a' else (6.6, -5.3); lathe((x, y, -.165), [(0, .012), (.44, .012), (.46, .022), (.55, .022), (.57, 0)], iron, 48)
    for i in range(-4, 5):
        for j in range(-4, 5):
            if i*i+j*j < 17 and (i+j) % 2 == 0: box(x+i*.095, y+j*.095, -.153, .07, .07, .012, mat('#7d6480', rough=.38), .004)
    flat([(-8, .2), (-8, -1.7), (T_+8, -1.7), (T_+8, .2)], -.03, mat('#7d5262', rough=.9))   # between the slabs
    pud = mat('#3a2446', rough=.3); pud.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 1.0; rim = mat('#452b48', rough=.4)
    for x, y, a, b in (((3.5, -2.62, 1.0, .24), (14.4, -2.5, 1.35, .2), (18.7, -3.5, .5, .15)) if K_ == 'a' else ((9.6, -2.55, 1.2, .22), (16.6, -2.7, .8, .26), (1.7, -3.55, .55, .14))):   # rain that stayed by the gutter
        P = [(math.cos(t)*(1+.12*math.sin(3*t+x)+.07*math.sin(5*t+y*9)), math.sin(t)*(1+.14*math.sin(2*t+x)+.08*math.sin(5*t))) for t in [2*pi*i/64 for i in range(64)]]; flat([(x+u*(a+.07), y+v*(b+.05)) for u, v in P], -.1572, rim); flat([(x+u*a, y+v*b) for u, v in P], -.1562, pud)
    leaves(70, -2.2, -1.76, -.145); leaves(26, -1.5, -.1, .0); leaves(16, -3.6, -2.3, -.155); leaves(24, -1.5, -.05, .0, 11.0 if K_ == 'a' else 5.2)
    tk = mat('#f0dcb8', rough=.9); [setattr(box(x, y, .006, .11, .055, .003, tk, 0, turn=a), 'name', 'ticket') for x, y, a in ((2.7, -1.2, .5), (13.4, -.4, -.4), (18.8, -1.0, 1.1))]
    for i in range(-1, 5): o = add([(i*5.1+.6, 1.2, 0), (i*5.1+3.6, 1.2, 0), (i*5.1+3.6, 1.2, 3.2), (i*5.1+.6, 1.2, 3.2)], [(0, 1, 2, 3)], [mat('#ffb26a', glow=1.1)], smooth_=False); o.visible_camera = False   # lit house fronts, to lie in the wet places
    x0, wide = 0, T_
if K_ == 'cross':   # a crossing: worn white bars from the kerb to the other side
    pt = ground('#f0d9bc', '#c9a498', .7, scale=4, bump=.6); [flat([(i*.78+.0, -9), (i*.78+.44, -9), (i*.78+.44, -2.34), (i*.78+.0, -2.34)], 0, pt) for i in range(5)]; x0, wide = -.2, 4.0
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(wide, HH); a = pi/6; dirv = Vector((0, math.cos(a), -math.sin(a))); upv = Vector((0, math.sin(a), math.cos(a))); cam.location = Vector((x0+wide/2, 0, 0))-upv*(HH/2)-dirv*30; cam.rotation_euler = (pi/2-a, 0, 0); P2 = 160; setup(round(wide*P2), round(HH*P2), K_ not in 'ab')
if wide < HH: cam.data.sensor_fit = 'VERTICAL'
world('#a87c94', .8); light('SUN', (-6, -9, 11), '#ffdcb8', 1.5, .15, (0, 0, 0)); shoot('street_'+K_)
