/* 鋼鐵列島：真實地圖。把地球上任何一塊換算成卡坦板塊。
   資料在 world.js（海岸線、地形、地名），要用到時才載入。 */
(function (root) {
'use strict';
const S = root.SIL, { TILES, PIP, LAND5, layout, stock, rng, shuffle } = S, RAD = Math.PI / 180, R3 = Math.sqrt(3) / 2;

/* ---------- 投影 ----------
   g = { lon, lat, w, a, rot }：中心、一格寬幾度、a = 1 是麥卡托，越小高緯度壓得越扁、轉幾度。
   (u, v) 以一格的寬度為單位，往右、往下為正。 */
const my = (la, a) => Math.log(Math.tan(Math.PI / 4 + a * la * RAD / 2)) / a / RAD, iy = (y, a) => (Math.atan(Math.exp(y * RAD * a)) - Math.PI / 4) * 2 / a / RAD;
const flat = w => w < 5 ? 1 : w > 13 ? .75 : 1 - (w - 5) / 8 * .25;
function proj(g) {
  const a = g.a || 1, y0 = my(g.lat, a), c = Math.cos((g.rot || 0) * RAD), s = Math.sin((g.rot || 0) * RAD), w = g.w;
  return { y0, a, to(lon, lat) { let x = lon - g.lon; x = (x - 360 * Math.round(x / 360)) / w; const y = (y0 - my(lat, a)) / w; return [x * c - y * s, x * s + y * c]; },
    from(u, v) { const x = u * c + v * s, y = v * c - u * s; let lon = g.lon + x * w; lon -= 360 * Math.floor((lon + 180) / 360); return [lon, iy(y0 - y * w, a)]; } };
}
const kmOf = g => g.w * 111.32 * Math.cos(g.lat * RAD);
const pos = (L, rows) => { const cx = (Math.max(...rows) - 1) / 2, cy = (rows.length - 1) * R3 / 2; return L.map(c => [c.x - cx, c.y * R3 - cy]); };

/* ---------- 解開 world.js ---------- */
const AB = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', CV = new Uint8Array(128); for (let i = 0; i < 64; i++) CV[AB.charCodeAt(i)] = i;
function reader(s, at) { let i = at || 0; const u = () => { let n = 0, k = 1, v; do { v = CV[s.charCodeAt(i++)]; n += (v & 31) * k; k *= 32; } while (v > 31); return n; }; return { u, i: () => { const n = u(); return n % 2 ? -(n + 1) / 2 : n / 2; }, end: () => i >= s.length }; }
let D = null;
function world() {
  if (D) return D; const W = S.WORLD; if (!W) return null; D = {};
  const rings = t => t ? t.split('.').map(s => { const r = reader(s), p = []; let x = 0, y = 0; while (!r.end()) { x += r.i(); y += r.i(); p.push(x / 100, y / 100); } return Float32Array.from(p); }) : [];
  const [a, b] = W.coast.split('/'); D.land = rings(a); D.lake = rings(b); D.box = [D.land, D.lake].map(l => l.map(p => { let x0 = 999, x1 = -999, y0 = 999, y1 = -999; for (let i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; } return [x0, x1, y0, y1]; }));
  /* 每一度緯度帶裡有哪些線段，判斷點在不在陸地上用 */
  const band = Array.from({ length: 146 }, () => []); [...D.land, ...D.lake].forEach(p => { const n = p.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, x1 = p[i], y1 = p[i + 1], x2 = p[j], y2 = p[j + 1]; if (y1 === y2) continue; const lo = Math.floor(Math.min(y1, y2)), hi = Math.floor(Math.max(y1, y2)); for (let k = lo; k <= hi; k++) if (band[k + 61]) band[k + 61].push(x1, y1, x2, y2); } }); D.band = band.map(x => Float32Array.from(x));
  const C = D.cls = new Uint8Array(3600 * 1440), r = reader(W.cls); let k = 0; while (!r.end()) { const v = r.u(), n = Math.floor(v / 9) + 1; C.fill(v % 9, k, k + n); k += n; }
  D.nm = []; const re = /([^\x00-\x7f]+)([0-9A-Za-z_-]+)/g; let m; while ((m = re.exec(W.names))) { const q = reader(m[2]); D.nm.push({ n: m[1], lat: q.i() / 100, lon: q.i() / 100, w: CV[m[2].charCodeAt(m[2].length - 1)] }); }
  const grid = g => { const o = new Uint16Array(g.w * g.h), q = reader(g.d); let i = 0; while (!q.end()) { const v = q.u(), n = q.u(); o.fill(v, i, i + n); i += n; } const T = g.n.split('|'), res = 360 / g.w; const f = (lon, lat) => { const y = Math.floor((84 - lat) / res), x = Math.floor((lon + 180) / res) % g.w; return y < 0 || y >= g.h ? '' : T[o[y * g.w + x]] || ''; };
    /* 找一塊有名字的區域：回傳中心和適合的一格寬度 */
    f.find = ok => { const i = T.findIndex((n, k) => k && ok(n)); if (i < 0) return null; const l = []; let a = 0, b = 0; for (let k = 0; k < o.length; k++) if (o[k] === i) { const x = ((k % g.w) + .5) * res - 180; l.push([x, 84 - (Math.floor(k / g.w) + .5) * res]); a += Math.cos(x * Math.PI / 180); b += Math.sin(x * Math.PI / 180); }
      if (!l.length) return null; const m = Math.atan2(b, a) * 180 / Math.PI, mid = q => q.sort((x, y) => x - y)[q.length >> 1], lon = m + mid(l.map(p => ((p[0] - m + 540) % 360) - 180)); return { n: T[i], lat: mid(l.map(p => p[1])), lon: ((lon + 540) % 360) - 180, z: Math.max(.12, Math.min(9, Math.sqrt(l.length) * res / 5)) }; }; return f; };
  D.reg = grid(W.reg); D.sea = grid(W.sea); D.adm = grid(W.adm);
  /* 河：名稱>流進哪條.等級.河道。等級 w 世界級、c 一洲、r 一地 */
  D.riv = (W.riv || '').split('|').filter(Boolean).map(s => { const i = s.indexOf('.'), h = s.slice(0, i).split('>'), r = reader(s, i + 3), p = []; let x = 0, y = 0; while (!r.end()) { x += r.i(); y += r.i(); p.push(x / 100, y / 100); } return { n: h[0], up: h[1] || '', k: s[i + 1], p: Float32Array.from(p) }; });
  return D;
}
function isLand(lon, lat) { if (lat > 83.9 || lat < -59.9) return false; const e = D.band[Math.floor(lat) + 61]; let c = false; for (let i = 0; i < e.length; i += 4) { const y1 = e[i + 1], y2 = e[i + 3]; if ((y1 > lat) !== (y2 > lat) && lon < (e[i + 2] - e[i]) * (lat - y1) / (y2 - y1) + e[i]) c = !c; } return c; }
function clsAt(lon, lat) { const y = Math.floor((84 - lat) * 10), x = Math.floor((lon + 180) * 10); for (let r = 0; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const yy = y + dy, xx = (x + dx + 3600) % 3600; if (yy < 0 || yy >= 1440) continue; const c = D.cls[yy * 3600 + xx]; if (c) return c; } return 3; }

/* ---------- 取樣 ---------- */
const OFF = []; for (let j = -6; j <= 6; j++) for (let i = -9; i <= 9; i++) { const x = (i + j / 2) / 6, y = j * R3 / 6; if (Math.abs(x) <= .485 && Math.abs(x) * .57735 + Math.abs(y) <= .56) OFF.push([x, y]); }
/* 每格：land 陸地比例、f[1..8] 各種地形佔陸地的比例、nm 格子裡的地名 */
function sample(g, rows, quick) {
  if (!world()) return null; const L = layout(rows), P = pos(L, rows), pr = proj(g), off = quick ? OFF.filter((_, i) => i % 2) : OFF;
  const out = L.map((c, k) => { const o = { land: 0, f: new Array(9).fill(0), sea: {}, reg: {}, adm: {}, nm: [] }; let n = 0; const [lon, lat] = pr.from(P[k][0], P[k][1]); o.lon = lon; o.lat = lat;
    off.forEach(([x, y]) => { const [lo, la] = pr.from(P[k][0] + x, P[k][1] + y); if (isLand(lo, la)) { n++; o.f[clsAt(lo, la)]++; if (!quick) { const r = D.reg(lo, la), a = D.adm(lo, la); if (r) o.reg[r] = (o.reg[r] || 0) + 1; if (a) o.adm[a] = (o.adm[a] || 0) + 1; } } else if (!quick) { const s = D.sea(lo, la); if (s) o.sea[s] = (o.sea[s] || 0) + 1; } });
    o.land = n / off.length; if (n) o.f = o.f.map(v => v / n); return o; });
  const w = (Math.max(...rows) - 1) / 2, h = (rows.length - 1) * R3 / 2;
  D.nm.forEach(q => { const [u, v] = pr.to(q.lon, q.lat); if (Math.abs(u) > w + .6 || Math.abs(v) > h + .7) return; let b = -1, d = .34; for (let k = 0; k < P.length; k++) { const e = (P[k][0] - u) ** 2 + (P[k][1] - v) ** 2; if (e < d) { d = e; b = k; } } if (b >= 0) out[b].nm.push(q); });
  out.forEach(o => { o.city = o.nm.length ? o.nm[0].w : 0; }); return out;
}

/* ---------- 真實的金礦與油田 ---------- */
const GOLD = '金瓜石 25.11 121.85 9;佐渡 38.04 138.26 8;菱刈 31.99 130.69 6;雲山 40.1 125.9 7;招遠 37.36 120.4 7;漠河 53.48 122.37 6;碧瑤 16.41 120.6 8;加州 38.8 -120.9 10;克朗代克 64.04 -139.4 10;內華達 39.31 -119.65 7;黑山 44.35 -103.76 7;安大略 48.47 -81.33 6;薩卡特卡斯 22.77 -102.57 8;波托西 -19.58 -65.75 10;米納斯 -20.39 -43.5 9;安蒂奧基亞 6.9 -75.1 6;約翰尼斯堡 -26.2 28.04 10;黃金海岸 6.2 -1.67 9;慶伯利 -28.74 24.76 8;加丹加 -11.66 27.48 7;巴拉瑞特 -37.56 143.85 9;卡爾古利 -30.75 121.47 8;奧塔哥 -45.2 169.4 7;科拉爾 12.95 78.26 7;烏拉爾 56.91 60.8 8;勒拿 57.85 114.19 7;科力馬 62.6 150.8 7;力拓 37.7 -6.59 7;外西凡尼亞 46.31 23.13 8;克雷姆尼察 48.7 18.92 5;法倫 60.6 15.63 6;努比亞 20.5 33.2 6;新幾內亞 -7.34 146.72 7;明古魯 -3.2 102.2 5;威爾斯 51.99 -3.96 4;馬利 11.35 -9.4 6'.split(';').map(x => { const a = x.split(' '); return { n: a[0], lat: +a[1], lon: +a[2], v: +a[3] }; });
const OIL = '苗栗 24.47 120.93 9;新潟 37.9 139 6;大慶 46.6 125 8;玉門 39.8 97.6 7;克拉瑪依 45.6 84.9 7;勝利 37.5 118.5 5;米里 4.4 114 8;巴鄰旁 -2.99 104.76 10;峇里巴板 -1.27 116.83 8;仁安羌 20.47 94.88 8;迪格博伊 27.38 95.63 5;巴庫 40.38 49.85 10;格羅茲尼 43.3 45.7 7;普洛耶什蒂 44.94 26.02 10;加利西亞 49.28 23.43 7;基爾庫克 35.47 44.39 9;阿巴丹 31.2 49 9;科威特 29.2 47.8 8;波斯灣 26.3 50 9;秋明 61.25 73.4 8;伏爾加 54.9 52.3 7;德州 31 -95 9;奧克拉荷馬 35.5 -97.5 7;賓州 41.63 -79.67 6;阿拉斯加 69.8 -148.7 6;亞伯達 53.3 -113.5 7;坦皮科 22.2 -97.9 8;馬拉開波 10.3 -71.3 10;科莫多羅 -45.86 -67.48 6;利比亞 29 20 7;哈科特港 4.8 7 7'.split(';').map(x => { const a = x.split(' '); return { n: a[0], lat: +a[1], lon: +a[2], v: +a[3] }; });

/* ---------- 指派：每格該放哪一片，配件數量是上限（匈牙利演算法） ---------- */
function assign(cost) {
  const n = cost.length, m = cost[0].length, u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), p = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const mn = new Array(m + 1).fill(Infinity), us = new Array(m + 1).fill(false);
    do { us[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0; for (let j = 1; j <= m; j++) if (!us[j]) { const c = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (c < mn[j]) { mn[j] = c; way[j] = j0; } if (mn[j] < d) { d = mn[j]; j1 = j; } } for (let j = 0; j <= m; j++) if (us[j]) { u[p[j]] += d; v[j] -= d; } else mn[j] -= d; j0 = j1; } while (p[j0]);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
  const o = new Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j]) o[p[j] - 1] = j - 1; return o;
}
/* 每種板塊有多像這一格。1 田 2 林 3 草 4 丘 5 山 6 漠 7 冰 8 林丘 */
const LIKE = { f: [0, 1, .1, .35, .2, 0, 0, 0, .1], w: [0, .1, 1, .1, .1, .15, 0, .1, .75], p: [0, .45, .1, 1, .3, .05, .35, .35, .05], h: [0, .1, .1, .1, 1, .45, .25, .1, .7], m: [0, 0, 0, 0, .45, 1, .05, .3, .4], d: [0, 0, 0, .08, 0, 0, 1, .7, 0] };
const like = (o, t) => LIKE[t].reduce((a, k, i) => a + k * o.f[i], 0);

