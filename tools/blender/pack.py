# Packs what harbour.py made into echo/art/harbour: smaller pictures, feet faded where the water closes over them, and art.js with
# where everything sits. Things that were not rendered again stay as they are. Run: python3 tools/blender/pack.py <folder with the renders>
import sys, json, os
from PIL import Image
import numpy as np
F, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../echo/art/harbour'); os.makedirs(OUT, exist_ok=True); art = json.loads(open(f'{OUT}/art.js').read().split('HARBOUR_ART = ')[1].rstrip().rstrip(';')) if os.path.exists(f'{OUT}/art.js') else {}
def load(n): return Image.open(f'{F}/{n}.png').convert('RGBA'), json.load(open(f'{F}/{n}.json'))
def ready(n, j, w, y0, y1):
    im = Image.open(f'{F}/{n}.png').convert('RGBA'); h = round(w*j['h']/j['w']); a = np.asarray(im).astype(float)/255; a[..., :3] *= a[..., 3:]
    ch = [np.asarray(Image.fromarray(a[..., i].astype('f')).resize((w, h), Image.LANCZOS)) for i in range(4)]; a = np.clip(np.stack(ch, -1), 0, 1)
    k = h/j['h']; y = np.arange(h)/k-j['o'][1]; f = np.clip((y1-y)/(y1-y0), 0, 1)[:, None, None]; a = a*f; al = np.maximum(a[..., 3:], 1e-4); a[..., :3] = np.clip(a[..., :3]/al, 0, 1); return Image.fromarray((a*255+.5).astype('uint8'))
def save(im, n, q): im.save(f'{OUT}/{n}.webp', quality=q, method=6, alpha_quality=90)
if os.path.exists(f'{F}/boat0.json'):
    ys = list(range(-24, 25, 3)); names = ['boat'+str(y).replace('-', 'm') for y in ys]; js = [json.load(open(f'{F}/{n}.json')) for n in names]; cw = 440; ch = round(cw*js[0]['h']/js[0]['w'])
    for tag in ('', '_warm'):
        sheet = Image.new('RGBA', (cw*5, ch*4))
        for i, n in enumerate(names): c = ready(n+tag, js[i], cw, 5, 12); sheet.paste(c, (i % 5*cw, i//5*ch))
        save(sheet, 'boat'+tag, 82)
    art['boat'] = {'w': js[0]['w'], 'h': js[0]['h'], 'cw': cw, 'ch': ch, 'f': [{'o': j['o'], 'pts': j['pts'], 'rail': j['rail']} for j in js]}
for n, w, a, b in (('rock0', 380, 4, 11), ('rock1', 380, 4, 11), ('rock2', 380, 4, 11), ('ship', 1500, .5, 1.5), ('light', 1500, .8, 2.2)):
    if not os.path.exists(f'{F}/{n}.json'): continue
    j = json.load(open(f'{F}/{n}.json')); art[n] = {k: j[k] for k in ('w', 'h', 'o', 'pts')}; [save(ready(n+t, j, w, a, b), n+t, 84) for t in ('', '_warm')]
if os.path.exists(f'{F}/light_glow.png'):   # lit windows only: how bright a spot is becomes how much of it is laid over the picture
    a = np.asarray(ready('light_glow', json.load(open(f'{F}/light.json')), 1500, .8, 2.2)).astype(float)/255; c = a[..., :3]*a[..., 3:]; al = c.max(-1, keepdims=True); al = np.where(al < .02, 0, al); c = np.where(al > 0, c/np.maximum(al, 1e-4), 0)
    save(Image.fromarray((np.concatenate([c, al], -1)*255+.5).astype('uint8')), 'light_glow', 84)
open(f'{OUT}/art.js', 'w').write('// Made by tools/blender/pack.py: where things sit in the harbour pictures.\n"use strict";\nconst HARBOUR_ART = '+json.dumps(art, separators=(',', ':'))+';\n')
print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1024, 'KB', sorted(os.listdir(OUT)))
