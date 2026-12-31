"""陰影地形圖：顏色照板塊、明暗照真實起伏。輸出底圖與放大用的圖磚。"""
import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'; SITE=HERE+'../site/'
import numpy as np, os
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS=None
O=SITE+'img/'; os.makedirs(O,exist_ok=True)
C=np.load(DATA+'cls.npz')['cls']
PAL=np.array([[29,102,134],[236,208,118],[136,178,112],[200,217,145],[220,165,125],[178,164,154],[238,224,190],[250,252,253],[163,170,104]],'f4')
ix=nd.distance_transform_edt(C==0,return_distances=False,return_indices=True); L=C[tuple(ix)]   # 陸地顏色往海裡延伸，邊緣才不會混到藍色
col=PAL[L]; col=np.stack([nd.gaussian_filter(col[...,i],1.1,mode=('nearest','wrap')) for i in range(3)],-1)
a=np.asarray(Image.open(G+'basemap_data/shadedrelief.jpg').convert('RGB')).astype('f4'); lum=a.mean(2); del a
mk=np.load(G+'global_land_mask/globe_combined_mask_compressed.npz')['mask']; land=(~mk).reshape(5400,4,10800,4).mean((1,3)).astype('f4')
w=(land>.6).astype('f4'); g=nd.gaussian_filter(lum*w,7)/np.maximum(nd.gaussian_filter(w,7),1e-3); sh=np.where(w>0,lum/np.maximum(g,1),1); sh=1+np.clip((sh-1)*1.9,-.42,.30)
T=(84,-60); r0=int((90-84)*30); r1=int((90+60)*30)
sea=np.array([29,102,134],'f4'); d=nd.gaussian_filter(land,14); shelf=np.clip(d*2.2,0,1)[...,None]   # 近岸淺一點
yy,xx=np.arange(r0,r1),np.arange(10800); out=np.zeros((r1-r0,10800,3),'u1')
for y in range(0,r1-r0,540):
    s=slice(r0+y,r0+y+540); gy=(np.arange(s.start,s.stop)+.5)/3-.5; gx=(xx+.5)/3-.5; m=np.meshgrid(gy,gx,indexing='ij')
    c=np.stack([nd.map_coordinates(col[...,i],m,order=1,mode='nearest') for i in range(3)],-1)
    l=c*sh[s][...,None]; o=sea*(1-shelf[s]*.30)+np.array([92,160,184],'f4')*shelf[s]*.30; k=np.clip((land[s]-.35)/.3,0,1)[...,None]
    out[y:y+540]=np.clip(l*k+o*(1-k),0,255)
im=Image.fromarray(out); print(im.size)
im.resize((2700,1080),Image.LANCZOS).save(O+'world.webp',quality=70,method=6)
n=0;tot=0
for ty in range(4):
    for tx in range(8):
        t=im.crop((tx*1350,ty*1080,tx*1350+1350,ty*1080+1080)); f=f'{O}t{tx}{ty}.webp'; t.save(f,quality=62,method=6); tot+=os.path.getsize(f); n+=1
print('world',os.path.getsize(O+'world.webp'),'tiles',n,tot)
im.crop((int((116+180)*30),int((84-47)*30),int((148+180)*30),int((84-20)*30))).save('/tmp/rel_ea.png'); im.crop((int((-11+180)*30),int((84-60)*30),int((42+180)*30),int((84-34)*30))).save('/tmp/rel_eu.png')
