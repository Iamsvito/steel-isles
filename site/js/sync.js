/* 鋼鐵列島：存檔與同步。每局先存在這台裝置，再看人在哪裡：
   公開網站用房號連線（net.js），在 Claude 頁面裡用那個頁面的共享資料庫。
   共享資料庫裡每次開頁面都用自己的一份動作紀錄（logs/<裝置>），不會蓋掉別人的。 */
(function (root) {
'use strict';
const S = root.SIL;
const LS = {
  get(k) { try { return JSON.parse(localStorage.getItem('sil.' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('sil.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('sil.' + k); } catch (e) { /* 沒有儲存空間 */ } },
};
const uid = () => Math.random().toString(36).slice(2, 8);
const dev = uid();
/* dev 每次開頁面都換，用來替動作編號；id 是這台裝置固定的代號，用來認「這一國歸誰管」 */
const id = LS.get('dev') || uid() + uid(); LS.set('dev', id);
const St = {
  id,
  gid: null, room: null, net: null, acts: new Map(), own: [], state: null, games: {}, db: null, can: null, link: 'try', cloud: new Set(), seq: 0,
  subs: [], busy: false, dirty: false, fn: () => {}, seen: false,
};
const emit = why => St.fn(why);
const refold = () => { St.state = S.fold([...St.acts.values()]); };
const lamport = () => { let m = 0; St.acts.forEach(a => { if (a.l > m) m = a.l; }); return m + 1; };
function keep() {
  if (!St.gid) return;
  const s = St.state; St.games[St.gid] = { id: St.gid, name: s ? s.name : '戰局', at: Date.now(), nats: s ? s.order.map(i => s.N[i].name) : [], y: s ? s.year : 0, over: !!(s && s.over), room: St.room || undefined };
  LS.set('games', Object.values(St.games).filter(g => LS.get('g.' + g.id) || g.id === St.gid).sort((a, b) => b.at - a.at).slice(0, 8));
  LS.set('g.' + St.gid, { acts: [...St.acts.values()], own: St.own.slice(St.saved || 0), room: St.room || undefined }); LS.set('last', St.gid);
}
/* 這台裝置管哪幾國。3.0 以前的戰局誰都能按 */
const mine = () => { const s = St.state; return !s || readonly() ? [] : s.cfg.v3 ? s.order.filter(i => s.who[i] === id) : s.order.slice(); };
/* 唯讀：這局在雲端，而這個人沒有寫入權 */
const readonly = () => !!St.gid && St.can === false && St.cloud.has(St.gid);

/* 這台裝置的動作從 0 開始連號，別人才知道有沒有漏 */
const renum = () => { St.seq = 0; St.acts.forEach(a => { if (a.id.slice(5, 11) === dev) St.seq = Math.max(St.seq, parseInt(a.id.slice(11), 36) + 1); }); };
const leave = () => { if (St.net) St.net.end(); St.net = null; };
function open(gid) {
  St.subs.forEach(f => f()); St.subs = []; leave(); St.gid = gid; St.room = null; St.acts = new Map(); St.own = []; St.saved = 0; St.seen = false; St.wait = 0;
  if (!gid) { St.state = null; LS.del('last'); tag(); emit('open'); return; }
  const c = LS.get('g.' + gid); if (c && Array.isArray(c.acts)) { c.acts.forEach(a => St.acts.set(a.id, a)); St.own = Array.isArray(c.own) ? c.own.filter(a => St.acts.has(a.id)) : []; St.room = c.room || null; }
  renum(); refold(); LS.set('last', gid); listen(); tag(); if (St.room) dial(); emit('open');
}
function create(d) {
  const gid = 'g' + Date.now().toString(36) + dev; St.subs.forEach(f => f()); St.subs = []; leave(); St.gid = gid; St.room = null; St.acts = new Map(); St.own = []; St.saved = 0; St.seen = true; St.seq = 0; St.wait = 0; tag();
  push('new', Object.assign({ id: gid, v3: 2, mv: 1, w: id }, d)); listen(); return gid;
}
/* ---------- 房間 ---------- */
/* 網址後面掛房號，重新整理會回到同一間，直接把網址傳出去也行 */
const tag = () => { try { const h = St.room ? '#' + St.room : ''; if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h); } catch (e) { /* 有些環境不給改網址 */ } };
function dial() {
  leave(); if (!St.room || !S.Net || !S.Net.can()) return; const code = St.room;
  St.net = new S.Net.Room(code, dev, { all: () => [...St.acts.values()], me: () => mine().map(i => i[0]).join(''), status: () => { if (St.room === code) emit('link'); }, acts: l => { if (St.room === code) merge(l); } });
}
function merge(l) {
  let add = 0; l.forEach(a => { if (!St.acts.has(a.id)) { St.acts.set(a.id, a); add++; } }); if (!add) return; const was = St.state; refold();
  if (St.wait && St.state) { const all = [...St.acts.values()], n = all.filter(a => a.t === 'fork').sort((x, y) => y.l - x.l)[0] || all.find(a => a.t === 'new'), old = St.gid; St.gid = (n && n.d && typeof n.d.id === 'string' && /^g[a-z0-9]{6,24}$/.test(n.d.id)) ? n.d.id : old; St.wait = 0; delete St.games[old];
    /* 這台裝置以前玩過這一局：兩邊的動作合起來，還沒傳出去的才不會被蓋掉 */
    const c = LS.get('g.' + St.gid), n0 = St.acts.size; if (c && Array.isArray(c.acts)) c.acts.forEach(a => { if (a && a.id && !St.acts.has(a.id)) St.acts.set(a.id, a); }); if (St.acts.size > n0) { refold(); if (St.net) St.net.hi(1); }
    renum(); keep(); emit('open'); return; }
  if (St.state) keep(); emit(was ? 'remote' : 'open');
}
/* 把目前這局開成房間 */
function share() { if (!St.gid || !S.Net || !S.Net.can()) return null; if (!St.room) { St.room = S.Net.fresh(); keep(); tag(); dial(); emit('link'); } return St.room; }
function join(code) {
  code = S.Net ? S.Net.good(code) : ''; if (code.length !== S.Net.LEN || !S.Net.can()) return false; if (St.room === code) return true;
  /* 這台裝置有存檔就先打開它，不必等網路 */
  const g = Object.values(St.games).find(x => (LS.get('g.' + x.id) || {}).room === code); if (g) { open(g.id); return true; }
  St.subs.forEach(f => f()); St.subs = []; leave(); St.gid = 'r' + code; St.room = code; St.acts = new Map(); St.own = []; St.saved = 0; St.seq = 0; St.state = null; St.wait = Date.now(); tag(); dial(); emit('open'); return true;
}
/* 只離開房間，這局留在這台裝置 */
function unshare() { leave(); St.room = null; keep(); tag(); emit('link'); }
function push(t, d) {
  if (!St.gid || readonly()) return null;
  const l = lamport(), a = { id: String(l).padStart(5, '0') + dev + (St.seq++).toString(36), l, t, d: d || {}, w: id };
  St.acts.set(a.id, a); St.own.push(a); refold(); keep(); if (St.net) St.net.push([a]); later(); emit(t); return a;
}
/* 復原：只退自己裝置按的。別人已經接著做了，就只能退只動到自己的那幾種（LONE）；回答過的、擲過骰子的不能反悔。回傳退掉的動作，不能退就回傳一句話。
   放棋子和走路（MEN）：還在同一步就能退。已經換人了，別人可能照著你的棋子做了決定，就不行 */
const LONE = ['site', 'built', 'flag', 'cnt', 'adj', 'gold', 'focus', 'rush', 'name', 'amb', 'ambok', 'evfail', 'counter'], MEN = ['lay', 'lift', 'auto4', 'go'];
function undo() {
  const s = St.state, all = S.live([...St.acts.values()]), l = all.filter(a => a.t !== 'new'); if (!l.length) return '沒有可以退回的動作。';
  if (!s || !s.cfg.v3) { const a = l[l.length - 1]; push('undo', { x: a.id }); return a; }
  const own = l.filter(a => a.w === id && !['who', 'v3', 'want', 'unwant', 'allow', 'out', 'back', 'fork'].includes(a.t)), a = own[own.length - 1]; if (!a) return '你還沒有做什麼可以退回。';
  const after = l.slice(l.indexOf(a) + 1).some(x => x.w !== id), solo = mine().length === S.present(s).length;
  const same = () => { const was = S.fold(all.slice(0, all.indexOf(a))); return !!was && S.at(was) === S.at(s); };
  if (!solo && !s.duel && ['raid', 'raze'].includes(a.t)) return '骰子擲過了，不能反悔。';
  if (after && !LONE.includes(a.t) && !(MEN.includes(a.t) && same())) return '別人已經接著做了，不能退回。'; if (!solo && ['defend', 'pick', 'side', 'ans'].includes(a.t)) return '已經回答了，不能反悔。';
  push('undo', { x: a.id }); return a;
}

/* ---------- 雲端 ---------- */
let retry = 0, timer = 0;
/* 連按好幾下時，停一下再一起寫 */
const later = () => { clearTimeout(timer); timer = setTimeout(flush, 220); };
async function flush() {
  clearTimeout(timer);
  if (!St.db || St.can === false || !St.gid || !St.own.length) return;
  if (St.busy) { St.dirty = true; return; }
  St.busy = true; St.dirty = false; const gid = St.gid, own = St.own.slice();
  try {
    const s = St.state;
    if (!St.cloud.has(gid) || St.metaKey !== metaKey(s)) { St.metaKey = metaKey(s); await St.db.doc('games/' + gid).set({ name: s ? s.name : '戰局', at: Date.now(), y: s ? s.year : 0, over: !!(s && s.over), nats: s ? s.order.map(i => s.N[i].name) : [] }); St.cloud.add(gid); }
    await St.db.doc('games/' + gid + '/logs/' + dev).set({ acts: own }); retry = 0;
    if (gid === St.gid) { St.saved = own.length; keep(); if (St.link !== 'on') { St.link = 'on'; emit('link'); } }
  } catch (e) {
    const c = e && e.code; St.metaKey = null;
    if (c === 'invalid_argument') { St.can = false; emit('link'); }
    else if (c === 'revoked' || c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') { St.db = null; St.link = 'off'; emit('link'); }
    else { if (++retry > 1 && St.link !== 'wait') { St.link = 'wait'; emit('link'); } if (retry < 40) setTimeout(flush, Math.min(15000, 900 * retry) + Math.random() * 600); }
  }
  St.busy = false; if (St.dirty) flush();
}
const metaKey = s => s ? s.name + s.year + s.over + s.order.map(i => s.N[i].name).join() : '';
function listen() {
  if (!St.db || !St.gid) return; const gid = St.gid;
  const wait = setTimeout(() => { if (St.link === 'on' && !St.seen) { St.link = 'wait'; emit('link'); } }, 10000);
  St.subs.push(() => clearTimeout(wait));
  St.subs.push(St.db.collection('games/' + gid + '/logs').onSnapshot(q => {
    if (gid !== St.gid) return; let add = 0;
    q.docs.forEach(d => { const x = d.data(); if (x && Array.isArray(x.acts)) x.acts.forEach(a => { if (a && a.id && typeof a.l === 'number' && !St.acts.has(a.id)) { St.acts.set(a.id, a); add++; } }); });
    if (!q.metadata.fromCache) { clearTimeout(wait); St.seen = true; if (q.docs.length) St.cloud.add(gid); if (St.link !== 'on') { St.link = 'on'; emit('link'); }
      /* 上次離線時留在這台裝置、雲端還沒有的動作，補傳上去 */
      const have = new Set(); q.docs.forEach(d => { const x = d.data(); (x && x.acts || []).forEach(a => have.add(a.id)); }); if (St.own.some(a => !have.has(a.id)) && !St.busy) flush(); }
    /* 只能看的人：離線時亂按的動作不算數 */
    if (St.can === false && St.own.length && St.cloud.has(gid)) { St.own.forEach(a => St.acts.delete(a.id)); St.own = []; add = 1; }
    if (add) { refold(); keep(); emit('remote'); }
  }, () => { St.link = 'off'; emit('link'); }));
}
async function connect() {
  const c = root.claude; if (!c || !c.use) { St.link = 'off'; emit('link'); return; }
  try {
    const db = await c.use('db'); if (!db) { St.link = 'off'; emit('link'); return; }
    const user = await c.use('user').catch(() => null); try { St.can = user ? await user.can('data.write') : null; } catch (e) { St.can = null; }
    St.db = db; St.link = 'on';
    db.collection('games').orderBy('at', 'desc').limit(20).onSnapshot(q => {
      q.docs.forEach(d => { const x = d.data() || {}; St.cloud.add(d.id); const o = St.games[d.id]; if (!o || (x.at || 0) > (o.at || 0) || o.cloud) St.games[d.id] = { id: d.id, name: String(x.name || '戰局'), at: +x.at || 0, y: +x.y || 0, over: !!x.over, nats: Array.isArray(x.nats) ? x.nats.map(String) : [], cloud: 1 }; });
      const ids = new Set(q.docs.map(d => d.id)); if (!q.metadata.fromCache && q.docs.length < 20) Object.keys(St.games).forEach(k => { if (St.games[k].cloud && !ids.has(k)) delete St.games[k]; });
      emit('games');
    }, () => {});
    listen(); flush(); emit('link');
  } catch (e) { St.link = 'off'; emit('link'); }
}
/* 刪掉一局。共享資料庫裡的局，如果還有別的裝置在玩，就不能幫大家刪（回傳 false） */
async function remove(gid) {
  let q = null; if (St.db && St.can !== false && St.cloud.has(gid)) { try { q = await St.db.collection('games/' + gid + '/logs').get(); const s = S.fold(q.docs.flatMap(d => { const x = d.data(); return x && Array.isArray(x.acts) ? x.acts : []; })); if (s && s.who && !s.over && new Set(Object.values(s.who).filter(Boolean)).size > 1) return false; } catch (e) { q = null; } }
  delete St.games[gid]; LS.del('g.' + gid); LS.set('games', (LS.get('games') || []).filter(g => g.id !== gid)); if (St.gid === gid) open(null);
  if (q) { try { for (const d of q.docs) await St.db.doc('games/' + gid + '/logs/' + d.id).delete(); await St.db.doc('games/' + gid).delete(); St.cloud.delete(gid); } catch (e) { /* 下次再刪 */ } }
  emit('games'); return true;
}
function start(fn) { St.fn = fn; document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); (LS.get('games') || []).forEach(g => { if (g && g.id) St.games[g.id] = g; }); const hash = S.Net ? S.Net.good(location.hash) : '', last = LS.get('last'); if (!(hash.length === 6 && S.Net.can() && join(hash)) && last && LS.get('g.' + last)) open(last); connect(); }
addEventListener('hashchange', () => { const h = S.Net ? S.Net.good(location.hash) : ''; if (h.length === 6 && h !== St.room) join(h); });
/* 存檔碼：整局動作壓成一段文字，斷網或換裝置時用 */
const dump = () => St.gid ? 'SIL1:' + btoa(unescape(encodeURIComponent(JSON.stringify([...St.acts.values()])))) : '';
function load(txt) { try { const a = JSON.parse(decodeURIComponent(escape(atob(String(txt).trim().replace(/^SIL1:/, ''))))); if (!Array.isArray(a) || !a.some(x => x.t === 'new') || !S.fold(a)) return false; copy(a); return true; } catch (e) { return false; } }
/* 另存一局：動作整份抄過去，每一國都歸這台。原來那一局和房間裡的人都不受影響 */
function copy(a) {
  const gid = 'g' + Date.now().toString(36) + dev; St.subs.forEach(f => f()); St.subs = []; leave(); St.gid = gid; St.room = null; tag(); St.acts = new Map(a.map(x => [x.id, x])); St.own = a.slice(); St.saved = 0; St.seen = true; St.wait = 0; renum(); refold();
  const s = St.state; if (s.cfg.v3 && !s.over && mine().length < s.order.length) push('fork', { id: gid }); keep(); listen(); flush(); emit('open');
}
const fork = () => { if (!St.state || St.state.over || readonly()) return false; copy([...St.acts.values()]); return true; };
S.Store = Object.assign(St, { open, create, share, unshare, join, push, undo, start, remove, readonly, mine, dump, load, fork, LS, dev });
})(window);
