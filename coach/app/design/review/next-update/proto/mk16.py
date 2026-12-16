from PIL import Image, ImageDraw, ImageFont
import os, shutil
R='/home/user/Test/coach/app/design/review'
OUT=f'{R}/next-update/sheets'; PF='/mnt/project-files/sately/next-update/design'
os.makedirs(OUT,exist_ok=True)
F=lambda s,w='SemiBold': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
def sheet(name,title,note,rows,colw=393):
  pad=40; rowsimg=[]
  for lab,paths in rows:
    ims=[]
    for p in paths:
      im=Image.open(p).convert('RGB'); h=int(im.height*colw/im.width); ims.append(im.resize((colw,h),Image.LANCZOS))
    rowsimg.append((lab,ims))
  W=pad*2+max(len(i)*(colw+24)-24 for _,i in rowsimg)
  H=pad+70+sum(40+max(m.height for m in i)+30 for _,i in rowsimg)+pad
  c=Image.new('RGB',(W,H),'#F4F1EC'); d=ImageDraw.Draw(c)
  d.text((pad,pad),title,font=F(30),fill='#1F1A17'); d.text((pad,pad+40),note,font=F(17,'Regular'),fill='#5A524C')
  y=pad+90
  for lab,ims in rowsimg:
    d.text((pad,y),lab,font=F(18),fill='#3A332E'); y+=34; x=pad
    for m in ims: c.paste(m,(x,y)); x+=colw+24
    y+=max(m.height for m in ims)+30
  c.save(f'{OUT}/{name}.png'); c.convert('RGB').save(f'{PF}/{name}.jpg',quality=88)
  print(name,c.size)
def crop(src,box,name):
  im=Image.open(src).crop(box); im.save(f'{OUT}/{name}.png'); print(name,im.size)
P='pol4'; ba=lambda d,n:[f'{d}/{n}-before-light.png',f'{d}/{n}-after-light.png',f'{d}/{n}-before-dark.png',f'{d}/{n}-after-dark.png']
L='Before light · After light · Before dark · After dark (393 pt)'
sheet('16-welcome-setup-paywall','Welcome, setup and Pro in the scene',L,[(n.title(),ba(P,n)) for n in ['welcome','setup','plan','pro']]+[('App Review paywall 1320x2868 (before · after)',[f'{P}/pro-review-before.png',f'{P}/pro-review-after.png'])])
sheet('17-food-results','Food results: photo, described meal, barcode',L+'. Estimates stay labeled AI estimate; Not medical advice kept.',[(n.title(),ba(P,n)) for n in ['photo','described','barcode']])
sheet('18-glass-tab-bar','Glass floating tab bar and camera button',L,[(n.title(),ba('bar',n)) for n in ['today','coach','progress']])
sheet('19-living-scene-goal-hit','Living scene and goal-hit moment','Living: 4 frames over 10 s (clouds drift, light breathes). Goal hit: 5 frames over 2.4 s. Reduce Motion shows frame 1 still. Video: living-scene-light.mp4 / -dark.mp4',
  [('Living scene, light',[f'motion/live-light-{i}.png' for i in range(4)]),('Living scene, dark',[f'motion/live-dark-{i}.png' for i in range(4)]),
   ('Goal hit, light',[f'motion/goal-light-{i}.png' for i in range(5)]),('Goal hit, dark',[f'motion/goal-dark-{i}.png' for i in range(5)])])
sheet('20-report-doctor-reminders','Report a problem, doctor summary, reminders that follow your dose',L,[(t,ba('more',n)) for t,n in [('Report a problem','sheet-report'),('Doctor summary','sheet-doctor'),('Reminders after a dose step-up','sheet-remind')]])
sheet('21-widget','Home Screen widget in the scene','Before (1.0, light) · After light · After dark. All 8 states. Stopped state no longer says "Keep it off" or "protects your muscle".',
  [('Widget',[f'{R}/widget/widget-light.png','ext/widget-after-light.png','ext/widget-after-dark.png'])],colw=620)
sheet('22-launch-reveal','Launch reveal: the logo sun rises into the scene','Before: 1.0 reveal. After: 6 frames over about 1.6 s, light then dark. Ends on Today.',
  [('Before (1.0)',[f'{R}/1.0-reveal/sheet.png'])],colw=1400)
sheet('22b-launch-reveal-after','Launch reveal after: frames 1 to 6','Light (top) and dark (bottom)',
  [('Light',[f'ext/reveal-light-{i}.png' for i in range(6)]),('Dark',[f'ext/reveal-dark-{i}.png' for i in range(6)])],colw=262)
sheet('23-app-store-drafts','Draft App Store screenshots (1320x2868)','Top: current 1.0 shots. Below: drafts in the scene with headlines, light and dark. Headline copy is a draft for Growth.',
  [('Current',[f'/home/user/Test/coach/store/screenshots/sately-{i}.png' for i in range(1,7)]),('Draft, light',[f'ext/store-light-{i}.png' for i in range(1,7)]),('Draft, dark',[f'ext/store-dark-{i}.png' for i in range(1,7)])],colw=300)
# 3x close-ups
crop('ext/widget-after-light@3.png',(60,60,1660,620),'21c-widget-closeup-light')
crop('ext/widget-after-dark@3.png',(60,60,1660,620),'21c-widget-closeup-dark')
crop('ext/store-light-2.png',(0,0,1320,1300),'23c-store-closeup-light')
crop('ext/store-dark-1.png',(0,0,1320,1300),'23c-store-closeup-dark')
for d,n in [('pol4','photo-after-light'),('pol4','barcode-after-dark'),('bar','today-after-light'),('bar','coach-after-dark'),('more','sheet-doctor-after-light'),('more','sheet-report-after-dark')]:
  im=Image.open(f'{d}/{n}.png'); h=im.height
  crop(f'{d}/{n}.png',(0,h-560,786,h) if d=='bar' else (0,0,786,900),f'cu-{n}')
