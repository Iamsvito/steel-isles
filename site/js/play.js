/* 鋼鐵列島：遊戲畫面。一次只給一件事：一張卡說現在要做什麼，下面一顆大按鈕。
   地圖一直在旁邊，點格子或城鎮就能蓋、打、宣戰。其他資訊收在「市場、國家、世界」三頁（pages.js）。
   每台裝置只管自己的國家。一台裝置輪流玩時，也只能動輪到的那一國。 */
(function () {
'use strict';
const K = window.SIL.kit, { S, St, $, rnd, seed, d6, map, newBt, U, acked, ack, flag, who, btn, cg, CN, cost, haul, stepper, fold, lock, names, toast, A, act, topNow, by, esc } = K;
const { AGES, LENS, TRAITS, FOCUS, RESULTS, TERRAIN, TAC_A, TAC_D, GOALS, PACTS, EVENTS, AMBS, STEPS, TILES, PIP, NC } = S;
const nm = (s, i) => esc(S.nm(s, i)), kind = c => c.cap ? '首都' : c.k === 'city' ? '城市' : '村莊';

/* 被佔走的城鎮怎麼稱呼：巴黎旁邊的法國村莊 */
const spotOf = (s, o) => { const p = o.v != null ? S.spot(s, o.v) : S.where(s, o.at); return `${p ? esc(p) + '旁邊的' : ''}${nm(s, o.from)}${kind(o)}`; };

/* 別台裝置在管的國家：會動到他的事，要他自己按 */
const far = (s, i) => !!s.who[i] && s.who[i] !== St.id;

/* ---------- 誰在操作 ---------- */
const mine = () => St.mine(), shared = () => mine().length > 1;
/* 這台裝置管著所有還在玩的國家：大家輪流用同一台 */
const alone = s => { const M = mine(); return M.length > 0 && S.present(s).every(i => M.includes(i)); };
/* 有人在等這台裝置回答。hide 是不能讓別人看到的 */
function asked(s) {
  const M = mine(), q = s.duel, p = s.play; if (!M.length || s.over || !s.cfg.v3) return null;
  if (q && M.includes(q.b.d)) return { k: 'defend', n: q.b.d, id: q.id, hide: 1 };
  if (p) { const o = S.present(s).find(i => M.includes(i) && i !== p.a[0] && i !== p.d[0] && p.side[i] === undefined); if (o) return { k: 'side', n: o, id: p.id + o }; if (M.includes(p.d[0]) && !p.pd) return { k: 'ultimatum', n: p.d[0], id: p.id, hide: 1 }; }
  /* 有人想玩別人的國家：先問原來的裝置，他不在線上就問其他玩家 */
  const w = (s.want || []).find(x => x.w !== St.id && (s.who[x.n] === St.id || K.away(s, x.n))); if (w) return { k: 'want', n: s.who[w.n] === St.id ? w.n : M[0], q: w, id: w.id };
  const a = s.asks.find(x => M.includes(x.b)); if (a) return { k: 'ask', n: a.b, q: a, id: a.id };
  const g = s.give.find(x => M.includes(x.by)); if (g) return { k: 'give', n: g.by, g, id: g.id };
  for (const w of s.wars) { if (w.id === 'ww') continue; const out = k => w[k].every(i => w.ws[i] <= 0), k = out('a') && !out('d') ? 'a' : out('d') && !out('a') ? 'd' : null; if (k && M.includes(S.lead(s, w[k]))) return { k: 'lose', n: S.lead(s, w[k]), w, id: 'l' + w.id }; }
  return null;
}
/* 剛剛打完的結果，看過才收起來，從舊的開始一場一場看。認的是哪個動作打的，不是第幾場（每回合會從 1 重數）。宣戰的結果是號外，在最下面 */
function noted(s) { if (s.over || !s.cfg.v3) return null; const M = mine(), x = (s.bats || []).find(b => !(U.seen.bat >= b.id) && (M.includes(b.b.a) || M.includes(b.b.d))); return x ? { k: 'bat', id: x.id, x } : null; }
/* 打開一局：看過哪一場的結果，照這台裝置記得的。不記得（換了裝置，或 4.3.1 以前記的是第幾場），這一輪最後打的那一場再給他看一次，更早的就算看過 */
function remember(s) { const q = St.LS.get('seen') || U.seen, l = s.bats || [], z = l[l.length - 1], up = z && z.id > s.since ? l[l.length - 2] : z; if (q.g === St.gid && typeof q.bat === 'string') U.seen = q; else St.LS.set('seen', U.seen = { g: St.gid, bat: up ? up.id : '' }); }
/* 這一步的代號：復原再走到同一步，就是新的一步，擲骰和時局要重新給他看 */
const step = s => S.at(s) + (s.since || '');
/* 開始以前要做的事，一件一件來 */
function prep(s) {
  const M = mine(), L = []; if (S.verts(s)) { L.push({ k: 'lay', done: acked('S:lay') }); M.forEach(i => L.push({ k: 'put', n: i, done: acked('S:put' + i) })); }
  L.push({ k: 'deal', done: acked('S:deal') }); if (s.cfg.amb) M.forEach(i => L.push({ k: 'amb', n: i, done: s.N[i].pick != null })); return L;
}
const robber = S.robber;
/* 現在這台裝置代表哪一國 */
function me(s) {
  const M = mine(); if (!M.length) return null; const r = noted(s); if (r) return M.includes(r.x.b.a) ? r.x.b.a : r.x.b.d; const q = asked(s); if (q) return q.n;
  if (s.step === 'C' && M.includes(S.seat(s))) return S.seat(s);
  if (s.step === 'S') { const t = prep(s).find(x => !x.done); if (t && t.n) return t.n; }
  if (s.step === 'B') { const t = M.find(i => !s.ok[i]); if (t) return t; }
  return M.includes(U.nat) ? U.nat : M[0];
}
const turn = s => s.step === 'C' && S.seat(s) === me(s);
/* 為什麼現在不能宣戰；可以就回傳空字串 */
function warWhy(s, n, t) {
  if (s.ww) return '世界大戰已經開打，大家都選好邊了。'; if (S.enemies(s, n, t)) return '你們已經在打仗了。';
  if (s.out && s.out[t]) return `${S.nm(s, t)}現在不在，等他回來才能向他宣戰。`;
  if (s.play) return s.play.all ? `${S.nm(s, s.play.a[0])}剛給${S.nm(s, s.play.d[0])}最後通牒，等揭曉以後再說。` : `先等${S.nm(s, s.play.d[0])}回答${S.nm(s, s.play.a[0])}。`;
  if (s.step === 'S') return '還沒開始。大家都按好以後，第一回合就會開始。';
  if (s.round <= S.grace(s)) return `現在是和平期，第 ${S.grace(s) + 1} 回合起才能宣戰。`;
  const p = s.pacts.find(x => x.k === 'nap' && [x.a, x.b].includes(n) && [x.a, x.b].includes(t)); if (p) return `你們簽了「互不侵犯」，還有 ${p.r} 回合。要打他，得先撕掉條約。`;
  if (!(s.step === 'D' || turn(s))) return s.step === 'C' ? `現在輪到${S.nm(s, S.seat(s))}。等輪到你，或到了「外交」再宣戰。` : `現在是「${STEPS[s.step].n}」。等輪到你，或到了「外交」就能宣戰。`;
  return '';
}

/* ---------- 卡片 ----------
   每張卡回傳 { n 哪一國, tag 小字, h 標題, b 內容, go [動作, 值, 字, 不能按], alt 次要按鈕, back 可以回去, dots 圓點, mark 可點的格子, lit 亮格 } */
const tag = s => ({ S: '開始之前', Z: '' })[s.step] != null ? ({ S: '開始之前', Z: '' })[s.step] : `第 ${'ABCDE'.indexOf(s.step) + 1} 步，共 5 步：${STEPS[s.step].n}`;
/* 一句話說這回合哪些貨漲了、哪些跌了 */
const tide = s => { const f = k => S.GOODS.filter(g => Math.sign(S.swing(s, g.id)) === k).map(g => g.n).join('、'), u = f(1), d = f(-1); return u || d ? `市場：${[u && u + '漲了', d && d + '跌了'].filter(Boolean).join('，')}。` : ''; };
const wait = s => { const l = S.waitFor(s); return l.length ? `等${names(s, l)}` : ''; };
const big = (a, v, t, d, c, dis) => `<button class="bigb ${c || ''}" data-a="${a}"${v != null ? ` data-v="${esc(v)}"` : ''}${dis ? ' disabled' : ''}><b>${t}</b>${d ? `<small>${d}</small>` : ''}</button>`;
const IC = { army: '<path d="M4 4l11 11M20 4 9 15M5 15l4 4M19 15l-4 4M3.500 20.500 7 17M20.500 20.500 17 17"/>', build: '<path d="M4 21V10l8-6 8 6v11ZM9 21v-6h6v6"/>', mkt: '<circle cx="12" cy="12" r="9"/><path d="M15 8.500c-.800-1-2-1.500-3.200-1.500-1.800 0-2.800 1-2.800 2.600V16M7.500 12.500h5.500M7.500 16.500H16"/>', hit: '<path d="M4 4l11 11M20 4 9 15M5 15l4 4M19 15l-4 4M3.500 20.500 7 17M20.500 20.500 17 17"/>', talk: '<path d="M4 5h16v11H11l-5 4v-4H4Z"/><path d="M8 9h8M8 12h5"/>' };
const act4 = (a, t, d) => `<button class="act4" data-a="${a}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[a] || ''}</svg><b>${t}</b><small>${d}</small></button>`;
/* 圓點：這一國現在能放村莊或城市的地方 */
const spots = (s, n, w, hex) => S.verts(s).filter(v => (hex == null || v.c.includes(hex)) && !S.siteWhy(s, n, v.i, w) && (w === 'city' ? s.sites[v.i] || S.loose(s, n).city : !s.sites[v.i]));

const pick2 = (o, w, n) => `<div class="pick2">${map(['city', 'town'], k => `<button data-a="putk" data-v="${k}" class="${k === w ? 'on' : ''}"${o[k] ? '' : ' disabled'} aria-pressed="${k === w}">${S.houseIcon(k, n)}<span>${k === 'city' ? '城市' : '村莊'}</span><b class="num">${o[k] ? '×' + o[k] : '好了'}</b></button>`)}</div>`;
/* 玩到一半才發現有城鎮沒放到地圖上：舊戰局換成新版，或自己改過數字 */
function homeless(s) {
  if (s.step === 'S' || s.step === 'Z' || !S.verts(s)) return null; const key = i => { const o = S.loose(s, i); return `L${i}${o.city}.${o.town}`; }, n = mine().find(i => { const o = S.loose(s, i); return o.town + o.city && !acked(key(i)); }); if (!n) return null;
  const o = S.loose(s, n), w = U.putk && o[U.putk] ? U.putk : o.city ? 'city' : 'town', dots = spots(s, n, w); if (!dots.length) return null;
  return { n, tag: '放到地圖上', h: w === 'city' ? '你的城市在哪裡？' : '你的村莊在哪裡？', b: `<p>看桌上，點同一個位置。放好以後，網站就會算你拿什麼牌。</p>${pick2(o, w, n)}`, dots, put: [n, w], go: ['auto', n, '幫我放'], alt: ['later', key(n), '先不放'] };
}

const C = {
  /* ---- 開始之前 ---- */
  S(s) {
    const L = prep(s), t = L.find(x => !x.done), M = mine(), blitz = s.cfg.len === 'blitz', m = S.mapOf(s);
    if (!t) { const all = M.every(i => s.ok[i]), none = s.order.filter(i => !s.who[i]); return { n: null, tag: tag(s), h: all ? '等大家準備好' : '都準備好了', b: `<p>${all ? '其他人還在放城鎮。' : '按下去就開始。'}</p>${none.length ? `<p class="hint">${names(s, none)}還沒有人玩。沒人玩的國家，輪到時會自動跳過。</p>` : ''}`, go: all ? null : ['ok', null, `開始 ${s.year} 年`], wait: all }; }
    if (t.k === 'lay') return { tag: tag(s), h: '先把地圖擺到桌上', b: `<p>一個人唸，其他人照著擺。沒有要擺，也可以直接看畫面玩。</p><div class="r wrap">${btn('sheet', 'read', '一排一排唸給我聽', 'bt')}${m.rv ? btn('sheet', 'rivers', '河怎麼擺', 'bt') : ''}</div>`, go: ['ack', 'S:lay', '擺好了'] };
    if (t.k === 'put') {
      const n = t.n, o = S.loose(s, n), left = o.town + o.city, w = U.putk && o[U.putk] ? U.putk : o.city ? 'city' : 'town', T = TRAITS[s.N[n].trait], num = s.N[n];
      if (!left && S.bd.on(s)) return K.field.setup(s, n) || { n, tag: tag(s), h: '都放好了', b: `<p>${nm(s, n)}有這些。桌上也照地圖擺：</p><div class="kit">${map(K.field.placed(s, n), x => `<span class="tk">${x}</span>`)}</div>${K.field.gifts(s, n) ? `<p>還剩 ${K.field.gifts(s, n)}，現在沒有地方放。等你有海邊的城鎮，到「蓋東西」免費放。</p>` : ''}<p class="hint">要重放嗎？${btn('again4', n, '只重放鐵路和部隊', 'tx in')}${btn('pull', n, '城鎮也重放', 'tx in')}</p>`, go: ['ack', 'S:put' + n, L.some(x => x.k === 'put' && x.n !== n && !x.done) ? '下一國' : '放好了'] };
      if (!left) return { n, tag: tag(s), h: '照著放到桌上', b: `<p>在城市和村莊旁邊，再放這些：</p><div class="kit">${map([`鐵路 ${(blitz ? 6 : 3) + (T.rail || 0)} 段`, ...(blitz ? (num.army > 6 ? ['3 級騎士 1', '2 級騎士 1', '1 級騎士 2'] : ['2 級騎士 2', '1 級騎士 2']).concat('巨龍 1') : ['2 級騎士 1', `1 級騎士 ${num.army - 2}`]), num.ship ? `船 ${num.ship}` : ''].filter(Boolean), x => `<span class="tk">${x}</span>`)}</div><p class="hint">放錯了？${btn('pull', n, '全部收回，重放一次', 'tx in')}</p>`, go: ['ack', 'S:put' + n, L.some(x => x.k === 'put' && x.n !== n && !x.done) ? '下一國' : '放好了'] };
      return { n, tag: tag(s), h: w === 'city' ? '點一個圓點，放城市' : '點一個圓點，放村莊', b: `${pick2(o, w, n)}<p class="hint">第一座城市就是首都。城鎮和城鎮之間要隔兩段路。</p>`, dots: spots(s, n, w), put: [n, w], go: ['auto', n, '幫我放'], alt: M.length > 1 && M.every(i => !acked('S:put' + i)) && M.every(i => i === n || S.loose(s, i).city) ? ['autoall', null, '全部國家都幫我放'] : null };
    }
    if (t.k === 'deal') { const x = s.order.filter(i => TRAITS[s.N[i].trait].d.includes('開局多 2 小麥')); return { tag: tag(s), h: '每個人拿這些牌', b: `${haul(Object.fromEntries(['wood', 'brick', 'wool', 'grain', 'ore'].map(g => [g, blitz ? 2 : 1])))}${x.length ? `<p>${names(s, x)}再多拿 2 張小麥。</p>` : ''}${blitz ? '<p>三條發展翻頁表都翻到 2 級。</p>' : ''}<p>錢不用拿，網站會記在最上面，每國一開始有 £${blitz ? 6 : 3}。</p>${m && m.c.some(c => c.g) ? '<p class="hint">地圖上畫了小兵的格子，放同樣數量的野蠻人。</p>' : ''}${!m ? `<p class="hint">每國放城市 ${blitz ? 2 : 1}、村莊 ${blitz ? 3 : 2}、鐵路 ${blitz ? 6 : 3} 段和騎士。</p>` : ''}`, go: ['ack', 'S:deal', '拿好了'] }; }
    const n = t.n, open = !shared() || U.hand === 'amb' + n; if (!open) return pass(s, n, 'amb' + n, '偷看祕密野心');
    return { n, tag: '祕密野心', h: '選一個目標', b: `<p>做到的話，最後多 3 分。不要告訴別人。</p><div class="acts">${map(s.N[n].amb, (id, i) => { const a = by(AMBS, id); return btn('amb', i, `${a.n}<small>${a.d}</small>`, 'ac'); })}</div>` };
  },

  /* ---- 一、時局 ---- */
  A(s) {
    const M = mine(), at = step(s), e = by(EVENTS, s.ev.id), f = e.fx, first = s.round === 1 || S.ageOf(s.cfg.len, s.round - 1) !== s.age;
    if (!acked(at + 'news')) {
      const got = Object.entries(s.ev.got || {}), n = me(s); let x = '';
      if (got.length) x += `<p class="ok">網站算好了：${got.map(([i, v]) => `${nm(s, i)} ${v > 0 ? '+' : '−'}£${Math.abs(v)}`).join('，')}。</p>`; else if (['gold', 'rhine'].includes(s.ev.id) && S.verts(s)) x += '<p class="hint">這次沒有國家拿到。</p>';
      if (s.ev.who) x += `<p class="hint">這次是${nm(s, s.ev.who)}${s.ev.at != null ? `的${esc(S.where(s, s.ev.at))}` : ''}。</p>`;
      const pcs = S.bd.on(s); if (pcs && s.ev.id === 'pirate' && s.pir != null) x += `<p class="hint">海盜停在${esc(S.where(s, s.pir))}。</p>`; if (pcs && M.length && ['road', 'peni'].includes(s.ev.id)) x += '<p class="hint">輪到你的時候按「蓋東西」，會寫「免費」。</p>';
      if (f.bid && M.length) x += s.ev.win ? `<p class="ok">${who(s, s.ev.win)}得標。</p>` : `<p>${f.bid}。</p>${stepper('bid', 'x', U.bid || 1, 1, 30, '得標的人付多少')}<div class="chips">${map(M, i => btn('evwin', i, `${flag(i)}${M.length > 1 ? nm(s, i) : '我們'}得標`, 'nat', s.N[i].gold < (U.bid || 1)))}</div>`;
      if (f.fail && M.length) x += `<div class="chips">${map(M, i => btn('evfail', i, `${flag(i)}${M.length > 1 ? nm(s, i) : '我'}付不出小麥`, 'nat' + (s.ev.fail.includes(i) ? ' on' : ''), s.ev.fail.includes(i)))}</div>`;
      if (s.ev.id === 'peni' && M.length && !pcs) x += `<div class="chips">${map(M, i => btn('free', i, `${flag(i)}${M.length > 1 ? nm(s, i) : '我'}升好了`, 'nat' + (acked(at + 'free' + i) ? ' on' : ''), acked(at + 'free' + i)))}</div>`;
      return { tag: tag(s), h: e.n, k: 'news', b: `${first ? `<p class="era3">${AGES[s.age].n}開始了</p>` : ''}<p class="lead">${e.s}</p><p class="todo1">${e.do}</p>${x}${first && s.round > 1 ? fold('new', '新時代可以用什麼', `<ul>${map(AGES[s.age].un, y => `<li>${y}</li>`)}</ul>`) : ''}`, go: ['ack', at + 'news', '知道了，來擲骰'] };
    }
    const y = S.yields(s), lit = {}; if (y) M.forEach(i => Object.assign(lit, y.lit[i] || {}));
    const dice = `<div class="dice" role="img" aria-label="擲出 ${s.dice.map(d => d[0] + d[1]).join('、')}">${map(s.dice.map(d => d[0] + d[1]).sort((a, b) => a - b), v => `<svg viewBox="-22 -22 44 44" width="46" height="46">${S.token(v, 20)}</svg>`)}</div>`;
    const miss = M.filter(i => { const o = S.loose(s, i); return o.town + o.city; });
    if (!acked(at + 'haul')) return { n: M.length === 1 ? M[0] : null, tag: tag(s), h: M.length === 1 ? '你拿到這些牌' : '大家拿牌', lit, b: `${dice}${y ? map(M.length ? M : s.order, i => { const g = y.got[i], any = Object.keys(g).length; return `<div class="got">${M.length === 1 ? '' : who(s, i)}${any ? M.length === 1 ? haul(g) : `<span class="cost">${map(Object.keys(K.CG).filter(k => g[k]), k => cg(k, g[k]))}</span>` : '<span class="hint">這次沒有</span>'}</div>`; }) : '<p>照號碼拿牌。村莊拿 1 張，城市拿 2 張。有敵軍或強盜踩著的格子不產出。</p>'}${miss.length ? `<p class="warn">${names(s, miss)}還有城鎮沒放到地圖上，沒放的不會產出。</p>${btn('putnow', miss[0], '現在放', 'bt sm')}` : ''}${s.dice.some(d => d[0] + d[1] === 7) && s.riot && !robber(s) ? `<p class="warn">擲出 7：${nm(s, s.riot)}最不穩定，其他人把強盜放到它的一塊地上。</p>` : ''}`, go: ['ack', at + 'haul', '拿好了'] };
    const r = robber(s); if (r && M.includes(r)) { const V = S.verts(s), mark = {}, m = S.mapOf(s); S.sitesOf(s, s.riot).forEach(v => V[v].c.forEach(k => { if (m.c[k].n) mark[k] = 1; })); return { n: r, tag: '擲出 7', h: `選一塊${nm(s, s.riot)}的地，放強盜`, b: `<p>${nm(s, s.riot)}最不穩定，工人罷工了。放了強盜的那一格，下回合起不產出，直到下次再擲出 7。</p>`, mark, hit: 'rob', miss: `點${S.nm(s, s.riot)}城鎮旁邊亮起來的格子。` }; }
    return ready(s, M);
  },

  /* ---- 二、內閣 ---- */
  B(s) {
    const n = me(s), M = mine(); if (!n || M.every(i => s.ok[i])) return ready(s, M);
    const N = s.N[n], f = N.fc && by(FOCUS, N.fc), can = FOCUS.filter(x => !S.focusWhy(s, N, x) && x.id !== N.fc), eff = x => [x.now, x.d].filter(Boolean).join('。'), pick = f && !U.swap ? '' : `<div class="acts">${map(can, x => btn('fc', x.id, `${x.n}<em>${x.t} 回合</em><small>${eff(x)}</small>`, 'ac'))}</div>`;
    return { n, tag: tag(s), h: f ? U.swap ? '換成哪一個？' : `正在推動「${f.n}」` : can.length ? '選一個國策' : '國策都做完了', b: `${f && !U.swap ? `<p>${eff(f)}。還要 ${N.fl} 回合。</p><div class="r wrap">${btn('swap', 1, '換一個', 'bt sm')}${N.fl > 1 ? btn('rush', n, '花 1 政治點，快 1 回合', 'bt sm', N.pp < 1) : ''}</div>` : f ? '<p class="hint">換掉的話，進度會從頭算。</p>' : '<p>國策不用錢，做完就有好處。</p>'}${pick}${K.cabinet ? fold('cab', `用政治點做別的事（有 ${N.pp} 點）`, K.cabinet(s, N)) : ''}`, go: ['okn', n, shared() && M.some(i => i !== n && !s.ok[i]) ? `好了，換${nm(s, M.find(i => i !== n && !s.ok[i]))}` : '好了', !f && can.length > 0], alt: !f && can.length ? ['okn', n, '這次不選'] : null };
  },

  /* ---- 三、行動 ---- */
  C(s) {
    const t = S.seat(s), n = me(s), W = s.play && s.play.all; if (n !== t) return W ? pending(s) : { n: t, tag: tag(s), h: `輪到${nm(s, t)}`, b: `${K.field.warbar(s, n)}<p>${s.duel ? `${nm(s, s.duel.b.a)}正在進攻${esc(S.where(s, s.duel.b.at) || S.nm(s, s.duel.b.d))}，等${nm(s, s.duel.b.d)}選怎麼擋。` : n && K.away(s, t) ? '他的裝置不在線上，叫他一聲。' : n ? '等他做完就換下一國。你可以先看看市場和地圖。' : '大家輪流做事。'}</p>`, wait: 1 };
    const tips = [], e = s.ev.id, f = S.fx(s, s.N[n]); if (['rail', 'migr', 'navy', 'elec', 'exile', 'arms', 'road'].includes(e)) tips.push(by(EVENTS, e).do); if (e === 'oil') tips.push('這回合裝甲師和空軍每次行動多付 £1。'); if (e === 'cold') tips.push('這回合所有攻擊 −1，部隊最多走 1 格。'); if (f.supply) tips.push(`前 ${f.supply} 支部隊行動不用付小麥。`); const pcs = S.bd.on(s), gift = pcs && K.field.gifts(s, n); if (gift) tips.push(`你有免費的：${gift}。按「蓋東西」就能放。`);
    const mk = tide(s); let j = s.turn + 1; while (j < s.order.length && !S.present(s).includes(S.seat(s, j))) j++;
    const sent = s.asks.filter(q => q.a === n && SENT[q.k]).map(q => `<p class="ok">等${nm(s, q.b)}回答：${SENT[q.k]}。${btn('unask', q.id, '收回', 'tx in')}</p>`).join(''), hold = sent + (W ? `<p>還沒選：${names(s, late(s))}。</p>` : s.play && s.play.a[0] === n ? `<p class="warn">你的宣戰還沒選完，在等${names(s, late(s))}。${btn('unplay', null, '收回', 'tx in')}</p>` : '');
    return { n, tag: tag(s), h: W ? '等大家選完' : shared() ? `輪到${nm(s, n)}` : '輪到你了', b: `${W ? '' : K.field.warbar(s, n, !s.duel)}${hold}<div class="four">${act4('build', '蓋東西', '城鎮、士兵')}${act4('mkt', '買賣', `你有 £${s.N[n].gold}`)}${pcs ? act4('army', '軍隊', '走路、打仗') : act4('hit', '打仗', '選一個地方')}${act4('talk', '找別國', '條約、宣戰')}</div>${map([W ? TOGETHER + '等的時候，可以先做別的事。' : '', tips.join(''), mk, !W && (s.round === 1 || !tips.length && !mk) ? '順序隨便，想做幾次都可以。也可以直接點地圖。' : ''].filter(Boolean), x => `<p class="hint">${x}</p>`)}`, ...(W ? { wait: 1, alt: recall(s) } : { go: ['next', null, j < s.order.length ? `做完了，換${nm(s, S.seat(s, j))}` : '做完了', !!s.duel] }) };
  },

  /* ---- 四、外交 ---- */
  D(s) {
    if (s.play) return pending(s); const M = mine(), n = me(s); if (M.length && M.every(i => s.ok[i])) return ready(s, M); if (!n) return { tag: tag(s), h: '外交時間', b: '<p>大家可以簽條約、宣戰或求和。</p>', wait: 1 };
    return { n, tag: tag(s), h: '要找別國談嗎？', b: `${K.field.warbar(s, n)}<p>簽條約、宣戰、求和、給錢，都在這裡。不用談就結算。</p>${M.length > 1 ? `<p class="lab">誰要談</p>${K.natbar(s, n, 'nat')}<p class="lab">找誰談</p>` : ''}<div class="talks">${map(s.order.filter(i => i !== n), i => talkRow(s, n, i))}</div>`, go: ['ok', null, '談完了，結算'] };
  },

  /* ---- 五、結算 ---- */
  E(s) {
    const L = s.led, M = mine(), I = M.length ? M : s.order, y0 = s.year, last = s.round >= s.last; if (M.length && M.every(i => s.ok[i])) return ready(s, M);
    const row = i => { const n = s.N[i], r = L.rows[i], f = r.focus && by(FOCUS, r.focus), x = []; if (f) x.push(`完成國策「${f.n}」：${[f.now, f.d].filter(Boolean).join('。')}。`); r.now.filter(z => !f || z !== f.now).forEach(z => x.push(z + '。')); if (r.take.length) x.push(`再拿${r.take.join('、')}。`); if (r.rev) x.push(`爆發革命，改行${r.rev}。拿掉軍力 2。`); if (r.from !== n.stab) x.push(`穩定 ${r.from} 變 ${n.stab}。`);
      return `<div class="set">${I.length > 1 ? who(s, i) : ''}<b class="plus num">+£${r.gold}</b><span class="hint">現在有 £${n.gold}</span>${x.length ? `<ul>${map(x, z => `<li>${z}</li>`)}</ul>` : ''}</div>`; };
    return { n: M.length === 1 ? M[0] : null, tag: tag(s), h: `${y0} 年過完了`, b: `${s.ww && s.ww.r === s.round && !s.over ? `<p class="warn"><b>世界大戰爆發！</b>${names(s, s.wars[0].a)}對${names(s, s.wars[0].d)}。再打 ${s.last - s.round} 回合就結束。</p>` : ''}${map(s.due, x => `<p class="warn">${esc(x)}</p>`)}${map(I, row)}${L.cong ? `<p class="ok">列強大會：${L.cong.filter(([, w]) => w.length).map(([t, w]) => `${t.replace('國力', '科技樹')}${names(s, w)}`).join('，')}，各 +1 分。</p>` : ''}<p class="todo1">原料手牌超過 10 張的，丟到剩 10 張。</p>${M.length && !S.bd.on(s) ? fold('rail', `鐵路大王${s.title.rail ? `：${nm(s, s.title.rail)}` : '還沒有人'}`, `<p class="hint">最長的一條鐵路有幾段？至少 5 段，最長的人 2 分。</p>${map(M, i => stepper('cnt', i + '.rail', s.N[i].rail, 0, 40, M.length > 1 ? nm(s, i) : '我最長的鐵路'))}`) : ''}`, go: ['ok', null, last ? '看最後結果' : `進入 ${LENS[s.cfg.len].y[s.round]} 年`] };
  },
  Z(s) { return K.finale(s); },
};
/* 我好了，等其他人 */
const ready = (s, M) => ({ tag: tag(s), h: '等大家都好', b: `<p>${wait(s) || '馬上開始'}。</p>`, wait: 1, go: !M.length || M.every(i => s.ok[i]) ? null : ['ok', null, '我好了'] });
/* 一台裝置輪流用：要看祕密以前先換手 */
const pass = (s, n, key, why) => ({ n, k: 'pass', tag: '換人', h: `把裝置交給${nm(s, n)}`, b: `<p>${why}，其他人先不要看。</p>`, go: ['hand', key, `我是${nm(s, n)}`] });
const talkRow = (s, n, i) => { const w = S.enemies(s, n, i), p = s.pacts.filter(x => [x.a, x.b].includes(n) && [x.a, x.b].includes(i)); return `<button class="talk" data-a="nation" data-v="${i}">${flag(i)}<b>${nm(s, i)}</b><small>${w ? '正在打仗' : p.length ? p.map(x => PACTS[x.k].n).join('、') : '和平'}</small></button>`; };
const wish = (p, a) => p.goals.filter(g => g.by === a).map(g => by(GOALS, g.g).q).join('，還要');
/* 現在在等哪幾國 */
const late = s => { const p = s.play; return p ? S.present(s).filter(i => i !== p.a[0] && i !== p.d[0] && p.side[i] === undefined).concat(p.pd ? [] : [p.d[0]]) : s.step === 'C' ? [S.seat(s)] : S.waitFor(s); };
/* 宣戰送出後，等大家回答。大家都選完才一起揭曉，所以可以直接寫還有誰沒選。
   以前的宣戰（沒有 all）不行：守方說要打卻還沒揭曉，就代表攻方是真的要打，所以不寫他答了沒有 */
const TOGETHER = '大家都選完，就一起揭曉。';
function still(s) {
  const p = s.play, l = late(s), d = p.d[0], left = l.filter(i => i !== d); if (p.all) return `還沒選：${names(s, l)}。${TOGETHER}`;
  return left.length ? `還沒選邊：${names(s, left)}。${nm(s, d)}怎麼回答，揭曉才知道。` : `等${nm(s, d)}回答。`;
}
const recall = s => mine().includes(s.play.a[0]) ? ['unplay', null, '收回宣戰'] : null;
function pending(s) { const p = s.play, a = p.a[0], d = p.d[0]; return { n: a, k: 'war', tag: '還沒開戰', h: `${nm(s, a)}給${nm(s, d)}最後通牒`, b: `<p>${nm(s, a)}要${nm(s, d)}${wish(p, a)}，不然就開戰。</p><p>${still(s)}</p>`, wait: 1, alt: recall(s) }; }

/* 會動到你的事，對方要先問你 */
const QUEST = {
  trap: (s, x) => [`${nm(s, x.a)}要消滅你的部隊`, '他說你剛剛打輸的部隊沒有地方可以退。對嗎？', '對，都拿掉', '不對，有地方退'],
  freed: (s, x) => { const o = s.occ.find(y => y.id === x.x); return [`${nm(s, x.a)}要收回城鎮`, `他說你的部隊已經離開${o ? spotOf(s, o) : '那裡'}了。對嗎？`, '對，還給他', '不對，還在那裡']; },
  took: (s, x) => { const [k, cap] = String(x.x).split(','); return [`${nm(s, x.a)}說攻下了你的${cap ? '首都' : k === 'city' ? '城市' : '村莊'}`, '看一下桌上，是真的嗎？', '對，被攻下了', '不對']; },
};
const SENT = { trap: '部隊是不是沒地方退', freed: '他的部隊是不是離開了', took: '是不是攻下了' };
const one = (s, i) => ({ id: i, n: S.nm(s, i) });
/* ---- 有人在等你回答 ---- */
const P = {
  defend(s, q) {
    if (s.duel.pc) return K.field.defend(s, q); const d = s.duel, b0 = d.b, pl = S.where(s, b0.at), sea = b0.ter === 'sea', own = S.firm(s); if (own && (!U.df || U.df.id !== d.id)) U.df = { id: d.id, p: 0, hd: 7, D: Object.assign({}, b0.D) };
    const f = own ? U.df : null, b = f ? Object.assign({}, b0, { D: f.D }) : b0, any = f && (sea ? f.D.fl : ['l1', 'l2', 'l3', 'arm'].some(k => f.D[k])), c = S.calc(s, b), w = S.odds(c.adv).win;
    /* 你那裡有誰，由你說了算 */
    if (f && !f.p) return { n: q.n, k: 'war', tag: '有人打過來了', h: `${nm(s, b.a)}進攻${esc(pl) || '你'}`, b: `<p>看桌上那一格。那裡有你的${sea ? '艦隊' : '部隊'}嗎？</p><div class="two2">${big('dfn', 1, '有', '我來填有誰', 'war')}${big('dfn', 'none', '沒有', sea ? '他直接開過去' : '他直接走進來')}</div>` };
    if (f && f.p === 1) return { n: q.n, k: 'war', tag: '有人打過來了', h: '你那裡有誰？', b: `<p>${sea ? '有幾支艦隊？' : `最多 ${c.wd} 支能上場。你的軍力是 ${s.N[b.d].army}。`}</p>${K.units(s, 'du', 'D', f.D, s.N[b.d], sea)}${sea ? '' : K.spec(s, 'dtg', f.D, s.N[b.d])}`, go: ['dfn', sea ? 'go' : 2, sea ? '好了，開打' : '下一步', !any], alt: ['dfn', 0, '上一步'] };
    return { n: q.n, k: 'war', tag: '有人打過來了', h: `${nm(s, b.a)}進攻${esc(pl) || '你'}`, b: `<p>照現在看，你守住的機會 <b class="num big">${Math.round((1 - w) * 100)}%</b>。選一招來擋：</p>${f && d.hand ? stepper('dhd', 'x', f.hd, 2, 12, '用真的骰子。你擲 2 顆，加起來是', '你的點數') : ''}<div class="acts">${map(TAC_D, t => btn('defend', t.id, `${t.n}<small>${t.d}</small>`, 'ac'))}</div>`, alt: f ? ['dfn', 1, '上一步'] : null };
  },
  want(s, q) {
    const x = q.q, own = s.who[x.n] === St.id; return { n: q.n, tag: '有人找你', h: `有人想玩${nm(s, x.n)}`, b: own ? `<p>${nm(s, x.n)}現在是你的。按「好」，就換他玩了。</p><div class="two2">${big('allow', x.id + ',', '不要', '', 'yes')}${big('allow', x.id + ',1', '好，換他玩')}</div>` : `<p>原來玩${nm(s, x.n)}的人不在線上。問問看，是不是他自己換了手機。</p><div class="two2">${big('allow', x.id + ',1', '是他', '讓他接著玩', 'yes')}${big('allow', x.id + ',', '不是')}</div>` };
  },
  ultimatum(s, q) {
    const p = s.play, a = p.a[0], g = p.goals.filter(x => x.by === a), cg0 = p.goals.find(x => x.by === q.n), hp = k => p[k].slice(1);
    return { n: q.n, k: 'war', tag: '還沒開戰', h: `${nm(s, a)}給你最後通牒！`, b: `${S.press.letter({ id: p.id, age: s.age, y: s.year, A: one(s, a), D: one(s, q.n), want: wish(p, a) })}${hp('a').length || hp('d').length ? `<p>${hp('a').length ? `${names(s, hp('a'))}幫他。` : ''}${hp('d').length ? `${names(s, hp('d'))}幫你。` : ''}</p>` : ''}<div class="two2">${big('pick', 'd,war', '不要，開打', '', 'war')}${big('pick', 'd,back', '照他說的做', '穩定 −1')}</div>${fold('ctr', `打贏的話，我要他${by(GOALS, cg0 ? cg0.g : 'free').q}`, `<div class="chips">${map(GOALS.filter(x => ['free', 'gold', 'humil', 'disarm', 'town'].includes(x.id)), x => btn('ctr', x.id, x.q, 'nat' + (cg0 && cg0.g === x.id ? ' on' : '')))}</div>`)}` };
  },
  side(s, q) { const p = s.play, a = p.a[0], d = p.d[0], al = s.pacts.some(x => x.k === 'ally' && [x.a, x.b].includes(q.n) && [x.a, x.b].includes(d)), no = al ? '同盟會撕毀，惡名 +2、穩定 −1' : ''; return { n: q.n, k: 'war', tag: '要不要幫忙', h: `${nm(s, a)}給${nm(s, d)}最後通牒`, b: `<p>${nm(s, a)}要${nm(s, d)}${wish(p, a)}，不然就開戰。你要幫誰？</p>${al ? `<p class="warn">你和${nm(s, d)}有防禦同盟，說好要幫他。</p>` : ''}<div class="acts">${btn('side', q.n + ',', `都不幫<small>${no || '跟我沒關係'}</small>`, 'ac')}${btn('side', q.n + ',a', `${flag(a)}幫${nm(s, a)}<small>${no || `一起打${nm(s, d)}`}</small>`, 'ac')}${btn('side', q.n + ',d', `${flag(d)}幫${nm(s, d)}<small>一起擋${nm(s, a)}</small>`, 'ac')}</div>` }; },
  ask(s, q) {
    const x = q.q, Q = QUEST[x.k]; if (Q) { const [h, t, y, n] = Q(s, x); return { n: q.n, k: 'war', tag: '要你說對才算', h, b: `<p>${t}</p><div class="two2">${big('ans', x.id + ',1', y)}${big('ans', x.id + ',', n)}</div>` }; }
    if (x.k === 'pact') return { n: q.n, tag: '有人找你', h: `${nm(s, x.a)}想跟你簽「${PACTS[x.p].n}」`, b: `<p>${PACTS[x.p].d}。${PACTS[x.p].r} 回合。</p><div class="two2">${big('ans', x.id + ',1', '好', '', 'yes')}${big('ans', x.id + ',', '不要')}</div>` };
    const occ = s.occ.filter(o => (x.keep || []).includes(o.id)); return { n: q.n, tag: '有人找你', h: `${nm(s, x.a)}想停戰`, b: `<p>雙方都不算輸贏，回到打仗以前的樣子。${occ.length ? `但是${occ.map(o => `${nm(s, o.by)}要留下${spotOf(s, o)}`).join('，')}。` : '佔走的城鎮都還回去。'}</p><div class="two2">${big('ans', x.id + ',1', '好，停戰', '', 'yes')}${big('ans', x.id + ',', '繼續打')}</div>` };
  },
  give(s, q) { const g = q.g, V = S.verts(s); return { n: q.n, tag: '你贏了', h: `挑一座${nm(s, g.from)}的${g.k === 'city' ? '城市' : '村莊'}`, b: '<p>點地圖上的圓點，那座就變成你的。</p>', dots: V.filter(v => { const c = s.sites[v.i]; return c && c.n === g.from && c.k === g.k && !c.o; }), give: g.id }; },
  lose(s, q) { const w = q.w, k = S.sideOf(w, q.n), f = w[k === 'a' ? 'd' : 'a']; return { n: q.n, k: 'war', tag: '戰爭', h: '撐不下去了', b: `<p>你的戰爭支持度歸 0，必須向${names(s, f)}投降。</p><ul>${map(w.goals.filter(g => f.includes(g.by)), g => `<li>${nm(s, g.by)}要你${by(GOALS, g.g).q}</li>`)}</ul>`, go: ['yield', w.id + ',' + q.n, '投降'] }; },
};
/* ---- 結果 ---- */
function note(s, q) {
  const x = q.x; if (x.pc) return K.field.result(s, x); const b = x.b, R = by(RESULTS, x.res), walk = x.res === 'walk', win = walk || ['crush', 'break', 'costly'].includes(x.res), sum = r => r[0] + r[1], sea = b.ter === 'sea', M = mine(), pl = S.where(s, b.at), V = S.verts(s), my = M.includes(b.a), A1 = walk ? 0 : x.a + sum(x.ra) + x.tac, D1 = walk ? 0 : x.d + sum(x.rd);
  const near = win && my && V && b.at != null ? V.filter(v => v.c.includes(b.at) && s.sites[v.i] && !s.sites[v.i].o && s.sites[v.i].n !== b.a && S.enemies(s, b.a, s.sites[v.i].n)).map(v => v.i) : [], can = near.filter(v => { const g = S.siege(s, v, b.a); return g.has >= g.need; });
  const grab = map(can, v => big('take', v, `攻下${nm(s, s.sites[v].n)}的${kind(s.sites[v])}`, '旁邊的地佔夠了', 'war')) + (near.length && !can.length ? '<p class="hint">再多佔旁邊一格，就能攻下這裡的城鎮。</p>' : '');
  if (walk) return { n: b.a, k: 'win', tag: `${nm(s, b.a)}進攻${nm(s, b.d)}`, h: `${esc(pl) || '那裡'}沒有人守！`, b: `<p class="todo1">${sea ? '' : `${nm(s, b.a)}的部隊直接走進去，插上旗子。`}</p>${grab}`, go: ['seen', 'bat', '知道了'] };
  return { n: b.a, k: win ? 'win' : 'fail', tag: `${nm(s, b.a)}進攻${nm(s, b.d)}`, h: win ? `${nm(s, b.a)}${pl ? `打下${esc(pl)}` : '打贏了'}！` : `${nm(s, b.a)}沒打下來`, b: `<div class="duel num"><div><small>${nm(s, b.a)}</small><b>${A1}</b></div><span>比</span><div><small>${nm(s, b.d)}</small><b>${D1}</b></div></div><p class="todo1">${sea ? `攻方沉 ${x.la} 支，守方沉 ${x.ld} 支。${win ? '守方退到旁邊的海格。' : ''}` : R.t + (b.A.nuke ? '把這一格的數字片翻面，永遠不再產出。' : '')}</p>${grab}${fold('how', '怎麼算的', `<p>${nm(s, b.a)}：戰力 ${x.a}，骰子 ${sum(x.ra)}${x.tac ? `，戰術 ${x.tac > 0 ? '+' : '−'}${Math.abs(x.tac)}` : ''}。</p><p>${nm(s, b.d)}：戰力 ${x.d}，骰子 ${sum(x.rd)}。</p>${sea ? '' : `<p>${TAC_A[x.ta].n}對${TAC_D[x.td].n}。</p>`}${win && my && !x.trap && x.left && x === s.bat ? btn('trap', x.no, `守方沒地方退，全部消滅${far(s, b.d) ? '（要他說對）' : ''}`, 'bt sm') : ''}`)}`, go: ['seen', 'bat', '知道了'] };
}

/* ---- 在地圖上做一件事 ---- */
function mode(s) {
  const o = U.mode, n = me(s); if (!o || o.n !== n || !S.verts(s)) { U.mode = null; return null; }
  if (S.bd.on(s)) { const c = K.field.mode(s, o, n); if (c !== undefined) { if (!c) U.mode = null; return c; } }
  if (o.k === 'put') { const every = spots(s, n, o.w, o.hex), V = S.verts(s), own = S.sitesOf(s, n).map(v => V[v]), close = every.filter(v => own.some(q => Math.hypot(q.x - v.x, (q.y - v.y) * .866) < 2.1)), dots = o.all || o.hex != null || o.w === 'city' || !close.length ? every : close, c = S.costs(s, s.N[n]).find(x => x.id === o.w), old = S.loose(s, n)[o.w]; if (!dots.length) { U.mode = null; return null; } return { n, k: 'mode', back: 1, tag: '蓋東西', h: o.w === 'city' ? '點一座村莊，升級成城市' : '點一個圓點，蓋村莊', b: old ? '<p>這是你本來就有的，不用付牌。</p>' : `<p class="payit">先付 ${cost(c.c)}</p>${o.w === 'town' ? `<p class="hint">要接在你的鐵路或航線旁邊。${dots.length < every.length ? btn('putall', null, '更遠的地方也要看', 'tx in') : ''}</p>` : ''}`, dots, put: [n, o.w] }; }
  if (o.k === 'hit') { const mark = targets(s, n); if (!Object.keys(mark).length) { U.mode = null; return null; } return { n, k: 'mode', back: 1, tag: '打仗', h: '點你要打的地方', b: '<p>亮起來的是敵人的地，還有沒清掉的中立守軍。</p>', mark, hit: 'aim', miss: '點亮起來的格子。' }; }
  U.mode = null; return null;
}
/* 中立守軍貼著別人的城鎮，又沒有跟他打仗：要他自己清 */
const fenced = (s, k, n) => S.fenced(s, k, n, { w: St.id }), gone = (s, i) => !!(s.out && s.out[i]);
/* 可以打的格子：交戰國的地、有守軍的地 */
function targets(s, n) { const m = S.mapOf(s), V = S.verts(s), o = {}; m.c.forEach((c, k) => { if (!c.t || 'sx'.includes(c.t)) return; const h = S.holder(s, k), w = h && h !== n && S.enemies(s, n, h); if (S.guardAt(s, k) ? !fenced(s, k, n) : w && w.r < s.round && !gone(s, h)) o[k] = 1; }); Object.keys(s.sites).forEach(v => { const x = S.holds(s.sites[v]), w = x !== n && S.enemies(s, n, x); if (w && w.r < s.round && !gone(s, x)) V[v].c.forEach(k => { const t = m.c[k].t; if (t && !'sx'.includes(t) && !S.holder(s, k) && !S.guardAt(s, k)) o[k] = 1; }); }); return o; }

/* ---- 點到一格或一座城鎮 ---- */
const PROD = { f: '小麥', w: '木材', p: '羊毛', h: '磚塊', m: '礦石', g: '自選原料' };
function picked(s) {
  const q = U.sel; if (!q || !S.verts(s)) return null; if (q.v != null) { if (s.sites[q.v]) return siteCard(s, q.v); U.sel = null; return null; }
  const m = S.mapOf(s), k = q.h, c = m.c[k]; if (!c) return null; const V = S.verts(s), n = me(s), h = S.holder(s, k), g = S.guardAt(s, k), sea = c.t === 's', T = n && turn(s), near = V.filter(v => v.c.includes(k) && s.sites[v.i]).map(v => v.i), b = [], tip = [], pl = S.where(s, k);
  if (c.t === 'x') return { k: 'sel', back: 1, tag: '地圖', h: '界外', b: '<p>這裡不放板塊，也不能走進去。</p>', sel: { h: k } };
  const foes = [...new Set(h ? [h] : near.map(v => S.holds(s.sites[v])))].filter(i => i && i !== n);   // 有人管的地，就跟管它的國家打
  const pcs = K.field.onHex(s, k, n, T); if (pcs) { b.push(...pcs.b); tip.push(...pcs.tip); if (n && !sea) foes.filter(i => !S.enemies(s, n, i)).forEach(i => b.push(big('war', i, `對${nm(s, i)}宣戰`, '', 'war'))); }
  if (n && g && !sea && !pcs) { if (fenced(s, k, n)) tip.push(`這裡是${names(s, S.keepers(s, k, n))}旁邊的地，要${S.keepers(s, k, n).length > 1 ? '他們' : '他'}自己來清。`); else { b.push(big('aim', k + ',x', '打這裡的中立守軍', `戰力 ${g}，清掉才會產出`, 'war', !T)); if (!T) tip.push('輪到你的時候才能打。'); } }
  if (n && !pcs) (sea ? S.warsOf(s, n).flatMap(w => w[S.sideOf(w, n) === 'a' ? 'd' : 'a']) : foes).forEach(i => { const w = S.enemies(s, n, i); if (w) { if (sea && s.age < 1 || h === n) return; const late = w.id !== 'ww' && w.r >= s.round; b.push(big('aim', k + ',' + i, sea ? `和${nm(s, i)}海戰` : `進攻${nm(s, i)}`, '', 'war', !T || late || gone(s, i))); if (gone(s, i)) tip.push(`${nm(s, i)}不在，等他回來才能打他。`); else if (late) tip.push('剛開戰，下一回合才能進攻。'); else if (!T) tip.push('輪到你的時候才能進攻。'); } else b.push(big('war', i, `對${nm(s, i)}宣戰`, '', 'war')); });
  /* 旁邊的地都佔好了，就能直接從這一格攻下城鎮 */
  if (T && !sea) near.forEach(v => { const x = s.sites[v], w = !x.o && x.n !== n && S.enemies(s, n, x.n); if (!w || w.id !== 'ww' && w.r >= s.round) return; const q = S.siege(s, v, n); if (q.has >= q.need) b.unshift(big('take', v, `攻下${nm(s, x.n)}的${kind(x)}`, '旁邊的地佔夠了', 'war')); });
  if (n && !sea) { const o = S.loose(s, n); if (T || o.town || o.city) { if (spots(s, n, 'town', k).length && (T || o.town)) b.push(big('putat', 'town,' + k, '在這裡蓋村莊', o.town ? '還有沒放的' : '')); if (near.some(v => s.sites[v].n === n && !s.sites[v].o && s.sites[v].k === 'town') && (T || o.city)) b.push(big('putat', 'city,' + k, '把村莊升級成城市')); }
    if (pcs) { /* 部隊走進去就會自己插旗 */ } else if (T && !h && !g && !S.keepers(s, k, n).some(i => far(s, i))) b.push(big('flag', k, '我的部隊走到這裡', '插上你的旗')); if (!pcs && T && s.own[k] === n) b.push(big('flag', k + ',1', '部隊離開了', '收回旗子')); }
  const what = sea ? '海' : c.t === 'd' ? s.age > 1 ? '油田' : '沙漠，鋼鐵時代會變油田' : TILES[c.t] ? TILES[c.t].n : '空格', stop = s.rob === k ? '強盜在這裡，不產出。' : s.stop[k] ? '這回合停工，不產出。' : g ? `有 ${g} 個中立守軍，清掉以前不產出。` : '';
  return { n: null, k: 'sel', back: 1, tag: h ? `${nm(s, h)}的地盤` : sea ? '' : '沒有人的地', h: esc(pl), num: c.n, b: `<p>${what}${c.n && PROD[c.t] ? `。擲到 ${c.n} 就產${PROD[c.t]}` : ''}。${stop}</p>${pcs ? pcs.body : ''}<div class="bigs">${b.join('')}</div>${tip.length ? `<p class="hint">${[...new Set(tip)].join('')}</p>` : ''}${near.length ? `<p class="lab">旁邊的城鎮</p><div class="chips">${map(near, v => btn('pickv', v, `${S.houseIcon(s.sites[v].k, s.sites[v].n)}${nm(s, s.sites[v].n)}的${kind(s.sites[v])}`, 'nat'))}</div>` : ''}${K.riverCell ? K.riverCell(s, m, k) : ''}`, sel: { h: k } };
}
function siteCard(s, v) {
  const c = s.sites[v], V = S.verts(s), m = S.mapOf(s), n = me(s), T = n && turn(s), b = [], tip = [], occ = s.occ.find(o => o.v === v), num = V[v].c.filter(k => m.c[k].n).map(k => m.c[k].n).sort((x, y) => x - y), w = n && S.enemies(s, n, c.n), P1 = n && c.n === n;
  if (P1 && !c.o && c.k === 'town') { const o = S.costs(s, s.N[n]).find(x => x.id === 'city'), free = S.loose(s, n).city; b.push(big('up', v, '升級成城市', free ? '用還沒放的那座' : `付 ${cost(o.c)}`, '', !T && !free)); if (!T && !free) tip.push('輪到你的時候才能升級。'); }
  if (P1 && c.o && occ) b.push(big('freed', occ.id, '我收復這裡了', far(s, occ.by) && !S.retaken(s, occ) ? `敵人離開了。要${nm(s, occ.by)}說對才算` : '敵人的部隊已經離開', '', !T));
  if (n && c.o === n && occ) tip.push('你佔著這裡。每次產出拿 1 張，算你 1 分。');
  if (n && !P1 && !c.o) { if (w) { const g = S.siege(s, v, n), ok = g.has >= g.need, late = w.id !== 'ww' && w.r >= s.round; const all = V[v].c.filter(k => m.c[k].t && !'sx'.includes(m.c[k].t)).length; if (ok && g.has < all) tip.push('他有要塞的話，旁邊要全部佔滿才可以。'); b.push(big('take', v, `攻下這座${kind(c)}`, ok ? '旁邊的地佔夠了' : `要先佔下旁邊 ${g.need} 格，現在 ${g.has} 格`, 'war', !T || !ok || late)); if (T && !ok && !late) tip.push('點旁邊的格子進攻，打贏就會插上你的旗。'); } else b.push(big('war', c.n, `對${nm(s, c.n)}宣戰`, '', 'war')); }
  return { n: null, k: 'sel', back: 1, tag: `${esc(S.spot(s, v))}旁邊`, h: `${nm(s, c.n)}的${kind(c)}`, b: `<p>${c.o ? `被${nm(s, c.o)}佔著。` : ''}${num.length ? `擲到 ${num.join('、')} 會產出。` : '旁邊沒有會產出的格子。'}</p><div class="bigs">${b.join('')}</div>${tip.length ? `<p class="hint">${tip.join('')}</p>` : ''}${P1 && !c.o ? fold('oops', '放錯地方了？', `<p class="hint">收回來以後，可以再放到別的地方。</p>${btn('pullv', v, '收回', 'bt sm')}`) : ''}`, at: { x: V[v].x, y: V[v].y } };
}

/* 現在這張卡。順序：剛打完的結果、有人等你回答、正在地圖上做的事、點到的地方、這一步該做的事。結果先看，才不會被下一場或「撐不下去了」蓋掉 */
function card(s) {
  const r = noted(s); if (r) return note(s, r);
  const q = asked(s); if (q) { if (q.hide && shared() && U.hand !== q.id) return pass(s, q.n, q.id, q.k === 'defend' ? s.duel.pc ? '有人打過來，要選怎麼擋' : '有人打過來，要說那裡有誰、怎麼擋' : '有人送來最後通牒，要祕密決定'); return P[q.k](s, q); }
  const c = U.mode && mode(s) || U.sel && picked(s); if (c) return c;
  if (s.duel && mine().includes(s.duel.b.a)) return { n: s.duel.b.a, k: 'war', tag: '進攻', h: `等${nm(s, s.duel.b.d)}選怎麼擋`, b: `<p>${K.away(s, s.duel.b.d) ? '他的裝置不在線上，叫他一聲。' : s.duel.pc ? '他選好怎麼擋，就自動擲骰。' : '他會說那裡有誰，再選怎麼擋。選好就自動擲骰。'}</p>`, wait: 1, alt: ['unduel', null, '不打了，收回'] };
  if (!mine().length && s.step !== 'Z') return watching(s);
  const o = homeless(s); if (o) return o;
  return C[s.step](s);
}
/* 只看不按的裝置，例如放在桌上的電視 */
function watching(s) {
  const e = s.ev && by(EVENTS, s.ev.id); if (s.step === 'A') return { tag: tag(s), h: e.n, b: `<p class="lead">${e.s}</p><p class="todo1">${e.do}</p><div class="dice">${map(s.dice.map(d => d[0] + d[1]).sort((a, b) => a - b), v => `<svg viewBox="-22 -22 44 44" width="46" height="46">${S.token(v, 20)}</svg>`)}</div>`, lit: Object.assign({}, ...Object.values((S.yields(s) || { lit: {} }).lit)), wait: 1 };
  if (s.play) return pending(s); return { n: s.step === 'C' ? S.seat(s) : null, tag: tag(s), h: s.step === 'C' ? `輪到${nm(s, S.seat(s))}` : { S: '大家正在佈置', B: '大家在選國策', D: '外交時間', E: `${s.year} 年過完了` }[s.step], b: `<p class="hint">這台裝置只看不按。要玩的話，到「選單」選一個國家。</p>`, wait: 1 };
}
const cardHTML = (s, c) => `<section class="task${c.k ? ' is-' + c.k : ''}"${c.n ? ` style="--c:${S.LINE[c.n]}"` : ''}>${c.back ? btn('back', null, '回去', 'bk') : ''}${c.n || c.tag ? `<p class="tag">${c.n ? who(s, c.n) : ''}${c.tag ? `<span>${c.tag}</span>` : ''}</p>` : ''}<h1>${c.h}${c.num ? `<svg class="tkh" viewBox="-22 -22 44 44" aria-hidden="true">${S.token(c.num, 20)}</svg>` : ''}</h1>${c.b || ''}</section>`;
function goBar(s, c) {
  if (s.step === 'Z') return ''; const w = c.wait && !c.go, l = w && mine().length ? late(s) : [], stuck = w && !s.play && !s.duel && s.step !== 'C' && l.length && !l.some(i => mine().includes(i)), skip = S.firm(s) && !s.duel && l.length && l.every(i => K.away(s, i)); /* 等的人都不在線上，才能先跳過 */
  return `${btn('undo', null, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12h-2" transform="translate(0 -3)"/></svg><span>復原</span>', 'un', lock())}${c.alt ? btn(...[c.alt[0], c.alt[1], c.alt[2], 'tx']) : ''}${c.go ? btn(c.go[0], c.go[1], c.go[2], 'go', lock() || c.go[3]) : w ? `<span class="waits">${stuck ? wait(s) : '等一下'}</span>${skip ? btn('skip', null, '不等了', 'tx') : ''}` : ''}`;
}

/* ---------- 號外 ----------
   長什麼樣子在 press.js。這裡管什麼時候出現：宣戰有結果就蓋在最上面，按「知道了」才收起來。
   看過哪幾張（ok）、哪幾張的動畫播過了（run），一局一局記在這台裝置上，重新整理不會重播 */
const mark0 = x => [x.id, x.k, x.a, x.d, x.g].join('.'), mark1 = x => mark0(x) + '.' + x.by;   // 4.3.1 以前只記 mark0，那些也算看過
const diary = () => { if (!U.diary || U.diary.gid !== St.gid) { const o = (St.LS.get('press') || {})[St.gid] || {}; U.diary = { gid: St.gid, ok: o.ok || null, run: o.run || [] }; } return U.diary; };
const jot = () => { const p = diary(), all = St.LS.get('press') || {}; delete all[p.gid]; all[p.gid] = { ok: p.ok, run: p.run.slice(-24) }; Object.keys(all).slice(0, -12).forEach(k => { delete all[k]; }); St.LS.set('press', all); };
/* 第一次在這台裝置打開這一局：以前的號外都當作看過了 */
const caught = s => { const p = diary(); if (!p.ok) { p.ok = (s.press || []).map(mark1); jot(); } };
/* 還沒看的。離開太久就只補最近三張 */
const fresh = s => { const ok = s && mine().length && diary().ok; return ok ? (s.press || []).filter(x => !ok.includes(mark1(x)) && !ok.includes(mark0(x))).slice(-3) : []; };
function story(s, x) {
  const A = one(s, x.a[0]), D = one(s, x.d[0]), g = (x.k === 'dback' ? x.g.slice(0, 1) : x.g).map(i => by(GOALS, i)), o = g[0] && g[0].o;   // 對方答應，只拿得到第一個要求
  return { k: x.k, age: x.age, y: x.y, A, D, a: x.a.slice(1).map(i => one(s, i)), d: x.d.slice(1).map(i => one(s, i)), want: g.map(i => i.q).join('，還要'), due: o ? [o.replace(/\{a\}/g, A.n).replace(/\{d\}/g, D.n)] : x.due };
}
/* 放動畫。一張只放一次，最多 3 秒，點一下就跳到最後。手機開了「減少動態效果」就不放 */
const calm = matchMedia('(prefers-reduced-motion:reduce)'); let reel = null;
function roll(e, key) {
  const p = diary(); if (p.run.includes(key)) return; if (document.hidden) { e.classList.add('np-hold'); document.addEventListener('visibilitychange', () => { e.classList.remove('np-hold'); if (e.isConnected) roll(e, key); }, { once: true }); return; }
  p.run.push(key); jot(); if (calm.matches) return; if (reel) reel(); e.classList.add('np-go'); const t = setTimeout(() => reel && reel(), 2950); reel = () => { clearTimeout(t); reel = null; e.classList.remove('np-go'); };
}
let shown = null;
function extra(s) {
  const e = $('#extra'), x = fresh(s)[0], k = x ? St.gid + mark1(x) : null;
  if (!x) { if (e.open) e.close(); if (shown) e.textContent = ''; shown = null; return; }
  if (shown !== k) { shown = k; if (reel) reel(); e.innerHTML = S.press.extra(story(s, x)); ink(s, x.age); if (!e.open) e.showModal(); S.press.fit(e.firstElementChild); roll(e.firstElementChild, mark1(x)); } else if (!e.open) { e.showModal(); S.press.fit(e.firstElementChild); }
}
/* 守方的信也放一次動畫。被號外蓋住的時候先不放，收起來才看得到 */
const unfold = () => { const e = $('.np-note[data-k]'); if (!e || $('#extra').open) return; if (!e.style.length) S.press.fit(e); const k = 'u' + e.dataset.k, first = !diary().run.includes(k); roll(e, k); if (first) K.show(); };
/* 字型先載好，結果出來才不會等。和平期不會宣戰，就不用載 */
const ink = (s, age) => S.press.fonts(age, s.order.map(i => S.nm(s, i)).join(''));
/* 動畫中點一下只會跳到最後。號外蓋著的時候，那一下不算按到按鈕，免得還沒看就收掉了 */
const onX = e => e.target.closest && e.target.closest('#extra');
document.addEventListener('click', e => { if (!reel) return; if (onX(e)) { e.preventDefault(); e.stopPropagation(); } reel(); }, true);
document.addEventListener('cancel', e => { if (onX(e)) { e.preventDefault(); if (reel) reel(); } }, true);
document.addEventListener('close', e => { if (onX(e) && shown) setTimeout(() => { if (St.state) K.paint(); }, 0); }, true);   // 手機的「上一頁」會把它關掉：還沒按「知道了」就再打開
addEventListener('resize', () => { const e = $('#extra'); if (e && e.open && !reel) S.press.fit(e.firstElementChild); });

/* ---------- 地圖 ---------- */
/* 打仗的邊界：這一格歸誰管。有主場的地圖看主場和旗子；沒有主場的，看旁邊是不是都是他的城鎮 */
function lands(s, m) { const V = S.verts(s), home = m.c.some(c => /^[0-3]$/.test(c.h || '')); return m.c.map((c, k) => { if (!c.t || 'sx'.includes(c.t)) return null; const h = S.holder(s, k); if (h || home || !V) return h; const l = [...new Set(V.filter(v => s.sites[v.i] && v.c.includes(k)).map(v => S.holds(s.sites[v.i])))]; return l.length === 1 ? l[0] : null; }); }
/* 交戰國的邊界要畫暗紅線：兩國貼在一起的那一段（2），還有自己外圍的（1）。隔壁是沒有打仗的國家，那一段不畫。停戰以後 s.wars 沒有它，線就不見了 */
function front(s, m) {
  if (!s.wars.length) return []; const L = S.mapOf.L, own = lands(s, m), o = [];
  own.forEach((n, k) => { if (!n || !S.warsOf(s, n).length) return; for (let d = 0; d < 6; d++) { const j = S.nextTo(L, k, d), q = j == null ? null : own[j]; if (q === n) continue; if (!q) o.push([k, d, 1]); else if (k < j && S.enemies(s, n, q)) o.push([k, d, 2]); } }); return o;
}
const atwar = c => !!c.b && c.b.includes('class="atwar"');
/* 畫地圖要的東西：板塊圖和真實地形用同一份 */
function over(s, c) {
  const m = S.mapOf(s), V = S.verts(s), own = {}, real = {}; m.c.forEach((_, k) => { if (s.own[k] && s.own[k] !== '-') own[k] = s.own[k]; const h = S.holder(s, k); if (h) real[k] = h; });
  const w = Math.max(...m.rows), ar = w / ((m.rows.length - 1) * .866 + 1.155), aim = c.dots || c.mark || c.mv, bar = atwar(c), /* 一格在畫面上有多寬，算法和 site.css 的 .mapin 一樣 */
    g4 = S.bd.on(s) && S.bd.grid(s), men = {}, air = {}, px = (K.wide.matches ? Math.min(Math.max(360, innerWidth - 420), (innerHeight - 172) * ar) : Math.min(innerWidth, (aim ? Math.max(220, Math.min(innerHeight - 370, innerHeight * .5)) : bar ? Math.max(150, Math.min(innerHeight - 520, innerHeight * .44)) : Math.max(190, Math.min(innerHeight - 430, innerHeight * .44))) * ar)) * U.zoom / w, dr = Math.min(20, Math.max(9, 8 * 86.6 / px)), hs = Math.min(g4 ? .84 : 1.05, Math.max(.74, 23 * 86.6 / px / 36));
  if (g4) Object.keys(s.men).forEach(i => { const u = s.men[i]; if (u.k === 'air') air[u.v] = (air[u.v] || 0) + 1; else (men[u.c] = men[u.c] || []).push({ n: u.n, k: u.k, done: s.step === 'C' && u.r === s.round }); });
  const ways = g4 ? Object.keys(s.way).map(e => { const x = g4.E[e], a = V[x.a], b = V[x.b]; return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, k: s.way[e].k, n: s.way[e].n }; }) : null, hit = g4 ? Object.fromEntries(Object.keys(s.bomb).filter(k => s.bomb[k] >= s.round).map(k => [k, 1])) : {};
  return { nats: s.order, own, real, front: front(s, m), push: K.field.arrow(s), gone: s.gone, mob: s.mob, rob: s.rob, stop: Object.assign({}, s.stop, hit), ways, men, digs: s.dig, pir: s.pir, dead: s.dead, mv: c.mv, us: Math.min(1.5, Math.max(.95, 25 * 86.6 / px / 26)), coord: 1, tap: 'map', pad: 14, few: px < 50, /* 手機上格子太小，地名等放大或點到再寫 */ sites: Object.keys(s.sites || {}).map(v => Object.assign({ x: V[v].x, y: V[v].y, air: air[v] }, s.sites[v])), dots: c.dots, mark: c.mark, lit: c.lit, sel: c.sel ? c.sel.h : null, at: c.at, dr, hs };
}
function stage(s, c) {
  const m = s.map && S.mapOf(s); if (!m) return ''; const real = m.geo && U.view === 'real', w = Math.max(...m.rows), h = (m.rows.length - 1) * .866 + 1.155, o = over(s, c), z = U.zoom;
  return `<div class="stage${c.dots || c.mark || c.mv ? ' aim' : atwar(c) ? ' war' : ''}"><div class="mapbox${z > 1 ? ' pan' : ''}" id="mbox" style="--ar:${(w / h).toFixed(3)};--z:${z}"><div class="mapin">${real ? `<canvas class="real" data-atlas="game" style="aspect-ratio:${w}/${h.toFixed(3)}" role="img" aria-label="${esc(m.n)}的真實地形"></canvas>` : S.mapSVG(m, o)}</div></div><div class="mtools">${btn('zoom2', '1', '+', 'zb', z >= 3)}${z > 1 || K.wide.matches ? btn('zoom2', '-1', '−', 'zb', z <= 1) : ''}${m.geo && (K.wide.matches || !c.dots && !c.mark) ? btn('view', real ? 'tile' : 'real', real ? '板塊' : '實景', 'zb') : ''}</div></div>`;
}
/* 點地圖。x、y 以一格的寬和一排的高為單位 */
function tap(x, y) {
  const s = St.state, c = K.now, V = s && S.verts(s); if (!V || !c || s.over) return; const L = S.mapOf.L, d2 = (a, b) => (a.x - x) ** 2 + ((a.y - y) * .866) ** 2, near = l => l.reduce((a, b) => !a || d2(b) < d2(a) ? b : a, null);
  if (c.dots) { const v = near(c.dots); if (!v || d2(v) > .42) return toast(c.dots[0].x1 != null ? '點亮起來的邊線。' : '點白色圓點的地方。'); if (c.give) return act('given', { g: c.give, v: v.i }); return c.on ? A[c.on](v) : A.dot(v.i, c); }
  const h = near(L); if (!h || d2(h) > .45) return; if (c.mark || c.mv) { if (!(c.mark && c.mark[h.k]) && !(c.mv && c.mv[h.k])) return toast(c.no ? c.no(h.k) : c.miss); return A[c.hit](h.k); }
  if (!c.back && noted(s)) return toast('先按「知道了」，再看地圖。'); if (!c.back && asked(s)) return toast('先回答這一題，再看地圖。');
  const v = near(V.filter(q => s.sites[q.i])); U.sel = v && d2(v) < .07 ? { v: v.i } : U.sel && U.sel.h === h.k ? null : { h: h.k }; U.tab = 'map'; K.paint(); K.show();
}
document.addEventListener('click', e => {
  const b = e.target.closest('.stage .mapin'); if (!b) return; const svg = b.querySelector('svg.map'), cv = b.querySelector('canvas');
  if (svg) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); tap(p.x / 86.6, p.y / 75); }
  else if (cv && cv.view) { const r = cv.getBoundingClientRect(), v = cv.view; tap((e.clientX - r.left - v.X(0)) / v.k + v.L[0].x, (e.clientY - r.top - v.Y(0)) / (v.k * .8660254) + v.L[0].y); }
});

