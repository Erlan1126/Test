# What stands on Downtown's sidewalk: something real outside every shop, and what a street has at the kerb. Same light and materials as the houses (dt8.py).
# Real metres here; the game's people are a quarter taller, so a picture of 100 pixels a metre is drawn at 80 pixels for each metre of the game.
# x 0: middle, y 0: where it stands (the wall is behind, +y), looked at from 14 degrees above. Run: <python with bpy> sidewalk.py <out> <name,name,...|all> <samples>
import os, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dt8.py')).read(); NAMES_ = sys.argv[2]; sys.argv[2] = 'none'; exec(compile(src, 'dt8.py', 'exec')); LIT[0] = True
iron = mat('#4a2e44', rough=.45); brass_ = mat('#e0ac56', rough=.3); wd = mat('#a8704c', bump=.3, bs=14); wd2 = mat('#8a5238', bump=.3, bs=14); pale = mat('#c99566', bump=.3, bs=12); cream = mat('#f0dcb8', rough=.7); zinc = mat('#a9a3b4', rough=.35); rub = mat('#2a1c2e', rough=.7)
def words(t, x, y, z, size, c, glow=0):   # small painted letters, not the thick ones over the shops
    if 'font' not in MATS: MATS['font'] = bpy.data.fonts.load(os.environ['FONT'])
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.font = MATS['font']; cu.size = size; cu.extrude = .003; cu.offset = .002*size/.17; cu.align_x = 'CENTER'; cu.space_character = 1.06; cu.materials.append(mat(c, glow=glow)); o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (pi/2, 0, 0)
def crate(x, y, z, w=.55, d=.4, h=.32, m=None, tilt=0):   # slats, open on top
    m = m or wd; P_ = bpy.data.objects.new('p', None); sc.collection.objects.link(P_); O_ = [box(0, 0, .0, w-.02, d-.02, .03, wd2, 0)]
    for k in range(3): O_ += [box(0, s*(d/2-.012), .02+k*h/3, w, .024, h/3-.022, m, .006) for s in (-1, 1)]+[box(s*(w/2-.012), 0, .02+k*h/3, .024, d-.05, h/3-.022, m, .006) for s in (-1, 1)]
    O_ += [box(s*(w/2-.03), e*(d/2-.04), .0, .045, .045, h, wd2, .004) for s in (-1, 1) for e in (-1, 1)]
    for o in O_: o.parent = P_
    P_.location = (x, y, z); P_.rotation_euler = (tilt, 0, 0); return P_
def heap(x, y, z, w, d, r, c, seed, n=(6, 4), up=.0):
    q = random.Random(seed)
    for i in range(n[0]):
        for j in range(n[1]): ball((x-w/2+w*(i+.5)/n[0]+q.uniform(-.01, .01), y-d/2+d*(j+.5)/n[1], z+up*j+q.uniform(0, .02)), r*q.uniform(.9, 1.08), mat(q.choice(c), rough=.45), 14, 9)
def pot(x, y, r, h, c='#c0664a'): lathe((x, y, 0), [(0, 0), (r*.7, 0), (r*.95, h*.84), (r*1.08, h*.84), (r*1.08, h), (r*.86, h), (r*.8, h*.8), (0, h*.8)], mat(c, rough=.7), 28)
def bush(x, y, z, r, seed, c=('#4d7a50', '#6f9455', '#88a65a')):   # a clipped round tree: many small leaves
    q = random.Random(seed); vs, fs, ix = [], [], []
    for _ in range(900):
        d = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized(); p = Vector((x, y, z))+d*r*(.8+.24*q.random()); n = (d+Vector((q.uniform(-.7, .7), q.uniform(-.7, .7), q.uniform(-.7, .7)))).normalized(); u = n.orthogonal().normalized(); v = n.cross(u); t = q.uniform(0, 6.3); u, v = u*math.cos(t)+v*math.sin(t), v*math.cos(t)-u*math.sin(t); k = r*q.uniform(.12, .2); b = len(vs)
        vs += [p-u*k*1.3, p-v*k*.6, p+u*k*1.3, p+v*k*.6]; fs.append((b, b+1, b+2, b+3)); ix.append(int(q.random()*len(c)))
    add(vs, fs, [mat(a, rough=.65) for a in c], ix, smooth_=False); ball((x, y, z), r*.82, mat('#36583f', rough=.8), 20, 12)
def ring(p, r, t, m, n=36, ax='y'): return path([(p[0]+r*math.cos(a), p[1], p[2]+r*math.sin(a)) if ax == 'y' else (p[0]+r*math.cos(a), p[1]+r*math.sin(a), p[2]) for a in [2*pi*i/n for i in range(n+1)]], [t]*(n+1), m, 8)
def wheel(x, y, r, sp=12, t=.022): ring((x, y, r), r-t, t, rub, 40); ring((x, y, r), r-t*2.4, .008, zinc, 40); [path([(x, y, r), (x+(r-t*2)*math.cos(a), y, r+(r-t*2)*math.sin(a))], [.0045]*2, zinc, 4) for a in [2*pi*i/sp for i in range(sp)]]; ball((x, y, r), .03, zinc, 10, 8)
def bike(x, y, c, k=1.0, basket=True, d=1):
    m = mat(c, rough=.3); r = .33*k; P = lambda a, b: (x+d*a*k, y, b*k); L = lambda a, b, w=.017: path([P(*a), P(*b)], [w*k]*2, m, 8); wheel(x-d*.52*k, y, r); wheel(x+d*.52*k, y, r)
    L((-.52, .33), (-.14, .3)); L((-.52, .33), (-.2, .74), .012); L((-.14, .3), (-.24, .84)); L((-.14, .3), (.34, .68)); L((-.21, .74), (.33, .76)); L((.32, .84), (.38, .6)); path([P(.38, .62), P(.44, .45), P(.52, .33)], [.014*k]*3, m, 8)
    path([P(.31, .84), P(.29, .96), P(.36, .99)], [.012*k]*3, zinc, 8); path([(x+d*.36*k, y-.22*k, .97*k), (x+d*.3*k, y-.1*k, .99*k), (x+d*.3*k, y+.1*k, .99*k), (x+d*.36*k, y+.22*k, .97*k)], [.013*k]*4, zinc, 8); box(x-d*.26*k, y, .85*k, .24*k, .13*k, .055*k, mat('#7a4632', rough=.6), .025)
    for q in (-.52, .52): path([P(q+.37*math.cos(a), .33+.37*math.sin(a)) for a in [pi*(.12+.78*i/12) for i in range(13)]], [(.03*k, .008*k)]*13, m, 8)
    ring((x-d*.14*k, y-.03, .3*k), .08*k, .009, zinc, 20); path([P(-.14, .3), P(-.08, .17)], [.009*k]*2, zinc, 6); ball(P(.44, .7), .045*k, mat('#ffe9bc', glow=.6), 14, 10)
    if basket: lathe((x+d*.52*k, y, .72*k), [(0, 0), (.12*k, 0), (.16*k, .2*k), (.15*k, .2*k), (.11*k, .02), (0, .02)], mat('#c99a62', bump=.6, bs=40), 20)
def aboard(x, y, lines, c='#33283f', w=.62, h=.95):
    for s, a in ((-1, .16), (1, -.16)):
        o = box(0, 0, 0, w, .035, h, wd, .01); o.location = (x, y+s*.16, 0); o.rotation_euler = (-a if s < 0 else -a, 0, 0)
        if s < 0: q = box(0, -.022, .12, w-.1, .01, h-.2, mat(c, rough=.9), 0); q.parent = o
    for i, (t, z, sz) in enumerate(lines): words(t, x, y-.215+.16*z, z, sz, '#ffe9c4', .25); bpy.data.objects[-1].rotation_euler
