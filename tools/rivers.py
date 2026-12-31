"""真實的河：照 river_list.txt 的源頭和出口，在 Natural Earth 的河網裡找出主流，簡化後編碼成 data/rivers.txt。
   台灣、日本和朝鮮有些河 Natural Earth 沒收，改用 HAND 裡沿河城鎮的位置連起來。"""
import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'
import json,math,heapq,sys,collections
import numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import LineString
HAND={ # 緯 經，由源頭到出口。中間直線，誤差大約幾公里，換算成一格四十公里以上的地圖夠用
'濁水溪':'24.13 121.27 24.02 121.13 23.89 121.02 23.81 120.86 23.83 120.78 23.77 120.68 23.80 120.46 23.84 120.24',
'淡水河':'24.43 121.27 24.60 121.29 24.81 121.24 24.93 121.32 25.03 121.48 25.09 121.47 25.18 121.41',
'高屏溪':'23.45 120.98 23.27 120.90 23.08 120.70 22.93 120.62 22.78 120.49 22.65 120.45 22.48 120.42',
'大甲溪':'24.40 121.31 24.25 121.25 24.20 121.00 24.18 120.87 24.27 120.80 24.32 120.68 24.34 120.55',
'曾文溪':'23.42 120.76 23.25 120.53 23.13 120.45 23.12 120.30 23.05 120.06',
'秀姑巒溪':'23.20 121.25 23.33 121.31 23.50 121.37 23.49 121.42 23.46 121.50',
'蘭陽溪':'24.44 121.36 24.58 121.50 24.68 121.68 24.72 121.83',
'頭前溪':'24.50 121.13 24.58 121.13 24.66 121.11 24.74 121.09 24.79 121.04 24.81 121.00 24.84 120.95 24.86 120.92',
'大安溪':'24.46 121.25 24.41 121.10 24.36 120.98 24.34 120.92 24.31 120.83 24.36 120.71 24.40 120.60',
'烏溪':'24.14 121.22 24.05 121.05 23.98 120.98 24.02 120.87 24.02 120.75 24.06 120.66 24.11 120.58 24.18 120.50',
'花蓮溪':'23.55 121.33 23.64 121.41 23.74 121.46 23.87 121.54 23.94 121.61',
'卑南溪':'23.25 120.98 23.17 121.08 23.11 121.16 23.04 121.16 22.93 121.13 22.86 121.10 22.79 121.14 22.77 121.18',
'信濃川':'35.92 138.73 36.25 138.47 36.40 138.25 36.56 138.15 36.65 138.24 36.85 138.38 37.13 138.76 37.45 138.84 37.64 138.95 37.93 139.06',
'北上川':'39.85 141.15 39.70 141.15 39.39 141.12 39.14 141.13 38.93 141.13 38.66 141.27 38.42 141.31',
'木曾川':'36.12 137.75 35.84 137.69 35.60 137.61 35.49 137.50 35.45 137.02 35.35 136.75 35.05 136.73',
'天龍川':'36.05 138.08 35.83 137.95 35.52 137.84 35.15 137.80 34.65 137.79',
'淀川':'35.30 136.10 34.98 135.90 34.89 135.80 34.81 135.64 34.69 135.44',
'阿武隈川':'37.13 140.10 37.40 140.38 37.76 140.47 37.93 140.75 38.04 140.92',
'吉野川':'33.78 133.35 33.80 133.60 33.90 133.77 34.03 133.80 34.06 134.15 34.08 134.60',
'筑後川':'33.13 131.20 33.32 130.94 33.36 130.75 33.32 130.50 33.15 130.36',
'十勝川':'43.42 142.80 43.10 142.85 42.92 143.20 42.90 143.50 42.69 143.66',
'尼曼河':'53.30 27.00 53.48 26.74 53.62 25.80 53.41 24.54 53.68 23.83 54.02 23.97 54.40 24.05 54.90 23.90 55.08 22.77 55.08 21.88 55.30 21.35',
'蛇河':'44.13 -110.20 43.48 -110.76 43.17 -111.03 43.50 -112.05 42.87 -112.45 42.60 -114.47 43.00 -115.80 43.80 -117.00 44.25 -117.05 45.25 -116.70 46.42 -117.04 46.60 -118.00 46.19 -119.03',
'聖羅倫斯河':'44.25 -76.40 44.59 -75.68 45.02 -74.72 45.50 -73.55 46.05 -73.10 46.35 -72.55 46.81 -71.20 47.30 -70.40',
'大同江':'40.20 126.80 39.90 126.45 39.42 125.93 39.02 125.75 38.75 125.60 38.70 125.25',
}
TAIL={'長江':[(31.95,119.7),(31.93,120.3),(31.75,121.05)],'亞馬遜河':[(-1.5,-52.2)],'烏拉圭河':[(-33.1,-58.4)]}
NEAR={'石狩川':(43.6,142.95,43.25,141.35,'c'),'利根川':(36.8,139.1,35.74,140.85,'c'),'最上川':(37.95,140.1,38.92,139.82,'r')}
def feats(fn): return [f for f in json.load(open(G+fn))['features'] if f['geometry'] and f['geometry']['coordinates']]
ids={}; P=[]; E=collections.defaultdict(list); ends=[]; tag={}
def node(c):
    k=(round(c[0],3),round(c[1],3))
    if k not in ids: ids[k]=len(P); P.append(k)
    return ids[k]
