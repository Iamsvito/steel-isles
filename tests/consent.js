/* 每個人用自己的裝置時，會動到別人的事都要他自己按。先試每一種偷按的方法，再走一遍正當的流程 */
const A = require('assert'), { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'geo', 'theatres'), J = JSON.stringify; S.strict = true;
const ids = ['red', 'blue', 'white'], W = { red: 'w-red', blue: 'w-blue', white: 'w-white' }; let s, l, acts;
const put = (t, d, w) => { const a = { id: String(++l).padStart(5, '0') + 'aaaaaa' + l.toString(36), l, t, d, w }; acts.push(a); s = S.apply(s, a); return s; };
/* 按了以後什麼都不該變 */
const dud = (why, t, d, w) => { const was = J(s); S.apply(s, { id: 'zz', l: 0, t, d, w }); if (J(s) !== was) throw new Error(`不該按得動：${why}（${t}）`); };
const ok = () => { const at = S.at(s); S.present(s).forEach((i, k) => put('ok', { at, n: [i], seed: l + k }, s.who[i])); A.notEqual(S.at(s), at, '大家都好了要往下走'); };
const to = step => { for (let g = 0; s.step !== step && g < 40; g++) s.step === 'C' ? put('next', { at: S.at(s), seed: l }, s.who[S.seat(s)]) : ok(); A.equal(s.step, step); };
const turn = i => { to('C'); for (let g = 0; S.seat(s) !== i && g < 4; g++) { put('next', { at: S.at(s), seed: l }, s.who[S.seat(s)]); if (s.step !== 'C') to('C'); } A.equal(S.seat(s), i); };
const MAP = S.encode(S.gen('r-eu', 3, 4));
function begin(map = MAP) {
  l = 0; s = null; acts = []; put('new', { id: 'g1', name: 't', v3: 2, w: W.red, grace: 0, len: 'short', seed: 9, map, nats: ids.map((id, i) => ({ id, name: '甲乙丙'[i], trait: 'land' })) }, W.red);
  put('who', { set: { blue: null, white: null }, seed: 1 }, W.red); put('who', { set: { blue: W.blue }, seed: 1 }, W.blue); put('who', { set: { white: W.white }, seed: 1 }, W.white); A.deepEqual(s.who, W);
  if (map) ids.forEach(i => S.autoSites(s, i).forEach(([v, k]) => put('site', { n: i, v, k }, W[i])));
}
const war = (a, d) => { turn(a); put('play', { a, d, goals: ['gold'], pa: 'war' }, W[a]); const c = ids.find(i => i !== a && i !== d); put('side', { n: c, v: '' }, W[c]); dud('替別人決定要不要打', 'pick', { w: 'd', v: 'back' }, W[a]); put('pick', { w: 'd', v: 'war' }, W[d]); A(S.enemies(s, a, d)); const r = s.round; to('E'); ok(); A.equal(s.round, r + 1); turn(a); };
const ring = v => S.verts(s)[v].c.filter(k => !'sx'.includes(S.mapOf(s).c[k].t));
const spot = (i, free) => Object.keys(s.sites).map(Number).find(v => s.sites[v].n === i && ring(v).length > 1 && ring(v).every(k => !S.guardAt(s, k) && !(free && S.keepers(s, k, i).length)));

