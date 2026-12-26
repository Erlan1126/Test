# More of Downtown's traffic, next to the cars and the van in dt8.py: a taxi, a green car, a market lorry with crates, the evening bus. Run: <python with bpy> vehicles.py <out> <taxi|green|lorry|bus> <samples>
import os, sys
D_ = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(D_, 'dt8.py')).read(); K_ = sys.argv[2]; sys.argv[2] = 'none'; exec(compile(src, 'dt8.py', 'exec')); LIT[0] = True
def curve(P, r=.3, n=8):
    out = []; N = len(P)
    for i in range(N):
        a, b, c = Vector(P[i-1]), Vector(P[i]), Vector(P[(i+1) % N]); d1, d2 = a-b, c-b; q = min(r, d1.length*.48, d2.length*.48); p0, p1 = b+d1.normalized()*q, b+d2.normalized()*q
        for k in range(n+1): t = k/n; v = p0*(1-t)**2+b*2*t*(1-t)+p1*t*t; out.append((v.x, v.y))
    return out
def slab(pts, w, m, y=0, bev=.1, seg=5): k = len(pts); return add([(a, y+e*w/2, b) for e in (-1, 1) for a, b in pts], [tuple(range(k))[::-1], tuple(range(k, 2*k))]+[(i, (i+1) % k, k+(i+1) % k, k+i) for i in range(k)], [m], bevel=bev, seg=seg)
cream, dark, br, gl = mat('#f4e2c0', rough=.4), mat('#33222f', rough=.6), mat('#e0ac56', rough=.3), mat('#ffbe78', glow=.7, rough=.2)
def wheel_(wx, wy, r, bd):
    o = lathe((0, 0, 0), [(0, -.13), (.2, -.13), (r*.68, -.15), (r*.9, -.13), (r, -.06), (r, .06), (r*.9, .13), (r*.68, .13)], mat('#241a28', rough=.7), 48); o.rotation_euler = (-pi/2, 0, 0); o.location = (wx, wy, r); o = lathe((0, 0, 0), [(0, -.165), (.07, -.165), (.08, -.15), (r*.45, -.146), (r*.52, -.155), (r*.58, -.15), (r*.6, -.13)], cream, 40); o.rotation_euler = (-pi/2, 0, 0); o.location = (wx, wy, r)
    path([(wx+(r+.11)*math.cos(a), wy+.02, r+.02+(r+.11)*math.sin(a)) for a in [pi*(i/14)*.96+.06 for i in range(15)]], [(.07, .17)]*15, bd, 16)
def head(x, y, z, coat, hair, skin, hat=None): ball((x, y, z), (.12, .03, .14), mat(skin, glow=.1), 20, 14); ball((x-.02, y-.004, z+.06), (.14, .032, .1), mat(hair, rough=.7), 20, 14); ball((x-.04, y+.004, z-.23), (.19, .028, .13), mat(coat, glow=.08), 20, 14); hat and (box(x-.02, y-.01, z+.09, .3, .03, .03, hat, .01), box(x-.03, y-.01, z+.1, .19, .03, .1, hat, .02))
def frame(name, w, h, zc):   # all of it turned a little, as the first cars are
    root = bpy.data.objects.new('root2', None); sc.collection.objects.link(root)
    for o in list(sc.objects):
        if o.parent is None and o is not root and o.type not in ('CAMERA', 'LIGHT'): o.parent = root
    root.rotation_euler = (0, 0, -.2)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = w; cam.location = (0, -14, zc); cam.rotation_euler = (pi/2, 0, 0); setup(round(w*100), round(h*100), True); world('#d8a096', .95); light('SUN', (3, -4, 5), '#ffe4bd', 3.0, .35, (0, 0, .8)); light('SUN', (-3, 2.5, 3), '#ff9a5a', 2.6, .3, (0, 0, .8)); light('SUN', (-3, -4, 1), '#8a6ad0', .5, .6, (0, 0, .8)); shoot(name)
