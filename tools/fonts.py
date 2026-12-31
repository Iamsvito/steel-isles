import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; G=os.environ.get('GEO',HERE+'../geo/').rstrip('/')+'/'; DATA=HERE+'data/'; SITE=HERE+'../site/'
import re,json,subprocess,urllib.parse
J=SITE+'js/'
out=subprocess.run(['node','-e',f"global.window=globalThis;for(const f of ['data','engine','mapgen','rules','theatres'])require('{J}'+f+'.js');const S=globalThis.SIL;console.log(JSON.stringify([...S.AGES,...S.EVENTS,...S.RESULTS,...S.CATS,...S.PRESETS,...S.RULES,...S.NATS,...S.THEATRES].map(x=>x.n).join('')+S.THEATRES.flatMap(t=>t.nat).join('')))"],capture_output=True,text=True).stdout
chars=set(json.loads(out)); t=open(J+'ui.js').read()
for m in re.finditer(r'<h([12])[^>]*>(.*?)</h\1>',t,re.S): chars|=set(m.group(2))
chars|=set('鋼鐵列島第一二三四五六七八九十國帝王共和聯邦大小東西南北中英德法俄美日意奧土')
cj=''.join(sorted(c for c in chars if '\u3400'<=c<='\u9fff' or c in '「」，。、？！：0123456789'))
url='https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@900&text='+urllib.parse.quote(cj)+'&display=swap'
p=SITE+'index.html'; h=open(p).read()
h=re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/css2\?family=Noto\+Serif\+TC[^>]*>','<link rel="stylesheet" href="'+url.replace('&','&amp;')+'">',h); open(p,'w').write(h); print(len(cj),len(url))