def bags(x, y, w, h, c, seed): q = random.Random(seed); m = mat(c, bump=.4, bs=9); lathe((x, y, 0), [(0, 0), (w*.8, .0), (w, h*.2), (w*.98, h*.5), (w*.62, h*.8), (w*.2, h*.88), (w*.3, h), (0, h*.96)], m, 26); ring((x, y, h*.88), w*.2, .014, mat('#7a4a38'), 18, 'z')
A = {}
def P_(f): A[f.__name__] = f; return f
@P_
def flowers_a():
    for k in range(3): box(0, .32-k*.27, 0, 1.75, .27, .62-k*.22, wd if k % 2 else pale, .012)
    q = random.Random(2); C = [['#ff8f6b', '#ffb48a'], ['#ffd36b', '#ffe9a8'], ['#e87a9a', '#f5b0c0'], ['#f4e6d8', '#ffd9b8'], ['#b07ac0', '#d8a8dc'], ['#e8604c', '#ff9a7a']]
    for k in range(3): [bunch(-.68+i*.34, .32-k*.27, .62-k*.22, .78, k*9+i, C[(i*2+k) % 6]) for i in range(5)]
@P_
def flowers_b():
    for i, (x, s, c) in enumerate(((-.62, 1.15, ['#ffd36b', '#ffe9a8']), (-.2, 1.3, ['#e87a9a', '#f5b0c0']), (.2, 1.0, ['#ff8f6b', '#f4e6d8']))): bunch(x, .05-.12*(i % 2), 0, s, 40+i, c)
    lathe((.72, .1, 0), [(0, 0), (.24, 0), (.29, .3), (.31, .3), (.31, .33), (.26, .33), (0, .28)], zinc, 32); leafy(.72, .1, .3, .7, 8, '#ffcf6b')
@P_
def newspapers_a():
    for z in (.18, .55, .92): box(0, .1+.05*z, z, 1.3, .3, .03, iron, .005); box(0, -.05+.05*z, z, 1.3, .015, .09, iron, .003)
    for x in (-.65, .65): path([(x, .25, 0), (x, .28, 1.35)], [.018]*2, iron, 8); path([(x, -.12, 0), (x, .1, 1.3)], [.016]*2, iron, 8)
    q = random.Random(5)
    for r, z in enumerate((.21, .58, .95)):
        for i in range(4): o = box(-.48+i*.32, .1+.05*z, z, .27, .035, .32, mat(['#f3e4c8', '#e8d3b4', '#f0c9a0', '#dcd0d4'][(i+r) % 4], rough=.9), .003); o.rotation_euler = (-.3, 0, 0); b = box(-.48+i*.32, .1+.05*z-.024, z+.19, .21, .008, .08, mat(['#5f7f92', '#b5603f', '#53406b', '#5f8f6a'][(i*3+r) % 4]), 0); b.rotation_euler = (-.3, 0, 0); [setattr(box(-.48+i*.32, .1+.05*z-.022, z+.05+k*.035, .21, .006, .012, mat('#8a7480'), 0), 'rotation_euler', (-.3, 0, 0)) for k in range(4)]
@P_
def newspapers_b():
    q = random.Random(3)
    for x, n in ((-.42, 13), (.02, 8)): [box(x+q.uniform(-.008, .008), 0, .035*i, .38, .28, .032, mat(['#f3e4c8', '#e6d0b2'][i % 2], rough=.9), .004) for i in range(n)]; h = n*.035; path([(x, -.146, 0), (x, -.146, h+.004), (x, .146, h+.004)], [.007]*3, wd2, 6); path([(x-.196, 0, h+.004), (x+.196, 0, h+.004)], [.007]*2, wd2, 6)
    box(-.42, 0, 13*.035, .2, .1, .07, mat('#b86a4a', bump=.3, bs=20), .008)
    [path([(.62+a, b, 0), (.62+a*.7, b*.7, .5)], [.018]*2, wd, 8) for a in (-.15, .15) for b in (-.13, .13)]; lathe((.62, 0, .48), [(0, 0), (.18, 0), (.18, .04), (0, .05)], wd, 28); lathe((.62, 0, .53), [(0, 0), (.13, 0), (.13, .012), (.1, .02), (.09, .09), (0, .1)], mat('#4a5a80', bump=.3, bs=20), 24)
@P_
def diner_a():
    aboard(-.45, 0, [('Soup', .66, .2), ('all night', .47, .12)]); lathe((.42, .05, 0), [(0, 0), (.2, 0), (.2, .03), (.03, .05), (.03, .68), (.36, .69), (.36, .72), (0, .72)], mat('#c9504a', rough=.35), 40); ring((.42, .05, .705), .36, .02, zinc, 40, 'z')
    lathe((.34, -.05, .72), [(0, 0), (.09, 0), (.1, .012), (0, .012)], cream, 20); lathe((.34, -.05, .73), [(0, 0), (.035, 0), (.055, .07), (.045, .07), (0, .06)], cream, 20); lathe((.56, .06, .72), [(0, 0), (.035, 0), (.035, .1), (.02, .13), (0, .13)], zinc, 16)
@P_
def diner_b():
    for x in (-.42, .4): lathe((x, 0, 0), [(0, 0), (.17, 0), (.17, .025), (.03, .05), (.03, .52), (.18, .54), (.2, .57), (.2, .62), (.17, .65), (0, .66)], mat('#c9504a', rough=.35), 36); ring((x, 0, .56), .195, .013, zinc, 36, 'z'); ring((x, 0, .22), .12, .012, zinc, 24, 'z')
    pot(0, .12, .2, .32, '#5f8f92'); leafy(0, .12, .28, .6, 21, None)
@P_
def shoes_a():
    box(-.3, .1, 0, .62, .5, .3, wd2, .015); box(-.3, .12, .3, .56, .46, .05, mat('#a23a40', rough=.6), .025); o = box(-.3, .36, .32, .56, .06, .62, wd2, .02); o = box(-.3, .32, .44, .48, .04, .42, mat('#a23a40', rough=.6), .03); [path([(-.3+s*.29, .34, .58), (-.3+s*.3, -.08, .56), (-.3+s*.3, -.1, .3)], [.022]*3, wd, 10) for s in (-1, 1)]; box(-.3, -.32, 0, .3, .24, .16, wd, .01); box(-.3, -.32, .16, .14, .26, .06, iron, .02)
    for i, c in enumerate(('#7a3b32', '#4a5a80', '#a8704c')): shoe(.3+i*.3, -.02, 0, c)
def shoe(x, y, z, c, tall=False):   # its nose to the left
    m = mat(c, rough=.3); path([(x+.075, y, z+.075), (x+.03, y, z+.075), (x-.05, y, z+.055), (x-.1, y, z+.045)], [(.042, .06), (.045, .062), (.043, .038), (.032, .026)], m, 14); path([(x+.06, y, z+.07), (x+.055, y, z+(.34 if tall else .15))], [(.045, .05), (.05, .056)], m, 14); box(x-.01, y, z, .24, .085, .02, rub, .008); box(x+.075, y, z-.0, .07, .08, .035, rub, .006)
