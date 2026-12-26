import numpy as np,soundfile as sf,subprocess,random,os,glob
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve,resample_poly,lfilter
SR=48000; rng=np.random.default_rng(3); R=random.Random(4)
C='debs/cdogs-sdl-data/usr/share/games/cdogs-sdl/sounds/'; SP='/usr/share/sonic-pi/samples/'; AM='debs/redeclipse-data/usr/share/games/redeclipse/data/sounds/ambience/'
def load(f,rate=1.0):
    o=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(int(SR/rate)),'-f','f32le','-'],capture_output=True,check=True).stdout; return np.frombuffer(o,'f4').astype(float).copy()
def bp(y,lo=None,hi=None,o=2):
    if lo: y=sosfilt(butter(o,lo,'high',fs=SR,output='sos'),y,axis=0)
    if hi: y=sosfilt(butter(o,hi,'low',fs=SR,output='sos'),y,axis=0)
    return y
def noise(n): return rng.standard_normal(n)
def pink(n):
    f=np.fft.rfft(noise(n)); f/=np.maximum(np.sqrt(np.arange(len(f))),20); y=np.fft.irfft(f,n); return y/y.std()
def slow(n,hz,lo=0,hi=1):   # a smooth random curve that loops
    k=max(3,int(n/SR*hz)); p=rng.random(k); x=np.arange(n)*k/n; i=x.astype(int); f=x-i; f=f*f*(3-2*f); return lo+(hi-lo)*(p[i%k]*(1-f)+p[(i+1)%k]*f)
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-np.maximum(0,t-a)/d)
def put(b,y,t,g=1.0):
    i=int(t*SR); y=y[:max(0,len(b)-i)]; b[i:i+len(y)]+=g*y
def nrm(y): return y/abs(y).max()
def modal(fs,ds,gs,sec,hit=.0008):
    n=int(sec*SR);t=np.arange(n)/SR;y=sum(g*np.sin(2*np.pi*f*t+rng.random()*6)*np.exp(-t/d) for f,d,g in zip(fs,ds,gs)); h=bp(noise(int(.004*SR)),1500)*np.hanning(int(.004*SR)); y=fftconvolve(y,np.pad(np.hanning(max(3,int(hit*SR))),(0,1)))[:n]; y=nrm(y); y[:len(h)]+=.12*h; return y
def room(sec,hi): 
    n=int(sec*SR);t=np.arange(n)/SR; y=np.stack([bp(noise(n),120,hi)*np.exp(-6.9*t/sec) for _ in(0,1)],1); return y/np.sqrt((y**2).sum(0))
ST=room(1.1,4200); FAR=room(2.2,1800)
def verb(y,k,h=ST,tail=.9):
    y=np.pad(y,(0,int(tail*SR))); w=np.stack([fftconvolve(y,h[:,c])[:len(y)] for c in(0,1)],1); return y[:,None]+k*w
