# Plays notes from the Versilian Community Sample Library (CC0): Steinway B grand and concert harp.
import glob,re,numpy as np,soundfile as sf
from scipy.signal import resample
V='/home/user/sgossner/vcsl/Chordophones/'; _N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}; SR=48000
def _key(s): a=re.match(r'([A-G])(#?)(\d)',s); return 12*(int(a[3])+1)+_N[a[1]]+(a[2]=='#')
BANK={'piano':{},'harp':{}}; _C={}
for f in glob.glob(V+'Zithers/Grand Piano, Steinway B/Sus/*.wav'): p=f.split('_Close_')[1].split('_'); BANK['piano'].setdefault(_key(p[0]),{})[int(p[1][2])]=f
for f in glob.glob(V+'Composite Chordophones/Concert Harp/*.wav'): p=f.split('KSHarp_')[1].split('_'); BANK['harp'].setdefault(_key(p[0]),{})[4 if p[1][0]=='f' else 2]=f
def f0(y,sr,g):   # strongest agreement of the first harmonics near the wanted pitch, in cents off
    y=y.mean(1)[int(.08*sr):int(1.1*sr)]; Y=abs(np.fft.rfft(y*np.hanning(len(y)),2**19)); hz=sr/2**19; c=np.arange(-60,60.5,.5); s=0
    for h in (1,2,3): s=s+np.array([Y[int(round(g*h*2**(x/1200)/hz))] for x in c])/Y[int(g*h*.96/hz):int(g*h*1.04/hz)].max()
    return c[int(np.argmax(s))]
def sample(inst,key,lay):
    k=(inst,key,lay)
    if k not in _C:
        L=BANK[inst][key]; y,sr=sf.read(L[min(L,key=lambda q:abs(q-lay))],always_2d=True); y=y[:int(9*sr)]; a=abs(y).max(1); on=int(np.argmax(a>a.max()*.04)); y=y[max(0,on-int(.003*sr)):]; y[:60]*=np.linspace(0,1,60)[:,None]
        _C[k]=(y/np.sqrt((y[:int(.6*sr)]**2).mean()),sr,f0(y,sr,440*2**((key-69)/12)) if key<96 else 0)
    return _C[k]
def note(inst,p,v,d):
    key=min(BANK[inst],key=lambda q:(abs(q-p),q)); y,sr,c=sample(inst,key,2 if v<48 else 3 if v<74 else 4); r=2**((p-key)/12-c/1200)*sr/SR
    rel={'piano':.16,'harp':.9}[inst]; n=min(int((d+rel*5)*SR),int((len(y)-2)/r)); x=np.arange(n)*r; i=x.astype(int); u=(x-i)[:,None]; z=y[i]*(1-u)+y[i+1]*u
    q=int(d*SR); 
    if n>q: z[q:]*=np.exp(-np.arange(n-q)/(rel*SR))[:,None]
    e=min(400,n); z[-e:]*=np.linspace(1,0,e)[:,None]; return z*(v/100)**1.7*.12
def play(inst,ev,n=None):   # ev: (time, on, key, velocity) like the midi version
    on={}; notes=[]
    for t,k,p,v in sorted((x for x in ev if x[1]!=2),key=lambda x:(x[0],x[1])):
        if k and v: on.setdefault(p,[]).append((t,v))
        elif on.get(p): s,w=on[p].pop(0); notes.append((s,t-s,p,w))
    out=np.zeros((int((max((a+b for a,b,_,_ in notes),default=0)+6)*SR),2))
    for t,d,p,v in notes: z=note(inst,p,v,d); i=int(t*SR); z=z[:len(out)-i]; out[i:i+len(z)]+=z
    return out
if __name__=='__main__':
    for I in BANK:
        o=[(k,sample(I,k,3)[2]) for k in sorted(BANK[I]) if 30<k<96]; print(I,'keys',len(BANK[I]),'cents off, corrected:',o)