/* ---- 一、別人的國家，什麼都按不動 ---- */
begin(); turn('blue'); const own = spot('red');
[['錢', 'gold', { n: 'red', d: 9 }], ['軍力', 'cnt', { n: 'red', k: 'army', v: 0 }], ['穩定', 'adj', { n: 'red', k: 'stab', d: -5 }], ['拿他的錢', 'pay', { n: 'red', to: 'blue', v: 1 }], ['蓋村莊', 'site', { n: 'red', v: 3, k: 'town' }], ['收回城鎮', 'site', { n: 'red', v: own }], ['改國名', 'name', { n: 'red', name: '笨蛋' }],
  ['買賣', 'trade', { n: 'red', l: [['wood', 1]] }], ['國策', 'focus', { n: 'red', f: S.FOCUS[0].id }], ['法律', 'law', { n: 'red', cat: 'gov', to: 'rep', roll: 0 }], ['替他宣戰', 'play', { a: 'red', d: 'white', goals: ['gold'], pa: 'war' }], ['替他按好了', 'ok', { at: S.at(s), n: ['red'], seed: 1 }], ['野心', 'amb', { n: 'red', i: 1 }],
  ['插旗到他的地', 'flag', { n: 'blue', c: ring(own)[0] }], ['拿走他的國家', 'who', { set: { red: W.blue }, seed: 1 }], ['趕他走', 'who', { set: { red: null }, seed: 1 }], ['把他換給別人', 'who', { set: { red: W.white }, seed: 1 }], ['沒問就直接接手', 'want', { n: 'red', t: 0, f: 1 }, 1], ['改大家的地圖', 'map', { code: S.encode(S.gen('r-eu', 3, 5)) }], ['拿掉大家的河', 'riv', { code: S.encode(Object.assign(S.decode(MAP), { rv: undefined })) }],
  ['提早結束和平', 'early', { n: ['red', 'white'] }], ['假的另存一局', 'fork', { id: 'g1' }]].forEach(([why, t, d, soft]) => { if (soft) return; dud(why, t, d, W.blue); });
s.riot = 'red'; const thief = S.robber(s), other = ids.find(i => i !== thief && i !== 'red'); dud('不該他放強盜', 'rob', { c: ring(own)[0] }, W[other]); dud('強盜放到別人家', 'rob', { c: ring(Object.keys(s.sites).map(Number).find(v => s.sites[v].n === 'white'))[0] }, W[thief]); put('rob', { c: ring(own)[0] }, W[thief]); A.equal(s.rob, ring(own)[0]);
ids.forEach(i => dud('沒寫是誰按的', 'gold', { n: i, d: 9 })); dud('沒在玩的人', 'out', { at: S.at(s), n: ['red'], seed: 1 }, 'w-tv'); dud('沒輪到就替他結束回合', 'next', { at: S.at(s), seed: 1 }, W.white);
to('D'); dud('不等大家就往下走', 'next', { at: S.at(s), seed: 1 }, W.blue); dud('不等大家就往下走（舊的不等了）', 'next', { at: S.at(s), seed: 1, f: 1 }, W.blue);