@P_
def shoes_b():
    box(0, .1, .42, 1.25, .3, .03, wd, .006); box(0, .1, .12, 1.25, .3, .03, wd, .006); [box(s*.6, .1, 0, .04, .3, .72, wd2, .008) for s in (-1, 1)]
    for i, (c, t) in enumerate((('#7a3b32', 1), ('#33304a', 0), ('#a8704c', 1), ('#5a3a3c', 0), ('#8e3440', 0))): shoe(-.46+i*.24, .1, .45, c, t)
    for i, (c, t) in enumerate((('#33304a', 0), ('#a8704c', 0), ('#7a3b32', 0), ('#c08a5a', 0), ('#4a5a4c', 0))): shoe(-.46+i*.24, .1, .15, c, t)
@P_
def records_a():
    q = random.Random(9); [path([(x+s*.2, y, 0), (x-s*.12, y, .5)], [.018]*2, wd2, 8) for x in (-.45, .45) for y in (-.12, .18) for s in (-1, 1)]; box(0, .03, .5, 1.4, .44, .035, wd, .008)
    for k, x in enumerate((-.44, .02, .48)): crate(x, .03, .535, .42, .36, .2, pale); [setattr(box(x, -.09+i*.027, .56, .33, .014, .33, mat(q.choice(['#e07a55', '#5f9a92', '#ffd36b', '#8e3440', '#4a5a80', '#f0dcb8', '#b07ac0', '#3a2a44']), rough=.6), 0), 'rotation_euler', (q.uniform(-.24, -.1), 0, 0)) for i in range(9)]
@P_
def records_b():
    box(0, .05, 0, .72, .5, .46, wd2, .015); [box(0, -.205, z, .64, .012, .17, wd, .01) for z in (.04, .25)]; box(0, .05, .46, .48, .42, .15, mat('#7a3b32', rough=.35), .02); lathe((0, .03, .61), [(0, 0), (.19, 0), (.19, .02), (0, .02)], mat('#1f1626', rough=.25), 36); lathe((0, .03, .632), [(0, 0), (.06, 0), (0, .003)], mat('#e07a55'), 20)
    path([(.2, .2, .62), (.22, .22, .85), (.1, .12, .98), (0, -.0, 1.02)], [.02, .025, .035, .05], brass_, 14)
    V = Vector((-.75, -.5, .42)).normalized(); U = V.orthogonal().normalized(); W_ = V.cross(U); B0 = Vector((.02, .02, 1.01)); pr = [(0, .045), (.1, .06), (.2, .1), (.29, .17), (.35, .26), (.37, .3)]; n = 32; add([B0+V*a+(U*math.cos(2*pi*i/n)+W_*math.sin(2*pi*i/n))*r*(1+.05*math.cos(8*2*pi*i/n)) for a, r in pr for i in range(n)], [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(pr)-1) for i in range(n)], [brass_], solid=.012)
    [box(-.62+i*.04, .12, 0, .02, .34, .34, mat(c), 0, rot=-.12) for i, c in enumerate(('#e07a55', '#5f9a92', '#ffd36b', '#4a5a80'))]
@P_
def pharmacy_b():
    for x in (-.62, .62): lathe((x, 0, 0), [(0, 0), (.17, 0), (.21, .36), (.23, .36), (.23, .4), (.18, .4), (0, .36)], mat('#3f6a72', rough=.5), 32); path([(x, 0, .36), (x+.01, 0, .85)], [.022]*2, wd2, 8); bush(x, 0, 1.06, .27, int(x*10)+20)
@P_
def keys_a():   # a big key that stands for the shop
    m = brass_; box(0, 0, 0, .5, .34, .08, wd2, .015); path([(0, 0, .06), (0, 0, .92)], [.035]*2, m, 14); ring((0, 0, 1.08), .16, .04, m, 32); [box(.1, 0, z, .2, .05, .07, m, .012) for z in (.22, .36)]; [ring((0, 0, z), .05, .016, m, 20, 'z') for z in (.82, .9)]
    box(.62, .02, 0, .5, .26, .24, mat('#8e3440', rough=.4), .015); path([(.42, .02, .24), (.42, .02, .33), (.82, .02, .33), (.82, .02, .24)], [.014]*4, zinc, 8); path([(.5, -.04, .25), (.76, -.02, .27)], [.018]*2, wd, 8)
@P_
def keys_b():
    box(-.1, .16, 0, .95, .06, 1.05, wd2, .012); box(-.1, .12, .08, .85, .02, .9, mat('#4a5a80', rough=.8), 0); q = random.Random(4)
    for j in range(4):
        for i in range(6): x, z = -.45+i*.14, .86-j*.21; ring((x, .1, z), .024, .007, brass_ if (i+j) % 3 else zinc, 14); path([(x, .1, z-.02), (x, .1, z-.1)], [.006]*2, brass_ if (i+j) % 3 else zinc, 6)
    [path([(.62+a, b, 0), (.62+a*.7, b*.7, .46)], [.016]*2, wd, 8) for a in (-.14, .14) for b in (-.12, .12)]; lathe((.62, 0, .45), [(0, 0), (.17, 0), (.17, .035), (0, .045)], wd, 28)
def spines(x0, x1, y, z, seed, h=.24, d=.17):
    q = random.Random(seed); x = x0
    while x < x1-.05: w = q.uniform(.028, .055); hh = h*q.uniform(.78, 1); lean = -.12 if q.random() < .06 else 0; c = q.choice(['#7a3b45', '#3f6a72', '#b5603f', '#53406b', '#7f8a4e', '#e8c490', '#8e3440', '#4a5a80', '#c9954a', '#5f8f7a']); box(x+w/2, y, z, w-.003, d, hh, mat(c, rough=.7), .004, rot=lean); box(x+w/2, y-d/2-.002, z+hh*.72, w-.008, .004, .014, brass_, 0); x += w
@P_
def books_a():   # the book cart
    for z in (.42, .8): box(0, .06, z, 1.4, .34, .035, wd, .008); box(0, -.1, z+.03, 1.4, .02, .05, wd2, .004); spines(-.66, .66, .04, z+.035, int(z*100))
    [box(s*.7, .06, .3, .045, .36, .92, wd2, .01) for s in (-1, 1)]; box(0, .06, 1.2, 1.5, .4, .035, mat('#8e3440', rough=.7), .012); [ (wheel(s*.45, -.16, .2, 8, .025)) for s in (-1, 1)]; path([(.7, .06, .7), (.95, .06, .82)], [.02]*2, wd, 8)
@P_
def books_b():
    crate(-.5, 0, 0, .62, .42, .3); spines(-.77, -.24, 0, .06, 5, .33); crate(.18, .02, 0, .6, .42, .3, pale); spines(-.09, .45, .02, .06, 8, .33); q = random.Random(2)
    [box(.74+q.uniform(-.02, .02), 0, i*.05, .27, .2, .046, mat(c, rough=.7), .006, turn=q.uniform(-.2, .2)) for i, c in enumerate(('#7a3b45', '#e8c490', '#3f6a72', '#b5603f', '#53406b', '#c9954a', '#5f8f7a'))]
