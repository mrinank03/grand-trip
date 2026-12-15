"""Gives downloaded photos the app's sunset-painted look.
Usage: python3 tools/grade-photos.py <folder with id.jpg files and meta.json>   (needs pillow and numpy)"""
import sys,json,glob,os
import numpy as np
from PIL import Image,ImageFilter,ImageEnhance
src=sys.argv[1]; app=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','app')
SKIP={'momi','oneworld','ps1','studio','transitmus','balloon','dyker'}
meta=json.load(open(f'{src}/../meta.json')); stops=np.array([[29,10,53],[125,36,120],[255,93,122],[255,170,110],[255,240,214]],float); keep={}
for f in sorted(glob.glob(src+'/*.jpg')):
    k=os.path.basename(f)[:-4]
    if k in SKIP or k not in meta: continue
    im=Image.open(f).convert('RGB'); w=800; im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    if im.height>560: t=int((im.height-560)*.3); im=im.crop((0,t,w,t+560))
    im=im.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.UnsharpMask(3,130,2)); im=ImageEnhance.Color(im).enhance(1.3)
    a=np.asarray(im,float); l=(a@[.299,.587,.114])/255; l=np.clip((l-.04)/.9,0,1)
    g=np.stack([np.interp(l,[0,.28,.55,.78,1],stops[:,c]) for c in range(3)],-1)
    y=np.linspace(1,.0,a.shape[0])[:,None,None]; m=.44+.2*y
    o=a*(1-m)+g*m; Image.fromarray(np.clip(o,0,255).astype('uint8')).save(f'{app}/img/{k}.jpg',quality=78,optimize=True,progressive=True); keep[k]=meta[k]
open(f'{app}/photos.js','w').write('/* Photo credits: id -> [author, licence, source]. Images recoloured from the originals. */\nwindow.PHOTOS='+json.dumps(keep,ensure_ascii=False)+';\n'); print(len(keep))
