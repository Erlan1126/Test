from PIL import Image, ImageDraw, ImageFont
R='/home/user/Test/coach/app/design/review/next-update/sheets'; P='/mnt/project-files/sately/next-update/design'
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',40)
def sheet(items,out,cols,q=86,mx=3000):
    ims=[]
    for f,lab in items:
        i=Image.open(f).convert('RGB') if isinstance(f,str) else f
        c=Image.new('RGB',(i.width,i.height+80),'#F2EEE8');c.paste(i,(0,80));ImageDraw.Draw(c).text((24,18),lab,fill='#222',font=F);ims.append(c)
    w,h=ims[0].size;rows=(len(ims)+cols-1)//cols
    o=Image.new('RGB',(cols*(w+20)-20,rows*(h+20)-20),'#BBB')
    for k,i in enumerate(ims):o.paste(i,((k%cols)*(w+20),(k//cols)*(h+20)))
    o.thumbnail((mx,mx))
    for d in (R,P): o.save(f'{d}/{out}.jpg',quality=q)
f='tabs2/'
L={'progress-full':'Progress','you-full':'You','coach':'Coach','chat':'Coach chat','progress':'Progress','progress-low':'Progress, bottom','you':'You','you-low':'You, bottom','sheet-weigh':'Weigh in','sheet-log':'Log a meal','sheet-shot':'Log your shot'}
for s in ['light','dark']:
    sheet([(f'{f}{t}-{v}-{s}.png',f'{L[t]} · {"NOW 1.0.1" if v=="before" else "NEW"}') for t in ['coach','chat','progress','progress-low','you','you-low'] for v in ['before','after']],f'12-tabs-before-after-{s}',6,mx=3600)
    sheet([(f'{f}{t}-{v}-{s}.png',f'{L[t]} · {"NOW 1.0.1" if v=="before" else "NEW"}') for t in ['sheet-weigh','sheet-log','sheet-shot'] for v in ['before','after']],f'13-sheets-before-after-{s}',6)
def close(fn,box):
    im=Image.open(fn).convert('RGB').crop(box); return im.resize((int(im.width*1.5),int(im.height*1.5)),Image.LANCZOS)
import json
def ypos(n,t): return [round(p['y']) for p in json.load(open(f'tabs2/{n}.pts.json')) if p['t']==t][0]
for s in ['light','dark']:
    yd=ypos(f'progress-full-after-{s}','Yesterday'); yr=ypos(f'you-full-after-{s}','Reminders')
    sheet([(close(f'{f}progress-full-after-{s}.png',(0,2*yd-90,786,2*yd+530)),f'3x · Progress daily rows · {s}'),(close(f'{f}you-full-after-{s}.png',(0,2*yr-90,786,2*yr+530)),f'3x · You settings · {s}')],f'14b-closeup-lists-{s}',2,q=90)
    sheet([(f'{f}{t}-after-{s}.png',f'{L[t]} · full scroll · {s}') for t in ['progress-full','you-full']],f'15-full-length-{s}',2,mx=4000)
for s in ['light','dark']:
    sheet([(close(f'{f}{t}-after-{s}.png',(0,80,786,700)),f'3x · {L[t]} · {s}') for t in ['coach','progress','you','chat']],f'14-closeup-tabs-{s}',4,q=90)