if K_ in ('taxi', 'green'):
    real, shoot = shoot, lambda n: None
    if K_ == 'green': car('#4f7a5c', 'x')
    else:
        car('#e8a53c', 'x'); root = [o for o in sc.objects if o.name.startswith('root')][0]; was = set(o.name for o in sc.objects)
        for i in range(24): [box(-1.9+i*.165, -.835, .95+j*.055, .08, .012, .05, dark if (i+j) % 2 == 0 else cream, 0) for j in range(2)] if False else box(-1.95+i*.165, -.838, .915+.06*(i % 2), .16, .012, .055, dark, 0)
        box(-.22, -.1, 2.07, .62, .26, .2, mat('#fff0c4', glow=1.5), .05); box(-.22, -.1, 2.04, .72, .34, .05, dark, .015)
        [setattr(o, 'parent', root) for o in list(sc.objects) if o.name not in was]
    shoot = real; sc.render.image_settings.color_mode = 'RGBA'; shoot('car_'+K_)
if K_ == 'lorry':
    bd = mat('#b5603f', rough=.32); wd = mat('#a8704c', bump=.3, bs=14); wd2 = mat('#8a5238', bump=.3, bs=14)
    slab(curve([(.35, .45), (2.35, .45), (2.5, .75), (2.35, 1.2), (1.6, 1.32), (1.32, 2.12), (1.1, 2.24), (.42, 2.24), (.33, 2.1)], .3), 1.6, bd, bev=.18, seg=8); slab(curve([(.5, 2.2), (1.15, 2.2), (1.05, 2.3), (.55, 2.3)], .05), 1.4, cream, bev=.04)
    y = -.81; slab(curve([(.52, 1.3), (1.46, 1.3), (1.2, 2.02), (.52, 2.04)], .13), .05, dark, y, .01); slab(curve([(.59, 1.36), (1.37, 1.36), (1.15, 1.96), (.59, 1.98)], .1), .05, mat('#c98f78', glow=.2, rough=.15), y-.012, .01); head(.98, y-.045, 1.68, '#4a5a80', '#4a2a3e', '#8a5238', '#5a4638'); path([(.42, y-.01, .7), (.42, y-.01, 1.25)], [.012]*2, dark, 6); path([(.55, y-.05, 1.12), (.78, y-.05, 1.12)], [.028]*2, br, 10)
    box(-1.1, 0, .72, 2.85, 1.62, .12, wd2, .02); [box(-1.1, e*.8, .86+k*.17, 2.85, .05, .145, wd, .012) for e in (-1, 1) for k in range(2)]; [box(-2.5+i*.7, -.84, .74, .07, .05, .5, wd2, .01) for i in range(5)]
    q = random.Random(4)
    def crate(x, y, z, c): [box(x, y+s*.24, z+k*.13, .62, .03, .115, wd if (k+int(x*9)) % 2 else mat('#c99566', bump=.3, bs=12), .006) for s in (-1, 1) for k in range(3)]; [box(x+s*.3, y, z, .03, .46, .37, wd, .006) for s in (-1, 1)]; [ball((x-.24+i*.096, y-.18+j*.12, z+.37+q.uniform(0, .03)), .062, mat(q.choice(c), rough=.45), 14, 9) for i in range(6) for j in range(4)]
    for x, z, c in ((-2.15, .84, ['#8fae4a', '#a8c45a']), (-1.48, .84, ['#ff9a3c', '#ffb050']), (-.8, .84, ['#c9403a', '#e0604a']), (-.12, .84, ['#8fae4a', '#a8c45a']), (-1.85, 1.24, ['#f4d060', '#ffe08a']), (-1.15, 1.24, ['#c9403a', '#e0604a']), (-.45, 1.24, ['#ff9a3c', '#ffb050']), (-1.5, 1.64, ['#8a4a7a', '#a8608e'])): crate(x, -.35, z, c)
    path([(-2.45, -.45, 1.3), (-1.95, -.62, 1.68), (-1.5, -.63, 2.08), (-1.1, -.62, 1.72), (-.1, -.6, 1.3)], [.016]*5, cream, 6)
    slab(curve([(-2.5, .5), (.4, .5), (.4, .7), (-2.5, .7)], .05), 1.3, dark, bev=.03); [wheel_(x, -.72, .46, bd) for x in (-1.6, 1.62)]
    ball((2.36, -.5, .98), (.15, .17, .17), br); ball((2.45, -.5, .98), (.1, .13, .13), mat('#fff0c8', glow=5)); ball((-2.56, -.6, .8), (.05, .09, .09), mat('#e04a3a', glow=1.6)); path([(2.2, -.88, .48), (2.48, -.74, .48), (2.56, -.4, .48), (2.56, .4, .48)], [.05]*4, br, 14); frame('car_lorry', 6, 3.4, 1.6)