/* o: { rows, boxes, seed, land: [[緯, 經]] 一定是陸地, sea: 一定是海, tile: [[緯, 經, 板塊]], name: [[緯, 經, 名]], homes: [[緯, 經, 格數]], th 門檻 } */
function convert(g, o) {
  const rows = o.rows, X = sample(g, rows); if (!X) return null; const L = layout(rows), P = pos(L, rows), pr = proj(g), st = stock(o.boxes), r = rng(o.seed || 1);
  const at = (la, lo) => { const [u, v] = pr.to(lo, la); let b = -1, d = .36; P.forEach((q, k) => { const e = (q[0] - u) ** 2 + (q[1] - v) ** 2; if (e < d) { d = e; b = k; } }); return b; }, each = (l, f) => (l || []).forEach(x => { const k = at(x[0], x[1]); if (k >= 0) f(k, x); });
  const cx = Math.max(...P.map(p => Math.hypot(...p)));
  /* 陸地：四周都是陸地時要佔一半才算，細長的島和半島門檻低一點，才不會整個不見 */
  const nb = X.map((_, k) => L[k].nb.reduce((a, j) => a + X[j].land, 0) / 6), thr = k => (o.th || .2) + .3 * Math.min(1, nb[k] / .62), force = {}, off = new Set();
  const sc = X.map((c, k) => c.land - thr(k) + (c.land > .02 ? Math.max(0, c.city - 38) * .008 : 0) - Math.hypot(...P[k]) / cx * .04); each(o.land, k => { force[k] = 1; sc[k] = 9; }); each(o.sea, k => { force[k] = -1; }); each(o.off, k => { force[k] = -1; off.add(k); });
  let land = X.map((_, k) => k).filter(k => force[k] !== -1 && (force[k] || sc[k] >= 0)); const isL = new Set(land);
  /* 金礦與油田。沙漠片只放在真的沙漠或油田上，所以能鋪的陸地數量也跟著變 */
  const spot = (l, n) => { const q = []; l.slice().sort((a, b) => b.v - a.v).forEach(s => { const k = at(s.lat, s.lon); if (k >= 0 && isL.has(k) && q.length < n && !q.some(x => x.k === k || L[k].nb.includes(x.k))) q.push({ k, s }); }); return q; }, dryAt = k => X[k].f[6] + X[k].f[7] * .6 > .45;
  let gold = o.gold === 0 ? [] : spot(GOLD, st.gold); const dry = land.filter(dryAt).length; let oil = o.oil === 0 ? [] : spot(OIL.filter(s => !gold.some(x => x.k === at(s.lat, s.lon))), Math.max(0, Math.min(2, st.desert - Math.min(dry, st.desert))));
  gold.concat(oil).forEach(x => { sc[x.k] += .5; }); const cap = o.cap || LAND5.reduce((a, t) => a + st[TILES[t].k], 0) + Math.min(st.desert, dry + oil.length) + gold.length, over = Math.max(0, land.length - cap);
  if (over) { land.sort((a, b) => sc[b] - sc[a]); land.slice(cap).forEach(k => { isL.delete(k); if (X[k].land > .5) off.add(k); }); land = land.slice(0, cap); gold = gold.filter(x => isL.has(x.k)); oil = oil.filter(x => isL.has(x.k)); }
  const fix = {}; gold.forEach(x => { fix[x.k] = 'g'; }); oil.forEach(x => { fix[x.k] = 'd'; }); each(o.tile, (k, x) => { if (isL.has(k)) fix[k] = x[2]; });
  const slots = [], need = land.length >= 30 ? 4 : land.length >= 18 ? 3 : 2; Object.keys(LIKE).concat('g').forEach(t => { for (let i = 0; i < st[TILES[t].k]; i++) slots.push([t, LAND5.includes(t) && i < need ? 1.5 : 0]); });
  while (slots.length < land.length) slots.push(['s', -3]);
  const cells = X.map(() => ({ t: 's', n: 0, h: null, g: 0 }));
  if (land.length) { const cost = land.map(k => slots.map(([t, b]) => { const w = fix[k]; return -(b + (w ? (t === w ? 9 : -9) : t === 'g' ? -2 : t === 's' ? 0 : t === 'd' && like(X[k], 'd') < .35 ? -4 : like(X[k], t))); })); assign(cost).forEach((j, i) => { cells[land[i]].t = slots[j][0]; }); }
  off.forEach(k => { cells[k].t = 'x'; });
  /* 地名 */
  const nm = X.map(() => ''), used = new Set(), top = q => Object.keys(q).sort((a, b) => q[b] - q[a]), minor = o.minor == null ? 36 : o.minor; each(o.name, (k, x) => { nm[k] = x[2]; used.add(x[2]); });
  if (o.names) land.slice().sort((a, b) => a - b).forEach((k, i) => { if (o.names[i] && o.names[i] !== '_') { nm[k] = o.names[i]; used.add(nm[k]); } });
  gold.concat(oil).forEach(x => { if (!nm[x.k] && !used.has(x.s.n) && X[x.k].city < 46) { nm[x.k] = x.s.n; used.add(x.s.n); } });
  const ord = land.slice().sort((a, b) => X[b].city - X[a].city), wild = k => 'md'.includes(cells[k].t), wide = kmOf(g) > 150;
  ord.forEach(k => { if (nm[k]) return; const c = X[k].nm.filter(q => !used.has(q.n)), reg = top(X[k].reg).filter(n => !used.has(n)), adm = top(X[k].adm).filter(n => !used.has(n)); const big = c[0] && c[0].w >= (wild(k) ? minor + 8 : minor) ? c[0].n : ''; const n = big || (wild(k) || X[k].reg[reg[0]] > 12 ? reg[0] : '') || (c[0] ? c[0].n : '') || reg[0] || (wide ? adm[0] : '') || ''; nm[k] = n; if (n) used.add(n); });
  /* 還叫不出名字的，用最近的地名加方位：甲府以北、烏來東南。荒野裡連這個都沒有就留空，畫面會寫座標 */
  const own = land.filter(k => nm[k] && [...nm[k]].length < 6), side = (a, b) => { const x = ((X[b].lon - X[a].lon + 540) % 360 - 180) * Math.cos(X[a].lat * Math.PI / 180), d = ['東', '東北', '北', '西北', '西', '西南', '南', '東南'][(Math.round(Math.atan2(X[b].lat - X[a].lat, x) / Math.PI * 4) + 8) % 8]; return (d.length < 2 ? '以' : '') + d; };
  land.forEach(k => { if (nm[k]) return; const l = own.map(j => [Math.hypot(P[j][0] - P[k][0], P[j][1] - P[k][1]) + [...nm[j]].length * .06 - X[j].city * .004, nm[j] + side(j, k)]).filter(q => q[0] < 4.4 && !used.has(q[1])).sort((a, b) => a[0] - b[0])[0]; nm[k] = l ? l[1] : top(X[k].adm).concat(top(X[k].reg)).find(n => !used.has(n)) || ''; if (nm[k]) used.add(nm[k]); });
  cells.forEach((c, k) => { if (c.t === 's' && !nm[k]) nm[k] = top(X[k].sea)[0] || ''; });
  const map = { n: (o.n || (ord.length && X[ord[0]].nm.length ? X[ord[0]].nm[0].n + '一帶' : nm[ord[0]]) || '真實地圖').slice(0, 14), rows, c: cells, p: [], nm, geo: { lon: +g.lon.toFixed(3), lat: +g.lat.toFixed(3), w: +g.w.toFixed(4), a: +(g.a || 1).toFixed(3), rot: Math.round(g.rot || 0) }, city: X.map(c => c.city), over };
  /* 主場 */
  if (o.set) o.set.forEach(([n, t]) => { const k = nm.indexOf(n); if (k >= 0) cells[k].t = t; });
  const H = o.own ? o.own.map(l => l.map(n => nm.indexOf(n)).filter(k => k >= 0)) : o.homes ? homesAt(map, L, o.homes.map(h => [at(h[0], h[1]), h[2] || 4, h[3]])) : homesFind(map, L, o.np || 4, r); H.forEach((l, i) => l.forEach(k => { cells[k].h = 'abcd'[i]; }));
  cells.forEach((c, k) => { if (!c.h && (c.t === 'g' || oil.some(x => x.k === k))) c.g = 2; }); return map;
}
const kinds = (map, l) => new Set(l.map(k => map.c[k].t).filter(t => LAND5.includes(t))).size;
/* 從一格長成一塊主場：先補沒有的原料，再求緊湊，盡量不貼著別人 */
function grow(map, L, seed, size, ban, only) {
  const l = [seed]; while (l.length < size) { const c = []; l.forEach(k => L[k].nb.forEach(j => { if (!'sgx'.includes(map.c[j].t) && !ban.has(j) && !l.includes(j) && !c.includes(j) && (!only || only(j))) c.push(j); })); if (!c.length) break; const have = new Set(l.map(k => map.c[k].t)), v = j => (LAND5.includes(map.c[j].t) ? have.has(map.c[j].t) ? 0 : 3 : -4) + L[j].nb.filter(x => l.includes(x)).length * .9 + map.city[j] * .012 - L[j].nb.filter(x => ban.has(x)).length * .8; c.sort((a, b) => v(b) - v(a)); l.push(c[0]); } return l;
}
function homesAt(map, L, S0) { const ban = new Set(S0.map(x => x[0])), out = []; S0.forEach(([k, n]) => { if (k < 0 || 'sx'.includes(map.c[k].t)) { out.push([]); return; } ban.delete(k); const l = grow(map, L, k, n, ban); l.forEach(j => ban.add(j)); out.push(l); }); return out; }
function homesFind(map, L, np, r) {
  const land = map.c.map((c, k) => k).filter(k => !'sgdx'.includes(map.c[k].t)), size = land.length >= np * 6 ? 4 : land.length >= np * 4 ? 3 : 2, dist = (a, b) => Math.hypot(L[a].x - L[b].x, (L[a].y - L[b].y) * R3); let best = null, bv = -1e9;
  for (let i = 0; i < 260 && land.length >= np; i++) { const s = []; for (let j = 0; j < np; j++) { const pool = shuffle(land, r).slice(0, 9).filter(k => !s.includes(k)); if (!pool.length) break; pool.sort((a, b) => (s.length ? Math.min(...s.map(x => dist(b, x))) - Math.min(...s.map(x => dist(a, x))) : 0) * 2 + (map.city[b] - map.city[a]) * .05); s.push(pool[0]); } if (s.length < np) continue;
    const ban = new Set(s), H = s.map(k => { ban.delete(k); const l = grow(map, L, k, size, ban); l.forEach(j => ban.add(j)); return l; }); let gap = 99; H.forEach((a, x) => H.forEach((b, y) => { if (x < y) a.forEach(p => b.forEach(q => { gap = Math.min(gap, dist(p, q)); })); }));
    const v = Math.min(gap, 3.2) * 6 + H.reduce((t, l) => t + kinds(map, l) * 2.2 + (l.length - size) * 9 + Math.max(...l.map(k => map.city[k])) * .1, 0) / np * 2; if (v > bv) { bv = v; best = H; } }
  return best || [];
}
/* 沒人坐的主場和剩下的大城變成中立國 */
function neutrals(map, n) { const L = layout(map.rows), c = map.c.map((x, k) => k).filter(k => !map.c[k].h && !map.c[k].g && !'sgdxb'.includes(map.c[k].t)).sort((a, b) => map.city[b] - map.city[a]), out = []; c.forEach(k => { if (out.length < n && !L[k].nb.some(j => out.includes(j))) out.push(k); }); out.forEach(k => { map.c[k].h = 'n'; map.c[k].g = 2; }); }

