/* 號外和最後通牒：宣戰的每一種結果都記了一則，記的是對的，舊戰局不會多出東西，三個時代都畫得出來 */
globalThis.window = globalThis; const fs = require('fs'), { SITE, load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'board', 'geo', 'theatres', 'art', 'press'), bad = [], ok = (t, c) => { if (!c) bad.push(t); }, J = JSON.stringify;
const ids = ['red', 'blue', 'white', 'orange'], name = { red: '東京', blue: '臺北', white: '上海', orange: '<b>漢城' };
function open(len, age) {
  let s = null, l = 0; const acts = [], push = (t, d) => { const a = { id: String(++l).padStart(5, '0') + 'aaaaaa' + l.toString(36), l, t, d, w: 'dev' }; acts.push(a); s = S.apply(s, a); return s; };
  push('new', { id: 'g', name: 't', v3: 2, mv: 1, pc: 2, w: 'dev', grace: 0, len, seed: 7, map: S.encode(S.gen('r-eu', 4, 3)), nats: ids.map(i => ({ id: i, name: name[i], trait: 'land' })) });
  ids.forEach(i => { S.autoSites(s, i).forEach(([v, k]) => push('site', { n: i, v, k })); push('auto4', { n: i }); });
  for (let g = 0; g < 900 && !(s.step === 'D' && s.age === age); g++) { const r = S.robber(s); if (s.step === 'A' && r) { const c = S.verts(s)[S.sitesOf(s, s.riot)[0]].c.find(k => S.bd.grid(s).land(k)); push('rob', { c }); } if (s.step === 'C') push('next', { at: S.at(s), seed: g }); else push('ok', { at: S.at(s), n: ids, seed: g }); }
  return { push, acts, get s() { return s; } };
}
/* 四種結果：攻方真的打還是嚇人 × 守方打還是答應 */
[['war', 'war', 'war'], ['dback', 'war', 'back'], ['aback', 'back', 'war'], ['both', 'back', 'back']].forEach(([k, pa, pd]) => [0, 1, 2].forEach(age => {
  const g = open('std', age), t = `${k} 第 ${age + 1} 個時代：`; g.s.N.red.pp = 9; const was = (g.s.press || []).length; g.push('play', { a: 'red', d: 'blue', goals: ['gold', 'humil'], pa }); ok(t + '還沒揭曉就有號外', (g.s.press || []).length === was);
  /* 不寫「誰先答」：有人選邊了，還是不能看出攻方是不是在嚇人 */
  g.push('side', { n: 'white', v: 'a' }); g.push('side', { n: 'orange', v: 'd' }); ok(t + '守方還沒答就揭曉了', g.s.play && (g.s.press || []).length === was);
  g.push('pick', { w: 'd', v: pd }); const x = (g.s.press || [])[was]; if (!x) return bad.push(t + '沒有號外');
  ok(t + '結果記錯 ' + x.k, x.k === k && g.s.lastPlay.k === k); ok(t + '兩邊記錯 ' + J([x.a, x.d]), J([x.a, x.d]) === J([['red', 'white'], ['blue', 'orange']])); ok(t + '年份或時代', x.y === g.s.year && x.age === age); ok(t + '要求 ' + x.g, J(x.g) === J(['gold', 'humil'])); ok(t + '桌上要做的事', (x.due.length > 0) === (k === 'dback')); ok(t + '只該有一則', g.s.press.length === was + 1);
}));
/* 不宣而戰沒有通牒，也要有號外 */
{ const g = open('blitz', 2); g.s.N.red.done.push('x3'); g.push('war', { a: 'red', d: 'blue', g: 'town' }); const x = (g.s.press || []).pop(); ok('不宣而戰沒有號外', x && x.k === 'raid' && J([x.a, x.d, x.g]) === J([['red'], ['blue'], ['town']]) && g.s.wars.some(w => w.id === x.id)); }
/* 3.0 以前的戰局不多記，重播才會跟原來一樣 */
require('./old-saves.json').forEach(g => ok(g.name + '：舊戰局多了東西', !('press' in S.fold(g.acts))));
/* 畫出來的每一張：標題、年份、國名、盟友、要求都在，國名裡的符號不會變成網頁 */
const P = S.press, one = i => ({ id: i, n: name[i] }), HAN = ['一八五四', '1893', '1936'];
['war', 'raid', 'dback', 'aback', 'both'].forEach(k => [0, 1, 2].forEach(age => {
  const o = { k, age, y: [1854, 1893, 1936][age], A: one('red'), D: one('orange'), a: [one('white')], d: [], want: '付 £6', due: ['東京可以挑一座。'] }, h = P.extra(o), t = `${k} 第 ${age + 1} 個時代的號外：`, txt = h.replace(/<[^>]*>/g, '');
  ok(t + '標題', h.includes(`aria-label="${P.title(k, '東京', S.esc(name.orange))}"`)); ok(t + '年份', txt.includes(HAN[age])); ok(t + '盟友', txt.includes('盟友') && txt.includes('上海') && txt.includes('沒有盟友')); ok(t + '要求', txt.includes('要求') && /付 ?£6/.test(txt)); ok(t + '國名沒有處理好', !h.includes('<b>漢城')); ok(t + '沒有按鈕', h.includes('data-a="knew"')); ok(t + '有空的東西', !/undefined|NaN|null/.test(h));
}));
ok('標題跟說好的一樣', J(['war', 'dback', 'aback', 'both'].map(k => P.title(k, '東京', '臺北'))) === J(['東京對臺北宣戰', '臺北接受通牒', '東京撤回要求', '兩國各退一步，戰雲消散']));
[0, 1, 2].forEach(age => ['日', '東京', '普魯士', '奧匈帝國', '奧斯曼帝國', '荷屬東印度群島國', 'Japan'].forEach(n => { const h = P.letter({ id: 'p1', age, y: 1900, A: { id: 'red', n }, D: one('blue'), want: '付 £6' }); ok(`給臺北的信（${n}）`, h.includes('臺北') && h.includes('不答應') && h.includes('np-seal') && !/undefined|NaN/.test(h)); }));
/* 守方的信不能碰到攻方的祕密決定 */
const src = fs.readFileSync(SITE + 'js/play.js', 'utf8'), call = src.match(/S\.press\.letter\(\{[^}]*\}\)/); ok('信裡不能有攻方的祕密決定', call && !/\.pa\b/.test(call[0]));
done('號外和最後通牒（4 種結果 × 3 個時代、不宣而戰、舊戰局）', bad);
