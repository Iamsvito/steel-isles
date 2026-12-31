/* 河流：每條河都連得起來、流得出去，河流板塊真的放得下，橋、渡河、河運的算法對 */
const A = require('assert'), { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'world', 'geo', 'theatres'), G = S.geo, ALL = ['base', 'sf', 'tda'], TB = ALL.concat('tb'), bad = []; S.strict = true; G.world();
let maps = 0, rivers = 0;
const look = (tag, m, box) => {
  if (!m.rv) return; maps++; rivers += m.rv.length; const L = S.layout(m.rows), dry = k => m.c[k].t && !'sx'.includes(m.c[k].t), say = t => bad.push(tag + ' ' + t), F = S.flow(m, L);
  m.rv.forEach((v, i) => { const z = v.p[v.p.length - 1], land = v.p.filter(dry);
    v.p.forEach((k, j) => { if (j && !L[v.p[j - 1]].nb.includes(k)) say(v.n + ' 斷掉了'); if (!dry(k) && !(j && j === v.p.length - 1 && m.c[k].t === 's')) say(v.n + ' 流過不是陸地的格子'); });
    [['a', v.a, v.p[0]], ['b', v.b, z]].forEach(([, d, k]) => { if (d == null) return; const j = S.nextTo(L, k, d); if (j != null && m.c[j].t !== 'x') say(v.n + ' 從有板塊的邊流出圖外'); });
    if (new Set(v.p).size !== v.p.length) say(v.n + ' 繞回自己'); if (!S.course(m, i) || /undefined|NaN/.test(S.course(m, i))) say(v.n + ' 說明寫壞了');
    if (v.pc) { const d = S.sideOf(L, v.p[0], v.p[1]); if (!box.includes('tb')) say(v.n + ' 沒有河流板塊卻要用'); if (!['mhb', 'mhpb'].includes(land.map(k => m.c[k].t).join(''))) say(v.n + ' 地形和河流板塊不同'); if (v.p.some((k, j) => j && S.sideOf(L, v.p[j - 1], k) !== d)) say(v.n + ' 不是直的'); if (m.c[z].t !== 's' && S.nextTo(L, z, d) != null) say(v.n + ' 盡頭不是海'); } });
  Object.keys(F).forEach(k => { const wet = new Set(F[k].flatMap(x => [x.i, x.o]).filter(d => d != null)), B = S.banks(m, +k, L), on = [0, 1, 2, 3, 4, 5].filter(d => !wet.has(d)).map(d => S.nextTo(L, +k, d)).filter(j => j != null).sort((a, b) => a - b); if (B.flat().sort((a, b) => a - b).join() !== on.join()) say('第 ' + k + ' 格的兩岸算錯');
    const go = S.sail(m, +k); if (go.down.length > 3 || go.down.concat(go.up).some(j => !F[j])) say('第 ' + k + ' 格的河運走到沒有河的地方'); });
  const mouth = S.mouths(m); m.p.forEach(p => { if (mouth.has(p.d + '>' + p.k)) say('港口片放在出海口上'); });
  const c = S.encode(m), b = S.decode(c); if (!b || S.encode(b) !== c || JSON.stringify(b.rv.map(v => [v.n, v.p, v.a, v.b, v.z, v.pc])) !== JSON.stringify(m.rv.map(v => [v.n, v.p, v.a, v.b, v.z, v.pc]))) say('河存進地圖碼後不一樣');
  if (!S.audit(m, box).ok) say('配件不夠');
};
for (const box of [TB, ALL]) for (const np of [2, 3, 4]) for (let i = 0; i < 12; i++) {
  S.THEATRES.forEach(t => { const m = S.gen(t.id, np, i * 7 + 1, box); if (!m.rv) bad.push(t.n + ' 沒有河'); look(`${t.n} ${np} 國 #${i}`, m, box); });
  S.PRESETS.forEach(p => { const b = p.box.concat(box.includes('tb') ? 'tb' : []), m = S.gen(p.id, np, i * 7 + 1, p.box); S.streams(m, i * 7 + 1, box.includes('tb')); if (!m.rv) bad.push(p.n + ' 畫不出河'); look(`${p.n} ${np} 國 #${i}`, m, b); });
}
/* 盒子裡只有一長一短：每張圖最多各用一片。歐洲兩片都用上，台灣、東亞、西線用短的 */
const tiles = id => S.gen(id, 4, 3, TB).rv.filter(v => v.pc).map(v => v.n + (v.p.length - 1)).join(); [['r-eu', '萊茵河3,多瑙河4'], ['r-tw', '濁水溪3'], ['r-ea', '長江3'], ['r-wf', '默茲河3']].forEach(([id, t]) => { if (tiles(id) !== t) bad.push(id + ' 的河流板塊是 ' + tiles(id)); });
/* 自己框的地方 */
const r = S.rng(77), rows = [5, 6, 7, 8, 9, 8, 7, 6, 5]; let framed = 0;
for (let i = 0; i < 160; i++) { const g = { lon: r() * 360 - 180, lat: r() * 115 - 50, w: .4 * 14 ** r(), rot: i % 3 ? 0 : Math.round(r() * 90 - 45) }; g.a = G.flat(g.w); const m = G.fromFrame(g, i % 2 ? rows : [4, 5, 6, 7, 6, 5, 4], 2 + i % 3, i + 1, ALL); if (m && m.rv) { framed++; look(`框 ${g.lat.toFixed(1)},${g.lon.toFixed(1)}`, m, ALL); } }
if (framed < 40) bad.push('自己框的地方太少有河：' + framed);

