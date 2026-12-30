# front texture = the drawing cropped; back texture = the drawing with the face painted over as hair,
# the bib / zip painted out, so the runner seen from behind looks right.
import sys, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0,'/tmp/rig'); from joints import J
name=sys.argv[1]; j=J[name]; FEM=name=='female'
im=Image.open(f'/tmp/rig/{name}.png').convert('RGB'); a=np.array(im).astype(np.float32)
CROP=(520,110,1240,2280)
# background white -> fill with nearby figure colours so UV bleed at the silhouette doesn't show white
fr=im.crop(CROP)
fa=np.array(fr).astype(np.float32)
# the background = white flooded in from the corners (white inside the figure, like the bib, stays)
binm=Image.fromarray(((fa.min(axis=2)>236)*255).astype(np.uint8),'L').copy()
for c in [(0,0),(binm.width-1,0),(0,binm.height-1),(binm.width-1,binm.height-1)]: ImageDraw.floodfill(binm,c,128)
bg=(np.array(binm)==128)
# treat the ink outline next to the background as background too, so it doesn't smear along the sides
from PIL import ImageFilter as _F
wm=Image.fromarray((bg*255).astype(np.uint8)).filter(_F.MaxFilter(11))
white=np.array(wm)>128
# dilate the figure colours outwards a few times
f=fa.copy(); m=~white
for _ in range(70):
    sh=[np.roll(f,1,0),np.roll(f,-1,0),np.roll(f,1,1),np.roll(f,-1,1)]
    ms=[np.roll(m,1,0),np.roll(m,-1,0),np.roll(m,1,1),np.roll(m,-1,1)]
    acc=np.zeros_like(f); cnt=np.zeros(m.shape)
    for s,mm in zip(sh,ms): acc+=s*mm[...,None]; cnt+=mm
    grow=(~m)&(cnt>0)
    f[grow]=acc[grow]/cnt[grow][:,None]; m=m|grow
front=Image.fromarray(f.clip(0,255).astype(np.uint8))
x0,y0=CROP[0],CROP[1]
back=front.copy(); d=ImageDraw.Draw(back)
# hair colour sampled from the top of the head
hy=int(j['top'][1]+40-y0); hx=int(j['top'][0]-x0)
hair=np.median(f[hy:hy+40, hx-40:hx+40].reshape(-1,3),axis=0)
hair=tuple(int(c) for c in hair)
# the whole head down to the nape becomes hair with a few darker strokes
chinY=j['chin'][1]-y0; topY=j['top'][1]-y0
nape=chinY-(chinY-topY)*0.18
fm=np.array(front)
rng=np.random.default_rng(3)
head_mask=Image.new('L',front.size,0); hd=ImageDraw.Draw(head_mask)
hw=int(150 if not FEM else 135)
hd.ellipse([hx-hw, topY-10, hx+hw, nape+60], fill=255)
hd.rectangle([hx-hw, (topY+nape)/2, hx+hw, nape], fill=255)
head_mask=head_mask.filter(ImageFilter.GaussianBlur(10))
hairimg=Image.new('RGB',front.size,hair); hdd=ImageDraw.Draw(hairimg)
for k in range(260):
    x=hx+rng.uniform(-hw,hw); y=rng.uniform(topY,nape); L=rng.uniform(20,60)
    c=tuple(int(max(0,min(255,v*rng.uniform(0.6,1.35)))) for v in hair)
    hdd.line([(x,y),(x+rng.uniform(-6,6),y+L)],fill=c,width=int(rng.uniform(2,5)))
hairimg=hairimg.filter(ImageFilter.GaussianBlur(1.2))
back=Image.composite(hairimg, back, head_mask)
if not FEM:
    # bib: copy the shirt from just below it
    bx0,by0,bx1,by1=748-x0,735-y0,982-x0,918-y0
    patch=back.crop((bx0,by1+30,bx1,by1+30+(by1-by0)))
    back.paste(patch,(bx0,by0))
    plain=front.copy(); plain.paste(patch,(bx0,by0))
else:
    # zip: blur a narrow strip down the jacket front
    zx=int(880-x0); strip=back.crop((zx-22,600-y0,zx+22,1110-y0)).filter(ImageFilter.GaussianBlur(9))
    back.paste(strip,(zx-22,600-y0))
W=576; Hh=int(round(front.size[1]*W/front.size[0]))
front.resize((W,Hh),Image.LANCZOS).save(f'/tmp/rig/{name}-front.webp',quality=86)
back.resize((W,Hh),Image.LANCZOS).save(f'/tmp/rig/{name}-back.webp',quality=86)
if not FEM: plain.resize((W,Hh),Image.LANCZOS).save(f'/tmp/rig/{name}-plain.webp',quality=86)
print(name, W, Hh, hair)
# ---- recolour mask (RGBA): R = top garment, G = shorts, B = bare arms, A = bare legs
import colorsys
hsv=np.array(front.convert('HSV')).astype(np.float32)/255.0
Hh_,Ss_,Vv_=hsv[...,0]*360,hsv[...,1],hsv[...,2]
h_,w_=Hh_.shape
yy=np.arange(h_)[:,None]+y0; xx=np.arange(w_)[None,:]+x0
inside=~white
top=(Ss_>0.18)&inside&(((Hh_>70)&(Hh_<150)) if not FEM else ((Hh_>150)&(Hh_<205)))&(yy>j['chin'][1])&(yy<j['hipL'][1]+60)
hemY=j['waist'][1]
shorts=inside&(Vv_<0.42)&(yy>hemY-40)&(yy<j['knL'][1]-150)&(Ss_<0.5)
skin=inside&(Hh_>5)&(Hh_<45)&(Ss_>0.2)&(Vv_>0.3)
tw=abs(xx-(j['shL'][0]+j['shR'][0])/2)
armzone=(tw>((j['shR'][0]-j['shL'][0])/2-45))&(yy>j['shL'][1]-30)&(yy<j['wrL'][1]+10)
arms=skin&armzone&~top
legs=skin&(yy>j['hipL'][1]+40)&(yy<j['anL'][1]+25)
def soft(m,r=2): return np.array(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)))
topi=Image.fromarray((top*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MinFilter(15))
top=(np.array(topi)>128)&inside
if not FEM: top[748-y0:918-y0, 748-x0:982-x0]=True  # the bib (painted out on the back)
mask=np.dstack([soft(top),soft(shorts&~top),soft((arms|legs)&~top)])
Image.fromarray(mask,'RGB').resize((W//2,Hh//2),Image.LANCZOS).save(f'/tmp/rig/{name}-mask.webp',lossless=True)
meta={'cx':((j['shL'][0]+j['shR'][0])/2-CROP[0])/(CROP[2]-CROP[0]),'legHalf':(max(j['knR'][0],j['anR'][0])+70-(j['shL'][0]+j['shR'][0])/2)/(CROP[2]-CROP[0]),'vHip':(j['hipL'][1]-30-CROP[1])/(CROP[3]-CROP[1])}
# average colours of each region (linear-ish luminance used by the shader)
def avg(m): c=fa[m].mean(axis=0) if m.any() else np.array([128,128,128]); return '#%02x%02x%02x'%tuple(int(v) for v in c)
json.dump({**meta,'top':avg(top),'shorts':avg(shorts),'arms':avg(arms),'legs':avg(legs)},open(f'/tmp/rig/{name}-cols.json','w'))
print('mask', avg(top), avg(shorts), avg(arms), avg(legs))
