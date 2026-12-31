"""打包成 js/world.js：海岸、地形格網、地名、地形區/海域/行政區名稱格網。"""
import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'; SITE=HERE+'../site/'
import json,re,math,numpy as np
from PIL import Image,ImageDraw
from shapely.geometry import shape
from opencc import OpenCC
from collections import defaultdict
t2s=OpenCC('t2s'); s2t=OpenCC('s2t')
A='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
def vu(n):
    s=''
    while n>31: s+=A[32|(n&31)]; n>>=5
    return s+A[n]
vi=lambda n: vu(n*2 if n>=0 else -n*2-1)
def zh(p):
    for k in('NAME_ZHT','NAME_ZH','name_zht','name_zh'):
        v=p.get(k)
        if v:
            v=re.sub(r'[（(].*?[)）]','',v).strip(); v=(s2t.convert(v) if t2s.convert(v)==v else v)
            for a,b in ('臺台','裏里','裡里','嘠嘎','託托','佈布','巖岩','峯峰','羣群','衞衛','牀床'): v=v.replace(a,b)
            v=v.replace('巴釐','峇里').replace('巴厘','峇里').replace('里海','裡海').replace('亞馬孫','亞馬遜')
            return v
ok=lambda n,m=7: n and re.search(r'[\u4e00-\u9fff]',n) and not re.search(r'[A-Za-z0-9]',n) and len(n)<=m
# 台灣慣用的譯名
TW={'新西蘭':'紐西蘭','克羅地亞':'克羅埃西亞','盧旺達':'盧安達','馬耳他':'馬爾他','聖赫勒拿':'聖海蓮娜','東阿塞拜疆':'東亞塞拜然','密歇根':'密西根','聖大非':'聖塔菲','加利福尼亞':'加州','德克薩斯':'德州','哈巴羅夫斯克':'伯力','薩哈林':'庫頁島','契瓦瓦市':'奇瓦瓦','契瓦瓦':'奇瓦瓦','福爾摩沙':'福莫薩','莫桑比克海峽':'莫三比克海峽','所羅門海':'索羅門海','哈得遜海峽':'哈德森海峽','聖勞倫斯河':'聖羅倫斯河','洪都拉斯灣':'宏都拉斯灣','巴利阿裡海':'巴利阿里海','峇裡海':'峇里海','峇裡海峽':'峇里海峽','肯尼迪海峽':'甘迺迪海峽','貝寧灣':'貝南灣','尼日爾河':'尼日河','滿洲平原':'東北平原','潘帕':'彭巴','費爾幹納':'費爾干納','德累斯頓':'德勒斯登','新奧爾良':'紐奧良','錫江':'望加錫','西菈子':'設拉子','努爾蘇丹':'阿斯塔納','三投斯將軍':'桑托斯將軍','悉尼':'布雷頓角','利雅得':'利雅德','亞馬孫':'亞馬遜'}
VAGUE={'北','南','東','西','中','東部','北部','南部','西部','中部','中央','東方','西北','西南','東北','東南','北方','南方','西方','赤道','首都','首府','海岸','湖','尼羅','中央地區','東部地區','東北部','紅海'}
# ---- 城市 ----
FIX={'華盛頓哥倫比亞特區':'華盛頓','美茵河畔法蘭克福':'法蘭克福','里約熱內盧':'里約','胡志明':'西貢','符拉迪沃斯托克':'海參崴','哈巴羅夫斯克':'伯力','布拉戈維申斯克':'海蘭泡','南薩哈林斯克':'南庫頁','那霸':'沖繩','吉隆坡聯邦直轄區':'吉隆坡','迪拜':'杜拜','巨港':'巴鄰旁','勘察加彼得羅巴甫洛夫斯克':'堪察加','彼得羅巴甫洛夫斯克-堪察加':'堪察加','聖地亞哥':'聖地牙哥','邁索爾':'邁索爾','科威特城':'科威特','巴拿馬城':'巴拿馬','瓜地馬拉市':'瓜地馬拉','布宜諾斯艾利斯':'布宜諾斯','巴格達市':'巴格達','賓':'賓','漢堡':'漢堡','美景':'','河池':'','阿摩羅波胝':'','歐文':'','伯諾尼':'','豪拉':'','新德里':''}
LANDS={zh(f['properties']) for f in json.load(open(G+'ne_50m_admin_0_countries.geojson'))['features']}
def trim(n):
    o=n
    n=re.sub(r'(特別市|廣域市|直轄市|自治區|自治州|自治市|特別行政區)$','',n)
    if len(n)>=3: n=re.sub(r'(市|縣|區|鎮|町|村)$','',n)
    return o if n!=o and n in LANDS else n   # 西班牙鎮不能剪成西班牙
