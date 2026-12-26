# The tall masts her lanterns hang from, and the dark lamps on the roofs that she lights herself. Same light and camera as dt8.py.
# Run: <python with bpy> high.py <out> <top|seg|base (add _tube or _wood)|rlamp:D|rlamp:L> <samples>
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dt8.py')).read(); A_ = sys.argv[2]; sys.argv[2] = 'none'; A_, KIND = (A_.split('_')+[''])[:2]; exec(compile(src, 'dt8.py', 'exec'))
m = mat('#4a2b40', rough=.42); br = mat('#c98a3f', rough=.28); PX = 3.6; HW = .42
def cam(x0, x1, z0, z1, pm=60):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = max(x1-x0, z1-z0); c.location = ((x0+x1)/2, -30, (z0+z1)/2); c.rotation_euler = (pi/2, 0, 0); setup(round((x1-x0)*pm), round((z1-z0)*pm), True)
    world('#b08aa4', .8); light('SUN', (-6, -9, 11), '#ffdcb8', 2.3, .12, (0, 0, 0)); light('SUN', (6, 6, 5), '#ff9a68', 1.8, .2, (0, 0, 0))
def lattice(z0, z1, step=2.0):
    for sx in (-1, 1):
        for sy in (-1, 1): box(PX+sx*HW, sy*HW, z0, .13, .13, z1-z0, m, .02)
    n = round((z1-z0)/step)
    for i in range(n):
        a, b = z0+i*step, z0+(i+1)*step
        for y in (-HW, HW): path([(PX-HW, y, a), (PX+HW, y, b)], [.04, .04], m, 8); path([(PX+HW, y, a), (PX-HW, y, b)], [.04, .04], m, 8); path([(PX-HW, y, a), (PX+HW, y, a)], [.05, .05], m, 8)
    for i in range(round((z1-z0)/.5)): path([(PX+HW+.05, -HW-.1, z0+.25+i*.5), (PX+HW+.05, HW+.1, z0+.25+i*.5)], [.03, .03], m, 6)   # rungs for the lamplighter
if KIND == 'tube':   # a riveted iron tube, painted park green
    m = mat('#234a4c', rough=.4)
    def lattice(z0, z1, step=2.0):
        path([(PX, 0, z0), (PX, 0, z1)], [.25, .25], m, 28); k = math.ceil((z0-.01)/2)*2
        while k <= z1: lathe((PX, 0, k-.12), [(.24, 0), (.37, 0), (.37, .24), (.24, .24)], m if k % 4 else br, 28); [ball((PX+.26*math.cos(a), .26*math.sin(a), k+.3), .045, m, 8, 6) for a in [pi*j/4 for j in range(8)]]; k += 2
if KIND == 'wood':   # two tarred timbers bolted together, like a ship's mast
    m2 = mat('#6b4238', rough=.8, bump=.35, bs=9)
    def lattice(z0, z1, step=2.0):
        for s in (-1, 1): path([(PX+s*.42, 0, z0), (PX+s*.42, 0, z1)], [.2, .2], m2, 20)
        k = math.ceil((z0-.01)/2)*2
        while k <= z1: box(PX, -.2, k-.13, 1.5, .16, .26, m2, .03); [ball((PX+s*.42, -.31, k), .07, br, 10, 8) for s in (-1, 1)]; k += 2
        for i in range(round((z1-z0)/.5)): path([(PX-.3, 0, z0+.25+i*.5), (PX+.3, 0, z0+.25+i*.5)], [.03, .03], m, 6)
