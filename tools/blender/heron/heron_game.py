# Nell in action. usage: action.py pose out.png w h samples [x0 x1 y0 y1]
import sys; ARG=sys.argv[:]; N=ARG[1]; src=open('nell_action.py').read().replace('import head as H','import heron_head as H')
def cut(a,b=None): i=src.index(a); return src[i:src.index(b,i) if b else None]
def sub(t,*prs):
    for a,b in prs: assert a in t,a; t=t.replace(a,b)
    return t
exec(src[:src.index("# ---- coat")])
def ramp(m,c1,c2):
    for n_ in m.node_tree.nodes:
        if n_.type=='VALTORGB': n_.color_ramp.elements[0].color=(*c1,1); n_.color_ramp.elements[1].color=(*c2,1)
ramp(wool,(.075,.115,.17),(.115,.165,.235)); liner.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.03,.04,.06,1); thread.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.16,.21,.28,1)
import poses as PP, legs as LG; PZ=PP.POSES[N]
C.END={1:tuple(nrm(V(*q)) for q in PZ['armL']),-1:tuple(nrm(V(*q)) for q in PZ['armR'])}
sl_P=PZ.get('slope'); PK=PZ.get('pk',34); B4=PZ.get('b4',92.5); BUMP=PZ.get('bump',.30)
trouser.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.016,.022,.055,1)
leather,b,nt=mat('leather',(.17,.055,.025),.42,Specular_IOR_Level=.5); vary(nt,b,(.12,.036,.016),(.22,.075,.034),30); bump(nt,b,260,.18,.0006)
M=dict(cloth=trouser,leather=leather,sole=mat('solem',(.035,.02,.018),.7)[0],lace=mat('lace',(.42,.24,.12),.9)[0],brass=brass)
def flat(p):                                # keep the collar under the scarf
    p=p.copy(); r=np.hypot(p[:,0]/1.12,p[:,1]-1.6); sl_=PZ.get('slope'); lim=136.6-(np.clip(r-8,0,18)*.50 if sl_ else np.clip(r-11,0,9)*.42); k_=np.clip((27-r)/6,0,1) if sl_ else np.clip((20-r)/4,0,1)
    import cloth2; Rw=PP.world(PZ); _,e1,h1=C.arm(1,1.); _,e2,h2=C.arm(-1,1.); z1=nrm(h1-e1); z2=nrm(h2-e2); b2=-V(*PZ['palmR'])
    p=cloth2.clean(C,p,D['rest'],D['faces'],PZ,OFF={1:3.0*np.cross(z1,nrm(V(0,0,1)-z1*z1[2])),-1:3.0*nrm(b2-z2*(b2@z2))})
    over=np.maximum(p[:,2]-lim,0); p[:,2]-=over*k_*.9; return p
exec(sub(cut("# ---- coat","# legs"),("D=np.load('coat.npz',allow_pickle=True)","import cloth2; D=cloth2.tidy(np.load('coat_%s.npz'%N,allow_pickle=True))"),("vn/=np.linalg.norm(vn,axis=1)[:,None]","print('zero',(np.linalg.norm(vn,axis=1)<1e-9).sum(),np.isnan(vn).sum()); vn/=np.maximum(np.linalg.norm(vn,axis=1),1e-9)[:,None]"),("D['pos'],D['faces']","flat(D['pos']),D['faces']"),("(5.4 if s<0 else .5)","(%s if s<0 else .25)"%PZ.get("pocket",.5)),("lambda z:-4.2,","lambda z:-3.3,"),("a=np.radians(-90+s*(34+44*u))","a=np.radians(-90+s*(PK+(70-PK)*u))"),("s*56","s*50"),("zs=[127,115.5,104,92.5,81]","zs=[105,92,79]"),("np.full(5,-.5)","np.full(3,-.5)"),("for i in range(5): disc","for i in range(3): disc"),("brass if i==1 else horn,holes=i!=1","brass,holes=False"),("138,64,9,90","138,63,9,90"),*([(",9,90,.25,wool",",9,90,.45,wool"),("np.array(zs,float)),.80)","np.array(zs,float)),np.array([.95,.95,.95,1.1,1.9]))")] if sl_P else []),("-3.6 if j==0","-2.7 if j==0")))
exec(open('heron_cloth.py').read())
for s,k_ in((-1,'legR'),(1,'legL')): LG.build(s,PZ[k_],mk,curves,M)
hx,hy_,hz_=PZ['head']; t_=cut("# ---- head","# ---- hair")
i_=t_.index("bpy.ops.mesh.primitive_uv_sphere_add(radius=r_"); j_=t_.index("\n",i_)
t_=t_[:i_]+"ball(hw(c_),r_*HS)"+t_[j_:]; t_=t_.replace('(V(.34,-1,.26),.14)','(V(.30,-1,.10),.20)').replace("'head.npz'","'heron_head.npz'").replace('(.30,.125,.03)','(.15,.085,.045)'); hb=open('heron_brow.py').read(); t_=t_.replace("curves('lash',LP,LR,hairm); curves('brow',BP,BR,hairm)",hb)
def ball(c,r,n=20):
    t,u=np.meshgrid(np.linspace(0,np.pi,n),np.arange(n)*2*np.pi/n,indexing='ij'); mk('eyespark',c+r*np.stack([np.sin(t)*np.cos(u),np.sin(t)*np.sin(u),np.cos(t)],-1).reshape(-1,3),[(i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n) for i in range(n-1) for j in range(n)],spark)
