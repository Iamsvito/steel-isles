"""全球地形分類：0.1 度一格。輸入 ETOPO1、陰影地形圖、氣候帶、衛星色彩、海陸遮罩，輸出 cls.npy。"""
import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'; SITE=HERE+'../site/'
import numpy as np, h5py
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS=None
D=G+'basemap_data/'
H,W=1800,3600
lat=90-(np.arange(H)+.5)/10; lon=-180+(np.arange(W)+.5)/10
# 高程（10 角分，雙線性內插）
f=h5py.File(G+'etopo10.nc','r'); t=f['topography'][:].astype('f4')
yy=(lat+90)*6; xx=(lon+180)*6
E=nd.map_coordinates(t,np.meshgrid(yy,xx,indexing='ij'),order=1,mode='nearest')
pos=np.maximum(t,0)
mx=nd.maximum_filter(pos,3); mn=nd.minimum_filter(pos,3)
R=nd.map_coordinates(mx-mn,np.meshgrid(yy,xx,indexing='ij'),order=1,mode='nearest')   # 約 40 公里內的落差
# 陰影地形圖 2 角分：起伏造成的明暗變化
im=Image.open(D+'shadedrelief.jpg').convert('RGB')
a=np.asarray(im).astype('f4'); lum=a.mean(2); red=a[...,0]-a[...,1]
def cell(x):  # 3 x 3 取平均
    return x.reshape(H,3,W,3).mean((1,3))
# 只看陸地像素，海岸線本身的明暗差不算起伏
z=np.load(G+'global_land_mask/globe_combined_mask_compressed.npz'); mk=z['mask']
l2=(~mk).reshape(5400,4,10800,4).mean((1,3))>.95; l2=nd.binary_erosion(l2,iterations=1); w=l2.astype('f4')
n5=np.maximum(nd.uniform_filter(w,5),1e-4); m=nd.uniform_filter(lum*w,5)/n5; sd=np.sqrt(np.maximum(nd.uniform_filter(lum*lum*w,5)/n5-m*m,0))
w3=np.maximum(cell(w),1e-4); SH=cell(sd*w)/w3; RD=cell(red*w)/w3
bad=cell(w)<.12; ix=nd.distance_transform_edt(bad,return_distances=False,return_indices=True); SH=SH[tuple(ix)]; RD=RD[tuple(ix)]
# 氣候帶
kg=np.asarray(Image.open(G+'kgcpy/kmz_int_reshape.png')); print('kg',kg.shape,np.unique(kg))
ky=((90-lat)/180*kg.shape[0]).astype(int); kx=((lon+180)/360*kg.shape[1]).astype(int); K=kg[np.ix_(ky,kx)]
# 衛星色彩
b=np.asarray(Image.open(D+'bmng.jpg').convert('RGB').resize((W,H),Image.BOX)).astype('f4')
# 陸地比例（30 角秒遮罩，True 是海）
land=(~mk).reshape(H,12,W,12).mean((1,3)).astype('f4')
np.savez_compressed(G+'layers.npz',E=E.astype('f4'),R=R.astype('f4'),SH=SH,RD=RD,K=K,B=b.astype('u1'),land=land)