def km(a,b): return math.hypot(((a[0]-b[0]+540)%360-180)*math.cos(math.radians((a[1]+b[1])/2)),a[1]-b[1])*111.3
for fn in ('ne_10m_rivers_lake_centerlines.geojson','ne_10m_rivers_europe.geojson'):
    for f in feats(fn):
        g=f['geometry']; n=f['properties'].get('name') or '?'
        for l in (g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]):
            v=[node(c) for c in l]
            for a,b in zip(v,v[1:]):
                if a!=b: d=km(P[a],P[b]); E[a].append((b,d)); E[b].append((a,d)); tag[(a,b)]=tag[(b,a)]=n
            ends+=[v[0],v[-1]]
A=np.array(P); T=cKDTree(A)
# 線頭接到附近的線上（支流常常差一點點沒接到），還是斷開的就接到 40 公里內最近的另一段
up=list(range(len(P)))
def root(x):
    while up[x]!=x: up[x]=up[up[x]]; x=up[x]
    return x
def join(a,b,k,c): d=km(P[a],P[b])*k+c; E[a].append((b,d)); E[b].append((a,d)); up[root(a)]=root(b)
for a in list(E):
    for b,_ in E[a]: up[root(a)]=root(b)
for e in sorted(set(ends)):
    for j in T.query_ball_point(A[e],.09):
        if j!=e: join(e,j,4,.5)
for e in sorted(set(ends)):
    for j in sorted(T.query_ball_point(A[e],.45),key=lambda j:km(P[e],P[j])):
        if root(j)!=root(e): join(e,j,8,4); break
print('節點',len(P))
def path(a,b,E=E):
    D={a:0}; pr={}; h=[(0,a)]
    while h:
        d,u=heapq.heappop(h)
        if u==b: break
        if d>D[u]: continue
        for v,w in E[u]:
            nd=d+w
            if nd<D.get(v,1e18): D[v]=nd; pr[v]=u; heapq.heappush(h,(nd,v))
    if b not in D: return None
    o=[b]
    while o[-1]!=a: o.append(pr[o[-1]])
    return o[::-1]
raw=collections.defaultdict(list)
for (a,b),t in tag.items(): raw[t].append((a,b))
def named(names,s,m):
    """只走指定名稱的河段，中間缺的（湖、水庫、三角洲）直接連起來"""
    e=collections.defaultdict(list)
    for t in names:
        assert t in raw,t
        for a,b in raw[t]: e[a].append((b,km(P[a],P[b])))
    v=list(e); tip=[x for x in v if len(e[x])==1]; I=cKDTree(A[v])
    for x in tip:
        for j in I.query_ball_point(A[x],3.2):
            j=v[j]
            if j!=x: d=km(P[x],P[j])*3+3; e[x].append((j,d)); e[j].append((x,d))
    f=lambda q:v[int(I.query((q[1],q[0]))[1])]; a,b=f(s),f(m); return path(a,b,e),km((s[1],s[0]),P[a]),km((m[1],m[0]),P[b])
