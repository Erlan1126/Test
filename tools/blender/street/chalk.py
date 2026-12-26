# The chalk on the sidewalk: a hopping game, and a bird someone small drew beside it. Lying on the ground, so half as high as it is wide. Run: python3 chalk.py <out.png>
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
q = random.Random(3); P = 320; W, H = 5.5, .84; im = Image.new('RGBA', (int(W*P), int(H*P)), (255, 240, 220, 0))
def ln(pts, c, w=.034, cl=False):
    global im; pts = pts+[pts[0]] if cl else pts; Q = []
    for (x, y), (u, v) in zip(pts, pts[1:]):
        n = max(2, int(math.hypot(u-x, v-y)/.05)); Q += [(x+(u-x)*i/n+q.uniform(-.006, .006), y+(v-y)*i/n+q.uniform(-.006, .006)) for i in range(n)]
    Q.append(pts[-1]); m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m)
    for x, y in Q: d.ellipse([(x-w/2)*P, (-y/2-w/4)*P, (x+w/2)*P, (-y/2+w/4)*P], fill=235)
    d.line([(x*P, -y/2*P) for x, y in Q], fill=235, width=int(w*P*.6)); im.alpha_composite(Image.merge('RGBA', [Image.new('L', im.size, v) for v in c]+[m]))
C = [(255, 242, 224), (255, 214, 158), (250, 190, 196)]; A = C[1]; x = .12
for i, two in enumerate((0, 0, 1, 0, 1, 0)):
    for a, b in (((-1.42, -.86), (-.8, -.24)) if two else ((-1.1, -.54),)): ln([(x, a), (x+.52, a+.015), (x+.51, b), (x+.01, b-.01)], C[i % 3], cl=True)
    x += .565
arc = lambda x, y, r, s, a, b, n=22: [(x+r*math.cos(a+(b-a)*i/n), y+s*math.sin(a+(b-a)*i/n)) for i in range(n+1)]; X, Y = 4.55, -.95; T = 2*math.pi
ln(arc(X, Y, .42, .4, 0, T), C[0]); ln(arc(X-.42, Y+.48, .2, .24, .3, T-.9), C[0]); ln([(X-.62, Y+.55), (X-.82, Y+.45), (X-.61, Y+.38)], A); ln([(X+.38, Y+.16), (X+.8, Y+.55), (X+.78, Y+.1), (X+.42, Y-.06)], C[0]); ln([(X-.16, Y+.16), (X+.06, Y-.12), (X+.28, Y+.2)], C[2]); ln([(X-.1, Y-.4), (X-.12, Y-.66)], A); ln([(X+.12, Y-.4), (X+.13, Y-.66)], A); ln([(X-.46, Y+.55), (X-.45, Y+.55)], C[0], .05)
n = Image.effect_noise((im.width//2, im.height//2), 90).resize(im.size, 1).filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: max(0, min(255, int((v-78)*3.6)))); im.putalpha(ImageChops.multiply(im.getchannel('A'), n)); im.resize((int(W*80), int(H*80)), 1).save(sys.argv[1])