/* ---- 二、打仗：各填各的 ---- */
begin(); war('blue', 'red'); const T = spot('red', 1), [h1, h2] = ring(T), atk = at => ({ b: { a: 'blue', d: 'red', at, ter: 'plain', dir: 2, A: { l3: 2 }, D: { home: true } }, ta: 0, ra: [6, 6], rd: [1, 1] });
dud('不問就直接開打', 'battle', Object.assign({ td: 0 }, atk(h1)), W.blue); dud('不打就走進去', 'flag', { n: 'blue', c: h1 }, W.blue); dud('旁邊還沒佔夠就攻城', 'take', { by: 'blue', v: T }, W.blue);
put('duel', atk(h1), W.blue); A(s.duel); dud('替對方選怎麼擋', 'defend', { td: 0, D: { l1: 1 } }, W.blue); dud('用骰子幫對方選', 'defend', { td: 0, auto: 1 }, W.blue); dud('第三國亂入', 'defend', { td: 0, D: {} }, W.white);
put('unduel', {}, W.blue); A.equal(s.duel, null); put('duel', atk(h1), W.blue); const army = s.N.red.army = 4; put('defend', { td: 1, D: { l2: 1, l1: 99, arm: 50, air: 2.7, fort: 1, hack: 5 } }, W.red);
A.deepEqual(s.bat.b.D, { fort: true, air: 2, arm: 1, l1: 1 }); A(['crush', 'break', 'costly'].includes(s.bat.res)); A.equal(s.own[h1], 'blue'); A(s.N.red.army < army, '守方照自己填的損失');
/* 沒地方退：要守方說對 */
dud('自己說對方全滅', 'trap', { no: s.bat.no }, W.blue); put('ask', { k: 'trap', a: 'blue', b: 'red', x: s.bat.no }, W.blue); put('ask', { k: 'trap', a: 'blue', b: 'red', x: s.bat.no }, W.blue); A.equal(s.asks.length, 1); dud('替對方回答', 'ans', { id: s.asks[0].id, v: 1 }, W.blue); let n0 = s.N.red.army; put('ans', { id: s.asks[0].id, v: 0 }, W.red); A.equal(s.N.red.army, n0); A(!s.bat.trap);
put('ask', { k: 'trap', a: 'blue', b: 'red', x: s.bat.no }, W.blue); put('ans', { id: s.asks[0].id, v: 1 }, W.red); A(s.bat.trap);
/* 他說沒有人守：直接走進去 */
put('duel', atk(h2), W.blue); put('defend', { td: 0, D: {} }, W.red); A.equal(s.bat.res, 'walk'); A.equal(s.own[h2], 'blue'); if (ring(T).length > 2 && S.siege(s, T, 'blue').has < S.siege(s, T, 'blue').need) throw new Error('要再佔一格');
put('take', { by: 'blue', v: T }, W.blue); A.equal(s.sites[T].o, 'blue'); const o = s.occ[0].id;
/* 收復：要佔領的人說對，或自己把旁邊打回來 */
dud('沒打回來就說收復了', 'freed', { o }, W.red); dud('第三國替他收復', 'freed', { o, n: 'white' }, W.white); put('ask', { k: 'freed', a: 'red', b: 'blue', x: o }, W.red); put('ans', { id: s.asks[0].id, v: 1 }, W.blue); A.equal(s.sites[T].o, undefined); A.equal(s.occ.length, 0);
/* 停戰：對方按了才算。支持度歸 0 也是他自己按投降 */
const w = s.wars[0]; dud('自己說對方答應停戰', 'end', { w: w.id, v: 'w', agree: 1 }, W.blue); dud('自己說贏了', 'end', { w: w.id, v: 'a', agree: 1 }, W.blue); w.ws.red = 0; dud('替對方投降', 'end', { w: w.id, v: 'a' }, W.blue); dud('替對方投降', 'yield', { w: w.id, n: 'red' }, W.blue);
const won = s.N.blue.won; put('yield', { w: w.id, n: 'red' }, W.red); A.equal(s.wars.length, 0); A.equal(s.N.blue.won, won + 1);
/* 海戰也要對方自己填 */
begin(); s.age = 1; war('blue', 'red'); s.N.red.ship = 2; s.N.blue.ship = 3; const sea = { b: { a: 'blue', d: 'red', at: null, ter: 'sea', dir: 1, A: { fl: 3 }, D: {} }, ta: 0, ra: [6, 6], rd: [1, 1] }; dud('海戰不問就打', 'battle', Object.assign({ td: 0 }, sea), W.blue); put('duel', sea, W.blue); put('defend', { td: 0, D: { fl: 9 } }, W.red); A.equal(s.bat.b.D.fl, 2); A(s.N.red.ship < 2);
/* 真的骰子：守方的點數自己填 */
s.N.red.ship = s.N.blue.ship = 3; put('duel', Object.assign(JSON.parse(J(sea)), { hand: 1, ra: [7, 0], rd: [2, 0] }), W.blue); put('defend', { td: 0, D: { fl: 1 }, rd: [12, 0] }, W.red); A.deepEqual(s.bat.rd, [12, 0]); s.N.red.ship = s.N.blue.ship = 3; put('duel', JSON.parse(J(sea)), W.blue); put('defend', { td: 0, D: { fl: 1 }, rd: [12, 0] }, W.red); A.deepEqual(s.bat.rd, [1, 1], '電腦擲的骰子，守方改不了');

