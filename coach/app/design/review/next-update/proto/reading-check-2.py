import json,glob,re,sys
import numpy as np
from PIL import Image
def lum(a):
    a=a/255.;a=np.where(a<=.03928,a/12.92,((a+.055)/1.055)**2.4);return a@np.array([.2126,.7152,.0722])
T=sys.argv[1];worst={};bad=[]
for f in sorted(glob.glob(f'{T}-*.json')):
    n=f[len(T)+1:-5];im=np.asarray(Image.open(f'{T}-{n}-bg.png').convert('RGB'),float);sc=2
    for r in json.load(open(f)):
        m=[float(x) for x in re.findall(r'[\d.]+',r['c'])]
        if r['c'].startswith('color(srgb'):m=[v*255 for v in m[:3]]+m[3:]
        al=(m[3] if len(m)>3 else 1)*r['o']
        if al<.05:continue
        x,y,w,h=[v*sc for v in r['r']];p=im[int(y+h*.15):int(y+h*.85),int(x):int(x+w)].reshape(-1,3)
        if not len(p):continue
        fg=np.array(m[:3])*al+p*(1-al);a,b=lum(fg),lum(p);v=float(np.percentile((np.maximum(a,b)+.05)/(np.minimum(a,b)+.05),2))
        need=3 if r['s']>=24 or(r['s']>=18.6 and r['b']>=700) else 4.5
        s='-'.join(n.split('-')[2:]);k=(s,'-'.join(n.split('-')[:2]))
        if k not in worst or v/need<worst[k][0]/worst[k][1]:worst[k]=(round(v,2),need,r['t'])
        if v<need:bad.append((round(v,2),need,n,r['t'],round(r['s'],1),r['c'],[round(q) for q in r['r'][:2]]))
for k in sorted(worst):print(*k,worst[k])
print('BELOW',len(bad));[print(b) for b in sorted(bad)[:70]]
