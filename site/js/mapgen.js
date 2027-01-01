/* 鋼鐵列島：地圖工坊。依你手上的板塊數量產生地圖，並檢查擺不擺得出來。 */
(function (root) {
'use strict';
const S = root.SIL, { BOXES, rng, shuffle } = S;
/* 板塊代號 */
const TILES = {
  s: { k: 'sea', n: '海' }, f: { k: 'field', n: '麥田', g: 'grain' }, w: { k: 'forest', n: '森林', g: 'wood' },
  p: { k: 'pasture', n: '牧場', g: 'wool' }, h: { k: 'hill', n: '丘陵', g: 'brick' }, m: { k: 'mount', n: '山脈', g: 'ore' },
  d: { k: 'desert', n: '沙漠' }, g: { k: 'gold', n: '金礦' },
  /* 沼澤只印在「商人與野蠻人」的兩條河流板塊上，不產出 */
  b: { k: 'swamp', n: '沼澤' },
};
/* 界外：真實地圖裡超出配件數量、不放板塊的陸地 */
const OFF = 'x', isOff = c => c.t === OFF;
const LAND5 = ['f', 'w', 'p', 'h', 'm'];
const PIP = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

/* 遮罩：~ 海  . 陸地  a-d 四個主場  ^ 山脈  * 沙漠  $ 金礦  % 有守軍的金礦  & 有守軍的沙漠 */
const PRESETS = [
  { id: 'isle', n: '小島', d: '只用本體。19 格，適合第一次玩或 2 到 3 人。首都照卡坦規則輪流放。', box: ['base'], m: ['. . .', '. . . .', '. . * . .', '. . . .', '. . .'] },
  { id: 'old', n: '舊大陸', d: '四國擠在一塊大陸上，中央有金礦和兩塊未來的油田。最容易打起來。', box: ['base', 'sf'], m: ['a a ~ b', 'a . ~ b b', '~ a . ^ b ~', '~ . * % * . ~', '~ c ^ . d ~', 'c c ~ . d', 'c ~ d d'] },
  { id: 'inner', n: '內海', d: '一圈陸地圍著內海。鐵路繞遠路，船隊抄近路。', box: ['base', 'sf'], m: ['a a b b', 'a . ^ . b', 'a ~ ~ ~ ~ b', '$ * ~ ~ ~ * $', 'c ~ ~ ~ ~ d', 'c . ^ . d', 'c c d d'] },
  { id: 'strait', n: '兩岸', d: '東西兩塊大陸隔海相望，海峽中間有一座油島。適合 2 對 2。', box: ['base', 'sf'], m: ['a ~ ~ b', 'a a ~ b b', '. a ~ ~ b .', '. ^ ~ & ~ ^ .', '. c ~ ~ d .', 'c c ~ d d', 'c ~ ~ d'] },
  { id: 'arch', n: '群島航線', d: '每國一座島，中央是有守軍的金礦。海軍決定一切。', box: ['base', 'sf'], m: ['a a ~ b', 'a ~ ~ b b', 'a ~ . ~ ~ b', '~ ~ % * % ~ ~', 'c ~ ~ . ~ d', 'c c ~ ~ d', 'c ~ d d'] },
  { id: 'wall', n: '鐵幕', d: '整張桌子都是陸地，中央一道山脈。沒有海，純陸戰。', box: ['base', 'sf', 'tda'], m: ['a a a ^ b b b', 'a a . . . . b b', '. . ^ & ^ . .', 'c c . . . . d d', 'c c c ^ d d d'] },
  { id: 'world', n: '世界島', d: '61 格，全部板塊上桌。四國各據一角，搶中央大陸和兩座油島。', box: ['base', 'sf', 'tda'], m: ['a a ~ b b', 'a a ~ ~ b b', 'a ~ ~ % ~ ~ b', '~ ~ . . . . ~ ~', '& ~ . ^ * ^ . ~ &', '~ ~ . . . . ~ ~', 'c ~ ~ % ~ ~ d', 'c c ~ ~ d d', 'c c ~ d d'] },
];
const SHAPES = { s: { n: '小（19 格）', r: [3,4,5,4,3] }, m: { n: '中（37 格）', r: [4,5,6,7,6,5,4] }, w: { n: '長桌（37 格）', r: [7,8,7,8,7] }, l: { n: '大（61 格）', r: [5,6,7,8,9,8,7,6,5] } };

function layout(rows) {
  const max = Math.max(...rows), c = [];
  rows.forEach((n, r) => { const off = (max - n) / 2; for (let i = 0; i < n; i++) c.push({ r, i, x: off + i, y: r }); });
  c.forEach((a, k) => { a.k = k; a.nb = []; });
  c.forEach(a => c.forEach(b => { if (a !== b && ((a.r === b.r && Math.abs(a.x - b.x) === 1) || (Math.abs(a.r - b.r) === 1 && Math.abs(a.x - b.x) === .5))) a.nb.push(b.k); }));
  return c;
}
/* ---------- 河 ----------
   m.rv = [{ n 河名, p: [格, 格, …] 上游到下游, a 從圖外哪一邊流進來, b 往圖外哪一邊流出去, z 流出去就是海, pc 實體板塊 }]
   p 的最後一格是海就是出海口，是別條河的格子就是匯流。河從格子中間流過，穿過的邊線要蓋橋。 */
const PIECE = [['長河', 'mhpb'], ['短河', 'mhb']];
const DIR = [[1, 0], [.5, -1], [-.5, -1], [-1, 0], [-.5, 1], [.5, 1]];
const sideOf = (L, k, j) => DIR.findIndex(d => Math.abs(L[k].x + d[0] - L[j].x) < .01 && L[k].y + d[1] === L[j].y);
const at = (L, k, d) => L[k].nb.find(j => sideOf(L, k, j) === d);
/* 每一格裡的河段：[{ r 第幾條, i 從哪邊進, o 往哪邊出, e 在這裡結束 }] */
function flow(m, L) {
  L = L || layout(m.rows); const R = {}; (m.rv || []).forEach((v, r) => v.p.forEach((k, i) => { if (!m.c[k] || m.c[k].t === 's') return; const u = v.p[i - 1], w = v.p[i + 1];
    (R[k] = R[k] || []).push({ r, i: u != null ? sideOf(L, k, u) : v.a != null ? v.a : null, o: w != null ? sideOf(L, k, w) : v.b != null ? v.b : null }); })); return R;
}
/* 河穿過的邊線，也就是橋位 */
const spans = (m, L) => { L = L || layout(m.rows); const o = []; (m.rv || []).forEach((v, r) => v.p.forEach((k, i) => { if (i) o.push({ r, k: v.p[i - 1], j: k }); })); return o; };
/* 出海口在哪條邊：那裡不放港口片，免得和河撞在一起 */
const mouths = m => new Set((m.rv || []).filter(v => m.c[v.p[v.p.length - 1]].t === 's').map(v => v.p[v.p.length - 2] + '>' + v.p[v.p.length - 1]));
/* 河系通不通海：自己流進海，或匯進一條通海的河 */
function toSea(m, r, seen) { const v = m.rv[r], k = v.p[v.p.length - 1]; if (m.c[k].t === 's' || v.z) return true; seen = (seen || []).concat(r); const j = m.rv.findIndex((x, i) => !seen.includes(i) && x.p.includes(k)); return j >= 0 && v.b == null && toSea(m, j, seen); }
/* 一條河合不合理：每一步都要相鄰，除了最後一格都要是陸地。改過地形以後用這個把斷掉的河切開 */
function mend(m, L) {
  L = L || layout(m.rows); const out = [], dry = k => !m.c[k] || !m.c[k].t || m.c[k].t === 's' || m.c[k].t === OFF;
  (m.rv || []).forEach(v => { let q = [], a = v.a; const push = (l, b) => { if (l.some(k => !dry(k)) && (l.length > 1 || b != null)) out.push(Object.assign({ n: v.n, p: l }, a != null ? { a } : {}, b != null ? { b } : {}, b != null && v.z ? { z: 1 } : {}, v.pc ? { pc: 1 } : {})); a = null; };
    v.p.forEach(k => { if (q.length && !L[q[q.length - 1]].nb.includes(k)) { push(q); q = []; } if (dry(k)) { if (q.length && m.c[k] && m.c[k].t === 's') q.push(k); push(q); q = []; } else if (!q.includes(k)) q.push(k); }); if (q.length) push(q, v.b); });
  /* 河流板塊是固定的形狀和地形，對不上就當一般的河，用紙條標 */
  out.forEach(v => { if (v.pc && !(PIECE.some(x => x[1] === v.p.map(k => m.c[k].t).join('').replace('s', '')) && v.p.every((k, i) => !i || sideOf(L, v.p[i - 1], k) === sideOf(L, v.p[0], v.p[1])))) delete v.pc; });
  /* 匯流的地方被切掉以後，剩一格的支流不留 */
  m.rv = out.slice(0, 20); if (!m.rv.length) delete m.rv; return m;
}
/* 用一句話說這條河怎麼流：從蘇黎世流過科隆，在北海出海 */
const SIDE = ['右', '右上', '左上', '左', '左下', '右下'];
function course(m, r) {
  const v = m.rv[r], L = layout(m.rows), nm = k => (m.nm && m.nm[k]) || coord(L[k]), p = v.p.slice(), z = p[p.length - 1]; let end;
  if (m.c[z].t === 's') { p.pop(); end = `在${nm(z)}出海`; }
  else { const j = v.b == null ? m.rv.findIndex((x, i) => i !== r && x.p.includes(z) && x.p.indexOf(z) < x.p.length - 1) : -1; if (j >= 0) { p.pop(); end = `在${nm(z)}匯入${m.rv[j].n || '另一條河'}`; } else if (v.b == null) { if (p.length > 1) p.pop(); end = `到${nm(z)}為止`; } else end = v.z ? `從${SIDE[v.b]}邊出海` : `往${SIDE[v.b]}流出圖外`; }
  const n = p.map(nm); return ((v.a != null ? `從${SIDE[v.a]}邊流進${n.join('、')}` : n.length > 1 ? `從${n[0]}流過${n.slice(1).join('、')}` : n.length ? `流過${n[0]}` : '') + '，' + end).replace(/([\u4e00-\u9fff])([A-O]\d)/g, '$1 $2').replace(/([A-O]\d+)([\u4e00-\u9fff])/g, '$1 $2');
}
/* 一格被河切成幾岸：從每條有河的邊線切開，同一段的鄰格算同一岸 */
function banks(m, k, L) {
  L = L || layout(m.rows); const F = flow(m, L)[k]; if (!F) return []; const wet = new Set(F.flatMap(x => [x.i, x.o]).filter(d => d != null)), out = []; if (!wet.size) return out;
  const d0 = [...wet][0]; let g = []; for (let i = 1; i <= 6; i++) { const d = (d0 + i) % 6; if (wet.has(d)) { if (g.length) out.push(g); g = []; } else { const j = at(L, k, d); if (j != null) g.push(j); } }
  return out;
}
/* 船能到哪：順流最多 3 格，逆流最多 2 格，匯流的河可以接著走。stop(格) 說那一格擋住了沒 */
function sail(m, k, stop) {
  const dry = j => m.c[j].t !== 's' && m.c[j].t !== OFF && !(stop && stop(j)), down = [], up = []; let c = k;
  for (let i = 0; i < 3; i++) { let n = null; (m.rv || []).forEach(v => { const x = v.p.indexOf(c); if (n == null && x >= 0 && x < v.p.length - 1) n = v.p[x + 1]; }); if (n == null || !dry(n)) break; down.push(n); c = n; }
  let edge = [k]; for (let i = 0; i < 2; i++) { const nx = []; edge.forEach(e => (m.rv || []).forEach(v => { const x = v.p.indexOf(e); if (x > 0 && dry(v.p[x - 1]) && !up.includes(v.p[x - 1])) { nx.push(v.p[x - 1]); up.push(v.p[x - 1]); } })); edge = nx; }
  return { down, up };
}
/* 自由拼圖的河。盒子裡有兩條：長的是山脈、丘陵、牧場、沼澤，短的是山脈、丘陵、沼澤，都是直的。
   找得到一整排能換的陸地、盡頭又靠海，就用實體板塊；放不下就讓河從山上沿著地塊流到海，用紙條標 */
const BROOK = ['青河', '白河', '沙河', '玉河'];
function streams(map, seed, tiles) {
  const r = rng((seed ^ 0x5bd1e995) >>> 0), L = layout(map.rows), c = map.c, inland = !c.some(x => x.t === 's'), open = map.n === '鐵幕' ? {} : { z: 1 }, ok = k => c[k].t && !'sxgdb'.includes(c[k].t), used = new Set(); map.rv = [];
  const mouth = (k, d) => { const j = at(L, k, d); return j == null ? (inland ? { b: d } : null) : c[j].t === 's' && !(map.p || []).some(q => q.k === j && q.d === k) ? { j } : null; };   // 有港口片的邊線不當出海口
  if (tiles) PIECE.forEach(([n, ts]) => { const l = []; c.forEach((_, k0) => { for (let d = 0; d < 6; d++) { const p = [k0]; while (p.length < ts.length) { const j = at(L, p[p.length - 1], d); if (j == null) break; p.push(j); } if (p.length < ts.length || p.some(k => !ok(k) || c[k].g || c[k].h != null || used.has(k) || L[k].nb.some(j => used.has(j)))) continue; const m = mouth(p[p.length - 1], d); if (m) l.push([p, m]); } });
    if (!l.length) return; const [p, m] = l[Math.floor(r() * l.length)]; p.forEach((k, i) => { c[k].t = ts[i]; if (ts[i] === 'b') c[k].n = 0; used.add(k); }); map.rv.push(Object.assign({ n, p: m.j != null ? p.concat(m.j) : p, pc: 1 }, m.b != null ? { b: m.b, ...open } : {})); });
  if (!map.rv.length) { const land = c.filter(x => x.t && !'sx'.includes(x.t)).length, want = Math.max(1, Math.min(4, Math.round(land / 11)));
    const src = shuffle(c.map((_, k) => k).filter(k => ok(k) && 'mh'.includes(c[k].t)), r).sort((a, b) => (c[b].t === 'm') - (c[a].t === 'm'));
    for (const s of src) { if (map.rv.length >= want) break; if (used.has(s)) continue;
      /* 由近到遠找出海的路，長度 2 到 4 格 */
      const best = []; const walk = p => { const k = p[p.length - 1]; if (p.length > 1) for (let d = 0; d < 6; d++) { const m = mouth(k, d); if (m) best.push([p, m]); } if (p.length < 4) shuffle(L[k].nb, r).forEach(j => { if (ok(j) && !p.includes(j) && !used.has(j) && !p.slice(0, -1).some(q => L[q].nb.includes(j))) walk(p.concat(j)); }); };
      walk([s]); if (!best.length) continue; const long = best.filter(x => x[0].length > 2), pool = long.length ? long : best, [p, m] = pool[Math.floor(r() * pool.length)];
      p.forEach(k => { used.add(k); L[k].nb.forEach(j => used.add(j)); }); map.rv.push(Object.assign({ n: BROOK[map.rv.length], p: m.j != null ? p.concat(m.j) : p }, m.b != null ? { b: m.b, ...open } : {})); } }
  if (!map.rv.length) delete map.rv; return map;
}
/* 藍紙條要幾條：每一格從數字片到每一條有河的邊線各一條，實體板塊不用 */
const strips = m => { const R = flow(m); return Object.keys(R).reduce((t, k) => t + new Set(R[k].filter(x => !m.rv[x.r].pc).flatMap(x => [x.i, x.o]).filter(d => d != null)).size, 0); };

/* 座標：列用字母，格用數字，像 C4 */
const coord = c => String.fromCharCode(65 + c.r) + (c.i + 1);

function stock(boxes) {
  const o = { sea: 0, num: {} };
  Object.values(TILES).forEach(t => { if (t.k !== 'sea') o[t.k] = 0; });
  boxes.forEach(b => { const B = BOXES[b]; if (!B) return; for (const k in B.land) o[k] += B.land[k]; o.sea += B.sea; for (const k in B.num) o.num[k] = (o.num[k] || 0) + B.num[k]; });
  return o;
}
function tokens(boxes, n) {
  const pri = [8, 6, 5, 9, 4, 10, 3, 11, 2, 12], out = [];
  for (const b of boxes) { const l = []; const N = { ...BOXES[b].num }; for (;;) { let any = 0; for (const k of pri) if (N[k] > 0) { l.push(k); N[k]--; any = 1; } if (!any) break; }
    for (const k of l) { if (out.length < n) out.push(k); } }
  return out;
}
const SEAT = { 2: { a: 0, d: 1 }, 3: { a: 0, b: 1, d: 2 }, 4: { a: 0, b: 1, c: 2, d: 3 } };

/* map = { rows, c: [{ t, n, h, g }], p: [{ k, d, t }] };t 板塊、n 數字、h 主場、g 守軍 */
function gen(pid, players, seed, boxes) {
  if (String(pid).startsWith('r-') && S.geo) return S.geo.theatre(pid, players, seed, boxes || ['base', 'sf', 'tda', 'tb']) || gen('old', players, seed, boxes);
  const P = PRESETS.find(p => p.id === pid) || PRESETS[1], r = rng(seed), rows = P.m.map(x => x.split(' ').length), L = layout(rows), M = P.m.join(' ').split(' ');
  boxes = boxes || P.box; const st = stock(boxes), seat = SEAT[players] || SEAT[4];
  const cells = M.map(ch => { const o = { t: null, n: 0, h: null, g: 0 };
    if (ch === '~') o.t = 's'; if (ch === '^') o.t = 'm'; if (ch === '*' || ch === '&') o.t = 'd'; if (ch === '$' || ch === '%') o.t = 'g';
    if (ch === '%' || ch === '&') o.g = 2; if ('abcd'.includes(ch)) o.h = ch; return o; });
  const left = {}; LAND5.forEach(t => { left[t] = st[TILES[t].k]; }); cells.forEach(c => { if (c.t && left[c.t] != null) left[c.t]--; });
  /* 主場先分，盡量每種原料都有 */
  const take = ban => { const o = shuffle(LAND5, r).filter(t => left[t] > 0).sort((a, b) => (ban.includes(a) - ban.includes(b)) || left[b] - left[a]); const t = o[0] || 'f'; left[t]--; return t; };
  ['a', 'b', 'c', 'd'].forEach(h => { const used = []; cells.forEach(c => { if (c.h === h) { c.t = take(used); used.push(c.t); } }); });
  shuffle(cells.filter(c => !c.t), r).forEach(c => { const k = cells.indexOf(c); c.t = take(L[k].nb.map(j => cells[j].t)); });
  number(cells, L, r, boxes);
  /* 沒人坐的主場變中立國 */
  ['a', 'b', 'c', 'd'].forEach(h => { const own = cells.filter(c => c.h === h); if (!own.length) return; if (seat[h] == null) { own.sort((a, b) => (PIP[b.n] || 0) - (PIP[a.n] || 0)).slice(0, 2).forEach(c => { c.g = 2; }); own.forEach(c => { c.h = 'n'; }); } else own.forEach(c => { c.h = String(seat[h]); }); });
  const map = { id: P.id, n: P.n, rows, c: cells, p: [] };
  map.p = P.id === 'isle' ? [] : ports(map, L, r);
  return map;
}
/* 發數字：紅字不相鄰、同號不相鄰、各主場點數接近 */
function number(cells, L, r, boxes) {
  const prod = cells.map((c, k) => k).filter(k => !'sdxb'.includes(cells[k].t)), T = shuffle(tokens(boxes, prod.length), r);
  prod.forEach((k, i) => { cells[k].n = T[i] || 0; });
  const homes = {}; prod.forEach(k => { const h = cells[k].h; if (h) (homes[h] = homes[h] || []).push(k); });
  const cost = () => { let x = 0;
    prod.forEach(k => { const n = cells[k].n; L[k].nb.forEach(j => { if (j < k) return; const m = cells[j].n; if (!n || !m) return; if ((n === 6 || n === 8) && (m === 6 || m === 8)) x += 30; if (n === m) x += 8; if ((n === 2 || n === 12) && (m === 2 || m === 12)) x += 4; }); if (cells[k].t === 'g' && PIP[n] > 4) x += 6; });
    const v = Object.values(homes).map(a => a.reduce((t, k) => t + (PIP[cells[k].n] || 0), 0)); if (v.length) { const a = v.reduce((p, q) => p + q, 0) / v.length; v.forEach(q => { x += (q - a) ** 2 * 3; }); Object.values(homes).forEach(h => { const w = h.reduce((t, k) => t + (PIP[cells[k].n] || 0), 0) / h.length; if (w < 3.2) x += 10; }); }
    const by = {}; prod.forEach(k => { const t = cells[k].t; (by[t] = by[t] || []).push(PIP[cells[k].n] || 0); }); LAND5.forEach(t => { const a = by[t]; if (a) { const m = a.reduce((p, q) => p + q, 0) / a.length; x += (m - 3.2) ** 2 * 4; } });
    return x; };
  let now = cost();
  for (let i = 0; i < 2600 && now > .5; i++) { const a = prod[Math.floor(r() * prod.length)], b = prod[Math.floor(r() * prod.length)]; if (cells[a].n === cells[b].n) continue; [cells[a].n, cells[b].n] = [cells[b].n, cells[a].n]; const c = cost(); if (c <= now) now = c; else [cells[a].n, cells[b].n] = [cells[b].n, cells[a].n]; }
}
function ports(map, L, r) {
  const types = shuffle(['any', 'any', 'any', 'any', 'wood', 'brick', 'wool', 'grain', 'ore'], r), out = [];
  const cand = [], mouth = mouths(map); L.forEach(a => { if (map.c[a.k].t !== 's') return; a.nb.forEach(j => { if (map.c[j].t !== 's' && map.c[j].t !== null && !isOff(map.c[j]) && !mouth.has(j + '>' + a.k)) cand.push([a.k, j]); }); });
  /* 主場各保證一個，其餘拉開距離 */
  const far = (a, b) => Math.hypot(L[a].x - L[b].x, (L[a].y - L[b].y) * .87), pick = c => { out.push({ k: c[0], d: c[1], t: types[out.length] }); };
  ['0', '1', '2', '3'].forEach(h => { const l = shuffle(cand.filter(c => map.c[c[1]].h === h && !out.some(o => far(o.k, c[0]) < 1.4)), r); if (l.length) pick(l[0]); });
  shuffle(cand, r).forEach(c => { if (out.length < types.length && !out.some(o => far(o.k, c[0]) < 1.9)) pick(c); });
  return out;
}

/* 用掉幾片、夠不夠 */
function audit(map, boxes) {
  const st = stock(boxes), use = { sea: 0 }, num = {}; Object.values(TILES).forEach(t => { use[t.k] = 0; });
  const pc = {}; (map.rv || []).forEach(v => { if (v.pc) v.p.forEach(k => { pc[k] = 1; }); });   // 河流板塊自己帶地形，不佔一般板塊
  map.c.forEach((c, k) => { if (TILES[c.t] && !pc[k]) use[TILES[c.t].k]++; if (c.n) num[c.n] = (num[c.n] || 0) + 1; });
  const rows = Object.values(TILES).filter(t => t.k !== 'swamp' || use.swamp).map(t => ({ k: t.k, n: t.n, use: use[t.k], has: st[t.k] }));
  PIECE.forEach(([n, ts]) => { const l = (map.rv || []).filter(v => v.pc && v.p.filter(k => map.c[k].t !== 's').length === ts.length).length; if (l) rows.push({ k: 'river', n: `河流板塊（${n[0]}）`, use: l, has: boxes.includes('tb') ? 1 : 0 }); });
  const nums = Object.keys(PIP).map(k => ({ k: +k, use: num[k] || 0, has: st.num[k] || 0 }));
  return { rows, nums, ok: rows.every(x => x.use <= x.has || x.k === 'sea') && nums.every(x => x.use <= x.has) };
}
/* 交叉點與建議首都 */
function corners(L) {
  const v = {}; L.forEach(c => { const cx = c.x * 2, cy = c.y * 3; [[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1]].forEach(([dx, dy]) => { const k = (cx + dx) + ',' + (cy + dy); (v[k] = v[k] || { x: (cx + dx) / 2, y: (cy + dy) / 3, c: [] }).c.push(c.k); }); });
  return Object.values(v);
}
/* 城鎮放在交叉點上。編號只跟地圖的形狀有關，所以可以寫進動作裡；nb 是隔一段路的交叉點 */
function cross(rows) {
  const V = corners(layout(rows)), near = (a, b) => Math.abs(a - b) < .01;
  V.forEach((a, i) => { a.i = i; a.nb = []; }); V.forEach(a => V.forEach(b => { const x = Math.abs(a.x - b.x), y = Math.abs(a.y - b.y); if (near(x, 0) && near(y, 2 / 3) || near(x, .5) && near(y, 1 / 3)) a.nb.push(b.i); })); return V;
}
function starts(map, players) {
  const L = layout(map.rows), V = corners(L), out = [], has = map.c.some(c => c.h && c.h !== 'n');
  const val = v => { const c = v.c.map(k => map.c[k]).filter(c => c.n), t = new Set(c.map(x => x.t)); return c.reduce((a, x) => a + (PIP[x.n] || 0), 0) + t.size * .8 + (t.has('m') ? .6 : 0) + (t.has('f') ? .6 : 0); };
  const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * .87);
  for (let p = 0; p < players; p++) {
    let l = V.filter(v => !has || v.c.some(k => map.c[k].h === String(p))); if (has) { const m = Math.max(...l.map(v => v.c.filter(k => map.c[k].h === String(p)).length)); l = l.filter(v => v.c.filter(k => map.c[k].h === String(p)).length >= Math.min(2, m)); }
    l = l.filter(v => !out.some(o => dist(o, v) < (has ? 1 : 1.9))).sort((a, b) => val(b) - val(a));
    if (l[0]) out.push({ x: l[0].x, y: l[0].y, c: l[0].c, pip: l[0].c.reduce((a, k) => a + (PIP[map.c[k].n] || 0), 0), at: l[0].c.map(k => coord(L[k])).join('、') });
  }
  return out;
}
/* 分享碼。第 2 版多了真實地圖的投影和地名，重複的地名用 = 加編號指回去 */
const N36 = n => n ? n.toString(16) : '-', tidy = n => String(n || '').replace(/[~.!=|<>&"']/g, '').slice(0, 8);
function encode(m) {
  const o = ['1', (m.n || '自訂').replace(/[~!]/g, ''), m.rows.join('.'), m.c.map(c => (c.t || '_') + N36(c.n)).join(''), m.c.map(c => c.h || '-').join(''), m.c.map(c => c.g || 0).join(''), m.p.map(p => [p.k, p.d, p.t].join('.')).join('_')];
  const rv = (m.rv || []).map(v => tidy(v.n).replace(/_/g, '') + '.' + (v.pc ? '*' : '') + (v.a != null ? 'ABCDEF'[v.a] : '') + v.p.map(k => k.toString(36)).join('-') + (v.b != null ? 'ABCDEFGHIJKL'[v.b + (v.z ? 6 : 0)] : '')).join('_');
  if (!m.nm && !m.geo && !rv) return o.join('~'); o[0] = '2'; const g = m.geo, seen = {};
  o.push(g ? [g.lon, g.lat, g.w, g.a || 1, g.rot || 0].join('_') : '', (m.nm || []).map((x, i) => { const n = tidy(x); if (!n) return ''; if (seen[n] != null) return '=' + seen[n].toString(36); seen[n] = i; return n; }).join('.')); if (rv) o.push(rv); return o.join('~');
}
function decode(str) {
  try {
    const a = String(str).trim().split('~'); if (a[0] !== '1' && a[0] !== '2') return null;
    const rows = a[2].split('.').map(Number); if (!rows.length || rows.length > 15 || rows.some(x => !(x > 0 && x < 17))) return null;
    const n = rows.reduce((x, y) => x + y, 0); if (n > 150 || a[3].length !== n * 2) return null;
    const c = []; for (let i = 0; i < n; i++) { const t = a[3][i * 2], v = parseInt(a[3][i * 2 + 1], 16) || 0; c.push({ t: TILES[t] || t === OFF ? t : null, n: PIP[v] ? v : 0, h: /[0-3n]/.test((a[4] || '')[i] || '') ? a[4][i] : null, g: Math.min(9, +((a[5] || '')[i]) || 0) }); }
    const p = (a[6] || '').split('_').filter(Boolean).map(x => { const y = x.split('.'); return { k: +y[0], d: +y[1], t: y[2] }; }).filter(x => c[x.k] && c[x.d] && (x.t === 'any' || S.G[x.t])), m = { n: a[1].slice(0, 16), rows, c, p };
    if (a[0] === '2') { const g = (a[7] || '').split('_').map(Number); if (g.length === 5 && g.every(Number.isFinite) && g[2] > .01 && g[2] < 60 && Math.abs(g[1]) < 85 && g[3] > .3 && g[3] <= 1) m.geo = { lon: g[0], lat: g[1], w: g[2], a: g[3], rot: g[4] };
      const l = (a[8] || '').split('.'), w = l.map(x => x[0] === '=' ? '' : tidy(x)); m.nm = c.map((_, i) => l[i] && l[i][0] === '=' ? w[parseInt(l[i].slice(1), 36)] || '' : w[i] || ''); if (!m.geo && !m.nm.some(Boolean)) delete m.nm;
      if (a[9]) { m.rv = a[9].split('_').slice(0, 20).map(x => { const q = /^([^.]*)\.(\*?)([A-F]?)([0-9a-z-]+)([A-L]?)$/.exec(x), z = q && 'ABCDEFGHIJKL'.indexOf(q[5] || '?'); return q && Object.assign({ n: tidy(q[1]), p: q[4].split('-').map(y => parseInt(y, 36)) }, q[2] ? { pc: 1 } : {}, q[3] ? { a: 'ABCDEF'.indexOf(q[3]) } : {}, q[5] ? { b: z % 6 } : {}, q[5] && z > 5 ? { z: 1 } : {}); }).filter(v => v && v.p.length < 40 && v.p.every(k => c[k])); mend(m); } }
    return m;
  } catch (e) { return null; }
}
const blank = sh => { const rows = (SHAPES[sh] || SHAPES.m).r; return { n: '自訂', rows, c: rows.flatMap(n => Array.from({ length: n }, () => ({ t: null, n: 0, h: null, g: 0 }))), p: [] }; };
/* 自訂地圖：把空格填滿、補數字和港口 */
function fill(map, seed, boxes) {
  const r = rng(seed), L = layout(map.rows), st = stock(boxes), left = {}; LAND5.forEach(t => { left[t] = st[TILES[t].k]; }); map.c.forEach(c => { if (c.t && left[c.t] != null) left[c.t]--; });
  shuffle(map.c.map((c, k) => k).filter(k => !map.c[k].t), r).forEach(k => { const near = L[k].nb.map(j => map.c[j].t); const o = shuffle(LAND5, r).filter(t => left[t] > 0).sort((a, b) => (near.includes(a) - near.includes(b)) || left[b] - left[a]); map.c[k].t = o[0] || 's'; if (o[0]) left[o[0]]--; });
  map.c.forEach(c => { if ('sdb'.includes(c.t)) c.n = 0; });
  number(map.c, L, r, boxes); map.p = ports(map, L, r); return map;
}
/* 逐排唸出來，一個人唸、其他人擺 */
function readout(map) { const L = layout(map.rows), nm = map.nm; return map.rows.map((n, r) => ({ r: String.fromCharCode(65 + r), l: L.filter(c => c.r === r).map(c => { const x = map.c[c.k], land = x.t && x.t !== 's' && x.t !== OFF; return (land && nm && nm[c.k] ? nm[c.k] + ' ' : '') + (x.t === OFF ? '界外' : x.t ? TILES[x.t].n : '空') + (x.n ? ' ' + x.n : '') + (x.g ? `（守軍 ${x.g}）` : ''); }) })); }

Object.assign(S, { DIR, edgeOf: sideOf, nextTo: at, flow, spans, toSea, mouths, mend, course, banks, sail, strips, streams, SIDE, PIECE, TILES, LAND5, PIP, PRESETS, SHAPES, layout, coord, stock, gen, audit, corners, cross, starts, encode, decode, blank, fill, readout, mapPorts: ports, numberMap: number });
})(typeof window !== 'undefined' ? window : globalThis);
