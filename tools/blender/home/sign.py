# The home screen's sign, roof and windows (picked Dec 25 2026: "Lit sign on the roof"). Letters: letters.py, our own drawing, no font.
#   WP=605 NAME=roof BORDER=-101.5,195,503.5,874 python3.13 sign.py OUT 2.4 40 lit a        the roof with the sign lit
#   WP=605 NAME=off BORDER=10,195,345,365 python3.13 sign.py OUT 2.4 40 off a                the letters unlit
#   WP=605 MID=1 NAME=mid BORDER=150,515,252,625 python3.13 sign.py OUT 2.4 40 lit a         the middle window with its light on
# Then save as webp, quality 88: echo/art/home/roof, sign_off, window_lit. Scenes b and c are the two designs that were not picked.
# The roof sign menu: a brick house from the game's own kit, and our drawn letters standing on its roof. 60 points = 1 metre; the screen is 402 x 874 points.
import sys,os,math
OUTD,PX,SPP_=sys.argv[1],float(sys.argv[2]),sys.argv[3]; MODE=sys.argv[4] if len(sys.argv)>4 else 'lit'; SC=sys.argv[5] if len(sys.argv)>5 else 'a'
sys.argv=['x',OUTD,'none',SPP_]; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'kit.py')).read())
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import letters
PT=1/60; X=lambda p:(p-201)*PT; Z=lambda p:(437-p)*PT      # points on the screen to metres
RY={'a':462,'b':262,'c':556}[SC]   # top of the wall
random.seed(4)
LAMP=Vector({'a':(X(367),-.45,Z(166)),'b':(X(330),-.6,Z(168)),'c':(X(316),-.6,Z(468))}[SC])
def solid(poly,x,y,z,s,depth,m,bevel,inset=0):
    ps=list(poly.geoms) if hasattr(poly,'geoms') else [poly]; out=[]
    for p in ps:
        cu=bpy.data.curves.new('g','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=depth/2; cu.bevel_depth=bevel; cu.bevel_resolution=3; cu.offset=-bevel-inset
        for r in [p.exterior,*p.interiors]:
            c=list(r.simplify(.0012).coords)[:-1]; sp=cu.splines.new('POLY'); sp.points.add(len(c)-1); sp.use_cyclic_u=True
            for q,(a,b) in zip(sp.points,c): q.co=(a*s,b*s,0,1)
        cu.materials.append(m); o=bpy.data.objects.new('g',cu); sc.collection.objects.link(o); o.rotation_euler=(pi/2,0,0); o.location=(x,y,z); out.append(o)
    return out
def face(k):   # opal glass, lit from inside: brightest at her lantern
    m=bpy.data.materials.new('opal'); m.use_nodes=True; N,L=m.node_tree.nodes,m.node_tree.links; b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(*lin('#f7e2b8'),1); b.inputs['Roughness'].default_value=.35
    g=N.new('ShaderNodeNewGeometry'); d=N.new('ShaderNodeVectorMath'); d.operation='DISTANCE'; L.new(g.outputs['Position'],d.inputs[0]); d.inputs[1].default_value=LAMP; mr=N.new('ShaderNodeMapRange'); L.new(d.outputs['Value'],mr.inputs[0]); mr.inputs[1].default_value=.4; mr.inputs[2].default_value=6.2; mr.inputs[3].default_value=0; mr.inputs[4].default_value=1
    cr=N.new('ShaderNodeValToRGB'); L.new(mr.outputs[0],cr.inputs[0]); e=cr.color_ramp.elements; e[0].color=(*lin('#fff0cb'),1); e[1].color=(*lin('#ffc673'),1); q=e.new(.45); q.color=(*lin('#ffe0a0'),1)
    L.new(cr.outputs[0],b.inputs['Emission Color']); st=N.new('ShaderNodeMapRange'); L.new(mr.outputs[0],st.inputs[0]); st.inputs[3].default_value=.95*k; st.inputs[4].default_value=.74*k; L.new(st.outputs[0],b.inputs['Emission Strength']); return m
shell=mat('#7d2f34',rough=.42,bump=.05,bs=40); rim=mat('#d9a45c',rough=.32); iron=mat('#2b1a33',rough=.5); st=mat('#e6cdb6',rough=.85,bump=.25,bs=18); op=face(1 if MODE=='lit' else .10)
roof=Z(RY)+.28
if SC=='a':
    W0=300*PT; X0=X(26)
    def row(P_,w,z,tag):
        s=W0/w; 
        for g in P_:
            solid(g.buffer(.030,join_style=1),X0,0,z,s,.20,shell,.012); solid(g.buffer(.012),X0,-.105,z,s,.03,rim,.008); [setattr(o,'visible_shadow',False) for o in solid(g.buffer(-.016),X0,-.128,z,s,.012,op,.004)]
        return s
    r,w=letters.rooftop(); zA=Z(284); sA=row(r,w,zA,'a'); l,w2=letters.lantern(); zB=Z(284+67); sB=row(l,w2,zB,'b')
    # the iron frame the letters hang on: rails, posts, braces, feet with bolts
    xL,xR=X0-.12,X0+W0+.12; top=zA+sA+.30; roof=Z(RY)+.28
    for z in (zA+.16,zA+sA*.80,zB+.16,zB+sB*.80): path([(xL,.20,z),(xR,.20,z)],[.026,.026],iron,10)
    box((xL+xR)/2,.12,top,xR-xL+.1,.30,.055,iron,.015)          # the walkway she sits on
    box((xL+xR)/2,.12,zB-.16,xR-xL+.1,.26,.05,iron,.015)
    n=5
    for i in range(n):
        x=xL+.12+(xR-xL-.24)*i/(n-1); box(x,.27,roof,.075,.075,top-roof,iron,.012); box(x,.2,roof,.24,.34,.05,iron,.01); [ball((x+s*.08,.10,roof+.055),.018,rim,10,6) for s in(-1,1)]
        path([(x,.27,top-.3),(x,1.7,roof)],[.03,.03],iron,8)
        if i<n-1: x2=xL+.12+(xR-xL-.24)*(i+1)/(n-1); path([(x,.24,roof+.1),(x2,.24,zB-.18)],[.02,.02],iron,8); path([(x2,.24,roof+.1),(x,.24,zB-.18)],[.02,.02],iron,8)
    # a ladder at the left, with a cable
    path([(xL-.02,.05,roof),(xL-.02,.0,roof+.4),(xL+.0,.2,zB+.2)],[.014]*3,iron,6)
# the house below: the game's wall, cornice and windows
H=Z(RY); wx0,wx1=(X(-160),X(562)) if SC!='c' else (X(-30),X(262)); wm=wallmat({'a':0,'b':4,'c':1}[SC],H,True)
if SC=='c': wm=wallmat(0,H,True)
if SC=='b':   # the name painted straight on the bricks, worn by weather
    N,L=wm.node_tree.nodes,wm.node_tree.links; b=N['Principled BSDF']; old=b.inputs['Base Color'].links[0].from_socket
    im=N.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(os.path.join(OUTD,'mural.png')); im.extension='CLIP'
    g=N.new('ShaderNodeNewGeometry'); sp=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],sp.inputs[0]); cb=N.new('ShaderNodeCombineXYZ')
    for k,(lo,hi) in enumerate(((X(16),X(386)),(Z(566),Z(326)))): mr=N.new('ShaderNodeMapRange'); mr.clamp=False; L.new(sp.outputs[k*2],mr.inputs[0]); mr.inputs[1].default_value=lo; mr.inputs[2].default_value=hi; L.new(mr.outputs[0],cb.inputs[k])
    L.new(cb.outputs[0],im.inputs[0]); no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=7; no.inputs['Detail'].default_value=9; L.new(g.outputs['Position'],no.inputs[0]); wr=N.new('ShaderNodeMapRange'); L.new(no.outputs[0],wr.inputs[0]); wr.inputs[1].default_value=.30; wr.inputs[2].default_value=.44; wr.inputs[3].default_value=.30; wr.inputs[4].default_value=.95
    br=[n for n in N if n.type=='TEX_BRICK'][0]; m2=N.new('ShaderNodeMix'); m2.data_type='RGBA'; m2.blend_type='MULTIPLY'; m2.inputs[0].default_value=.5; L.new(im.outputs[0],m2.inputs[6]); L.new(br.outputs[0],m2.inputs[7])
    f=N.new('ShaderNodeMath'); f.operation='MULTIPLY'; L.new(im.outputs[1],f.inputs[0]); L.new(wr.outputs[0],f.inputs[1]); mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(f.outputs[0],mx.inputs[0]); L.new(old,mx.inputs[6]); L.new(m2.outputs[2],mx.inputs[7]); L.new(mx.outputs[2],b.inputs['Base Color'])
