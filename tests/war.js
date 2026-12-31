/* 打仗、佔領、停戰之後，地圖上的旗子要對 */
const A = require('assert'), { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'geo', 'theatres'); S.strict = true;
let l,s; const act=(t,d)=>{s=S.apply(s,{id:'a'+String(++l).padStart(5,'0'),l,t,d})};
function begin(){l=0;s=null;const code=S.encode(S.gen('r-ea',4,3,['base','sf','tda']));
 act('new',{id:'g',name:'t',len:'blitz',seed:5,map:code,nats:['red','blue','white','orange'].map((id,i)=>({id,name:'甲乙丙丁'[i],trait:'land'}))}); if(!s.map)act('map',{code});
 for(let i=0;i<40&&s.step!=='D';i++)act('next',{at:S.at(s),seed:i+1}); act('play',{a:'red',d:'orange',goals:['town'],end:0}); act('counter',{g:'free'}); act('fin',{pa:'war',pd:'war'}); A.equal(s.wars.length,1);}
const hx=n=>{const k=S.mapOf(s).nm.indexOf(n);A(k>=0,n);return k}, U={l1:0,l2:0,l3:0,arm:0};
const hit=(a,d,at)=>act('battle',{b:{a,d,at,ter:'plain',dir:1,A:{...U,l3:3},D:{...U,l1:1}},ta:0,td:0,ra:[6,6],rd:[1,1]});
// 議和：打贏的格子、攻下的城都還回去；中立守軍那格不用還
begin(); const m=S.mapOf(s), home=m.c.findIndex(c=>c.h==='3'), city=m.c.findIndex((c,k)=>c.h==='3'&&k>home), neu=m.c.findIndex(c=>c.g&&c.t!=='d');
hit('red','orange',home); hit('red','x',neu); act('take',{by:'red',from:'orange',k:'town',at:city}); A.deepEqual([s.own[home],s.own[neu],s.own[city]],['red','red','red']);
act('end',{w:s.wars[0].id,v:'w'}); A.equal(s.own[home],undefined); A.equal(s.own[neu],'red'); A.equal(s.own[city],'orange'); A.equal(s.gone[neu],1);
// 談好保留的城不還，其他要還
begin(); hit('red','orange',home); act('take',{by:'red',from:'orange',k:'town',at:city}); act('end',{w:s.wars[0].id,v:'a',keep:[s.occ[0].id]}); A.equal(s.own[city],'red'); A.equal(s.own[home],undefined);
// 戰時自己改插的旗照你插的
begin(); hit('red','orange',home); act('flag',{c:home,n:'white'}); act('end',{w:s.wars[0].id,v:'w'}); A.equal(s.own[home],'white');
// 戰前就插了旗的格子，還給戰前的主人
begin(); act('flag',{c:home,n:'blue'}); hit('red','orange',home); hit('orange','red',home); hit('red','orange',home); act('end',{w:s.wars[0].id,v:'d'}); A.equal(s.own[home],'blue');
done('戰爭、佔領與停戰', []);
