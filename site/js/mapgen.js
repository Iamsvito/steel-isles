/* 鋼鐵列島：地圖工坊。依你手上的板塊數量產生地圖，並檢查擺不擺得出來。 */
(function (root) {
'use strict';
const S = root.SIL, { BOXES, rng, shuffle } = S;
/* 板塊代號 */
const TILES = {
  s: { k: 'sea', n: '海' }, f: { k: 'field', n: '麥田', g: 'grain' }, w: { k: 'forest', n: '森林', g: 'wood' },
  p: { k: 'pasture', n: '牧場', g: 'wool' }, h: { k: 'hill', n: '丘陵', g: 'brick' }, m: { k: 'mount', n: '山脈', g: 'ore' },
  d: { k: 'desert', n: '沙漠' }, g: { k: 'gold', n: '金礦' },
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
  if (String(pid).startsWith('r-') && S.geo) return S.geo.theatre(pid, players, seed, boxes || ['base', 'sf', 'tda']) || gen('old', players, seed, boxes);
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
  const prod = cells.map((c, k) => k).filter(k => !'sdx'.includes(cells[k].t)), T = shuffle(tokens(boxes, prod.length), r);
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
  const cand = []; L.forEach(a => { if (map.c[a.k].t !== 's') return; a.nb.forEach(j => { if (map.c[j].t !== 's' && map.c[j].t !== null && !isOff(map.c[j])) cand.push([a.k, j]); }); });
  /* 主場各保證一個，其餘拉開距離 */
  const far = (a, b) => Math.hypot(L[a].x - L[b].x, (L[a].y - L[b].y) * .87), pick = c => { out.push({ k: c[0], d: c[1], t: types[out.length] }); };
  ['0', '1', '2', '3'].forEach(h => { const l = shuffle(cand.filter(c => map.c[c[1]].h === h && !out.some(o => far(o.k, c[0]) < 1.4)), r); if (l.length) pick(l[0]); });
  shuffle(cand, r).forEach(c => { if (out.length < types.length && !out.some(o => far(o.k, c[0]) < 1.9)) pick(c); });
  return out;
}

/* 用掉幾片、夠不夠 */
function audit(map, boxes) {
  const st = stock(boxes), use = { sea: 0 }, num = {}; Object.values(TILES).forEach(t => { use[t.k] = 0; });
  map.c.forEach(c => { if (TILES[c.t]) use[TILES[c.t].k]++; if (c.n) num[c.n] = (num[c.n] || 0) + 1; });
  const rows = Object.values(TILES).map(t => ({ k: t.k, n: t.n, use: use[t.k], has: st[t.k] }));
  const nums = Object.keys(PIP).map(k => ({ k: +k, use: num[k] || 0, has: st.num[k] || 0 }));
  return { rows, nums, ok: rows.every(x => x.use <= x.has || x.k === 'sea') && nums.every(x => x.use <= x.has) };
}
/* 交叉點與建議首都 */
function corners(L) {
  const v = {}; L.forEach(c => { const cx = c.x * 2, cy = c.y * 3; [[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1]].forEach(([dx, dy]) => { const k = (cx + dx) + ',' + (cy + dy); (v[k] = v[k] || { x: (cx + dx) / 2, y: (cy + dy) / 3, c: [] }).c.push(c.k); }); });
  return Object.values(v);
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
  if (!m.nm && !m.geo) return o.join('~'); o[0] = '2'; const g = m.geo, seen = {};
  o.push(g ? [g.lon, g.lat, g.w, g.a || 1, g.rot || 0].join('_') : '', (m.nm || []).map((x, i) => { const n = tidy(x); if (!n) return ''; if (seen[n] != null) return '=' + seen[n].toString(36); seen[n] = i; return n; }).join('.')); return o.join('~');
}
function decode(str) {
  try {
    const a = String(str).trim().split('~'); if (a[0] !== '1' && a[0] !== '2') return null;
    const rows = a[2].split('.').map(Number); if (!rows.length || rows.length > 15 || rows.some(x => !(x > 0 && x < 17))) return null;
    const n = rows.reduce((x, y) => x + y, 0); if (n > 150 || a[3].length !== n * 2) return null;
    const c = []; for (let i = 0; i < n; i++) { const t = a[3][i * 2], v = parseInt(a[3][i * 2 + 1], 16) || 0; c.push({ t: TILES[t] || t === OFF ? t : null, n: PIP[v] ? v : 0, h: /[0-3n]/.test((a[4] || '')[i] || '') ? a[4][i] : null, g: Math.min(9, +((a[5] || '')[i]) || 0) }); }
    const p = (a[6] || '').split('_').filter(Boolean).map(x => { const y = x.split('.'); return { k: +y[0], d: +y[1], t: y[2] }; }).filter(x => c[x.k] && c[x.d] && (x.t === 'any' || S.G[x.t])), m = { n: a[1].slice(0, 16), rows, c, p };
    if (a[0] === '2') { const g = (a[7] || '').split('_').map(Number); if (g.length === 5 && g.every(Number.isFinite) && g[2] > .01 && g[2] < 60 && Math.abs(g[1]) < 85 && g[3] > .3 && g[3] <= 1) m.geo = { lon: g[0], lat: g[1], w: g[2], a: g[3], rot: g[4] };
      const l = (a[8] || '').split('.'), w = l.map(x => x[0] === '=' ? '' : tidy(x)); m.nm = c.map((_, i) => l[i] && l[i][0] === '=' ? w[parseInt(l[i].slice(1), 36)] || '' : w[i] || ''); }
    return m;
  } catch (e) { return null; }
}
const blank = sh => { const rows = (SHAPES[sh] || SHAPES.m).r; return { n: '自訂', rows, c: rows.flatMap(n => Array.from({ length: n }, () => ({ t: null, n: 0, h: null, g: 0 }))), p: [] }; };
/* 自訂地圖：把空格填滿、補數字和港口 */
function fill(map, seed, boxes) {
  const r = rng(seed), L = layout(map.rows), st = stock(boxes), left = {}; LAND5.forEach(t => { left[t] = st[TILES[t].k]; }); map.c.forEach(c => { if (c.t && left[c.t] != null) left[c.t]--; });
  shuffle(map.c.map((c, k) => k).filter(k => !map.c[k].t), r).forEach(k => { const near = L[k].nb.map(j => map.c[j].t); const o = shuffle(LAND5, r).filter(t => left[t] > 0).sort((a, b) => (near.includes(a) - near.includes(b)) || left[b] - left[a]); map.c[k].t = o[0] || 's'; if (o[0]) left[o[0]]--; });
  map.c.forEach(c => { if ('sd'.includes(c.t)) c.n = 0; });
  number(map.c, L, r, boxes); map.p = ports(map, L, r); return map;
}
/* 逐排唸出來，一個人唸、其他人擺 */
function readout(map) { const L = layout(map.rows), nm = map.nm; return map.rows.map((n, r) => ({ r: String.fromCharCode(65 + r), l: L.filter(c => c.r === r).map(c => { const x = map.c[c.k], land = x.t && x.t !== 's' && x.t !== OFF; return (land && nm && nm[c.k] ? nm[c.k] + ' ' : '') + (x.t === OFF ? '界外' : x.t ? TILES[x.t].n : '空') + (x.n ? ' ' + x.n : '') + (x.g ? `（守軍 ${x.g}）` : ''); }) })); }

Object.assign(S, { TILES, LAND5, PIP, PRESETS, SHAPES, layout, coord, stock, gen, audit, corners, starts, encode, decode, blank, fill, readout, mapPorts: ports, numberMap: number });
})(typeof window !== 'undefined' ? window : globalThis);
