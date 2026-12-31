"""海岸線：Natural Earth 1:10m，去掉太小的島，簡化後用 0.01 度整數差分編碼。大湖當成水。"""
import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'; SITE=HERE+'../site/'
import json, math
from shapely.geometry import shape, Polygon, MultiPolygon, box
from shapely.ops import unary_union
def polys(f): 
    for x in json.load(open(G+f))['features']:
        g=shape(x['geometry']); yield x['properties'],(list(g.geoms) if g.geom_type=='MultiPolygon' else [g])
def km2(p): 
    la=p.centroid.y; return p.area*111.32*111.32*math.cos(math.radians(la))
near=box(117,20.5,132,31)   # 台灣到琉球一帶留小島
out=[]; wat=[]
clip=box(-180,-60,180,84)
for f in ('ne_10m_land.geojson','ne_10m_minor_islands.geojson'):
    for _,ps in polys(f):
        for p in ps:
            p=p.buffer(0).intersection(clip) if not p.is_valid or not clip.contains(p) else p
            for q in (p.geoms if hasattr(p,'geoms') else [p]):
                if q.geom_type!='Polygon' or q.is_empty: continue
                a=km2(q); lim=8 if near.intersects(q) else 90
                if a<lim: continue
                tol=.012 if near.intersects(q) and a<60000 else .022
                s=q.simplify(tol); s=s if s.geom_type=='Polygon' else max(s.geoms,key=lambda z:z.area)
                out.append((a,list(s.exterior.coords)))
                for h in s.interiors:
                    hp=Polygon(h)
                    if km2(hp)>1500: wat.append((km2(hp),list(h.coords))); print('hole',int(km2(hp)),round(hp.centroid.x),round(hp.centroid.y))
lakes=0
for pr,ps in polys('ne_10m_lakes.geojson'):
    for p in ps:
        a=km2(p)
        if a>3500 and p.centroid.y>-60:
            s=p.simplify(.03); s=s if s.geom_type=='Polygon' else max(s.geoms,key=lambda z:z.area); wat.append((a,list(s.exterior.coords))); lakes+=1; print(pr.get('name'),int(a),end='; ')
print('\nrings',len(out),'lakes',lakes,'verts',sum(len(c) for _,c in out))
A='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
def vi(n):
    n=n*2 if n>=0 else -n*2-1; s=''
    while n>31: s+=A[32|(n&31)]; n>>=5
    return s+A[n]
def enc(out):
    out.sort(key=lambda z:-z[0]); L=[]
    for a,c in out:
        px=py=0; s=''
        q=[(round(x*100),round(y*100)) for x,y in c][:-1]
        q=[v for i,v in enumerate(q) if i==0 or v!=q[i-1]]
        if len(q)<3: continue
        for x,y in q: s+=vi(x-px)+vi(y-py); px,py=x,y
        L.append(s)
    return '.'.join(L)
t=enc(out)+'/'+enc(wat); open(DATA+'coast.txt','w').write(t); print('chars',len(t))