C={}
def add(n,la,lo,w):
    n=TW.get(n,n)
    k=(n,round(la),round(lo))
    if n and n not in VAGUE and (k not in C or C[k][2]<w): C[k]=(round(la*100),round(lo*100),w)
for f in json.load(open(G+'ne_10m_populated_places.geojson'))['features']:
    p=f['properties']; n=zh(p)
    if not n: continue
    n=trim(n); n=FIX.get(n,n)
    if '河畔' in n: n=n.split('河畔')[-1]
    if not ok(n) or p['LATITUDE']<-60 or p['ADM0NAME']=='Taiwan': continue
    add(n,p['LATITUDE'],p['LONGITUDE'],(10-p['SCALERANK'])+math.log10(max(p['POP_MAX'],1)+1)*.9)
# ---- 台灣：官方鄉鎮中心加上地標 ----
big={'板橋':12.4,'桃園':12.3,'竹北':10.8,'基隆':12.2,'宜蘭':11.8,'彰化':12,'南投':11,'斗六':11.2,'苗栗':11.4,'屏東':11.8,'恆春':10.6,'花蓮':12.4,'台東':12.2,'馬公':12,'金城':10,'南竿':9,'中壢':11,'鳳山':11,'豐原':10.4,'大甲':9.6,'鹿港':10,'埔里':10,'玉里':9.8,'蘇澳':9.8,'羅東':9.6,'北港':9.4,'虎尾':9,'新營':9.6,'旗山':9.4,'岡山':9.4,'枋寮':8.8,'大武':8.6,'成功':8.6,'關山':8.8,'瑞穗':9,'光復':8.2,'頭份':9.2,'竹東':9.2,'東勢':9,'淡水':10.4,'瑞芳':9.4,'綠島':10,'蘭嶼':10,'琉球':9,'潮州':8.8,'竹山':8.8,'大溪':9,'頭城':8.6,'南澳':8.4,'烏來':8.6,'朴子':8.4,'玉井':8,'阿里山':10.4}
for t in json.load(open(DATA+'towns.json')):
    n=re.sub(r'[鄉鎮市區]$','',t['t'].replace('臺','台')) if len(t['t'])>2 else t['t']
    if t['c'] in('台北市','臺北市') : n=t['t'].replace('臺','台')
    if t['t'] in('東區','西區','南區','北區','中區','中西區','中正區','中山區','信義區','大安區','仁愛區','安樂區','七堵區','暖暖區') and t['c'] not in('台北市','臺北市'): continue
    if n=='琉球': n='小琉球'
    if n=='金城': n='金門'
    if n=='南竿': n='馬祖'
    add(n,t['lat'],t['lon'],big.get({'小琉球':'琉球','金門':'金城','馬祖':'南竿'}.get(n,n),6.2))
for n,la,lo,w in [('台北',25.042,121.532,16.2),('新北',25.012,121.465,12),('台中',24.152,120.682,14.6),('台南',22.995,120.205,14),('高雄',22.633,120.31,15),('新竹',24.807,120.968,13),('嘉義',23.48,120.449,12.6),('玉山',23.47,120.957,12.6),('雪山',24.383,121.232,11.6),('合歡山',24.143,121.272,11),('大霸尖山',24.46,121.258,10.6),('奇萊山',24.108,121.322,10.4),('南湖大山',24.362,121.439,10.6),('秀姑巒山',23.497,121.058,10),('北大武山',22.627,120.761,11),('關山嶺',23.227,120.91,9.6),('太魯閣',24.165,121.6,11.2),('日月潭',23.857,120.916,11),('墾丁',21.946,120.797,10.4),('梨山',24.254,121.25,9.6),('清境',24.058,121.163,9.2),('知本',22.711,121.06,9.4),('太平山',24.494,121.535,9.8),('拉拉山',24.72,121.43,9),('陽明山',25.17,121.55,10),('瑞芳金瓜石',25.108,121.845,0)]:
    if w: add(n,la,lo,w)
