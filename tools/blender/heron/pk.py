from PIL import Image
for n in('body','head','blink'):
    im=Image.open('h_%s.png'%n).convert('RGBA'); print(n,im.getbbox())
    p=im.convert('RGBa').resize((300,570),Image.LANCZOS).convert('RGBA'); p.save('heron_%s.webp'%n,quality=92,method=6)
W=Image.new('RGB',(1900,1140),(150,90,110)); b=Image.open('h_body.png').convert('RGBA'); 
for i,n in enumerate(('head','blink')):
    c=b.copy(); c.alpha_composite(Image.open('h_%s.png'%n).convert('RGBA')); W.paste(c,(600*i,0),c)
c=b.copy(); c.alpha_composite(Image.open('h_head.png').convert('RGBA')); z=c.crop((130,300,400,560)).resize((700,674)); W.paste(z,(1200,100),z); W.save('cmp.jpg')
