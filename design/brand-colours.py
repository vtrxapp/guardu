# Puts a render into Vaultex's own colours: blue light becomes signal lime,
# navy becomes ink, and warm things (lit windows, tail lights) stay as they are.
import numpy as np
# Needs numpy and Pillow, then: python brand-colours.py render.png picture.webp
from PIL import Image
LIME=np.array([205,248,60])/255.
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def brand(im):
    im=im.convert('RGBA'); a=np.asarray(im).astype(np.float32)/255; r,g,b=a[...,0],a[...,1],a[...,2]
    lum=.2126*r+.7152*g+.0722*b; cool=np.clip(b-r,0,1)
    # everything cool loses its tint, with a trace of the ink's green
    n=(lum+.10*cool)*(.80+.20*smooth(.12,.45,lum)); neutral=np.stack([n*.985,n*1.01,n*.955],-1)
    # strong blue is light from the line: same strength, in lime, paler at its hottest
    v=np.clip(b*1.02,0,1)[...,None]; hot=np.clip((np.minimum(r,g)-.45)/.55,0,1)[...,None]
    lime=v*(LIME*(1-.28*hot)+.28*hot)
    t=np.maximum(smooth(.19,.46,cool),smooth(.05,.13,cool)*smooth(.88,.97,b))[...,None]
    cooled=neutral*(1-t)+lime*t
    k=smooth(-.05,.0,b-r)[...,None]
    out=np.concatenate([a[...,:3]*(1-k)+cooled*k,a[...,3:]],-1)
    return Image.fromarray((np.clip(out,0,1)*255+.5).astype(np.uint8),'RGBA')
if __name__=='__main__':
    import sys; brand(Image.open(sys.argv[1])).save(sys.argv[2],quality=80)