/* ---------- 動作 ---------- */
const go = d => { const s = St.state; act('ok', { at: S.at(s), n: d, seed: seed() }); K.paint(); topNow(); };
const undress = () => { U.mode = null; U.sel = null; U.swap = 0; };
Object.assign(A, {
  ack(v) { const s = St.state; ack(v); undress(); if (s.step === 'A' && acked(step(s) + 'haul') && !(robber(s) && mine().includes(robber(s)))) return go(mine()); K.paint(); topNow('left'); },
  ok() { undress(); go(mine()); }, okn(v) { undress(); go([v]); },
  next() { const s = St.state; undress(); U.cart = {}; act('next', { at: S.at(s), seed: seed() }); K.paint(); topNow('left'); },
  skip() { const s = St.state; U.sheet = { k: 'skip' }; K.paint(); }, skipx() { const s = St.state; U.sheet = null; act('out', { at: S.at(s), n: late(s).filter(i => K.away(s, i)), seed: seed() }); K.paint(); },
  undo() { const a = lock() ? '你目前只能看。' : St.undo(); undress(); if (typeof a !== 'string') U.hand = U.da = U.df = null; toast(typeof a === 'string' ? a : '已退回一步。'); K.paint(); },
  hand(v) { U.hand = v; K.paint(); }, later(v) { ack(v); K.paint(); }, back() { undress(); K.paint(); }, seen() { const r = noted(St.state); if (r) { U.seen = { g: St.gid, bat: r.id }; St.LS.set('seen', U.seen); } K.paint(); },
  /* 號外看過了：這一張，和比它早的，都不再出現 */
  knew() { const s = St.state, p = diary(), x = (s.press || []).find(y => St.gid + mark1(y) === shown); if (x) { p.ok = s.press.slice(0, s.press.indexOf(x) + 1).map(mark1); jot(); } K.paint(); },
  /* 放城鎮 */
  putk(v) { U.putk = v; K.paint(); }, putall() { if (U.mode) U.mode.all = 1; K.paint(); }, auto(v) { S.autoSites(St.state, v).forEach(([x, k]) => act('site', { n: v, v: x, k })); K.paint(); }, autoall() { mine().forEach(i => { S.autoSites(St.state, i).forEach(([x, k]) => act('site', { n: i, v: x, k })); if (S.bd.on(St.state)) act('auto4', { n: i }); ack('S:put' + i); }); toast('每一國都放好了，照地圖擺到桌上。'); K.paint(); },
  pull(v) { const s = St.state; Object.keys(s.sites).filter(x => s.sites[x].n === v).forEach(x => act('site', { n: v, v: +x })); K.paint(); }, pullv(v) { const s = St.state; act('site', { n: s.sites[v].n, v: +v }); undress(); K.paint(); },
  putnow(v) { U.nat = v; const o = S.loose(St.state, v); U.mode = { k: 'put', n: me(St.state), w: o.city ? 'city' : 'town' }; if (me(St.state) !== v) { U.mode = null; A.auto(v); toast(`幫${S.nm(St.state, v)}放好了。`); } K.paint(); K.show(1); },
  putat(v) { const [w, k] = v.split(','); U.sel = null; U.mode = { k: 'put', n: me(St.state), w, hex: +k }; const l = spots(St.state, me(St.state), w, +k); if (l.length === 1) return A.dot(l[0].i, { put: [me(St.state), w] }); K.paint(); K.show(1); },
  up(v) { A.dot(+v, { put: [me(St.state), 'city'] }); },
  dot(v, c) { const s = St.state, [n, w] = c.put, old = S.loose(s, n)[w], x = S.costs(s, s.N[n]).find(q => q.id === w), pay = Object.keys(x.c).map(k => `${CN[k]} ${x.c[k]}`).join('、'); if (!act('site', { n, v, k: w })) return; if (s.step !== 'S') { undress(); toast(old ? '放好了。' : `${w === 'city' ? '升級' : '蓋'}好了。記得付${pay}。`); } K.paint(); },
  rob(k) { act('rob', { c: k }); toast(`強盜到了${S.where(St.state, k)}。`); const s = St.state; if (s.step === 'A') go(mine()); },
  flag(v) { const [k, off] = v.split(','); act('flag', { c: +k, n: me(St.state), off: !!off }); K.paint(); }, pickv(v) { U.sel = { v: +v }; K.paint(); },
  /* 時局 */
  bid(v, d) { U.bid = S.clamp((U.bid || 1) + d, 1, 30); K.paint(); }, evwin(v) { act('evwin', { n: v, v: U.bid || 1 }); U.bid = 1; }, evfail(v) { act('evfail', { n: v }); }, free(v) { ack(step(St.state) + 'free' + v); act('cnt', { n: v, k: 'army', v: St.state.N[v].army + 1 }); },
  amb(v) { const s = St.state; act('amb', { n: me(s), i: +v }); U.hand = null; K.paint(); },
  swap(v) { U.swap = 1; K.paint(); }, rush(v) { act('rush', { n: v }); }, fc(v) { U.sheet = null; U.swap = 0; act('focus', { n: me(St.state), f: v }); toast(`開始推動「${by(FOCUS, v).n}」。`); K.paint(); },
  /* 行動 */
  build() { U.sheet = { k: 'build', t: 'town' }; K.paint(); }, mkt() { U.tab = 'mkt'; K.paint(); topNow('right'); }, talk() { U.sheet = { k: 'talk' }; K.paint(); },
  hit() { const s = St.state, n = me(s); if (!S.verts(s)) { U.bt = newBt(); U.bt.a = n; U.sheet = { k: 'hit' }; return K.paint(); } if (!Object.keys(targets(s, n)).length) { U.sheet = { k: 'nofoe' }; return K.paint(); } undress(); U.mode = { k: 'hit', n }; U.tab = 'map'; K.paint(); K.show(1); },
  /* 瞄準一格：地形、守軍、渡河都自動填好 */
  aim(v) { const [k0, who1] = String(v).split(','), s = St.state, k = +k0, m = S.mapOf(s), c = m.c[k], n = me(s), g = S.guardAt(s, k), V = S.verts(s), h = S.holder(s, k), foe = i => { const w = i && i !== n && S.enemies(s, n, i); return w && (w.id === 'ww' || w.r < s.round) && !(s.out && s.out[i]); };
    const d = who1 || (g ? 'x' : h && h !== n ? foe(h) ? h : null : V.filter(q => q.c.includes(k) && s.sites[q.i]).map(q => S.holds(s.sites[q.i])).find(foe)); if (!d) return toast('這裡沒有可以打的敵人。'); if (s.out && s.out[d]) return toast(`${S.nm(s, d)}不在，等他回來才能打他。`);
    const bt = newBt(); Object.assign(bt, { a: n, d, at: k, ter: K.terOf(c.t) }); if (S.riverAt(s, k).length) bt.A = { river: true }; if (d === 'x') bt.D = { l1: g }; else bt.D = { home: V.some(q => q.c.includes(k) && s.sites[q.i] && S.holds(s.sites[q.i]) === d) }; U.bt = bt; undress(); U.sheet = { k: 'hit' }; K.paint(); },
  take(v) { const s = St.state, c = s.sites[v], n = me(s); act('take', { by: n, v: +v }); undress(); toast(`攻下${S.nm(s, c.n)}的${kind(c)}！${S.bd.on(s) ? '' : '把你的一段路斜放在上面。'}`); K.paint(); }, freed(v) { const s = St.state, o = s.occ.find(x => x.id === v); undress(); if (o && far(s, o.by) && !S.retaken(s, o)) return A.query('freed', o.from, o.by, o.id); act('freed', { o: v }); K.paint(); }, trap(v) { const s = St.state, b = s.bat.b; if (far(s, b.d)) return A.query('trap', b.a, b.d, +v); act('trap', { no: +v }); },
  /* 會動到別人的事：送出去問他 */
  query(k, a, b, x) { act('ask', { k, a, b, x }); toast(`問${S.nm(St.state, b)}了，等他回答。`); K.paint(); },
  /* 回答 */
  defend(v) {
    /* 棋子在地圖上的局：要派的空軍、他自己擲的點數，都要一起送出去 */
    const s = St.state, q = s.duel, f = q && (q.pc ? U.da : U.df), d = { td: +v }; if (f && f.id === q.id) { if (!q.pc) d.D = f.D; else if (f.air) d.air = f.air; if (q.hand) d.rd = [f.hd, 0]; }
    U.hand = U.da = U.df = null; act('defend', d); if (!lock() && q && !St.state.duel && St.state.bats.length === s.bats.length) toast('局面變了，這一仗沒有打成。'); K.paint(); topNow('left');
  },
  dfn(v) { if (v === 'none') U.df.D = {}; if (v === 'go' || v === 'none') return A.defend(0); U.df.p = +v; K.paint(); topNow('left'); }, dhd(v, d) { U.df.hd = S.clamp(U.df.hd + d, 2, 12); K.paint(); }, du(v, d) { const o = U.df.D, k = v.split('.')[1]; o[k] = S.clamp((o[k] || 0) + d, 0, 6); K.paint(); }, dtg(v) { const o = U.df.D, k = v.split('.')[1]; o[k] = !o[k]; K.paint(); },
  allow(v) { const [q, y] = v.split(','); act('allow', { id: q, v: y ? 1 : 0 }); if (St.net) St.net.hi(1); if (!mine().length) U.sheet = { k: 'who' }; K.paint(); }, unduel() { const q = St.state.duel; act('unduel', {}); toast(`收回了，沒有打。${q && q.pay ? `${q.pay} 張小麥拿回來。` : ''}`); K.paint(); },
  pick(v) { const [w, k] = v.split(','); U.hand = null; act('pick', { w, v: k, seed: seed() }); K.paint(); topNow('left'); }, ctr(v) { act('counter', { g: v }); }, side(v) { const [n, k] = v.split(','); act('side', { n, v: k, seed: seed() }); K.paint(); }, unplay() { act('unplay', { seed: seed() }); K.paint(); },
  ans(v) { const [q, y] = v.split(','); act('ans', { id: q, v: y ? 1 : 0 }); K.paint(); }, yield(v) { const [w, n] = v.split(','); act('yield', { w, n }); K.paint(); },
  nat(v) { U.nat = v; U.cart = {}; K.paint(); },
  zoom2(v) { const b = $('#mbox'), i = b && b.firstElementChild, x = i ? (b.scrollLeft + b.clientWidth / 2) / i.clientWidth : .5, y = i ? (b.scrollTop + b.clientHeight / 2) / i.clientHeight : .5; U.zoom = S.clamp(Math.round((U.zoom + (+v) * .7) * 10) / 10, 1, 3.1); K.paint(); const c = $('#mbox'); if (c) { const j = c.firstElementChild; c.scrollLeft = x * j.clientWidth - c.clientWidth / 2; c.scrollTop = y * j.clientHeight - c.clientHeight / 2; } },
});
Object.assign(K, { mine, shared, alone, asked, noted, remember, step, fresh, caught, extra, unfold, ink, story, me, turn, warWhy, card, cardHTML, goBar, stage, over, targets, spots, big, kind, nm, spotOf, far, undress, talkRow, robber, late });
})();
