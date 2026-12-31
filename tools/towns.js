/* 台灣鄉鎮的中心點。geo/ 裡放 npm 的 taiwan-atlas 和 topojson-client。輸出 data/towns.json */
const G=(process.env.GEO||__dirname+'/../geo')+'/';
const fs=require('fs'),path=require('path');const topo=require(G+'topojson-client/dist/topojson-client.js');
const f=fs.readdirSync(G+'taiwan-atlas').filter(x=>/towns-.*json$/.test(x)); console.log(f);
const t=JSON.parse(fs.readFileSync(G+'taiwan-atlas/'+(f.includes('towns-mercator-10t.json')?f.find(x=>!/mercator/.test(x)):f[0]))); console.log(Object.keys(t.objects));
const g=topo.feature(t,t.objects.towns); console.log(g.features.length,JSON.stringify(g.features[0].properties));
const area=r=>{let a=0;for(let i=0;i<r.length-1;i++)a+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return a/2};
const cen=r=>{let a=area(r),x=0,y=0;for(let i=0;i<r.length-1;i++){const k=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];x+=(r[i][0]+r[i+1][0])*k;y+=(r[i][1]+r[i+1][1])*k}return[x/6/a,y/6/a]};
const out=g.features.map(q=>{const P=q.geometry.type==='Polygon'?[q.geometry.coordinates]:q.geometry.coordinates;const r=P.map(p=>p[0]).sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)))[0];const c=cen(r);return{c:q.properties.COUNTYNAME,t:q.properties.TOWNNAME,lon:+c[0].toFixed(3),lat:+c[1].toFixed(3)}});
fs.writeFileSync(__dirname+'/data/towns.json',JSON.stringify(out));
const want='板橋區 淡水區 瑞芳區 烏來區 桃園區 中壢區 大溪區 復興區 竹北市 竹東鎮 尖石鄉 頭份市 苗栗市 大湖鄉 泰安鄉 大甲區 豐原區 東勢區 和平區 彰化市 鹿港鎮 二林鎮 南投市 埔里鎮 仁愛鄉 信義鄉 竹山鎮 斗六市 虎尾鎮 北港鎮 古坑鄉 朴子市 阿里山鄉 新營區 永康區 玉井區 旗山區 岡山區 鳳山區 六龜區 桃源區 屏東市 潮州鎮 枋寮鄉 恆春鎮 三地門鄉 臺東市 關山鎮 成功鎮 大武鄉 花蓮市 玉里鎮 瑞穗鄉 秀林鄉 光復鄉 宜蘭市 羅東鎮 蘇澳鎮 南澳鄉 頭城鎮 綠島鄉 蘭嶼鄉 琉球鄉 馬公市 金城鎮 南竿鄉'.split(' ');
console.log(want.map(w=>{const x=out.find(o=>o.t===w);return x?w+' '+x.lat+','+x.lon:w+' ?'}).join('; '));