/* 別人城鎮旁邊的中立守軍，和平時要他自己清 */
begin(); turn('blue'); const g = ring(own)[0], grd = by => ({ b: { a: by, d: 'x', at: g, ter: 'plain', dir: 1, A: { l3: 2 }, D: { l1: 2 } }, ta: 0, td: 0, ra: [6, 6], rd: [1, 1] }); s.mob[g] = { g: 2, v: own };
if (!S.keepers(s, g, null).includes('blue')) { dud('到別人家裡清守軍', 'battle', grd('blue'), W.blue); dud('繞路用 duel', 'duel', grd('blue'), W.blue); } turn('red'); s.mob[g] = { g: 2, v: own }; put('battle', grd('red'), W.red); A.equal(S.guardAt(s, g), 0);

/* ---- 三、換手機、不在線上 ---- */
begin(); turn('red'); put('want', { n: 'blue', t: 1000 }, 'w-new'); A.equal(s.who.blue, W.blue); A.equal(s.want.length, 1); put('want', { n: 'blue', t: 9000 }, 'w-new'); A.equal(s.want.length, 1); dud('自己答應自己', 'allow', { id: s.want[0].id, v: 1 }, 'w-new'); dud('沒在玩的人幫忙答應', 'allow', { id: s.want[0].id, v: 1 }, 'w-tv'); dud('還不到十分鐘', 'want', { n: 'blue', t: 600999, f: 1 }, 'w-new');
put('allow', { id: s.want[0].id, v: 0 }, W.blue); A.equal(s.who.blue, W.blue); A.equal(s.want.length, 0);
put('want', { n: 'blue', t: 1000 }, 'w-new'); put('allow', { id: s.want[0].id, v: 1 }, W.blue); A.equal(s.who.blue, 'w-new'); dud('讓出去以後，舊手機就按不動了', 'gold', { n: 'blue', d: 1 }, W.blue); dud('自己讓的，不能直接拿回來', 'who', { set: { blue: W.blue }, seed: 1 }, W.blue);
/* 他不在，別人答應的：他回來可以直接拿回去 */
put('want', { n: 'white', t: 1000 }, 'w-2'); put('allow', { id: s.want[0].id, v: 1 }, W.red); A.equal(s.who.white, 'w-2'); put('who', { set: { white: W.white }, seed: 1 }, W.white); A.equal(s.who.white, W.white); dud('幫忙玩的人不能再拿走', 'who', { set: { white: 'w-2' }, seed: 1 }, 'w-2');
put('want', { n: 'white', t: 1000 }, 'w-2'); put('want', { n: 'white', t: 601000, f: 1 }, 'w-2'); A.equal(s.who.white, 'w-2'); put('who', { set: { white: W.white }, seed: 1 }, W.white); A.equal(s.who.white, W.white);
/* 沒人玩的國家誰都能選；兩個人同時選，先按的拿到 */
put('who', { set: { white: null }, seed: 1 }, W.white); put('who', { set: { white: 'w-a' }, seed: 1 }, 'w-a'); put('who', { set: { white: 'w-b' }, seed: 1 }, 'w-b'); A.equal(s.who.white, 'w-a');
/* 先跳過不在的人：他的東西都不變，別人也不能打他；回來就接著玩 */
begin(); to('B'); const keep = J(s.N.blue); ids.filter(i => i !== 'blue').forEach((i, k) => put('ok', { at: S.at(s), n: [i], seed: k }, W[i])); A.equal(s.step, 'B'); dud('跳過自己', 'out', { at: S.at(s), n: ['red'], seed: 1 }, W.red); put('out', { at: S.at(s), n: ['blue'], seed: 3 }, W.red); A.equal(s.step, 'C'); A.equal(J(s.N.blue), keep); A(!S.present(s).includes('blue'));
if (S.seat(s) === 'blue') throw new Error('不該輪到不在的人'); turn('red'); dud('向不在的人宣戰', 'play', { a: 'red', d: 'blue', goals: ['gold'], pa: 'war' }, W.red); s.wars.push({ id: 'wt', a: ['red'], d: ['blue'], goals: [], ws: { red: 5, blue: 5 }, r: 0, was: {} }); dud('打不在的人', 'duel', atk(h1), W.red); dud('打不在的人', 'duel', { b: { a: 'red', d: 'blue', at: null, ter: 'plain', dir: 1, A: { l3: 1 }, D: {} }, ta: 0, ra: [6, 6], rd: [1, 1] }, W.red); s.wars.pop();
put('back', {}, W.blue); A(S.present(s).includes('blue')); put('next', { at: S.at(s), seed: 4 }, W.red); let g1 = 0; while (s.step === 'C' && S.seat(s) !== 'blue' && g1++ < 3) put('next', { at: S.at(s), seed: 5 }, s.who[S.seat(s)]);
/* 正在等他回答時跳過他：宣戰退回、點數還回來；輪到他時跳過，就換下一個 */
begin(); turn('red'); const pp = s.N.red.pp, inf = s.N.red.inf; put('play', { a: 'red', d: 'blue', goals: ['gold'], pa: 'war' }, W.red); A(s.N.red.pp < pp); put('out', { at: S.at(s), n: ['blue'], seed: 1 }, W.white); A.equal(s.play, null); A.deepEqual([s.N.red.pp, s.N.red.inf], [pp, inf]); A.equal(S.seat(s), 'red');
begin(); turn('red'); put('play', { a: 'red', d: 'blue', goals: ['gold'], pa: 'war' }, W.red); put('pick', { w: 'd', v: 'war' }, W.blue); A(s.play); put('out', { at: S.at(s), n: ['white'], seed: 1 }, W.red); A.equal(s.play, null); A(S.enemies(s, 'red', 'blue'), '其他國家不在，就當作都不幫');
begin(); war('blue', 'red'); put('duel', { b: { a: 'blue', d: 'red', at: h1, ter: 'plain', dir: 1, A: { l3: 1 }, D: {} }, ta: 0, ra: [6, 6], rd: [1, 1] }, W.blue); put('out', { at: S.at(s), n: ['blue'], seed: 1 }, W.red); A.equal(s.duel, null); A.notEqual(s.step === 'C' && S.seat(s), 'blue'); put('gold', { n: 'blue', d: 1 }, W.blue); A(!s.out.blue, '一按東西就算回來了');
/* 放掉國家的時候剛好輪到他：不能卡住 */
begin(); turn('red'); put('who', { set: { red: null }, seed: 1 }, W.red); A(s.step !== 'C' || S.seat(s) !== 'red');

