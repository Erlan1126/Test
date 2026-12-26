from PIL import Image,ImageDraw,ImageFilter
import numpy as np
from scipy import ndimage as N
h=Image.open('h_head.png').convert('RGBA') if not __import__('os').path.exists('h_head0.png') else Image.open('h_head0.png').convert('RGBA'); h.save('h_head0.png')
a=np.array(h).astype(float); A=a[...,3]; sol=A>200; top=np.zeros_like(sol); top[:350]=True
cl=N.binary_fill_holes(N.binary_closing(np.pad(A>60,20),iterations=9))[20:-20,20:-20]; hole=(cl&(A<250)&top)&N.binary_erosion(cl,iterations=1)
i=N.distance_transform_edt(~sol,return_distances=False,return_indices=True); near=a[i[0],i[1],:3]*.72
k=(1-A/255)[...,None]; a[...,:3]=np.where(hole[...,None],a[...,:3]*(1-k)+near*k,a[...,:3]); a[...,3]=np.where(hole,255,A)
h=Image.fromarray(a.round().clip(0,255).astype('uint8'),'RGBA'); h.save('h_head.png')
m=Image.new('L',h.size); d=ImageDraw.Draw(m); col=h.convert('RGB').copy(); dc=ImageDraw.Draw(col); lm=Image.new('L',h.size); dl=ImageDraw.Draw(lm)
for x,y in((231,352),(263,351)):
    c=tuple(int(q*1.0) for q in h.getpixel((x,y+12))[:3]); dc.rectangle((x-13,y-10,x+12,y+10),fill=c); d.ellipse((x-9,y-6,x+8,y+5),fill=255); dl.arc((x-8,y-5,x+7,y+4),20,160,fill=230,width=2)
b=Image.composite(col,h.convert('RGB'),m.filter(ImageFilter.GaussianBlur(1))); b=Image.composite(Image.new('RGB',h.size,(82,48,46)),b,lm.filter(ImageFilter.GaussianBlur(.5))); b.putalpha(h.getchannel('A')); b.save('h_blink.png')
