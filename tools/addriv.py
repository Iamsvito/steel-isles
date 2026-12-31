"""只換掉 world.js 裡的河，其他資料不動（不必有 geo/ 的原始檔）。"""
import json,os; H=os.path.dirname(os.path.abspath(__file__))+'/'; f=H+'../site/js/world.js'; t=open(f,encoding='utf8').read()
i=t.index('.SIL.WORLD=')+len('.SIL.WORLD='); W=json.loads(t[i:t.rindex(';')]); W['riv']=open(H+'data/rivers.txt',encoding='utf8').read()
open(f,'w',encoding='utf8').write(t[:i]+json.dumps(W,ensure_ascii=False,separators=(',',':'))+';\n'); print('河',W['riv'].count('|')+1)
