/* 鋼鐵列島：規則引擎。整局 = 一串動作；fold（動作） 就得到目前局面，所以復原、同步、重播都不會打架。 */
(function (root) {
'use strict';
const S = root.SIL;
const { NATS, GOODS, AGES, LENS, IGS, CATS, LAWS, TRAITS, TRACKS, FOCUS, UNITS, TERRAIN, TAC, TAC_D, RESULTS, GOALS, PACTS, EVENTS, AMBS, COSTS } = S;
const by = (list, id) => list.find(x => x.id === id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const G = Object.fromEntries(GOODS.map(g => [g.id, g]));
const MB = 6; // 世界市場的基本買單與賣單

/* 可重現的亂數：種子寫在動作裡，每支手機算出來都一樣 */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(list, r) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const diceDeck = r => { const d = []; for (let i = 1; i < 7; i++) for (let j = 1; j < 7; j++) d.push([i, j]); return shuffle(d, r); };

/* ---------- 查詢 ---------- */
const nat = (s, id) => s.N[id];
const nm = (s, id) => id === 'x' ? '中立守軍' : (s.N[id] ? s.N[id].name : '?');
const list = s => s.order.map(id => s.N[id]);
const warsOf = (s, id) => s.wars.filter(w => w.a.includes(id) || w.d.includes(id));
const sideOf = (w, id) => w.a.includes(id) ? 'a' : w.d.includes(id) ? 'd' : null;
const enemies = (s, a, b) => s.wars.find(w => { const x = sideOf(w, a), y = sideOf(w, b); return x && y && x !== y; });
const occOf = (s, id) => s.occ.filter(o => o.by === id);
/* 地圖上某一格叫什麼：真實地圖用地名，其他用座標 */
const mapOf = s => { if (!s.map || !S.decode) return null; if (mapOf.k !== s.map) { mapOf.k = s.map; mapOf.m = S.decode(s.map); mapOf.L = mapOf.m ? S.layout(mapOf.m.rows) : []; } return mapOf.m; };
const where = (s, c) => { const m = c == null ? null : mapOf(s); return m && m.c[c] ? (m.nm && m.nm[c]) || S.coord(mapOf.L[c]) : ''; };
/* 這局的地圖有沒有河；某一格流過哪幾條 */
const hasRiver = s => { const m = mapOf(s); return m ? !!m.rv : !!s.cfg.riv; };
const riverAt = (s, c) => { const m = c == null ? null : mapOf(s); if (!m || !m.rv) return []; if (!mapOf.R || mapOf.R.k !== s.map) mapOf.R = { k: s.map, f: S.flow(m, mapOf.L) }; return mapOf.R.f[c] || []; };
/* ---------- 3.0：一方只能控制一方，網站記錢，也記城鎮放在哪裡 ----------
   開局的動作帶 v3 才打開，以前的存檔重播起來完全一樣。
   s.who[國] = 控制它的裝置；s.sites[交叉點] = { n 誰的, k 村莊或城市, cap 首都, o 被誰佔著 } */
const v3 = s => !!(s && s.cfg.v3), pc = s => !!(s && s.cfg.pc && S.core.B && verts(s)), dryland = c => !!c && !!c.t && c.t !== 's' && c.t !== 'x';
const verts = s => { if (!s.map || !S.cross) return null; const m = mapOf(s); if (!m) return null; if (verts.k !== s.map) { verts.k = s.map; verts.V = S.cross(m.rows); } return verts.V; };
const grace = s => s.cfg.grace != null ? s.cfg.grace : LENS[s.cfg.len].grace;
/* 有人玩的國家。沒人選的國家不等它，輪到也跳過；裝置不在線上、大家先跳過的（out）也一樣 */
const present = s => { const l = s.order.filter(i => s.who[i] && !(s.out && s.out[i])); return l.length ? l : s.order.slice(); };
const waitFor = s => present(s).filter(i => !s.ok[i]);
const holds = c => c.o || c.n;
const sitesOf = (s, id) => Object.keys(s.sites || {}).map(Number).filter(v => holds(s.sites[v]) === id);
/* 還沒放到地圖上的城鎮 */
const loose = (s, id) => { const o = { town: 0, city: 0 }; if (!v3(s) || !verts(s)) return o; const n = s.N[id]; ['town', 'city'].forEach(k => { o[k] = Math.max(0, n[k] - Object.values(s.sites).filter(c => c.n === id && !c.o && c.k === k).length); }); return o; };
/* 這個交叉點叫什麼：用旁邊產量最高的那一格的名字 */
const spot = (s, v) => { const V = verts(s), m = mapOf(s); if (!V || !V[v]) return ''; const l = V[v].c.filter(c => dryland(m.c[c])).sort((a, b) => (S.PIP[m.c[b].n] || 0) - (S.PIP[m.c[a].n] || 0) || a - b); return l.length ? where(s, l[0]) : ''; };
/* 為什麼這裡不能放；可以放就回傳空字串 */
function siteWhy(s, id, v, k) {
  const V = verts(s), q = V && V[v]; if (!q) return '這張圖不能放。';
  const m = mapOf(s), c = s.sites[v], left = loose(s, id);
  if (!q.c.some(x => dryland(m.c[x]))) return '城鎮要放在陸地旁邊。';
  if (c) { if (c.n !== id || c.o) return '這裡是別人的。'; if (c.k === 'city') return '這裡已經是城市了。'; return k === 'city' ? '' : '這裡已經有村莊了。'; }
  if (k === 'city' && !left.city) return '城市要從村莊升級。點一座你的村莊。';
  if (q.nb.some(j => s.sites[j])) return '太近了。城鎮和城鎮要隔兩段路。';
  const h = s.order.indexOf(id); if (s.step === 'S' && m.c.some(x => /^[0-3]$/.test(x.h || '')) && !q.c.some(x => m.c[x].h === String(h))) return '開局要放在自己的主場，就是你的顏色框起來的地方。';
  return '';
}
/* 幫忙挑位置：首都放在建議的地方，其他的挑產量高、種類多、離首都不遠的 */
function autoSites(s, id) {
  const V = verts(s), m = mapOf(s), out = []; if (!V) return out; const t = Object.assign({}, s, { sites: Object.assign({}, s.sites) }), left = loose(s, id), seat = s.order.indexOf(id);
  const val = (v, cap) => { const c = V[v].c.map(k => m.c[k]).filter(x => dryland(x) && x.n && !x.g), have = new Set(Object.keys(t.sites).filter(j => t.sites[j].n === id).flatMap(j => V[j].c.map(k => m.c[k].t))), far = cap == null ? 0 : Math.hypot(V[v].x - V[cap].x, (V[v].y - V[cap].y) * .87); return c.reduce((a, x) => a + (S.PIP[x.n] || 0), 0) + new Set(c.map(x => x.t).filter(x => !have.has(x))).size * 1.3 - Math.max(0, far - 1.6) * 1.5; };
  const home = () => { const k = Object.keys(t.sites).find(j => t.sites[j].n === id && t.sites[j].cap); return k == null ? null : +k; };
  /* 開局有航線的國家，至少要有一座城鎮靠海 */
  const coast = v => V[v].c.some(k => m.c[k].t === 's'), port = v => TRAITS[s.N[id].trait].ship && coast(v) && !Object.keys(t.sites).some(j => t.sites[j].n === id && coast(j)) ? 6 : 0;
  for (const k of ['city', 'town']) for (let i = 0; i < left[k]; i++) {
    const cap = home(), st = cap == null && k === 'city' ? S.starts(m, s.order.length)[seat] : null, l = V.filter(v => !t.sites[v.i] && !siteWhy(t, id, v.i, k)).sort((a, b) => (st ? Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y) : 0) || val(b.i, cap) + port(b.i) - val(a.i, cap) - port(a.i) || a.i - b.i);
    if (!l.length) break; out.push([l[0].i, k]); t.sites[l[0].i] = Object.assign({ n: id, k }, k === 'city' && cap == null ? { cap: 1 } : {});
  }
  return out;
}
/* 誰控制這一格：插了旗看旗，沒插旗看主場 */
const holder = (s, k) => { const m = mapOf(s); if (!m || !m.c[k]) return null; return s.own[k] === '-' ? null : s.own[k] || (/^[0-3]$/.test(m.c[k].h || '') ? s.order[+m.c[k].h] || null : null); };
/* 這一格的中立守軍和叛軍 */
const guardAt = (s, k) => { const m = mapOf(s); return !m || !m.c[k] ? 0 : s.mob && s.mob[k] ? s.mob[k].g : s.gone[k] ? 0 : m.c[k].g; };
/* 港口：城鎮貼著港口片，或貼著通海的河 */
function portsOf(s, n) {
  if (!v3(s) || !verts(s)) return n.ports; const m = mapOf(s), V = verts(s), o = {};
  sitesOf(s, n.id).forEach(v => { const h = V[v].c; m.p.forEach(p => { if (h.includes(p.k) && h.includes(p.d)) o[p.t] = 1; }); if (h.some(k => riverAt(s, k).some(x => S.toSea(m, x.r)))) o.any = 1; }); return o;
}
/* 這回合每國拿什麼牌：{ 國: { 牌: 張數, any 自選 } }，lit 是有產出的格子 */
const YIELD = { f: [{ grain: 1 }, { grain: 2 }], w: [{ wood: 1 }, { wood: 1, paper: 1 }], p: [{ wool: 1 }, { wool: 1, cloth: 1 }], h: [{ brick: 1 }, { brick: 2 }], m: [{ ore: 1 }, { ore: 1, steel: 1 }], g: [{ any: 1 }, { any: 2 }] };
function yields(s) {
  const V = v3(s) && verts(s); if (!V) return null; const m = mapOf(s), got = {}, lit = {}, at = {}; s.order.forEach(i => { got[i] = {}; });
  for (const v in s.sites) { const c = s.sites[v]; if (Object.values(s.mob).some(x => x.v === +v)) continue; V[v].c.forEach(k => { (at[k] = at[k] || []).push(c); }); }
  const flood = s.ev && s.ev.id === 'flood';
  s.dice.forEach(d => { const num = d[0] + d[1], hit = {}; if (num === 7) return;
    m.c.forEach((c, k) => { if (c.n !== num || !at[k] || !YIELD[c.t] || guardAt(s, k) || s.rob0 === k || s.stop[k] || pc(s) && S.core.B.dead(s, k)) return;
      at[k].forEach(x => { const id = holds(x); if (s.own[k] && s.own[k] !== '-' && enemies(s, s.own[k], id)) return; const y = Object.assign({}, YIELD[c.t][x.o || x.k !== 'city' ? 0 : 1]); if (flood && c.t === 'f' && riverAt(s, k).length) y.grain++; for (const g in y) got[id][g] = (got[id][g] || 0) + y[g]; hit[id] = 1; (lit[id] = lit[id] || {})[k] = 1; }); });
    /* 科技 3 級：這一擲什麼都沒拿到，自選 1 張 */
    s.order.forEach(i => { if (!hit[i] && s.N[i].s >= 3 && sitesOf(s, i).length) got[i].any = (got[i].any || 0) + 1; }); });
  return { got, lit };
}
/* 圍城：旁邊的陸地要佔下 2 格（只有 1 格就佔 1 格）才攻得下。有要塞的要全部佔滿 */
const siege = (s, v, by) => { const V = verts(s), m = mapOf(s), l = V[v].c.filter(k => dryland(m.c[k])); return { has: l.filter(k => s.own[k] === by).length, need: s.sites[v] && s.sites[v].f ? l.length : Math.min(2, l.length) }; };

const fight = (s, c) => { const m = mapOf(s), n = where(s, c); return m.c[c].t === 's' ? (/[海灣洋峽]$/.test(n) ? n + '海戰' : n + ' 海戰') : /^[A-K]\d/.test(n) ? n + ' 之戰' : n + '之戰'; };
const ageOf = (len, round) => { const a = LENS[len].a; return round <= a[0] ? 0 : round <= a[0] + a[1] ? 1 : 2; };

/* 特質 + 法律 + 國策 + 國力 + 條約，全部加總 */
function fx(s, n) {
  const o = { take: [], ig: {}, rate: .5 };
  const add = f => { for (const k in f) {
    if (k === 'take') o.take.push(f.take);
    else if (k === 'rate') o.rate = f.rate;
    else if (k === 'ig') for (const g in f.ig) o.ig[g] = (o.ig[g] || 0) + f.ig[g];
    else o[k] = (o[k] || 0) + f[k]; } };
  add(TRAITS[n.trait].fx);
  CATS.forEach(c => add(LAWS[c.id][n.laws[c.id]].fx));
  n.done.forEach(id => add(by(FOCUS, id).fx || {}));
  if (n.t >= 1) add({ tax: 1 });
  if (n.t >= 2) add({ port: 1 });
  if (n.t >= 3) add({ tax: 1 });
  if (n.t >= 5) add({ take: '自選原料 1 張' });
  if (n.p >= 2) add({ land: 1 });
  if (n.p >= 4) add({ land: 1 });
  if (n.p >= 5) add({ supply: 2 });
  if (n.s >= 2) add({ nav: 1 });
  if (n.s >= 4) add({ nav: 1 });
  if (n.canal) add({ tax: n.canal });
  s.pacts.forEach(p => { if ((p.k === 'trade' || p.k === 'river') && (p.a === n.id || p.b === n.id)) add({ tax: 1 }); });
  s.trib.forEach(t => { if (t.from === n.id) add({ tax: -2 }); if (t.to === n.id) add({ tax: 2 }); });
  return o;
}

/* 議會：各集團的勢力與心情 */
function clout(s, n) {
  const a = s.age, war = warsOf(s, n.id).length > 0;
  const w = { land: [6, 4, 2][a], ind: 1 + n.t, mil: 1 + n.p + (war ? 2 : 0), int: 1 + n.s, uni: a + Math.floor(n.city / 2) };
  const sum = Object.values(w).reduce((x, y) => x + y, 0);
  return Object.fromEntries(IGS.map(g => [g.id, w[g.id] / sum]));
}
function lawMood(s, n, laws, i) {
  let v = 0;
  CATS.forEach(c => { const L = LAWS[c.id][laws[c.id]]; v += L.like[i]; if (L.old && s.age > 0 && i !== 0 && i !== 2) v -= s.age; });
  return v;
}
function mood(s, n, id) {
  const i = IGS.findIndex(g => g.id === id);
  return clamp(lawMood(s, n, n.laws, i) + (n.ig[id] || 0) + (fx(s, n).ig[id] || 0), -8, 8);
}
function weight(s, n) { const c = clout(s, n); return IGS.reduce((t, g) => t + c[g.id] * mood(s, n, g.id), 0); }
/* 穩定每回合往「目標值」走 1 格（差 4 以上走 2 格）。目標 = 5 + 議會滿意度 + 政策 - 戰爭疲勞 */
function drift(s, n) {
  const f = fx(s, n), W = weight(s, n), l = [['基準', 5]];
  const p = Math.round(W * .7); l.push([p > 0 ? '議會滿意' : p < 0 ? '議會不滿' : '議會持平', p]);
  if (f.stab) l.push(['政策與特質', f.stab]);
  let w = 0;
  if (!f.nowear) warsOf(s, n.id).forEach(x => { if (x.id !== 'ww') w -= x.a.includes(n.id) ? 2 + (f.weary ? 1 : 0) : (s.round - x.r >= 2 ? 1 : 0); });
  if (w) l.push(['戰爭疲勞', w]);
  if (n.inf >= 8) l.push(['國際圍堵', -1]);
  const goal = clamp(l.reduce((t, x) => t + x[1], 0), 0, 10), gap = goal - n.stab;
  return { v: Math.sign(gap) * (Math.abs(gap) >= 4 ? 2 : Math.min(1, Math.abs(gap))), goal, l, W };
}
/* 立法成功率 */
function lawChance(s, n, cat, id, extra) {
  const c = clout(s, n), old = Object.assign({}, n.laws), neu = Object.assign({}, n.laws, { [cat]: id });
  const sup = IGS.reduce((t, g, i) => t + c[g.id] * (lawMood(s, n, neu, i) - lawMood(s, n, old, i)), 0);
  return Math.round(clamp(50 + 14 * sup + (fx(s, n).law || 0) + 10 * (extra || 0) + 15 * (n.tries[cat + id] || 0) + (n.stab >= 8 ? 10 : 0), 5, 95));
}
const spyChance = (s, n, t) => clamp(50 + 10 * (n.s - t.s), 20, 90);
const cabCost = (n, base) => base + n.cab;

/* 市場 */
const raw = (g, b, a) => clamp(G[g].base * (1 + .75 * (b - a) / Math.min(b, a)), .25 * G[g].base, 1.75 * G[g].base);
const toPrice = v => Math.max(1, Math.round(v));
const price = (s, g) => toPrice(raw(g, s.mk[g].b, s.mk[g].s));
/* 現在的牌價比上回合最後漲了多少，負的是跌 */
const swing = (s, g) => price(s, g) - s.mk[g].c;
/* 市場自己會動：先記下最後的牌價，往平常的價錢退一半，再隨機漲跌。mv 是動得比較大的局，第 1 回合就開始動 */
function stir(s, r, dem) {
  const w = s.cfg.mv ? 2 : 1, jog = () => Math.floor(r() * (2 * w + 1)) - w, pull = v => MB + Math.trunc((v - MB) / 2);
  GOODS.forEach(g => { const m = s.mk[g.id]; m.c = price(s, g.id); m.b = Math.max(3, pull(m.b) + jog() + (dem[g.id] || 0)); m.s = Math.max(3, pull(m.s) + jog()); });
}
/* q > 0 買，q < 0 賣；逐張計價，買越多越貴。沒港口賣價少 £1，專用港多 £1 */
function quote(s, n, g, q) {
  const f = fx(s, n), m = s.mk[g], P = portsOf(s, n), port = P[g] ? 1 : P.any || f.port ? 0 : -1; let b = m.b, a = m.s, sum = 0; const each = [];
  const first = !(n.tr[g]);
  for (let i = 0; i < Math.abs(q); i++) {
    let p;
    if (q > 0) { b++; p = toPrice(raw(g, b, a)) + (n.inf >= 5 ? 1 : 0); if (first && i === 0) p += f.buy1 || 0; }
    else { a++; p = toPrice(raw(g, b, a)) + port; if (first && i === 0) p += f.sell1 || 0; }
    p = Math.max(1, p); each.push(p); sum += p;
  }
  return { sum: q > 0 ? -sum : sum, each, b, s: a };
}

/* 一整車買賣合計：正的是收錢，負的是付錢 */
const bill = (s, n, l) => l.reduce((t, [g, q]) => t + (G[g] && q && !(q < 0 && fx(s, n).nosell) && !(n.tr[g] && n.tr[g] !== (q > 0 ? 'b' : 's')) ? quote(s, n, g, q).sum : 0), 0);

/* 造價（已套用這個國家的折扣和本回合事件） */
function costs(s, n) {
  const f = fx(s, n), e = s.ev && s.ev.id, out = [];
  const cut = (c, k, v) => { if (c[k] && v) { c[k] = Math.max(0, c[k] + v); if (!c[k]) delete c[k]; } };
  COSTS.forEach(x => {
    if (x.age > s.age || (x.riv && !hasRiver(s))) return;
    const c = Object.assign({}, x.c), note = [];
    if (x.id === 'ship' || x.id === 'fleet') { cut(c, 'wool', f.shipWool || 0); if (e === 'navy') cut(c, 'wool', -1); }
    if (x.id === 'rail' && e === 'rail') cut(c, 'wood', -1);
    if ((x.id === 'rail' || x.id === 'ship') && n.s >= 1) note.push('每回合第一段再少付 1 張');
    if (x.id === 'town') { cut(c, 'brick', f.townBrick || 0); if (e === 'migr') cut(c, 'wool', -1); }
    if (x.id === 'city') { cut(c, 'ore', f.cityOre || 0); cut(c, 'grain', f.cityGrain || 0); }
    if (x.id === 'inf') { cut(c, 'wool', f.unitWool || 0); if (f.draft) note.push('每回合第一支只要 1 羊毛'); if (e === 'arms') note.push('這回合可用 £4 買 1 支'); }
    if (x.id === 'up') { cut(c, 'wool', (f.unitWool || 0) + (f.upWool || 0)); note.push(n.p >= 3 && s.age > 0 ? '最高到精銳師' : '最高到正規師'); }
    if (x.id === 'arm') cut(c, 'wool', f.unitWool || 0);
    if (x.id === 'bridge') note.push('蓋在河穿過的邊線，算 1 段鐵路');
    if (x.id === 'art' && n.p < 1) note.push('軍政要先到 1 級');
    out.push({ id: x.id, n: x.n, c, was: x.c, note, cut: JSON.stringify(c) !== JSON.stringify(x.c) });
  });
  TRACKS.forEach(t => {
    const lv = n[t.id] + 1; if (lv > 5) return;
    let q = lv; if (f.early && lv === 2) q--; if (t.id === 's' && f.sci) q--; if (e === 'elec') q--; if (t.id === 's' && e === 'exile') q -= 2;
    q = Math.max(1, q);
    out.push({ id: t.id, n: `${t.n}升到 ${lv} 級`, c: { [t.g]: q }, was: { [t.g]: lv }, cut: q !== lv, note: [lv > AGES[s.age].cap ? `要等到${AGES[s.age + 1].n}` : t.d[lv]], lock: lv > AGES[s.age].cap });
  });
  return out;
}

/* 分數明細 */
function vp(s, n, fin) {
  const l = [], occ = occOf(s, n.id).length, f = fx(s, n);
  if (n.town) l.push(['村莊', n.town]);
  if (n.city) l.push(['城市', n.city * 2]);
  if (occ) l.push(['佔領的城鎮', occ * (f.occ ? 2 : 1)]);
  const m = TRACKS.filter(t => s.metro[t.id] === n.id).length; if (m) l.push(['世界都市', m * 2]);
  if (s.title.rail === n.id) l.push(['鐵路大王', 2]);
  if (s.title.army === n.id) l.push(['陸軍第一', 2]);
  if (s.title.sea === n.id) l.push(['海上霸主', 2]);
  if (n.vx) l.push(['威望（國策、大會、戰爭、事件）', n.vx]);
  if (fin) {
    if (n.pick != null && s.cfg.amb) l.push([`野心「${by(AMBS, n.amb[n.pick]).n}」`, ambOk(s, n) ? 3 : 0]);
    if (f.peace && !n.started) l.push(['議會同盟：從未主動開戰', f.peace]);
    const p = Math.floor(n.inf / 3); if (p) l.push(['惡名', -p]);
  }
  return { v: l.reduce((t, x) => t + x[1], 0), l };
}
function ambOk(s, n) {
  if (n.pick == null) return false;
  const blitz = s.cfg.len === 'blitz', id = n.amb[n.pick];
  switch (id) {
    case 'fact': return n.t >= (blitz ? 4 : 5);
    case 'lab': return n.s >= (blitz ? 4 : 5);
    case 'iron': return n.army >= 12;
    case 'fleet': return n.ship >= 10;
    case 'rail': return s.title.rail === n.id;
    case 'sun': return n.town + n.city + occOf(s, n.id).length >= 8;
    case 'light': return n.laws.gov === 'rep' && n.laws.soc === 'ins';
    case 'crown': return !n.gov0;
    case 'dove': return !n.started && !n.lostw;
    case 'rock': return n.low > 3;
    case 'plan': return n.done.length >= ({ std: 8, short: 6, blitz: 4 })[s.cfg.len];
    case 'bank': if (v3(s)) return n.gold >= 20; return !!n.ambOk;
    default: return !!n.ambOk;
  }
}
/* GDP:一回合期望產出 × 現在的牌價，單位百萬鎊，只拿來排名和看爽的 */
function gdp(s, n) {
  const rolls = s.cfg.rolls, avg = GOODS.slice(0, 5).reduce((t, g) => t + raw(g.id, s.mk[g.id].b, s.mk[g.id].s), 0) / 5;
  return Math.round(((n.town * 3 + n.city * 6 + occOf(s, n.id).length * 3) * 3.2 / 36 * rolls * avg + n.t * 3 + n.s * 2 + n.p) * 4);
}
function taxOf(s, n) {
  const f = fx(s, n), m = s.rmod || {}, l = [];
  const base = Math.floor((n.town + n.city) * f.rate); l.push(['城鎮', base]);
  if (f.tax) l.push(['國力與政策', f.tax]);
  if (m.taxAdd) l.push(['本回合事件', m.taxAdd]);
  if (n.stab >= 8) l.push(['國家團結', 1]);
  if (n.stab <= 3) l.push(['社會動盪', -1]);
  let v = Math.max(0, l.reduce((t, x) => t + x[1], 0));
  if (m.half) { const h = Math.floor(v / 2); l.push(['減半', h - v]); v = h; }
  return { v, l };
}
/* 擲出 7 時誰被罷工：穩定最低，同分取分數高的 */
function unrest(s) { return list(s).slice().sort((a, b) => a.stab - b.stab || vp(s, b).v - vp(s, a).v)[0]; }

/* ---------- 戰鬥 ---------- */
function force(u, w) {
  const a = [];
  UNITS.forEach(t => { for (let i = 0; i < (u[t.id] || 0); i++) a.push(t.v); });
  a.sort((x, y) => y - x);
  const use = a.slice(0, w), sum = use.reduce((x, y) => x + y, 0);
  return { all: a.reduce((x, y) => x + y, 0), cnt: a.length, use: use.length, sum: u.cut ? Math.ceil(sum / 2) : sum };
}
function calc(s, b) {
  const T = by(TERRAIN, b.ter), sea = b.ter === 'sea', A = b.A, D = b.D;
  const na = s.N[b.a], nd = s.N[b.d], fa = na ? fx(s, na) : {}, fd = nd ? fx(s, nd) : {};
  const wa = A.amph && !sea ? 1 + Math.min(2, A.fl || 0) : T.w + (sea ? 0 : (b.dir || 1) - 1), wd = T.w;
  const la = [], ld = [];
  let use = [0, 0], cnt = [0, 0], all = [0, 0];
  if (sea) {
    const x = Math.min(wa, A.fl || 0), y = Math.min(wd, D.fl || 0);
    use = [x, y]; cnt = all = [A.fl || 0, D.fl || 0]; la.push(['艦隊', x]); ld.push(['艦隊', y]);
    if (fa.nav) la.push(['科技', fa.nav]); if (fd.nav) ld.push(['科技', fd.nav]);
  } else {
    const x = force(A, wa), y = force(D, wd);
    use = [x.use, y.use]; cnt = [x.cnt, y.cnt]; all = [x.all, y.all];
    la.push([A.cut ? '部隊（被包圍，減半）' : '部隊', x.sum]); ld.push([D.cut ? '部隊（被包圍，減半）' : '部隊', y.sum]);
    if (A.art) la.push(['砲兵群', 2 + (fa.art || 0)]);
    if (fa.land) la.push(['軍政', fa.land]); if (fd.land) ld.push(['軍政', fd.land]);
    if (fa.atk) la.push(['法律', fa.atk]);
    if (fa.armor && A.arm) la.push(['裝甲突破', 1]);
    if (A.low) la.push(['補給不足', -2]);
    if (A.amph && !fa.amph) la.push(['兩棲登陸', -2]);
    if (A.river && !(s.ev && s.ev.id === 'cold')) la.push(['渡河', -1]);   // 酷寒嚴冬時河面結冰，走過去就好
    if (T.d) ld.push([T.n, T.d]);
    if (D.fort) ld.push(['要塞', 2 + (fd.fort || 0)]);
    if (D.trench) ld.push(['戰壕', 1 + (fd.trench || 0)]);
    if (D.home && fd.home) ld.push(['保衛家園', fd.home]);
    if (fd.def) ld.push(['議會同盟', fd.def]);
    if (s.rmod && s.rmod.atk) la.push(['酷寒嚴冬', s.rmod.atk]);
  }
  if (na && na.stab <= 3) la.push(['國內動盪', -1]); if (nd && nd.stab <= 3) ld.push(['國內動盪', -1]);
  const air = (A.air || 0) - (D.air || 0);
  if (air > 0) la.push(['制空優勢', Math.min(3, air)]); if (air < 0) ld.push(['制空優勢', Math.min(3, -air)]);
  if (A.nuke) la.push(['原子計畫', 6]);
  const sum = l => l.reduce((t, x) => t + x[1], 0);
  return { a: sum(la), d: sum(ld), la, ld, wa, wd, use, cnt, all, adv: sum(la) - sum(ld) };
}
const tacOk = (b, i) => i === 0 || (i === 1 && ((b.dir || 1) > 1 || (b.A.arm || 0) > 0)) || (i === 2 && (!!b.A.art || (b.A.air || 0) > 0));
const resOf = m => RESULTS.find(r => m >= r.min);
/* 2d6 對 2d6 的精確機率 */
const DIFF = (() => { const w = {}; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) for (let c = 1; c < 7; c++) for (let d = 1; d < 7; d++) { const k = a + b - c - d; w[k] = (w[k] || 0) + 1 / 1296; } return w; })();
function odds(adv) {
  const o = {}; RESULTS.forEach(r => o[r.id] = 0);
  for (const k in DIFF) o[resOf(+k + adv).id] += DIFF[k];
  o.win = o.crush + o.break + o.costly; return o;
}

/* ---------- 改變局面 ---------- */
const say = (s, k, t, n) => { s.log.push({ r: s.round, y: s.year, k, t, n: n || null }); };
const setStab = (n, d) => { n.stab = clamp(n.stab + d, 0, 10); n.low = Math.min(n.low, n.stab); };
const setInf = (n, d) => { n.inf = clamp(n.inf + d, 0, 20); };
const setTens = (s, d) => { s.tens = clamp(s.tens + d, 0, 100); };
const gain = (s, n, v) => { n.gold = clamp((n.gold || 0) + v, 0, 999); };
const demand = (s, o, k) => { for (const g in o) s.mk[g][k] += o[g]; };
function titles(s) {
  const top = (key, min, slot) => {
    const v = list(s).map(n => [n.id, n[key]]).sort((a, b) => b[1] - a[1]), best = v[0][1], held = s.title[slot];
    if (best < min) s.title[slot] = null;
    else if (v.filter(x => x[1] === best).length === 1) s.title[slot] = v[0][0];
    else if (!held || s.N[held][key] < best) s.title[slot] = null;
  };
  top('army', LENS[s.cfg.len].arm, 'army'); top('ship', 4, 'sea'); if (v3(s)) top('rail', 5, 'rail');
}
function metros(s) {
  TRACKS.forEach(t => {
    const h = s.metro[t.id];
    if (h && s.N[h][t.id] < 4) s.metro[t.id] = null;
    list(s).forEach(n => { const c = s.metro[t.id]; if (n[t.id] >= 4 && (!c || (c !== n.id && n[t.id] > s.N[c][t.id]))) { s.metro[t.id] = n.id; say(s, 'gold', `${n.name}的${t.n}傲視世界，建成世界都市。`, n.id); } });
  });
}
function enforce(s, goal, win, lose) {
  const w = s.N[win], l = s.N[lose], g = by(GOALS, goal); if (!w || !l || !g) return;
  /* 3.0：割讓哪一座由勝方在地圖上挑，賠款網站直接轉帳 */
  const pick = (goal === 'town' || goal === 'city') && v3(s) && Object.values(s.sites).some(c => c.n === lose && c.k === goal && !c.o); if (pick) s.give.push({ id: 'g' + s.log.length + goal, by: win, from: lose, k: goal });
  if (goal === 'town' && l.town && !pick) { l.town--; w.town++; }
  if (goal === 'city' && l.city && !pick) { l.city--; w.city++; }
  if (v3(s) && (goal === 'gold' || goal === 'free')) { const ask = goal === 'gold' ? 6 : 3, v = Math.min(ask, l.gold); gain(s, l, -v); gain(s, w, v); s.due.push(`${l.name}付了 £${v} 給${w.name}。${v < ask ? `還差 £${ask - v}，用資源卡抵，1 張抵 £2。` : ''}`); return; }
  if (goal === 'tribute') s.trib.push({ from: lose, to: win, r: 3 });
  if (goal === 'humil') { w.vx++; l.vx--; }
  if (goal === 'disarm') { if (pc(s)) { S.core.B.trim(s, lose, 2); for (const v in s.sites) if (s.sites[v].n === lose) delete s.sites[v].f; } else l.army = Math.min(l.army, 2); }
  s.due.push(`${w.name}對${l.name}執行「${g.n}」：${g.t}`);
}
/* 換旗。打仗換來的先記下戰前是誰的，戰爭結束才還得回去 */
function seize(s, w, c, by) { if (w && !(c in w.was)) w.was[c] = s.own[c] || ''; s.own[c] = by; }
/* 打開 3.0 的欄位。w 是開局的裝置，一開始每一國都歸它管，朋友進來再認領 */
function open3(s, d) {
  s.cfg.v3 = d.v3 > 1 ? 2 : 1; s.want = []; s.lent = {}; s.out = {}; s.who = {}; s.ok = {}; s.sites = {}; s.rob = s.rob0 = null; s.stop = {}; s.mob = {}; s.asks = []; s.duel = null; s.give = []; s.vote = {};
  s.order.forEach(i => { const g = d.gold && d.gold[i]; s.who[i] = (d.own ? d.own[i] : d.w) || null; s.N[i].gold = g != null ? clamp(g | 0, 0, 999) : s.cfg.len === 'blitz' ? 6 : 3; s.N[i].rail = 0; });
}
function startWar(s, p, id) {
  const ws = {}; [...p.a, ...p.d].forEach(x => { ws[x] = 5 + Math.floor(s.N[x].stab / 2); });
  s.wars.push({ id, a: p.a, d: p.d, goals: p.goals, ws, r: s.round, was: {} });
  s.N[p.a[0]].started++;
  setTens(s, 10);
  say(s, 'war', `${p.a.map(x => nm(s, x)).join('、')}向${p.d.map(x => nm(s, x)).join('、')}開戰。`, p.a[0]);
}

/* 宣戰的揭曉。4.2 起（all）：守方答了、其他國家也都選完，才一起揭曉，什麼時候揭曉跟攻方是不是在嚇人沒有關係。
   以前的宣戰沒有 all：有一邊退讓就馬上揭曉，照原來的算，舊戰局重播才會一樣 */
function settle(s) { const p = s.play; if (!p || !p.pa || !p.pd) return s; if ((p.all || p.pa === 'war' && p.pd === 'war') && present(s).some(i => i !== p.a[0] && i !== p.d[0] && p.side[i] === undefined)) return s; const n = s.due.length; H.fin(s, {}); if (s.lastPlay) { Object.assign(s.lastPlay, { id: p.id, g: p.goals[0].g }); headline(s, s.lastPlay.k, p, p.id, n); } return s; }
/* 有人回答了（選邊、守方的回答、攻方收回）。大家本來就都按好了、只差這個回答，就接著往下走，不然沒有人有按鈕可以按。
   新的回答才有 seed，以前的沒有，照原來的算 */
const told = (s, d) => { settle(s); return !s.play && d.seed != null ? flow(s, d.seed) : s; };
/* 號外：宣戰有結果就記一則。只給畫面用（press.js），規則不看它，所以舊戰局算出來還是一樣。
   k：war 開戰、dback 守方答應、aback 攻方收手、both 都退讓、raid 不宣而戰。a、d 是兩邊的國家，第一個帶頭，後面是盟友。g 是攻方要什麼，due 是這一則要在桌上做的事 */
function headline(s, k, p, id, n) { (s.press = s.press || []).push({ id, k, y: s.year, age: s.age, a: p.a.slice(), d: p.d.slice(), g: p.goals.filter(x => x.by === p.a[0]).map(x => x.g), due: s.due.slice(n) }); }
/* 國力以外，蓋了什麼會改哪個數字 */
const BUILT = { ship: n => { n.ship++; }, fleet: n => { n.ship++; }, inf: n => { n.army++; }, up: n => { n.army++; }, arm: n => { n.army += 3; } };

const H = {
  new(_, d, a) {
    const L = LENS[d.len] ? d.len : 'std', len = LENS[L], r = rng(d.seed), blitz = L === 'blitz';
    const s = { v: 1, id: d.id, name: d.name, cfg: Object.assign({ len: L, rolls: d.rolls || len.rolls, amb: d.amb !== false, nuke: d.nuke !== false }, d.riv ? { riv: 1 } : {}, d.mv ? { mv: 1 } : {}),
      order: d.nats.map(n => n.id), N: {}, round: 1, step: 'S', turn: 0, age: ageOf(L, 1), year: len.y[0], last: len.y.length,
      mk: {}, tens: len.t0, ev: null, evq: [0, 1, 2].map(i => shuffle(EVENTS.filter(e => e.age === i && (!e.riv || d.riv)).map(e => e.id), r)), dq: [], dice: [],
      own: {}, gone: {}, play: null, wars: [], pacts: [], occ: [], trib: [], bat: null, bats: [], due: [], ww: null, over: false, led: null, log: [],
      title: { rail: null, army: null, sea: null }, metro: { t: null, p: null, s: null }, map: d.map || null, rmod: {}, medals: [] };
    GOODS.forEach(g => { s.mk[g.id] = { b: MB, s: MB, h: [], c: g.base }; });
    const pool = shuffle(AMBS.map(x => x.id), r);
    d.nats.forEach((x, i) => {
      const T = TRAITS[x.trait] || TRAITS.land;
      s.N[x.id] = { id: x.id, name: x.name, who: x.who || '', trait: TRAITS[x.trait] ? x.trait : 'land',
        laws: Object.fromEntries(CATS.map((c, j) => [c.id, T.laws[j]])),
        stab: T.stab || 6, low: T.stab || 6, pp: 2, inf: 0, town: (blitz ? 3 : 2) + (T.town || 0), city: blitz ? 2 : 1, t: blitz ? 2 : 0, p: blitz ? 2 : 0, s: blitz ? 2 : 0,
        army: (blitz ? 6 : 3) + (T.army || 0), ship: T.ship || 0, ig: {}, fc: null, fl: 0, done: [], vx: 0, started: 0, won: 0, lostw: 0, gov0: 0, cab: 0, tr: {}, tries: {}, canal: 0, ports: {},
        amb: [pool[(i * 2) % pool.length], pool[(i * 2 + 1) % pool.length]], pick: null, ambOk: false, hist: [] };
      if (blitz) Object.assign(s.N[x.id].laws, { econ: 'inter', soc: 'fact' });
    });
    if (d.v3) { open3(s, d); if (d.grace != null) s.cfg.grace = clamp(d.grace | 0, 0, 3); if (d.pc && S.core.B && verts(s)) S.core.B.open(s, 1, d.pc); }
    titles(s);
    say(s, 'gold', `「${s.name}」開局，${s.order.length} 個列強登場。`);
    return s;
  },

  next(s, d, a) {
    if (d.at !== at(s) || s.over) return s;
    if (a && firm(s) && s.step !== 'C') return s;   // 要等大家都按好了（ok），不能自己往下按
    if (firm(s)) s.asks = s.asks.filter(q => q.k !== 'trap');
    if (v3(s) && (s.duel || s.play && (s.step === 'D' || s.step === 'C' && s.play.all && present(s).includes(seat(s))))) return s;   // 有人還沒回答，先等他。守方答應付錢以後，不會先輪到他把錢花掉
    if (s.step === 'S') { say(s, 'era', `${AGES[s.age].n}開始。`); const r = rng(d.seed); if (pc(s)) S.core.B.start(s); if (s.cfg.mv) stir(s, r, {}); return dawn(s, r); }
    if (s.step === 'A') { s.step = 'B'; return s; }
    if (s.step === 'B') { s.step = 'C'; s.turn = 0; while (v3(s) && !present(s).includes(seat(s))) s.turn++; return s; }
    if (s.step === 'C') { do { if (s.turn < s.order.length - 1) s.turn++; else { s.step = 'D'; } } while (v3(s) && s.step === 'C' && !present(s).includes(seat(s))); return s; }
    if (s.step === 'D') { ledger(s, rng(d.seed)); s.step = 'E'; return s; }
    if (s.step === 'E') {
      if (s.round >= s.last) return finale(s);
      const old = s.age; s.round++; s.age = ageOf(s.cfg.len, s.round); s.year = LENS[s.cfg.len].y[s.round - 1];
      if (s.age !== old) say(s, 'era', `${AGES[s.age].n}開始。`);
      return dawn(s, rng(d.seed));
    }
    return s;
  },

  evwin(s, d) {
    const n = s.N[d.n], e = s.ev && by(EVENTS, s.ev.id); if (!n || !e || !e.fx.bid || s.ev.win) return s;
    s.ev.win = d.n; n.vx++; if (v3(s) && d.v > 0) gain(s, n, -d.v); if (e.fx.canal) n.canal++; else setStab(n, 1);
    say(s, 'gold', `${n.name}得標「${e.n}」。`, n.id); return s;
  },
  evfail(s, d) {
    const n = s.N[d.n]; if (!n || !s.ev || s.ev.fail.includes(d.n)) return s;
    s.ev.fail.push(d.n); setStab(n, -1); say(s, 'bad', `${n.name}糧倉空了，市集出現搶糧。`, n.id); return s;
  },

  law(s, d) {
    const n = s.N[d.n], L = LAWS[d.cat] && LAWS[d.cat][d.to]; if (!n || !L || n.laws[d.cat] === d.to || (L.age || 0) > s.age) return s;
    const pay = cabCost(n, 3) + (d.x || 0); if (n.pp < pay || n.cab >= 3) return s;
    const ch = lawChance(s, n, d.cat, d.to, d.x), ok = d.roll < ch;
    n.pp -= pay; n.cab++;
    n.res = { r: s.round, ok, ch, roll: d.roll, n: L.n, bad: false };
    if (ok) {
      const old = LAWS[d.cat][n.laws[d.cat]];
      IGS.forEach((g, i) => { const v = L.like[i] - old.like[i]; if (v) n.ig[g.id] = clamp((n.ig[g.id] || 0) + (v > 0 ? 1 : -1), -4, 4); });
      n.laws[d.cat] = d.to; delete n.tries[d.cat + d.to]; if (d.cat === 'gov') n.gov0++;
      say(s, 'law', `${n.name}議會通過「${L.n}」。`, n.id);
    } else {
      n.tries[d.cat + d.to] = (n.tries[d.cat + d.to] || 0) + 1;
      if (d.roll >= 92) { setStab(n, -1); n.res.bad = true; say(s, 'bad', `${n.name}想推「${L.n}」，街頭先鬧了起來。`, n.id); }
      else say(s, 'law', `${n.name}的「${L.n}」在議會卡關。`, n.id);
    }
    return s;
  },
  cab(s, d) {
    const n = s.N[d.n]; if (!n || n.cab >= 3) return s;
    const base = { feed: 0, prop: 1, supp: 1, envoy: 1, spy: 2 }[d.k]; if (base == null) return s;
    const pay = cabCost(n, base); if (n.pp < pay) return s;
    if (d.k === 'spy') {
      const t = s.N[d.to]; if (!t || t === n) return s;
      const ch = spyChance(s, n, t), ok = d.roll < ch;
      n.pp -= pay; n.cab++; n.res = { r: s.round, ok, ch, roll: d.roll, n: d.w === 'steal' ? '竊取物資' : '煽動民眾', spy: 1, to: d.to };
      if (ok) { if (d.w !== 'steal') setStab(t, -1); say(s, 'spy', d.w === 'steal' ? `有人潛入${t.name}的倉庫，少了 1 張牌。` : `${t.name}街頭出現來路不明的傳單，穩定 −1。`, t.id); }
      else { setInf(n, 1); say(s, 'spy', `${n.name}的間諜在${t.name}被逮，惡名 +1。`, n.id); }
      return s;
    }
    n.pp -= pay; n.cab++;
    if (d.k === 'feed') { setStab(n, 1); say(s, 'law', `${n.name}發放布和麵包，穩定 +1。`, n.id); }
    if (d.k === 'prop') { const g = by(IGS, d.g); if (g) { n.ig[g.id] = clamp((n.ig[g.id] || 0) + 3, -4, 4); say(s, 'law', `${n.name}向${g.n}示好。`, n.id); } }
    if (d.k === 'supp') { setStab(n, 1); ['uni', 'int'].forEach(g => { n.ig[g] = clamp((n.ig[g] || 0) - 2, -4, 4); }); say(s, 'bad', `${n.name}派警察清場，廣場安靜了，梁子也結下了。`, n.id); }
    if (d.k === 'envoy') { setInf(n, -2); say(s, 'dip', `${n.name}派特使四處道歉，惡名 −2。`, n.id); }
    return s;
  },
  focus(s, d) {
    const n = s.N[d.n], f = by(FOCUS, d.f); if (!n || !f || focusWhy(s, n, f)) return s;
    if (n.fc && n.fc !== f.id) n.fl = 0;
    n.fc = f.id; n.fl = f.t; return s;
  },
  rush(s, d) { const n = s.N[d.n]; if (!n || !n.fc || n.fl < 2 || n.pp < 1) return s; n.pp--; n.fl--; return s; },

  trade(s, d) {
    const n = s.N[d.n]; if (!n || !Array.isArray(d.l)) return s; let sum = 0; const buy = [], sell = [];
    if (v3(s) && n.gold + bill(s, n, d.l) < 0) return s;   // 錢不夠
    d.l.forEach(([g, q]) => {
      if (!G[g] || !q || (q < 0 && fx(s, n).nosell)) return;
      const dir = q > 0 ? 'b' : 's'; if (n.tr[g] && n.tr[g] !== dir) return;
      const k = quote(s, n, g, q); s.mk[g].b = k.b; s.mk[g].s = k.s; n.tr[g] = dir; sum += k.sum;
      (q > 0 ? buy : sell).push(`${G[g].n}${Math.abs(q)}`);
    });
    if (!buy.length && !sell.length) return s; if (v3(s)) gain(s, n, sum);
    n.lt = { r: s.round, sum, buy, sell };
    say(s, 'gold', `${n.name}${sell.length ? '賣出' + sell.join('、') : ''}${sell.length && buy.length ? '，' : ''}${buy.length ? '買進' + buy.join('、') : ''}，${sum < 0 ? '付' : '收'} £${Math.abs(sum)}。`, n.id);
    return s;
  },
  cnt(s, d) {
    const n = s.N[d.n]; if (!n) return s;
    const max = { town: 12, city: 8, army: 40, ship: 20, t: AGES[s.age].cap, p: AGES[s.age].cap, s: AGES[s.age].cap }[d.k] || (v3(s) && d.k === 'rail' ? 40 : null); if (max == null || pc(s) && ['army', 'ship', 'rail'].includes(d.k)) return s;   // 棋子在地圖上的局，這幾個數字由網站算
    const lo = v3(s) && (d.k === 'town' || d.k === 'city') ? n[d.k] - loose(s, d.n)[d.k] : 0;   // 已經放在地圖上的不能少算
    n[d.k] = clamp(d.v | 0, verts(s) ? lo : 0, max); if ('tps'.includes(d.k)) metros(s); titles(s); return s;
  },
  adj(s, d) {
    const n = s.N[d.n]; if (!n) return s;
    if (d.k === 'stab') setStab(n, d.d); else if (d.k === 'inf') setInf(n, d.d); else if (d.k === 'pp') n.pp = clamp(n.pp + d.d, 0, 10); else if (d.k === 'vx') n.vx += d.d;
    return s;
  },
  tens(s, d) { setTens(s, d.d); return s; },
  rail(s, d) { s.title.rail = d.n && s.N[d.n] ? d.n : null; if (d.n) say(s, 'gold', `${nm(s, d.n)}成為鐵路大王。`, d.n); return s; },
  amb(s, d) { const n = s.N[d.n]; if (n) n.pick = d.i ? 1 : 0; return s; },
  ambok(s, d) { const n = s.N[d.n]; if (n) n.ambOk = !!d.v; return s; },
  port(s, d) { const n = s.N[d.n]; if (n && (d.g === 'any' || G[d.g])) { if (d.v) n.ports[d.g] = 1; else delete n.ports[d.g]; } return s; },
  map(s, d, a) { if (firm(s) && !myMap(s, a.w)) return s;
    /* 3.0：形狀一樣的地圖只是改板塊或數字，城鎮和旗子留著；形狀不同就全部收回，重放一次 */
    if (v3(s)) { const a = mapOf(s), o = a && a.rows.join(), b = S.decode && S.decode(d.code); if (b && o === b.rows.join()) { s.map = d.code; const V = verts(s); Object.keys(s.sites).forEach(v => { if (!s.sites[v].o && !V[v].c.some(x => dryland(b.c[x]))) delete s.sites[v]; }); if (pc(s)) S.core.B.remap(s); return s; } if (s.step !== 'S' && a) return s; s.sites = {}; }
    s.map = d.code || null; s.own = {}; s.gone = {}; if (s.cfg.pc && S.core.B) { S.core.B.open(s, 1, s.cfg.pc); if (!verts(s)) delete s.cfg.pc; } return s; },
  /* 替進行中的地圖標上河：格子和旗子都不動，舊戰局才能中途加河 */
  riv(s, d, x) { if (firm(s) && !myMap(s, x.w)) return s; const a = S.decode && S.decode(d.code), b = mapOf(s); if (!a || !b || a.rows.join() !== b.rows.join() || a.c.some((x, k) => x.t !== b.c[k].t)) return s; s.map = d.code; if (pc(s)) S.core.B.remap(s); say(s, 'gold', a.rv ? `測量隊在地圖上標出 ${a.rv.length} 條河。` : '地圖上的河拿掉了。'); return s; },
  /* 在地圖上插旗：只是標記誰控制哪一格，棋盤才是準的 */
  flag(s, d, a) { if (!where(s, d.c)) return s;
    /* 3.0：只插自己的旗，和平時不能插到別國的地上。走進敵人的地，戰爭結束要還；收旗只收得掉自己的 */
    if (v3(s)) { if (!s.N[d.n] || !dryland(mapOf(s).c[d.c])) return s; if (d.off) { if (s.own[d.c] === d.n) { const w = s.wars.find(x => d.c in x.was); if (w && w.was[d.c]) s.own[d.c] = w.was[d.c]; else delete s.own[d.c]; if (w) delete w.was[d.c]; } return s; } if (pc(s)) return s;   // 部隊走進去就會插旗，不用自己插
      const h = holder(s, d.c), w = h && h !== d.n ? enemies(s, d.n, h) : null; if (guardAt(s, d.c) || h && h !== d.n && !w) return s;
      /* 貼著別台裝置的城鎮：在打仗就要用進攻的（他說沒有人守，才走得進去），沒打仗就不能進去。跟沒人玩的國家打仗時，可以直接走進去 */
      if (firm(s)) { const l = keepers(s, d.c, d.n), no = l.filter(i => !mine3(s, i, a)); if (no.some(i => enemies(s, d.n, i)) || no.length && !l.some(i => mine3(s, i, a) && enemies(s, d.n, i))) return s; } seize(s, w, d.c, d.n); return s; } s.wars.forEach(w => { delete w.was[d.c]; }); if (d.n === '-' || s.N[d.n]) s.own[d.c] = d.n; else delete s.own[d.c]; return s; },
  name(s, d) { const n = s.N[d.n]; if (n && d.name) n.name = String(d.name).slice(0, 12); return s; },
  due(s) { s.due = []; return s; },

  play(s, d) {
    const a = s.N[d.a], t = s.N[d.d]; if (!a || !t || a === t || s.play || s.ww || s.round <= grace(s)) return s;
    const goals = (d.goals || []).filter(g => by(GOALS, g)).slice(0, 2); if (!goals.length || enemies(s, d.a, d.d) || firm(s) && s.out[d.d]) return s;
    const free = t.inf >= 5, pay = goals.length - (free ? 1 : 0); if (a.pp < pay) return s;
    const inf = free ? 0 : goals.reduce((x, g) => x + by(GOALS, g).inf, 0);
    a.pp -= pay; setInf(a, inf); setTens(s, 5);
    s.play = { a: [d.a], d: [d.d], goals: goals.map(g => ({ g, by: d.a, to: d.d })), inf, side: {}, end: d.end || 0, pa: null, pd: null, sent: 0 };
    /* 3.0：攻方送出時就祕密決定要不要真的打，守方和其他國家在自己的裝置上回答，都答完自動揭曉 */
    if (v3(s)) { Object.assign(s.play, { id: 'p' + s.log.length, pa: d.pa === 'back' ? 'back' : 'war', r: s.round, paid: pay, cost: inf }, d.all ? { all: 1 } : {}); s.play.goals.push({ g: 'free', by: d.d, to: d.a }); say(s, 'dip', `${a.name}向${t.name}宣戰，要求「${goals.map(g => by(GOALS, g).n).join('、')}」。`, a.id); if (firm(s) && !s.who[d.d]) { s.play.pd = 'war'; return settle(s); } return s; }
    say(s, 'dip', `${a.name}對${t.name}發動外交博弈，要求「${goals.map(g => by(GOALS, g).n).join('、')}」。`, a.id); return s;
  },
  counter(s, d) { const p = s.play; if (!p) return s; p.goals = p.goals.filter(g => g.by !== p.d[0]); if (by(GOALS, d.g)) p.goals.push({ g: d.g, by: p.d[0], to: p.a[0] }); return s; },
  side(s, d) {
    const p = s.play; if (!p || p.a[0] === d.n || p.d[0] === d.n || !s.N[d.n]) return s;
    if (v3(s) && d.v !== 'd') { const x = s.pacts.find(q => q.k === 'ally' && [q.a, q.b].includes(d.n) && [q.a, q.b].includes(p.d[0])); if (x) H.unpact(s, { p: x.id, by: d.n }); }
    p.a = p.a.filter(x => x !== d.n); p.d = p.d.filter(x => x !== d.n); p.side[d.n] = d.v;
    if (d.v === 'a') p.a.push(d.n); if (d.v === 'd') p.d.push(d.n); return v3(s) ? told(s, d) : s;
  },
  pick(s, d) { const p = s.play; if (!p) return s; p[d.w === 'a' ? 'pa' : 'pd'] = d.v; return v3(s) ? told(s, d) : s; },
  /* 攻方把話收回：對方一直沒回答時用。點數和惡名退一半 */
  unplay(s, d) { const p = s.play; if (!p || !v3(s)) return s; const a = s.N[p.a[0]]; s.play = null; setInf(a, -Math.ceil((p.cost || 0) / 2)); say(s, 'dip', `${a.name}收回對${nm(s, p.d[0])}的宣戰。`, a.id); return told(s, d); },
  fin(s, d) {
    const p = s.play; if (!p) return s; const A = p.a[0], D = p.d[0], a = s.N[A], t = s.N[D];
    const pa = d.pa || p.pa, pd = d.pd || p.pd; if (!pa || !pd) return s;
    s.play = null;
    if (pa === 'war' && pd === 'war') { startWar(s, p, 'w' + s.log.length); s.lastPlay = { r: s.round, k: 'war', A, D }; }
    else if (pa === 'war') { if (!fx(s, t).back) setStab(t, -1); enforce(s, p.goals[0].g, A, D); say(s, 'dip', `${t.name}退讓，接受「${by(GOALS, p.goals[0].g).n}」。`, D); s.lastPlay = { r: s.round, k: 'dback', A, D }; }
    else if (pd === 'war') { if (!fx(s, a).back) setStab(a, -1); setStab(t, 1); setInf(a, -Math.floor(p.inf / 2)); say(s, 'dip', `${a.name}在最後一刻收手。${t.name}的報紙連登三天號外。`, A); s.lastPlay = { r: s.round, k: 'aback', A, D }; }
    else { setInf(a, -Math.floor(p.inf / 2)); setTens(s, -4); say(s, 'dip', `${a.name}和${t.name}同時退讓，世界鬆了一口氣。`, A); s.lastPlay = { r: s.round, k: 'both', A, D }; }
    return s;
  },
  war(s, d) { /* 帝國復興：不宣而戰 */
    const a = s.N[d.a]; if (!a || !s.N[d.d] || s.play || s.ww || !fx(s, a).surprise || enemies(s, d.a, d.d) || firm(s) && s.out[d.d]) return s;
    setInf(a, by(GOALS, d.g).inf + 2); setTens(s, 6);
    const p = { a: [d.a], d: [d.d], goals: [{ g: d.g, by: d.a, to: d.d }, { g: 'free', by: d.d, to: d.a }] }, id = 'w' + s.log.length; startWar(s, p, id); if (v3(s)) headline(s, 'raid', p, id, s.due.length); return s;
  },
  join(s, d) { const w = s.wars.find(x => x.id === d.w); if (!w || !s.N[d.n] || sideOf(w, d.n)) return s; w[d.v].push(d.n); w.ws[d.n] = 5 + Math.floor(s.N[d.n].stab / 2); say(s, 'war', `${nm(s, d.n)}加入戰局。`, d.n); return s; },

  /* 3.0：攻方先祕密選好戰術，守方在自己的裝置上選，選完自動開打。打中立守軍不用等。hand：用真的骰子，守方的點數他自己填 */
  duel(s, d, a) {
    const b = d.b; if (!v3(s) || s.duel || !b || !s.N[b.a]) return s; if (!s.N[b.d]) return H.battle(s, d, a); if (!enemies(s, b.a, b.d) || firm(s) && (s.out[b.d] || abroad(s, b))) return s;
    s.duel = { id: 'd' + s.log.length, b, ta: d.ta, ra: d.ra, rd: d.rd, r: s.round }; if (firm(s) && d.hand) s.duel.hand = 1; say(s, 'dip', `${nm(s, b.a)}進攻${where(s, b.at) || nm(s, b.d)}，等${nm(s, b.d)}選戰術。`, b.a); return s;
  },
  /* D 是守方自己填的部隊，以他填的為準。他說沒有人守，攻方就直接走進去 */
  defend(s, d) {
    const q = s.duel; if (!q || !TAC_D[d.td]) return s; if (q.pc) return S.core.B.clash(s, q.hand && Array.isArray(d.rd) ? Object.assign({}, q, { rd: [clamp(d.rd[0] | 0, 2, 12), 0] }) : q, d.td, d.air); s.duel = null; const b = d.D && typeof d.D === 'object' ? Object.assign({}, q.b, { D: troops(d.D, s.N[q.b.d], q.b.ter === 'sea') }) : q.b;
    if (d.D && !(b.ter === 'sea' ? b.D.fl : ['l1', 'l2', 'l3', 'arm'].some(k => b.D[k]))) {
      if (b.ter !== 'sea' && where(s, b.at)) seize(s, enemies(s, b.a, b.d), b.at, b.a); s.bat = { r: s.round, y: s.year, b, res: 'walk', no: (s.bat ? s.bat.no : 0) + 1 };
      say(s, 'war', `${where(s, b.at) || '那一格'}沒有人守，${nm(s, b.a)}走了進去。`, b.a); return s;
    }
    return H.battle(s, { b, ta: q.ta, td: d.td, ra: q.ra, rd: q.hand && Array.isArray(d.rd) ? [clamp(d.rd[0] | 0, 2, 12), 0] : q.rd });
  },
  unduel(s) { const q = s.duel; if (q && q.pc) S.core.B.undo(s, q); if (q) s.duel = null; return s; },
  battle(s, d, a) {
    const b = d.b, c = calc(s, b), sea = b.ter === 'sea', rule = firm(s) && a;
    /* 守方在別台裝置上：要他自己填部隊、自己選怎麼擋（duel）。中立守軍貼著別人的城鎮，也要他自己清 */
    if (rule && (s.N[b.d] ? !mine3(s, b.d, a) || abroad(s, b) : fenced(s, b.at, b.a, a))) return s;
    const tac = sea ? 0 : TAC[d.ta][d.td], m = c.adv + tac + d.ra[0] + d.ra[1] - d.rd[0] - d.rd[1], R = resOf(m), k = sea ? 'ship' : 'army';
    const la = Math.min(R.a, c.all[0]), ld = Math.min(R.d, c.all[1]), na = s.N[b.a], nd = s.N[b.d];
    if (na) na[k] = Math.max(0, na[k] - la); if (nd) nd[k] = Math.max(0, nd[k] - ld);
    const w = nd && enemies(s, b.a, b.d);
    if (w) { const x = { crush: [0, 3], break: [0, 2], costly: [0, 1], stall: [1, 0], rout: [2, 0] }[R.id]; w.ws[b.a] = clamp(w.ws[b.a] - x[0], 0, 15); w.ws[b.d] = clamp(w.ws[b.d] - x[1], 0, 15); }
    if (b.A.nuke && na) { na.nuked = 1; setInf(na, 5); list(s).forEach(n => { if (n !== na) setStab(n, -1); }); say(s, 'war', `${na.name}使用原子武器。沒有人慶祝。`, na.id); }
    setTens(s, nd ? 2 : 1);
    s.bat = { r: s.round, y: s.year, b, ta: d.ta, td: d.td, ra: d.ra, rd: d.rd, m, res: R.id, la, ld, left: Math.max(0, c.all[1] - ld), a: c.a, d: c.d, tac, trap: 0, no: (s.bat ? s.bat.no : 0) + 1 };
    /* 清掉中立守軍以後，那一格如果是別台裝置的、或貼著他的城鎮，就不插旗 */
    const pl = where(s, b.at), won = ['crush', 'break', 'costly'].includes(R.id); if (pl && won) { if (nd || !rule || !keepers(s, b.at, b.a).some(i => !mine3(s, i, a))) seize(s, w, b.at, b.a); if (b.d === 'x') { s.gone[b.at] = 1; if (v3(s)) delete s.mob[b.at]; } }
    say(s, 'war', pl ? `${fight(s, b.at)}，${nm(s, b.a)}進攻${nm(s, b.d)}：${R.n}。` : `${nm(s, b.a)}在${by(TERRAIN, b.ter).n}進攻${nm(s, b.d)}：${R.n}。`, b.a); titles(s); return s;
  },
  trap(s, d, a) {
    const x = s.bat; if (!x || x.no !== d.no || x.trap || !['crush', 'break', 'costly'].includes(x.res)) return s; if (firm(s) && s.N[x.b.d] && !mine3(s, x.b.d, a)) return s;
    x.trap = 1; const n = s.N[x.b.d], k = x.b.ter === 'sea' ? 'ship' : 'army'; if (n) n[k] = Math.max(0, n[k] - x.left);
    const w = n && enemies(s, x.b.a, x.b.d); if (w) w.ws[x.b.d] = clamp(w.ws[x.b.d] - 1, 0, 15);
    say(s, 'war', `${nm(s, x.b.d)}的部隊無路可退，全軍覆沒。`, x.b.d); titles(s); return s;
  },
  take(s, d, x) {
    /* 3.0：直接點地圖上的那座城鎮 */
    const c = v3(s) && d.v != null ? s.sites[d.v] : null; if (v3(s) && d.v != null) { if (!c || c.o || c.n === d.by) return s; d = { by: d.by, from: c.n, k: c.k, cap: !!c.cap, v: d.v }; }
    const a = s.N[d.by], t = s.N[d.from], w = enemies(s, d.by, d.from); if (!a || !t || !t[d.k] || !w) return s;
    /* 旁邊的地佔夠了才攻得下。沒有地圖的局看不出來，要對方說對 */
    if (firm(s)) { const g = c && siege(s, d.v, d.by); if (c ? g.has < g.need : !mine3(s, d.from, x)) return s; }
    t[d.k]--; const pl = c ? spot(s, d.v) : where(s, d.at); s.occ.push(Object.assign({ id: 'o' + s.log.length, by: d.by, from: d.from, k: d.k, cap: !!d.cap, at: pl && !c ? d.at : null }, c ? { v: d.v } : {})); if (c) c.o = d.by; else if (pl) seize(s, w, d.at, d.by);
    w.ws[d.from] = clamp(w.ws[d.from] - (d.cap ? 5 : 2), 0, 15); w.ws[d.by] = clamp(w.ws[d.by] + 1, 0, 15); setTens(s, 4); if (pc(s)) { if (c) delete c.f; S.core.B.rebase(s); }
    say(s, 'war', `${a.name}攻下${t.name}的${d.cap ? '首都' : d.k === 'city' ? '城市' : '村莊'}${pl}。`, a.id); return s;
  },
  freed(s, d, a) {
    const i = s.occ.findIndex(o => o.id === d.o); if (i < 0) return s; const o = s.occ[i]; if (firm(s) && !mine3(s, o.by, a) && !retaken(s, o)) return s; s.occ.splice(i, 1); s.N[o.from][o.k]++;
    const w = enemies(s, o.by, o.from); if (w) w.ws[o.from] = clamp(w.ws[o.from] + 1, 0, 15);
    if (o.v != null && s.sites[o.v]) delete s.sites[o.v].o;
    if (o.at != null) s.own[o.at] = o.from; say(s, 'war', `${nm(s, o.from)}收復${(o.v != null ? spot(s, o.v) : where(s, o.at)) || '失土'}。`, o.from); return s;
  },
  end(s, d, a) {
    const i = s.wars.findIndex(w => w.id === d.w); if (i < 0 || d.w === 'ww') return s; const w = s.wars[i], rule = firm(s) && a;
    /* 3.0：要對方答應（agree）才能停戰；只有支持度歸 0 的一邊，可以直接逼他投降 */
    if (rule && !(d.v === 'a' || d.v === 'd' ? mayEnd(s, lead(s, w[d.v === 'a' ? 'd' : 'a']), a) : 0)) return s;
    if (v3(s) && (!d.agree || rule)) { const out = k => w[k].every(x => w.ws[x] <= 0), A = out('a'), D = out('d'); if (!(d.v === 'a' ? D && !A : d.v === 'd' ? A && !D : A && D)) return s; }
    s.wars.splice(i, 1);
    const both = [...w.a, ...w.d], stay = s.occ.filter(o => (d.keep || []).includes(o.id)).map(o => o.at);
    for (const k in w.was) if (!stay.includes(+k)) { if (w.was[k]) s.own[k] = w.was[k]; else delete s.own[k]; }
    s.occ = s.occ.filter(o => { if (!(both.includes(o.by) && both.includes(o.from))) return true; const kept = (d.keep || []).includes(o.id); s.N[kept ? o.by : o.from][o.k]++; if (!kept && o.at != null) s.own[o.at] = o.from; const c = o.v != null && s.sites[o.v]; if (c) { delete c.o; if (kept) { c.n = o.by; delete c.cap; } } return false; });
    if (v3(s)) { s.asks = s.asks.filter(q => q.w !== d.w); if (s.duel && !enemies(s, s.duel.b.a, s.duel.b.d)) s.duel = null; }
    if (d.v === 'a' || d.v === 'd') {
      const win = w[d.v], lose = w[d.v === 'a' ? 'd' : 'a'];
      win.forEach((x, k) => { s.N[x].vx += k ? 1 : 2; s.N[x].won++; setStab(s.N[x], 1); }); lose.forEach(x => { s.N[x].lostw++; setStab(s.N[x], -2); });
      w.goals.filter(g => win.includes(g.by)).forEach(g => enforce(s, g.g, g.by, g.to));
      say(s, 'war', `戰爭結束，${win.map(x => nm(s, x)).join('、')}獲勝。`, win[0]);
    } else say(s, 'war', `${w.a.map(x => nm(s, x)).join('、')}和${w.d.map(x => nm(s, x)).join('、')}簽下停戰協定，雙方回到戰前邊界。`, w.a[0]);
    setTens(s, -6); if (pc(s)) { S.core.B.rebase(s); S.core.B.homeward(s); } return s;
  },
  pact(s, d) { if (!PACTS[d.k] || !s.N[d.a] || !s.N[d.b] || d.a === d.b || s.pacts.some(p => p.k === d.k && [p.a, p.b].includes(d.a) && [p.a, p.b].includes(d.b))) return s; s.pacts.push({ id: 'p' + s.log.length, k: d.k, a: d.a, b: d.b, r: PACTS[d.k].r }); say(s, 'dip', `${nm(s, d.a)}和${nm(s, d.b)}簽訂「${PACTS[d.k].n}」。`, d.a); return s; },
  unpact(s, d) { const i = s.pacts.findIndex(p => p.id === d.p); if (i < 0 || !s.N[d.by]) return s; const p = s.pacts[i]; s.pacts.splice(i, 1); const n = s.N[d.by]; setInf(n, 2); setStab(n, -1); setTens(s, 3); say(s, 'dip', `${n.name}撕毀「${PACTS[p.k].n}」。`, d.by); return s; },
  /* ---------- 3.0 ---------- */
  /* 舊戰局升級：錢先填手上有的，城鎮再慢慢放上地圖 */
  v3(s, d, a) { if (s.over) return s; if (d.mv) s.cfg.mv = 1; if (v3(s)) { if (d.v3 > 1) s.cfg.v3 = 2;
    /* 玩到一半，把鐵路和部隊也放到地圖上：有人玩的國家都同意才換 */
    if (d.pc && !s.cfg.pc && S.core.B && verts(s) && !s.duel) { s.pcv = s.pcv || {}; (Array.isArray(d.n) ? d.n : []).forEach(i => { if (s.N[i] && s.who[i] && mine3(s, i, a)) s.pcv[i] = 1; }); if (s.order.filter(i => s.who[i]).every(i => s.pcv[i])) { delete s.pcv; S.core.B.open(s, 2, d.pc); say(s, 'gold', '從這裡開始，鐵路、航線和部隊也放到地圖上。'); } } return s; } /* 3.0 剛出的那幾個鐘頭開的局，打開更嚴格的規則 */ open3(s, d); if (s.play) s.play = null; say(s, 'gold', '從這裡開始，網站幫大家記錢，城鎮也放到地圖上。'); return s; },
  /* 認領國家：set = { 國: 裝置或 null } */
  who(s, d, a) {
    if (!v3(s) || !d.set) return s; if (!firm(s)) { for (const i in d.set) if (s.N[i]) s.who[i] = d.set[i] ? String(d.set[i]).slice(0, 16) : null; return step3(s, d.seed); }
    const all = undivided(s) && s.order.every(i => d.set[i] === a.w);   // 自己換了裝置：整局一起搬過來
    Object.keys(d.set).filter(i => s.N[i]).map(i => [i, d.set[i] ? String(d.set[i]).slice(0, 16) : null]).filter(([i, to]) => s.who[i] !== to && (all || mayTake(s, i, to, a.w))).forEach(([i, to]) => { const back = to && s.lent[i] === to; s.who[i] = to; delete s.out[i]; if (to) { s.want = s.want.filter(q => q.n !== i); owes(s, i, to); } else quiet(s, i, 1); if (back) say(s, 'dip', `原來玩${nm(s, i)}的人回來了。`, i); });
    return flow(s, d.seed);
  },
  /* 想玩別人的國家，或是換了手機：先問（want），原來的裝置答應才換。他不在的話，一起玩的另一個人也可以答應。
     十分鐘都沒有人回答，才能直接接手（f）。不是他自己答應的，他回來隨時可以拿回去 */
  want(s, d, a) {
    if (!firm(s) || !s.N[d.n] || s.who[d.n] === a.w) return s; const q = s.want.find(x => x.n === d.n && x.w === a.w);
    if (!s.who[d.n] || s.lent[d.n] === a.w) return hand(s, d.n, a.w); if (d.f && q && +d.t - q.t >= 600000) return hand(s, d.n, a.w, 1);
    if (!q) { s.wn = (s.wn || 0) + 1; s.want.push({ id: 'w' + s.wn, n: d.n, w: a.w, t: +d.t || 0 }); } return s;
  },
  allow(s, d, a) {
    const q = firm(s) && s.want.find(x => x.id === d.id); if (!q || q.w === a.w || !holds1(s, a.w)) return s;
    if (d.v) return hand(s, q.n, q.w, s.who[q.n] !== a.w); s.want = s.want.filter(x => x !== q); say(s, 'dip', `${nm(s, q.n)}沒有換人玩。`, q.n); return s;
  },
  unwant(s, d, a) { if (firm(s)) s.want = s.want.filter(q => q.n !== d.n || q.w !== a.w); return s; },
  /* 有人的裝置不在線上：大家先往下走，輪到他就跳過。別人也不能打他、向他宣戰。他一按東西就算回來了（back） */
  out(s, d, a) {
    if (!firm(s) || d.at !== at(s) || !Array.isArray(d.n) || !holds1(s, a.w)) return s; const l = s.order.filter(i => d.n.includes(i) && s.who[i] && s.who[i] !== a.w && !s.out[i]); if (!l.length) return s;
    say(s, 'dip', `${l.map(i => nm(s, i)).join('、')}不在，大家先往下走。`); l.forEach(i => { s.out[i] = 1; quiet(s, i); }); return flow(s, d.seed);
  },
  back(s) { return s; },
  /* 另存一局自己玩：只有複製出來的那一局有這個動作，每一國都歸這台裝置 */
  fork(s, d, a) { if (!v3(s) || !a.w || s.over || !d.id || d.id === s.id) return s; s.id = d.id; s.order.forEach(i => { s.who[i] = a.w; }); s.want = []; s.lent = {}; s.out = {}; return s; },
  /* 這一步我好了。大家都好了就自動往下走 */
  ok(s, d, a) { if (!v3(s) || d.at !== at(s) || s.step === 'C' || !Array.isArray(d.n)) return s; d.n.forEach(i => { if (s.N[i] && mine3(s, i, a)) s.ok[i] = 1; }); return step3(s, d.seed); },
  unok(s, d) { if (v3(s) && s.ok[d.n]) delete s.ok[d.n]; return s; },
  /* 大家同意提早結束和平期 */
  early(s, d, a) { if (!v3(s) || s.round > grace(s) || !Array.isArray(d.n)) return s; d.n.forEach(i => { if (s.N[i] && mine3(s, i, a)) s.vote[i] = 1; }); if ((firm(s) ? s.order.filter(i => s.who[i]) : present(s)).every(i => s.vote[i])) { s.cfg.grace = 0; s.vote = {}; say(s, 'dip', '大家同意，和平期提早結束。'); } return s; },
  /* 放、升級、收回城鎮。手上還有沒放的就先放那些，沒有才算新蓋的 */
  site(s, d) {
    const n = s.N[d.n]; if (!v3(s) || !n || !verts(s)) return s; const c = s.sites[d.v];
    if (!d.k) { if (c && c.n === d.n && !c.o) { delete s.sites[d.v]; if (pc(s)) S.core.B.reset(s, d.n); } return s; }
    if ((d.k !== 'town' && d.k !== 'city') || siteWhy(s, d.n, d.v, d.k)) return s; const left = loose(s, d.n), pl = spot(s, d.v);
    if (c) { if (!left.city) { n.town--; n.city++; say(s, 'gold', `${n.name}把${pl}的村莊升級成城市。`, n.id); } c.k = 'city'; }
    else { if (!left[d.k]) { n[d.k]++; say(s, 'gold', `${n.name}在${pl}蓋了村莊。`, n.id); } s.sites[d.v] = { n: d.n, k: d.k }; }
    if (d.k === 'city' && !Object.values(s.sites).some(x => x.n === d.n && x.cap)) s.sites[d.v].cap = 1; return s;
  },
  /* 造價表上其他的東西：桌上付牌，網站改數字 */
  built(s, d) {
    const n = s.N[d.n], c = v3(s) && n && costs(s, n).find(x => x.id === d.k); if (!c || c.lock) return s;
    if (d.k === 'town' || d.k === 'city') { if (verts(s) || (d.k === 'city' && !n.town)) return s; n[d.k]++; if (d.k === 'city') n.town--; }
    else if ('tps'.includes(d.k)) { n[d.k]++; metros(s); } else if (pc(s)) return s; else if (BUILT[d.k]) { if (d.cash) { if (d.k !== 'inf' || n.gold < 4) return s; gain(s, n, -4); } BUILT[d.k](n); }
    say(s, 'gold', `${n.name}：${c.n}。`, n.id); titles(s); return s;
  },
  gold(s, d) { const n = s.N[d.n]; if (v3(s) && n) gain(s, n, d.d | 0); return s; },
  pay(s, d) { const n = s.N[d.n], t = s.N[d.to]; if (!v3(s) || !n || !t || n === t) return s; const v = clamp(d.v | 0, 0, n.gold); if (!v) return s; gain(s, n, -v); gain(s, t, v); say(s, 'gold', `${n.name}給${t.name} £${v}。`, n.id); return s; },
  rob(s, d, a) { const m = mapOf(s); if (!v3(s) || !m || !dryland(m.c[d.c])) return s; if (firm(s)) { const r = robber(s); if (!r || !mine3(s, r, a) || !sitesOf(s, s.riot).some(v => verts(s)[v].c.includes(d.c))) return s; } s.rob = d.c; s.riot = null; say(s, 'bad', `罷工潮，強盜跑到${where(s, d.c)}。`); return s; },
  /* 要對方點頭的事：簽條約、停戰。還有會動到他的事：消滅沒地方退的部隊（trap）、收復（freed）、沒有地圖時攻下城鎮（took） */
  ask(s, d) {
    if (!v3(s) || !s.N[d.a] || !s.N[d.b] || d.a === d.b || s.asks.some(q => q.k === d.k && q.p === d.p && q.w === d.w && q.a === d.a && q.b === d.b && q.x === d.x)) return s;
    /* 沒有人玩的國家：條約簽不了；求和的話，他那邊沒有別人在玩就馬上停 */
    if (firm(s) && !s.who[d.b] && d.k === 'pact') return s;
    if (firm(s) && d.k === 'peace') { const w = s.wars.find(x => x.id === d.w && x.id !== 'ww'), k = w && sideOf(w, d.b); if (!k || enemies(s, d.a, d.b) !== w) return s; const b = lead(s, w[k]); if (!s.who[b]) return H.end(s, { w: d.w, v: 'w', agree: 1 }); if (b !== d.b) return H.ask(s, Object.assign({}, d, { b })); }
    if (firm(s) && ASK[d.k]) { const w = enemies(s, d.a, d.b); if (!w || !ASK[d.k].ok(s, d) || s.asks.some(q => q.k === d.k && q.a === d.a && q.b === d.b && q.x === d.x)) return s; s.an = (s.an || 0) + 1; s.asks.push({ id: 'x' + s.an, k: d.k, a: d.a, b: d.b, w: w.id, x: d.x }); return s; }
    if (d.k === 'pact' && !PACTS[d.p]) return s; if (d.k === 'peace' && !s.wars.some(w => w.id === d.w && w.id !== 'ww' && sideOf(w, d.a) && sideOf(w, d.b) && sideOf(w, d.a) !== sideOf(w, d.b))) return s;
    s.asks.push({ id: 'q' + s.log.length + '.' + s.asks.length, k: d.k, a: d.a, b: d.b, p: d.p, w: d.w, v: d.v, keep: d.keep }); say(s, 'gold', d.k === 'pact' ? `${nm(s, d.a)}想和${nm(s, d.b)}簽「${PACTS[d.p].n}」。` : `${nm(s, d.a)}向${nm(s, d.b)}求和。`, d.a); return s;
  },
  ans(s, d) {
    const i = s.asks ? s.asks.findIndex(q => q.id === d.id) : -1; if (i < 0) return s; const q = s.asks.splice(i, 1)[0];
    if (ASK[q.k]) { if (d.v) return ASK[q.k].ok(s, q) ? ASK[q.k].go(s, q) : s; say(s, 'dip', `${nm(s, q.b)}說不對：${ASK[q.k].no(s, q)}。`, q.b); return s; }
    if (!d.v) { say(s, 'dip', `${nm(s, q.b)}不答應${nm(s, q.a)}。`, q.b); return s; }
    return q.k === 'pact' ? H.pact(s, { k: q.p, a: q.a, b: q.b }) : H.end(s, { w: q.w, v: q.v, keep: q.keep, agree: 1 });
  },
  unask(s, d) { if (s.asks) s.asks = s.asks.filter(q => q.id !== d.id); return s; },
  /* 投降：帶頭的國家認輸，整邊都輸 */
  yield(s, d) { const w = s.wars.find(x => x.id === d.w), k = w && sideOf(w, d.n); return v3(s) && k && lead(s, w[k]) === d.n ? H.end(s, { w: d.w, v: k === 'a' ? 'd' : 'a', agree: 1 }) : s; },
  /* 割讓：勝方在地圖上挑一座 */
  given(s, d) {
    const i = s.give ? s.give.findIndex(g => g.id === d.g) : -1; if (i < 0) return s; const g = s.give[i], c = s.sites[d.v]; if (!c || c.n !== g.from || c.k !== g.k || c.o) return s;
    s.give.splice(i, 1); s.N[g.from][g.k]--; s.N[g.by][g.k]++; c.n = g.by; delete c.cap; if (pc(s)) S.core.B.rebase(s); say(s, 'war', `${nm(s, g.from)}把${spot(s, d.v)}的${g.k === 'city' ? '城市' : '村莊'}割讓給${nm(s, g.by)}。`, g.by); return s;
  },

  bloc(s, d) { const w = s.wars.find(x => x.id === 'ww'); if (!w || !s.N[d.n]) return s;
    /* 3.0：一邊至少要留一國，不然就沒有對手了 */
    if (v3(s)) { const k = sideOf(w, d.n); if (k === d.v || k && w[k].length < 2) return s; }
    w.a = w.a.filter(x => x !== d.n); w.d = w.d.filter(x => x !== d.n); w[d.v].push(d.n); w.ws[d.n] = w.ws[d.n] || 5 + Math.floor(s.N[d.n].stab / 2); return s; },
};

/* 大家都好了就往下一步 */
function step3(s, seed) { return s.step !== 'C' && s.step !== 'Z' && Object.keys(s.ok).length && !waitFor(s).length ? H.next(s, { at: at(s), seed }) : s; }
/* 這個動作是替哪一國做的。別台裝置的國家，誰都按不動 */
const actor = (s, a) => { const d = a.d || {}, p = s.play, q = s.duel; switch (a.t) {
  case 'play': case 'war': case 'ask': return d.a; case 'take': return d.by; case 'battle': case 'duel': return d.b && d.b.a;
  case 'counter': return p && p.d[0]; case 'pick': return p && (d.w === 'a' ? p.a[0] : p.d[0]); case 'unplay': return p && p.a[0];
  case 'defend': return q && (d.auto && !firm(s) ? q.b.a : q.b.d); case 'unduel': return q && q.b.a;
  case 'ans': { const x = s.asks.find(y => y.id === d.id); return x && x.b; } case 'unask': { const x = s.asks.find(y => y.id === d.id); return x && x.a; }
  case 'given': { const x = s.give.find(y => y.id === d.g); return x && x.by; } case 'freed': { const x = s.occ.find(y => y.id === d.o); return x && (!firm(s) && d.n || x.from); }
  case 'next': return s.step === 'C' ? seat(s) : null; case 'unpact': return d.by; case 'trap': return s.bat && s.bat.b.a;
  case 'who': case 'want': case 'allow': case 'unwant': case 'out': case 'back': case 'fork': case 'v3': case 'due': case 'ok': case 'early': case 'rob': case 'map': case 'riv': case 'end': case 'fin': return null;
  default: return d.n; } };
const mine3 = (s, i, a) => !a || !a.w || !s.who[i] || s.who[i] === a.w;
/* 每台裝置各管各的以後，更嚴格的規則（2）：凡是會動到別台裝置的國家，都要他自己按 */
const firm = s => v3(s) && s.cfg.v3 > 1;
const holds1 = (s, w) => s.order.some(i => s.who[i] === w);
/* 每一國都在同一台裝置上：大家輪流用，或一個人玩全部 */
const undivided = s => { const w = s.who[s.order[0]]; return !!w && s.order.every(i => s.who[i] === w); };
/* 這台裝置（w）能不能不問就拿這一國：沒有人玩的，或本來就是自己的。自己的國家可以放掉 */
const mayTake = (s, i, to, w) => to ? to === w && (!s.who[i] || s.lent[i] === w) : s.who[i] === w;
/* 拿回自己的國家就結清；改選了別國，就不能再回頭拿原來的 */
const owes = (s, n, w) => { if (s.lent[n] === w) delete s.lent[n]; else for (const k in s.lent) if (s.lent[k] === w) delete s.lent[k]; };
/* 換一台裝置玩這一國。away：原來的裝置沒有自己答應，記下來，他回來可以拿回去 */
function hand(s, n, w, away) {
  const o = s.who[n]; owes(s, n, w); if (away && o && !s.lent[n]) s.lent[n] = o; s.who[n] = w; delete s.out[n]; s.want = s.want.filter(q => q.n !== n);
  say(s, 'dip', `${nm(s, n)}換了一台裝置來玩。`, n); return s;
}
/* 這一國現在沒有人能回答：等他的宣戰和進攻都先收回，付過的點數還給對方 */
function quiet(s, i, left) { const p = s.play, q = s.duel; if (p && p.d[0] === i && !p.pd) { const a = s.N[p.a[0]]; a.pp = clamp(a.pp + (p.paid || 0), 0, 10); setInf(a, -(p.cost || 0)); s.play = null; } if (q && [q.b.a, q.b.d].includes(i)) s.duel = null; if (left) s.asks = s.asks.filter(x => x.a !== i && x.b !== i); }
/* 少了人以後，看看是不是可以往下走了 */
function flow(s, seed) { if (s.play) settle(s); if (s.step === 'C') return present(s).includes(seat(s)) ? s : H.next(s, { at: at(s), seed }); return step3(s, seed); }
/* 改地圖會動到每個人：只有這台裝置在玩，或還沒開始、別人都還沒放城鎮，才能改 */
const myMap = (s, w) => holds1(s, w) && (s.order.every(i => !s.who[i] || s.who[i] === w) || s.step === 'S' && Object.values(s.sites).every(c => s.who[c.n] === w));
/* 這一格是別台裝置的地，或沒有人的地但只貼著他的城鎮：沒有跟他打仗，就不能進去 */
const fenced = (s, c, n, a) => { const h = holder(s, c), no = i => !mine3(s, i, a) && !enemies(s, n, i), l = keepers(s, c, null); return h ? h !== n && no(h) : !l.includes(n) && l.some(no); };
/* 有人管的地，要跟管它的國家打。自己的地、第三國的地都不行 */
const abroad = (s, b) => { const h = b.at == null ? null : holder(s, b.at); return !!h && h !== b.d; };
/* 一邊由誰說話：帶頭的國家。嚴格的局裡，帶頭的沒有人玩，就輪到下一個有人玩的 */
const lead = (s, l) => firm(s) && l.find(i => s.who[i]) || l[0];
/* 支持度歸 0 要投降：他自己按。沒有人玩、或他不在，才由對方按 */
const mayEnd = (s, i, a) => mine3(s, i, a) || !!s.out[i];
/* 這一格歸誰管：插旗的、主場的，還有城鎮貼著它的 */
const keepers = (s, c, n) => { const V = verts(s), h = holder(s, c); return [...new Set([h, ...(V ? Object.keys(s.sites).filter(v => V[v].c.includes(c)).map(v => holds(s.sites[v])) : [])])].filter(i => i && i !== n); };
const retaken = (s, o) => { if (o.v == null) return false; if (pc(s)) { const l = verts(s)[o.v].c, has = i => l.some(c => S.bd.bodies(s, c, i) > 0); if (has(o.from) && !has(o.by)) return true; } const g = siege(s, o.v, o.from); return g.has >= g.need; };
/* 守方自己填的部隊：只收數字，加起來不超過他的軍力 */
function troops(D, n, sea) {
  const o = {}, num = (k, hi) => { const v = clamp(Math.floor(+D[k] || 0), 0, hi); if (v) o[k] = v; }; ['fort', 'trench', 'home', 'cut'].forEach(k => { if (D[k]) o[k] = true; }); num('air', 6); if (sea) { num('fl', n ? n.ship : 0); return o; }
  let left = n ? n.army : 0; ['l3', 'arm', 'l2', 'l1'].forEach(k => { const v = by(S.UNITS, k).v, c = clamp(Math.floor(+D[k] || 0), 0, Math.min(6, Math.floor(left / v))); if (c) { o[k] = c; left -= c * v; } }); return o;
}
/* 擲出 7：除了被罷工的那一國，由分數最低的國家放強盜 */
const robber = s => { if (!s.riot || !verts(s) || !sitesOf(s, s.riot).length) return null; return present(s).filter(i => i !== s.riot).sort((a, b) => vp(s, s.N[a]).v - vp(s, s.N[b]).v || s.order.indexOf(a) - s.order.indexOf(b))[0] || null; };
/* 會動到對方的事。ok：這件事現在還說得通；go：他說對；no：他說不對時寫進紀錄的話 */
const ASK = {
  trap: { ok: (s, q) => { const x = s.bat; return !!x && x.no === q.x && !x.trap && x.b.a === q.a && x.b.d === q.b; }, go: (s, q) => H.trap(s, { no: q.x }), no: () => '部隊還有地方退' },
  freed: { ok: (s, q) => s.occ.some(o => o.id === q.x && o.from === q.a && o.by === q.b), go: (s, q) => H.freed(s, { o: q.x }), no: () => '部隊還在那裡' },
  took: { ok: (s, q) => { const [k] = String(q.x).split(','); return !verts(s) && (k === 'town' || k === 'city') && s.N[q.b][k] > 0; }, go: (s, q) => { const [k, cap] = String(q.x).split(','); return H.take(s, { by: q.a, from: q.b, k, cap: !!cap, at: null }); }, no: () => '那裡還守得住' },
};
/* 3.0 不再用的動作：以前誰都能替別人按的那幾個 */
const OLD = ['fin', 'pact', 'tens', 'rail', 'port'];

/* 為什麼這個國策現在不能選；可以選就回傳空字串 */
function focusWhy(s, n, f) {
  if (n.done.includes(f.id)) return '已完成';
  if (f.age > s.age) return `${AGES[f.age].n}開放`;
  if (f.req && !n.done.includes(f.req)) return `先完成「${by(FOCUS, f.req).n}」`;
  if (f.way && [...n.done, n.fc].some(x => x && x !== f.id && by(FOCUS, x).way)) return '已走另一條路線';
  return '';
}
const at = s => s.round + s.step + s.turn;
/* 行動順序：每回合往下輪一位 */
const seat = (s, k) => s.order[(s.round - 1 + (k == null ? s.turn : k)) % s.order.length];

/* 時局：世界大事 + 產出 */
function dawn(s, r) {
  s.step = 'A'; s.turn = 0; s.rmod = {}; s.led = null; s.bat = null; s.bats = []; s.lastPlay = null; s.due = [];
  list(s).forEach(n => { n.cab = 0; n.tr = {}; n.lt = null; n.res = null; });
  const q = s.evq[s.age]; const id = q.length ? q.shift() : EVENTS.filter(e => e.age === s.age && (!e.riv || s.cfg.riv))[Math.floor(r() * 10)].id;
  s.ev = { id, win: null, fail: [] };
  const e = by(EVENTS, id), f = e.fx, L = list(s);
  if (f.dem) demand(s, f.dem, 'b'); if (f.sup) demand(s, f.sup, 's');
  if (f.all) GOODS.forEach(g => { s.mk[g.id].s += f.all; });
  if (f.pp) L.forEach(n => { n.pp += f.pp; });
  if (f.low) L.filter(n => n.stab <= 5).forEach(n => setStab(n, f.low));
  if (f.nosoc) L.filter(n => n.laws.soc === 'none').forEach(n => setStab(n, -1));
  if (f.lais) L.filter(n => n.laws.econ === 'lais').forEach(n => setStab(n, -1));
  if (f.tens) setTens(s, f.tens);
  if (f.inf) L.forEach(n => setInf(n, f.inf));
  if (f.topArmy) { const m = Math.max(...L.map(n => n.army)); L.filter(n => n.army === m).forEach(n => setStab(n, -1)); }
  if (f.topStab) { const m = Math.max(...L.map(n => n.stab)); L.filter(n => n.stab === m).forEach(n => { n.pp += f.topStab; }); }
  if (f.strike) { const m = L.slice().sort((a, b) => mood(s, a, 'uni') - mood(s, b, 'uni'))[0]; setStab(m, -1); s.ev.who = m.id; }
  if (f.warStab) L.filter(n => warsOf(s, n.id).length).forEach(n => setStab(n, 1));
  if (f.aggr) L.filter(n => warsOf(s, n.id).some(w => w.id !== 'ww' && w.a.includes(n.id))).forEach(n => setStab(n, -1));
  ['atk', 'taxAdd', 'half', 'navy'].forEach(k => { if (f[k]) s.rmod[k] = f[k]; });
  say(s, 'news', `${e.n}。${e.s}`); if (v3(s)) omen(s, id, L);
  if (s.dq.length < s.cfg.rolls) s.dq = diceDeck(r);
  s.dice = s.dq.splice(0, s.cfg.rolls);
  if (s.dice.some(d => d[0] + d[1] === 7)) s.riot = unrest(s).id; else s.riot = null;
  GOODS.forEach(g => { const m = s.mk[g.id]; m.h.push(price(s, g.id)); if (m.h.length > 16) m.h.shift(); });
  if (pc(s)) S.core.B.dawn(s, id); return s;
}

/* 3.0：事件裡跟錢、跟地點有關的部分。s.ev.got 是各國多拿或少掉的錢，s.ev.at 是出事的格子 */
function omen(s, id, L) {
  const V = verts(s), m = mapOf(s), got = {}, cash = (n, v) => { if (!v) return; gain(s, n, v); got[n.id] = (got[n.id] || 0) + v; };
  s.rob0 = s.rob; s.stop = {}; s.asks = []; s.ev.did = {};
  if (id === 'panic') L.forEach(n => cash(n, -Math.floor(Math.max(0, n.gold - 10) / 2)));
  if (V) {
    const near = (i, f) => sitesOf(s, i).some(v => V[v].c.some(f)), sea = i => { const o = new Set(); sitesOf(s, i).forEach(v => V[v].c.forEach(k => riverAt(s, k).forEach(x => { if (S.toSea(m, x.r)) o.add(x.r); }))); return o; };
    if (id === 'gold') L.forEach(n => cash(n, near(n.id, k => 'dg'.includes(m.c[k].t)) ? 3 : 0));
    if (id === 'rhine') { const R = L.map(n => sea(n.id)); L.forEach((n, i) => cash(n, R[i].size ? 2 + (R.some((r, j) => j !== i && [...r].some(x => R[i].has(x))) ? 1 : 0) : 0)); }
    if (id === 'flood' && m.rv) m.rv.forEach(v => { const k = v.p.filter(x => m.c[x].t !== 's').pop(); if (k != null) s.stop[k] = 1; });
    /* 罷工：最不滿的國家產量最高的那一格停工 */
    if (id === 'strike' && s.ev.who) { const c = {}; sitesOf(s, s.ev.who).forEach(v => V[v].c.forEach(k => { if (m.c[k].n && !guardAt(s, k)) c[k] = (c[k] || 0) + S.PIP[m.c[k].n] * (s.sites[v].k === 'city' ? 2 : 1); })); const k = Object.keys(c).sort((a, b) => c[b] - c[a] || a - b)[0]; if (k != null) { s.stop[k] = 1; s.ev.at = +k; } }
    /* 叛亂：分數最高的國家，離首都最遠的城鎮旁邊 */
    if (id === 'uprise') { const n = L.slice().sort((a, b) => vp(s, b).v - vp(s, a).v)[0], l = sitesOf(s, n.id).filter(v => !s.sites[v].o), cap = l.find(v => s.sites[v].cap), far = l.filter(v => v !== cap).sort((a, b) => (cap == null ? 0 : Math.hypot(V[b].x - V[cap].x, (V[b].y - V[cap].y) * .87) - Math.hypot(V[a].x - V[cap].x, (V[a].y - V[cap].y) * .87)) || a - b)[0];
      const k = far == null ? null : V[far].c.find(x => dryland(m.c[x]) && !guardAt(s, x) && !(pc(s) && S.bd.inHex(s, x).length)); s.ev.who = n.id; if (k != null) { s.mob[k] = { g: 2, v: far }; s.ev.at = k; } }
  }
  s.ev.got = got;
}

/* 結算：稅收、穩定、國策、頭銜、緊張度 */
function ledger(s, r) {
  const L = list(s), rows = {}; metros(s);
  L.forEach(n => {
    const f = fx(s, n), tax = taxOf(s, n), dr = drift(s, n), row = { gold: tax.v, gl: tax.l, take: f.take.slice(), from: n.stab, goal: dr.goal, sl: dr.l, sx: [], now: [] };
    setStab(n, dr.v); if (v3(s)) gain(s, n, tax.v);
    const pp = 2 + (f.pp || 0); n.pp = clamp(n.pp + pp, 0, 10); row.pp = pp;
    setInf(n, -1);
    IGS.forEach(g => { if (n.ig[g.id]) n.ig[g.id] -= Math.sign(n.ig[g.id]); });
    if (n.fc) { n.fl--; if (n.fl <= 0) { const c = by(FOCUS, n.fc), x = c.fx || {}; n.done.push(c.id); n.fc = null; n.fl = 0; row.focus = c.id; if (c.now) row.now.push(c.now); if (v3(s) && c.id === 'i3') gain(s, n, 6); if (pc(s)) S.core.B.boon(s, n.id, c.id);
      if (x.army1 && !pc(s)) n.army += 1; if (x.vp1) n.vx += x.vp1; if (x.stab1) setStab(n, x.stab1);
      say(s, 'law', `${n.name}完成國策「${c.n}」。`, n.id); } }
    rows[n.id] = row;
  });
  const inc = L.filter(n => fx(s, n).incite);
  inc.forEach(n => { const t = L.filter(x => x !== n).sort((a, b) => a.stab - b.stab)[0]; if (t) { setStab(t, -1); rows[t.id].sx.push([`${n.name}煽動`, -1]); } });
  /* 革命 */
  L.forEach(n => { if (n.stab <= 0) {
    const to = { auto: 'const', const: 'rep', rep: 'auto', total: 'rep' }[n.laws.gov]; n.laws.gov = to; n.gov0++; n.stab = 4; if (pc(s)) S.core.B.trim(s, n.id, n.army - 2); else n.army = Math.max(0, n.army - 2); n.vx--;
    warsOf(s, n.id).forEach(w => { w.ws[n.id] = clamp(w.ws[n.id] - 3, 0, 15); });
    rows[n.id].rev = LAWS.gov[to].n; say(s, 'bad', `${n.name}爆發革命，改行${LAWS.gov[to].n}。`, n.id); } });
  if (s.rmod.navy) { const m = Math.max(...L.map(n => n.ship)); if (m > 0) L.filter(n => n.ship === m).forEach(n => { n.vx++; rows[n.id].now.push('海軍競賽第一，+1 分'); }); }
  /* 戰爭支持度 */
  s.wars.forEach(w => { [...w.a, ...w.d].forEach(x => { const agg = w.a.includes(x); if (w.id !== 'ww' && (agg || s.round - w.r >= 2)) w.ws[x] = clamp(w.ws[x] - 1, 0, 15); }); });
  /* 條約、貢金到期 */
  s.pacts = s.pacts.filter(p => --p.r > 0); s.trib = s.trib.filter(t => --t.r > 0);
  if (pc(s)) S.core.B.dusk(s, rows); titles(s);
  /* 列強大會：每個時代最後一回合 */
  const len = LENS[s.cfg.len].a, ends = [len[0], len[0] + len[1], len[0] + len[1] + len[2]].filter((e, i, a) => e > 0 && a.indexOf(e) === i);
  let cong = null;
  if (ends.includes(s.round) || (s.round >= s.last && !ends.includes(s.round))) {
    const top = f => { const m = Math.max(...L.map(f)); return m > 0 ? L.filter(n => f(n) === m).map(n => n.id) : []; };
    cong = [['經濟第一', top(n => gdp(s, n))], ['軍事第一', top(n => n.army + n.ship / 2)], ['國力第一', top(n => n.t + n.p + n.s)]];
    cong.forEach(([t, w]) => w.forEach(id => { s.N[id].vx++; })); s.medals.push({ r: s.round, y: s.year, c: cong });
    say(s, 'gold', '列強大會：' + cong.map(([t, w]) => `${t} ${w.length ? w.map(x => nm(s, x)).join('、') : '從缺'}`).join('；') + '。');
  }
  /* 市場回穩、隨機波動、時代需求、戰爭需求 */
  stir(s, r, AGES[s.age].dem);
  if (s.wars.length) { s.mk.ore.b += 1; s.mk.grain.b += 1; }
  /* 世界緊張度 */
  let t = Math.round(AGES[s.age].tens * [1, 1, 1.7, 1.3, 1][L.length]) + s.wars.filter(w => w.id !== 'ww').length * 3 + L.filter(n => n.inf >= 5).length * 2; if (s.age > 0 && !s.wars.length) t -= 1;
  if (!s.ww) setTens(s, t);
  if (s.tens >= 100 && !s.ww && s.round < s.last) worldWar(s);
  L.forEach(n => { n.hist.push(vp(s, n).v); });
  s.led = { rows, cong, tens: t };
}
function worldWar(s) {
  const o = list(s).slice().sort((a, b) => vp(s, b).v - vp(s, a).v), a = [o[0].id], d = [o[1].id];
  o.slice(2).forEach(n => { const w = s.wars.find(x => sideOf(x, n.id)); let k = 'd';
    if (w) { const mine = sideOf(w, n.id); if (sideOf(w, o[0].id) === mine) k = 'a'; }
    (k === 'a' ? a : d).push(n.id); });
  const ws = {}; list(s).forEach(n => { ws[n.id] = 10; });
  s.wars = [{ id: 'ww', a, d, goals: [], ws, r: s.round, was: {} }]; s.play = null; s.pacts = s.pacts.filter(p => p.k !== 'nap');
  s.last = Math.min(s.last, s.round + 2); s.ww = { r: s.round };
  say(s, 'war', '世界緊張度突破 100。世界大戰爆發。');
}
function finale(s) {
  const w = s.wars.find(x => x.id === 'ww');
  if (w) { const avg = k => w[k].reduce((t, x) => t + w.ws[x], 0) / Math.max(1, w[k].length), x = avg('a'), y = avg('d');
    if (x !== y) { const win = w[x > y ? 'a' : 'd']; win.forEach(id => { s.N[id].vx += 3; }); s.ww.win = win; say(s, 'war', `世界大戰落幕，${win.map(i => nm(s, i)).join('、')}陣營勝出。`); } }
  s.over = true; s.step = 'Z'; say(s, 'era', '1945，列島重歸平靜。'); return s;
}

/* 只給畫面用：每一場仗、每一張號外、每一步，記下是哪個動作帶來的。動作的代號不會重複，也照先後排。
   畫面靠它記得「看過了沒」。不能認第幾場、第幾回合：每回合會從 1 重數，復原再做一次也會一樣 */
function stamp(s, a, was, bat, n) {
  if (s.bat && s.bat !== bat) { s.bat.id = a.id; (s.bats = s.bats || []).push(s.bat); } (s.press || []).slice(n).forEach(x => { x.by = a.id; }); if (was && at(s) !== was) s.since = a.id;
}
function apply(s, a) {
  const h = H[a.t]; if (!h || (!s && a.t !== 'new') || (s && a.t === 'new')) return s;
  if (s && s.over && !['ambok', 'cnt', 'rail', 'adj', 'name'].includes(a.t)) return s;
  if (v3(s)) { if (OLD.includes(a.t) && !(a.t === 'port' && !s.map)) return s;
    /* 嚴格的局：每個動作都要寫是哪台裝置按的，而且那一國真的歸它管 */
    if (firm(s)) { if (!a.w) return s; s.order.forEach(k => { if (s.out[k] && s.who[k] === a.w) { delete s.out[k]; say(s, 'dip', `${nm(s, k)}回來了。`, k); } }); }
    const i = actor(s, a); if (i && (firm(s) ? s.who[i] !== a.w : s.who[i] && !mine3(s, i, a))) return s; }
  if (pc(s) && S.core.B.no.includes(a.t)) return s;
  const was = v3(s) ? at(s) : '', bat = s && s.bat, n = s && s.press ? s.press.length : 0;
  try { s = h(s, a.d || {}, a) || s; stamp(s, a, was, bat, n); if (was && at(s) !== was) s.ok = {}; if (pc(s)) S.core.B.tally(s); return s; } catch (e) { if (S.strict) throw e; return s; }
}
const sortActs = acts => acts.slice().sort((x, y) => x.l - y.l || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
/* 復原只退得掉自己裝置按的 */
function live(acts) { const l = sortActs(acts), gone = new Set(), by = {}; let hard = 0; l.forEach(a => { by[a.id] = a.w; }); l.forEach(a => { if ((a.t === 'new' || a.t === 'v3') && a.d && a.d.v3 > 1) hard = 1; if (a.t === 'undo' && a.d && (hard ? a.w && by[a.d.x] === a.w : !a.w || !by[a.d.x] || by[a.d.x] === a.w)) gone.add(a.d.x); }); return l.filter(a => a.t !== 'undo' && !gone.has(a.id)); }
/* 別台裝置傳來的動作可能壞掉，跳過就好，不要整局打不開 */
function fold(acts) { let s = null; live(acts).forEach(a => { try { s = apply(s, a); } catch (e) { if (S.strict) throw e; } }); return s; }

/* 棋子（board.js）要用到的內部函式。它載入以後會把自己登記在 B */
S.core = { H, say, setStab, setInf, setTens, gain, seize, mine3, firm, dryland, titles, B: null };
Object.assign(S, { by, clamp, rng, shuffle, G, nat, nm, natList: list, warsOf, sideOf, enemies, occOf, fx, clout, mood, weight, drift, lawChance, spyChance, cabCost, price, swing, raw, quote,
  v3, firm, mayTake, undivided, myMap, keepers, fenced, retaken, lead, robber, verts, grace, present, waitFor, holds, sitesOf, loose, spot, siteWhy, autoSites, holder, guardAt, portsOf, yields, siege, bill, costs, vp, ambOk, gdp, taxOf, unrest, calc, tacOk, resOf, odds, focusWhy, at, seat, mapOf, hasRiver, riverAt, where, fight, apply, fold, live, sortActs, ageOf });
})(typeof window !== 'undefined' ? window : globalThis);