/* ---------- 真實的河 ----------
   把河道一小段一小段投影到格子上，得到它依序流過哪些格，剪掉擦邊和繞圈的部分。一格只留一條河，支流可以匯進來。
   o.only 只要這些河（照順序），o.cap 最多佔幾格 */
const STEP = .06, WT = { w: 3, c: 1.4, r: .4 }, bare = n => n.replace(/（.*/, ''), INLAND = '奧卡萬哥河 夏里河 淮河 湘江 塔里木河 伊犁河 錫爾河 阿姆河 赫爾曼德河 約旦河'.split(' ');   // 最後一串不流進海
function riversOn(g, rows, cells, o) {
  if (!world()) return null; o = o || {}; const L = layout(rows), P = pos(L, rows), pr = proj(g), fw = (Math.max(...rows) - 1) / 2 + .8, fh = (rows.length - 1) * R3 / 2 + .9, adj = (a, b) => L[a].nb.includes(b), dry = k => k >= 0 && cells[k].t && !'sx'.includes(cells[k].t);
  const cellAt = (u, v) => { if (Math.abs(u) > fw || Math.abs(v) > fh) return -1; let b = -1, d = .336; for (let k = 0; k < P.length; k++) { const e = (P[k][0] - u) ** 2 + (P[k][1] - v) ** 2; if (e < d) { d = e; b = k; } } return b; };
  /* 從圖外流進來或流出去：挑朝著那個方向、而且外面真的沒有板塊的邊 */
  const rim = (k, u, v) => { let b = null, m = .1; S.DIR.forEach((d, i) => { const j = S.nextTo(L, k, i); if (j != null && cells[j].t !== 'x') return; const q = d[0] * (u - P[k][0]) + d[1] * R3 * (v - P[k][1]); if (q > m) { m = q; b = i; } }); return b; };
  const runs = []; D.riv.forEach((r, id) => { if (o.only && !o.only.includes(r.n)) return;
    const q = [], n = r.p.length / 2; let any = false; for (let i = 0; i < n; i++) { const z = pr.to(r.p[i * 2], r.p[i * 2 + 1]); q.push(z); if (Math.abs(z[0]) < fw && Math.abs(z[1]) < fh) any = true; } if (!any) return;
    let seq = []; for (let i = 0; i + 1 < n; i++) { const [x, y] = q[i], dx = q[i + 1][0] - x, dy = q[i + 1][1] - y, l = Math.hypot(dx, dy); if (l > 6) continue; const s = Math.max(1, Math.ceil(l / STEP)); for (let j = 0; j < s; j++) { const u = x + dx * j / s, v = y + dy * j / s, k = cellAt(u, v), e = seq[seq.length - 1]; if (e && e.k === k) { e.n += l / s; e.u = u; e.v = v; } else seq.push({ k, n: l / s, u0: u, v0: v, u, v }); } }
    for (let go = true; go;) { go = false; for (let i = 1; i + 1 < seq.length; i++) { const a = seq[i - 1], b = seq[i], c = seq[i + 1]; if (a.k >= 0 && a.k === c.k && b.n < .9) { a.n += b.n + c.n; a.u = c.u; a.v = c.v; seq.splice(i, 2); go = true; break; } if (b.n < .38 && a.k >= 0 && c.k >= 0 && adj(a.k, c.k)) { seq.splice(i, 1); go = true; break; } } }
    for (let i = 0; i < seq.length; i++) { if (seq[i].k < 0) continue; let j = seq.length - 1; while (j > i && seq[j].k !== seq[i].k) j--; if (j > i) { seq[i].u = seq[j].u; seq[i].v = seq[j].v; seq.splice(i + 1, j - i); } }
    if (seq.length > 1 && seq[0].n < .3) seq.shift(); if (seq.length > 1 && seq[seq.length - 1].n < .2 && dry(seq[seq.length - 1].k) && dry(seq[seq.length - 2].k)) seq.pop();
    let c = null; const shut = () => { if (c) runs.push(c); c = null; };
    seq.forEach((e, i) => { if (dry(e.k)) { if (c && !adj(c.p[c.p.length - 1], e.k)) shut(); if (!c) { const b = seq[i - 1]; c = { id, r, p: [], a: b && (b.k < 0 || cells[b.k].t === 'x') ? rim(e.k, b.u, b.v) : null, b: null }; } c.p.push(e.k); c.end = [e.u, e.v]; } else if (c) { const k = c.p[c.p.length - 1]; if (e.k >= 0 && cells[e.k].t === 's' && adj(k, e.k)) c.sea = e.k; else c.b = rim(k, e.u0, e.v0); c.end = null; shut(); } });
    /* 出海口剛好落在最後一塊陸地裡：接到最近的海格 */
    if (c && !r.up && !INLAND.includes(r.n)) { const k = c.p[c.p.length - 1], l = L[k].nb.filter(j => cells[j].t === 's').map(j => [Math.hypot(P[j][0] - q[n - 1][0], P[j][1] - q[n - 1][1]), j]).sort((x, y) => x[0] - y[0])[0]; if (l) c.sea = l[1]; } shut(); });
  runs.forEach(x => { x.s = o.only ? 99 - o.only.indexOf(x.r.n) * 3 + x.p.length * .1 : x.p.length + WT[x.r.k] + (x.sea != null ? .8 : 0); }); runs.sort((a, b) => b.s - a.s || a.id - b.id);
  const own = {}, out = [], here = new Set(runs.map(x => x.r.n)), land = cells.filter(c => c.t && !'sx'.includes(c.t)).length, cap = o.cap || Math.max(4, Math.round(land * .4)); let used = 0;
  const put = (x, p, z, a, b) => { p.forEach(k => { own[k] = x.r.n; }); used += p.length; out.push(Object.assign({ n: bare(x.r.n), p: z != null ? p.concat(z) : p }, a != null ? { a } : {}, b != null && z == null ? { b } : {}, b != null && z == null && !isLand(...pr.from(P[p[p.length - 1]][0] + S.DIR[b][0] * .9, P[p[p.length - 1]][1] + S.DIR[b][1] * R3 * .9)) ? { z: 1 } : {})); x.done = 1; };
  for (let i = 0; i < runs.length;) { const x = runs[i], up = x.r.up; if (x.done || x.no) { i++; continue; }
    if (up && here.has(up) && !Object.values(own).includes(up)) { if (runs.some(y => y.r.n === up && !y.done && !y.no)) { i++; continue; } }
    let p = x.p.slice(), a = x.a; x.no = 1;
    const hit = up ? p.findIndex(k => own[k] === up) : -1;
    if (hit >= 0) { let q = p.slice(0, hit); const t = q.reduce((m, k, j) => own[k] ? j : m, -1); if (t >= 0) { q = q.slice(t + 1); a = null; } if (q.length && used + q.length <= cap) { put(x, q, p[hit], a); i = 0; } continue; }
    const t = p.reduce((m, k, j) => own[k] ? j : m, -1); if (t >= 0) { p = p.slice(t + 1); a = null; }
    if (up && x.sea == null && x.b == null && p.length) { const k = p[p.length - 1], l = L[k].nb.filter(j => own[j] === up).map(j => [x.end ? Math.hypot(P[j][0] - x.end[0], P[j][1] - x.end[1]) : 0, j]).sort((m, n) => m[0] - n[0])[0]; if (l && used + p.length <= cap) { put(x, p, l[1], a); i = 0; } continue; }
    if ((p.length > 1 || p.length && x.sea != null && x.r.k !== 'r') && used + p.length <= cap) { put(x, p, x.sea, a, x.b); i = 0; }
  }
  return out;
}
/* 替現有的地圖補上河：內建戰場用核對過的路線，其他用真實河道現算 */
function addRivers(m) {
  if (!m.geo) return null; const T = (S.THEATRES || []).find(t => t.rv && t.rows.join() === m.rows.join() && t.geo.lon === m.geo.lon && t.geo.lat === m.geo.lat && t.geo.w === m.geo.w);
  const rv = T ? T.rv.map(v => Object.assign({}, v, { p: v.p.slice() })) : riversOn(m.geo, m.rows, m.c); if (!rv) return null; m.rv = rv; return S.mend(m);
}