def save(n,y,pk=-6):
    y=y if y.ndim==2 else y[:,None]; y=y*10**(pk/20)/abs(y).max(); f=min(len(y)//4,int(.03*SR)); y[-f:]*=1 if n in('wind','rush','city') else np.linspace(1,0,f)[:,None]; sf.write(f'w/ship/{n}.wav',y,SR,subtype='PCM_16')
def ext(y): return np.concatenate([y,y[:int(.5*SR)]])   # half a second more than one round, so a loop point can sit safely inside
def grip(sec):   # a glove closing on rope: many tiny slips, no recording
    n=int(sec*SR); y=np.zeros(n+2400); t=0
    while t<sec: k=int(rng.uniform(.001,.004)*SR); put(y,noise(k)*np.hanning(k),t,rng.uniform(.2,1)*np.sin(np.pi*min(1,t/sec*.9+.1))); t+=rng.exponential(.0022)
    return nrm(bp(y,260,2400)[:n])
def wrap(y,x):   # crossfade the end into the start so it loops
    x=int(x*SR); a=y[:-x].copy(); w=np.linspace(0,1,x)[:,None]; a[:x]=a[:x]*np.sqrt(w)+y[-x:]*np.sqrt(1-w); return a
# wind over the roofs: slow gusts, a low hum round the chimneys. No whistle.
n=30*SR; w=np.zeros((n,2)); g=slow(n,.22,.25,1)
for c in(0,1):
    for lo,hi,k in((60,220,1.0),(220,600,.7),(600,1500,.28),(1500,3500,.08)): w[:,c]+=k*bp(pink(n),lo,hi)*slow(n,.5,.4,1)*(g if hi>300 else .5+.5*g)
save('wind',ext(wrap(w,2)),-9)
# air in her ears and coat when she is fast: broad air plus cloth fluttering unevenly
n=14*SR; w=np.zeros((n,2)); ph=np.cumsum(slow(n,1.5,9,17))/SR; fl=np.maximum(0,np.sin(2*np.pi*ph))**3*slow(n,3,.2,1)
for c in(0,1): w[:,c]=bp(pink(n),180,1400)*slow(n,1.2,.6,1)+.35*bp(pink(n),1200,5000)*slow(n,2,.4,1)+.9*fl*bp(pink(n),250,1900)
save('rush',ext(wrap(w,1.5)),-9)
# a rope under load: it sticks and slips, each slip rings the fibres
def creak(sec,f0,f1):
    n=int(sec*SR); y=np.zeros(n+4800); t=.01
    while t<sec*.92:
        u=t/sec; f=(f0+(f1-f0)*u)*(1+rng.normal(0,.16)); a=np.sin(np.pi*min(1,u*1.15))**1.2*rng.uniform(.45,1)
        k=int(.004*SR); put(y,noise(k)*np.exp(-np.arange(k)/(SR*.0009)),t,a); t+=1/f
    o=0
    for f,q,g in((310,9,1),(520,11,.8),(870,12,.5),(1480,14,.28),(2300,12,.12)):
        f*=rng.uniform(.93,1.07); o=o+g*sosfilt(butter(1,[f*(1-.5/q),f*(1+.5/q)],'band',fs=SR,output='sos'),y)
    return nrm(o)
for i,(s,a,b) in enumerate(((.34,38,62),(.42,55,34),(.3,46,70),(.5,60,30),(.38,33,55),(.45,70,42))): save(f'creak{i}',verb(creak(s,a,b),.12,tail=.4),-8)
# cloth: a coat snapping in the air. Soft slaps, never a synth swoosh
def rub(sec,lo,hi,rate):   # cloth on cloth: soft uneven brushing
    n=int(sec*SR); return nrm(bp(pink(n),lo,hi)*slow(n,rate,.05,1)**2*np.sin(np.pi*np.arange(n)/n)**.7)
def paper(sec,k):   # thin paper bending: small dry snaps, each a little different, over a faint rustle
    n=int(sec*SR); y=np.zeros(n+2400)
    for _ in range(k):
        m=int(rng.uniform(.002,.012)*SR); f=rng.uniform(900,4200); s=bp(noise(m+300)[:m],f*.6,min(9000,f*1.9))*np.exp(-np.arange(m)/(m*.25)); t=sec*rng.beta(1.6,2.2); put(y,nrm(s),t,rng.uniform(.1,1)**2)
    put(y,rub(sec,900,5500,18),0,.16); return nrm(y[:n])
def flap(k,sec):
    n=int(sec*SR); y=np.zeros(n+9600); t=.0
    for i in range(k):
        m=int(rng.uniform(.05,.1)*SR); s=bp(pink(m+400)[:m],140,rng.uniform(900,2200))*env(m,.008,.022); put(y,s,t,.9**i*rng.uniform(.6,1)); t+=rng.uniform(.05,.1)
    m=int(sec*SR); sw=bp(pink(m),250,1500)*np.sin(np.pi*np.arange(m)/m)**2; put(y,sw,0,.55); put(y,rub(sec*.8,160,1700,16),.01,.45); return nrm(y)
for i,(k,s) in enumerate(((2,.3),(3,.36),(4,.42),(3,.33),(2,.4),(4,.36))): save(f'flap{i}',verb(flap(k,s),.10,tail=.4),-8)
# the hook finds the ring: small iron, short; a glove closing on rope
slide=[grip(.42) for i in range(4)]
def clink(f): 
    r=[1,1.52,2.31,2.94,4.12,5.4]; return modal([f*x*rng.uniform(.98,1.02) for x in r],[.10,.07,.05,.04,.025,.015],[1,.7,.55,.4,.25,.12],.35)
for i,f in enumerate((1180,1320,1090,1250,1410)):
    y=np.zeros(int(.6*SR)); put(y,bp(clink(f),500,6500),0,.42); put(y,bp(clink(f*1.19),500,6500),.034+.01*i%.02,.2)
    k=int(.13*SR); put(y,bp(nrm(slide[i%4]),180,2600)[int(.12*SR):int(.12*SR)+k]*env(k,.006,.045),.004,.9); put(y,bp(noise(2400),90,320)*env(2400,.002,.018),0,1.2)
    save(f'hook{i}',verb(y,.14,tail=.4),-7)
# a flame takes in a glass lantern: a breath, a few crackles, the glass ticks as it warms
fb=load(C+'fireball.wav',.62)
def glass(f,q=1): return modal([f,f*2.32,f*4.25,f*6.63],[.16*q,.09*q,.05*q,.03*q],[1,.5,.25,.12],.5)
def flame(sec,big=0):
    n=int(sec*SR); y=bp(pink(n),70,900 if big else 700)*env(n,.05,.13+.2*big)*(.6+.4*slow(n,14)); y=nrm(y)
    f=bp(fb,60,1100); f=nrm(f)*env(len(f),.03,.18+.2*big); z=np.zeros(max(n,len(f))); put(z,y,0,.6); put(z,f,0,.7)
    for _ in range(5+6*big): put(z,bp(noise(200),900,5200)*env(200,.0003,.0008),rng.uniform(.05,sec*.7),rng.uniform(.03,.12))
    return z
for i in range(4): y=np.pad(flame(.6),(0,4800)); put(y,glass(1650+130*i,.6),.05,.10); save(f'flame{i}',verb(y,.15,tail=.5),-9)
# the street lamp at home: a hand on the iron post, then the big flame
y=np.zeros(int(2.4*SR)); put(y,modal([212,418,655,1010,1490,2230],[.5,.4,.28,.2,.12,.07],[1,.8,.6,.45,.25,.12],1.6),0,.6); put(y,bp(nrm(slide[1]),200,2500),.05,.35); put(y,flame(1.5,1),.20,1.0); put(y,glass(1240,1.4),.27,.16); save('lamp',verb(y,.3,tail=1.2),-6)
# two knuckles on lantern glass
for i,f in enumerate((1,1.12)):   # mostly knock, only a trace of glass, so it never reads as a beep
    y=np.zeros(int(.3*SR)); put(y,bp(noise(2200),180,1500)*env(2200,.0006,.009),0,1); put(y,modal([v*f for v in(236,415,690,1130,1790,2570,3480)],[.022,.018,.014,.012,.010,.008,.006],[1,.9,.7,.5,.4,.3,.2],.12),0,.55); save(f'tap{i}',verb(y,.2,tail=.6),-7)
# boots on roof tiles, and one hard landing
def boot(i):   # gravel recordings (CC0), their grit turned down, over a heel on clay tile
    g=bp(nrm(load(C+f'footsteps/gravel/{i}.ogg',.9+.02*i)),120,2600); g=g[max(0,int(np.argmax(abs(g)>.25*abs(g).max()))-60):][:int(.16*SR)]; g=g*env(len(g),.001,.045); y=np.zeros(int(.2*SR)); put(y,g,0,.55)
    put(y,modal([v*rng.uniform(.95,1.05) for v in(178,342,560,910)],[.03,.022,.014,.008],[1,.7,.45,.25],.18),0,.75); return nrm(y)
steps=[boot(i) for i in range(9)]
for i in range(6): save(f'step{i}',verb(bp(nrm(steps[i]),60,3600),.12,tail=.4),-8)
for i in range(2):
    y=np.zeros(int(.5*SR)); put(y,bp(nrm(steps[6+i]),50,2600),0,1); put(y,bp(nrm(steps[2+i]),60,2600),.055,.6); k=int(.18*SR); put(y,bp(noise(k),40,130)*env(k,.004,.05),0,1.6); put(y,flap(2,.3),.03,.25); save(f'land{i}',verb(y,.16,tail=.5),-5)
# the stair door, the mitten, the paper kite, the paper boat, a menu touch
y=np.zeros(int(.9*SR)); put(y,bp(nrm(load(C+'door.ogg',.85)),60,3800),0); put(y,creak(.45,26,44),.18,.3); save('door',verb(y,.2,tail=.7),-9)
save('mitten',verb(rub(.34,120,1500,14),.1,tail=.3),-10)
save('kite',verb(np.concatenate([paper(.34,60),paper(.22,30)*.6]),.12,tail=.3),-11)
save('boat',verb(bp(paper(.3,34),200,4500),.12,tail=.3),-11)
y=np.zeros(int(.12*SR)); put(y,bp(noise(1500),220,1900)*env(1500,.0008,.006),0,1); put(y,modal([190,335,610],[.014,.010,.007],[1,.7,.4],.08),0,.5); save('ui',verb(y,.08,tail=.2),-10)
# the street far below: slow traffic, people talking, someone walking home. 58 s before it repeats
n=60*SR; b=np.zeros((n,2)); roll=np.stack([bp(pink(n),45,240)+.35*bp(pink(n),240,800) for _ in(0,1)],1)*slow(n,.15,.5,1)[:,None]; b+=roll/roll.std()*.5
for t0,dur,dr in((3,9,1),(14,11,-1),(24,8,1),(33,12,1),(44,9,-1),(51,8,-1)):   # one car at a time goes by, tyres then engine
    m=int(dur*SR); u=np.linspace(-1,1,m); a=np.exp(-(u/.36)**2); ty=bp(pink(m),250,1100)*a+.8*bp(pink(m),60,190)*np.exp(-((u-.06)/.42)**2)
    for c in(0,1): put(b[:,c],ty,t0,.75*np.sqrt((1+(dr*u if c else -dr*u)*.8)/2))
txt=["did you bring the bread home already","no no I told her we would come after supper","and then he laughed and dropped the whole basket","is it always this dark on our street","come on it is late the little one is asleep","you know what she said to me on the bridge","I left it by the window next to the blue cup","oh that is lovely when did you make it","we should walk down by the water tomorrow","careful the step is wet"]
vs=['en-us+m3','en-gb+f2','en-us+m7','en-gb+f4','en-us+f3','en-gb+m2','en-us+m5','en-gb-scotland+f5']; murm=np.zeros((n,2))
for i in range(56):
    f='w/v.wav'; subprocess.run(['espeak-ng','-v',vs[i%8],'-s',str(R.randint(120,165)),'-p',str(R.randint(25,65)),'-w',f,R.choice(txt)],check=True,stderr=subprocess.DEVNULL); v=load(f,R.uniform(.9,1.08)); v=bp(v/v.std(),160,1150)
    p=R.random(); g=R.uniform(.3,1); t=R.uniform(0,57)
    for c in(0,1): put(murm[:,c],v,t,g*np.sqrt(p if c else 1-p))
murm=np.stack([fftconvolve(murm[:,c],FAR[:,c])[:n] for c in(0,1)],1); murm*=slow(n,.12,.35,1)[:,None]; b+=murm/murm.std()*.33
walk=np.zeros((n,2))
for t0,p,pace,cnt in((6,-.6,.56,16),(27,.7,.5,20),(45,-.1,.62,14)):
    for q in range(cnt):
        s=bp(nrm(steps[(q*5+int(t0))%9]),150,1700); u=q/cnt; pp=p*(1-u)-p*u*.3; g=.35+.65*np.sin(np.pi*u); 
        for c in(0,1): put(walk[:,c],s,t0+q*pace+R.gauss(0,.015),g*np.sqrt((1+(pp if c else -pp))/2))
walk=.4*walk+np.stack([fftconvolve(walk[:,c],FAR[:,c])[:n] for c in(0,1)],1)*1.4; b+=walk/abs(walk).max()*1.6
save('city',ext(wrap(b,2)),-9)
