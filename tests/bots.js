/* 讓亂數機器人玩完整局：每種長度、每種人數都要能走到終局，數值不能出界。node tests/bots.js 局數 */
const { load, done } = require('./lib'), S = load('data', 'engine'); S.strict = true;
const pickW=(r,o)=>{const e=Object.entries(o).filter(x=>x[1]>0);let t=e.reduce((a,x)=>a+x[1],0)*r();for(const [k,v] of e){t-=v;if(t<=0)return k}return e[0]&&e[0][0]};
function game(seed,len,np,opts={}){
  const r=S.rng(seed*7919+13);let l=0;const acts=[];
  const tr=S.shuffle(Object.keys(S.TRAITS),r);
  let s=null;const rec={};
  const act=(t,d)=>{const a={id:'a'+String(++l).padStart(5,'0'),l,t,d};acts.push(a);s=S.apply(s,a)};
  const sd=()=>Math.floor(r()*2**31);
  act('new',{id:'g',name:'t',len,riv:seed%2,mv:opts.mv===undefined?seed>>1&1:opts.mv,seed:sd(),nats:S.NATS.slice(0,np).map((n,i)=>({id:n.id,name:n.n,trait:tr[i]}))});
  const next=()=>act('next',{at:S.at(s),seed:sd()});
  const style={};s.order.forEach(id=>style[id]=r()<.4?'war':r()<.5?'build':'mix');
  const hand={};s.order.forEach(id=>hand[id]={raw:6,com:0,gold:3});
  rec.tens=[];rec.stab=[];rec.revs=0;rec.wars=0;rec.plays=0;rec.vp=[];rec.gold=[];rec.pp=[];rec.cards=[];
  next();
  let guard=0;
  while(!s.over&&guard++<4000){
    if(s.step==='A'){
      for(const n of S.natList(s)){const h=hand[n.id];const k=3.2/36*s.cfg.rolls;const o=S.occOf(s,n.id).length;
        const raw=(n.town*3+o*3)*k+n.city*3*k*1.4, com=n.city*3*k*.6; h.raw+=raw;h.com+=com;h.last=raw+com;}
      rec.cards.push(S.natList(s).map(n=>+(hand[n.id].last).toFixed(1)));
      next();
    } else if(s.step==='B'){
      for(const n of S.natList(s)){
        if(!n.fc){const c=S.FOCUS.filter(f=>!S.focusWhy(s,n,f));if(c.length)act('focus',{n:n.id,f:c[Math.floor(r()*c.length)].id});}
        const d=S.drift(s,n);
        // reform
        let best=null;for(const c of S.CATS)for(const id in S.LAWS[c.id]){const L=S.LAWS[c.id][id];if(id===n.laws[c.id]||(L.age||0)>s.age)continue;const ch=S.lawChance(s,n,c.id,id,0);const old=n.laws[c.id];n.laws[c.id]=id;const W=S.weight(s,n);n.laws[c.id]=old;const gain=(W-S.weight(s,n))*ch/100;if(!best||gain>best.gain)best={c:c.id,id,gain,ch}}
        if(n.stab<=4&&hand[n.id].com>=1){hand[n.id].com--;hand[n.id].raw--;act('cab',{n:n.id,k:'feed'});}
        else if(d.v<0&&best&&best.gain>.2&&n.pp>=3){act('law',{n:n.id,cat:best.c,to:best.id,x:0,roll:Math.floor(r()*100)});}
        else if(n.inf>=4&&n.pp>=1&&r()<.5)act('cab',{n:n.id,k:'envoy'});
        else if(best&&best.gain>.1&&n.pp>=4)act('law',{n:n.id,cat:best.c,to:best.id,x:n.pp>6?1:0,roll:Math.floor(r()*100)});
      }
      next();
    } else if(s.step==='C'){
      const n=s.N[S.seat(s)],h=hand[n.id];
      let bud=h.raw*(S.fx(s,n).port?.91:.85)+h.gold/3;h.gold=0;let spent=0;
      const st=style[n.id];let g=0;
      while(g++<30){
        const w={};
        if(n.town<5&&n.town+n.city<7&&bud>=6.4-(S.fx(s,n).townBrick?1:0))w.town=3;
        const cc=5-(S.fx(s,n).cityGrain?1:0)-(S.fx(s,n).cityOre?1:0);if(n.town>1&&n.city<8&&bud>=cc)w.city=3;
        if(bud>=2&&n.army<16)w.army=(st==='war'?4:st==='mix'?2:.8)*(S.warsOf(s,n.id).length?3:1);
        if(bud>=2&&n.ship<14)w.ship=.6;
        const c=S.costs(s,n).filter(x=>'tps'.includes(x.id)&&!x.lock);
        for(const x of c){const q=Object.values(x.c)[0];if(h.com>=q||(h.com+bud/2>=q&&h.com>=q-2))w['T'+x.id]=2.5}
        const k=pickW(r,w);if(!k)break;
        if(k==='town'){bud-=6.4-(S.fx(s,n).townBrick?1:0);act('cnt',{n:n.id,k:'town',v:n.town+1})}
        else if(k==='city'){bud-=cc;act('cnt',{n:n.id,k:'city',v:n.city+1});act('cnt',{n:n.id,k:'town',v:n.town-1})}
        else if(k==='army'){bud-=2;act('cnt',{n:n.id,k:'army',v:n.army+1})}
        else if(k==='ship'){bud-=2;act('cnt',{n:n.id,k:'ship',v:n.ship+1})}
        else {const x=c.find(y=>y.id===k[1]);const q=Object.values(x.c)[0];const use=Math.min(h.com,q);h.com-=use;bud-=(q-use)*2;act('cnt',{n:n.id,k:x.id,v:n[x.id]+1})}
      }
      h.raw=Math.min(8,Math.max(0,bud));
      // fight
      for(const w of S.warsOf(s,n.id)){
        const foe=(w.a.includes(n.id)?w.d:w.a)[0];const f=s.N[foe];
        for(let k=0;k<2;k++){
          if(n.army<2||h.raw<2)break;
          const comp=(a,cap)=>{const u={l1:0,l2:0,l3:0,arm:0};let left=a;while(left>0&&u.l1+u.l2+u.l3<cap){const lv=Math.min(left,(r()*3|0)+1,s.age===0?2:3);u['l'+lv]++;left-=lv}return u};
          const ter=['plain','plain','rough','rough','mount'][r()*5|0];const T=S.by(S.TERRAIN,ter);
          const dir=1+(r()*3|0);
          const A=comp(n.army,T.w+dir-1),D=comp(Math.ceil(f.army/2),T.w);
          A.art=n.p>=1&&s.age>0&&r()<.5;D.fort=r()<.25;D.trench=r()<.3;D.home=r()<.5;
          const b={a:n.id,d:foe,ter,dir,A,D};const c=S.calc(s,b);
          if(c.adv<0)continue;
          h.raw-=Math.min(3,c.cnt[0]);
          const tas=[0,1,2].filter(i=>S.tacOk(b,i));
          act('battle',{b,ta:tas[r()*tas.length|0],td:r()*3|0,ra:[1+(r()*6|0),1+(r()*6|0)],rd:[1+(r()*6|0),1+(r()*6|0)]});
          if(['crush','break','costly'].includes(s.bat.res)&&r()<.45){const k2=f.town?'town':'city';if(f[k2])act('take',{by:n.id,from:foe,k:k2,cap:f.town+f.city<=2&&r()<.5})}
        }
      }
      next();
    } else if(s.step==='D'){
      // wars collapse
      for(const w of s.wars.slice()){ if(w.id==='ww')continue;
        const ca=w.ws[w.a[0]]<=0,cd=w.ws[w.d[0]]<=0;
        if(ca||cd)act('end',{w:w.id,v:ca&&cd?'w':cd?'a':'d'});
        else if(r()<.12)act('end',{w:w.id,v:'w'});}
      const L=S.natList(s);
      for(const n of S.shuffle(L,r)){
        if(s.play||s.ww)break;
        const p={war:.45,mix:.22,build:.06}[style[n.id]];
        if(s.round>S.LENS[len].grace&&!S.warsOf(s,n.id).length&&n.pp>=1&&r()<p){
          const t=L.filter(x=>x!==n&&!S.enemies(s,n.id,x.id)).sort((a,b)=>a.army-b.army)[0];if(!t)continue;
          if(t.army>n.army)continue;
          const goal=['town','gold','humil','tribute','city'][r()*5|0];rec.plays++;
          act('play',{a:n.id,d:t.id,goals:[goal],end:0});if(!s.play)continue;
          act('counter',{g:'free'});
          for(const o of L)if(o!==n&&o!==t&&r()<.25)act('side',{n:o.id,v:r()<.5?'a':'d'});
          const aw=r()<.7?'war':'back',dw=r()<(t.army>=n.army-2?.75:.4)?'war':'back';
          act('fin',{pa:aw,pd:dw});if(aw==='war'&&dw==='war')rec.wars++;
        }
      }
      next();
    } else if(s.step==='E'){
      for(const n of S.natList(s)){hand[n.id].gold+=s.led.rows[n.id].gold;hand[n.id].raw+=s.led.rows[n.id].take.length*1.2;if(s.led.rows[n.id].rev)rec.revs++}
      rec.tens.push(s.tens);rec.stab.push(S.natList(s).map(n=>n.stab));rec.vp.push(S.natList(s).map(n=>S.vp(s,n).v));rec.gold.push(S.natList(s).map(n=>s.led.rows[n.id].gold));rec.pp.push(S.natList(s).map(n=>n.pp));
      if(s.ww&&rec.ww==null)rec.ww=s.round;
      next();
    }
  }
  rec.s=s;rec.acts=acts;rec.style=style;rec.fin=S.natList(s).map(n=>S.vp(s,n,true).v);
  return rec;
}
const N = +process.argv[2] || 60, bad = []; let games = 0, ww = 0;
for (const len of ['std', 'short', 'blitz']) for (const np of [2, 3, 4]) for (let i = 0; i < N; i++) {
  const tag = `${len} ${np} 國 #${i}`; let r; try { r = game(i + 1, len, np); } catch (e) { bad.push(`${tag} 出錯：${e.message}`); continue; }
  games++; if (r.ww != null) ww++; const s = r.s; if (!s.over) bad.push(tag + ' 沒有走到終局');
  S.natList(s).forEach(n => { if (!(n.stab >= 1 && n.stab <= 10)) bad.push(`${tag} 穩定 ${n.stab}`); ['town', 'city', 'army', 'ship', 'pp', 'inf'].forEach(k => { if (!(n[k] >= 0)) bad.push(`${tag} ${k} ${n[k]}`); }); });
  if (!(s.tens >= 0 && s.tens <= 100)) bad.push(`${tag} 緊張度 ${s.tens}`); if (r.fin.some(v => !Number.isFinite(v))) bad.push(tag + ' 分數不是數字');
  /* 同一串動作重算要得到同一個局面，順序打亂也一樣 */
  if (i < 5) { const a = JSON.stringify(S.fold(r.acts)), b = JSON.stringify(S.fold(r.acts.slice().reverse())); if (a !== JSON.stringify(s) || a !== b) bad.push(tag + ' 重算不一致'); }
}
done(`整局模擬（${games} 局，${Math.round(ww / games * 100)}% 打到世界大戰）`, bad);