/* ---------- 內建戰場 ---------- */
function theatre(id, np, seed, boxes) {
  const T = (S.THEATRES || []).find(t => t.id === id); if (!T) return null; const r = rng(seed), L = layout(T.rows), seat = { 2: { a: 0, d: 1 }, 3: { a: 0, b: 1, d: 2 }, 4: { a: 0, b: 1, c: 2, d: 3 } }[np];
  const map = { id, n: T.n, rows: T.rows, c: [...T.t].map((t, k) => ({ t, n: 0, h: 'abcd'.includes(T.h[k]) ? T.h[k] : null, g: +T.g[k] || 0 })), p: [], nm: T.nm.map(x => typeof x === 'number' ? T.nm[x] : x), geo: T.geo, city: [...T.w].map(c => AB.indexOf(c)) };
  if (T.rv) map.rv = T.rv.map(v => Object.assign({}, v, { p: v.p.slice() }));
  /* 沒有「商人與野蠻人」的河流板塊：換成一般板塊，河改用紙條標 */
  if (T.dry && !boxes.includes('tb')) { Object.keys(T.dry).forEach(k => { const c = map.c[k]; c.t = T.dry[k]; c.g = !c.h && 'gd'.includes(c.t) ? 2 : 0; }); S.mend(map); }
  finish(map, L, r, boxes, seat); return map;
}
/* 放數字、分座位、選中立國。多試幾種排法，挑首都產量最接近的一種 */
function finish(map, L, r, boxes, seat) {
  const base = map.c, np = Object.values(seat).filter(v => v != null).length; let best = null, bg = 1e9;
  for (let i = 0; i < 10 && bg > 2; i++) {
    const m = Object.assign({}, map, { c: base.map(c => ({ ...c })) }), left = m.c.filter(c => !c.h && !'sgdxb'.includes(c.t)).length; S.numberMap(m.c, L, r, boxes);
    ['a', 'b', 'c', 'd'].forEach(h => { const own = m.c.filter(c => c.h === h); if (seat[h] == null) { own.sort((a, b) => (PIP[b.n] || 0) - (PIP[a.n] || 0)).slice(0, 2).forEach(c => { c.g = 2; }); own.forEach(c => { c.h = 'n'; }); } else own.forEach(c => { c.h = String(seat[h]); }); });
    if (left > 6) neutrals(m, Math.min(4, Math.round(left / 5))); const p = S.starts(m, np).map(x => x.pip), g = p.length < np ? 90 : Math.max(...p) - Math.min(...p); if (g < bg) { bg = g; best = m; }
  }
  map.c = best.c; map.p = harbours(map, L, r);
}
/* 港口放在有大城的海岸 */
function harbours(map, L, r) {
  const types = shuffle(['any', 'any', 'any', 'any', 'wood', 'brick', 'wool', 'grain', 'ore'], r), out = [], cand = [], mouth = S.mouths(map); L.forEach(a => { if (map.c[a.k].t === 's') a.nb.forEach(j => { if (!'sx'.includes(map.c[j].t) && !mouth.has(j + '>' + a.k)) cand.push([a.k, j]); }); });
  const far = (a, b) => Math.hypot(L[a].x - L[b].x, (L[a].y - L[b].y) * R3), put = c => out.push({ k: c[0], d: c[1], t: types[out.length] }), by = l => shuffle(l, r).sort((a, b) => map.city[b[1]] - map.city[a[1]]);
  ['0', '1', '2', '3'].forEach(h => { const l = by(cand.filter(c => map.c[c[1]].h === h && !out.some(o => far(o.k, c[0]) < 1.4))); if (l.length) put(l[0]); });
  by(cand).forEach(c => { if (out.length < types.length && !out.some(o => far(o.k, c[0]) < 1.9 || o.d === c[1])) put(c); }); return out;
}
/* 自己框的地方：換算、分主場、放數字 */
function fromFrame(g, rows, np, seed, boxes) { const m = convert(g, { rows, boxes, seed, np }); if (!m) return null; m.rv = riversOn(g, rows, m.c); S.mend(m); finish(m, layout(rows), rng(seed), boxes, { a: 0, b: np > 1 ? 1 : null, c: np > 2 ? 2 : null, d: np > 3 ? 3 : null }); return m; }
/* 國家和大區域的中心與適合的一格寬度（度）。這些名字地名庫裡沒有，或會撞到別的地方 */
const PLACES = '美國 39 -97 8.4|中國 35 104 7.5|俄羅斯 58 95 17|加拿大 57 -97 12|巴西 -12 -53 6.6|澳洲 -26 134 6.4|印度 22 79 4.4|哈薩克 48 67 6.2|阿根廷 -38 -65 4.8|墨西哥 24 -102 4.6|印尼 -2.5 118 7|沙烏地阿拉伯 24 45 3.4|伊朗 32.5 54 3.2|蒙古 46.8 103 4.6|剛果 -3 23 3.4|阿爾及利亞 28 3 3.4|利比亞 27 17.5 2.6|蘇丹 15.5 30 2.8|南非 -29 25 2.6|歐洲 50 12 6.5|亞洲 33 95 15|非洲 3 20 10|北美 42 -98 10|南美 -20 -60 9|中東 28 46 6|東南亞 8 112 6.5|東亞 36 122 5.5|北歐 63 17 4.5|東歐 51 30 3.6|中亞 43 67 4.6|南亞 20 79 4.8|中南半島 16 103 2.6|德州 31.3 -99.3 2|加州 37.2 -119.6 1.9|夏威夷 20.6 -157.5 .9|挪威 64 12 2.4|智利 -36 -71 2.6|馬來西亞 4 109 2.4|巴爾幹 42.5 21.5 2.2|高加索 42 45 1.8|喬治亞 42.1 43.6 .9|英格蘭 52.7 -1.5 1|蘇格蘭 57 -4.3 .9|愛爾蘭 53.3 -7.8 .8|諾曼第 49 0 .55|伊比利半島 40 -4 2|朝鮮半島 38.3 127.3 1.4|韓國 36.3 127.9 .75|關東 35.9 139.7 .45|關西 34.7 135.6 .42|九州 32.7 130.9 .5|四國 33.7 133.4 .38|本州 36.5 138 1.4|北海道 43.3 142.8 .9|克里米亞 45.2 34.3 .55|台灣 23.7 121 .5|澎湖 23.57 119.6 .07|金門 24.45 118.36 .035|世界 20 11 38'.split('|').map(x => { const [n, a, b, z] = x.split(' '); return { n, lat: +a, lon: +b, z: +z }; });
const hints = () => world() ? PLACES.map(p => p.n).concat(D.nm.slice(0, 360).map(q => q.n)) : [];
const find = t => { if (!world() || !(t = String(t || '').trim().replace(/臺/g, '台'))) return null; const is = q => q.n === t, area = f => D.adm.find(f) || D.reg.find(f) || D.sea.find(f); const city = D.nm.find(is); return PLACES.find(is) || (city && city.w > 39 ? city : area(n => n === t) || city) || GOLD.concat(OIL).find(is) || (t.length > 2 && /[市縣省州區島國府都道郡]$/.test(t) ? find(t.slice(0, -1)) : null) || D.nm.find(q => q.n.startsWith(t)) || area(n => n.startsWith(t)) || D.nm.find(q => q.n.includes(t)) || null; };

Object.assign(S, { geo: { riversOn, addRivers, proj, pos, kmOf, flat, world, sample, convert, theatre, fromFrame, find, hints, my, iy, isLand, R3 } });
})(typeof window !== 'undefined' ? window : globalThis);