exec(sub(t_,("HC=V(.3,-.6,158.2)","PV=V(0,1.5,142.4)"),("HR=rot('z',-9)@rot('y',3)@rot('x',-2)","HR=rot('z',hz_)@rot('y',hy_)@rot('x',hx); HC=PV+HR@(V(.3,-.6,155.6)-PV)"),
 ("g=nrm(V(.13,-1,.03))","g=nrm(V(*PZ['gaze'])-V(.035*s,0,0))"),("-.35*t; hgt","-.35*t-PZ['brow']*(1-t)**1.5*1.2; hgt")))
exec(open('heron_hair.py').read())
# ---- hands
RW=PP.world(PZ); PIV=V(0,1,PP.HIP); [print('foot',k_,q[q[:,2]<q[:,2].min()+.8].mean(0).round(1)) for s,k_ in((-1,'legR'),(1,'legL')) for q in[(LG.lowest(s,PZ[k_])-PIV)@RW.T]]; print('fd',(RW@V(0,-1,0)).round(3)); print('feet',[((LG.lowest(s,PZ[k_])-PIV)@RW.T)[:,2].min() for s,k_ in((-1,'legR'),(1,'legL'))]); LOW=min(( (LG.lowest(s,PZ[k_])-PIV)@RW.T)[:,2].min() for s,k_ in((-1,'legR'),(1,'legL')))
d=np.load('hand.npz'); vh=d['v']; g=lambda c_,r: np.exp(-(ln(vh-V(*c_))/r)**2)
cb=np.tile(V(.50,.265,.165),(len(vh),1)); w=np.clip(sum(g((x,.15,2.5),1.0) for x in(-3,-1,1,2.8)),0,1)*.4; cb=cb*(1-w[:,None])+V(.5,.2,.13)*w[:,None]
def frm(z,back): z=nrm(z); y=nrm(back-z*(back@z)); return np.stack([np.cross(y,z),y,z],1)
_,e1,h1=C.arm(1,1.); z1=nrm(h1-e1); PU_=nrm(V(0,0,1)-z1*z1[2]); xg=PU_; MR=np.stack([xg,np.cross(z1,xg),z1],1); HP0=h1+z1*7.5
MR=np.stack([-PU_,np.cross(z1,-PU_),z1],1); mk('hand',vh@MR.T+HP0,d['f'],glove)
_,e2,h2=C.arm(-1,1.); z2=nrm(h2-e2); ML=frm(z2,-V(*PZ['palmR'])); vm=vh*V(-1,1,1); HR2=h2+z2*7.5; mk('handR',vm@ML.T+HR2,d['f'][:,::-1],glove)
for Mh,o_,e_,m_ in((MR,HP0,e1,1),(ML,HR2,e2,-1)):
    q=[Mh@V(0,y,z)+o_ for y,z in((2.95,-5.5),(3.05,-9),(3.0,-12.5))]; v,f=C.tube(q+[q[2]*.85+e_*.15,q[2]*.66+e_*.34],[2.2,2.62,2.86,3.1,3.4],28); mk('wrist',v,f,glove).modifiers.new('s','SUBSURF').render_levels=2
q=np.array([ML@(V(x,.55,.15)*V(-1,1,1))+HR2 for x in(-4.15,-4.0,-3.4,-1,1,3.2,3.6)]); v,f=C.tube(q,[.6,1.5,2.05,2.15,2.15,2.05,1.2],24); mk('fist',v,f,glove)   # closed hand
q=np.array([ML@(V(x,y,z)*V(-1,1,1))+HR2 for x,y,z in((-3.0,2.3,-3.2),(-4.0,1.5,-2.2),(-4.55,.4,-.9),(-4.5,-.8,.3),(-4.0,-1.9,1.1),(-3.4,-2.5,1.4))]); v,f=C.tube(q,[1.0,1.2,1.12,1.05,.95,.5],24); mk('fist',v,f,glove).modifiers.new('s','SUBSURF').render_levels=2   # thumb laid over the fingers
POLE0=-(LOW*-1-0)*0; _g=RW@(HP0-PIV); POLE0=0; _dn=(_g[2]-LOW-.6)/(RW@PU_)[2]; HP0z=_dn
# ---- lantern, built upright, then hung from her fist
exec(open('heron_props.py').read().replace('np.linspace(-150,54,40)','np.linspace(-HP0z,54,40)')); Ml=np.eye(4)
AIR=PZ.get('air',0.); G0=V(*PZ.get('at',(0,0,0)))+V(0,0,-LOW+AIR-PZ.get('sink',0)); Mw=np.eye(4); Mw[:3,:3]=RW; Mw[:3,3]=(G0-RW@PIV)/100
bpy.context.view_layer.update()
for o in list(S.collection.objects):
    o.matrix_world=Matrix((Mw@(Ml if o in lant else np.eye(4))).tolist())@o.matrix_world