# ---- 各國的省縣當小地名：框小範圍時，沒有大城市的格子才叫得出名字 ----
have=defaultdict(list)
for k,v in C.items(): have[k[0]].append(v)
def small(p):
    n=zh(p); 
    if not n: return None
    n=n.replace('－','-').replace('·','-').replace('—','-')
    n=re.sub(r'(特別自治道|特別自治市|郡級自治市|自治市鎮|都市自治市|次分割槽|單一管理區|自治共和國|共和國|自治州|自治區|自治省|直轄區|直轄市|廣域市|特別市|地區|大區|邊疆區)$','',n)
    if len(n)>2: n=re.sub(r'(省|州|縣|府|郡|區|市|道|鎮)$','',n)
    if len(n)>5 and '-' in n: n=max(n.split('-'),key=lambda x:(len(x)<=5,len(x)))
    n=n.replace('-',''); return TW.get(n,n)
add1=0
for f in json.load(open(G+'ne_10m_admin_1_states_provinces.geojson'))['features']:
    p=f['properties']; n=small(p)
    if not n or not f['geometry'] or not ok(n,6) or n in VAGUE or p['admin'] in('Taiwan','Antarctica') or p['latitude'] is None or p['latitude']<-60: continue
    g=shape(f['geometry']); km=g.area*12392*math.cos(math.radians(min(80,abs(p['latitude']))))
    if km<250: continue
    la,lo=round(p['latitude']*100),round(p['longitude']*100)
    if any(math.hypot((a-la),(b-lo)*math.cos(math.radians(la/100)))<max(60,12*math.sqrt(km)*.9) for a,b,_ in have.get(n,[])): continue   # 省會同名，城市就夠了
    C[(n,la,lo)]=(la,lo,min(2.4,.5+math.log10(km)*.35)); add1+=1
print('省縣',add1)
L=sorted(((k[0],)+v for k,v in C.items()),key=lambda x:-x[3])
names=''.join(n+vi(la)+vi(lo)+A[min(63,max(0,round(w*3.6)))] for n,la,lo,w in L); print('cities',len(L),len(names))
# ---- 名稱格網 ----
def short(n):
    n=re.sub(r'(維吾爾自治區|壯族自治區|回族自治區|自治區|邊疆區|自治州|自治省|自治共和國|特別行政區|直轄區|領地)$','',n)
    if len(n)>4: n=re.sub(r'(沙漠|高原|平原|盆地|山脈|低地|高地|三角洲|流域|大區|共和國|地區|山嶺)$','',n) or n
    if len(n)>2: n=re.sub(r'(省|州|縣|府|道|市)$','',n) if n not in('加州','德州','廣州','鄭州','福州','杭州','蘇州','徐州','貴州','溫州') else n
    if len(n)>3 and n not in('中央邦','北方邦','自由邦'): n=re.sub(r'邦$','',n)
    return n
def grid(items,res,minlat=-60,maxlat=84):
    W=round(360/res); H=round((maxlat-minlat)/res); im=Image.new('I',(W,H),0); d=ImageDraw.Draw(im); T=['']
    for n,g in sorted(items,key=lambda x:-x[1].area):
        if n not in T: T.append(n)
        i=T.index(n)
        for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
            q=[((x+180)/res-.5,(maxlat-y)/res-.5) for x,y in p.exterior.coords]
            if len(q)>2: d.polygon(q,fill=i,outline=i)
    a=np.asarray(im).ravel(); s=''; k=0; n=len(a)
    ch=np.flatnonzero(np.diff(a))+1; st=np.concatenate([[0],ch]); en=np.concatenate([ch,[n]])
    used=sorted(set(a.tolist())|{0}); m={u:i for i,u in enumerate(used)}
    s=''.join(vu(m[int(a[x])])+vu(int(y-x)) for x,y in zip(st,en)); return {'w':W,'h':H,'n':'|'.join(T[u] for u in used),'d':s}