if A_ == 'top':
    Z = 1.5; lattice(-8, Z)
    box(PX, 0, Z, 1.3, 1.3, .14, m, .03); box(PX, 0, Z+.14, 1.05, 1.05, .1, br, .03)
    lathe((PX, 0, Z+.2), [(0, 0), (.3, 0), (.24, .3), (.15, .5), (.13, 1.5), (.2, 1.56), (.2, 1.7), (.13, 1.76), (.1, 2.2), (.03, 2.5), (0, 2.5)], m, 28); ball((PX, 0, Z+2.75), .17, br, 20, 12)
    # the arm: up out of the post, over, and down to a hook right above the lantern
    pts = [(PX-.05, 0, Z+.9), (PX-.7, 0, Z+1.35), (PX-1.7, 0, Z+1.62), (PX-2.6, 0, Z+1.45), (PX-3.25, 0, Z+.75), (PX-3.6, 0, Z-.35), (PX-3.6, 0, Z-1.0)]
    def cat(P, k=10):
        o = []; P = [Vector(p) for p in P]; Q = [P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]
        for i in range(1, len(Q)-2):
            for j in range(k): t = j/k; o.append(.5*((2*Q[i])+(Q[i+1]-Q[i-1])*t+(2*Q[i-1]-5*Q[i]+4*Q[i+1]-Q[i+2])*t*t+(3*Q[i]-Q[i-1]-3*Q[i+1]+Q[i+2])*t**3))
        return o+[P[-1]]
    c = cat(pts); path(c, [.13-.05*i/len(c) for i in range(len(c))], m, 16)
    path(cat([(PX-.4, 0, Z+.1), (PX-1.3, 0, Z+.55), (PX-2.0, 0, Z+1.52)]), [.055]*21, m, 12)
    sp = [(PX-1.12+.34*(1-i/40)*math.cos(i*.32), 0, Z+1.05+.34*(1-i/40)*math.sin(i*.32)) for i in range(38)]; path(sp, [.045]*38, br, 10)   # a scroll in the corner
    lathe((0, 0, Z-1.06), [(0, 0), (.16, 0), (.2, .1), (.16, .22), (.09, .26)], br, 24); path([(0, 0, Z-1.0), (0, 0, Z-1.5)], [.05, .05], m, 10)
    path([(.16*math.sin(a), 0, Z-1.62+.13*math.cos(a)) for a in [2*pi*i/24 for i in range(25)]], [.045]*25, br, 10)
    cam(-1, 5, -8, 5)
elif A_ == 'seg': lattice(-2, 6); cam(-1, 5, 0, 4)
elif A_ == 'base':
    lattice(0, 6); st = mat('#a97b78', rough=.85, bump=.3, bs=18); box(PX, 0, 0, 2.0, 1.8, .5, st, .06); box(PX, 0, .5, 1.6, 1.5, .25, st, .05)
    [box(PX+sx*HW, -HW-.06, .75, .26, .2, .35, m, .03) for sx in (-1, 1)]; box(PX, -.62, 1.2, .7, .06, .5, br, .02); cam(-1, 5, 0, 4)
