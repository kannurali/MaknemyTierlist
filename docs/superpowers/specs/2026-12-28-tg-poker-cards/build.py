import base64,io,json
from PIL import Image
def wp(p,s,q=86):
    im=Image.open(p).convert('RGBA'); im=im.resize(s,Image.LANCZOS); b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=4); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
def hero(d):
    im=Image.open(f'hero-{d}.png').convert('RGB'); b=io.BytesIO(); im.save(b,'WEBP',quality=82,method=4); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
f=lambda n:'data:font/woff2;base64,'+base64.b64encode(open('fonts/'+n,'rb').read()).decode()
s=open('page.src.html',encoding='utf-8').read()
r={'F_CYR':f('poiret-cyrillic.woff2'),'F_LAT':f('poiret-latin.woff2'),'TABLE':wp('table.png',(1014,1274),84),'DECK':open('deck.js',encoding='utf-8').read(),
 'SET':json.dumps({'hero':hero('c'),'top':{v:wp(f'chip-c-{v}-top.png',(480,480),88) for v in ('1','10','100')},'tilt':{v:[wp(f'chip-c-{v}-t{k}.png',(160,160),86) for k in range(3)] for v in ('1','10','100')}})}
for k,x in r.items(): s=s.replace('{{'+k+'}}',x)
open('poker.html','w',encoding='utf-8').write(s); print(len(s)//1024,'KB',{k:len(x)//1024 for k,x in r.items()})