/* ---- 四、沒有人玩的國家 ---- */
begin(); put('who', { set: { white: null }, seed: 1 }, W.white); turn('red'); dud('替沒人玩的國家加錢', 'gold', { n: 'white', d: 9 }, W.red); put('play', { a: 'red', d: 'white', goals: ['gold'], pa: 'war' }, W.red); put('side', { n: 'blue', v: '' }, W.blue); A(S.enemies(s, 'red', 'white'), '沒人玩的國家一定會反抗'); const wx = s.wars[0]; wx.ws.white = 0; put('end', { w: wx.id, v: 'a' }, W.red); A.equal(s.wars.length, 0);
turn('blue'); put('play', { a: 'blue', d: 'white', goals: ['gold'], pa: 'war' }, W.blue); put('side', { n: 'red', v: '' }, W.red); put('ask', { k: 'peace', a: 'blue', b: 'white', w: s.wars[0].id, v: 'w' }, W.blue); A.equal(s.wars.length, 0, '向沒人玩的國家求和，馬上停');

/* ---- 五、沒有地圖的局：攻下城鎮要對方說對 ---- */
begin(null); war('blue', 'red'); dud('自己說攻下了', 'take', { by: 'blue', from: 'red', k: 'town', at: null }, W.blue); put('ask', { k: 'took', a: 'blue', b: 'red', x: 'town,' }, W.blue); const t0 = s.N.red.town; put('ans', { id: s.asks[0].id, v: 0 }, W.red); A.equal(s.N.red.town, t0); put('ask', { k: 'took', a: 'blue', b: 'red', x: 'town,' }, W.blue); put('ans', { id: s.asks[0].id, v: 1 }, W.red); A.equal(s.N.red.town, t0 - 1); A.equal(s.occ.length, 1);