elif A_ == 'balloon':   # a small paper balloon: what carries the lanterns that have no mast
    pr = [(0, 0), (.42, 0), (.62, .35), (1.05, 1.1), (1.38, 1.9), (1.42, 2.5), (1.2, 3.1), (.75, 3.5), (.3, 3.68), (0, 3.72)]
    P = pr; pr = [P[0]]
    for i in range(len(P)-1):
        a, b, c, d = P[max(1, i-1)] if i > 1 else P[i], P[i], P[i+1], P[min(len(P)-1, i+2)]
        for j in range(1, 7): u = j/6; pr.append(tuple(max(0, .5*(2*b[k]+(c[k]-a[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(3*b[k]-a[k]-3*c[k]+d[k])*u**3)) for k in (0, 1)))
    C = ['#e8b06a', '#f3d9a8']; n = 12
    for k in range(n):
        a0, a1 = 2*pi*k/n, 2*pi*(k+1)/n; vs = []; fs = []; Q = 5
        for r, z in pr:
            for j in range(Q+1): a = a0+(a1-a0)*j/Q; q = r*(1+.05*math.sin(pi*j/Q)); vs.append((q*math.cos(a), q*math.sin(a), z+1.2))
        for i in range(len(pr)-1):
            for j in range(Q): b = i*(Q+1)+j; fs.append((b, b+1, b+Q+2, b+Q+1))
        me = bpy.data.meshes.new('g'); me.from_pydata(vs, [], fs); me.materials.append(mat(C[k % 2], rough=.7, glow=.22)); o = bpy.data.objects.new('g', me); sc.collection.objects.link(o); [setattr(p, 'use_smooth', True) for p in me.polygons]
    lathe((0, 0, 1.12), [(.4, 0), (.46, 0), (.46, .14), (.4, .14)], br, 32)
    for k in range(4): a = pi/4+k*pi/2; path([(.42*math.cos(a), .42*math.sin(a), 1.15), (0, 0, .05)], [.025, .025], m, 6)
    path([(.12*math.sin(a), 0, .1*math.cos(a)) for a in [2*pi*i/24 for i in range(25)]], [.035]*25, br, 8); light('POINT', (0, -.2, 1.7), '#ffc684', 60, .2); cam(-1.6, 1.6, -.15, 5.05)
else:
    on = A_.endswith('L'); g = mat('#ffc672', glow=1.1, rough=.3) if on else mat('#9aa6c4', rough=.12)
    for a in (pi/6, 5*pi/6, 3*pi/2): path([(0, 0, .9), (.75*math.cos(a), .75*math.sin(a), 0)], [.05, .05], m, 10); lathe((.75*math.cos(a), .75*math.sin(a), 0), [(0, 0), (.13, 0), (.1, .08), (0, .08)], m, 16)   # three feet on the roof
    lathe((0, 0, .5), [(0, 0), (.13, 0), (.13, .3), (.17, .36), (.17, .5), (.1, .56), (.085, 3.75), (.14, 3.8), (.14, 3.95), (.09, 4.0), (.09, 4.2), (.2, 4.32), (.34, 4.42), (.34, 4.52)], m, 28)
    for z in (.93, 4.38): lathe((0, 0, z), [(.05, -.05), (.18, -.05), (.2, 0), (.18, .05), (.05, .05)], br, 28)
    # the bar she catches: worn bright by hands
    path([(-1.25, 0, 4.0), (1.25, 0, 4.0)], [.07, .07], br, 14); [ball((s*1.25, 0, 4.0), .12, br, 16, 10) for s in (-1, 1)]; [path([(s*.95, 0, 4.0), (s*.1, 0, 3.35)], [.035, .035], m, 8) for s in (-1, 1)]
    lathe((0, 0, 5.0), [(.3, 0), (.58, 1.3), (0, 1.3)], g, 6)
    [path([(.31*math.cos(k*pi/3), .31*math.sin(k*pi/3), 4.98), (.6*math.cos(k*pi/3), .6*math.sin(k*pi/3), 6.32)], [.036, .036], m, 8) for k in range(6)]; [path([(r*math.cos(k*pi/3), r*math.sin(k*pi/3), z), (r*math.cos((k+1)*pi/3), r*math.sin((k+1)*pi/3), z)], [.04]*2, m, 8) for k in range(6) for z, r in ((5.02, .33), (6.28, .6))]
    lathe((0, 0, 6.3), [(0, 0), (.78, 0), (.82, .07), (.76, .1), (.42, .38), (.28, .46), (.26, .6), (.3, .63), (.14, .76), (0, .8)], m, 6); ball((0, 0, 7.15), .1, br, 16, 10)
    if on: ball((0, 0, 5.6), (.16, .16, .3), mat('#fff0c4', glow=4)); light('POINT', (0, -.8, 5.5), '#ffc684', 110, .3)
    cam(-1.8, 1.8, -.1, 7.4)
shoot({'top': 'mast_top', 'seg': 'mast_seg', 'base': 'mast_base', 'rlamp:D': 'rlamp_D', 'rlamp:L': 'rlamp_L', 'balloon': 'balloon'}[A_] + ('_'+KIND if KIND else ''))