@P_
def clocks_a():   # a tall clock that waits for its new owner
    c = mat('#7a4632', rough=.4, bump=.15, bs=8); box(-.2, .1, 0, .52, .32, .3, c, .02); box(-.2, .1, .3, .4, .26, .78, c, .015); box(-.2, .1, 1.08, .54, .34, .5, c, .03); box(-.2, .1, 1.58, .6, .38, .06, wd2, .02); box(-.2, -.04, .38, .26, .02, .6, mat('#33203a', rough=.2), 0); path([(-.2, -.055, .95), (-.18, -.055, .58)], [.007]*2, brass_, 6)
    disc(-.18, -.05, .55, .07, brass_); disc(-.2, -.075, 1.34, .19, brass_, .015); disc(-.2, -.092, 1.34, .165, mat('#fff1d2', glow=.35), .012); path([(-.2, -.115, 1.34), (-.2, -.115, 1.46)], [.008]*2, rub, 6); path([(-.2, -.115, 1.34), (-.13, -.115, 1.38)], [.009]*2, rub, 6); [ball((-.2+.135*math.cos(a), -.108, 1.34+.135*math.sin(a)), .009, rub, 8, 6) for a in [2*pi*i/12 for i in range(12)]]
    crate(.45, 0, 0, .55, .4, .28, pale); [(disc(.45+dx, -.02+i*.05, .33, .12, m_, .03), disc(.45+dx, -.055+i*.05, .33, .1, mat('#fff1d2', glow=.2), .01)) for i, (dx, m_) in enumerate(((.12, brass_), (-.12, mat('#8e3440'))))]
@P_
def clocks_b():
    box(0, .1, 0, 1.0, .36, .5, wd2, .015); box(0, .08, .5, 1.1, .44, .03, wd, .008)
    for i, (x, r, c) in enumerate(((-.36, .15, '#5f8f7a'), (0, .19, '#e0ac56'), (.36, .14, '#8e3440'))): disc(x, 0, .55+r, r, mat(c, rough=.35), .08); disc(x, -.085, .55+r, r*.84, mat('#fff1d2', glow=.3), .01); path([(x, -.105, .55+r), (x+.02*i, -.105, .55+r+r*.6)], [.007]*2, rub, 6); path([(x, -.105, .55+r), (x+r*.45, -.105, .55+r-.03*i)], [.008]*2, rub, 6); [ball((x+s*r*.6, 0, .55+2*r), .035, brass_, 12, 8) for s in (-1, 1)]; [box(x+s*r*.5, -.02, .53, .03, .05, .05, brass_, .005) for s in (-1, 1)]
@P_
def bikes_a(): bike(-.42, .14, '#c9504a', 1, True); bike(.42, -.08, '#3f7a7c', 1, False, -1)
@P_
def bikes_b():
    bike(-.3, 0, '#e0a04a', .72, True); wheel(.62, .1, .33); path([(.3, -.12, 0), (.3, -.12, .5)], [.025]*2, iron, 10); path([(.18, -.12, .52), (.42, -.12, .52)], [.016]*2, wd, 8); path([(.3, -.12, .04), (.5, -.2, .03), (.36, -.3, .02)], [.012]*3, rub, 8)
@P_
def barber_a():
    [path([(x, y, 0), (x*.96, y, .44)], [.02]*2, wd2, 8) for x in (-.62, -.18) for y in (-.16, .2)]; box(-.4, .02, .42, .52, .42, .04, wd, .015); [path([(x, .2, .44), (x*.99-.004, .27, .95)], [.018]*2, wd2, 8) for x in (-.62, -.18)]; [box(-.4, .24+.02*k, .6+.13*k, .46, .03, .07, wd, .01) for k in range(3)]; o = box(-.4, .0, .46, .34, .25, .012, mat('#f3e4c8'), 0, turn=.2); lathe((.3, .05, 0), [(0, 0), (.24, 0), (.28, .36), (.3, .36), (.3, .4), (.25, .4), (0, .3)], mat('#c99a62', bump=.7, bs=34), 32)
    for i, c in enumerate(('#f4e6d8', '#9fc4c4', '#f4e6d8', '#e8b49a')): path([(.16+i*.09, -.1, .4), (.17+i*.09, .16, .42)], [.055]*2, mat(c, bump=.4, bs=30), 14)
@P_
def barber_b(): aboard(-.36, 0, [('Shave', .66, .17), ('and a cut', .48, .12)], '#7a3440'); pot(.4, .05, .22, .36, '#e8d3a6'); leafy(.4, .05, .32, .72, 33, '#ff8f6b')
@P_
def hardware_a():
    lathe((-.45, .1, 0), [(0, 0), (.2, 0), (.25, .22), (.25, .32), (.2, .54), (.18, .54), (.18, .3), (0, .3)], wd, 32); [ring((-.45, .1, z), r, .012, iron, 32, 'z') for z, r in ((.1, .228), (.44, .228))]
    for i, (dx, dy, c) in enumerate(((-.1, .0, '#e8c48a'), (.02, .06, '#c9504a'), (.12, -.02, '#e8c48a'))): p = (-.45+dx*2.2, .1+dy, 1.3-.06*i); path([(-.45+dx*.4, .1, .3), p], [.013]*2, pale, 8); path([p, (p[0]+dx*.1, p[1], p[2]+.24)], [(.05, .03), (.12, .04)], mat(c, bump=.8, bs=50), 14)
    for i in range(4): lathe((.2, 0, i*.075), [(.11, 0), (.12, 0), (.165, .26), (.175, .26), (.16, .255), (.11, .01), (0, .01)] if i == 3 else [(0, 0), (.12, 0), (.165, .26), (.175, .265)], zinc, 32)
    path([(.2-.16, 0, .49), (.2-.1, -.05, .66), (.2+.1, -.05, .66), (.2+.16, 0, .49)], [.007]*4, iron, 6); lathe((.66, .0, 0), [(0, 0), (.14, 0), (.14, .26), (.1, .3), (.05, .31)], mat('#5f8f7a', rough=.35), 28); path([(.78, 0, .08), (.98, 0, .34)], [.025, .018], mat('#5f8f7a', rough=.35), 10); ball((.99, 0, .35), (.045, .045, .03), mat('#5f8f7a', rough=.35), 14, 8); path([(.56, 0, .28), (.6, 0, .44), (.76, 0, .4), (.79, 0, .22)], [.012]*4, mat('#5f8f7a', rough=.35), 8)
@P_
def hardware_b():
    [path([(x, .0-.0, 0), (x*.86, .3, 1.55)], [.024]*2, pale, 10) for x in (-.62, -.24)]; [path([(-.62+.014*k, .03+.05*k*.75, .2+k*.26), (-.24-.0*k, .03+.05*k*.75, .2+k*.26)], [.016]*2, pale, 8) for k in range(5)]
    for i, (x, c) in enumerate(((.1, '#c9504a'), (.38, '#e8c48a'), (.66, '#3f7a7c'))): lathe((x, 0, 0), [(0, 0), (.12, 0), (.12, .2), (.125, .2), (.125, .215), (.1, .215), (0, .205)], zinc, 28); lathe((x, 0, .05), [(.122, 0), (.122, .1)], mat(c), 28)
    lathe((.24, 0, .215), [(0, 0), (.12, 0), (.12, .2), (.125, .2), (.125, .215), (.1, .215), (0, .19)], zinc, 28); lathe((.24, 0, .265), [(.122, 0), (.122, .1)], mat('#f0dcb8'), 28); path([(.3, 0, .42), (.44, -.04, .47)], [(.018, .01), (.014, .01)], wd, 8)