ww,wh=.98,1.50; xs=[X(80),X(201),X(322),X(-41),X(443)]; z0=Z(RY)-.98-wh
zs=[z0]
if SC=='b': xs=[X(78),X(201),X(324)]; ww,wh=1.0,1.25; zs=[Z(684)]
if SC=='c': xs=[X(70),X(182)]
xs_=xs; xs=sorted(xs); ed=[wx0]+[v for x in xs for v in(x-ww/2,x+ww/2)]+[wx1]
for i in range(0,len(ed),2): box((ed[i]+ed[i+1])/2,.15,-9,ed[i+1]-ed[i],.3,H+9,wm,0)
for x in xs:
    t=H
    for z in zs: box(x,.15,z+wh,ww,.3,t-z-wh,wm,0); t=z
    box(x,.15,-9,ww,.3,t+9,wm,0)
LIT=[True]
for j,z in enumerate(zs):
    for i,x in enumerate(xs_): window(x,z,ww,wh,[1,3,2,4,1][i],SC=='b' or i!=1 or bool(os.environ.get('MID')),300+j*10+i)
cw=wx1-wx0; cm=(wx0+wx1)/2
box(cm,-.12,H-.02,cw,.6,.3,st,.035); box(cm,-.05,H-.2,cw,.4,.18,st,.03); box(cm,.02,H-.62,cw,.12,.08,st,.015)
for i in range(int(cw/.42)+1): box(wx0+.12+i*.42,-.12,H-.52,.14,.3,.34,st,.03)
box(cm,2.2,H+.1,cw,4,.1,mat('#4a2c44',rough=.95,bump=.3,bs=8),0)
# things people left on this roof: a chimney with three pots, flower boxes
def pots(x,y,h):
    box(x,y,H,.62,.62,h,wm,.02); box(x,y,H+h,.78,.78,.12,st,.03); [lathe((x+s*.17,y,H+h+.12),[(.09,0),(.105,.04),(.075,.3),(.1,.34),(.1,.39),(.07,.39)],mat('#c0664a',rough=.8),20) for s in(-1,1)]