W_=lambda p:RW@(np.asarray(p,float)-PIV)+G0
NELL=set(o.name for o in S.collection.objects)
LCw=W_(LQ); HCw=W_(HC); FACE=nrm(RW@HR@V(0,-1,0)); exec(cut("def light(","gl.visible_shadow"))
for o in S.collection.objects:
    if o.name.split('.')[0] in('lglass','bulb','flame'): o.visible_shadow=False

# ---- game picture: whole man from the front, flat camera, clear background, in layers. usage: heron_game.py heron out.png w h samples layer
LAY=ARG[6]
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.30,.27,.42,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75
VD=nrm(V(0,1,0)); VR=V(1,0,0)
ln=set(o.name for o in lant)
def L_(p,e,c,sz,to): return light('AREA',V(*p),e,c,sz,to)
L_((-260,-300,250),70,(1,.80,.62),160,(0,0,95)); L_((250,200,260),90,(1,.55,.38),130,(0,0,110)); L_((-230,220,220),70,(.55,.5,1),130,(0,0,110))
light('POINT',LCw,16,(1,.54,.22),.12,visible_camera=False,visible_transmission=False,visible_glossy=False); light('POINT',W_(BL),12,(1,.62,.32),.4,visible_camera=False,visible_transmission=False,visible_glossy=False)
HEADN=('head','eye','eyespark','lash','brow','hair')
for o in S.collection.objects:
    n_=o.name.split('.')[0]
    if LAY=='blink' and n_=='eye': o.data.materials.clear(); o.data.materials.append(S.collection.objects['head'].data.materials[0])
if LAY=='blink': [bpy.data.objects.remove(o) for o in list(S.collection.objects) if o.name.split('.')[0]=='eyespark']
for m_,c_ in((leather,(.022,.018,.022)),(M['lace'],(.05,.04,.045))):
    for n_ in m_.node_tree.nodes:
        if n_.type=='VALTORGB': n_.color_ramp.elements[0].color=(c_[0]*.8,c_[1]*.8,c_[2]*.8,1); n_.color_ramp.elements[1].color=(c_[0]*1.5,c_[1]*1.5,c_[2]*1.5,1)
        if n_.type=='BSDF_PRINCIPLED' and not n_.inputs['Base Color'].is_linked: n_.inputs['Base Color'].default_value=(*c_,1)
if LAY=='body': [bpy.data.objects.remove(o) for o in list(S.collection.objects) if o.name.split('.')[0] in HEADN]
if LAY in('head','blink'):
    for o in S.collection.objects:
        if o.type in('MESH','CURVES','CURVE') and o.name.split('.')[0] not in HEADN: o.is_holdout=True
a=ARG[1:]; WU,HU=float(ARG[7]),float(ARG[8]); cam=link(bpy.data.objects.new('cam',bpy.data.cameras.new('cam'))); S.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=HU/100; cam.data.sensor_fit='VERTICAL'
CX,CZ=float(ARG[9]),float(ARG[10]); YA=np.radians(float(ARG[11])); cam.location=(V(np.cos(YA),-np.sin(YA),0)*CX+V(-np.sin(YA),-np.cos(YA),0)*600+V(0,0,CZ))/100; cam.rotation_euler=(np.pi/2,0,-YA); cam.data.clip_end=50
S.render.film_transparent=True; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.render.resolution_x,S.render.resolution_y=int(a[2]),int(a[3]); S.cycles.samples=int(a[4]); S.cycles.use_denoising=True; S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=6; S.render.image_settings.color_mode='RGBA'
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.9
pj=lambda p:np.array([p[0]*np.cos(YA)-p[1]*np.sin(YA),p[2]])*.755
for k_,p_ in(('neck',W_(PV)),('lamp',W_(BL)),('lant',LCw)): print('U',k_,pj(p_).round(1))
q=W_(PV); print('NECK',q.round(1),'LAMP',W_(BL).round(1),'LANT',LCw.round(1),'TOP',W_(PT).round(1))
import os; S.render.filepath=os.path.abspath(a[1]); bpy.ops.render.render(write_still=True)