@P_
def laundry_a():   # the basket on wheels
    m = mat('#d8c8b0', bump=.5, bs=36); add([(x*(.34 if z == .22 else .42), y*(.24 if z == .22 else .3), z) for z in (.22, .72) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [m], smooth_=False, solid=.02); path([(-.43, -.31, .73), (.43, -.31, .73), (.43, .31, .73), (-.43, .31, .73), (-.43, -.31, .73)], [.018]*5, wd2, 8); [path([(s*.3, e*.2, .06), (s*.32, e*.22, .24)], [.014]*2, iron, 6) for s in (-1, 1) for e in (-1, 1)]; [ball((s*.3, e*.2, .05), (.05, .025, .05), rub, 14, 8) for s in (-1, 1) for e in (-1, 1)]
    q = random.Random(6); [ball((q.uniform(-.28, .28), q.uniform(-.16, .16), .74+q.uniform(-.03, .08)), (q.uniform(.12, .2), .13, .09), mat(q.choice(['#f6ead8', '#dfe6e6', '#f2d8c4', '#fbf4e8']), bump=.6, bs=8), 18, 12) for i in range(12)]; bags(.72, .05, .2, .62, '#a9b8c8', 1)
@P_
def laundry_b(): bags(-.5, .05, .25, .74, '#e4d2b8', 1); bags(.02, -.02, .22, .6, '#a9b8c8', 2); lathe((.55, .02, 0), [(0, 0), (.22, 0), (.27, .3), (.29, .3), (.29, .34), (.24, .34), (0, .28)], mat('#c99a62', bump=.7, bs=34), 32); [box(.55, .02, .3+i*.055, .34-.01*i, .28, .05, mat(c, bump=.3, bs=12), .022) for i, c in enumerate(('#f6ead8', '#dfe6e6', '#f2d8c4', '#fbf4e8'))]
@P_
def tailor_a():   # a coat on a stand
    [path([(-.05, 0, .12), (-.05+.3*math.cos(a), .24*math.sin(a), .02)], [.02, .015], wd2, 8) for a in (.4, 2.5, 4.4)]; path([(-.05, 0, .1), (-.05, 0, .75)], [.02]*2, wd2, 8); m = mat('#34507a', bump=.35, bs=26, sheen=.3); n = 40; pr = [(.55, .27, .19), (.75, .235, .17), (.98, .19, .14), (1.12, .22, .15), (1.28, .235, .14), (1.36, .17, .11), (1.41, .075, .07)]
    add([(-.05+a*math.cos(2*pi*i/n)*(1+(.05*math.cos(6*2*pi*i/n) if z < .8 else 0)), b*math.sin(2*pi*i/n), z) for z, a, b in pr for i in range(n)], [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(pr)-1) for i in range(n)], [m], solid=.015); lathe((-.05, 0, 1.41), [(.06, 0), (.055, .06), (.03, .09), (0, .1)], wd, 20); path([(-.05, -.155, .56), (-.05, -.16, 1.0), (-.05, -.15, 1.34)], [.008]*3, mat('#223452'), 6); [ball((-.02, -.16+.006*k, .9+k*.12), .014, brass_, 10, 8) for k in range(4)]
    [path([(-.05+s*.02, -.15, 1.02), (-.05+s*.09, -.13, 1.3), (-.05+s*.06, -.06, 1.42)], [(.03, .012), (.045, .012), (.03, .012)], mat('#4a6a96', bump=.3, bs=26), 8) for s in (-1, 1)]; [path([(-.05+s*.21, 0, 1.3), (-.05+s*.28, -.01, 1.05), (-.05+s*.27, -.03, .8)], [.065, .055, .045], m, 14) for s in (-1, 1)]
    box(.6, .04, 0, .5, .34, .3, wd2, .012); [path([(.44+i*.12, -.1, .34+.0), (.44+i*.12, .2, .36)], [.05]*2, mat(c, bump=.3, bs=26), 14) for i, c in enumerate(('#8e3440', '#e8c490', '#5f8f7a', '#53406b'))]
@P_
def tailor_b():
    [path([(s*.68, y, .03), (s*.68, 0, .12), (s*.68, 0, 1.42)], [.016]*3, brass_, 8) for s in (-1, 1) for y in (-.2, .2)]; path([(-.7, 0, 1.42), (.7, 0, 1.42)], [.016]*2, brass_, 8)
    for i, (c, l) in enumerate((('#8e3440', .92), ('#5f8f7a', .78), ('#c9954a', .96), ('#4a5a80', .84))):   # coats seen three quarters from the front
        x = -.48+i*.32; m = mat(c, bump=.35, bs=26, sheen=.3); path([(x, 0, 1.44), (x+.02, 0, 1.39), (x, 0, 1.36)], [.006]*3, zinc, 5); n = 28; pr = [(1.35-l, .15, .1), (1.35-l*.6, .12, .085), (1.35-l*.42, .115, .08), (1.2, .135, .085), (1.29, .13, .07), (1.34, .05, .045)]
        add([(x+a*math.cos(2*pi*k/n)*(1+(.06*math.cos(5*2*pi*k/n) if z < .8 else 0)), b*math.sin(2*pi*k/n), z) for z, a, b in pr for k in range(n)], [(j*n+k, j*n+(k+1) % n, (j+1)*n+(k+1) % n, (j+1)*n+k) for j in range(len(pr)-1) for k in range(n)], [m], solid=.012); [path([(x+e*.115, -.01, 1.27), (x+e*.15, -.02, 1.02), (x+e*.145, -.03, .82)], [.04, .036, .032], m, 12) for e in (-1, 1)]; path([(x+.01, -.092, 1.3), (x+.01, -.092, 1.35-l)], [.005]*2, rub, 5); [ball((x+.03, -.096, 1.12-k*.1), .011, brass_, 8, 6) for k in range(3)]
# ---- places that stand there once
@P_
def cinema_a():   # posts with a red rope: the queue
    X = (-1.2, -.4, .4, 1.2)
    for x in X: lathe((x, 0, 0), [(0, 0), (.16, 0), (.16, .02), (.04, .06), (.024, .1), (.024, .86), (.045, .88), (.045, .93), (.02, .95), (0, 1.0)], brass_, 28)
    for a in X[:-1]: path([(a+.8*u, 0, .86-.24*4*u*(1-u)) for u in [i/14 for i in range(15)]], [.028]*15, mat('#a2323c', bump=.4, bs=60), 12)
@P_
def cinema_b():   # the popcorn cart
    r = mat('#b83a3c', rough=.35); box(0, 0, .42, .95, .52, .42, r, .02); box(0, -.265, .47, .82, .012, .32, cream, .01); words('Popcorn', 0, -.285, .56, .17, '#8e2a34'); box(0, 0, .84, 1.0, .56, .035, brass_, .008); [path([(s*.46, e*.24, .86), (s*.46, e*.24, 1.42)], [.016]*2, brass_, 8) for s in (-1, 1) for e in (-1, 1)]; box(0, 0, 1.42, 1.0, .56, .04, brass_, .01)
    q = random.Random(3); [ball((q.uniform(-.4, .4), q.uniform(-.19, .19), .88+.17*(1-abs(q.uniform(-1, 1)))*q.random()+.02), .035, mat(q.choice(['#fff1cc', '#ffe2a0', '#fff8e4']), glow=.35), 8, 6) for i in range(190)]; ball((0, 0, 1.36), .05, mat('#fff0c4', glow=7), 14, 10); light('POINT', (0, -.05, 1.3), '#ffcf8a', 14, .08)
    n = 10; [add([(-.56+1.12*i/n, -.36, 1.5), (-.56+1.12*(i+1)/n, -.36, 1.5), (-.56+1.12*(i+1)/n, 0, 1.74), (-.56+1.12*i/n, 0, 1.74), (-.56+1.12*i/n, -.36, 1.41), (-.56+1.12*(i+1)/n, -.36, 1.41)], [(0, 1, 2, 3), (4, 5, 1, 0)], [r if i % 2 else cream], smooth_=False) for i in range(n)]; [wheel(s*.3, -.3, .27, 10, .025) for s in (-1, 1)]; path([(.48, 0, .72), (.78, 0, .78)], [.02]*2, wd, 8)
