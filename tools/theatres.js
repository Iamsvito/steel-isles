/* 內建戰場：由 theatre_list.js 和 world.js 算出 site/js/theatres.js，並檢查每張圖。node tools/theatres.js */
const fs=require('fs'),dir=__dirname+'/../site/js/'; ['data','engine','mapgen','world','geo'].forEach(f=>require(dir+f+'.js')); const S=globalThis.SIL,G=S.geo;
const AB='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_',z=(a,b,n)=>Array.from({length:n},(_,i)=>i%2?b:a),ALL=['base','sf','tda'],st=S.stock(ALL);
const out=[]; let bad=0; require('./theatre_list.js')(z).forEach(t=>{const g=Object.assign({a:1,rot:0},t.g),C=t.cells.split(/\s+/),nm=C.map(x=>x.slice(0,-1)),tl=C.map(x=>x.slice(-1));
  const m=G.convert(g,{rows:t.rows,boxes:ALL,seed:5,n:t.n,land:t.land,off:t.off,gold:0,oil:0,cap:42,names:nm,set:nm.map((n,i)=>[n,tl[i]]),own:t.h.map(h=>h[1].split(' '))}),L=S.layout(t.rows),X=G.sample(g,t.rows);
  const land=m.c.map((c,k)=>k).filter(k=>!'sx'.includes(m.c[k].t)),err=[]; if(land.length!==C.length) err.push(`陸地 ${land.length} 名單 ${C.length}`); if(new Set(nm).size!==nm.length) err.push('重名');
  const cnt={}; land.forEach(k=>cnt[m.c[k].t]=(cnt[m.c[k].t]||0)+1); Object.keys(cnt).forEach(k=>{if(cnt[k]>st[S.TILES[k].k]) err.push(`${k} 用 ${cnt[k]} 有 ${st[S.TILES[k].k]}`)});
  const H='abcd'.split('').map(h=>land.filter(k=>m.c[k].h===h)); H.forEach((l,i)=>{const ty=new Set(l.map(k=>m.c[k].t)); if(l.length!==4||ty.size!==4) err.push(`${t.h[i][0]} 格 ${l.length} 種 ${ty.size}`); const seen=new Set([l[0]]),q=[l[0]]; while(q.length){const k=q.pop(); L[k].nb.forEach(j=>{if(l.includes(j)&&!seen.has(j)){seen.add(j);q.push(j)}})} if(seen.size!==l.length&&!(t.apart||[]).includes(t.h[i][0])) err.push(`${t.h[i][0]} 主場不相連`)});
  /* 地名真的在那一格裡嗎：能在地名庫查到的都核對 */
  const pr=G.proj(g),P=G.pos(L,t.rows); land.forEach((k,i)=>{const q=G.world().nm.filter(x=>x.n===nm[i]&&x.w>9); if(!q.length||q.some(x=>X[k].nm.includes(x))) return; const e=Math.min(...q.map(x=>{const [u,v]=pr.to(x.lon,x.lat);return Math.hypot(u-P[k][0],v-P[k][1])})); if(e<2.2&&!(t.ok||[]).includes(nm[i])) err.push(`${nm[i]} 差 ${e.toFixed(2)} 格（${X[k].lat.toFixed(1)},${X[k].lon.toFixed(1)}：${X[k].nm.slice(0,4).map(x=>x.n).join('/')}）`)});
  m.c.forEach((c,k)=>{if('gd'.includes(c.t)&&!c.h&&(c.t==='g'||X[k].f[6]<.4)) c.g=2;});
  console.log(`${t.id} ${t.n} 格 ${m.c.length} 陸 ${land.length} 一格 ${Math.round(G.kmOf(g))} km ${Object.keys(cnt).sort().map(k=>k+cnt[k]).join(' ')} ${err.length?'✗ '+err.join('；'):'✓'}`); bad+=err.length;
  const seen={},N=m.nm.map((n,i)=>n&&seen[n]!=null?seen[n]:(seen[n]=i,n));
  out.push({id:t.id,n:t.n,d:t.d,rows:t.rows,geo:m.geo,t:m.c.map(c=>c.t).join(''),h:m.c.map(c=>c.h||'-').join(''),g:m.c.map(c=>c.g||0).join(''),w:m.city.map(v=>AB[Math.min(63,v)]).join(''),nm:N,nat:t.h.map(h=>h[0]),tr:t.tr});
});
fs.writeFileSync(dir+'theatres.js','/* 內建的真實戰場，由 tools/theatres.js 產生，不要手改。 */\n(typeof window!=="undefined"?window:globalThis).SIL.THEATRES='+JSON.stringify(out)+';\n'); console.log('位元組',fs.statSync(dir+'theatres.js').size,'問題',bad);
