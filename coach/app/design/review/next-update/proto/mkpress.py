from PIL import Image, ImageDraw, ImageFont
F=lambda s,w='SemiBold': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
names=[('seg','Appetite segment'),('tab','Tab bar item'),('cam','Camera button'),('suggest','Coach suggestion row'),('weigh','Small glass button (Weigh in)'),('editplan','Small button on glass card'),('logshot','Main ink button (Log shot)'),('dose','Dose chip')]
def sheet(scheme,out):
  rows=[]
  for n,l in names:
    ims=[Image.open(f'press/{n}-{scheme}-{v}-{s}.png') for v,s in [('before','rest'),('before','press'),('after','press')]]
    rows.append((l,ims))
  colw=max(max(i.width for i in ims) for _,ims in rows); colw=min(colw,1179)
  sc=lambda im: im if im.width<=colw else im.resize((colw,int(im.height*colw/im.width)))
  H=140+sum(60+max(sc(i).height for i in ims)+30 for _,ims in rows); Wd=60+3*(colw+40)
  c=Image.new('RGB',(Wd,H),'#F4F1EC'); d=ImageDraw.Draw(c)
  d.text((40,30),f'Press states on glass ({scheme}), 3x',font=F(44),fill='#1F1A17')
  for i,t in enumerate(['Resting','Pressed now (1.1.0)','Pressed, proposed']): d.text((40+i*(colw+40),100),t,font=F(30),fill='#5A524C')
  y=150
  for l,ims in rows:
    d.text((40,y),l,font=F(28),fill='#3A332E'); y+=44
    for i,im in enumerate(ims): c.paste(sc(im),(40+i*(colw+40),y))
    y+=max(sc(i).height for i in ims)+30
  c.save(out); print(out,c.size)
sheet('light','press-light.png'); sheet('dark','press-dark.png')
def cb(out):
  ims=[Image.open(f'press/{k}-{s}-{v}.png') for k in ['coachbottom'] for s in ['light','dark'] for v in ['before','after']]
  ims=[i.crop((0,i.height-1100,i.width,i.height)).resize((393,367)) for i in ims]
  kb=[Image.open(f'press/coachkb-{s}-{v}.png') for s in ['light','dark'] for v in ['before','after']]
  kb=[i.crop((0,i.height-700,i.width,i.height)).resize((393,233)) for i in kb]
  c=Image.new('RGB',(4*410+20,367+233+140),'#F4F1EC');d=ImageDraw.Draw(c)
  d.text((20,10),'Coach bottom: before / after, light then dark. Top: keyboard down. Bottom: keyboard up (simulated).',font=F(20),fill='#1F1A17')
  for i,t in enumerate(['Light, now','Light, proposed','Dark, now','Dark, proposed']): d.text((20+i*410,45),t,font=F(18),fill='#5A524C')
  for i,im in enumerate(ims): c.paste(im,(20+i*410,75))
  for i,im in enumerate(kb): c.paste(im,(20+i*410,75+367+20))
  c.save(out);print(out)
cb('coachfix.png')