@P_
def hotel_a():   # the luggage trolley
    box(0, 0, .16, 1.15, .56, .05, mat('#8e2a34', rough=.8), .012); [path([(s*.54, e*.24, .2), (s*.54, e*.24, 1.25), (s*.36, e*.24, 1.5), (0, e*.24, 1.56)], [.018]*4, brass_, 10) for s in (-1, 1) for e in (-1, 1)]; path([(0, -.24, 1.56), (0, .24, 1.56)], [.018]*2, brass_, 8); [ball((s*.46, e*.2, .08), (.08, .03, .08), rub, 16, 10) for s in (-1, 1) for e in (-1, 1)]
    for x, z, w, h, c in ((-.18, .21, .7, .26, '#7a4632'), (.36, .21, .3, .42, '#3f6a72'), (-.2, .475, .56, .22, '#c9954a'), (-.24, .7, .4, .2, '#8e3440')): m = mat(c, rough=.5, bump=.1, bs=14); box(x, 0, z, w, .4, h, m, .035); [box(x+s*w*.3, -.2, z, .035, .015, h, mat('#5a3428'), .004) for s in (-1, 1)]; path([(x-.07, -.21, z+h*.62), (x-.05, -.25, z+h*.7), (x+.05, -.25, z+h*.7), (x+.07, -.21, z+h*.62)], [.012]*4, mat('#5a3428'), 8)
@P_
def fire_a():   # red buckets, and boots that wait
    [path([(s*.78, 0, 0), (s*.78, 0, .92)], [.022]*2, wd2, 8) for s in (-1, 1)]; path([(-.82, 0, .88), (.82, 0, .88)], [.024]*2, wd2, 8)
    for i in range(4): x = -.57+i*.38; path([(x-.13, -.02, .6), (x, -.02, .84), (x+.13, -.02, .6)], [.007]*3, iron, 6); lathe((x, -.02, .32), [(0, 0), (.095, 0), (.135, .28), (.145, .285), (.12, .27), (0, .24)], mat('#d0403a', rough=.35), 28); ring((x, -.02, .5), .128, .006, cream, 24, 'z')
    for i in range(3): [shoe(-.5+i*.46+d, .02, 0, '#3a2638', True) for d in (-.06, .07)]
@P_
def market_a():
    for x, z, c, k in ((-.62, 0, ['#ff9a3c', '#ffb050'], 1), (0, 0, ['#c9403a', '#e0604a'], 2), (.62, 0, ['#8fae4a', '#a8c45a'], 3), (-.31, .33, ['#f4d060', '#ffe08a'], 4), (.31, .33, ['#8a4a7a', '#a8608e'], 5)): crate(x, .04, z, .58, .42, .32, pale if k % 2 else wd); heap(x, .04, z+.3, .48, .32, .052, c, k)
    [box(1.2, .02, i*.1, .62, .4, .03, wd2, .004) for i in range(4)]
