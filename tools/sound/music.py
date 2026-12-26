# Rooftop Lantern, Downtown: "The way home". 6/8, D major, one bar = 2.4 s, 48 bars, six stems.
import mido,random,subprocess,numpy as np,soundfile as sf,json
from scipy.signal import fftconvolve,butter,sosfilt
SF='/usr/share/sounds/sf2/MuseScore_General_Full.sf2'; SR=48000; BAR=2.4; NB=48; E8=BAR/6
N={'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
def m(s): return 12*(int(s[-1])+1)+N[s[:-1]]
CH={'D':('D','D F# A'),'D/F#':('F#','D F# A'),'G':('G','G B D'),'G9':('G','G B D A'),'A':('A','A C# E'),'Asus':('A','A D E'),'Bm':('B','B D F#'),'Bm7':('B','B D F# A'),'Em7':('E','E G B D'),'F#m':('F#','F# A C#'),'Gm6':('G','G A# D E')}
A1='D D/F# G9 A Bm G Em7 Asus'.split(); A2='D D/F# G9 A Bm7 G A D'.split(); B='Bm F#m G D Em7 Bm G A'.split(); C='G9 D/F# Em7 Bm7 G9 D/F# Em7 Asus'.split(); Z='D D/F# G9 A Bm7 Gm6 D/F# Asus'.split()
PROG=A1+A2+B+A2+C+Z
a='A4 2 D5 1 F#5 3|E5 2 D5 1 A4 3|B4 2 D5 1 G5 2 F#5 1|E5 5 - 1|'
MA1=a+'F#5 2 E5 1 D5 3|D5 2 B4 1 G4 3|G4 1 B4 1 E5 1 G5 2 F#5 1|E5 4 - 2'
MA2=a+'F#5 2 A5 1 B5 3|A5 2 G5 1 D5 3|E5 2 F#5 1 E5 2 C#5 1|D5 5 - 1'
MB='F#5 4 D5 2|C#5 4 A4 2|B4 2 D5 1 G5 3|F#5 5 - 1|G5 2 F#5 1 E5 3|D5 2 E5 1 F#5 3|B5 4 A5 2|A5 3 E5 3'
MC='- 3 B4 1 D5 1 A5 1|F#5 6|- 3 G4 1 B4 1 F#5 1|D5 6|- 3 B4 1 D5 1 A5 1|A5 3 F#5 3|G5 2 F#5 1 D5 3|E5 5 - 1'
MZ=a+'F#5 2 A5 1 B5 3|A#5 2 A5 1 G5 3|F#5 3 A4 3|E5 5 - 1'
MEL='|'.join([MA1,MA2,MB,MA2,MC,MZ]).split('|'); assert len(MEL)==NB==len(PROG)
def tones(c,lo,hi):
    pcs=[N[x] for x in CH[c][1].split()]; return [p for p in range(lo,hi+1) if p%12 in pcs]
R=random.Random(11)
CUR=0
PRE=.25; TAIL=3.4
class T:
    def __init__(s,prog,bank=0,ch=0): s.e=[];s.p=prog;s.b=bank;s.ch=ch
    def n(s,t,d,p,v,h=.010):
        t=max(0,t+R.gauss(0,h)); v=int(max(8,min(120,v+R.gauss(0,4)))); s.e.append((t,1,p,v,CUR)); s.e.append((t+d,0,p,0,CUR))
    def cc(s,t,c,v): s.e.append((max(0,t),2,c,int(max(0,min(127,v))),CUR))
import sys; sys.path.insert(0,'/home/user/snd'); import vcsl; VC={0:'piano',46:'harp'}   # piano and harp: real CC0 recordings (VCSL); everything else: MuseScore General
def render(name,tracks,sec=None,font=SF):
    if len(tracks)==1 and tracks[0].b==0 and tracks[0].p in VC:
        e=tracks[0].e; e=[x[:4] for x in e] if sec is None else [(max(0,x[0]-sec*8*BAR+PRE),)+x[1:4] for x in e if x[4]//8==sec]
        y=vcsl.play(VC[tracks[0].p],e); n=int((8*BAR+PRE+TAIL)*SR) if sec is not None else len(y); return np.pad(y[:n],((0,max(0,n-len(y))),(0,0)))
    mf=mido.MidiFile(ticks_per_beat=1000,type=1)
    for k,tr in enumerate(tracks):
        t=mido.MidiTrack(); mf.tracks.append(t); ch=9 if tr.b==128 else k if k<9 else k+1
        if k==0: t.append(mido.MetaMessage('set_tempo',tempo=1000000))
        if tr.b!=128: t.append(mido.Message('control_change',channel=ch,control=0,value=tr.b))
        t.append(mido.Message('program_change',channel=ch,program=tr.p)); last=0; ev=[]
        
        if sec is None: ev=[x[:4] for x in tr.e]
        else: ev=[(max(0,x[0]-sec*8*BAR+PRE),)+x[1:4] for x in tr.e if x[4]//8==sec]
        for x in sorted(ev,key=lambda x:(x[0],x[1])):
            tk=round(x[0]*1000); dt=tk-last; last=tk
            t.append(mido.Message('control_change',channel=ch,control=x[2],value=x[3],time=dt) if x[1]==2 else mido.Message('note_on' if x[1] else 'note_off',channel=ch,note=x[2],velocity=x[3],time=dt))
    mf.save(f'w/{name}.mid')
    subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','0.6','-r',str(SR),'-o','synth.midi-bank-select=mma' if 0 else 'synth.midi-bank-select=gs','-F',f'w/{name}.wav',font,f'w/{name}.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    y,_=sf.read(f'w/{name}.wav',always_2d=True); n=int((8*BAR+PRE+TAIL)*SR) if sec is not None else len(y); return np.pad(y[:n],((0,max(0,n-len(y))),(0,0)))
rng=np.random.default_rng(5)
def ir(sec,bright,pre=.018):
    n=int(sec*SR); t=np.arange(n)/SR; o=np.zeros((n+int(pre*SR),2))
    for c in (0,1):
        w=rng.standard_normal(n); y=np.zeros(n)
        for lo,hi,rt in ((90,500,1.0),(500,2000,.85),(2000,bright,.5)):
            y+=sosfilt(butter(2,[lo,hi],'bandpass',fs=SR,output='sos'),w)*np.exp(-6.9*t/(sec*rt))
        o[int(pre*SR):,c]=y
        for k in range(7): o[int((.006+.011*k+rng.random()*.006)*SR),c]+=.9*(.75**k)*np.sqrt((y**2).sum())/3
    return o/np.sqrt((o**2).sum(0).mean())
HALL=ir(2.6,6500)
def wet(y,k): return y+k*np.stack([fftconvolve(y[:,c],HALL[:,c])[:len(y)] for c in (0,1)],1)
def eq(y,lo=None,hi=None):
    if lo: y=sosfilt(butter(2,lo,'high',fs=SR,output='sos'),y,axis=0)
    if hi: y=sosfilt(butter(1,hi,'low',fs=SR,output='sos'),y,axis=0)
    return y
def pan(y,p,w=1.0):
    mid=y.mean(1);s=(y[:,0]-y[:,1])/2*w; g=np.cos((p+1)*np.pi/4)*1.414,np.sin((p+1)*np.pi/4)*1.414
    return np.stack([mid*g[0]+s,mid*g[1]-s],1)
def loop(y):
    L=int(NB*BAR*SR); y=np.pad(y,((0,max(0,3*L-len(y))),(0,0))); return y[L:2*L].copy()
def rise(t): return 1+.10*np.sin(2*np.pi*t/(8*BAR))
# --- parts
P=T(0,0); PL=T(0,0); G=T(24); Ba=T(32); Br=T(40,128); S1=T(49,20);S2=T(49,30);S3=T(49,40); Cl=T(71,17); H=T(46); Ce=T(49,40); V=T(49,20)
sec=lambda b:b//8
prevtop=64
for b,c in enumerate(PROG):
    CUR=b; t=b*BAR; root,_=CH[c]; r=m(root+'2'); r=r if r<=m('B2') else r-12; s=sec(b); up=b%8==7
    # piano left: root, then two open chord notes that swing; pedal per bar
    PL.cc(t+.03,64,110); PL.cc(t+BAR-.05,64,0); lt=[x for x in tones(c,50,64)]
    PL.n(t,BAR*.95,r,46); i=lt[min(1,len(lt)-1)]; j=lt[min(3,len(lt)-1)]
    PL.n(t+2*E8,E8*3,i,33); PL.n(t+3*E8,E8*3,j,37)
    if s in(1,3,5): PL.n(t+5*E8,E8,i,30)
    # piano right: the tune
    x=t; k=MEL[b].split(' ')
    P.cc(t+.03,64,90); P.cc(t+BAR-.06,64,0)
    for q in range(0,len(k),2):
        d=int(k[q+1])*E8
        if k[q]!='-':
            p=m(k[q]); P.n(x,d*.96,p,(50 if q==0 else 44)+(p-74)*.5)
            if s in(3,5) and q==0: P.n(x,d*.96,[z for z in tones(c,50,p-3)][-1],36)
            if s!=4: Cl.n(x+.01,d*.97,p-12 if s in(0,2) else p-12,62); Cl.cc(x,11,64); Cl.cc(x+d*.3,11,92); Cl.cc(x+d*.6,11,86); Cl.cc(x+d*.92,11,60)
        x+=d
    # guitar: picked, pattern changes by section
    gt=[z for z in tones(c,52,74)]; g0=[z for z in tones(c,43,55) if z%12==r%12] or [r+12]
    pats=[[0,2,3,4,3,2],[0,3,2,4,2,3],[0,2,4,5,4,2],[0,2,3,5,4,3],[0,-1,3,-1,4,-1],[0,3,4,5,4,3]]
    for q,z in enumerate(pats[s]):
        if z<0: continue
        p=g0[0] if q==0 else gt[min(z,len(gt)-1)]; G.n(t+q*E8,E8*2.6,p,(58 if q==0 else 50 if q==3 else 42)*(rise(t)))
    # upright bass: root, a step into the next bar
    nr=m(CH[PROG[(b+1)%NB]][0]+'2'); nr=nr if nr<=m('B2') else nr-12; rb=r-12 if r-12>=28 else r
    Ba.n(t,E8*(3.8 if s==4 else 2.8),rb,72)
    if s!=4: Ba.n(t+3*E8,E8*1.8,rb+(3 if c=='D/F#' else 7),58); 
    if s in(2,3,5): nb=nr-12 if nr-12>=28 else nr; Ba.n(t+5*E8,E8*.9,next(z for z in ((nb+1,nb+2) if b%2 else (nb-1,nb-2)) if z%12 in (2,4,6,7,9,11,1)),50)
    # brushes: a swept beat, a tap, shaker-soft ride
    if s!=4:
        Br.n(t,.1,36,34); Br.n(t+3*E8,.1,38,40); Br.n(t+5*E8,.1,38,22)
        for q in range(6): Br.n(t+q*E8,.1,42 if s<2 else 51,[34,18,24,30,18,26][q])
        if up: Br.n(t+4*E8,.1,38,28); Br.n(t+4.5*E8,.1,38,24)
    # strings: close voicing, slow bow, moved by small steps
    v=[z for z in tones(c,62,79)]; top=min(v[1:] or v,key=lambda z:abs(z-prevtop-0.1)); prevtop=top if 66<top<77 else 71
    dn=[z for z in tones(c,50,top-1)]
    for tr,p,vel in ((S1,top,52),(S2,dn[-1],50),(S2,dn[-2],46),(S3,r if r>=40 else r+12,54)):
        tr.n(t-.12 if t else 0,BAR*1.03,p,vel,.02)
    for tr in(S1,S2,S3):
        for q in range(6): tr.cc(t+q*E8,11,78+26*np.sin(np.pi*(b%4+q/6)/4))
    # cello answers, violins high line: top layer
    long={0:None,1:'A3 C#4',2:None,3:'D4 C#4',4:None}
    if s in(1,3,5,2):
        cz=[z for z in tones(c,50,64)]; seq=[cz[-1],cz[-2]] if b%2 else [cz[-2],cz[-1]]
        Ce.n(t+E8*1,E8*2.1,seq[0],66); Ce.n(t+3*E8,E8*2.9,seq[1],70)
    hz=[z for z in tones(c,55,86)]
    if b%2==0 or s in(3,5):
        for q in range(6): H.n(t+q*E8*.5+(3*E8 if b%4==2 else 0),1.6,hz[min(len(hz)-1,2+q)],40+q*2)
    if s in(3,5,2): V.n(t-.1 if t else 0,BAR*1.02,[z for z in tones(c,76,90)][0],44,.02)
def rms(y): 
    z=eq(y,150); return np.sqrt((z**2).mean())+1e-9
STEMS={
 'piano':(lambda k:wet(eq(pan(render('p',[P],k),.12,.8)*1.15+pan(render('pl',[PL],k),-.12,.8),45,3800),.32),-25,(280,-2)),
 'guitar':(lambda k:wet(eq(pan(render('g',[G],k),-.35),70,7000),.22),-30,(230,-4)),
 'bass':(lambda k:wet(eq(pan(render('ba',[Ba],k),0,.3),32,2500),.08)*1.3+wet(eq(pan(render('br',[Br],k),.2),120,8000),.18)*.8,-32,(210,-6)),
 'strings':(lambda k:wet(eq(render('s',[S1,S2,S3],k),110,4500),.45),-30,(300,-5)),
 'clarinet':(lambda k:wet(eq(pan(render('c',[Cl],k),.3,.4),150,4200),.42),-31,(350,-2)),
 'top':(lambda k:wet(eq(pan(render('h',[H],k),.4),120,8000),.4)*.9+wet(eq(pan(render('ce',[Ce],k),-.25),90,4200),.35)*.9+wet(eq(render('v',[V],k),300,6000),.5)*.5,-31,(300,-4))}
def dip(y,f,db,q=.9):
    from scipy.signal import iirpeak,lfilter; b,a_=iirpeak(f,q,fs=SR); return y+(10**(db/20)-1)*lfilter(b,a_,y,axis=0)
import os; OUT='w/ship'; os.makedirs(OUT,exist_ok=True); L8=int(8*BAR*SR); total=0
for nm,(f,db,d) in STEMS.items():
    ch=[dip(f(k),*d) for k in range(6)]; full=np.zeros((6*L8+len(ch[0]),2))
    for k,y in enumerate(ch): full[k*L8:k*L8+len(y)]+=y
    g=10**(db/20)/rms(full[:6*L8]); total=total+full*g
    for k,y in enumerate(ch):
        y=y*g; q=int(.5*SR); y[-q:]*=np.linspace(1,0,q)[:,None]; q=int(.01*SR); y[:q]*=np.linspace(0,1,q)[:,None]
        if abs(y).max()>1e-3: sf.write(f'{OUT}/m_{nm}{k}.wav',y,SR,subtype='PCM_16'); 
        else: print('silent',nm,k)
sf.write('w/ship_mix.wav',total*.8,SR)
M={'bar':BAR,'bars':NB,'pre':PRE,'sections':6,'chords':[tones(c,57,88) for c in PROG]}
json.dump(M,open('w/ship/downtown.json','w'),separators=(',',':'))
for nm,prog,bank,vel in(('harp',46,0,74),('gtr',24,0,66),('cel',8,0,58)):
    for p in range(66,90,3):
        CUR=0; x=T(prog,bank); x.n(0.0,2.2,p,vel,0); y=render('one',[x])[:int(3*SR)]; y=np.pad(y,((0,int(3*SR)-len(y)),(0,0)))
        y=wet(eq(y,90,7000 if nm!='cel' else 5000),.35); q=int(np.argmax(abs(y).max(1)>abs(y).max()*.02)); y=y[max(0,q-40):]; f=int(.4*SR); y[-f:]*=np.linspace(1,0,f)[:,None]
        sf.write(f'{OUT}/{nm}{p}.wav',(y*.35/abs(y).max()),SR,subtype='PCM_16')