if SC=='a': pots(X(376),1.6,1.35)
if SC=='c': pots(X(60),1.7,1.7)
if SC=='b':
    pots(X(58),1.7,1.5)
    im_=iron if 'iron' in globals() else mat('#2b1a33',rough=.5)
    for x in (X(78),X(201),X(324)):   # three lamps on swan-neck arms light the painted wall
        path([(x,0,Z(300)),(x,-.25,Z(290)),(x,-.6,Z(291)),(x,-.78,Z(302))],[.022]*4,im_,10,sub=1); o=lathe((0,0,0),[(.045,.10),(.07,.06),(.19,-.06),(.205,-.09)],mat('#2f6464',rough=.35),32,solid=.012); o.location=(x,-.80,Z(306)); o.rotation_euler=(-.35,0,0); q=ball((x,-.79,Z(311)),.055,mat('#fff1cf',glow=6),16,10); q.visible_shadow=False
        l=light('SPOT',(x,-.86,Z(312)),'#ffd096',105,.05,(x,-.1,Z(560))); l.data.spot_size=2.6; l.data.spot_blend=1
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; D=26; hh=874*PT; cz=Z(520); cam.location=(0,-D,cz); cam.rotation_euler=(pi/2,0,0); cam.data.sensor_fit='VERTICAL'; cam.data.sensor_height=24; cam.data.lens=24*D/hh; cam.data.shift_y=(0-cz)/hh; cam.data.clip_end=200
WP=int(os.environ.get('WP','402')); setup(round(WP*PX),round(874*PX),True); sc.cycles.max_bounces=5; sc.cycles.sample_clamp_indirect=2; sc.cycles.use_adaptive_sampling=True
world('#8a6c9c',.62); light('SUN',(-6,-9,9),'#ffc69a',1.15,.12,(0,0,0)); light('SUN',(7,5,3.0),'#ff8a5a',2.2,.2,(0,0,0)); light('SUN',(6,-9,2),'#7c78d8',.55,.4,(0,0,0))
light('POINT',tuple(LAMP),'#ffc27a',62,.12)
if SC=='a': light('AREA',(X(176),-1.2,Z(392)),'#ffcf8a',34,3,(X(176),-1.19,Z(900)))
SC=='b' and light('AREA',(0,-3.4,Z(540)),'#ffd9a8',230,3.0,(0,0,Z(500)))
if os.environ.get('BORDER'):   # x0,y0,x1,y1 in points of the phone screen
    a=[float(v) for v in os.environ['BORDER'].split(',')]; r=sc.render; r.use_border=True; r.use_crop_to_border=True; r.border_min_x=(a[0]-201+WP/2)/WP; r.border_max_x=(a[2]-201+WP/2)/WP; r.border_min_y=1-a[3]/874; r.border_max_y=1-a[1]/874
shoot(os.environ.get('NAME','sc_'+SC))