@P_
def market_b(): bags(-.62, .08, .24, .6, '#c9a87a', 4); bags(-.12, .02, .24, .55, '#b8936a', 5); crate(.5, .02, 0, .6, .42, .3); heap(.5, .02, .28, .5, .32, .085, ['#e8823a', '#d9702e', '#f09a4a'], 7, (3, 2)); heap(.5, .02, .4, .24, .14, .085, ['#e8823a'], 8, (1, 1))
@P_
def works_a():   # a trestle with its lamp left on, sand and a barrow
    [path([(s*.62-.95+e*.16, 0, 0), (s*.62-.95, 0, .82)], [.022]*2, wd2, 8) for s in (-1, 1) for e in (-1, 1)]; box(-.95, -.02, .58, 1.6, .035, .2, cream, .006); [add([(-1.68+i*.34, -.042, .585), (-1.52+i*.34, -.042, .585), (-1.42+i*.34, -.042, .775), (-1.58+i*.34, -.042, .775)], [(0, 1, 2, 3)], [mat('#c9504a')], smooth_=False) for i in range(5)]
    lathe((-.95, 0, .8), [(0, 0), (.07, 0), (.07, .03), (.05, .04), (.055, .17), (.07, .18), (.03, .23), (0, .24)], mat('#ff9a50', glow=2.2), 20); lathe((-.95, 0, .98), [(.075, 0), (.03, .06), (0, .07)], iron, 20); light('POINT', (-.95, -.25, .9), '#ff9a50', 8, .05)
    q = random.Random(8); n, r_ = 30, [(0, .42), (.2, .36), (.45, .25), (.7, .11), (.9, 0)]; add([(.45+a*.62*math.cos(2*pi*i/n)*(1+.06*math.sin(3*i)), .05+a*.36*math.sin(2*pi*i/n), z*(1+.08*math.sin(i*1.7))) for a, z in r_ for i in range(n)], [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(4) for i in range(n)][::1], [mat('#d9a878', bump=.8, bs=40)]); path([(.5, 0, .25), (.78, .1, 1.05)], [.017]*2, pale, 8); path([(.72, .1, 1.05), (.84, .1, 1.05)], [.015]*2, pale, 8)
    m = mat('#3f7a7c', rough=.4); add([(1.2, -.2, .3), (1.75, -.24, .36), (1.75, .24, .36), (1.2, .2, .3), (1.08, -.28, .58), (1.92, -.3, .6), (1.92, .3, .6), (1.08, .28, .58)], [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [m], smooth_=False, solid=.02); wheel(1.98, 0, .17, 6, .03); [path([(2.0, e*.06, .17), (1.7, e*.18, .33), (1.1, e*.22, .4), (.82, e*.26, .52)], [.018]*4, wd, 8) for e in (-1, 1)]; [path([(1.25, e*.2, .34), (1.2, e*.2, 0)], [.016]*2, iron, 8) for e in (-1, 1)]
def bench_(x, y): s_ = mat('#b8804f', bump=.3, bs=14); [box(x, y+k*.13, .43, 1.6, .1, .04, s_, .012) for k in range(3)]; [box(x, y+.36+.025*k, .6+k*.15, 1.6, .04, .11, s_, .012) for k in range(2)]; [path([(x+s*.65, y-.05, 0), (x+s*.65, y-.02, .42), (x+s*.65, y+.3, .42), (x+s*.65, y+.42, .88)], [.024]*4, iron, 8) for s in (-1, 1)]; [path([(x+s*.65, y+.3, .42), (x+s*.65, y+.36, 0)], [.022]*2, iron, 8) for s in (-1, 1)]
@P_
def bench_a(): bench_(0, -.1); box(.42, .0, .47, .36, .26, .012, mat('#f3e4c8'), 0, turn=.3); box(.42, -.02, .482, .2, .1, .006, mat('#8a7480'), 0, turn=.3)
@P_
def gables_a():   # milk at the door, and a scooter
    crate(-.6, .05, 0, .42, .32, .2, pale); [(lathe((-.72+i*.12, .0+j*.12, .04), [(0, 0), (.042, 0), (.042, .17), (.022, .23), (.022, .27), (.026, .28), (0, .28)], mat('#fbf6ea', rough=.25), 18), lathe((-.72+i*.12, j*.12, .32), [(.027, 0), (.027, .012), (0, .016)], mat('#c9504a'), 14)) for i in range(3) for j in range(2)]
    m = mat('#3f7a9a', rough=.35); box(.32, 0, .12, .6, .12, .025, m, .01); wheel(-.03, 0, .1, 6, .02); wheel(.68, 0, .1, 6, .02); path([(.66, 0, .12), (.56, 0, .72)], [.016]*2, m, 8); path([(.56, -.16, .72), (.56, .16, .72)], [.014]*2, m, 8); ball((1.0, -.05, .13), .13, mat('#d8504a', rough=.35), 28, 18); ring((1.0, -.05, .13), .131, .012, cream, 32)
# ---- the kerb
@P_
def hydrant():
    m = mat('#c9463c', rough=.35); lathe((0, 0, 0), [(0, 0), (.17, 0), (.17, .04), (.12, .05), (.11, .5), (.14, .51), (.14, .55), (.12, .56), (.1, .64), (.04, .7), (0, .71)], m, 32); lathe((0, 0, .7), [(0, 0), (.035, 0), (.035, .05), (0, .05)], brass_, 6)
    for s in (-1, 1): path([(s*.1, 0, .4), (s*.2, 0, .4)], [.05]*2, m, 16); path([(s*.2, 0, .4), (s*.225, 0, .4)], [.06]*2, brass_, 6)
    path([(0, -.1, .34), (0, -.18, .34)], [.07]*2, m, 18); path([(0, -.18, .34), (0, -.21, .34)], [.08]*2, brass_, 6); path([(.2, 0, .36), (.16, -.08, .28), (.06, -.17, .3)], [.006]*3, iron, 5)
@P_
def mailbox():
    m = mat('#2f6a78', rough=.35); [box(s*.19, e*.15, 0, .05, .05, .22, iron, .008) for s in (-1, 1) for e in (-1, 1)]; n = 14; pr = [(-.25, .2), (.25, .2), (.25, .95)]+[(.25*math.cos(a), .95+.22*math.sin(a)) for a in [pi*i/n for i in range(1, n)]]+[(-.25, .95)]; k = len(pr); add([(x, y, z) for y in (-.21, .21) for x, z in pr], [tuple(range(k))[::-1], tuple(range(k, 2*k))]+[(i, (i+1) % k, k+(i+1) % k, k+i) for i in range(k)], [m], smooth_=False, bevel=.018)
    box(0, -.215, .88, .36, .03, .13, mat('#255562', rough=.35), .012); path([(-.1, -.24, .9), (.1, -.24, .9)], [.013]*2, brass_, 8); box(0, -.217, .45, .26, .01, .24, cream, .006); [box(0, -.224, .5+k_*.045, .18, .004, .014, '#8a7480', 0) for k_ in range(4)]; box(0, -.217, .27, .4, .012, .03, '#255562', .004)
@P_
def bins():
    for x, h, lid in ((-.27, .62, 0), (.27, .56, .2)):
        lathe((x, 0, 0), [(0, 0), (.19, 0), (.22, h), (.235, h), (.235, h+.02), (.2, h+.01), (0, h-.05)], zinc, 40); [ring((x, 0, z), .195+.03*z/h, .009, zinc, 40, 'z') for z in (.14, .3, .46)]; o = lathe((0, 0, 0), [(.245, -.02), (.245, .02), (.14, .075), (0, .09)], zinc, 40); o.location = (x+(.03 if lid else 0), 0, h+.02+(.03 if lid else 0)); o.rotation_euler = (0, -lid, 0); path([(x-.05, 0, h+.1), (x-.04, 0, h+.15), (x+.04, 0, h+.15), (x+.05, 0, h+.1)], [.01]*4, iron, 6)
    box(.4, -.12, h-.1+.12, .1, .1, .12, mat('#f3e4c8', bump=.4, bs=20), .01, rot=.4)
@P_
def sapling():   # a young tree in its iron guard, autumn leaves
    ring((0, 0, .02), .42, .02, iron, 40, 'z'); [path([(.12*math.cos(a), .12*math.sin(a), .015), (.42*math.cos(a), .42*math.sin(a), .015)], [.012]*2, iron, 6) for a in [2*pi*i/14 for i in range(14)]]; lathe((0, 0, 0), [(.42, .005), (0, .012)], mat('#5a3a3c', bump=.6, bs=30), 32)
    [path([(.2*math.cos(a), .2*math.sin(a), 0), (.17*math.cos(a), .17*math.sin(a), .6), (.2*math.cos(a), .2*math.sin(a), 1.1), (.25*math.cos(a), .25*math.sin(a), 1.18)], [.011]*4, iron, 6) for a in [2*pi*i/9 for i in range(9)]]; [ring((0, 0, z), .185, .012, iron, 28, 'z') for z in (.25, .95)]
    path([(0, 0, 0), (.02, 0, .8), (0, 0, 1.6)], [.045, .038, .028], mat('#6a4644', bump=.5, bs=20), 12); q = random.Random(5)
    for i in range(6): a = 2*pi*i/6; path([(0, 0, 1.35+.06*i), (.28*math.cos(a), .24*math.sin(a), 1.75+.06*i)], [.018, .008], mat('#6a4644', bump=.5, bs=20), 6)
    vs, fs, ix = [], [], []; cs = ['#c9623c', '#e0884a', '#b04a3c', '#eaa85a']
    for c, r, n_ in ((Vector((0, 0, 1.95)), .42, 2000), (Vector((-.24, 0, 1.75)), .26, 800), (Vector((.26, 0, 1.8)), .28, 850), (Vector((.05, 0, 2.25)), .25, 700)):
        for _ in range(n_): d = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized(); p = c+d*r*(.4+.65*q.random()**.6); n = (d+Vector((q.uniform(-.7, .7), q.uniform(-.7, .7), q.uniform(-.7, .7)))).normalized(); u = n.orthogonal().normalized(); v = n.cross(u); t = q.uniform(0, 6.3); u, v = u*math.cos(t)+v*math.sin(t), v*math.cos(t)-u*math.sin(t); k = q.uniform(.03, .055); b = len(vs); vs += [p-u*k*1.25, p-v*k*.62, p+u*k*1.25, p+v*k*.62]; fs.append((b, b+1, b+2, b+3)); ix.append(int(q.random()*4))
    add(vs, fs, [mat(c, rough=.65) for c in cs], ix, smooth_=False)
@P_
def bikerack():
    [path([(x, 0, 0), (x, 0, .6), (x+.07, 0, .72), (x+.2, 0, .72), (x+.27, 0, .6), (x+.27, 0, 0)], [.02]*6, iron, 10) for x in (-.5, .25)]; bike(-.1, .1, '#8e6aa8', 1, True)
@P_
def cart():   # the lamplighter's handcart: his ladder, a can of oil, a spare lantern
    g = mat('#2f7468', rough=.4); box(0, .05, .5, 1.5, .5, .05, wd, .01); [box(0, .05+s*.25, .55, 1.5, .03, .2, g, .01) for s in (-1, 1)]; [box(s*.74, .05, .55, .03, .5, .2, g, .01) for s in (-1, 1)]; [box(0, -.218, z, 1.46, .008, .012, brass_, 0) for z in (.57, .72)]; wheel(-.05, -.27, .42, 12, .03); path([(-.6, .05, .5), (-.6, .05, 0)], [.022]*2, wd2, 8); [path([(.74, .05+s*.18, .56), (1.25, .05+s*.18, .66)], [.02]*2, wd, 8) for s in (-1, 1)]; path([(1.22, -.13, .655), (1.22, .23, .655)], [.02]*2, wd, 8)
    [path([(-1.15, .05+s*.13, .86), (1.05, .05+s*.13, .98)], [.02]*2, pale, 8) for s in (-1, 1)]; [path([(-1.0+i*.24, -.08, .87+i*.0131), (-1.0+i*.24, .18, .87+i*.0131)], [.013]*2, pale, 6) for i in range(9)]
    lathe((.42, -.02, .55), [(0, 0), (.11, 0), (.11, .2), (.03, .3), (.03, .34), (0, .34)], brass_, 24); path([(.51, -.02, .62), (.66, -.06, .86)], [.018, .01], brass_, 8)
    lathe((-.35, -.12, .55), [(0, 0), (.11, 0), (.11, .03), (.08, .04)], iron, 24); lathe((-.35, -.12, .59), [(.075, 0), (.1, .24), (0, .24)], mat('#ffc873', glow=2.0), 24); lathe((-.35, -.12, .83), [(.14, 0), (.04, .1), (0, .11)], iron, 24); ring((-.35, -.12, .98), .045, .009, iron, 18); light('POINT', (-.35, -.4, .75), '#ffc684', 7, .06)
    path([(.05, .2, .62), (.95, .2, 1.5)], [.013]*2, wd, 6); path([(.95, .2, 1.5), (1.0, .2, 1.56), (1.06, .2, 1.53)], [.01]*3, brass_, 6)
@P_
def tramstop():
    path([(0, 0, 0), (0, 0, 2.1)], [.026]*2, mat('#2f5a5c', rough=.4), 12); lathe((0, 0, 0), [(0, 0), (.15, 0), (.15, .04), (.05, .1), (.03, .2)], mat('#2f5a5c', rough=.4), 24); disc(0, -.03, 1.92, .23, mat('#c9463c', rough=.4), .025); disc(0, -.058, 1.92, .19, cream, .006); words('Bus', 0, -.07, 1.86, .17, '#7a2a38'); box(0, -.03, 1.12, .3, .02, .42, wd2, .008); box(0, -.044, 1.15, .24, .008, .36, cream, 0); [box(0, -.05, 1.19+k*.045, .19, .003, .014, '#8a7480', 0) for k in range(6)]
@P_
def cat():
    m = mat('#c98a4a', bump=.5, bs=70, sheen=.3); w = mat('#f6e6cc', bump=.5, bs=70); path([(.1, 0, .06), (.08, 0, .14), (.0, 0, .24), (-.05, 0, .33)], [.095, .11, .08, .055], m, 20, sub=1); ball((-.08, -.02, .4), (.075, .07, .068), m, 24, 16); [add([(-.08+s*.055-.025, -.03, .44), (-.08+s*.055+.025, -.03, .44), (-.08+s*.05, 0, .44), (-.08+s*.062, -.015, .515)], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (2, 1, 0)], [m], smooth_=False) for s in (-1, 1)]
    ball((-.1, -.075, .38), (.032, .022, .024), w, 14, 10); [ball((-.105+s*.03, -.082, .41), .0095, mat('#2a1c2e', rough=.2), 10, 8) for s in (-1, 1)]; ball((-.1, -.098, .387), .007, mat('#d87a6a'), 8, 6); [path([(-.05+s*.03, -.05, .2), (-.06+s*.032, -.07, .02)], [.025, .02], m if s > 0 else w, 10) for s in (-1, 1)]; ball((-.03, -.06, .26), (.045, .03, .07), w, 14, 10); path([(.17, .02, .05), (.26, -.04, .03), (.2, -.13, .03), (.08, -.14, .03)], [.024, .022, .02, .015], m, 10, sub=1)
