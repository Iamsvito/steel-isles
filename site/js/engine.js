/* 鋼鐵列島：規則引擎。整局 = 一串動作；fold（動作） 就得到目前局面，所以復原、同步、重播都不會打架。 */
(function (root) {
'use strict';
const S = root.SIL;
const { NATS, GOODS, AGES, LENS, IGS, CATS, LAWS, TRAITS, TRACKS, FOCUS, UNITS, TERRAIN, TAC, RESULTS, GOALS, PACTS, EVENTS, AMBS, COSTS } = S;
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
/* q > 0 買，q < 0 賣；逐張計價，買越多越貴。沒港口賣價少 £1，專用港多 £1 */
function quote(s, n, g, q) {
  const f = fx(s, n), m = s.mk[g], port = n.ports[g] ? 1 : n.ports.any || f.port ? 0 : -1; let b = m.b, a = m.s, sum = 0; const each = [];
  const first = !(n.tr[g]);
  for (let i = 0; i < Math.abs(q); i++) {
    let p;
    if (q > 0) { b++; p = toPrice(raw(g, b, a)) + (n.inf >= 5 ? 1 : 0); if (first && i === 0) p += f.buy1 || 0; }
    else { a++; p = toPrice(raw(g, b, a)) + port; if (first && i === 0) p += f.sell1 || 0; }
    p = Math.max(1, p); each.push(p); sum += p;
  }
  return { sum: q > 0 ? -sum : sum, each, b, s: a };
}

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
  if (n.town) l.push(['省城', n.town]);
  if (n.city) l.push(['工業城', n.city * 2]);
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
const demand = (s, o, k) => { for (const g in o) s.mk[g][k] += o[g]; };
function titles(s) {
  const top = (key, min, slot) => {
    const v = list(s).map(n => [n.id, n[key]]).sort((a, b) => b[1] - a[1]), best = v[0][1], held = s.title[slot];
    if (best < min) s.title[slot] = null;
    else if (v.filter(x => x[1] === best).length === 1) s.title[slot] = v[0][0];
    else if (!held || s.N[held][key] < best) s.title[slot] = null;
  };
  top('army', LENS[s.cfg.len].arm, 'army'); top('ship', 4, 'sea');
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
  if (goal === 'town' && l.town) { l.town--; w.town++; }
  if (goal === 'city' && l.city) { l.city--; w.city++; }
  if (goal === 'tribute') s.trib.push({ from: lose, to: win, r: 3 });
  if (goal === 'humil') { w.vx++; l.vx--; }
  if (goal === 'disarm') l.army = Math.min(l.army, 2);
  s.due.push(`${w.name}對${l.name}執行「${g.n}」：${g.t}`);
}
/* 換旗。打仗換來的先記下戰前是誰的，戰爭結束才還得回去 */
function seize(s, w, c, by) { if (w && !(c in w.was)) w.was[c] = s.own[c] || ''; s.own[c] = by; }
function startWar(s, p, id) {
  const ws = {}; [...p.a, ...p.d].forEach(x => { ws[x] = 5 + Math.floor(s.N[x].stab / 2); });
  s.wars.push({ id, a: p.a, d: p.d, goals: p.goals, ws, r: s.round, was: {} });
  s.N[p.a[0]].started++;
  setTens(s, 10);
  say(s, 'war', `${p.a.map(x => nm(s, x)).join('、')}向${p.d.map(x => nm(s, x)).join('、')}開戰。`, p.a[0]);
}

const H = {
  new(_, d, a) {
    const L = LENS[d.len] ? d.len : 'std', len = LENS[L], r = rng(d.seed), blitz = L === 'blitz';
    const s = { v: 1, id: d.id, name: d.name, cfg: Object.assign({ len: L, rolls: d.rolls || len.rolls, amb: d.amb !== false, nuke: d.nuke !== false }, d.riv ? { riv: 1 } : {}),
      order: d.nats.map(n => n.id), N: {}, round: 1, step: 'S', turn: 0, age: ageOf(L, 1), year: len.y[0], last: len.y.length,
      mk: {}, tens: len.t0, ev: null, evq: [0, 1, 2].map(i => shuffle(EVENTS.filter(e => e.age === i && (!e.riv || d.riv)).map(e => e.id), r)), dq: [], dice: [],
      own: {}, gone: {}, play: null, wars: [], pacts: [], occ: [], trib: [], bat: null, due: [], ww: null, over: false, led: null, log: [],
      title: { rail: null, army: null, sea: null }, metro: { t: null, p: null, s: null }, map: d.map || null, rmod: {}, medals: [] };
    GOODS.forEach(g => { s.mk[g.id] = { b: MB, s: MB, h: [] }; });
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
    titles(s);
    say(s, 'gold', `「${s.name}」開局，${s.order.length} 個列強登場。`);
    return s;
  },

  next(s, d) {
    if (d.at !== at(s) || s.over) return s;
    if (s.step === 'S') { say(s, 'era', `${AGES[s.age].n}開始。`); return dawn(s, rng(d.seed)); }
    if (s.step === 'A') { s.step = 'B'; return s; }
    if (s.step === 'B') { s.step = 'C'; s.turn = 0; return s; }
    if (s.step === 'C') { if (s.turn < s.order.length - 1) s.turn++; else { s.step = 'D'; } return s; }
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
    s.ev.win = d.n; n.vx++; if (e.fx.canal) n.canal++; else setStab(n, 1);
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
    d.l.forEach(([g, q]) => {
      if (!G[g] || !q || (q < 0 && fx(s, n).nosell)) return;
      const dir = q > 0 ? 'b' : 's'; if (n.tr[g] && n.tr[g] !== dir) return;
      const k = quote(s, n, g, q); s.mk[g].b = k.b; s.mk[g].s = k.s; n.tr[g] = dir; sum += k.sum;
      (q > 0 ? buy : sell).push(`${G[g].n}${Math.abs(q)}`);
    });
    if (!buy.length && !sell.length) return s;
    n.lt = { r: s.round, sum, buy, sell };
    say(s, 'gold', `${n.name}${sell.length ? '賣出' + sell.join('、') : ''}${sell.length && buy.length ? '，' : ''}${buy.length ? '買進' + buy.join('、') : ''}，${sum < 0 ? '付' : '收'} £${Math.abs(sum)}。`, n.id);
    return s;
  },
  cnt(s, d) {
    const n = s.N[d.n]; if (!n) return s;
    const max = { town: 12, city: 8, army: 40, ship: 20, t: AGES[s.age].cap, p: AGES[s.age].cap, s: AGES[s.age].cap }[d.k]; if (max == null) return s;
    n[d.k] = clamp(d.v | 0, 0, max); if ('tps'.includes(d.k)) metros(s); titles(s); return s;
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
  map(s, d) { s.map = d.code || null; s.own = {}; s.gone = {}; return s; },
  /* 替進行中的地圖標上河：格子和旗子都不動，舊戰局才能中途加河 */
  riv(s, d) { const a = S.decode && S.decode(d.code), b = mapOf(s); if (!a || !b || a.rows.join() !== b.rows.join() || a.c.some((x, k) => x.t !== b.c[k].t)) return s; s.map = d.code; say(s, 'gold', a.rv ? `測量隊在地圖上標出 ${a.rv.length} 條河。` : '地圖上的河拿掉了。'); return s; },
  /* 在地圖上插旗：只是標記誰控制哪一格，棋盤才是準的 */
  flag(s, d) { if (!where(s, d.c)) return s; s.wars.forEach(w => { delete w.was[d.c]; }); if (d.n === '-' || s.N[d.n]) s.own[d.c] = d.n; else delete s.own[d.c]; return s; },
  name(s, d) { const n = s.N[d.n]; if (n && d.name) n.name = String(d.name).slice(0, 12); return s; },
  due(s) { s.due = []; return s; },

  play(s, d) {
    const a = s.N[d.a], t = s.N[d.d]; if (!a || !t || a === t || s.play || s.ww || s.round <= LENS[s.cfg.len].grace) return s;
    const goals = (d.goals || []).filter(g => by(GOALS, g)).slice(0, 2); if (!goals.length || enemies(s, d.a, d.d)) return s;
    const free = t.inf >= 5, pay = goals.length - (free ? 1 : 0); if (a.pp < pay) return s;
    const inf = free ? 0 : goals.reduce((x, g) => x + by(GOALS, g).inf, 0);
    a.pp -= pay; setInf(a, inf); setTens(s, 5);
    s.play = { a: [d.a], d: [d.d], goals: goals.map(g => ({ g, by: d.a, to: d.d })), inf, side: {}, end: d.end || 0, pa: null, pd: null, sent: 0 };
    say(s, 'dip', `${a.name}對${t.name}發動外交博弈，要求「${goals.map(g => by(GOALS, g).n).join('、')}」。`, a.id); return s;
  },
  counter(s, d) { const p = s.play; if (!p) return s; p.goals = p.goals.filter(g => g.by !== p.d[0]); if (by(GOALS, d.g)) p.goals.push({ g: d.g, by: p.d[0], to: p.a[0] }); return s; },
  side(s, d) {
    const p = s.play; if (!p || p.a[0] === d.n || p.d[0] === d.n || !s.N[d.n]) return s;
    p.a = p.a.filter(x => x !== d.n); p.d = p.d.filter(x => x !== d.n); p.side[d.n] = d.v;
    if (d.v === 'a') p.a.push(d.n); if (d.v === 'd') p.d.push(d.n); return s;
  },
  pick(s, d) { const p = s.play; if (!p) return s; p[d.w === 'a' ? 'pa' : 'pd'] = d.v; return s; },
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
    const a = s.N[d.a]; if (!a || !s.N[d.d] || s.play || s.ww || !fx(s, a).surprise || enemies(s, d.a, d.d)) return s;
    setInf(a, by(GOALS, d.g).inf + 2); setTens(s, 6);
    startWar(s, { a: [d.a], d: [d.d], goals: [{ g: d.g, by: d.a, to: d.d }, { g: 'free', by: d.d, to: d.a }] }, 'w' + s.log.length); return s;
  },
  join(s, d) { const w = s.wars.find(x => x.id === d.w); if (!w || !s.N[d.n] || sideOf(w, d.n)) return s; w[d.v].push(d.n); w.ws[d.n] = 5 + Math.floor(s.N[d.n].stab / 2); say(s, 'war', `${nm(s, d.n)}加入戰局。`, d.n); return s; },

  battle(s, d) {
    const b = d.b, c = calc(s, b), sea = b.ter === 'sea';
    const tac = sea ? 0 : TAC[d.ta][d.td], m = c.adv + tac + d.ra[0] + d.ra[1] - d.rd[0] - d.rd[1], R = resOf(m), k = sea ? 'ship' : 'army';
    const la = Math.min(R.a, c.all[0]), ld = Math.min(R.d, c.all[1]), na = s.N[b.a], nd = s.N[b.d];
    if (na) na[k] = Math.max(0, na[k] - la); if (nd) nd[k] = Math.max(0, nd[k] - ld);
    const w = nd && enemies(s, b.a, b.d);
    if (w) { const x = { crush: [0, 3], break: [0, 2], costly: [0, 1], stall: [1, 0], rout: [2, 0] }[R.id]; w.ws[b.a] = clamp(w.ws[b.a] - x[0], 0, 15); w.ws[b.d] = clamp(w.ws[b.d] - x[1], 0, 15); }
    if (b.A.nuke && na) { na.nuked = 1; setInf(na, 5); list(s).forEach(n => { if (n !== na) setStab(n, -1); }); say(s, 'war', `${na.name}使用原子武器。沒有人慶祝。`, na.id); }
    setTens(s, nd ? 2 : 1);
    s.bat = { r: s.round, y: s.year, b, ta: d.ta, td: d.td, ra: d.ra, rd: d.rd, m, res: R.id, la, ld, left: Math.max(0, c.all[1] - ld), a: c.a, d: c.d, tac, trap: 0, no: (s.bat ? s.bat.no : 0) + 1 };
    const pl = where(s, b.at), won = ['crush', 'break', 'costly'].includes(R.id); if (pl && won) { seize(s, w, b.at, b.a); if (b.d === 'x') s.gone[b.at] = 1; }
    say(s, 'war', pl ? `${fight(s, b.at)}，${nm(s, b.a)}進攻${nm(s, b.d)}：${R.n}。` : `${nm(s, b.a)}在${by(TERRAIN, b.ter).n}進攻${nm(s, b.d)}：${R.n}。`, b.a); titles(s); return s;
  },
  trap(s, d) {
    const x = s.bat; if (!x || x.no !== d.no || x.trap || !['crush', 'break', 'costly'].includes(x.res)) return s;
    x.trap = 1; const n = s.N[x.b.d], k = x.b.ter === 'sea' ? 'ship' : 'army'; if (n) n[k] = Math.max(0, n[k] - x.left);
    const w = n && enemies(s, x.b.a, x.b.d); if (w) w.ws[x.b.d] = clamp(w.ws[x.b.d] - 1, 0, 15);
    say(s, 'war', `${nm(s, x.b.d)}的部隊無路可退，全軍覆沒。`, x.b.d); titles(s); return s;
  },
  take(s, d) {
    const a = s.N[d.by], t = s.N[d.from], w = enemies(s, d.by, d.from); if (!a || !t || !t[d.k] || !w) return s;
    t[d.k]--; const pl = where(s, d.at); s.occ.push({ id: 'o' + s.log.length, by: d.by, from: d.from, k: d.k, cap: !!d.cap, at: pl ? d.at : null }); if (pl) seize(s, w, d.at, d.by);
    w.ws[d.from] = clamp(w.ws[d.from] - (d.cap ? 5 : 2), 0, 15); w.ws[d.by] = clamp(w.ws[d.by] + 1, 0, 15); setTens(s, 4);
    say(s, 'war', `${a.name}攻下${t.name}的${d.cap ? '首都' : d.k === 'city' ? '工業城' : '省城'}${pl}。`, a.id); return s;
  },
  freed(s, d) {
    const i = s.occ.findIndex(o => o.id === d.o); if (i < 0) return s; const o = s.occ[i]; s.occ.splice(i, 1); s.N[o.from][o.k]++;
    const w = enemies(s, o.by, o.from); if (w) w.ws[o.from] = clamp(w.ws[o.from] + 1, 0, 15);
    if (o.at != null) s.own[o.at] = o.from; say(s, 'war', `${nm(s, o.from)}收復${where(s, o.at) || '失土'}。`, o.from); return s;
  },
  end(s, d) {
    const i = s.wars.findIndex(w => w.id === d.w); if (i < 0 || d.w === 'ww') return s; const w = s.wars[i]; s.wars.splice(i, 1);
    const both = [...w.a, ...w.d], stay = s.occ.filter(o => (d.keep || []).includes(o.id)).map(o => o.at);
    for (const k in w.was) if (!stay.includes(+k)) { if (w.was[k]) s.own[k] = w.was[k]; else delete s.own[k]; }
    s.occ = s.occ.filter(o => { if (!(both.includes(o.by) && both.includes(o.from))) return true; const kept = (d.keep || []).includes(o.id); s.N[kept ? o.by : o.from][o.k]++; if (!kept && o.at != null) s.own[o.at] = o.from; return false; });
    if (d.v === 'a' || d.v === 'd') {
      const win = w[d.v], lose = w[d.v === 'a' ? 'd' : 'a'];
      win.forEach((x, k) => { s.N[x].vx += k ? 1 : 2; s.N[x].won++; setStab(s.N[x], 1); }); lose.forEach(x => { s.N[x].lostw++; setStab(s.N[x], -2); });
      w.goals.filter(g => win.includes(g.by)).forEach(g => enforce(s, g.g, g.by, g.to));
      say(s, 'war', `戰爭結束，${win.map(x => nm(s, x)).join('、')}獲勝。`, win[0]);
    } else say(s, 'war', `${w.a.map(x => nm(s, x)).join('、')}和${w.d.map(x => nm(s, x)).join('、')}簽下停戰協定，雙方回到戰前邊界。`, w.a[0]);
    setTens(s, -6); return s;
  },
  pact(s, d) { if (!PACTS[d.k] || !s.N[d.a] || !s.N[d.b] || d.a === d.b || s.pacts.some(p => p.k === d.k && [p.a, p.b].includes(d.a) && [p.a, p.b].includes(d.b))) return s; s.pacts.push({ id: 'p' + s.log.length, k: d.k, a: d.a, b: d.b, r: PACTS[d.k].r }); say(s, 'dip', `${nm(s, d.a)}和${nm(s, d.b)}簽訂「${PACTS[d.k].n}」。`, d.a); return s; },
  unpact(s, d) { const i = s.pacts.findIndex(p => p.id === d.p); if (i < 0 || !s.N[d.by]) return s; const p = s.pacts[i]; s.pacts.splice(i, 1); const n = s.N[d.by]; setInf(n, 2); setStab(n, -1); setTens(s, 3); say(s, 'dip', `${n.name}撕毀「${PACTS[p.k].n}」。`, d.by); return s; },
  bloc(s, d) { const w = s.wars.find(x => x.id === 'ww'); if (!w || !s.N[d.n]) return s; w.a = w.a.filter(x => x !== d.n); w.d = w.d.filter(x => x !== d.n); w[d.v].push(d.n); w.ws[d.n] = w.ws[d.n] || 5 + Math.floor(s.N[d.n].stab / 2); return s; },
};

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
  s.step = 'A'; s.turn = 0; s.rmod = {}; s.led = null; s.bat = null; s.lastPlay = null; s.due = [];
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
  say(s, 'news', `${e.n}。${e.s}`);
  if (s.dq.length < s.cfg.rolls) s.dq = diceDeck(r);
  s.dice = s.dq.splice(0, s.cfg.rolls);
  if (s.dice.some(d => d[0] + d[1] === 7)) s.riot = unrest(s).id; else s.riot = null;
  GOODS.forEach(g => { const m = s.mk[g.id]; m.h.push(price(s, g.id)); if (m.h.length > 16) m.h.shift(); });
  return s;
}

/* 結算：稅收、穩定、國策、頭銜、緊張度 */
function ledger(s, r) {
  const L = list(s), rows = {}; metros(s);
  L.forEach(n => {
    const f = fx(s, n), tax = taxOf(s, n), dr = drift(s, n), row = { gold: tax.v, gl: tax.l, take: f.take.slice(), from: n.stab, goal: dr.goal, sl: dr.l, sx: [], now: [] };
    setStab(n, dr.v);
    const pp = 2 + (f.pp || 0); n.pp = clamp(n.pp + pp, 0, 10); row.pp = pp;
    setInf(n, -1);
    IGS.forEach(g => { if (n.ig[g.id]) n.ig[g.id] -= Math.sign(n.ig[g.id]); });
    if (n.fc) { n.fl--; if (n.fl <= 0) { const c = by(FOCUS, n.fc), x = c.fx || {}; n.done.push(c.id); n.fc = null; n.fl = 0; row.focus = c.id; if (c.now) row.now.push(c.now);
      if (x.army1) n.army += 1; if (x.vp1) n.vx += x.vp1; if (x.stab1) setStab(n, x.stab1);
      say(s, 'law', `${n.name}完成國策「${c.n}」。`, n.id); } }
    rows[n.id] = row;
  });
  const inc = L.filter(n => fx(s, n).incite);
  inc.forEach(n => { const t = L.filter(x => x !== n).sort((a, b) => a.stab - b.stab)[0]; if (t) { setStab(t, -1); rows[t.id].sx.push([`${n.name}煽動`, -1]); } });
  /* 革命 */
  L.forEach(n => { if (n.stab <= 0) {
    const to = { auto: 'const', const: 'rep', rep: 'auto', total: 'rep' }[n.laws.gov]; n.laws.gov = to; n.gov0++; n.stab = 4; n.army = Math.max(0, n.army - 2); n.vx--;
    warsOf(s, n.id).forEach(w => { w.ws[n.id] = clamp(w.ws[n.id] - 3, 0, 15); });
    rows[n.id].rev = LAWS.gov[to].n; say(s, 'bad', `${n.name}爆發革命，改行${LAWS.gov[to].n}。`, n.id); } });
  if (s.rmod.navy) { const m = Math.max(...L.map(n => n.ship)); if (m > 0) L.filter(n => n.ship === m).forEach(n => { n.vx++; rows[n.id].now.push('海軍競賽第一，+1 分'); }); }
  /* 戰爭支持度 */
  s.wars.forEach(w => { [...w.a, ...w.d].forEach(x => { const agg = w.a.includes(x); if (w.id !== 'ww' && (agg || s.round - w.r >= 2)) w.ws[x] = clamp(w.ws[x] - 1, 0, 15); }); });
  /* 條約、貢金到期 */
  s.pacts = s.pacts.filter(p => --p.r > 0); s.trib = s.trib.filter(t => --t.r > 0);
  titles(s);
  /* 列強大會：每個時代最後一回合 */
  const len = LENS[s.cfg.len].a, ends = [len[0], len[0] + len[1], len[0] + len[1] + len[2]].filter((e, i, a) => e > 0 && a.indexOf(e) === i);
  let cong = null;
  if (ends.includes(s.round) || (s.round >= s.last && !ends.includes(s.round))) {
    const top = f => { const m = Math.max(...L.map(f)); return m > 0 ? L.filter(n => f(n) === m).map(n => n.id) : []; };
    cong = [['經濟第一', top(n => gdp(s, n))], ['軍事第一', top(n => n.army + n.ship / 2)], ['國力第一', top(n => n.t + n.p + n.s)]];
    cong.forEach(([t, w]) => w.forEach(id => { s.N[id].vx++; })); s.medals.push({ r: s.round, y: s.year, c: cong });
    say(s, 'gold', '列強大會：' + cong.map(([t, w]) => `${t} ${w.length ? w.map(x => nm(s, x)).join('、') : '從缺'}`).join('；') + '。');
  }
  /* 市場回穩 + 隨機波動 + 時代需求 + 戰爭需求 */
  GOODS.forEach(g => { const m = s.mk[g.id], pull = v => MB + Math.trunc((v - MB) / 2);
    m.b = Math.max(3, pull(m.b) + Math.floor(r() * 3) - 1 + (AGES[s.age].dem[g.id] || 0)); m.s = Math.max(3, pull(m.s) + Math.floor(r() * 3) - 1); });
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

function apply(s, a) {
  const h = H[a.t]; if (!h || (!s && a.t !== 'new') || (s && a.t === 'new')) return s;
  if (s && s.over && !['ambok', 'cnt', 'rail', 'adj', 'name'].includes(a.t)) return s;
  try { return h(s, a.d || {}, a) || s; } catch (e) { return s; }
}
const sortActs = acts => acts.slice().sort((x, y) => x.l - y.l || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
function live(acts) { const l = sortActs(acts), gone = new Set(); l.forEach(a => { if (a.t === 'undo') gone.add(a.d.x); }); return l.filter(a => a.t !== 'undo' && !gone.has(a.id)); }
/* 別台裝置傳來的動作可能壞掉，跳過就好，不要整局打不開 */
function fold(acts) { let s = null; live(acts).forEach(a => { try { s = apply(s, a); } catch (e) { if (S.strict) throw e; } }); return s; }

Object.assign(S, { by, clamp, rng, shuffle, G, nat, nm, natList: list, warsOf, sideOf, enemies, occOf, fx, clout, mood, weight, drift, lawChance, spyChance, cabCost, price, raw, quote,
  costs, vp, ambOk, gdp, taxOf, unrest, calc, tacOk, resOf, odds, focusWhy, at, seat, mapOf, hasRiver, riverAt, where, fight, apply, fold, live, sortActs, ageOf });
})(typeof window !== 'undefined' ? window : globalThis);
