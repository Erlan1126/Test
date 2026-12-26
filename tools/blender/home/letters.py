# Our own capital letters for the roof sign: flared strokes, thick uprights, thin bars. Cap height 1, base at 0.
import numpy as np
from shapely.geometry import Polygon, box, MultiPolygon
from shapely.ops import unary_union as U
from shapely import affinity as A
W,T,F=.235,.115,.050   # upright, bar, flare
def flare(L,w,f0=F,f1=F,n=24):
    """a stroke up the y axis, length L, that opens a little at both ends"""
    y=np.linspace(0,L,n*2); u=y/L; e=f0*np.exp(-(u*L/.13))+f1*np.exp(-((1-u)*L/.13)); r=[(w/2+k,q) for k,q in zip(e,y)]; l=[(-w/2-k,q) for k,q in zip(e,y)]; return Polygon(r+l[::-1])
def stem(x,w=W,y0=0,y1=1,f0=F,f1=F): return A.translate(flare(y1-y0,w,f0,f1),x+w/2,y0)
def bar(x0,x1,y,t=T,f0=0,f1=.085,side=0,n=40):
    """a bar that opens at its right end; side 1: only downwards (top bars), -1: only upwards (foot bars), 0: both a little"""
    x=np.linspace(x0,x1,n); e=f1*np.exp(-((x1-x)/.15)); up=e*(.55 if side==0 else 1 if side<0 else 0); dn=e*(.55 if side==0 else 1 if side>0 else 0); return Polygon(np.r_[np.c_[x,y+t/2+up],np.c_[x,y-t/2-dn][::-1]])
def ell(cx,cy,rx,ry,n=160,p=2.15):
    a=np.linspace(0,2*np.pi,n,endpoint=False); c,s=np.cos(a),np.sin(a); return Polygon(np.c_[cx+rx*np.sign(c)*abs(c)**(2/p),cy+ry*np.sign(s)*abs(s)**(2/p)])
def O(): return ell(.46,.5,.46,.52).difference(ell(.46,.5,.46-W*1.02,.52-T*.95,p=2.05)),.92
def bowl(x,y0,y1,r):
    c=(y0+y1)/2; h=(y1-y0)/2; o=ell(x,c,r,h,p=2.3).difference(ell(x,c,r-W*.98,h-T,p=2.2)); return o.intersection(box(x,-1,3,3))
def P(): return U([stem(0),box(W*.5,1-T,.36,1),box(W*.5,.36,.36,.36+T),bowl(.35,.36,1.,.37)]),.72
def R():
    leg=Polygon([(.30,.44),(.52,.44),(.80,.055),(.86,0),(.55,0),(.53,.05)]); return U([stem(0),box(W*.5,1-T,.36,1),box(W*.5,.40,.36,.40+T),bowl(.35,.40,1.,.36),leg]),.84
def F_(x1=.62): return U([stem(0),bar(W*.5,x1,1-T/2,side=1),bar(W*.5,.52,.53)]),x1
def T_(): return U([stem(.35-W/2+.0),A.scale(bar(.35,.72,1-T/2,side=1),1,1),A.scale(bar(.35,.72,1-T/2,side=1),-1,1,origin=(.35,0))]),.70
def L(): return U([stem(0),bar(W*.5,.62,T/2,side=-1)]),.62
def E(): return U([stem(0),bar(W*.5,.61,1-T/2,side=1),bar(W*.5,.54,.52),bar(W*.5,.64,T/2,side=-1)]),.64
def slab(x0,y0,x1,y1,w,f0,f1,n=40):
    """a leaning stroke cut level at both ends, w measured level"""
    u=np.linspace(0,1,n); e=f0*np.exp(-(u/.12))+f1*np.exp(-((1-u)/.12)); x=x0+(x1-x0)*u; y=y0+(y1-y0)*u; return Polygon(np.r_[np.c_[x-w/2-e,y],np.c_[x+w/2+e,y][::-1]])
def A_():
    l=slab(.075,0,.40,1,T*1.05,.055,0); r=slab(.735,0,.44,1,W*1.04,.05,0); b=box(.14,.25,.66,.25+T*.9).intersection(Polygon([(.05,0),(.41,1.1),(.78,0)])); return U([l,r,b,box(.335,.985,.55,1)]).buffer(.004).buffer(-.004),.90
def N():
    d=Polygon([(-.03,1),(.235,1),(.835,0),(.60,0)]); return U([stem(.045,T,0,1,.055,.0),stem(.72,T,0,1,.0,.055),d]),.89
G=dict(R=R,O=O,F=F_,T=T_,P=P,L=L,A=A_,N=N,E=E)
KERN={'RO':-.05,'OO':-.27,'OF':.05,'FT':-.03,'TO':-.05,'OP':.05,'LA':.0,'AN':.0,'NT':.02,'TE':.03,'ER':.05,'RN':.03}
def word(w,sp=.075):
    x=0; out=[]
    for i,c in enumerate(w):
        g,a=G[c](); 
        if c=='F' and w[i+1:i+2]=='T': pass
        out.append((c,A.translate(g,x,0))); x+=a+sp+(KERN.get(w[i:i+2],0))
    return out,x-sp
def rooftop():
    L_,w=word('ROOFTOP'); d=[]
    # the two O's are linked, like two rings; F and T stand under one long roof
    r=[g for c,g in L_]; r[2]=r[2].difference(Polygon(r[1].exterior).buffer(.034))
    f,t=r[3],r[4]; tx=t.bounds[0]+.37; t1=t.bounds[2]; t=U([stem(tx-W/2),bar(tx,t1,1-T/2,side=1)]); x0,x1=f.bounds[0]+.1,t1; f=U([stem(0),bar(W*.5,.50,.53)]); f=A.translate(f,x0-.1+F,0); r[3]=U([f,t,box(x0,1-T,x1-.2,1)]); r.pop(4); return r,w
def lantern(): L_,w=word('LANTERN'); return [g for c,g in L_],w
if __name__=='__main__':
    from PIL import Image,ImageDraw; s=250; im=Image.new('RGB',(1500,680),(46,28,72)); d=ImageDraw.Draw(im)
    for k,(P_,w) in enumerate((rooftop(),lantern())):
        q=1300/w/s; print(w)
        for g in P_:
            for p in (g.geoms if hasattr(g,'geoms') else [g]):
                f=lambda c:[(100+x*s*q,300+k*300-y*s*q) for x,y in c]; d.polygon(f(p.exterior.coords),fill=(255,231,188)); [d.polygon(f(i.coords),fill=(46,28,72)) for i in p.interiors]
    im.save('let.png')