if K_ == 'bus':
    bd = mat('#34507a', rough=.32); L = 4.0
    slab(curve([(-L, .5), (L-.1, .5), (L+.05, 1.0), (L-.05, 1.6), (L-.3, 2.75), (L-.7, 3.0), (-L+.4, 3.0), (-L-.02, 2.6), (-L-.08, 1.0)], .4), 1.9, bd, bev=.2, seg=8); slab(curve([(-L+.02, 1.58), (L-.08, 1.58), (L-.36, 2.72), (-L+.08, 2.72)], .2), 1.93, cream, bev=.06); slab(curve([(-L+.5, 2.96), (L-.8, 2.96), (L-1.0, 3.09), (-L+.7, 3.09)], .08), 1.6, cream, bev=.05)
    y = -.985; path([(-L+.02, y-.0, 1.18), (L-.04, y-.0, 1.18)], [.024]*2, cream, 8); path([(-L+.02, y, .72), (L-.04, y, .72)], [.018]*2, br, 8)
    P = [('#8e3440', '#d9cbd4', '#d3a184', 0), 0, ('#5f8f7a', '#2a1d2c', '#8a5238', 0), ('#c9954a', '#5a3a3c', '#c98f6a', '#7a3440'), 0, ('#7a4a78', '#2a1d2c', '#a8704c', 0)]
    for i in range(6):   # windows, and who is on the way home
        x = -L+.32+i*1.02; slab(curve([(x, 1.7), (x+.92, 1.7), (x+.92, 2.56), (x, 2.56)], .14), .04, dark, y-.0, .01); slab(curve([(x+.06, 1.76), (x+.86, 1.76), (x+.86, 2.5), (x+.06, 2.5)], .11), .04, gl, y-.012, .01); box(x+.3, y-.036, 1.77, .34, .008, .26, mat('#b5603f', glow=.1), .02)
        if P[i]: head(x+.44, y-.045, 2.13, P[i][0], P[i][1], P[i][2], P[i][3] or None)
        path([(x+.06, y-.04, 2.36), (x+.86, y-.04, 2.36)], [.012]*2, dark, 6)
    x = L-1.5; slab(curve([(x, .62), (x+.78, .62), (x+.78, 2.6), (x, 2.6)], .1), .04, dark, y, .01); [slab(curve([(x+.06+k*.36, .72), (x+.36+k*.36, .72), (x+.36+k*.36, 2.5), (x+.06+k*.36, 2.5)], .06), .04, gl, y-.012, .01) for k in range(2)]; path([(x+.39, y-.03, 1.3), (x+.39, y-.03, 1.75)], [.018]*2, br, 8)
    slab(curve([(L-.62, 1.7), (L-.2, 1.7), (L-.38, 2.5), (L-.62, 2.5)], .08), .04, gl, y-.012, .01); [wheel_(x_, -.86, .52, bd) for x_ in (-2.35, 1.72)]
    ball((L-.02, -.6, 1.02), (.15, .18, .18), br); ball((L+.07, -.6, 1.02), (.1, .14, .14), mat('#fff0c8', glow=5)); ball((-L-.1, -.7, .95), (.05, .1, .1), mat('#e04a3a', glow=1.6)); path([(L-.2, -1.02, .5), (L+.08, -.85, .5), (L+.14, -.4, .5), (L+.14, .4, .5)], [.055]*4, br, 14); frame('car_bus', 9, 3.6, 1.7)
