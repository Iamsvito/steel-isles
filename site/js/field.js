/* 鋼鐵列島：棋子的畫面。點邊線蓋鐵路、點格子放部隊、點自己的軍隊再點要去的地方，還有三條科技樹。規則都在 board.js。 */
(function () {
'use strict';
const K = window.SIL.kit, { S, St, map, U, flag, who, btn, cost, stepper, fold, closeX, lock, toast, A, act, topNow, by, esc, me, mine, shared, turn, big, nm, kind, CN, d6, rnd, undress } = K, B = S.bd;
const { TAC_A, TAC_D, RESULTS, TRACKS, AGES, UNITS } = S, on = s => B.on(s), at = (s, c) => esc(S.where(s, c)), P = v => Math.round(v * 100) + '%';
const UNIT = { rail: '段', bridge: '座', ship: '段', fort: '座', trench: '條', fl: '支', l1: '支', l2: '支', l3: '支', arm: '支', air: '支', art: '組' };
/* 「正規師 1、新兵師 2」 */
const ORD = ['l3', 'arm', 'l2', 'l1', 'art', 'fl', 'air'], tallyK = l => { const o = {}; l.forEach(k => { o[k] = (o[k] || 0) + 1; }); return o; }, lots = o => ORD.filter(k => o[k]).map(k => `${B.NAME[k]} ${o[k]}`).join('、'), force = (s, ids) => lots(tallyK(ids.map(i => s.men[i].k)));
const strong = (s, ids) => ids.reduce((a, i) => a + (B.POW[s.men[i].k] || 0), 0), chipsOf = (s, ids) => `<div class="sq">${map(ids.slice().sort((a, b) => ORD.indexOf(s.men[a].k) - ORD.indexOf(s.men[b].k)), i => `<span class="${B.fresh(s, i) || s.men[i].n !== me(s) ? '' : 'off'}">${S.badge(s.men[i].k, s.men[i].n)}${B.NAME[s.men[i].k]}</span>`)}</div>`;
/* 盒子裡還有的免費額度 */
const gift = (k, v) => k === 'way' ? `鐵路或航線 ${v} 段` : k === 'l1u' ? `新兵師 ${v} 支（也可以換成升級）` : k === 'up' ? `部隊升級 ${v} 次` : B.NAME[k] ? `${B.NAME[k]} ${v} ${UNIT[k]}` : '', gifts = (s, n) => { const b = s.bag[n] || {}; return Object.keys(b).filter(k => b[k]).map(k => gift(k, b[k])).filter(Boolean).join('、'); };

/* ---------- 打仗的帶路 ----------
   開戰以後，卡片上的紅條說「跟誰在打、現在能做什麼」，地圖上的紅箭頭指出往哪裡走。先看這回合還能動的部隊；它們過不去，才看全部的 */
const gone = (s, i) => !!(s.out && s.out[i]), RANK = ['at', 'walk', 'mob', 'sea', 'pass', 'block', 'no', 'none'], rank = L => RANK.indexOf(L.k), roads = new WeakMap();
function route(s, n, d) {
  let m = roads.get(s); if (!m) roads.set(s, m = {}); const k = n + '>' + d; if (m[k]) return m[k];
  const ok = B.all(s, n).filter(i => B.POW[s.men[i].k] && B.fresh(s, i)), all = B.lead(s, n, d), now = ok.length ? B.lead(s, n, d, ok) : null; return (m[k] = now && rank(now) <= rank(all) ? Object.assign({ now: 1 }, now) : all);
}
/* 正在打的國家，碰得到的、近的排前面 */
const rivals = (s, n) => { const l = [...new Set(S.warsOf(s, n).flatMap(w => w[S.sideOf(w, n) === 'a' ? 'd' : 'a']))], v = i => gone(s, i) ? 1e3 : on(s) ? (L => rank(L) * 50 + (L.t || 0) + (L.seg || 0))(route(s, n, i)) : 0; return l.sort((a, b) => v(a) - v(b)); };
const late = (s, n, d) => { const w = S.enemies(s, n, d); return !!w && w.id !== 'ww' && w.r >= s.round; };
/* 一句話說下一步，加一顆按鈕。T：輪到我，現在就能動 */
function clue(s, n, d, T) {
  const x = nm(s, d), soon = late(s, n, d) ? '下一回合起可以進攻。' : ''; if (gone(s, d)) return [`${x}不在，等他回來才能打他。`];
  if (!on(s)) return [soon || (T ? '選一個地方進攻。' : '輪到你的時候，就能進攻。'), T && !soon ? '打仗' : ''];
  const L = route(s, n, d), far = `再走 ${L.t} 次就到他旁邊。`, rail = L.t > 1 && !soon ? '蓋鐵路會更快。' : '', on1 = T && L.now;
  if (L.k === 'at') return soon ? ['部隊已經在他旁邊。下一回合就能進攻。'] : on1 ? B.guard(s, L.path[1]) ? ['打得到了！點紅箭頭指的地方。', '進攻'] : ['紅箭頭指的地方沒有人守，走進去就佔領了。', '走進去'] : [T ? '部隊這回合動過了，下回合再打。' : '輪到你的時候，就能進攻。'];
  if (L.k === 'walk') return on1 ? [`${soon}照紅箭頭走 ${L.t} 次，就到他旁邊。${rail}`, '調動部隊'] : [`${soon}${T ? `部隊這回合走過了，${far}` : `你的部隊再走 ${L.t} 次，就到他旁邊。`}`];
  if (L.k === 'mob') return on1 ? [`${soon}中立守軍擋在路上，先打掉它。`, '打守軍'] : [`${soon}中立守軍擋在路上，要先打掉它。`];
  if (L.k === 'sea') return [`${soon}中間隔著海，要先放航線過去，還差 ${L.seg} 段。`, T ? '放航線' : ''];
  if (L.k === 'pass') {
    const y = nm(s, L.by), talk = T || s.step === 'D', sent = s.asks.some(q => q.k === 'pact' && q.p === 'pass' && q.a === n && q.b === L.by); if (!s.who[L.by]) return [`${soon}路上是${y}的地，沒有人玩他，簽不了條約。也對他宣戰，才過得去。`, talk ? `找${y}` : ''];
    return sent ? [`${soon}路上是${y}的地。等他答應「軍隊通行」，就過得去。`] : [`${soon}路上是${y}的地。跟他簽「軍隊通行」，才過得去。`, talk ? '簽條約' : ''];
  }
  if (L.k === 'block') return [`${soon}${nm(s, L.by)}的部隊擋在路上。請他讓開${s.pacts.some(p => p.k === 'pass' && [p.a, p.b].includes(n) && [p.a, p.b].includes(L.by)) ? '' : '，再簽「軍隊通行」'}。`];
  if (L.k === 'none') return ['你沒有部隊了，先造一支。', T ? '造士兵' : ''];
  if (L.why !== 'port') return [{ ship: `${x}太遠了，船不夠用。`, pir: '海盜擋住了航線。擲到 7，他就會走。', fl: '敵人的艦隊擋住了航線。先派你的艦隊打退它。' }[L.why]];
  return ['走不到他那裡。先在海邊蓋一座村莊，才能放航線。', T ? '蓋村莊' : ''];
}
/* 卡片最上面的紅條。只說離得最近的那一國（或指定的 i）要怎麼打，其他的寫名字就好 */
function warbar(s, n, T, i) {
  if (!n || s.over) return ''; const l = i ? [i] : rivals(s, n), d = l[0]; if (!d) return ''; const [t, b] = clue(s, n, d, T);
  return `<div class="atwar"><p><b>${shared() ? nm(s, n) : ''}和${K.names(s, l)}打${s.ww ? '世界大戰' : '仗中'}</b>${l.length > 1 ? `最近的是${nm(s, d)}。` : ''}${t}${!s.who[d] && !gone(s, d) ? '沒有人玩他，他不會打過來。' : ''}</p>${b ? btn('charge', d, b, 'wb') : ''}</div>`;
}
/* 紅箭頭：輪到我、正在打仗，從最近的部隊指到對方的地。選好部隊以後，從選的那幾支開始 */
function arrow(s) {
  const n = me(s), m = U.mode; if (!on(s) || !turn(s) || s.duel || m && !['army', 'go', 'lay'].includes(m.k)) return null; const d = rivals(s, n).find(i => !gone(s, i)); if (!d) return null;
  let L = route(s, n, d); if (m && m.k === 'go') { const q = B.lead(s, n, d, m.u); if (q.path) L = q; } return L.path ? { p: L.path, e: L.k === 'sea' ? L.e : null, wait: ['sea', 'pass', 'block'].includes(L.k) } : null;   // wait：還過不去，畫成虛線
}
/* 宣戰以前先說：他離多遠、打不打得到 */
function scout(s, n, d) {
  if (!on(s)) return ''; const L = route(s, n, d); return { at: '你的部隊就在他旁邊，下一回合就打得到。', walk: `你的部隊要先走 ${L.t} 次，才到他旁邊。`, mob: `你的部隊要先走 ${L.t} 次才到他旁邊，路上還有中立守軍。`, sea: `中間隔著海，要先放 ${L.seg} 段航線才打得到。`, pass: `路上是${nm(s, L.by)}的地，${s.who[L.by] ? '要先簽「軍隊通行」' : '也要對他宣戰，'}才過得去。`, block: `${nm(s, L.by)}的部隊擋在路上，開戰也打不到。`, no: '你的部隊現在走不到他那裡，開戰也打不到。', none: '你現在沒有部隊，開戰也打不到。' }[L.k];
}
/* 點了去不了、打不到的地方：說為什麼 */
function whyNot(s, n, k, u) {
  const g = B.grid(s), d = B.guard(s, k), raw = i => S.nm(s, i), sail = u && u.some(i => s.men[i] && s.men[i].k === 'fl'), us = B.inHex(s, k).filter(i => s.men[i].n === n), gun = u && gunsOnly(s, u), far = '太遠了。黃框的格子，這回合才走得到。';
  if (us.length && !u) return idle(s, us); if (us.length && !sail) return s.men[u[0]].c === k ? '他們現在就在這一格。' : B.bodies(s, k, n) + u.filter(i => B.POW[s.men[i].k]).length > 3 ? '那一格滿了，最多 3 支。' : far;
  if (gun && d) return '砲兵群不能自己進攻。旁邊的部隊進攻時，它會幫忙。';
  if (d) { const no = B.raidWhy(s, n, k, St.id); if (no) return no; if (d === 'x') return '旁邊沒有你還能動的部隊，打不到那裡。'; const L = B.lead(s, n, d, u); return { walk: `現在還打不到。再走 ${L.t} 次才到${raw(d)}旁邊。`, mob: `現在還打不到。再走 ${L.t} 次才到${raw(d)}旁邊，路上還有中立守軍。`, sea: `現在還打不到，中間隔著海。要先放航線，還差 ${L.seg} 段。`, pass: `現在還打不到，路上是${raw(L.by)}的地。`, block: `現在還打不到，${raw(L.by)}的部隊擋在路上。`, no: { pir: '海盜擋住了航線，部隊過不去。', fl: '敵人的艦隊擋住了航線，部隊過不去。' }[L.why] || '隔著海，部隊過不去。要先有航線。' }[L.k] || '旁邊沒有你還能動的部隊，打不到那裡。'; }
  if (sail) return g.sea(k) ? '太遠了，艦隊一次走 2 格海。' : '艦隊只能走在海上。'; if (g.sea(k)) return '那是海。部隊要沿著航線，或搭艦隊才能過去。';
  const no = B.entry(s, n, k); return no || (gun && !B.beside(s, n, k) ? '砲兵群不能自己去那裡。要有自己的部隊，或靠著自己的城鎮。' : u ? far : '先點你的部隊，再點要去的地方。');
}

/* ---------- 放棋子 ---------- */
const ASK = { rail: '點一條邊線，蓋鐵路', bridge: '點河上的邊線，蓋橋', ship: '點海邊的邊線，放航線', l1: '新兵師放在哪裡？', l2: '正規師放在哪裡？', l3: '精銳師放在哪裡？', arm: '裝甲師放在哪裡？', art: '砲兵群放在哪裡？', fl: '艦隊放在哪一格海？', air: '空軍停在哪座城鎮？', fort: '哪座城鎮要蓋要塞？', trench: '戰壕挖在哪裡？', up: '要升級哪一支？' };
const TIP = { rail: '部隊沿著自己的鐵路走，多遠都不用付小麥。', bridge: '算 1 段鐵路。打過河也不會變弱。', ship: '部隊可以沿著航線過海。', l1: '要在自己的城鎮旁邊。這回合還不能動。', arm: '一次可以走 2 格。這回合還不能動。', art: '不算在一格 3 支裡。你打它隔壁的格子時，攻擊 +2。', fl: '一次走 2 格海，也能載部隊登陸。', air: '停哪一座都一樣。離你任何一座城鎮 3 格以內，打仗都能幫忙。', fort: '旁邊的格子防守 +2，而且要四周全部被佔才會被攻下。', trench: '那一格防守 +1。部隊離開就沒了。', up: '1 級變 2 級，2 級變 3 級。' };
const HEXY = k => !['rail', 'bridge', 'ship', 'air', 'fort'].includes(k), dotsOf = l => l.map(q => Object.assign({ i: q.e != null ? q.e : q.v }, q)), marksOf = l => { const o = {}; l.forEach(q => { o[q.c] = 1; }); return o; };
const spotsCard = (s, n, w, fix) => { const l = B.spots(s, n, w, fix); return !l.length ? null : HEXY(w) ? { mv: marksOf(l), hit: 'laid', miss: '點黃框的格子。' } : { dots: dotsOf(l), on: 'laid' }; };
const payText = c => Object.keys(c).map(k => `${CN[k]} ${c[k]}`).join('、');
function pay(s, n, w) { const t = B.toll(s, n, w), f = t ? t.free : B.credit(s, n, w); return f ? `<p class="ok">這次不用付${s.bag[n][f] > 1 ? `，還有 ${s.bag[n][f]} ${UNIT[w] || '次'}` : ''}。</p>` : t ? `<p class="payit">先付 ${cost(t.c)}</p>${t.less ? '<p class="hint">有「土木測量」：這回合第一段少付 1 張，自己挑。</p>' : ''}` : ''; }
const MODE = {
  lay(s, o, n) {
    const q = spotsCard(s, n, o.w); if (!q) return null; const a = o.w === 'ship' && arrow(s), hot = a && a.e != null && q.dots.find(x => x.e === a.e); if (hot) hot.hot = o.sea = 1; const end = !hot && o.sea && a && !a.wait;   // 打仗隔著海：下一段放哪裡，畫成紅的。接好了也說一聲
    return Object.assign({ n, k: 'mode', back: 1, tag: '蓋東西', h: ASK[o.w], b: `${end ? '<p class="ok">航線接好了！按「好了」，再叫部隊走過去。</p>' : pay(s, n, o.w)}<p class="hint">${hot ? '紅色那一段，往敵人那邊去。' : ''}${TIP[o.w] || ''}</p>`, lay: o.w, go: ['back', null, '好了'] }, q);
  },
  /* 同一格有不一樣的部隊：選要升級哪一支 */
  pickup(s, o, n) { const l = B.spots(s, n, 'up').filter(q => q.c === o.c); return l.length ? { n, k: 'mode', back: 1, tag: '蓋東西', h: ASK.up, b: `<div class="bigs">${map(l, q => big('upone', q.i, `${B.NAME[s.men[q.i].k]}變成${B.NAME[B.upTo(s, n, s.men[q.i].k)]}`))}</div>`, sel: { h: o.c } } : null; },
  /* 軍隊：先點自己的部隊 */
  army(s, o, n) {
    const l = ready(s, n); if (!Object.keys(l).length) return null; const foe = foes(s, n), hit = Object.keys(foe).some(k => B.guard(s, +k) !== 'x'), war = rivals(s, n)[0];
    return { n, k: 'mode', back: 1, tag: '軍隊', h: hit ? '打得到敵人了！' : '點你的部隊', b: `<p>${hit ? '點粉紅框就能進攻。也可以先點黃框裡你的部隊。' : '黃框裡的，這回合還能動。點一下，再點要去的地方。'}</p>${hit ? '' : war ? `<p class="hint">${clue(s, n, war, true)[0]}</p>` : '<p class="hint">想打別的國家，要先按「找別國」宣戰。</p>'}`, mv: l, mark: foe, hit: 'muster', no: k => whyNot(s, n, k) };
  },
  go(s, o, n) {
    const here = B.inHex(s, o.c).filter(i => s.men[i].n === n && B.fresh(s, i)); o.u = o.u.filter(i => here.includes(i)); if (!here.length) return null; if (!o.u.length) o.u = here.slice(0, 1);
    const sea = B.grid(s).sea(o.c), mv = B.reach(s, n, o.c, o.u), foe = foes(s, n, o.u), gas = o.u.filter(i => s.men[i].k === 'arm').length * B.fuel(s, n), some = Object.keys(mv), free = some.some(c => mv[c].by === 'rail'), cutoff = !sea && B.cut(s, n, o.c);
    return { n, k: 'mode', back: 1, tag: `${at(s, o.c)}的${sea ? '艦隊' : gunsOnly(s, here) ? '砲兵群' : '部隊'}`, h: some.length || Object.keys(foe).length ? '要去哪裡？' : '現在沒有地方可以去', b: `${here.length > 1 ? `<p class="lab">誰要去？點一下可以取消</p><div class="chips sqs">${map(here.sort((a, b) => ORD.indexOf(s.men[a].k) - ORD.indexOf(s.men[b].k)), i => `<button class="nat${o.u.includes(i) ? ' on' : ''}" data-a="gowith" data-v="${i}" aria-pressed="${o.u.includes(i)}">${S.badge(s.men[i].k, n)}${B.NAME[s.men[i].k]}</button>`)}</div>` : chipsOf(s, here)}
      <p class="leg">${some.length ? '<span><i class="mvk"></i>走過去</span>' : ''}${Object.keys(foe).length ? '<span><i class="hitk"></i>進攻</span>' : ''}</p><p class="hint">${some.length || Object.keys(foe).length ? `每支付 1 張小麥${free ? '，沿著自己的鐵路不用付' : ''}。${gas ? `沒有石油，還要付 £${gas}。` : ''}` : ''}${cutoff ? '被敵人包圍了，不能進攻，結算時每支少 1 級。' : ''}</p>`, mv, mark: foe, hit: 'goto', no: k => whyNot(s, n, k, o.u), sel: { h: o.c } };
  },
  /* 桌上和網站不一樣：照桌上的樣子改 */
  fix(s, o, n) {
    const l = ['rail', 'bridge', 'ship', 'l1', 'l2', 'l3', 'arm', 'art', 'fl', 'air', 'fort', 'trench'].filter(k => (k !== 'bridge' || S.hasRiver(s)) && B.spots(s, n, k, 1).length), q = o.w === 'del' ? delCard(s, n) : o.w ? spotsCard(s, n, o.w, 1) : null;
    return Object.assign({ n, k: 'mode', back: 1, tag: '照桌上的樣子改', h: o.w === 'del' ? '點你要拿掉的' : o.w ? `補上${B.NAME[o.w]}` : '要補什麼？', b: `<p class="hint">這裡放的不用付牌，只是讓網站和桌上一樣。</p><div class="chips">${map(l, k => btn('fixk', k, B.NAME[k], 'nat' + (o.w === k ? ' on' : '')))}${btn('fixk', 'del', '拿掉一個', 'nat' + (o.w === 'del' ? ' on' : ''))}</div>`, lay: o.w, fix: 1, go: ['back', null, '改好了'] }, q || {});
  },
};
/* 拿掉：自己的每一段路、每一格部隊、每座要塞 */
const delCard = (s, n) => { const g = B.grid(s), V = S.verts(s), l = B.ways(s, n, ['rail', 'bridge', 'ship']).map(e => ({ i: 'e' + e, x: g.E[e].x, y: g.E[e].y })).concat(B.towns(s, n).filter(v => s.sites[v].f || B.all(s, n).some(i => s.men[i].v === v)).map(v => ({ i: 'v' + v, x: V[v].x, y: V[v].y }))), h = new Set(B.all(s, n).filter(i => s.men[i].c != null).map(i => s.men[i].c)); h.forEach(c => l.push({ i: 'c' + c, x: g.L[c].x, y: g.L[c].y + .4 })); return { dots: l, on: 'undo1' }; };
/* 這回合還能動的部隊在哪些格子 */
/* 這一支現在叫得動嗎。砲兵群只能去有自己部隊、或靠著自己城鎮的格子（規則在 reach），所以真的走得到別格才算 */
const stir = (s, i) => { const u = s.men[i]; return u.c != null && B.fresh(s, i) && (!!B.POW[u.k] || u.k === 'fl' || u.k === 'art' && Object.keys(B.reach(s, u.n, u.c, [i])).length > 0); };
const ready = (s, n) => { const o = {}; B.all(s, n).forEach(i => { if (stir(s, i)) o[s.men[i].c] = 1; }); return o; };
const gunsOnly = (s, ids) => ids.length > 0 && ids.every(i => s.men[i].k === 'art');
/* 叫不動的時候，說為什麼 */
const idle = (s, ids, t) => ids.some(i => s.men[i].k === 'art' && B.fresh(s, i)) ? '砲兵群要跟著部隊走，現在沒有別的地方可以去。' : t || '這裡的部隊這回合動過了，或剛造好。';
/* 選好的部隊打得到哪些格子 */
const foes = (s, n, u) => { const o = {}; B.grid(s).L.forEach(h => { const d = B.guard(s, h.k); if (!d || d === n || B.raidWhy(s, n, h.k, St.id)) return; if (B.strike(s, n, h.k).some(x => !u || u.includes(x.i))) o[h.k] = 1; }); return o; };
function mode(s, o, n) { const f = MODE[o.k]; return f ? f(s, o, n) : undefined; }

/* 開始以前：鐵路和部隊一種一種放 */
const HOW = { rail: '從自己的城鎮開始，一段接一段。', ship: '從海邊的城鎮開始，一段接一段。', air: '停在自己的城鎮，3 格以內都能幫忙。' };
function setup(s, n) {
  const b = s.bag[n] || {}, k = ['rail', 'ship', 'l3', 'l2', 'l1', 'air'].find(x => b[x] > 0 && B.spots(s, n, x).length); if (!k) return null;
  return Object.assign({ n, tag: '開始之前', h: ASK[k], b: `<p>還有 ${b[k]} ${UNIT[k]}。${{ l3: '騎士圓片 3 級。', l2: '騎士圓片 2 級。', l1: '騎士圓片 1 級。', ship: '用船來放。', air: '用巨龍來放。' }[k] || ''}</p><p class="hint">${HOW[k] || '放在自己的城鎮旁邊。'}</p>`, lay: k, go: ['auto4', n, '剩下的幫我放'] }, spotsCard(s, n, k));
}
const placed = (s, n) => { const w = k => B.ways(s, n, [k]).length, l = []; ['rail', 'bridge', 'ship'].forEach(k => { if (w(k)) l.push(`${B.NAME[k]} ${w(k)} ${UNIT[k]}`); }); const o = tallyK(B.all(s, n).map(i => s.men[i].k)); ORD.forEach(k => { if (o[k]) l.push(`${B.NAME[k]} ${o[k]} ${UNIT[k]}`); }); return l; };

/* ---------- 蓋東西 ---------- */
const TABS = [['town', '城鎮'], ['army', '士兵'], ['fort', '防守'], ['tech', '科技']], LIST = { town: ['town', 'city', 'rail', 'bridge', 'ship'], army: ['l1', 'up', 'arm', 'air', 'art', 'fl'], fort: ['fort', 'trench'] };
const DOES = { town: '1 分，點地圖放', city: '2 分，點一座村莊升級', rail: '部隊沿著走不用付小麥', bridge: '鐵路過河用', ship: '部隊過海用', l1: '戰力 1', up: '1 級變 2 級，2 級變 3 級', arm: '戰力 3，一次走 2 格', air: '打仗時幫忙，也能轟炸', art: '旁邊的進攻 +2', fl: '海上作戰，也能載部隊', fort: '旁邊的格子防守 +2', trench: '部隊腳下，防守 +1' };
function build(s, k) {
  const id = me(s), n = s.N[id], T = turn(s), C = S.costs(s, n), e = s.ev && s.ev.id, tab = LIST[k.t] || k.t === 'tech' ? k.t : 'town';
  const row = x => { const town = x === 'town' || x === 'city', t = town ? { c: C.find(c => c.id === x).c } : B.toll(s, id, x), f = t && t.free, a = town ? x === 'city' && !n.town ? '沒有村莊可以升級。' : '' : B.why(s, id, x); if (!t && !f) return ''; /* 時代還沒到的先不列 */ return `<button class="bld" data-a="${town ? 'mk' : 'layk'}" data-v="${x}"${(T || f) && !a ? '' : ' disabled'}><span>${town ? S.houseIcon(x, id) : B.POW[x] || ['art', 'fl', 'air', 'up'].includes(x) ? S.badge(x, id) : ''}<b>${town ? x === 'town' ? '村莊' : '村莊升城市' : x === 'up' ? '部隊升級' : B.NAME[x]}</b><small>${a || DOES[x]}</small></span>${f ? '<b class="free">免費</b>' : cost(t.c)}</button>`; };
  const arms = k.t === 'army' && e === 'arms' && !(s.did[id] || {}).arms && !B.why(s, id, 'l1') ? `<button class="bld" data-a="layk" data-v="l1,1"${!T || n.gold < 4 ? ' disabled' : ''}><span>${S.badge('l1', id)}<b>跟軍火掮客買新兵師</b><small>這回合限 1 支</small></span><b class="num">£4</b></button>` : '';
  return `${closeX}<h2>蓋東西</h2><div class="seg">${map(TABS, ([x, t]) => `<button data-a="bt2" data-v="${x}" class="${tab === x ? 'on' : ''}" aria-pressed="${tab === x}">${t}</button>`)}</div>${T ? '' : '<p class="warn">輪到你的時候才能蓋。免費的隨時可以放。</p>'}${tab === 'tech' ? techs(s, n, T) : `<div class="blds">${map(LIST[tab], row)}${arms}</div>${tab === 'town' || tab === 'army' ? '<p class="hint">按下去，再點地圖。放好以後把牌放回銀行。</p>' : ''}`}`;
}

/* ---------- 三條科技樹 ---------- */
const AGE = [0, 0, 1, 1, 2];   // 第 1 到 5 級在哪個時代開放
/* 沒有給戰局就是規則頁：五級全部列出來，寫要付幾張、哪個時代開放 */
function techs(s, n, can) {
  if (!s) return `<div class="techs">${map(TRACKS, t => `<div class="tc tc-${t.id}"><h3><b>${t.n}</b></h3><ol>${map([1, 2, 3, 4, 5], i => `<li class="show"><b>${t.u[i]}</b><small>${t.d[i]}</small><em>${cost({ [t.g]: i })}${AGE[i - 1] ? `<span>${AGES[AGE[i - 1]].n}起</span>` : ''}</em></li>`)}</ol></div>`)}</div>`;
  const C = S.costs(s, n); return `<div class="techs">${map(TRACKS, t => { const lv = n[t.id], c = C.find(x => x.id === t.id); return `<div class="tc tc-${t.id}"><h3><b>${t.n}</b><span><i class="num">${lv}</i> 級</span></h3><ol>${map([1, 2, 3, 4, 5], i => { const late = AGE[i - 1] > s.age, st = i <= lv ? 'done' : i === lv + 1 ? late ? 'wait' : 'next' : 'no'; return `<li class="${st}"><b>${t.u[i]}</b><small>${t.d[i]}</small>${i <= lv ? '' : late ? `<em>${AGES[AGE[i - 1]].n}開放</em>` : st === 'next' && c ? can ? btn('mk', t.id, `升級${cost(c.c)}`, 'up1', lock()) : `<em>要付${cost(c.c)}</em>` : ''}</li>`; })}</ol></div>`; })}</div>`;
}

/* ---------- 點到一格：那裡有誰，能做什麼 ---------- */
function onHex(s, k, n, T) {
  if (!on(s)) return null; const ids = B.inHex(s, k), b = [], tip = [], g = B.grid(s), h = ids.length ? s.men[ids[0]].n : null, own = h === n && n, d = B.guard(s, k);
  const body = `${ids.length ? `<p class="lab">${own ? '你的部隊' : `${nm(s, h)}的部隊`}${strong(s, ids) ? `，戰力 ${strong(s, ids)}` : ''}</p>${chipsOf(s, ids)}` : ''}${s.dig[k] ? '<p class="hint">這裡有戰壕，防守 +1。</p>' : ''}${s.pir === k ? '<p class="hint">海盜停在這裡，旁邊的航線不能用。</p>' : ''}${s.dead[k] ? '<p class="hint">這裡被原子武器炸過，永遠不再產出。</p>' : s.bomb[k] >= s.round ? '<p class="hint">這裡被轟炸了，下回合才會恢復。</p>' : ''}`;
  const up = own ? ids.filter(i => stir(s, i)) : [], gun = gunsOnly(s, up);
  if (up.length) b.push(big('march', k, g.sea(k) ? '叫這支艦隊行動' : gun ? '叫砲兵群行動' : '叫這裡的部隊行動', gun ? '走路' : '走路或進攻', '', !T)); else if (own && T) tip.push(idle(s, ids));
  if (n && d && d !== n) { const no = B.raidWhy(s, n, k, St.id), x = S.enemies(s, n, d); if (!no) { const can = B.strike(s, n, k).length; b.push(big('assault', k, d === 'x' ? '打這裡的中立守軍' : `進攻${nm(s, d)}`, d === 'x' ? `戰力 ${S.guardAt(s, k)}，清掉才會產出` : '', 'war', !T || !can)); if (T && !can) tip.push(g.sea(k) ? '附近沒有你還能動的艦隊。' : esc(whyNot(s, n, k))); } else if (d === 'x' || x) tip.push(esc(no)); }
  if (n && T && !d && g.land(k) && S.holder(s, k) !== n && S.keepers(s, k, n).some(i => S.enemies(s, n, i))) {
    const from = Object.keys(ready(s, n)).find(c => { const i = B.inHex(s, +c).find(i => s.men[i].n === n && B.POW[s.men[i].k] && B.fresh(s, i)); return i && B.reach(s, n, +c, [i])[k]; }); if (from != null) b.push(big('march', +from, '派部隊走進去', '沒有人守，走進去就佔領', 'war')); else tip.push(esc(B.entry(s, n, k)) || '沒有人守，走進去就佔領。你的部隊現在還走不到。');
  }
  if (n && T) { if (B.bombs(s, n).includes(k)) b.push(big('raze', k, '派空軍轟炸', `下回合不產出${B.fuel(s, n) ? `，付 £${B.fuel(s, n)}` : ''}`, 'war')); B.booms(s, n).filter(e => g.E[e].h.includes(k)).forEach(e => b.push(big('boom', e, '炸掉旁邊的橋', `${nm(s, s.way[e].n)}的橋`, 'war'))); }
  return { body, b, tip, h };
}

/* ---------- 進攻：派誰，選一招 ---------- */
function raid(s) {
  const r = U.rd, n = me(s), c = r.c, can = B.strike(s, n, c), d = B.guard(s, c); if (!d || !can.length || !turn(s)) return `${closeX}<h2>現在不能打這裡</h2><p>${esc(B.raidWhy(s, n, c, St.id)) || '旁邊沒有你還能動的部隊。'}</p>`;
  r.u = r.u.filter(i => can.some(u => u.i === i)); const sea = B.grid(s).sea(c), wing = s.age > 1 ? B.able(s, n, c) : 0; r.air = Math.min(r.air || 0, wing); const x = { air: r.air, nuke: r.nuke, dair: 0 }, { b, l } = B.plan(s, n, c, r.u, x), k = S.calc(s, b), w = S.odds(k.adv), grain = B.fare(s, n, B.raidPay(s, n, c, r.u)), gas = B.raidFuel(s, n, c, r.u, r.air), N = s.N[n], amph = b.A.amph, over = amph && l.length > 1 + Math.min(2, b.A.fl || 0);
  const foe = d === 'x' ? `<p>那裡有 ${S.guardAt(s, c)} 個中立守軍。</p>` : `<p class="lab">${nm(s, d)}在那裡有，戰力 ${strong(s, B.troops(s, c, d)) || B.inHex(s, c).length}</p>${chipsOf(s, B.inHex(s, c))}`, nuke = s.cfg.nuke && !sea && N.s >= 5 && !N.nuked && d !== 'x';
  const chance = `<div class="chance"><p>打下來的機會 <b class="num">${P(w.win)}</b></p><div class="cbar" role="img" aria-label="${P(w.win)}"><i style="width:${P(w.win)}"></i></div></div>`, calc = fold('calc', '怎麼算的', `<p>你 <b class="num">${k.a}</b>：${k.la.map(q => `${q[0]} ${K.sg(q[1])}`).join('、')}</p><p>他 <b class="num">${k.d}</b>：${k.ld.map(q => `${q[0]} ${K.sg(q[1])}`).join('、')}</p><p class="hint">兩邊再各擲 2 顆骰子，你的比較大就贏。${d !== 'x' && s.who[d] && s.age > 1 ? '他可能還會派空軍。' : ''}</p>`);
  const pages = [() => `${foe}<p class="lab">你派誰去？</p><div class="chips sqs">${map(can, u => `<button class="nat${r.u.includes(u.i) ? ' on' : ''}" data-a="rdu" data-v="${u.i}" aria-pressed="${r.u.includes(u.i)}">${S.badge(u.k, n)}${B.NAME[u.k]}<small>${u.sea ? '從海上，' : ''}${at(s, s.men[u.i].c)}</small></button>`)}</div>
      <p class="hint">${sea ? '' : `這裡最多 ${k.wa} 支能上場${amph ? '' : '，多一個方向就多 1 支'}。`}${l.length > k.use[0] && !over ? `多派的 ${l.length - k.use[0]} 支不算戰力。` : ''}</p>${over ? `<p class="warn">從海上登陸，最多 ${1 + Math.min(2, b.A.fl || 0)} 支。</p>` : ''}${wing ? stepper('rda', 'x', r.air, 0, wing, `${S.badge('air', n)}派空軍幫忙`, '空軍') : ''}${nuke ? `<div class="tgs"><button class="tg${r.nuke ? ' on' : ''}" data-a="rdn" aria-pressed="${!!r.nuke}">原子計畫 +6，這一格永遠不再產出，惡名 +5</button></div>` : ''}${l.length ? chance : ''}${l.length ? calc : ''}`,
    () => `<h3>選一招</h3><p class="hint">先不要讓對方看到。</p><div class="acts">${map(TAC_A, t => { const y = S.tacOk(b, t.id); return btn('rdt', t.id, `${t.n}<small>${y ? t.d : t.need}</small>`, 'ac' + (r.ta === t.id ? ' on' : ''), !y); })}</div>${chance}${fold('hand', '用真的骰子', `<div class="tgs"><button class="tg${r.hand ? ' on' : ''}" data-a="rdh" aria-pressed="${!!r.hand}">我們自己擲骰</button></div>${r.hand ? `<p class="hint">兩邊各擲 2 顆，把加起來的點數填進來。${d !== 'x' && s.who[d] ? '他的由他自己填。' : ''}</p>${stepper('rdhd', 'ha', r.ha, 2, 12, '你的點數')}${d !== 'x' && s.who[d] ? '' : stepper('rdhd', 'hd', r.hd, 2, 12, '防守的人')}` : ''}`)}`];
  const i = sea ? 0 : r.p || 0, stop = !l.length || over || gas > N.gold, last = i || sea, toll = [grain ? `${grain} 張小麥` : '', gas ? `£${gas}` : ''].filter(Boolean).join('和');
  return `${closeX}<h2>進攻${at(s, c)}</h2>${sea ? '' : `<ol class="wdots" aria-label="第 ${i + 1} 步，共 2 步"><li class="${i ? 'past' : 'on'}"></li><li class="${i ? 'on' : ''}"></li></ol>`}${pages[i]()}<p class="hint">${gas > N.gold ? `沒有石油，要付 £${gas}，錢不夠。` : toll ? `要付 ${toll}。` : '沿著鐵路打過去，不用付。'}</p><div class="stepb">${i ? btn('rdp', 0, '上一步', 'tx') : ''}${last ? btn('rdgo', null, d !== 'x' && s.who[d] ? '進攻' : '開打', 'go', stop) : btn('rdp', 1, '下一步', 'go', stop)}</div>`;
}
/* 有人打過來：部隊都在地圖上，只要選怎麼擋 */
function defend(s, q) {
  const d = s.duel, b = d.b, sea = b.ter === 'sea', n = q.n, wing = s.age > 1 ? B.able(s, n, b.at) : 0; if (!U.da || U.da.id !== d.id) U.da = { id: d.id, air: wing, hd: 7 }; const a = U.da; a.air = Math.min(a.air, wing);
  const p = B.plan(s, b.a, b.at, d.u, { air: d.air, nuke: d.nuke, dair: a.air }).b, c = S.calc(s, p), w = S.odds(c.adv).win, us = sea ? B.inHex(s, b.at) : B.troops(s, b.at, n);
  return { n, k: 'war', tag: '有人打過來了', h: `${nm(s, b.a)}進攻${at(s, b.at) || '你'}`, sel: { h: b.at }, b: `<div class="vs"><div><small>${nm(s, b.a)}，戰力 ${c.a}</small>${chipsOf(s, d.u.filter(i => s.men[i]))}</div><div><small>你，戰力 ${c.d}</small>${chipsOf(s, us)}</div></div><p>你守住的機會 <b class="num big">${Math.round((1 - w) * 100)}%</b></p>${wing ? stepper('dair', 'x', a.air, 0, wing, `${S.badge('air', n)}派空軍幫忙`, '空軍') + (B.fuel(s, n) ? `<p class="hint">沒有石油，每派 1 支付 £${B.fuel(s, n)}，網站會自己扣。</p>` : '') : ''}${d.hand ? stepper('dhd2', 'x', a.hd, 2, 12, '用真的骰子。你擲 2 顆，加起來是', '你的點數') : ''}${sea ? btn('defend', 0, '開打', 'go full') : `<p class="lab">選一招來擋</p><div class="acts tri">${map(TAC_D, t => btn('defend', t.id, `${t.n}<small>${t.d}</small>`, 'ac'))}</div>`}` };
}
/* 打完了：網站已經把部隊改好，寫出發生什麼事 */
const wings = o => o.air ? `（有 ${o.air} 支空軍幫忙）` : '';
function result(s, x) {
  const b = x.b, o = x.pc, R = by(RESULTS, x.res), win = ['crush', 'break', 'costly'].includes(x.res), sum = r => r[0] + r[1], sea = b.ter === 'sea', M = mine(), pl = at(s, b.at), V = S.verts(s), my = M.includes(b.a), many = l => { const c = {}; l.forEach(t => { c[t] = (c[t] || 0) + 1; }); return Object.keys(c).map(t => c[t] > 1 ? `${t}（${c[t]} 次）` : t).join('，'); };
  const near = win && !x.hold && my && !sea ? V.filter(v => v.c.includes(b.at) && s.sites[v.i] && !s.sites[v.i].o && s.sites[v.i].n !== b.a && S.enemies(s, b.a, s.sites[v.i].n)).map(v => v.i) : [], can = near.filter(v => { const g = S.siege(s, v, b.a); return g.has >= g.need; });
  const grab = map(can, v => big('take', v, `攻下${nm(s, s.sites[v].n)}的${kind(s.sites[v])}`, '旁邊的地佔夠了', 'war')) + (near.length && !can.length ? `<p class="hint">再多佔旁邊 ${Math.max(...near.map(v => { const g = S.siege(s, v, b.a); return g.need - g.has; }))} 格，就能攻下這裡的城鎮。</p>` : '');
  const say = [`${nm(s, b.a)}${o.hurt.length ? `的${many(o.hurt)}` : '沒有損失'}。`, b.d === 'x' ? win && !x.hold ? '中立守軍清掉了，這一格開始會產出。' : '' : `${nm(s, b.d)}${o.lost.length ? `的${many(o.lost)}` : '沒有損失'}${win && !x.hold ? `${o.to.length ? `，退到${o.to.map(c => at(s, c)).join('、')}` : ''}${o.dead ? `，${o.dead} 支沒有地方退，全滅了` : ''}` : ''}。`, x.hold ? '進攻的部隊都沒了，沒有人走進去。' : win ? `${nm(s, b.a)}走進${pl}${sea ? '' : '，插上旗子'}。${o.again ? '大勝！其中 1 支這回合還能再動。' : ''}` : ''].filter(Boolean);
  return { n: b.a, k: win && !x.hold ? 'win' : 'fail', tag: `${nm(s, b.a)}進攻${nm(s, b.d)}`, h: win && !x.hold ? `${nm(s, b.a)}打下${pl}！` : `${nm(s, b.a)}沒打下${pl}`, sel: { h: b.at }, b: `<div class="duel num"><div><small>${nm(s, b.a)}</small><b>${x.a + sum(x.ra) + x.tac}</b></div><span>比</span><div><small>${nm(s, b.d)}</small><b>${x.d + sum(x.rd)}</b></div></div><ul class="what">${map(say, t => `<li>${t}</li>`)}</ul>${grab}${fold('how', '怎麼算的', `<p>${nm(s, b.a)}：戰力 ${x.a}${wings(b.A)}，骰子 ${sum(x.ra)}${x.tac ? `，戰術 ${x.tac > 0 ? '+' : '−'}${Math.abs(x.tac)}` : ''}。</p><p>${nm(s, b.d)}：戰力 ${x.d}${wings(b.D)}，骰子 ${sum(x.rd)}。</p>${sea ? '' : `<p>${TAC_A[x.ta].n}對${TAC_D[x.td].n}。</p>`}<p class="hint">差 ${String(x.m).replace('-', '−')}：${R.n}。</p>`)}`, go: ['seen', 'bat', '知道了'] };
}

/* ---------- 動作 ---------- */
/* 剛剛放的東西要付什麼 */
const owed = t => !t ? '' : t.free ? '這次不用付。' : `記得付${payText(t.c)}${t.less ? '，少付 1 張' : ''}。`, DONE = { rail: '鐵路蓋好了。', bridge: '橋蓋好了。', ship: '航線放好了。', fort: '要塞蓋好了。', trench: '戰壕挖好了。', up: '升級好了。' };
const left = (s, n) => Object.keys(ready(s, n)).length;
Object.assign(A, {
  layk(v) { const s = St.state, [w, cash] = v.split(','), n = me(s), no = B.why(s, n, w); if (no) return toast(no); U.sheet = null; U.sel = null; U.mode = { k: 'lay', n, w, cash: !!cash }; U.tab = 'map'; K.paint(); K.show(1); },
  /* 點了一個可以放的地方 */
  laid(q) {
    const s = St.state, c = K.now, n = c.n, w = c.lay, o = typeof q === 'object' ? { e: q.e, v: q.v } : { c: q }, m = U.mode; if (!w) return;
    if (w === 'up') { const l = B.spots(s, n, 'up').filter(x => x.c === q), ks = new Set(l.map(x => s.men[x.i].k)); if (ks.size > 1) { U.mode = { k: 'pickup', n, c: q }; return K.paint(); } return A.upone(l[0].i); }
    const t = c.fix || s.step === 'S' ? null : B.toll(s, n, w), cash = m && m.cash; if (!act('lay', Object.assign({ n, k: w }, o, c.fix ? { fix: 1 } : {}, cash ? { cash: 1 } : {}))) return;
    if (s.step !== 'S' && !c.fix) { toast(`${DONE[w] || `${B.NAME[w]}來了。`}${cash ? '付了 £4。' : owed(t)}`); const s2 = St.state; if (!(w === 'rail' || w === 'ship' || t && t.free) || B.why(s2, n, w) || cash) undress(); } K.paint();
  },
  upone(i) { const s = St.state, n = me(s), t = B.toll(s, n, 'up'); act('lay', { n, k: 'up', i }); undress(); toast(`${DONE.up}${owed(t)}`); K.paint(); },
  auto4(v) { act('auto4', { n: v }); K.paint(); }, again4(v) { act('auto4', { n: v, re: 1 }); K.paint(); },
  /* 軍隊 */
  army() { const s = St.state, n = me(s); if (!B.all(s, n).length) return toast('你還沒有部隊。按「蓋東西」的「士兵」造一支。'); if (!left(s, n)) return toast(idle(s, B.all(s, n), '部隊這回合都動過了，或剛造好。')); undress(); U.mode = { k: 'army', n }; U.tab = 'map'; K.paint(); K.show(1); },
  /* 軍隊模式點一格：自己的部隊就選它，打得到的敵人就直接進攻 */
  muster(k) { return ready(St.state, me(St.state))[k] ? A.march(k) : A.assault(k); },
  /* 紅條上的按鈕：直接帶到下一步 */
  charge(d) {
    const s = St.state, n = me(s); if (!on(s)) return A.hit ? A.hit() : undefined; const L = route(s, n, d); U.sel = null; U.sheet = null;
    if (L.k === 'sea') return A.layk('ship'); if (L.k === 'pass') return s.who[L.by] ? A.pactwith(L.by) : A.nation(L.by); if (L.k === 'none') { U.sheet = { k: 'build', t: 'army' }; return K.paint(); } if (L.k === 'no') return A.mk('town');
    return ['at', 'mob'].includes(L.k) && L.now && B.guard(s, L.path[1]) && !B.raidWhy(s, n, L.path[1], St.id) ? A.assault(L.path[1]) : A.march(L.path[0]);
  },
  march(k) { const s = St.state, n = me(s), c = +k, l = B.inHex(s, c).filter(i => s.men[i].n === n && B.fresh(s, i)); undress(); U.mode = { k: 'go', n, c, u: l }; U.tab = 'map'; K.paint(); K.show(1); },
  gowith(i) { const o = U.mode, k = o.u.indexOf(i); if (k >= 0) { if (o.u.length > 1) o.u.splice(k, 1); else toast('至少要有 1 支。'); } else o.u.push(i); K.paint(); },
  goto(k) {
    const s = St.state, o = U.mode, n = me(s), m = K.now.mv[k]; if (!m) return A.assault(k, o.u); const gas = o.u.filter(i => s.men[i].k === 'arm').length * B.fuel(s, n); if (gas > s.N[n].gold) return toast(`沒有石油，要付 £${gas}，錢不夠。`);
    act('go', { n, u: o.u, c: k }); const w = St.state.went || {}; toast(`到了${S.where(St.state, k)}。${w.by === 'rail' ? '沿著鐵路走，不用付小麥。' : w.pay ? `記得付 ${w.pay} 張小麥。` : '這次不用付小麥。'}${w.gas ? `油錢 £${w.gas}。` : ''}`); U.mode = left(St.state, n) ? { k: 'army', n } : null; K.paint();
  },
  assault(k, u) { const s = St.state, n = me(s), c = +k, no = B.raidWhy(s, n, c, St.id); if (no) return toast(no); const b = B.best(s, n, c); if (!b.length) return toast('旁邊沒有你還能動的部隊。'); U.rd = { c, u: u && u.length && !u.some(i => b.includes(i)) ? u.filter(i => B.strike(s, n, c).some(x => x.i === i)) : b, air: 0, ta: 0, ha: 7, hd: 7, p: 0 }; U.sheet = { k: 'raid' }; K.paint(); },
  rdu(i) { const u = U.rd.u, k = u.indexOf(i); if (k >= 0) u.splice(k, 1); else u.push(i); K.paint(); }, rda(v, d) { U.rd.air = Math.max(0, U.rd.air + d); K.paint(); }, rdn() { U.rd.nuke = !U.rd.nuke; K.paint(); }, rdt(v) { U.rd.ta = +v; K.paint(); }, rdh() { U.rd.hand = !U.rd.hand; K.paint(); }, rdhd(v, d) { U.rd[v] = S.clamp(U.rd[v] + d, 2, 12); K.paint(); }, rdp(v) { U.rd.p = +v; K.paint(); K.$('#sheet').scrollTop = 0; },
  rdgo() {
    const s = St.state, r = U.rd, n = me(s), d = B.guard(s, r.c), far = d !== 'x' && s.who[d]; U.sheet = null; undress(); U.tab = 'map'; act('raid', Object.assign({ n, c: r.c, u: r.u, air: r.air, ta: r.ta, td: Math.floor(rnd() * 3), ra: r.hand ? [r.ha, 0] : [d6(), d6()], rd: r.hand ? [r.hd, 0] : [d6(), d6()] }, r.nuke ? { nuke: 1 } : {}, r.hand && far ? { hand: 1 } : {}));
    if (!lock() && St.state.log.length === s.log.length) toast(B.raidWhy(St.state, n, r.c, St.id) || '局面變了，再選一次。'); else if (far && K.far(s, d)) toast(`送出了，等${S.nm(s, d)}選怎麼擋。`); K.paint(); topNow('left');
  },
  dair(v, d) { U.da.air = Math.max(0, U.da.air + d); K.paint(); }, dhd2(v, d) { U.da.hd = S.clamp(U.da.hd + d, 2, 12); K.paint(); },
  raze(k) { const s = St.state, n = me(s); act('raze', { n, c: +k, ra: d6(), rd: d6() }); const w = St.state.went; undress(); if (w && w.by === 'bomb') toast(w.foe ? w.hit ? w.x > w.y ? `你 ${w.x} 點，他 ${w.y} 點。炸到了，還打下他的飛機！` : `兩邊都 ${w.x} 點。炸到了。` : `你 ${w.x} 點，他 ${w.y} 點。飛機被打下來了。` : '炸到了，那一格下回合不產出。'); K.paint(); },
  boom(e) { act('lift', { n: me(St.state), e: +e, boom: 1 }); undress(); toast('橋炸掉了。'); K.paint(); },
  /* 照桌上的樣子改 */
  fix4() { U.sheet = null; U.sel = null; U.mode = { k: 'fix', n: me(St.state), w: null }; U.tab = 'map'; K.paint(); topNow(); }, fixk(k) { U.mode.w = U.mode.w === k ? null : k; K.paint(); },
  undo1(q) { const s = St.state, n = me(s), t = String(q.i)[0], x = +String(q.i).slice(1); if (t === 'e') act('lift', { n, e: x }); else if (t === 'v') { const a = B.all(s, n).find(i => s.men[i].v === x); act('lift', a ? { n, i: a } : { n, v: x }); } else { const l = B.inHex(s, x).filter(i => s.men[i].n === n).sort((a, b) => ORD.indexOf(s.men[a].k) - ORD.indexOf(s.men[b].k)); act('lift', l.length ? { n, i: l[l.length - 1] } : { n, c: x }); } K.paint(); },
  /* 玩到一半，換成棋子也在地圖上 */
  up4(v) { const s = St.state; U.sheet = null; if (v) act('v3', { v3: 2, mv: 1, pc: 2, n: mine() }); else St.LS.set('no4', St.gid); if (v && St.state.cfg.pc) toast('照數字先放好了。跟桌上不一樣的，到「國家」頁改。'); else if (v) toast('等其他人也同意。'); K.paint(); topNow(); },
});
Object.assign(K, { field: { on, mode, setup, placed, build, techs, onHex, raid, defend, result, gifts, left, force, route, rivals, warbar, arrow, scout } }); K.PANEL.raid = raid;
})();
