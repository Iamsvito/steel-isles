/* 鋼鐵列島：棋子。鐵路、橋、航線、部隊、要塞、戰壕都放在地圖上。
   能不能放、走得到哪裡、打起來有誰、退到哪裡、最長的鐵路幾段，都由網站算。
   開局的動作帶 pc 才打開，而且要有地圖。沒有的話，這些還是放在桌上，以前的存檔重播起來完全一樣。
   s.way[邊] = { n 誰的, k rail 鐵路、bridge 橋、ship 航線 }
   s.men[編號] = { n 誰的, k 兵種, c 在哪一格（空軍是 v 在哪座城鎮）, r 這一回合動過 }
   s.dig[格] = 戰壕是誰的；s.sites[交叉點].f = 要塞；s.bag[國] = 免費、還沒放的棋子；s.did[國] = 這回合做了幾次 */
(function (root) {
'use strict';
const S = root.SIL, { by, clamp, UNITS, TAC, TRACKS } = S, { H, say, setStab, setInf, setTens, gain, seize, mine3, firm, dryland, titles } = S.core;
const POW = Object.fromEntries(UNITS.map(u => [u.id, u.v])), LAND = Object.keys(POW), RAIL = ['rail', 'bridge'];
const NAME = { rail: '鐵路', bridge: '橋', ship: '航線', l1: '新兵師', l2: '正規師', l3: '精銳師', arm: '裝甲師', art: '砲兵群', fl: '艦隊', air: '空軍聯隊', fort: '要塞', trench: '戰壕' };
/* 盒子裡有幾個。航線和艦隊用同一種船，橋和戰壕用同一種棋子 */
const MAX = { rail: 15, ship: 15, span: 3, fort: 3, l1: 2, l2: 2, l3: 2, arm: 5, air: 5, art: 1 };
/* 造價表上叫什麼 */
const PAY = { l1: 'inf', fl: 'fleet' };

const on = s => !!(s && s.cfg.pc && S.verts(s)), war = (s, a, b) => { const w = a && b && a !== b && S.enemies(s, a, b); return w && (w.id === 'ww' || w.r < s.round) ? w : null; };
const gone = (s, i) => !!(s.out && s.out[i]), where = (s, c) => S.where(s, c), nm = (s, i) => S.nm(s, i);

/* ---------- 地圖的邊線 ----------
   每條邊有兩個交叉點、一到兩個格子。編號只跟地圖的形狀有關，可以寫進動作裡 */
const pin = (x, y) => Math.round(x * 12) + ',' + Math.round(y * 12);
function grid(s) {
  if (grid.k === s.map && grid.g) return grid.g; const m = S.mapOf(s), L = S.layout(m.rows), V = S.verts(s), E = [], at = {}, side = L.map(() => []), sea = k => m.c[k].t === 's';
  /* 整張圖都沒有海格的自由拼圖，外面就是海（鐵幕除外） */
  const rim = !m.geo && m.n !== '鐵幕' && !m.c.some(c => c.t === 's');
  V.forEach(a => a.nb.forEach(j => { if (j < a.i) return; const b = V[j], h = a.c.filter(k => b.c.includes(k)), e = { i: E.length, a: a.i, b: j, h, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dry: h.filter(k => dryland(m.c[k])).length, wet: h.filter(sea).length + (rim && h.length < 2 ? 1 : 0), riv: 0 }; at[pin(e.x, e.y)] = e.i; E.push(e); }));
  L.forEach((c, k) => S.DIR.forEach((d, q) => { side[k][q] = at[pin(c.x + d[0] / 2, c.y + d[1] / 2)]; }));
  const F = m.rv ? S.flow(m, L) : {}; for (const k in F) F[k].forEach(x => [x.i, x.o].forEach(d => { if (d != null && E[side[k][d]]) E[side[k][d]].riv = 1; }));
  const nb = L.map(c => c.nb.slice()); /* 世界地圖左右相通，船可以繞過去 */
  if (m.geo && m.n === '世界') { const row = {}; L.forEach(c => { (row[c.r] = row[c.r] || []).push(c.k); }); Object.values(row).forEach(l => { const a = l[0], b = l[l.length - 1]; if (sea(a) && sea(b) && !nb[a].includes(b)) { nb[a].push(b); nb[b].push(a); } }); }
  const ev = V.map(() => []); E.forEach(e => { ev[e.a].push(e.i); ev[e.b].push(e.i); });
  grid.k = s.map; grid.g = { m, L, V, E, side, nb, ev, sea, land: k => dryland(m.c[k]) }; return grid.g;
}
const dist = (g, a, b) => { const y = Math.abs(g.L[a].y - g.L[b].y), x = Math.abs(g.L[a].x - g.L[b].x); return Math.round(Math.max(y, x + y / 2)); };
const towns = (s, n) => S.sitesOf(s, n).filter(v => s.sites[v].n === n);   // 自己蓋的，沒有被佔走
const beside = (s, n, c) => S.sitesOf(s, n).some(v => S.verts(s)[v].c.includes(c));

/* ---------- 部隊 ---------- */
const all = (s, n) => Object.keys(s.men).filter(i => s.men[i].n === n), inHex = (s, c) => Object.keys(s.men).filter(i => s.men[i].c === c);
const troops = (s, c, n) => inHex(s, c).filter(i => POW[s.men[i].k] && (!n || s.men[i].n === n)), bodies = (s, c, n) => troops(s, c, n).length;
/* 誰的部隊站在這一格。海格看艦隊 */
const host = (s, c) => { const i = inHex(s, c).find(x => POW[s.men[x].k] || s.men[x].k === 'fl'); return i ? s.men[i].n : null; };
const count = (s, n, k) => all(s, n).filter(i => s.men[i].k === k).length + (k === 'fl' || k === 'art' ? 0 : (s.bag[n] || {})[k] || 0);
const ways = (s, n, ks) => Object.keys(s.way).map(Number).filter(e => s.way[e].n === n && ks.includes(s.way[e].k));
const fresh = (s, i) => s.men[i].r !== s.round;
/* 有沒有石油：城鎮貼著沙漠，或部隊站在上面 */
const oil = (s, n) => s.age > 1 && grid(s).m.c.some((c, k) => c.t === 'd' && !S.guardAt(s, k) && (beside(s, n, k) || bodies(s, k, n) > 0));
const fuel = (s, n) => (oil(s, n) ? 0 : 2) + (s.ev && s.ev.id === 'oil' ? 1 : 0);

/* 為什麼不能走進這一格；可以就回傳空字串 */
function entry(s, n, c) {
  const g = grid(s); if (!g.land(c)) return '部隊只能走在陸地上。'; if (S.guardAt(s, c)) return '那裡有中立守軍，要先打掉。';
  const h = host(s, c); if (h && h !== n) return `那裡有${nm(s, h)}的部隊。`; const o = inHex(s, c).find(i => s.men[i].n !== n); if (o && !war(s, n, s.men[o].n)) return `那裡有${nm(s, s.men[o].n)}的砲兵群。`;
  /* 自己的地，或自己的城鎮旁邊，隨時能進去。別國的地，要在打仗或有通行協定 */
  if (S.holder(s, c) === n || beside(s, n, c)) return '';
  const no = S.keepers(s, c, n).filter(i => !(war(s, n, i) && !gone(s, i)) && !s.pacts.some(p => p.k === 'pass' && [p.a, p.b].includes(n) && [p.a, p.b].includes(i)));
  return no.length ? S.enemies(s, n, no[0]) ? gone(s, no[0]) ? `${nm(s, no[0])}不在，等他回來再說。` : '剛開戰，下一回合才能進去。' : `那是${nm(s, no[0])}的地。沒有打仗，也沒有「軍隊通行」，不能進去。` : '';
}
/* 走進去以後插旗。別國的地要在打仗才插，戰爭結束會還回去 */
function claim(s, n, c) { const h = S.holder(s, c), l = S.keepers(s, c, n); if (h === n || l.some(i => !S.enemies(s, n, i))) return; seize(s, l.length ? S.enemies(s, n, h || l[0]) : null, c, n); }

/* ---------- 路 ---------- */
const shut = (s, n, v) => { const t = s.sites[v]; return !!t && S.holds(t) !== n; };   // 別國的城鎮會把路切斷
/* 航線旁邊有敵方艦隊或海盜，就不能用 */
const afloat = (s, n, e) => grid(s).E[e].h.every(c => s.pir !== c && !(host(s, c) && grid(s).sea(c) && war(s, n, host(s, c))));
/* 連在一起的路，一組一組分開 */
function nets(s, n, ks) {
  const g = grid(s), l = ways(s, n, ks).filter(e => ks[0] !== 'ship' || afloat(s, n, e)), left = new Set(l), out = [];
  while (left.size) { const q = [left.values().next().value], net = []; left.delete(q[0]); while (q.length) { const e = q.pop(); net.push(e); [g.E[e].a, g.E[e].b].forEach(v => { if (!shut(s, n, v)) g.ev[v].forEach(j => { if (left.has(j)) { left.delete(j); q.push(j); } }); }); } out.push(net); }
  return out;
}
/* 沿著自己的路，從這一格能到哪些格 */
const along = (s, n, c, ks) => { const g = grid(s), o = new Set(); nets(s, n, ks).forEach(net => { if (net.some(e => g.E[e].h.includes(c))) net.forEach(e => g.E[e].h.forEach(k => o.add(k))); }); o.delete(c); return o; };
/* 搭艦隊：隔著同一格海 */
const ferry = (s, n, c) => { const g = grid(s), o = new Set(); g.nb[c].forEach(k => { if (g.sea(k) && host(s, k) === n) g.nb[k].forEach(j => { if (j !== c && g.land(j)) o.add(j); }); }); return o; };
/* 最長的一條鐵路有幾段 */
const memo = {};
function longest(s, n) {
  const g = grid(s), l = ways(s, n, RAIL); if (l.length < 2) return l.length; const key = s.map + n + l.join() + '|' + Object.keys(s.sites).filter(v => shut(s, n, v)).join(); if (memo[n] && memo[n].k === key) return memo[n].v;
  const set = new Set(l), used = new Set(); let best = 0;
  const walk = (v, d) => { if (d > best) best = d; if (d && shut(s, n, v)) return; g.ev[v].forEach(e => { if (!set.has(e) || used.has(e)) return; used.add(e); walk(g.E[e].a === v ? g.E[e].b : g.E[e].a, d + 1); used.delete(e); }); };
  new Set(l.flatMap(e => [g.E[e].a, g.E[e].b])).forEach(v => walk(v, 0)); memo[n] = { k: key, v: best }; return best;
}

/* ---------- 能不能放 ---------- */
/* 免費的額度：開局的、國策和事件送的。回傳要扣哪一種 */
const FREE = { rail: ['rail', 'way'], bridge: ['way'], ship: ['ship', 'way'], l1: ['l1', 'l1u'], up: ['up', 'l1u'] };
const credit = (s, n, k) => (FREE[k] || [k]).find(b => s.bag[n] && s.bag[n][b] > 0) || '';
/* 用完了嗎 */
function spare(s, n, k) {
  const c = k === 'bridge' || k === 'trench' ? MAX.span - ways(s, n, ['bridge']).length - Object.values(s.dig).filter(x => x === n).length : k === 'ship' || k === 'fl' ? MAX.ship - ways(s, n, ['ship']).length - all(s, n).filter(i => s.men[i].k === 'fl').length - ((s.bag[n] || {}).ship || 0)
    : k === 'rail' ? MAX.rail - ways(s, n, ['rail']).length - ((s.bag[n] || {}).rail || 0) : k === 'fort' ? MAX.fort - Object.values(s.sites).filter(x => x.n === n && x.f).length : MAX[k] - count(s, n, k);
  return c + (credit(s, n, k) === k ? 1 : 0);
}
const FULL = { rail: '鐵路都用完了。', ship: '船都用完了。', fl: '船都用完了。', bridge: '橋和戰壕一共 3 個，都用完了。', trench: '橋和戰壕一共 3 個，都用完了。', fort: '要塞一共 3 座，都用完了。', l1: '新兵師最多 2 支。先把一支升級。', l2: '正規師最多 2 支。', l3: '精銳師最多 2 支。', arm: '裝甲師都用完了。', air: '空軍都用完了。', art: '砲兵群只有 1 組。' };
/* 路要接著自己的城鎮或自己的路 */
function wayWhy(s, n, e, k, fix) {
  const g = grid(s), x = g.E[e]; if (!x) return '這裡沒有邊線。'; if (s.way[e]) return '這裡已經有路了。';
  if (k === 'ship') { if (!x.wet) return '航線要放在海邊或海上的邊線。'; if (!afloat(s, n, e)) return '這裡被敵方艦隊或海盜擋住了。'; }
  else { if (!x.dry) return '鐵路要放在陸地的邊線上。'; if (x.riv && k === 'rail') return '河穿過這裡，要蓋橋。'; if (!x.riv && k === 'bridge') return '橋要蓋在河穿過的邊線上。'; }
  if (fix) return ''; const ks = k === 'ship' ? ['ship'] : RAIL;
  return [x.a, x.b].some(v => s.sites[v] && S.holds(s.sites[v]) === n || !shut(s, n, v) && g.ev[v].some(j => s.way[j] && s.way[j].n === n && ks.includes(s.way[j].k))) ? '' : k === 'ship' ? '要接著自己海邊的城鎮，或自己的航線。' : '要接著自己的城鎮或鐵路。';
}
/* 部隊放在自己的城鎮旁邊 */
function hexWhy(s, n, c, k, fix) {
  const g = grid(s); if (!g.m.c[c]) return '這裡不能放。';
  if (k === 'fl') { if (!g.sea(c)) return '艦隊要放在海格。'; const h = host(s, c); if (h && h !== n) return `那裡有${nm(s, h)}的艦隊。`; if (inHex(s, c).filter(i => s.men[i].k === 'fl').length > 2) return '這一格滿了，最多 3 支。'; return fix || towns(s, n).some(v => g.V[v].c.includes(c)) ? '' : '艦隊要放在自己海邊城鎮旁的海格。'; }
  if (k === 'trench') return s.dig[c] ? '這裡已經有戰壕了。' : bodies(s, c, n) ? '' : '戰壕要挖在自己的部隊腳下。';
  const no = entry(s, n, c); if (no && !(fix && g.land(c) && !(host(s, c) && host(s, c) !== n))) return no; if (POW[k] && bodies(s, c, n) > 2) return '這一格滿了，最多 3 支。'; if (!POW[k] && inHex(s, c).some(i => s.men[i].n !== n)) return '那裡有別國的砲兵群。';
  return fix || towns(s, n).some(v => g.V[v].c.includes(c)) ? '' : '新部隊要放在自己的城鎮旁邊。';
}
const upTo = (s, n, k) => { const t = k === 'l1' ? 'l2' : k === 'l2' ? 'l3' : ''; return t && !(t === 'l3' && (s.N[n].p < 3 || s.age < 1)) ? t : ''; };
/* 這一種能放在哪些地方：邊線 e、格子 c、城鎮 v、部隊 i */
function spots(s, n, k, fix) {
  if (!on(s) || !s.N[n]) return []; const g = grid(s); if (k !== 'up' && !fix && spare(s, n, k) < 1) return [];
  if (k === 'rail' || k === 'bridge' || k === 'ship') return g.E.filter(e => !wayWhy(s, n, e.i, k, fix)).map(e => ({ e: e.i, x: e.x, y: e.y, x1: g.V[e.a].x, y1: g.V[e.a].y, x2: g.V[e.b].x, y2: g.V[e.b].y }));
  if (k === 'air' || k === 'fort') return towns(s, n).filter(v => k === 'air' || !s.sites[v].f).map(v => ({ v, x: g.V[v].x, y: g.V[v].y }));
  if (k === 'up') return all(s, n).filter(i => { const t = upTo(s, n, s.men[i].k); return t && spare(s, n, t) > 0; }).map(i => ({ i, c: s.men[i].c, x: g.L[s.men[i].c].x, y: g.L[s.men[i].c].y }));
  return g.L.filter(h => !hexWhy(s, n, h.k, k, fix)).map(h => ({ c: h.k, x: h.x, y: h.y }));
}
/* 要付什麼：免費的、第一段少 1 張的、徵兵制第一支便宜的都算好 */
function toll(s, n, k) {
  const N = s.N[n], x = S.costs(s, N).find(c => c.id === (PAY[k] || k)); if (!x) return null; const free = credit(s, n, k), d = s.did[n] || {}, c = Object.assign({}, x.c);
  if (k === 'l1' && S.fx(s, N).draft && !d.l1) return { c: { wool: 1 }, free, lock: x.lock }; return { c, free, lock: x.lock, less: (k === 'rail' || k === 'ship') && N.s >= 1 && !d.way && !free ? 1 : 0 };
}
/* 這一種現在能不能蓋：時代、軍政等級、棋子夠不夠 */
function why(s, n, k) {
  const N = s.N[n]; if (k === 'up') return all(s, n).some(i => ['l1', 'l2'].includes(s.men[i].k)) ? spots(s, n, 'up').length ? '' : s.N[n].p < 3 || s.age < 1 ? '要升到精銳師，軍政要先到 3 級。' : '圓片都用完了。' : '還沒有可以升級的部隊。';
  const a = by(S.COSTS, PAY[k] || k); if (a && a.age > s.age && !credit(s, n, k)) return `${S.AGES[a.age].n}開放。`; if (k === 'art' && N.p < 1) return '軍政要先到 1 級。'; if (k === 'bridge' && !S.hasRiver(s)) return '這張地圖沒有河。';
  if (spare(s, n, k) < 1) return FULL[k]; if (spots(s, n, k).length) return ''; return { rail: '現在沒有地方可以接。', ship: '要有海邊的城鎮，才能放航線。', bridge: '鐵路旁邊還沒有要過河的地方。', fl: '要有海邊的城鎮，旁邊還要有海格。', fort: '每座城鎮都有要塞了。', trench: '要先有部隊，戰壕挖在部隊腳下。', air: '要先有城鎮。' }[k] || '城鎮旁邊沒有位置了。';
}

/* ---------- 走路 ---------- */
/* 一起走的部隊，從這一格能到哪裡。by：rail 鐵路不用錢，walk 走路，sea 坐船過海，river 沿河坐船 */
function reach(s, n, c0, ids) {
  const g = grid(s), us = ids.map(i => s.men[i]), need = us.filter(u => POW[u.k]).length, o = {}, cold = s.ev && s.ev.id === 'cold';
  if (us.some(u => u.k === 'fl')) { /* 艦隊一次最多走 2 格海 */
    const fl = c => inHex(s, c).filter(i => s.men[i].k === 'fl').length, open = c => g.sea(c) && !(host(s, c) && host(s, c) !== n); let edge = [c0]; const seen = new Set(edge);
    for (let i = 0; i < (cold ? 1 : 2); i++) { const nx = []; edge.forEach(c => g.nb[c].forEach(j => { if (!seen.has(j) && open(j)) { seen.add(j); nx.push(j); if (fl(j) + us.length <= 3) o[j] = { by: 'sail', pay: 1 }; } })); edge = nx; } return o; }
  const put = (c, how, pay) => { if (c === c0 || cold && !g.L[c0].nb.includes(c) || entry(s, n, c) || bodies(s, c, n) + need > 3) return; if (!need && (!bodies(s, c, n) && !beside(s, n, c) || inHex(s, c).some(i => s.men[i].n !== n))) return;   // 砲兵群跟著部隊走，不能自己跑到沒有人保護的地方
    if (!o[c] || o[c].pay > pay) o[c] = { by: how, pay }; };
  along(s, n, c0, RAIL).forEach(c => put(c, 'rail', 0));
  let edge = [c0]; const seen = new Set(edge), far = !cold && us.length && us.every(u => u.k === 'arm') ? 2 : 1;
  for (let i = 0; i < far; i++) { const nx = []; edge.forEach(c => g.L[c].nb.forEach(j => { if (!seen.has(j) && !entry(s, n, j)) { seen.add(j); nx.push(j); put(j, 'walk', 1); } })); edge = nx; }
  along(s, n, c0, ['ship']).forEach(c => put(c, 'sea', 1)); ferry(s, n, c0).forEach(c => put(c, 'sea', 1));
  if (!cold && S.riverAt(s, c0).length) { const r = S.sail(g.m, c0, c => !!entry(s, n, c)); [...r.down, ...r.up].forEach(c => put(c, 'river', 1)); }
  return o;
}
/* 要付幾張小麥：先扣掉這回合免費的次數 */
const fare = (s, n, k) => Math.max(0, k - Math.max(0, (S.fx(s, s.N[n]).supply || 0) - ((s.did[n] || {}).act || 0)));
const spend = (s, n, k) => { const v = fare(s, n, k); const d = s.did[n] = s.did[n] || {}; d.act = (d.act || 0) + k; return v; };
/* 離自己的城鎮、鐵路、航線都超過 2 格，就是補給不足。同一條河邊有自己的城鎮也算有補給 */
function low(s, n, c) {
  const g = grid(s), a = new Set(); S.sitesOf(s, n).forEach(v => g.V[v].c.forEach(k => a.add(k))); ways(s, n, ['rail', 'bridge', 'ship']).forEach(e => g.E[e].h.forEach(k => a.add(k)));
  if ([...a].some(k => dist(g, c, k) <= 2)) return false; const foe = k => host(s, k) && war(s, n, host(s, k));
  return !S.riverAt(s, c).some(x => { const p = g.m.rv[x.r].p, i = p.indexOf(c); return [1, -1].some(d => { for (let j = i; j >= 0 && j < p.length; j += d) { if (j !== i && foe(p[j])) return false; if (beside(s, n, p[j])) return true; } return false; }); });
}
/* 被包圍：本來走得回自己的城鎮，現在每條路都有敵軍擋著 */
function cut(s, n, c) {
  const g = grid(s), T = S.sitesOf(s, n); if (!T.length || !S.warsOf(s, n).length) return false; const foe = k => { const h = host(s, k); return !!(h && h !== n && S.enemies(s, n, h)); };
  const home = block => { const seen = new Set([c]), q = [c]; while (q.length) { const k = q.pop(); if (T.some(v => g.V[v].c.includes(k))) return true; const go = j => { if (!seen.has(j) && g.land(j) && !(block && foe(j))) { seen.add(j); q.push(j); } }; g.L[k].nb.forEach(go); along(s, n, k, ['ship']).forEach(go); } return false; };
  return home(false) && !home(true);
}

/* ---------- 打仗 ---------- */
/* 這一格是誰在守：x 中立守軍、某一國、空字串沒有人 */
const guard = (s, c) => S.guardAt(s, c) ? 'x' : host(s, c) || '';
/* 能不能打這一格；可以就回傳空字串 */
function raidWhy(s, n, c, w) {
  const d = guard(s, c), g = grid(s); if (!d) return '那裡沒有人守，直接走進去就好。'; if (d === n) return '那是你自己的部隊。';
  if (d === 'x') return S.fenced(s, c, n, { w }) ? `那裡是${S.keepers(s, c, n).map(i => nm(s, i)).join('、')}旁邊的地，要他自己來清。` : '';
  if (gone(s, d)) return `${nm(s, d)}不在，等他回來才能打他。`; const x = S.enemies(s, n, d); if (!x) return `你們沒有在打仗。要先向${nm(s, d)}宣戰。`; if (!war(s, n, d)) return '剛開戰，下一回合才能進攻。';
  const h = S.holder(s, c); return !g.sea(c) && h && h !== n && h !== d && !S.enemies(s, n, h) ? `那是${nm(s, h)}的地，不能在那裡打。` : '';
}
/* 誰打得到：旁邊的部隊，兩格外的裝甲師，還有走航線、搭艦隊來的（登陸） */
function strike(s, n, c) {
  const g = grid(s), out = [], ok = i => fresh(s, i), sea = g.sea(c);
  if (sea) { all(s, n).forEach(i => { const u = s.men[i]; if (u.k !== 'fl' || !ok(i)) return; if (g.nb[c].includes(u.c) || g.nb[u.c].some(j => g.sea(j) && g.nb[j].includes(c) && !(host(s, j) && host(s, j) !== n))) out.push({ i, k: 'fl', from: u.c }); }); return out; }
  const lanes = {}, by4 = k => lanes[k] || (lanes[k] = new Set([...along(s, n, k, ['ship']), ...ferry(s, n, k)])), cold = s.ev && s.ev.id === 'cold';
  all(s, n).forEach(i => { const u = s.men[i]; if (!POW[u.k] || !ok(i) || cut(s, n, u.c)) return; if (g.L[c].nb.includes(u.c)) return out.push({ i, k: u.k, from: u.c });
    const mid = u.k === 'arm' && !cold && g.L[c].nb.find(j => g.L[j].nb.includes(u.c) && !entry(s, n, j)); if (mid != null && mid !== false) return out.push({ i, k: u.k, from: mid });
    if (by4(u.c).has(c)) out.push({ i, k: u.k, from: u.c, sea: 1 }); });
  return out;
}
const reachAir = (s, n, c) => { const g = grid(s); return towns(s, n).some(v => g.V[v].c.some(k => dist(g, k, c) <= 2)); };
/* 能出動的空軍 */
const wings = (s, n, c) => s.N[n] && reachAir(s, n, c) ? all(s, n).filter(i => s.men[i].k === 'air' && fresh(s, i)) : [], able = (s, n, c) => { const f = fuel(s, n), l = wings(s, n, c).length; return f ? Math.min(l, Math.floor(s.N[n].gold / f)) : l; };
const guns = (s, n, c) => all(s, n).find(i => s.men[i].k === 'art' && fresh(s, i) && grid(s).L[c].nb.includes(s.men[i].c));
const tallyOf = l => { const o = {}; l.forEach(k => { o[k] = (o[k] || 0) + 1; }); return o; };
/* 守方那一格有什麼 */
function garrison(s, d, c, air) {
  const g = grid(s); if (d === 'x') return { l1: S.guardAt(s, c) }; if (g.sea(c)) return { fl: inHex(s, c).length, air: air || 0 };
  const o = tallyOf(troops(s, c, d).map(i => s.men[i].k)); if (s.dig[c] === d) o.trench = true; if (towns(s, d).some(v => s.sites[v].f && g.V[v].c.includes(c))) o.fort = true; if (beside(s, d, c)) o.home = true; if (cut(s, d, c)) o.cut = true; if (air) o.air = air; return o;
}
/* 把選好的部隊排成一場戰鬥，給 S.calc 算 */
function plan(s, n, c, ids, x) {
  x = x || {}; const g = grid(s), sea = g.sea(c), can = strike(s, n, c), l = can.filter(u => ids.includes(u.i)), d = guard(s, c), ship = l.some(u => u.sea), from = [...new Set(l.map(u => u.from))], t = g.m.c[c].t;
  const b = { a: n, d, at: c, ter: sea ? 'sea' : { w: 'rough', h: 'rough', g: 'rough', m: 'mount' }[t] || 'plain', dir: sea || ship ? 1 : Math.max(1, from.length), A: tallyOf(l.map(u => u.k)), D: garrison(s, d, c, x.dair) };
  if (sea) { if (x.air) b.A.air = x.air; return { b, l }; }
  if (guns(s, n, c)) b.A.art = true; if (x.air) b.A.air = x.air; if (x.nuke) b.A.nuke = true;
  if (ship) { b.A.amph = true; const f = g.nb[c].reduce((a, k) => a + (g.sea(k) && host(s, k) === n ? inHex(s, k).length : 0), 0); if (f) b.A.fl = f; }
  else { if (l.length && l.every(u => low(s, n, u.from))) b.A.low = true;
    /* 渡河：邊上有自己的橋，或從兩岸一起打，就不扣 */
    if (S.riverAt(s, c).length && !g.side[c].some(e => s.way[e] && s.way[e].k === 'bridge' && s.way[e].n === n)) { const B = S.banks(g.m, c, g.L); if (B.filter(q => q.some(k => from.includes(k))).length < 2) b.A.river = true; } }
  return { b, l };
}
/* 幫忙挑：能上場的人數有限，從每個方向挑，湊出最強的一組。人一樣強就少派幾支 */
function best(s, n, c) {
  const can = strike(s, n, c); if (!can.length) return []; const g = grid(s), val = u => POW[u.k] || 1, sort = l => l.slice().sort((a, b) => val(b) - val(a) || (a.k === 'arm') - (b.k === 'arm') || (a.i < b.i ? -1 : 1));
  if (g.sea(c)) return sort(can).slice(0, 3).map(u => u.i);
  const pick = (l, w) => sort(l).slice(0, w), sum = l => l.reduce((a, u) => a + val(u), 0), T = by(S.TERRAIN, plan(s, n, c, [], {}).b.ter).w, land = can.filter(u => !u.sea), H0 = [...new Set(land.map(u => u.from))]; let top = [];
  for (let m = 1; m < 1 << H0.length; m++) { const hs = H0.filter((_, i) => m >> i & 1), w = T + hs.length - 1, one = hs.map(h => pick(land.filter(u => u.from === h), 1)[0]), rest = pick(land.filter(u => hs.includes(u.from) && !one.includes(u)), w - one.length), l = one.concat(rest); if (sum(l) > sum(top) || sum(l) === sum(top) && l.length < top.length) top = l; }
  const fl = plan(s, n, c, can.filter(u => u.sea).map(u => u.i), {}).b.A.fl || 0, ship = pick(can.filter(u => u.sea), 1 + Math.min(2, fl));
  return (sum(top) >= sum(ship) ? top : ship).map(u => u.i);
}
/* 進攻的人要付幾張小麥：沿著自己的鐵路打過去的不用付 */
const raidPay = (s, n, c, ids) => strike(s, n, c).filter(u => ids.includes(u.i) && !along(s, n, s.men[u.i].c, RAIL).has(c)).length;
const raidFuel = (s, n, c, ids, air) => (ids.filter(i => s.men[i] && s.men[i].k === 'arm').length + (air || 0)) * fuel(s, n);

/* ---------- 打仗的帶路 ----------
   從自己的部隊（ids，沒寫就是全部）到 d 的地，最快怎麼走。只給畫面用，不改局面。剛開戰、這回合動過了，都照樣算。
   k：at 已經在他旁邊、walk 往前走、mob 先打掉中立守軍、pass 要經過別國（by）、block 別國的部隊擋在唯一的路上（by）、sea 隔著海（還要 seg 段航線，e 是下一段）、none 沒有部隊、no 怎麼走都到不了（why：port 要先有海邊的城鎮，ship 船不夠，pir 海盜擋住航線，fl 敵人的艦隊擋住航線）。
   path 是一路上的格子，第一格是自己的部隊，最後一格是他的地。t 是走到他旁邊還要幾步 */
function lead(s, n, d, ids) {
  const g = grid(s), H = g.L.length, us = (ids || all(s, n)).filter(i => s.men[i] && POW[s.men[i].k]); if (!us.length) return { k: 'none' };
  const pal = i => i === n || s.pacts.some(p => p.k === 'pass' && [p.a, p.b].includes(n) && [p.a, p.b].includes(i)), known = {};
  /* 這一格歸誰：n 走得進去、d 他的、x 要先打掉、- 不能過、!國家 是那一國的部隊站在那裡（簽了條約也進不去）、其他是擋路的國家 */
  const ask = c => { if (!g.land(c)) return '-'; if (S.guardAt(s, c)) return S.fenced(s, c, n, { w: s.who && s.who[n] }) ? '-' : 'x'; const h = host(s, c), o0 = S.holder(s, c); if (h && h !== n) return h === d ? o0 && o0 !== n && o0 !== d && !S.enemies(s, n, o0) ? '-' : d : S.enemies(s, n, h) ? 'x' : '!' + h;
    if (S.holder(s, c) === n || beside(s, n, c)) return n; const l = S.keepers(s, c, n), o = l.find(i => i !== d && !S.enemies(s, n, i) && !pal(i)); return o || (l.includes(d) ? d : n); }, whose = c => known[c] || (known[c] = ask(c));
  const D = Array(H + g.V.length).fill(1e9), from = [], done = [], mine = e => !!s.way[e] && s.way[e].n === n && s.way[e].k === 'ship', open = e => g.E[e].wet && (mine(e) || !s.way[e]) && afloat(s, n, e); let best = null; us.forEach(i => { D[s.men[i].c] = 0; });
  const relax = (u, v, c, acts) => { if (D[u] + c < D[v]) { D[v] = D[u] + c; from[v] = { u, acts }; } };
  /* 走進 j。打守軍算 2 步；經過別國要先談條約，能繞就繞（同一國只要談一次）；要別人的部隊讓開，是最後一招 */
  const step = (u, j, c, acts, here) => { const w = whose(j); if (w === '-') return; if (w === d) { const v = D[u] + c + (host(s, j) === d ? .5 : 1); if (!best || v < best.v) best = { v, u, acts: [...acts, { c: j }] }; return; }   // 一樣遠的話，先指他的部隊
    const bar = w[0] === '!'; relax(u, j, c + (w === n ? 1 : w === 'x' ? 2 : bar ? 14 : here === w ? 1 : 6), [...acts, { c: j, t: w === n ? '' : w === 'x' ? 'mob' : bar ? 'block' : 'pass', by: bar ? w.slice(1) : w }]); };
  const spread = ks => nets(s, n, ks).map(l => new Set(l.flatMap(e => g.E[e].h))), rail = spread(RAIL), ship = spread(['ship']), port = new Set(towns(s, n).map(Number)); ways(s, n, ['ship']).filter(e => afloat(s, n, e)).forEach(e => [g.E[e].a, g.E[e].b].forEach(v => { if (!shut(s, n, v)) port.add(v); }));
  for (;;) {
    let u = -1; D.forEach((x, i) => { if (!done[i] && x < 1e9 && (u < 0 || x < D[u])) u = i; }); if (u < 0 || best && D[u] + .5 >= best.v) break; done[u] = 1;
    if (u < H) {
      const w0 = from[u] && from[u].acts.slice(-1)[0], here = w0 && (w0.t === 'pass' || w0.t === 'block') ? w0.by : '', go = j => { if (j !== u) step(u, j, 0, [], here); }; g.L[u].nb.forEach(go); rail.forEach(N => { if (N.has(u)) N.forEach(j => { if (whose(j) === n) go(j); }); }); ship.forEach(N => { if (N.has(u)) N.forEach(go); }); ferry(s, n, u).forEach(go);
      if (S.riverAt(s, u).length) { const r = S.sail(g.m, u, c => whose(c) !== n); [...r.down, ...r.up].forEach(go); }
      /* 從這裡上船：海邊的邊線，要接著自己的城鎮或航線 */
      g.side[u].forEach(e => { if (e == null || !open(e)) return; const E = g.E[e]; if (mine(e) || port.has(E.a) || port.has(E.b)) [E.a, E.b].forEach(v => relax(u, H + v, mine(e) ? 0 : 1, mine(e) ? [] : [{ e }])); });
    } else if (!shut(s, n, u - H)) g.ev[u - H].forEach(e => { if (!open(e)) return; const E = g.E[e], c = mine(e) ? 0 : 1, a = mine(e) ? [] : [{ e }]; relax(u, H + (E.a === u - H ? E.b : E.a), c, a); E.h.forEach(j => { if (g.land(j)) step(u, j, c, a); }); });
  }
  /* 過不去的時候，先看看沒有海盜、沒有敵方艦隊的話過不過得去，才知道是誰擋的 */
  const stuck = why => {
    const sink = Object.keys(s.men).filter(i => s.men[i].k === 'fl' && S.enemies(s, n, s.men[i].n)), try1 = (y, men) => lead(Object.assign({}, s, { pir: null, men }), n, d, ids).path ? { k: 'no', why: y } : null;
    return s.pir != null && try1('pir', s.men) || sink.length && try1('fl', Object.fromEntries(Object.entries(s.men).filter(x => !sink.includes(x[0])))) || { k: 'no', why };
  };
  if (!best) return stuck('port'); let acts = best.acts, u = best.u; while (from[u]) { acts = [...from[u].acts, ...acts]; u = from[u].u; }
  const mv = acts.filter(a => a.c != null), sea = acts.filter(a => a.e != null), wall = mv.find(a => a.t === 'block'), by = wall || mv.find(a => a.t === 'pass'); if (sea.length > spare(s, n, 'ship')) return stuck('ship');
  return { k: wall ? 'block' : by ? 'pass' : sea.length ? 'sea' : mv.length < 2 ? 'at' : mv[0].t === 'mob' ? 'mob' : 'walk', path: [u, ...mv.map(a => a.c)], t: mv.length - 1, seg: sea.length, e: sea.length ? sea[0].e : null, by: by ? by.by : null };
}

/* 損失：從最弱的開始扣。步兵降一級，新兵師直接拿掉；拿掉 1 支裝甲師抵 2 級，艦隊沉 1 支 */
function bleed(s, ids, lv) {
  const was = ids.filter(i => s.men[i]).map(i => [i, s.men[i].k]); while (lv > 0) { const l = ids.filter(i => s.men[i]).sort((a, b) => (s.men[a].k === 'arm') - (s.men[b].k === 'arm') || (POW[s.men[a].k] || 1) - (POW[s.men[b].k] || 1) || (a < b ? -1 : 1)); if (!l.length) break;
    const u = s.men[l[0]], k = u.k; if (k === 'l2' || k === 'l3') { u.k = k === 'l3' ? 'l2' : 'l1'; lv--; } else { delete s.men[l[0]]; lv -= k === 'arm' ? 2 : 1; } }
  return was.filter(([i, k]) => !s.men[i] || s.men[i].k !== k).map(([i, k]) => s.men[i] ? `${NAME[k]}變成${NAME[s.men[i].k]}` : `${NAME[k]}沒了`);
}
/* 撤退：到旁邊沒有敵人、還有空位的格子，先選自己的地。沒有地方退就全滅 */
function flee(s, ids, c) {
  const g = grid(s), to = new Set(); let dead = 0; ids.filter(i => s.men[i]).forEach(i => { const u = s.men[i], sea = u.k === 'fl', l = g.nb[c].filter(k => sea ? g.sea(k) && !(host(s, k) && host(s, k) !== u.n) && inHex(s, k).length < 3 : g.land(k) && !entry(s, u.n, k) && bodies(s, k, u.n) < 3);
    const v = k => (S.holder(s, k) === u.n ? 4 : 0) + (beside(s, u.n, k) ? 2 : 0) - bodies(s, k, u.n) * .5; l.sort((a, b) => v(b) - v(a) || a - b); if (!l.length) { delete s.men[i]; dead++; } else { u.c = l[0]; if (!sea) claim(s, u.n, l[0]); to.add(l[0]); } });
  return { dead, to: [...to] };
}
/* 腳下沒有自己的部隊，戰壕就收回。沒有人保護的砲兵群，敵人走進來就沒了 */
function sweep(s) { for (const c in s.dig) if (!bodies(s, +c, s.dig[c])) delete s.dig[c]; Object.keys(s.men).forEach(i => { const u = s.men[i], h = u.k === 'art' && host(s, u.c); if (h && h !== u.n) delete s.men[i]; }); }
/* 城鎮換人了：停在那裡的空軍飛到別的城鎮，沒有城鎮就沒了 */
function rebase(s) { Object.keys(s.men).forEach(i => { const u = s.men[i]; if (u.k !== 'air') return; const t = s.sites[u.v]; if (t && t.n === u.n && !t.o) return; const l = towns(s, u.n), v = l.find(x => s.sites[x].cap) != null ? l.find(x => s.sites[x].cap) : l[0]; if (v == null) delete s.men[i]; else u.v = v; }); }
/* 軍力只剩 lv */
function trim(s, n, lv) { const o = ids => ids.reduce((a, i) => a + POW[s.men[i].k], 0), l = () => all(s, n).filter(i => POW[s.men[i].k]); const bag = s.bag[n] || {}; let v = o(l()); ['l1', 'l2', 'l3', 'arm'].forEach(k => { v += (bag[k] || 0) * POW[k]; }); let cutBy = Math.max(0, v - Math.max(0, lv)); ['l1', 'l2', 'l3', 'arm'].forEach(k => { while (cutBy > 0 && bag[k]) { if (!--bag[k]) delete bag[k]; cutBy -= POW[k]; } }); if (cutBy > 0) bleed(s, l(), cutBy); sweep(s); tally(s); }
/* 停戰以後，站在別國地上的部隊回家 */
function homeward(s) {
  const g = grid(s); Object.keys(s.men).forEach(i => { const u = s.men[i]; if (!POW[u.k] && u.k !== 'art' || !entry(s, u.n, u.c)) return; const o = S.sitesOf(s, u.n).flatMap(v => g.V[v].c).filter(c => g.land(c) && !S.guardAt(s, c) && !(host(s, c) && host(s, c) !== u.n)).sort((a, b) => (bodies(s, a, u.n) > 2) - (bodies(s, b, u.n) > 2) || dist(g, u.c, a) - dist(g, u.c, b) || a - b); if (o.length) { u.c = o[0]; u.r = s.round; } else delete s.men[i]; }); sweep(s);
}

/* 開打：守方選好了才算。結果、損失、撤退、佔領，一次做完 */
function clash(s, q, td, air) {
  const g = grid(s), b0 = q.b, c = b0.at, d = b0.d, n = b0.a, sea = b0.ter === 'sea', P = plan(s, n, c, q.u, { air: q.air, nuke: q.nuke, dair: clamp(air | 0, 0, d === 'x' ? 0 : able(s, d, c)) }), b = P.b, na = s.N[n], nd = s.N[d]; s.duel = null; if (!P.l.length || guard(s, c) !== d) return s;
  const k = S.calc(s, b), tac = sea ? 0 : TAC[q.ta][td], ra = q.ra, rd = q.rd, m = k.adv + tac + ra[0] + ra[1] - rd[0] - rd[1], R = S.resOf(m), win = ['crush', 'break', 'costly'].includes(R.id), la = Math.min(R.a, k.all[0]), ld = Math.min(R.d, k.all[1]);
  const us = P.l.map(u => u.i), them = d === 'x' ? [] : sea ? inHex(s, c) : troops(s, c, d), gun = b.A.art && guns(s, n, c), w = nd && S.enemies(s, n, d), pl = where(s, c);
  us.forEach(i => { s.men[i].r = s.round; }); if (gun) s.men[gun].r = s.round; wings(s, n, c).slice(0, b.A.air || 0).forEach(i => { s.men[i].r = s.round; }); if (nd) { const x = wings(s, d, c).slice(0, b.D.air || 0); x.forEach(i => { s.men[i].r = s.round; }); gain(s, nd, -x.length * fuel(s, d)); }
  if (w) { const x = { crush: [0, 3], break: [0, 2], costly: [0, 1], stall: [1, 0], rout: [2, 0] }[R.id]; w.ws[n] = clamp(w.ws[n] - x[0], 0, 15); w.ws[d] = clamp(w.ws[d] - x[1], 0, 15); }
  if (b.A.nuke) { na.nuked = 1; s.dead[c] = 1; setInf(na, 5); S.natList(s).forEach(z => { if (z !== na) setStab(z, -1); }); say(s, 'war', `${na.name}使用原子武器。沒有人慶祝。`, n); }
  setTens(s, nd ? 2 : 1); const hurt = bleed(s, us, la), lost = d === 'x' ? [] : bleed(s, them, ld), alive = us.filter(i => s.men[i]).sort((x, y) => (POW[s.men[y].k] || 1) - (POW[s.men[x].k] || 1) || (x < y ? -1 : 1));
  const out = { hurt, lost, to: [], dead: 0, in: 0 }, hold = win && !alive.length;   // 慘勝卻一支都沒剩：沒有人走進去佔領
  if (win && !hold) {
    if (d === 'x') { s.gone[c] = 1; delete s.mob[c]; } else { const f = flee(s, them, c); out.to = f.to; out.dead = f.dead; if (f.dead && w) w.ws[d] = clamp(w.ws[d] - 1, 0, 15); }
    delete s.dig[c]; const go = alive.slice(0, 3); go.forEach(i => { s.men[i].c = c; }); out.in = go.length; if (R.id === 'crush' && go.length) { s.men[go[0]].r = s.round - 1; out.again = 1; } if (!sea) claim(s, n, c);
  } else if (hold && d === 'x') { const left = S.guardAt(s, c) - ld; if (left > 0) s.mob[c] = Object.assign({}, s.mob[c], { g: left }); else { s.gone[c] = 1; delete s.mob[c]; } }
  sweep(s); s.bat = { r: s.round, y: s.year, b, ta: q.ta, td, ra, rd, m, res: R.id, la, ld, left: 0, a: k.a, d: k.d, tac, trap: 1, no: (s.bat ? s.bat.no : 0) + 1, pc: out, hold: hold ? 1 : 0 };
  say(s, 'war', `${S.fight(s, c)}，${nm(s, n)}進攻${nm(s, d)}：${R.n}。`, n); if (out.dead) say(s, 'war', `${nm(s, d)}有 ${out.dead} 支${sea ? '艦隊' : '部隊'}沒有地方退，全滅了。`, d); if (pl === '') return s; return s;
}

/* ---------- 改變局面 ---------- */
const turnOf = (s, n) => s.step === 'C' && S.seat(s) === n && !s.duel;
Object.assign(H, {
  /* 放一個棋子。先用免費的額度，沒有才算新蓋的（牌在桌上付）。fix：照桌上的樣子補放，不算蓋 */
  lay(s, d) {
    const n = d.n, k = d.k, N = s.N[n], fix = !!d.fix; if (!on(s) || !N || !NAME[k] && k !== 'up') return s; const free = fix ? '' : credit(s, n, k), g = grid(s);
    if (!fix && !(free ? !s.duel : turnOf(s, n))) return s; if (k === 'up') return lift(s, d, free);
    if (!fix && why(s, n, k)) return s; if (fix && spare(s, n, k) < 1) return s; const cash = k === 'l1' && d.cash && !free && !fix; if (cash && (N.gold < 4 || !(s.ev && s.ev.id === 'arms') || (s.did[n] || {}).arms)) return s;
    let at = '';
    if (k === 'rail' || k === 'bridge' || k === 'ship') { if (wayWhy(s, n, d.e, k, fix)) return s; s.way[d.e] = { n, k }; at = where(s, g.E[d.e].h.find(g.land) != null ? g.E[d.e].h.find(g.land) : g.E[d.e].h[0]); }
    else if (k === 'fort') { const t = s.sites[d.v]; if (!t || t.n !== n || t.o || t.f) return s; t.f = 1; at = S.spot(s, d.v); }
    else if (k === 'air') { const t = s.sites[d.v]; if (!t || t.n !== n || t.o) return s; s.men['u' + ++s.uid] = { n, k, v: +d.v, r: fix || s.step === 'S' ? 0 : s.round }; at = S.spot(s, d.v); }
    else { if (hexWhy(s, n, d.c, k, fix)) return s; at = where(s, d.c); if (k === 'trench') s.dig[d.c] = n; else { s.men['u' + ++s.uid] = { n, k, c: +d.c, r: fix || s.step === 'S' ? 0 : s.round }; if (POW[k]) { claim(s, n, +d.c); sweep(s); } } }
    if (free) { s.bag[n][free]--; if (!s.bag[n][free]) delete s.bag[n][free]; }
    const c = s.did[n] = s.did[n] || {}; if (!fix && s.step !== 'S') { if (k === 'rail' || k === 'ship') c.way = (c.way || 0) + 1; if (k === 'l1') c.l1 = (c.l1 || 0) + 1; } if (cash) { gain(s, N, -4); c.arms = 1; }
    if (s.step !== 'S') say(s, 'gold', fix ? `${N.name}照桌上的樣子，在${at}補上${NAME[k]}。` : `${N.name}在${at}${k === 'rail' || k === 'bridge' || k === 'ship' || k === 'fort' ? '蓋了' : k === 'trench' ? '挖了' : '多了'}${NAME[k]}。`, n); return s;
  },
  /* 拿掉一個自己的棋子（照桌上的樣子改），或炸橋 */
  lift(s, d) {
    const n = d.n; if (!on(s) || !s.N[n]) return s; const g = grid(s);
    if (d.e != null) { const x = s.way[d.e]; if (!x) return s; if (d.boom) { if (x.k !== 'bridge' || !turnOf(s, n) || x.n !== n && !war(s, n, x.n) || !g.E[d.e].h.some(c => bodies(s, c, n))) return s; delete s.way[d.e]; say(s, 'war', `${nm(s, n)}炸掉${where(s, g.E[d.e].h.find(g.land))}旁邊的橋。`, n); return s; } if (x.n !== n) return s; delete s.way[d.e]; }
    else if (d.i != null) { const u = s.men[d.i]; if (!u || u.n !== n) return s; delete s.men[d.i]; } else if (d.v != null) { const t = s.sites[d.v]; if (!t || t.n !== n || !t.f) return s; delete t.f; } else if (d.c != null) { if (s.dig[d.c] !== n) return s; delete s.dig[d.c]; } else return s;
    if (s.step === 'S' && d.back) { const b = s.bag[n] = s.bag[n] || {}; b[d.back] = (b[d.back] || 0) + 1; } else say(s, 'gold', `${nm(s, n)}照桌上的樣子，拿掉一個棋子。`, n); sweep(s); return s;
  },
  /* 幫忙放好開局的棋子 */
  auto4(s, d) { if (on(s) && s.N[d.n]) { if (d.re) reset(s, d.n); else arrange(s, d.n); } return s; },
  /* 走路。一起走的要在同一格，這回合都還沒動過 */
  go(s, d) {
    const n = d.n, ids = [...new Set(Array.isArray(d.u) ? d.u : [])].filter(i => s.men && s.men[i] && s.men[i].n === n && s.men[i].k !== 'air' && fresh(s, i)); if (!on(s) || !turnOf(s, n) || !ids.length) return s;
    const c0 = s.men[ids[0]].c; if (ids.some(i => s.men[i].c !== c0 || (s.men[i].k === 'fl') !== (s.men[ids[0]].k === 'fl'))) return s; const to = +d.c, r = reach(s, n, c0, ids)[to]; if (!r) return s;
    const gas = ids.filter(i => s.men[i].k === 'arm').length * fuel(s, n); if (gas > s.N[n].gold) return s; gain(s, s.N[n], -gas);
    const pay = r.pay ? spend(s, n, ids.length) : 0; ids.forEach(i => { s.men[i].c = to; s.men[i].r = s.round; }); if (s.men[ids[0]].k !== 'fl' && ids.some(i => POW[s.men[i].k])) claim(s, n, to); sweep(s);
    s.went = { n, to, by: r.by, pay, gas }; say(s, 'gold', `${nm(s, n)}的${ids.length > 1 ? `${ids.length} 支` : ''}${s.men[ids[0]] && s.men[ids[0]].k === 'fl' ? '艦隊' : '部隊'}到了${where(s, to)}。`, n); return s;
  },
  /* 進攻。守方在別台裝置上，或大家輪流用同一台：等他選怎麼擋。中立守軍、沒人玩的國家，網站幫它選 */
  raid(s, d, a) {
    const n = d.n, c = +d.c; if (!on(s) || !turnOf(s, n) || !grid(s).m.c[c] || raidWhy(s, n, c, a && a.w)) return s; const g = grid(s), sea = g.sea(c), foe = guard(s, c); let l = strike(s, n, c).filter(u => (d.u || []).includes(u.i)); if (!l.length) return s;
    if (l.some(u => u.sea) && l.some(u => !u.sea)) l = l.filter(u => !u.sea); const ids = l.map(u => u.i), air = clamp(d.air | 0, 0, s.age > 1 ? able(s, n, c) : 0), nuke = !!d.nuke && !sea && s.cfg.nuke && s.N[n].s >= 5 && !s.N[n].nuked, P = plan(s, n, c, ids, { air, nuke });
    if (P.b.A.amph && ids.length > 1 + Math.min(2, P.b.A.fl || 0)) return s; const gas = raidFuel(s, n, c, ids, air); if (gas > s.N[n].gold) return s; const ta = sea ? 0 : S.tacOk(P.b, d.ta | 0) ? d.ta | 0 : 0, two = x => Array.isArray(x) && x.length > 1 ? [clamp(x[0] | 0, 0, 12), clamp(x[1] | 0, 0, 12)] : [3, 4];
    gain(s, s.N[n], -gas); const q = { id: 'd' + s.log.length, b: P.b, u: ids, air, nuke, ta, ra: two(d.ra), rd: two(d.rd), r: s.round, pc: 1, act: raidPay(s, n, c, ids), gas }; q.pay = spend(s, n, q.act); if (d.hand) q.hand = 1;
    if (foe === 'x' || !s.who[foe]) return clash(s, q, clamp(d.td | 0, 0, 2), foe === 'x' ? 0 : able(s, foe, c)); s.duel = q; say(s, 'dip', `${nm(s, n)}進攻${where(s, c) || nm(s, foe)}，等${nm(s, foe)}選怎麼擋。`, n); return s;
  },
  /* 轟炸：讓敵人的一格到下回合結束前都不產出。對方有空軍就會自動攔截，各擲 1 顆骰，小的掉下來 */
  raze(s, d) {
    const n = d.n, c = +d.c; if (!on(s) || !turnOf(s, n) || !bombs(s, n).includes(c)) return s; const gas = fuel(s, n), i = wings(s, n, c)[0]; gain(s, s.N[n], -gas); s.men[i].r = s.round;
    const foe = S.keepers(s, c, n).find(x => war(s, n, x) && able(s, x, c)), x = clamp(d.ra | 0, 1, 6), y = clamp(d.rd | 0, 1, 6); let hit = 1;
    if (foe) { const j = wings(s, foe, c)[0]; s.men[j].r = s.round; gain(s, s.N[foe], -fuel(s, foe)); if (x < y) { delete s.men[i]; hit = 0; } else if (x > y) delete s.men[j]; }
    if (hit) s.bomb[c] = s.round + 1; s.went = { n, to: c, by: 'bomb', pay: 0, gas, foe: foe || null, x, y, hit }; say(s, 'war', hit ? `${nm(s, n)}轟炸${where(s, c)}，下回合不產出。${foe && x > y ? `${nm(s, foe)}派來攔截的空軍被打下來了。` : ''}` : `${nm(s, n)}去轟炸${where(s, c)}，在路上被${nm(s, foe)}的空軍打下來了。`, n); return s;
  },
});
/* 升級一支部隊 */
function lift(s, d, free) { const n = d.n, u = s.men[d.i]; if (!u || u.n !== n) return s; const t = upTo(s, n, u.k); if (!t || spare(s, n, t) < 1) return s; u.k = t; if (free) { s.bag[n][free]--; if (!s.bag[n][free]) delete s.bag[n][free]; } say(s, 'gold', `${nm(s, n)}把${where(s, u.c)}的部隊升級成${NAME[t]}。`, n); return s; }
/* 可以轟炸的格子 */
const bombs = (s, n) => s.age > 1 && all(s, n).some(i => s.men[i].k === 'air' && fresh(s, i)) && s.N[n].gold >= fuel(s, n) ? grid(s).L.map(h => h.k).filter(c => grid(s).land(c) && grid(s).m.c[c].n && !(s.bomb[c] > s.round) && reachAir(s, n, c) && S.holder(s, c) !== n && S.keepers(s, c, n).some(i => war(s, n, i) && !gone(s, i)) && !S.keepers(s, c, n).some(i => !S.enemies(s, n, i))) : [];
/* 可以炸的橋 */
const booms = (s, n) => Object.keys(s.way).map(Number).filter(e => s.way[e].k === 'bridge' && (s.way[e].n === n || war(s, n, s.way[e].n)) && grid(s).E[e].h.some(c => bodies(s, c, n)));

/* 開局的棋子自己找地方放：鐵路往自己的其他城鎮接，部隊站在首都旁邊 */
function arrange(s, n) {
  const g = grid(s), B = s.bag[n] = s.bag[n] || {}, T = towns(s, n), cap = T.find(v => s.sites[v].cap) != null ? T.find(v => s.sites[v].cap) : T[0], use = (k, q) => { const had = credit(s, n, k); if (!had) return false; const was = JSON.stringify(s.bag[n]); H.lay(s, Object.assign({ n, k }, q)); return JSON.stringify(s.bag[n] || {}) !== was; }; if (cap == null) return;
  const pip = e => e.h.reduce((a, c) => a + (S.PIP[g.m.c[c].n] || 0), 0);
  /* 從自己的路出發，到最近一座還沒接上的城鎮，第一段要蓋哪裡 */
  const toward = () => { const from = new Map(), q = []; const start = v => { if (!from.has(v)) { from.set(v, null); q.push(v); } }, linked = new Set([cap]); nets(s, n, RAIL).forEach(net => { const vs = new Set(net.flatMap(e => [g.E[e].a, g.E[e].b])); if (vs.has(cap)) vs.forEach(v => linked.add(v)); }); linked.forEach(start);
    while (q.length) { const v = q.shift(); if (v !== cap && T.includes(v) && !linked.has(v)) { let e = null, x = v; while (from.get(x)) { e = from.get(x)[1]; x = from.get(x)[0]; } return e; } if (shut(s, n, v)) continue; g.ev[v].forEach(i => { const e = g.E[i], w = e.a === v ? e.b : e.a; if (from.has(w) || s.way[i] || !e.dry || e.riv) return; from.set(w, [v, i]); q.push(w); }); } return null; };
  for (let i = 0; i < 20 && credit(s, n, 'rail') === 'rail'; i++) { let e = toward(); if (e == null || wayWhy(s, n, e, 'rail')) { const l = spots(s, n, 'rail').map(x => g.E[x.e]).sort((a, b) => b.dry - a.dry || pip(b) - pip(a) || a.i - b.i); e = l.length ? l[0].i : null; } if (e == null || !use('rail', { e })) break; }
  /* 航線往走路很遠、坐船很近的陸地開，不要開到沒有東西的海上。回傳第一段要放哪裡 */
  const overseas = () => { const far = {}, lq = [...new Set(T.flatMap(v => g.V[v].c.filter(g.land)))]; lq.forEach(c => { far[c] = 0; }); for (let i = 0; i < lq.length; i++) g.L[lq[i]].nb.forEach(j => { if (g.land(j) && far[j] == null) { far[j] = far[lq[i]] + 1; lq.push(j); } });
    const from = new Map(), q = [], go = (v, p, d) => { if (!from.has(v)) { from.set(v, p); q.push([v, d]); } }; T.forEach(v => go(v, null, 0)); ways(s, n, ['ship']).forEach(e => { go(g.E[e].a, null, 0); go(g.E[e].b, null, 0); }); let top = 0, end = null;
    while (q.length) { const [v, d] = q.shift(); if (d) g.V[v].c.filter(g.land).forEach(c => { const gain = Math.min(9, far[c] == null ? 9 : far[c]) - d * 1.1; if (gain > top + .01) { top = gain; end = v; } }); if (d > 7 || d && shut(s, n, v)) continue; g.ev[v].forEach(i => { const e = g.E[i]; if (e.wet && !s.way[i]) go(e.a === v ? e.b : e.a, [v, i], d + 1); }); }
    let e = null; while (end != null && from.get(end)) { e = from.get(end)[1]; end = from.get(end)[0]; } return e; };
  for (let i = 0; i < 20 && credit(s, n, 'ship') === 'ship'; i++) { const to = s.cfg.pc > 1 ? overseas() : null; if (to != null && !wayWhy(s, n, to, 'ship') && use('ship', { e: to })) continue; const l = spots(s, n, 'ship').map(x => g.E[x.e]).sort((a, b) => b.wet - a.wet || a.dry - b.dry || a.i - b.i); if (!l.length || !use('ship', { e: l[0].i })) break; }
  ['l3', 'l2', 'l1'].forEach(k => { for (let i = 0; i < 6 && credit(s, n, k) === k; i++) { const l = spots(s, n, k).sort((a, b) => g.V[cap].c.includes(b.c) - g.V[cap].c.includes(a.c) || bodies(s, b.c, n) - bodies(s, a.c, n) || (S.PIP[g.m.c[b.c].n] || 0) - (S.PIP[g.m.c[a.c].n] || 0) || a.c - b.c); if (!l.length || !use(k, { c: l[0].c })) break; } });
  for (let i = 0; i < 6 && credit(s, n, 'air'); i++) if (!use('air', { v: cap })) break;
}

/* ---------- 引擎在這些時候會叫我 ---------- */
/* 數字跟著地圖上的棋子走 */
function tally(s) {
  if (!on(s)) return; s.order.forEach(n => { const N = s.N[n], b = s.bag[n] || {}; N.army = all(s, n).reduce((a, i) => a + (POW[s.men[i].k] || 0), 0) + LAND.reduce((a, k) => a + (b[k] || 0) * POW[k], 0); N.ship = ways(s, n, ['ship']).length + all(s, n).filter(i => s.men[i].k === 'fl').length + (b.ship || 0); N.rail = longest(s, n); }); titles(s);
}
/* 開局每國有哪些棋子 */
const kit = (s, i) => { const blitz = s.cfg.len === 'blitz', T = S.TRAITS[s.N[i].trait], b = { rail: (blitz ? 6 : 3) + (T.rail || 0), l2: blitz ? 2 : 1, l1: (blitz ? 2 : 1) + (T.army || 0) }; if (b.l1 > MAX.l1) { b.l1--; b.l2--; b.l3 = 1; } /* 新兵師的圓片只有 2 片：多的那 1 級，改成把一支正規師換成精銳師 */ if (T.ship) b.ship = T.ship; if (blitz) b.air = 1; return b; };
/* start：1 新開的局，棋子先放在袋子裡；2 玩到一半換過來的，照軍力和鐵路的數字先擺上去，再自己改。
   ver：1 是剛出來的那幾分鐘，幫忙放航線還不會挑方向；2 會往有用的陸地開 */
function open(s, start, ver) {
  s.cfg.pc = ver > 1 ? 2 : 1; const was = Object.fromEntries(s.order.map(i => [i, { army: s.N[i].army, ship: s.N[i].ship, rail: s.N[i].rail || 0 }])); Object.assign(s, { way: {}, men: {}, dig: {}, bag: {}, did: {}, pir: null, dead: {}, bomb: {}, uid: 0, went: null });
  s.order.forEach(i => { if (start === 1 || s.step === 'S') { s.bag[i] = kit(s, i); return; } const N = s.N[i], w = was[i], b = s.bag[i] = { rail: Math.max(3, Math.min(MAX.rail, w.rail)) }; if (w.ship) b.ship = Math.min(MAX.ship, w.ship);
    /* 軍力拆成部隊：先用正規師和新兵師，不夠再用精銳師、裝甲師 */
    let v = w.army; const set = (k, n) => { const c = Math.min(n, Math.floor(v / POW[k])); if (c > 0) { b[k] = c; v -= c * POW[k]; } }; if (v > 6 && N.p >= 3) set('l3', 2); if (v > 6 && s.age > 1) set('arm', Math.min(5, Math.ceil((v - 6) / 3))); set('l2', v > 2 ? Math.min(2, Math.floor((v - 1) / 2)) || 1 : v === 2 ? 1 : 0); set('l1', 99);
    const extra = (b.l1 || 0) - 2; if (extra > 0) b.l1 = 2; arrange(s, i); for (let j = 0; j < extra; j++) { const c = spots(s, i, 'l1', 1).filter(x => towns(s, i).some(t => grid(s).V[t].c.includes(x.c)))[0] || spots(s, i, 'l1', 1)[0]; if (c) s.men['u' + ++s.uid] = { n: i, k: 'l1', c: c.c, r: 0 }; } });
  for (const i in s.men) s.men[i].r = 0;   // 本來就在的部隊，這回合照樣能動
}
/* 開始以前把一國的棋子全部收回袋子裡 */
function reset(s, n) { if (s.step !== 'S') return; for (const e in s.way) if (s.way[e].n === n) delete s.way[e]; all(s, n).forEach(i => { delete s.men[i]; }); for (const c in s.dig) if (s.dig[c] === n) delete s.dig[c]; for (const c in s.own) if (s.own[c] === n) delete s.own[c]; s.bag[n] = kit(s, n); }
const HOOK = {
  on, open, reset, tally, clash, trim, rebase, homeward, sweep,
  give(s, n, k, v) { const b = s.bag[n] = s.bag[n] || {}; b[k] = (b[k] || 0) + v; },
  /* 開始第一回合以前，還沒放的網站幫忙放。沒有人玩的國家，連城鎮也放 */
  start(s) { s.order.forEach(n => { if (!s.who[n]) S.autoSites(s, n).forEach(([v, k]) => H.site(s, { n, v, k })); arrange(s, n); }); },
  /* 每回合一開始 */
  dawn(s, id) {
    s.did = {}; s.went = null; for (const c in s.bomb) if (s.bomb[c] < s.round) delete s.bomb[c]; if (s.pir != null && s.dice.some(d => d[0] + d[1] === 7) && id !== 'pirate') s.pir = null;
    if (id === 'road') s.order.forEach(n => HOOK.give(s, n, 'rail', 1)); if (id === 'peni') s.order.forEach(n => HOOK.give(s, n, 'up', 1));
    /* 海盜：停在分數比較高的國家航線最多的海格 */
    if (id === 'pirate') { const g = grid(s), lo = S.natList(s).slice().sort((a, b) => S.vp(s, a).v - S.vp(s, b).v)[0].id, l = g.L.map(h => h.k).filter(g.sea).map(c => [c, Object.keys(s.way).filter(e => s.way[e].k === 'ship' && g.E[e].h.includes(c)).reduce((a, e) => a + (s.way[e].n === lo ? -1 : 1), 0), g.L[c].nb.filter(j => g.land(j)).length]).sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0] - b[0]); s.pir = l.length ? l[0][0] : null; }
  },
  /* 結算：被包圍的部隊損失 1 級 */
  dusk(s, rows) { const hit = {}; Object.keys(s.men).forEach(i => { const u = s.men[i]; if (u && POW[u.k]) { const k = u.n + ',' + u.c; if (hit[k] == null) hit[k] = cut(s, u.n, u.c); } }); for (const k in hit) if (hit[k]) { const [n, c] = k.split(','); troops(s, +c, n).forEach(i => bleed(s, [i], 1)); rows[n].now.push(`${where(s, +c)}的部隊被包圍，每支少 1 級`); } sweep(s); tally(s); },
  /* 國策送的 */
  boon(s, n, id) { if (id === 'i1') HOOK.give(s, n, 'way', 2); if (id === 'm1') HOOK.give(s, n, 'l1u', 1); if (id === 'm5') HOOK.give(s, n, 'air', 1); },
  /* 加了河或改了地圖：河穿過的鐵路變成橋 */
  remap(s) { grid.k = null; const g = grid(s); for (const e in s.way) { const x = s.way[e]; if (!g.E[e]) { delete s.way[e]; continue; } if (x.k !== 'ship') x.k = g.E[e].riv ? 'bridge' : 'rail'; } },
  dead: (s, c) => s.dead[c] || s.bomb[c] >= s.round,
};
/* 對方還沒擋，就把進攻收回來：油錢和行動次數都退還 */
HOOK.undo = (s, q) => { gain(s, s.N[q.b.a], q.gas || 0); const d = s.did[q.b.a]; if (d) d.act = Math.max(0, (d.act || 0) - (q.act || 0)); };
/* 網站管棋子的局，不用這些舊動作 */
HOOK.no = ['battle', 'duel', 'trap'];
S.core.B = HOOK;
S.bd = { NAME, POW, LAND, MAX, FULL, on, grid, dist, towns, beside, all, inHex, troops, bodies, host, count, ways, fresh, oil, fuel, entry, nets, along, ferry, longest, credit, spare, wayWhy, hexWhy, upTo, spots, toll, why, reach, fare, low, cut, guard, raidWhy, strike, wings, able, guns, garrison, plan, best, raidPay, raidFuel, lead, bombs, booms, war, arrange, tally };
})(typeof window !== 'undefined' ? window : globalThis);