KEEP={'Range/mtn','Desert','Plateau','Basin','Plain','Lowland','Tundra','Peninsula','Delta','Valley','Geoarea','Wetlands','Foothills'}
R=[]
for f in json.load(open(G+'ne_10m_geography_regions_polys.geojson'))['features']:
    p=f['properties']; n=zh(p)
    if p['FEATURECLA'] in KEEP and n and p['SCALERANK']<=(4 if p['FEATURECLA'] in('Range/mtn','Desert','Basin','Delta') else 3) and p['NAME']!='':
        n=short(n); n={'薩赫平原':'薩赫爾','馬托格羅索':'馬托格羅索','澳大利亞西部':'西澳','塞爾瓦司丘陵':'亞馬遜','黃土高原':'黃土高原'}.get(n,n); n=TW.get(n,n)
        if ok(n,6) and n not in('大漠','海濱平原','海濱','美國','中央','中央低地','中央平原','哈薩','伊比利亞半島','北歐平原','東部沙漠','東部','大自流','大陸','杜德拉岩漠','丁赫特岩漠','阿杰爾的塔西利','塔西利阿哈加爾','舍什沙漠','墨累-達令','東歐大草原','利比亞沙漠','利比亞','邁爾祖格','東部大爾格','西大厄爾格','加拿大盾地','旁遮普地區'): R.append((n,shape(f['geometry']).buffer(0)))
reg=grid(R,.5)
M=[]
for f in json.load(open(G+'ne_10m_geography_marine_polys.geojson'))['features']:
    p=f['properties']; n=zh(p)
    if n and ok(n,6): M.append((TW.get(n,n).replace('裏海','裡海'),shape(f['geometry']).buffer(0)))
sea=grid(M,1)
BIG={'Russia','Canada','China','United States of America','Brazil','Australia','India','Kazakhstan','Argentina','Mexico','Indonesia','Saudi Arabia','Iran','Mongolia','Democratic Republic of the Congo','Algeria','Libya','Sudan','South Africa'}
U=[]
from collections import defaultdict
for f in json.load(open(G+'ne_10m_admin_1_states_provinces.geojson'))['features']:
    p=f['properties']
    if p['admin'] in BIG and f['geometry']:
        n=zh(p)
        if n:
            n=short(n); n=TW.get(n,n)
            if ok(n,6) and n not in VAGUE: U.append((n,shape(f['geometry']).buffer(0)))
for f in json.load(open(G+'ne_50m_admin_0_countries.geojson'))['features']:
    p=f['properties']
    if p['ADMIN'] not in BIG and f['geometry']:
        n=zh(p); n={'大韓民國':'南韓','朝鮮民主主義人民共和國':'北韓','中華民國':'台灣','臺灣':'台灣'}.get(n,n)
        if n and len(n)>4: n=re.sub(r'(共和國|王國|聯邦)$','',n)
        n=TW.get(n,n)
        if ok(n,7): U.append((n,shape(f['geometry']).buffer(0)))
adm=grid(U,.5)
for k,g in(('reg',reg),('sea',sea),('adm',adm)): print(k,len(g['d']),len(g['n']),g['n'][:160])
# ---- 地形格網：0.1 度，北緯 84 到南緯 60 ----
c=np.load(DATA+'cls.npz')['cls'][60:1500]; a=c.ravel(); ch=np.flatnonzero(np.diff(a.astype(int)))+1; st=np.concatenate([[0],ch]); en=np.concatenate([ch,[len(a)]])
cls=''.join(vu(int(y-x-1)*9+int(a[x])) for x,y in zip(st,en)); print('cls',len(cls),'runs',len(st))
W={'coast':open(DATA+'coast.txt').read(),'riv':open(DATA+'rivers.txt',encoding='utf8').read(),'cls':cls,'names':names,'reg':reg,'sea':sea,'adm':adm}
o='/* 真實世界資料：海岸線與地名取自 Natural Earth，高程 ETOPO1，氣候帶 Rubel 等人，台灣鄉鎮取自內政部開放資料。由 tools/ 產生，不要手改。 */\n(typeof window!=="undefined"?window:globalThis).SIL.WORLD='+json.dumps(W,ensure_ascii=False,separators=(',',':'))+';\n'
open(SITE+'js/world.js','w').write(o); import gzip; print('world.js',len(o.encode()),'gz',len(gzip.compress(o.encode(),9)))