/* 規則：渡河、結冰、橋、條約、事件、補河 */
const b0 = { a: 'red', d: 'x', ter: 'plain', dir: 1, A: { l2: 2 }, D: { l1: 1 }, at: null }, game = d => S.fold([{ id: 'a', l: 1, t: 'new', d: Object.assign({ id: 'g', name: 't', len: 'std', seed: 9, nats: ['red', 'blue'].map((id, i) => ({ id, name: '甲乙'[i], trait: 'land' })) }, d) }]);
const code = S.encode(S.gen('r-eu', 2, 4, TB)), wet = game({ map: code, riv: 1 }), none = game({ map: S.encode(Object.assign(S.gen('r-eu', 2, 4, ALL), { rv: undefined })) }), free = game({ riv: 1 }), old = game({});
const adv = (s, on) => S.calc(s, Object.assign({}, b0, { A: { l2: 2, river: on } })).adv;
A.equal(adv(wet, true), adv(wet, false) - 1); A.equal(adv(Object.assign({}, wet, { ev: { id: 'cold' } }), true), adv(wet, false));
const has = (s, id) => S.costs(s, s.N.red).some(c => c.id === id); A(has(wet, 'bridge') && has(free, 'bridge') && !has(none, 'bridge') && !has(old, 'bridge'));
A.equal(S.hasRiver(wet), true); A.equal(S.hasRiver(none), false); A.equal(old.cfg.riv, undefined); A(wet.evq.flat().includes('flood') && wet.evq.flat().includes('rhine')); A(!old.evq.flat().includes('flood') && !none.evq.flat().includes('rhine'));
const tax = s => S.taxOf(s, s.N.red).v, t0 = tax(wet), signed = S.apply(wet, { id: 'b', l: 2, t: 'pact', d: { k: 'river', a: 'red', b: 'blue' } }); A.equal(tax(signed), t0 + 1);
/* 玩到一半補河：旗子和清掉的守軍都要留著；換成別張圖的碼要擋下來 */
const dry = S.decode(code); delete dry.rv; let mid = game({ map: S.encode(dry) }); mid = S.apply(mid, { id: 'b', l: 2, t: 'flag', d: { c: S.mapOf(mid).nm.indexOf('柏林'), n: 'blue' } }); mid.gone[5] = 1; const own = JSON.stringify([mid.own, mid.gone]);
A.equal(S.hasRiver(mid), false); const m2 = S.mapOf(mid), copy = S.decode(mid.map); G.addRivers(copy); mid = S.apply(mid, { id: 'c', l: 3, t: 'riv', d: { code: S.encode(copy) } }); A.equal(S.hasRiver(mid), true); A.equal(JSON.stringify([mid.own, mid.gone]), own); A(m2);
const was = mid.map; mid = S.apply(mid, { id: 'd', l: 4, t: 'riv', d: { code: S.encode(S.gen('r-tw', 2, 1, TB)) } }); A.equal(mid.map, was);
/* 舊地圖的地形和河流板塊對不上時，改用紙條 */
const ol = S.gen('r-tw', 4, 2, ALL); delete ol.rv; G.addRivers(ol); A(ol.rv.length === 5 && !ol.rv.some(v => v.pc));
done(`河流（${maps} 張地圖、${rivers} 條河，自己框的 ${framed} 處）`, bad);
