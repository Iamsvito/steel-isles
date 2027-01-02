import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'; SITE=HERE+'../site/'
import re,json,subprocess,urllib.parse
J=SITE+'js/'
# 標題會出現的字：資料表裡的名稱、12 個戰場的地名和國名、每張卡片的標題、每一頁的大標
out=subprocess.run(['node','-e',f"global.window=globalThis;for(const f of ['data','engine','mapgen','geo','rules','theatres'])require('{J}'+f+'.js');const S=globalThis.SIL;const maps=S.THEATRES.flatMap(t=>[2,3,4].flatMap(n=>{{const m=S.gen(t.id,n,1);return m.nm||[]}}));console.log(JSON.stringify([...S.AGES,...S.EVENTS,...S.RESULTS,...S.CATS,...S.PRESETS,...S.RULES,...S.NATS,...S.THEATRES,...S.FOCUS,...Object.values(S.PACTS),...Object.values(S.TILES)].map(x=>x.n).join('')+S.THEATRES.flatMap(t=>t.nat).join('')+maps.join('')))"],capture_output=True,text=True).stdout
chars=set(json.loads(out))
for f in ['ui.js','pages.js','shop.js','field.js']:
    for m in re.finditer(r'<h([12])[^>]*>(.*?)</h\1>',open(J+f).read(),re.S): chars|=set(m.group(2))
for m in re.finditer(r'\bh: (.*?), (?:b|num|k|go|wait): ',open(J+'play.js').read()+open(J+'pages.js').read()+open(J+'field.js').read(),re.S): chars|=set(m.group(1))
# 棋子的卡片標題放在 ASK 這張表裡
chars|=set(re.search(r'const ASK = \{.*?\};',open(J+'field.js').read(),re.S).group(0))
# 號外的標題
chars|=set(re.search(r'const HEAD = \{.*?\};',open(J+'press.js').read(),re.S).group(0))|set('號外')
chars|=set('鋼鐵列島第一二三四五六七八九十國帝王共和聯邦大小東西南北中英德法俄美日意奧土虛驚商')
cj=''.join(sorted(c for c in chars if '\u3400'<=c<='\u9fff' or c in '「」，。、？！：0123456789'))
# 網址太長 Google 會拒絕，所以拆成兩份。同一個字型的兩份會自動合起來用
n=(len(cj)+1)//2; L=[]
for part in (cj[:n],cj[n:]):
    url='https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@900&text='+urllib.parse.quote(part)+'&display=swap'; L.append('<link rel="stylesheet" href="'+url.replace('&','&amp;')+'">')
p=SITE+'index.html'; h=open(p).read()
h=re.sub(r'(<link rel="stylesheet" href="https://fonts\.googleapis\.com/css2\?family=Noto\+Serif\+TC[^>]*>\n?)+','\n'.join(L)+'\n',h); open(p,'w').write(h); print(len(cj),[len(x) for x in L])