def pigeon(peck, wing=None):
    b, d_, n_ = mat('#a9a2b8', rough=.6), mat('#6f6a86', rough=.6), mat('#5f8f86', rough=.3); hx, hz = (-.15, .235) if not peck else (-.2, .07); path([(.17, 0, .13), (.08, 0, .135), (0, 0, .13), (-.07, 0, .145), ((hx-.07)/2-.0, 0, (hz+.15)/2), (hx, 0, hz)], [.02, .05, .068, .055, .035, .03], b, 16, sub=1); path([(-.085, 0, .165 if not peck else .13), ((hx-.09)/2, 0, (hz+.16)/2 if not peck else .1)], [.047, .037], n_, 14); ball((hx-.005, 0, hz+.005), .033, d_, 16, 10); path([(hx-.03, 0, hz), (hx-.065, 0, hz-.012)], [.009, .003], mat('#d9b08a'), 6); ball((hx-.012, -.029, hz+.01), .006, mat('#ff9a50'), 8, 6); box(.2, 0, .125, .12, .06, .012, d_, .004)
    if wing is None: ball((.045, -.055, .145), (.1, .022, .045), d_, 18, 10); [path([(x, y, .08), (x-.005, y, .0)], [.006]*2, mat('#d0705a'), 5) for x, y in ((-.01, -.02), (.03, .025))]
    else: [add([(-.05, s*.03, .16), (.09, s*.03, .16), (.12, s*.2, .16+wing*.22), (.02, s*.24, .16+wing*.27), (-.03, s*.16, .16+wing*.18)], [(0, 1, 2, 3, 4)], [b if s < 0 else d_], smooth_=False, solid=.008) for s in (-1, 1)]
for n_, a_ in (('pigeon_0', (0,)), ('pigeon_1', (1,)), ('pigeon_2', (0, 1.0)), ('pigeon_3', (0, .1)), ('pigeon_4', (0, -.8))): A[n_] = (lambda a: lambda: pigeon(*a))(a_)
@P_
def pharmacy_a():   # a scale to weigh yourself on
    m = mat('#e9d6bc', rough=.35); box(0, 0, 0, .46, .56, .1, iron, .03); box(0, -.08, .1, .36, .34, .025, rub, .01); path([(0, .2, .1), (0, .2, 1.15)], [(.1, .07)]*2, m, 20); disc(0, .14, 1.28, .25, m, .12); disc(0, .01, 1.28, .2, mat('#fff1d2', glow=.3), .01); [ball((.165*math.cos(a), -.005, 1.28+.165*math.sin(a)), .01, rub, 8, 6) for a in [2*pi*i/16 for i in range(16)]]; path([(0, -.01, 1.28), (.09, -.01, 1.39)], [.008]*2, mat('#c9463c'), 6); path([(-.2, .16, .85), (-.2, -.02, .92), (.2, -.02, .92), (.2, .16, .85)], [.014]*4, brass_, 8)
    pot(.55, .08, .17, .3, '#3f6a72'); leafy(.55, .08, .26, .5, 17, '#ffcf6b')
if __name__ == '__main__':
    T = list(A) if NAMES_ == 'all' else NAMES_.split(',')
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); a = math.radians(14); W, H = 440, 300; setup(W, H, True); world('#b08aa4', .8); light('SUN', (-6, -9, 11), '#ffdcb8', 2.1, .16, (0, 0, 0)); light('SUN', (5, 7, 5), '#ff9a68', 1.5, .2, (0, 0, 0)); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = W/100
    d, u = Vector((0, math.cos(a), -math.sin(a))), Vector((0, math.sin(a), math.cos(a))); cam.location = u*(H/200-.3)-d*20; cam.rotation_euler = (pi/2-a, 0, 0)   # x 0 is the middle, y 0 is 30 pixels from below
    fl = add([(-9, -5, 0), (9, -5, 0), (9, .5, 0), (-9, .5, 0)], [(0, 1, 2, 3)], [mat('#9a6a74')], smooth_=False); fl.is_shadow_catcher = True; keep = set(o.name for o in sc.objects)
    for n in T:
        for o in [o for o in sc.objects if o.name not in keep]: bpy.data.objects.remove(o, do_unlink=True)
        A[n](); shoot(n); print('MADE', n, flush=True)