/* ---- 六、還沒開始時的地圖、一台輪流用、另存一局、復原 ---- */
l = 0; s = null; acts = []; put('new', { id: 'g1', name: 't', v3: 2, w: W.red, len: 'short', seed: 9, map: MAP, nats: ids.map((id, i) => ({ id, name: '甲乙丙'[i], trait: 'land' })) }, W.red);
{ const w0 = s.who; s.who = { red: W.red, blue: null, white: null }; dud('只有他一個人選好了，也不能拿走他的', 'who', { set: { red: W.blue }, seed: 1 }, W.blue); dud('只有他一個人選好了，也不能趕他走', 'who', { set: { red: null }, seed: 1 }, W.blue); s.who = w0; }
const M2 = S.encode(S.gen('r-eu', 3, 77)); put('map', { code: M2 }, W.red); A.equal(s.map, M2); dud('整局都在他那台上，也不能直接挑一國走', 'who', { set: { blue: W.blue }, seed: 1 }, W.blue); put('want', { n: 'blue', t: 1 }, W.blue); put('allow', { id: s.want[0].id, v: 1 }, W.red); A.equal(s.who.blue, W.blue); dud('已經有人分開玩了，就不能整局搬走', 'who', { set: { red: W.white, blue: W.white, white: W.white }, seed: 1 }, W.white);
put('map', { code: MAP }, W.blue); A.equal(s.map, MAP); S.autoSites(s, 'blue').forEach(([v, k]) => put('site', { n: 'blue', v, k }, W.blue)); dud('有人放好城鎮了還改地圖', 'map', { code: M2 }, W.red); dud('電視不能改地圖', 'map', { code: M2 }, 'w-tv');
put('fork', { id: 'g2' }, 'w-old'); put('who', { set: { red: 'w-solo', blue: 'w-solo', white: 'w-solo' }, seed: 1 }, 'w-solo'); A(ids.every(i => s.who[i] === 'w-solo'), '一個人玩的局換裝置，可以整局搬過去'); put('fork', { id: 'g3' }, 'w-old'); put('fork', { id: 'g2' }, 'w-solo'); A(ids.every(i => s.who[i] === 'w-solo')); A.equal(s.id, 'g2'); put('map', { code: M2 }, 'w-solo'); A.equal(s.map, M2);
const x = acts[acts.length - 1]; for (const u of [{ id: '99999bbbbbb0', l: 999, t: 'undo', d: { x: x.id } }, { id: '99999bbbbbb0', l: 999, t: 'undo', d: { x: x.id }, w: W.red }]) A.equal(S.fold(acts.concat(u)).map, M2, '別人退不掉我按的'); A.equal(S.fold(acts.concat({ id: '99999bbbbbb0', l: 999, t: 'undo', d: { x: x.id }, w: 'w-solo' })).map, MAP);
/* 3.0 剛出時開的局（v3: 1）升到嚴格版：原來的照舊，之後才嚴格 */
l = 0; s = null; acts = []; put('new', { id: 'g1', name: 't', v3: 1, w: W.red, len: 'short', seed: 9, map: MAP, nats: ids.map((id, i) => ({ id, name: '甲乙丙'[i], trait: 'land' })) }, W.red); put('who', { set: { blue: W.blue } }, W.blue); put('who', { set: { white: W.white } }, W.white); A.deepEqual(s.who, W); put('v3', { v3: 2 }, W.white); A(S.firm(s)); dud('升級以後', 'who', { set: { red: W.blue }, seed: 1 }, W.blue);
A.equal(J(S.fold(acts)), J(s)); done('會動到別人的事，都要他自己按', []);
