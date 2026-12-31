import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'; SITE=HERE+'../site/'
import numpy as np, json
from PIL import Image
from scipy import ndimage as nd
z=np.load(G+'layers.npz'); E,R,SH,RD,K,B,land=[z[k] for k in('E','R','SH','RD','K','B','land')]
H,W=E.shape; r,g,b=[B[...,i].astype('f4') for i in range(3)]; s=r+g+b; gr=g-r
kn='x Af Am As Aw BSh BSk BWh BWk Cfa Cfb Cfc Csa Csb Csc Cwa Cwb Cwc Dfa Dfb Dfc Dfd Dsa Dsb Dsc Dsd Dwa Dwb Dwc Dwd EF ET Oc'.split()
def is_(*n): return np.isin(K,[kn.index(x) for x in n])
# 海岸邊的氣候格常標成海，往旁邊找最近的陸地氣候
oc=K==32; idx=nd.distance_transform_edt(oc,return_distances=False,return_indices=True); K=K[tuple(idx)]
# 人口密度的替身：把有人口數的城市攤開
P=np.zeros((H,W),'f4')
for q in json.load(open(G+'ne_10m_populated_places.geojson'))['features']:
    q=q['properties']; y=min(H-1,int((90-q['LATITUDE'])*10)); x=min(W-1,int((q['LONGITUDE']+180)*10)); P[y,x]+=max(0,q['POP_MAX'])/1e6
P=nd.gaussian_filter(P,9,mode=('nearest','wrap'))*1000   # 約 0.9 度
np.save(G+'pop.npy',P)
C=np.zeros((H,W),'u1'); F_,W_,P_,H_,M_,D_,I_=range(1,8)
temp=is_('Cfa','Cfb','Cfc','Csa','Csb','Csc','Cwa','Cwb','Cwc','Dfa','Dwa','Dfb','Dwb','Dsa','Dsb')
C[temp]=F_
C[temp&(gr>=12)&(s<104)]=W_
C[temp&is_('Dfb','Dwb','Dsb')&(s<112)&(P<.9)]=W_
C[temp&is_('Cfb','Cfc')&(gr>=16)&(s>=100)]=P_
C[temp&(P<.35)&(s>=112)]=P_
trop=is_('Af','Am'); C[trop]=W_; C[trop&(s>=150)&(P>1.2)]=F_
sav=is_('Aw','As'); C[sav]=P_; C[sav&(s<98)]=W_; C[sav&(P>1.6)]=F_
st=is_('BSh','BSk'); C[st]=P_; C[st&(P>2.4)&(gr>-14)]=F_
bor=is_('Dfc','Dfd','Dwc','Dwd','Dsc','Dsd'); C[bor]=W_; C[bor&(s>=190)]=P_
C[is_('ET')]=P_
des=is_('BWh','BWk'); C[des]=D_; irr=des&(r<100)&(g/np.maximum(r,1)>.89); C[irr]=F_
hill=(SH>=10.5)&~(des&(SH<17)&~irr); C[hill]=H_
wh=hill&((temp&(gr>=9)&(s<122))|bor|trop|(sav&(s<104))); C[wh]=8
mt=((SH>=20)&((E>=600)|(RD>=-12)))|((E>=2600)&(SH>=9))|(SH>=31); C[mt]=M_
C[is_('EF')]=I_
latv=90-(np.arange(H)+.5)/10; C[latv<-62]=I_
C[land<.02]=0
# 眾數濾波，去雜點
def mode(C,n=3):
    best=np.zeros(C.shape,'f4')-1; out=C.copy()
    for k in range(1,9):
        v=nd.uniform_filter((C==k).astype('f4'),n,mode=('nearest','wrap')); m=v>best+1e-6; best=np.where(m,v,best); out=np.where(m,k,out)
    out[C==0]=0; return out
C=mode(C); np.savez_compressed(DATA+'cls.npz',cls=C)
PAL=np.array([[29,102,134],[239,210,116],[125,170,100],[205,221,151],[222,162,122],[150,135,125],[245,232,200],[255,255,255],[150,150,80]],'u1')
im=Image.fromarray(PAL[C]); im.resize((1800,900),Image.NEAREST).save('/tmp/cls_world.png')
def crop(lo0,lo1,la0,la1,w): return im.crop((int((lo0+180)*10),int((90-la1)*10),int((lo1+180)*10),int((90-la0)*10))).resize((w,int(w*(la1-la0)/(lo1-lo0)*1.15)),Image.NEAREST)
crop(95,148,-10,52,1000).save('/tmp/cls_ea.png'); crop(-12,45,30,62,1200).save('/tmp/cls_eu.png'); crop(119.5,122.5,21.7,25.6,600).save('/tmp/cls_tw.png')
print({k:int((C==k).sum()) for k in range(9)}); runs=(np.diff(C.astype(int),axis=1)!=0).sum(); print('runs',runs)
