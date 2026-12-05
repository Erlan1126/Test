# Synthesized trailer music beds (no samples, no licenses): pad + arpeggio + kick/hat, per game.
import numpy as np, wave, sys
SR=44100
def note(n): return 440*2**((n-69)/12)
def env(t,a,d,dur):
    e=np.minimum(t/a,1)*np.exp(-np.maximum(t,0)/d); e[t>dur]*=np.exp(-(t[t>dur]-dur)*12); return e
def make(out,bpm,prog,scale_minor,length,brightness,end_at):
    N=int(SR*length);mix=np.zeros(N);t=np.arange(N)/SR;beat=60/bpm;bar=beat*4
    for i in range(int(length/bar)+1):
        start=i*bar
        if start>=end_at: break
        root,mn=prog[i%len(prog)];chord=[root,root+(3 if mn else 4),root+7,root+12]
        s0=int(start*SR);s1=min(N,int((start+bar)*SR));tt=t[s0:s1]-start
        for k,n in enumerate(chord):  # pad
            f=note(n);w=np.sin(2*np.pi*f*tt)+0.3*np.sin(2*np.pi*f*2.003*tt)
            mix[s0:s1]+=0.05*w*np.minimum(tt/0.3,1)*np.minimum((bar-tt)/0.2,1)
        for st in range(8):  # arpeggio 8ths
            n=chord[[0,1,2,3,2,1,2,3][st]]+12;a0=start+st*beat/2;p0=int(a0*SR);p1=min(N,p0+int(SR*0.5))
            if p0>=N:break
            tt2=t[p0:p1]-a0;f=note(n)
            w=(np.sin(2*np.pi*f*tt2)+brightness*np.sin(2*np.pi*2*f*tt2)*0.4)*np.exp(-tt2*7)
            mix[p0:p1]+=0.09*w
        for b in range(4):  # kick + hat
            k0=int((start+b*beat)*SR);k1=min(N,k0+int(SR*0.25));tk=t[k0:k1]-(start+b*beat)
            mix[k0:k1]+=0.35*np.sin(2*np.pi*(50+90*np.exp(-tk*30))*tk)*np.exp(-tk*14)
            h0=int((start+b*beat+beat/2)*SR);h1=min(N,h0+int(SR*0.05))
            if h0<N: mix[h0:h1]+=0.04*np.random.default_rng(b+i).standard_normal(h1-h0)*np.exp(-np.arange(h1-h0)/SR*80)
    # final chord on the end card
    root=prog[0][0];s0=int(end_at*SR);tt=t[s0:]-end_at
    for n in [root,root+(3 if scale_minor else 4),root+7,root+12,root+16 if not scale_minor else root+15]:
        f=note(n+12);mix[s0:]+=0.07*(np.sin(2*np.pi*f*tt)+0.25*np.sin(4*np.pi*f*tt))*np.exp(-tt*0.9)*np.minimum(tt/0.02,1)
    # simple echo + fade out + normalize
    d=int(SR*beat*0.75);mix[d:]+=0.25*mix[:-d]
    mix*=np.minimum((length-t)/1.0,1).clip(0,1)
    mix=np.tanh(mix*1.2);mix/=np.abs(mix).max()*1.12
    st=np.stack([mix,np.roll(mix,180)],1)
    with wave.open(out,'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((st*32767).astype('<i2').tobytes())
L=float(sys.argv[1]) if len(sys.argv)>1 else 30
make('public/skyrise-music.wav',112,[(62,0),(69,0),(71,1),(67,0)],False,L,0.6,L-4.5)
make('public/buildaroo-music.wav',120,[(60,0),(65,0),(57,1),(67,0)],False,L,0.9,L-4.5)
make('public/lumen-rush-music.wav',100,[(57,1),(53,0),(48,0),(55,0)],True,L,0.3,L-4.5)