def near(la,lo): 
    d,i=T.query((lo,la)); return int(i),km((lo,la),P[int(i)])
out=[]; bad=0
def put(n,c,kind,msg=''):
    # 跨過 180 度線的河沒有收，簡化容許約 2 公里
    s=list(LineString(c).simplify(.018).coords); out.append((n,kind,s)); 
    if msg: print(msg,len(s),'點')
for line in open(HERE+'river_list.txt',encoding='utf8'):
    line=line.strip()
    if not line or line[0]=='#': continue
    n,s,m,kind,*vv=line.split('|'); nn=vv[1].split(',') if len(vv)>1 else None; s=[float(x) for x in s.split()]; m=[float(x) for x in m.split()]
    a,da=near(*s); b,db=near(*m); stops=[a]+[near(*map(float,x.split()))[0] for x in (vv[0].split(';') if vv and vv[0] else [])]+[b]; p=[a]
    if nn: p,da,db=named(nn,s,m); stops=[]
    for x,y in zip(stops,stops[1:]):
        r=path(x,y)
        if not r: p=None; break
        p+=r[1:]
    if p:   # 繞進支流再折回來的地方剪掉
        i=0; q=[]
        seen={}
        for v in p:
            if v in seen: q=q[:seen[v]+1]; seen={u:k for k,u in enumerate(q)}
            else: seen[v]=len(q); q.append(v)
        p=q
    if not p: print('✗',n,'走不通',round(da),round(db)); bad+=1; continue
    c=[P[i] for i in p]
    if db>15: c+=[(o,l) for l,o in TAIL.get(n,[])]+[(m[1],m[0])]   # 河口段沒收，直接接到出海口
    L=sum(km(x,y) for x,y in zip(c,c[1:])); st=km((s[1],s[0]),(m[1],m[0])); nm=[]; 
    for x,y in zip(p,p[1:]):
        t=tag.get((x,y),'—')
        if t not in nm: nm.append(t)
    flag='✗' if da>380 or db>320 else '·'; bad+=flag=='✗'
    put(n,c,kind,f"{flag} {n} {L:.0f}km 直線 {st:.0f} 偏 {da:.0f}/{db:.0f} [{' > '.join(nm[:9])}]")
for n,(a,b,c,d,k) in NEAR.items():
    i,da=near(a,b); j,db=near(c,d); p=path(i,j); print(n,round(da),round(db),p and len(p)); put(n,[P[x] for x in p],k)
for n,t in HAND.items():
    v=[float(x) for x in t.split()]; put(n,[(v[i+1],v[i]) for i in range(0,len(v),2)],{'聖羅倫斯河':'w','蛇河':'c','尼曼河':'c'}.get(n,'r'))
X='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
def vi(q):
    q=q*2 if q>=0 else -q*2-1; s=''
    while q>31: s+=X[32|(q&31)]; q>>=5
    return s+X[q]
def enc(c):
    px=py=0; s=''; last=None
    for x,y in c:
        q=(round(x*100),round(y*100))
        if q==last: continue
        s+=vi(q[0]-px)+vi(q[1]-py); px,py=q; last=q
    return s
# 支流：終點落在別條河的中段上（15 公里內），記下流進哪一條
from shapely.geometry import Point
LN=[(n,LineString(c)) for n,k,c in out]; par={'卡馬河':'窩瓦河','布拉馬普特拉河':'恆河'}
for n,k,c in out:
    if n in par: continue
    e=Point(c[-1]); best=(.16,None)
    for m,l in LN:
        if m==n: continue
        d=l.distance(e)
        if d<best[0] and l.project(e)<l.length-.25: best=(d,m)
    if best[1]: par[n]=best[1]
print('支流',len(par),'；'.join(a+'>'+b for a,b in par.items()))
t='|'.join(n+('>'+par[n] if n in par else '')+'.'+k+'.'+enc(c) for n,k,c in out); open(DATA+'rivers.txt','w',encoding='utf8').write(t)
print('河',len(out),'點',sum(len(c) for _,_,c in out),'字元',len(t),'問題',bad)
