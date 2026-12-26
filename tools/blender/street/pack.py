# Packs the sidewalk things into one picture. 100 px in the render = 1 real metre = 1.25 game units, so 80 px a unit.
import glob,json,os
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/..'
its=[]
for f in sorted(glob.glob(D+'/pr/*.png'))+[D+'/st/chalk.png']:
    n=os.path.basename(f)[:-4]; im=Image.open(f).convert('RGBA'); w,h=im.size
    al=im.getchannel('A').point(lambda v:max(0,round((v-13)*255/242))); im.putalpha(al); b=al.getbbox()
    ox,oy=(220,270) if n!='chalk' else (220,0)
    its.append((n,im.crop(b),b[0]-ox,b[1]-oy))
its.sort(key=lambda i:-i[1].height); W=2048; x=y=r=0; pos={}
for n,im,ox,oy in its:
    if x+im.width+2>W: x=0; y+=r+2; r=0
    pos[n]=(x,y,im.width,im.height,ox,oy); x+=im.width+2; r=max(r,im.height)
H=y+r; A=Image.new('RGBA',(W,H))
for n,im,ox,oy in its: A.paste(im,pos[n][:2])
A.save(D+'/walk.webp',quality=88,method=6); A.save(D+'/walk.png')
json.dump(pos,open(D+'/walk.json','w'),separators=(',',':'),sort_keys=True); print(A.size,os.path.getsize(D+'/walk.webp')); print(open(D+'/walk.json').read())
