/* 鋼鐵列島：市場、國家、世界三頁，還有從下面彈出來的面板。平常收著，要看才打開。 */
(function () {
'use strict';
const K = window.SIL.kit, { S, St, $, rnd, roll100, d6, sg, map, newBt, U, flag, who, btn, CG, cg, cost, stepper, natbar, fold, closeX, lock, names, toast, A, act, topNow, by, esc, me, mine, shared, turn, warWhy, big, kind, nm, spotOf, far, undress } = K;
const { G, GOODS, AGES, LENS, IGS, CATS, LAWS, TRAITS, TRACKS, FOCUS, BRANCH, UNITS, TERRAIN, TAC_A, GOALS, PACTS, AMBS, NC } = S;
const P = v => Math.round(v * 100) + '%', stabName = v => v <= 0 ? '革命' : v <= 3 ? '動盪' : v >= 8 ? '團結' : '平穩';

/* ---------- 內閣的其他事 ---------- */
function cabinet(s, n) {
  const dis = lock(), c = b => S.cabCost(n, b), ok = b => !dis && s.step !== 'S' && n.cab < 3 && n.pp >= c(b), pts = b => c(b) ? `<em>${c(b)} 點</em>` : '<em>免費</em>';
  const r = n.res && n.res.r === s.round ? `<p class="${n.res.ok ? 'ok' : 'warn'}">「${n.res.n}」${n.res.ok ? '成功了' : n.res.bad ? '失敗，街頭還鬧起來，穩定 −1' : '沒成功'}。${n.res.spy && n.res.ok && n.res.n === '竊取物資' ? `從${nm(s, n.res.to)}手上隨機抽 1 張牌。` : !n.res.ok && !n.res.spy ? '下次再推同一條，機會多 15%。' : ''}</p>` : '';
  return `${r}<p class="hint">一回合最多做 3 件。第 2 件多付 1 點，第 3 件多付 2 點。</p><div class="acts">${btn('sheet', 'laws', `改法律${pts(3)}<small>會不會過，看議會支不支持</small>`, 'ac', !ok(3))}
  ${btn('cab', 'feed', `發放布和麵包${pts(0)}<small>付 1 布 1 小麥，穩定 +1</small>`, 'ac', !ok(0))}
  ${btn('sheet', 'prop', `政治宣傳${pts(1)}<small>讓一個集團更喜歡你</small>`, 'ac', !ok(1))}
  ${btn('cab', 'supp', `派警察清場${pts(1)}<small>穩定 +1，工會和知識分子會記恨</small>`, 'ac', !ok(1))}
  ${btn('cab', 'envoy', `派特使道歉${pts(1)}<small>惡名 −2</small>`, 'ac', !ok(1) || !n.inf)}
  ${btn('sheet', 'spy', `派間諜${pts(2)}<small>讓對手更亂，或偷 1 張牌</small>`, 'ac', !ok(2))}</div>`;
}

/* ---------- 市場 ---------- */
/* 一種貨的名字、前幾回合的線、牌價，還有比上回合漲或跌多少 */
const ware = (s, g, sm) => { const h = s.mk[g.id].h, p = S.price(s, g.id), v = S.swing(s, g.id); return `<span class="cg g-${g.id}">${CG[g.id]}</span><div class="nm"><b>${g.n}</b><small>${sm || ''}</small></div>${S.spark(h[h.length - 1] === p ? h : h.concat(p))}<div class="pr"><b class="num">£${p}</b>${v ? `<small class="${v > 0 ? 'up' : 'dn'}">${v > 0 ? '漲' : '跌'} £${Math.abs(v)}</small>` : ''}</div>`; };
function market(s) {
  const id = me(s), T = id && turn(s), dis = lock() || !T; if (!id) return `<h1>世界市場</h1><div class="gds">${map(GOODS, g => `<div class="gd">${ware(s, g)}</div>`)}</div>`;
  const n = s.N[id], f = S.fx(s, n), PT = S.portsOf(s, n), sum = S.bill(s, n, Object.entries(U.cart)), any = Object.values(U.cart).some(Boolean), lt = n.lt && n.lt.r === s.round ? n.lt : null, poor = n.gold + sum < 0;
  const rows = map(GOODS, g => { const q = U.cart[g.id] || 0, k = q ? S.quote(s, n, g.id, q) : null, d = n.tr[g.id]; return `<div class="gd${q ? ' has' : ''}">${ware(s, g, d ? d === 'b' ? '買過了' : '賣過了' : g.card)}<div class="qt"><button data-a="cart" data-v="${g.id}" data-d="-1" aria-label="賣${g.n}"${dis || f.nosell || d === 'b' && q <= 0 ? ' disabled' : ''}>賣</button><output class="num ${q > 0 ? 'buy' : q < 0 ? 'sell' : ''}">${q ? Math.abs(q) : ''}</output><button data-a="cart" data-v="${g.id}" data-d="1" aria-label="買${g.n}"${dis || d === 's' && q >= 0 ? ' disabled' : ''}>買</button></div>${k ? `<p class="sub">${q > 0 ? '買' : '賣'} ${Math.abs(q)} 張，${q > 0 ? '付' : '收'} £${Math.abs(k.sum)}</p>` : ''}</div>`; });
  const ports = Object.keys(PT).filter(k => PT[k]), pn = k => k === 'any' ? '通用港' : G[k].n + '港';
  return `<h1>世界市場</h1><p class="purse">${who(s, id)}有<b class="num">£${n.gold}</b></p>${T ? '' : `<p class="warn">${s.step === 'C' ? `現在輪到${nm(s, S.seat(s))}，` : ''}輪到你的時候才能買賣。</p>`}${lt && !any ? `<p class="ok">${lt.sell.length ? '把' + lt.sell.join('、') + '放回銀行。' : ''}${lt.buy.length ? '從銀行拿' + lt.buy.join('、') + '。' : ''}${lt.sum < 0 ? '付了' : '收到'} £${Math.abs(lt.sum)}。</p>` : ''}
  <div class="gds">${rows}</div>
  <div class="pay-bar"><div>${any ? `${sum < 0 ? '要付' : '會收'} <b class="num">£${Math.abs(sum)}</b>${poor ? '<small class="neg">錢不夠</small>' : ''}` : '按「買」或「賣」'}</div>${any ? btn('clear', null, '清空', 'tx') : ''}${btn('deal', null, '成交', 'go', dis || !any || poor)}</div>
  ${fold('port', `你的港口：${ports.length || f.port ? ports.map(pn).concat(f.port && !PT.any ? ['都算通用港'] : []).join('、') : '沒有'}`, `<p class="hint">沒有港口，賣一張少收 £1。有專用港，那種貨賣一張多收 £1。${S.verts(s) ? `城鎮貼著港口${S.hasRiver(s) ? '或通到海的河' : ''}就算有，網站會自己看地圖。` : ''}</p>${S.verts(s) ? '' : `<div class="chips">${map(['any', 'wood', 'brick', 'wool', 'grain', 'ore'], k => `<button class="nat${n.ports[k] ? ' on' : ''}" data-a="port" data-v="${k}" aria-pressed="${!!n.ports[k]}">${pn(k)}</button>`)}</div>`}`)}
  ${fold('spark', '價錢為什麼會變', `<ul><li>每過一回合，價錢會自己漲一點或跌一點。</li><li>你們買得多就變貴，賣得多就變便宜。之後會慢慢回到原來的價錢。</li><li>有國家在打仗，礦石和小麥會漲。</li><li>世界大事也會讓價錢變。</li></ul><p class="hint">「漲」和「跌」是跟上回合比。旁邊的線是前幾回合的價錢。</p>`)}`;
}

/* ---------- 國家 ---------- */
function tree(s, n, pick) {
  return `<div class="tree">${map(Object.keys(BRANCH), b => `<div><h3>${BRANCH[b]}</h3>${map(FOCUS.filter(f => f.b === b), f => { const w = S.focusWhy(s, n, f), st = n.done.includes(f.id) ? 'done' : n.fc === f.id ? 'doing' : w ? 'no' : 'can'; return `<button class="f ${st}${f.req ? ' ln' : ''}" data-a="fc" data-v="${f.id}"${st === 'can' && pick && !lock() ? '' : ' disabled'}><b>${f.n}</b><small>${[f.now, f.d].filter(Boolean).join('。')}</small><em>${st === 'done' ? '已完成' : st === 'doing' ? `還要 ${n.fl} 回合` : w || `${f.t} 回合`}</em></button>`; })}</div>`)}</div>`;
}
function spirits(s, n) {
  const l = []; n.done.forEach(id => { const c = by(FOCUS, id); if (c.d) l.push([c.n, c.d]); });
  TRACKS.forEach(t => { for (let i = 1; i <= n[t.id]; i++) l.push([t.u[i], t.d[i]]); });
  s.trib.forEach(t => { if (t.from === n.id || t.to === n.id) l.push(['不平等條約', `${t.from === n.id ? '每回合少收 £2' : '每回合多收 £2'}，還有 ${t.r} 回合`]); });
  if (n.canal) l.push(['運河', `每回合稅收 +£${n.canal}`]); if (n.stab >= 8) l.push(['國家團結', '稅收 +£1，改法律成功率 +10%']); if (n.stab <= 3) l.push(['社會動盪', '稅收 −£1，所有戰鬥 −1']);
  return l.length ? l : [['還沒有', '完成國策或升級科技樹以後，會出現在這裡。']];
}
function nation(s) {
  const id = me(s) || s.order[0], n = s.N[id], own = mine().includes(id), v = S.vp(s, n, s.over), d = S.drift(s, n), cl = S.clout(s, n), tx = S.taxOf(s, n), L = S.loose(s, id), cap = AGES[s.age].cap, f = n.fc && by(FOCUS, n.fc);
  const why = d.l.slice(1).filter(x => x[1]).map(x => `${x[0]} ${sg(x[1])}`).join('、');
  return `<h1 class="turn">${flag(id)}${esc(n.name)}</h1>
  <div class="kpi"><div><b class="num">£${n.gold}</b>錢</div><div><b class="num">${v.v}</b>分數</div><div><b class="num">${n.army}</b>軍力</div><div><b class="num${n.stab <= 3 ? ' neg' : ''}">${n.stab}</b>穩定，${stabName(n.stab)}</div><div><b class="num">${n.pp}</b>政治點</div><div><b class="num${n.inf >= 5 ? ' neg' : ''}">${n.inf}</b>惡名</div></div>
  <section class="tcs"><h2>科技樹</h2>${K.field.techs(s, n, own && turn(s) && id === me(s))}${own && !turn(s) && !s.over ? '<p class="hint">輪到你的時候才能升級。</p>' : ''}</section>
  ${fold('pts', '分數怎麼來的', `<ul class="spr">${map(v.l, x => `<li><b>${x[0]}</b>${sg(x[1])}</li>`) || '<li>還沒有分數</li>'}</ul>`)}
  ${fold('tax', `下次結算會收 £${tx.v}`, `<ul class="spr">${map(tx.l, x => `<li><b>${x[0].replace('國力', '科技樹')}</b>${sg(x[1])}</li>`)}</ul>`)}
  ${fold('stab', `穩定${d.v ? d.v > 0 ? '正在上升' : '正在下降' : '不變'}`, `<p>穩定 0 會爆發革命，3 以下打仗會變弱，8 以上稅收變多。</p><p class="hint">${d.v ? `下次結算 ${sg(d.v)}，慢慢走到 ${d.goal}。` : `停在 ${d.goal}。`}${why ? `原因：${why}。` : ''}</p>`)}
  ${fold('foc', f ? `國策：${f.n}，還要 ${n.fl} 回合` : '國策：還沒選', tree(s, n, own && s.step !== 'S' && id === me(s)))}
  ${fold('pol', '議會和法律', `${S.parliament(cl)}<div class="igs">${map(S.IGO, k => { const m = S.mood(s, n, k); return `<div><i style="--c:${S.IGC[k]}"></i><span>${by(IGS, k).n}</span><b class="num">${Math.round(cl[k] * 100)}%</b><em class="${m < 0 ? 'neg' : m > 0 ? 'pos' : ''}">${m >= 4 ? '支持' : m > 0 ? '友善' : m === 0 ? '觀望' : m > -4 ? '不滿' : '憤怒'} ${sg(m)}</em></div>`; })}</div><h3>現在的法律</h3><div class="laws">${map(CATS, c => { const l = LAWS[c.id][n.laws[c.id]]; return `<button data-a="law" data-v="${c.id}"${own ? '' : ' disabled'}><span>${c.n}</span><b>${l.n}${l.old && s.age ? '<i class="off">過時</i>' : ''}</b><small>${l.d}</small></button>`; })}</div>`)}
  ${fold('spi', '有哪些加成', `<p class="hint">${TRAITS[n.trait].n}：${TRAITS[n.trait].d}</p><ul class="spr">${map(spirits(s, n), x => `<li><b>${x[0]}</b>${x[1]}</li>`)}</ul>`)}
  ${s.cfg.amb && own ? fold('amb', '祕密野心', amb(s, n)) : ''}
  ${own ? fold('fix', '數字不對？自己改', `<p class="hint">蓋東西、打仗、買賣，網站都會自己算。桌上和網站不一樣時，再用這裡改。</p>${S.bd.on(s) && id === me(s) ? btn('fix4', null, '改地圖上的鐵路和部隊', 'bt') : ''}<div class="cnts">${stepper('gold', id, n.gold, 0, 999, '錢')}${stepper('cnt', id + '.town', n.town, S.verts(s) ? n.town - L.town : 0, 12, '村莊')}${stepper('cnt', id + '.city', n.city, S.verts(s) ? n.city - L.city : 0, 8, '城市')}${S.bd.on(s) ? '' : `${stepper('cnt', id + '.army', n.army, 0, 40, '軍力（所有部隊的級數加起來）')}${stepper('cnt', id + '.ship', n.ship, 0, 20, '航線加艦隊')}${stepper('cnt', id + '.rail', n.rail, 0, 40, '最長的鐵路')}`}${map(TRACKS, t => stepper('cnt', id + '.' + t.id, n[t.id], 0, cap, t.n))}${stepper('adj', id + '.stab', n.stab, 0, 10, '穩定')}${stepper('adj', id + '.pp', n.pp, 0, 10, '政治點')}${stepper('adj', id + '.inf', n.inf, 0, 20, '惡名')}${stepper('adj', id + '.vx', n.vx, -20, 40, '威望分')}</div>`) : ''}`;
}
function amb(s, n) {
  const a = n.pick != null && by(AMBS, n.amb[n.pick]), open = U.hand === 'see' + n.id; if (!a) return '<p>還沒選。</p>';
  return open ? `<p><b>${a.n}</b>：${a.d}。最後做到就加 3 分。</p>${btn('hand', '', '蓋起來', 'bt sm')}` : btn('hand', 'see' + n.id, `只有${esc(n.name)}在看，翻開`, 'bt sm');
}

/* ---------- 世界 ---------- */
const KEY = x => ['war', 'era', 'dip', 'bad', 'news', 'spy'].includes(x.k) || (x.k === 'gold' && /大王|大會|得標|都市|開局|蓋了|升級成/.test(x.t)), chronRow = x => `<li class="k-${x.k}"><span class="num">${x.y}</span><p>${esc(x.t)}</p></li>`;
function world(s) {
  const R = S.natList(s).map(n => ({ n, v: S.vp(s, n).v })).sort((a, b) => b.v - a.v), t = s.tens, wars = s.wars;
  return `<h1>世界</h1><table class="brd"><thead><tr><th>國家</th><th>分數</th><th>錢</th><th>軍力</th></tr></thead><tbody>${map(R, ({ n, v }) => `<tr data-a="nation" data-v="${n.id}"><td>${who(s, n.id)}${map(Object.entries(s.title).filter(x => x[1] === n.id), x => `<small>${{ rail: '鐵路大王', army: '陸軍第一', sea: '海上霸主' }[x[0]]} +2 分</small>`)}</td><td class="num big">${v}</td><td class="num">£${n.gold}</td><td class="num">${n.army}</td></tr>`)}</tbody></table>
  ${map(wars, w => warCard(s, w))}
  <section class="tens"><h2>世界緊張度<b class="num">${t}</b></h2><div class="meter" role="img" aria-label="世界緊張度 ${t}，滿 100 爆發世界大戰"><i style="width:${t}%"></i></div><p class="hint">${s.ww ? `世界大戰進行中，${s.round >= s.last ? '這回合就' : `再 ${s.last - s.round} 回合就`}結束。` : '滿 100 就爆發世界大戰，再打 2 回合結束。'}</p></section>
  ${fold('pacts', s.pacts.length ? `條約 ${s.pacts.length} 條` : '還沒有條約', s.pacts.length ? `<div class="tbl">${map(s.pacts, p => `<div class="rw"><div><b>${PACTS[p.k].n}</b><small>${nm(s, p.a)}和${nm(s, p.b)}，還有 ${p.r} 回合</small></div>${[p.a, p.b].includes(me(s)) ? btn('unpact', p.id, '撕毀', 'bt sm') : ''}</div>`)}</div><p class="hint">撕毀條約的人惡名 +2、穩定 −1。</p>` : '<p class="hint">點上面的國家，就能找他簽條約。</p>')}
  ${fold('chron', '最近發生的事', `<div class="chron"><ol>${map(s.log.filter(KEY).slice(-14).reverse(), chronRow)}</ol></div>`)}`;
}
function warCard(s, w) {
  const ww = w.id === 'ww', n = me(s), k = n && S.sideOf(w, n), side = q => map(w[q], i => `<div class="ws"><span>${who(s, i)}</span><div class="meter"><i style="width:${Math.min(100, w.ws[i] * 10)}%"></i></div><b class="num ${w.ws[i] <= 2 ? 'neg' : ''}">${w.ws[i]}</b></div>`), occ = s.occ.filter(o => S.sideOf(w, o.by) && S.sideOf(w, o.from));
  const foe = k && S.lead(s, w[k === 'a' ? 'd' : 'a']), lead = k && S.lead(s, w[k]) === n, out = q => w[q].every(i => w.ws[i] <= 0), all = [...w.a, ...w.d];
  return `<section class="card hot"><h2>${ww ? '世界大戰' : `${nm(s, w.a[0])}和${nm(s, w.d[0])}的戰爭`}</h2><p class="hint">${ww ? '結束時，戰爭支持度平均比較高的一邊，每國 +3 分。' : '戰爭支持度歸 0 就要投降。'}</p><div class="sides"><div>${side('a')}</div><div>${side('d')}</div></div>${occ.length ? `<p class="hint">${map(occ, o => `${nm(s, o.by)}佔著${spotOf(s, o)}。`)}</p>` : ''}
  ${k && !ww ? `<div class="r wrap">${lead ? btn('peace', w.id, '求和', 'bt sm') : ''}${lead ? btn('sheet', 'yield,' + w.id, '投降', 'bt sm') : ''}${out(k === 'a' ? 'd' : 'a') && !out(k) ? far(s, foe) && !(s.out && s.out[foe]) ? `<span class="hint">等${nm(s, foe)}按投降</span>` : btn('force', w.id, '要他投降', 'go sm') : ''}${S.verts(s) ? '' : btn('takeold', w.id, '登記攻下城鎮', 'bt sm')}</div>` : ''}${n && !k && !ww ? `<div class="r wrap">${map(['a', 'd'], q => btn('joinw', `${w.id},${q}`, `幫${nm(s, w[q][0])}`, 'bt sm'))}</div>` : ''}${ww && k ? `<div class="r wrap">${btn('bloc', k === 'a' ? 'd' : 'a', '我要換到另一邊', 'bt sm', w[k].length < 2)}</div>` : ''}</section>`;
}

/* ---------- 終局 ---------- */
function chart(s) {
  const L = S.natList(s).filter(n => n.hist.length), n = Math.max(0, ...L.map(x => x.hist.length)); if (n < 2) return '';
  const fin = L.map(x => ({ id: x.id, name: x.name, h: x.hist })), hi = Math.max(5, ...fin.flatMap(x => x.h)), W = 340, H = 190, x = i => 26 + i / (n - 1) * 236, y = v => 160 - v / hi * 142, step = hi > 20 ? 10 : 5;
  const ends = fin.map(f => ({ f, y: y(f.h[f.h.length - 1]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  const yrs = LENS[s.cfg.len].y; let g = ''; for (let v = 0; v <= hi; v += step) g += `<path d="M26 ${y(v)}H262" stroke="var(--line)"/><text x="21" y="${y(v) + 4}" text-anchor="end" class="num">${v}</text>`;
  return `<figure class="cht"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="各國每回合分數">${g}<text x="26" y="180" class="num">${yrs[0]}</text><text x="262" y="180" text-anchor="end" class="num">${yrs[n - 1]}</text>${map(fin, f => `<path d="M${f.h.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" fill="none" stroke="${S.LINE[f.id]}" stroke-width="2.500" stroke-linejoin="round"/><circle cx="${x(f.h.length - 1)}" cy="${y(f.h[f.h.length - 1])}" r="4.500" fill="${S.LINE[f.id]}" stroke="var(--bg)" stroke-width="2"/>`)}${map(ends, e => `<text x="274" y="${e.y + 5}" class="lb">${esc(e.f.name)} ${e.f.h[e.f.h.length - 1]}</text>`)}</svg>
  <details data-k="cht"><summary>看數字</summary><div class="scroll"><table class="brd"><thead><tr><th class="name">國家</th>${map(yrs.slice(0, n), v => `<th>${v}</th>`)}</tr></thead><tbody>${map(fin, f => `<tr><td class="name">${esc(f.name)}</td>${map(f.h, v => `<td class="num">${v}</td>`)}</tr>`)}</tbody></table></div></details></figure>`;
}
function finale(s) {
  const R = S.natList(s).map(n => ({ n, p: S.vp(s, n, true) })).sort((a, b) => b.p.v - a.p.v), top = R[0].p.v, win = R.filter(r => r.p.v === top), auto = a => a.auto || a.id === 'bank' && s.cfg.v3;
  return { n: win[0].n.id, k: 'win', tag: '1945 年', h: `${win.map(r => esc(r.n.name)).join('、')}贏了！`, b: `<p>${win.length > 1 ? '同分，一起當第一名。' : `比第二名多 ${top - (R[1] ? R[1].p.v : 0)} 分。`}${s.ww && s.ww.win ? `世界大戰由${names(s, s.ww.win)}這一邊獲勝。` : ''}</p>
  <div class="tbl">${map(R, ({ n, p }) => `<div class="rw fin"><div>${who(s, n.id)}<b class="pay num">${p.v}</b></div>${s.cfg.amb && n.pick != null ? `<small>祕密野心：${by(AMBS, n.amb[n.pick]).n}，${auto(by(AMBS, n.amb[n.pick])) ? S.ambOk(s, n) ? '做到了 +3 分' : '沒做到' : mine().includes(n.id) ? btn('ambok', n.id, n.ambOk ? '做到了' : '有做到就按這裡', 'bt sm') : n.ambOk ? '做到了 +3 分' : '還沒說有沒有做到'}</small>` : ''}<details data-k="fin${n.id}"><summary>分數怎麼來的</summary><small>${p.l.map(x => `${x[0]} ${sg(x[1])}`).join('、')}</small></details></div>`)}</div>
  ${fold('cht0', '每回合的分數', chart(s))}${fold('hist', '這局的歷史', `<div class="chron"><ol>${map(s.log.filter(KEY), chronRow)}</ol></div>`)}<div class="acts two">${btn('home', null, '回首頁，再玩一局', 'ac')}${btn('copy', 'dump', '複製這局的存檔碼', 'ac')}</div>` };
}

/* ---------- 河和地形 ---------- */
const terOf = t => ({ s: 'sea', w: 'rough', h: 'rough', g: 'rough', m: 'mount' })[t] || 'plain';
function riverCell(s, m, k) {
  const F = S.riverAt(s, k); if (!F.length) return ''; const L = S.mapOf.L, wn = j => esc(S.where(s, j)), dry = j => m.c[j].t !== 's' && m.c[j].t !== 'x', B = S.banks(m, k, L).map(l => l.filter(dry)).filter(l => l.length), go = S.sail(m, k), main = F.find(x => x.o != null) || F[0], v = m.rv[main.r], i = v.p.indexOf(k), sea = S.toSea(m, main.r);
  const way = [i > 0 ? `上游是${wn(v.p[i - 1])}` : v.a != null ? '上游在圖外' : '源頭在這裡', i < v.p.length - 1 ? (dry(v.p[i + 1]) ? `下游是${wn(v.p[i + 1])}` : `出海口在${wn(v.p[i + 1])}`) : v.b != null ? (v.z ? '往圖外出海' : '下游在圖外') : ''].filter(Boolean).join('，'), more = F.filter(x => x !== main).map(x => esc(m.rv[x.r].n));
  return fold('rvc', `${esc(v.n)}流過這裡`, `<p>${way}。${more.length ? `${more.join('、')}在這裡匯入。` : ''}</p><ul class="rvl"><li><b>渡河</b> 打進這一格，攻的人少 1 點。邊上有你的橋就不扣${B.length > 1 ? `，從兩岸一起打也不扣：一岸是${B[0].map(wn).join('、')}，對岸是${B.slice(1).map(l => l.map(wn).join('、')).join('，還有')}` : ''}。</li>
  ${go.down.length || go.up.length ? `<li><b>坐船</b> 付 1 小麥，${[go.down.length ? `順流可以到${go.down.map(wn).join('、')}` : '', go.up.length ? `逆流可以到${go.up.map(wn).join('、')}` : ''].filter(Boolean).join('，')}。</li>` : ''}<li><b>河港</b> ${sea ? '這條河通到海，貼著這一格的城鎮就算有通用港。' : '這條河在這張圖上不通海，不算港口。'}</li></ul>`);
}

/* ---------- 面板 ---------- */
const BT = [['town', '城鎮'], ['army', '士兵'], ['fort', '防守'], ['tech', '科技']], BK = { town: ['town', 'city', 'rail', 'bridge', 'ship'], army: ['inf', 'up', 'arm', 'air', 'art', 'fleet'], fort: ['fort', 'trench'], tech: ['t', 'p', 's'] };
const BD = { town: '1 分，點地圖放', city: '2 分，點一座村莊升級', rail: '部隊沿著鐵路走不用錢', bridge: '鐵路過河用', ship: '過海用，有港口更好', inf: '戰力 1，放在城鎮旁邊', up: '1 級變 2 級，2 級變 3 級', arm: '戰力 3，一次走 2 格', air: '打仗時幫忙', art: '旁邊的進攻 +2', fleet: '放在海上', fort: '墊在城鎮下，旁邊防守 +2', trench: '部隊腳下，防守 +1' };
const PANEL = {
  build(s, k) {
    if (S.bd.on(s)) return K.field.build(s, k); const id = me(s), n = s.N[id], T = turn(s), C = S.costs(s, n), e = s.ev && s.ev.id; return `${closeX}<h2>蓋東西</h2><div class="seg">${map(BT, ([x, t]) => `<button data-a="bt2" data-v="${x}" class="${k.t === x ? 'on' : ''}" aria-pressed="${k.t === x}">${t}</button>`)}</div>${T ? '' : '<p class="warn">輪到你的時候才能蓋。</p>'}<div class="blds">${map(BK[k.t].map(x => C.find(c => c.id === x)).filter(Boolean), c => `<button class="bld" data-a="mk" data-v="${c.id}"${!T || c.lock || c.id === 'city' && !n.town ? ' disabled' : ''}><span>${c.id === 'town' || c.id === 'city' ? S.houseIcon(c.id, id) : ''}<b>${c.n.replace(' 1 段', '').replace(' 1 座', '')}</b><small>${c.lock || 'tps'.includes(c.id) ? c.note[0] : [BD[c.id], ...c.note.filter(x => /每回合|£4/.test(x))].filter(Boolean).join('。')}</small></span>${cost(c.c)}</button>`)}${k.t === 'army' && e === 'arms' && !K.acked(S.at(s) + 'arms' + id) ? `<button class="bld" data-a="arms"${!T || n.gold < 4 ? ' disabled' : ''}><span><b>跟軍火掮客買新兵師</b><small>這回合限 1 支</small></span><b class="num">£4</b></button>` : ''}</div><p class="hint">按下去之前，先把牌放回銀行。</p>`;
  },
  mk(s, k) { const n = s.N[me(s)], c = S.costs(s, n).find(x => x.id === k.c); return c ? `${closeX}<h2>${c.n}</h2><p class="payit">付 ${cost(c.c)}</p><p>${{ rail: '把路放在地圖的邊線上。', bridge: '把橋放在河穿過的邊線上。算 1 段鐵路。', ship: '把船放在海邊的邊線上。', inf: '把 1 級騎士放在你的城鎮旁邊。這回合還不能動。', up: '把一支部隊換成高一級的騎士。', arm: '把騎士棋放在你的城鎮旁邊。', air: '把巨龍停在你的城鎮旁邊。', art: '把馬車放在你的部隊旁邊。', fleet: '把船放在城鎮旁的海格中央。', fort: '把城牆墊在城鎮底下。', trench: '把橋放在自己部隊的腳下。', t: '把黃色的翻頁表翻一頁。', p: '把藍色的翻頁表翻一頁。', s: '把綠色的翻頁表翻一頁。' }[c.id] || ''}</p>${'tps'.includes(c.id) ? `<p class="ok">「${by(TRACKS, c.id).u[n[c.id] + 1]}」：${by(TRACKS, c.id).d[n[c.id] + 1]}。</p>` : ''}${btn('built', c.id, '付好了', 'go full')}` : ''; },
  talk(s) { const n = me(s); return `${closeX}<h2>找誰？</h2><div class="talks">${map(s.order.filter(i => i !== n), i => K.talkRow(s, n, i))}</div>`; },
  nofoe(s) { const n = me(s); return `${closeX}<h2>還沒有敵人</h2><p>要先向一個國家宣戰，才能打他。想跟誰打？</p><div class="talks">${map(s.order.filter(i => i !== n), i => `<button class="talk" data-a="war" data-v="${i}">${flag(i)}<b>對${nm(s, i)}宣戰</b><small>軍力 ${s.N[i].army}</small></button>`)}</div>`; },
  /* 點上面的國旗：自己是錢，別國是可以跟他做的事 */
  nation(s, k) {
    const i = k.v, n = me(s), x = s.N[i], own = mine().includes(i), dev = K.device(s, i); if (!x) return '';
    if (i === n) return `${closeX}<h2>${flag(i)}${esc(x.name)}<small class="sub2">你</small></h2><div class="kpi k3"><div><b class="num">£${x.gold}</b>錢</div><div><b class="num">${S.vp(s, x).v}</b>分數</div><div><b class="num">${x.army}</b>軍力</div></div><div class="acts">${btn('see', i, '看我的國家<small>分數、國策、法律</small>', 'ac')}${btn('sheet', 'money', '給別國錢<small>買東西、談條件時用</small>', 'ac', !x.gold)}</div>${stepper('gold', i, x.gold, 0, 999, '錢不對？自己改')}`;
    const w = n && S.enemies(s, n, i), p = n ? s.pacts.filter(q => [q.a, q.b].includes(n) && [q.a, q.b].includes(i)) : [], sent = s.asks.filter(q => q.a === n && q.b === i);
    return `${closeX}<h2>${flag(i)}${esc(x.name)}<small class="sub2">${own ? '也在這台裝置' : dev}</small></h2><div class="kpi k3"><div><b class="num">£${x.gold}</b>錢</div><div><b class="num">${S.vp(s, x).v}</b>分數</div><div><b class="num">${x.army}</b>軍力</div></div>
    ${!n ? '' : `${w ? K.field.warbar(s, n, turn(s) && !s.duel, i) : ''}<p>${w ? `戰爭支持度：${nm(s, n)} ${w.ws[n]}，${nm(s, i)} ${w.ws[i]}。` : p.length ? `和${nm(s, n)}有條約：${p.map(q => `${PACTS[q.k].n}（還有 ${q.r} 回合）`).join('、')}。` : `和${nm(s, n)}沒有打仗，也沒有條約。`}</p>${s.out && s.out[i] ? '<p class="hint">他現在不在。等他回來，才能向他宣戰或打他。</p>' : ''}${map(sent, q => `<p class="ok">等他回答：${q.k === 'pact' ? PACTS[q.p].n : '停戰'}。${btn('unask', q.id, '收回', 'tx in')}</p>`)}<div class="bigs">${w ? w.id === 'ww' ? '' : big('peace', w.id, '求和', s.who[i] ? '要他答應才算' : '沒有人玩他，馬上停戰') : s.out && s.out[i] ? '' : big('war', i, '宣戰', '', 'war')}${w || !s.who[i] ? '' : big('pactwith', i, '簽條約', '')}${big('paywith', i, '給他錢', `你有 £${s.N[n].gold}`, '', !s.N[n].gold)}</div>`}`;
  },
  money(s) { const n = me(s); return `${closeX}<h2>給誰錢？</h2><div class="talks">${map(s.order.filter(i => i !== n), i => `<button class="talk" data-a="paywith" data-v="${i}">${flag(i)}<b>${nm(s, i)}</b><small>有 £${s.N[i].gold}</small></button>`)}</div>`; },
  pay(s, k) { const n = s.N[me(s)], v = Math.min(k.x || 1, n.gold); return `${closeX}<h2>給${nm(s, k.v)}錢</h2><p>你有 £${n.gold}。</p>${stepper('payx', 'x', v, 1, n.gold, '給多少')}${btn('dopay', k.v, `給 £${v}`, 'go full', !n.gold)}`; },
  pact(s, k) { const n = me(s), has = q => s.pacts.some(p => p.k === q && [p.a, p.b].includes(n) && [p.a, p.b].includes(k.v)) || s.asks.some(x => x.p === q && x.a === n && x.b === k.v); return `${closeX}<h2>和${nm(s, k.v)}簽什麼？</h2><p class="hint">他答應才算數。</p><div class="acts">${map(Object.keys(PACTS).filter(q => !PACTS[q].riv || S.hasRiver(s)), q => btn('askpact', `${k.v},${q}`, `${PACTS[q].n}<em>${PACTS[q].r} 回合</em><small>${PACTS[q].d}</small>`, 'ac', has(q)))}</div>`; },
  /* 宣戰：說要什麼，再祕密決定真的打還是嚇嚇他 */
  war(s, k) {
    const n = me(s), t = k.t, N = s.N[n], x = s.N[t], why = warWhy(s, n, t), G0 = s.round <= S.grace(s) && s.step !== 'S', nap = s.pacts.find(p => p.k === 'nap' && [p.a, p.b].includes(n) && [p.a, p.b].includes(t));
    if (why) return `${closeX}<h2>對${nm(s, t)}宣戰</h2><p>${esc(why)}</p>${G0 ? `<p>想早點開打，要大家都同意。${S.present(s).filter(i => s.vote[i]).length ? `已經同意：${names(s, S.present(s).filter(i => s.vote[i]))}。` : ''}</p>${mine().every(i => s.vote[i]) ? '<p class="ok">你已經同意了，等其他人。</p>' : btn('early', null, K.alone(s) ? '大家都同意，現在就結束和平期' : '我同意提早結束和平期', 'go full')}` : ''}${nap ? btn('unpact', nap.id, '撕毀條約，惡名 +2、穩定 −1', 'bt') : ''}`;
    const free = x.inf >= 5, inf = free ? 0 : k.g.reduce((a, g) => a + by(GOALS, g).inf, 0), pay = Math.max(0, k.g.length - (free ? 1 : 0)), sur = S.fx(s, N).surprise;
    return `${closeX}<h2>對${nm(s, t)}宣戰</h2>${K.field.scout(s, n, t) ? `<p class="hint">${K.field.scout(s, n, t)}</p>` : ''}<p>你要他做什麼？最多選 2 個。</p><div class="acts two gls">${map(GOALS.filter(g => g.id !== 'free'), g => btn('goal', g.id, `${g.q}<small>${g.s}</small><em>惡名 +${free ? 0 : g.inf}</em>`, 'ac' + (k.g.includes(g.id) ? ' on' : ''), !k.g.includes(g.id) && k.g.length > 1))}</div>
    <p class="lab">他不答應的話？先別讓他看到</p><div class="seg"><button data-a="real" data-v="war" class="${k.pa === 'war' ? 'on' : ''}" aria-pressed="${k.pa === 'war'}">真的打</button><button data-a="real" data-v="back" class="${k.pa === 'back' ? 'on' : ''}" aria-pressed="${k.pa === 'back'}">嚇嚇他，不打</button></div>
    <p class="hint">${k.g.length ? `付 ${pay} 政治點，你有 ${N.pp} 點。${N.pp < pay ? '點數不夠，每回合結算會多 2 點。' : ''}${free ? '他惡名昭彰，第一個要求免費。' : ''}` : '先選一個。'}</p>${btn('dowar', null, '送出', 'go full', !k.g.length || N.pp < pay)}${sur && k.g.length ? btn('dpwar', null, '不宣而戰：直接開打，惡名再 +2', 'bt') : ''}`;
  },
  hit(s, k) { return K.battle(s, k); },
  peace(s, k) { const w = s.wars.find(x => x.id === k.w), n = me(s); if (!w) return ''; const q = S.sideOf(w, n), f = S.lead(s, w[q === 'a' ? 'd' : 'a']), occ = s.occ.filter(o => S.sideOf(w, o.by) && S.sideOf(w, o.from)); k.keep = k.keep || []; return `${closeX}<h2>跟${nm(s, f)}求和</h2><p>他答應就停戰，沒有人算輸。</p>${occ.length ? `<p class="lab">被佔走的城鎮會還回去。談好要留下的，點一下</p><div class="chips">${map(occ, o => `<button class="nat${k.keep.includes(o.id) ? ' on' : ''}" data-a="keepo" data-v="${o.id}">${nm(s, o.by)}留下${spotOf(s, o)}</button>`)}</div>` : ''}${btn('dopeace', `${w.id},${f}`, '送出', 'go full')}`; },
  yield(s, k) { const w = s.wars.find(x => x.id === k.v), n = me(s); if (!w) return ''; const f = w[S.sideOf(w, n) === 'a' ? 'd' : 'a']; return `${closeX}<h2>真的要投降？</h2><p>${names(s, f)}的要求會全部生效：</p><ul>${map(w.goals.filter(g => f.includes(g.by)), g => `<li>${nm(s, g.by)}要你${by(GOALS, g.g).q}</li>`)}</ul>${btn('yield', `${w.id},${n}`, '投降', 'go full')}`; },
  takeold(s, k) { const w = s.wars.find(x => x.id === k.w), n = me(s); if (!w || !S.sideOf(w, n)) return ''; return `${closeX}<h2>攻下了誰的城鎮？</h2>${map(w[S.sideOf(w, n) === 'a' ? 'd' : 'a'], i => `<p class="lab">${nm(s, i)}</p><div class="acts two">${btn('took', `${i},town,`, '村莊', 'ac', !s.N[i].town)}${btn('took', `${i},city,`, '城市', 'ac', !s.N[i].city)}${btn('took', `${i},city,1`, '首都', 'ac', !s.N[i].city)}</div>`)}`; },
  laws(s) { const n = s.N[me(s)]; return `${closeX}<h2>要改哪一類法律？</h2><div class="acts">${map(CATS, c => btn('law', c.id, `${c.n}<small>現在是「${LAWS[c.id][n.laws[c.id]].n}」</small>`, 'ac'))}</div>`; },
  law(s, k) { const n = s.N[me(s)], c = by(CATS, k.c), pay = S.cabCost(n, 3) + U.x, can = !lock() && n.cab < 3 && n.pp >= pay && s.step === 'B';
    return `${closeX}<h2>${c.n}</h2><p class="hint">${s.step === 'B' ? `推一次付 ${S.cabCost(n, 3)} 政治點，你有 ${n.pp} 點。${n.cab >= 3 ? '這回合的事做滿了。' : ''}` : '到了「內閣」那一步才能改。'}</p>${s.step === 'B' ? stepper('xpp', 'x', U.x, 0, 3, '多花幾點遊說，每點 +10%') : ''}<div class="opts">${map(Object.keys(LAWS[c.id]), id => { const L = LAWS[c.id][id], on = n.laws[c.id] === id, late = (L.age || 0) > s.age; return `<div class="${on ? 'on' : ''}"><b>${L.n}</b><p>${L.d}。</p><p class="like">${map(IGS, (g, i) => L.like[i] ? `<span class="${L.like[i] > 0 ? 'pos' : 'neg'}">${g.n} ${sg(L.like[i])}</span>` : '')}</p>${on ? '<em>現在的法律</em>' : late ? `<em>${AGES[L.age].n}開放</em>` : btn('vote', `${c.id},${id}`, `表決，成功率 ${S.lawChance(s, n, c.id, id, U.x)}%`, 'go sm', !can)}</div>`; })}</div>`; },
  prop(s) { const n = s.N[me(s)]; return `${closeX}<h2>要討好誰？</h2><div class="acts">${map(S.IGO, g => btn('prop', g, `${by(IGS, g).n}<small>現在 ${sg(S.mood(s, n, g))}，勢力 ${Math.round(S.clout(s, n)[g] * 100)}%</small>`, 'ac'))}</div>`; },
  spy(s) { const n = s.N[me(s)]; return `${closeX}<h2>派間諜去哪裡？</h2><p class="hint">失敗惡名 +1。科技比對方高，比較容易成功。</p>${map(S.natList(s).filter(x => x !== n), t => `<div class="rw"><div>${who(s, t.id)}<small>成功率 ${S.spyChance(s, n, t)}%</small></div><div class="r">${btn('spy', t.id + ',riot', '讓他穩定 −1', 'bt sm')}${btn('spy', t.id + ',steal', '偷 1 張牌', 'bt sm')}</div></div>`)}`; },
  skip(s) { const l = K.late(s).filter(i => K.away(s, i)); return l.length ? `${closeX}<h2>先跳過${names(s, l)}？</h2><p>${St.net ? '他的裝置不在線上。' : '好一陣子沒有動靜了。'}也許只是手機螢幕關了，先叫他一聲。</p><p>跳過的話，大家先往下走。他的國家不會變，別人也不能打他。他一回來就能接著玩。</p>${btn('skipx', null, '先跳過', 'go full')}` : `${closeX}<h2>他回來了</h2><p>再等他一下。</p>`; },
};

/* 填部隊：進攻的人填自己的，被打的人在自己的裝置上填自己的 */
const pow = o => UNITS.reduce((t, u) => t + (o[u.id] || 0) * u.v, 0), over = (o, N, v) => pow(o) + v > (N ? N.army : 9);
const units = (s, a, q, o, N, sea) => sea ? stepper(a, `${q}.fl`, o.fl || 0, 0, Math.min(3, N.ship), `${flag(N.id)}${esc(N.name)}的艦隊`, '艦隊') : `<div class="u2">${map(UNITS.filter(t => (t.id !== 'arm' || s.age > 1) && (t.id !== 'l3' || s.age > 0)), t => stepper(a, `${q}.${t.id}`, o[t.id] || 0, 0, over(o, N, t.v) ? o[t.id] || 0 : t.id === 'arm' ? 5 : 2, `${S.counter(t.id, N.id)}${t.n}<small>戰力 ${t.v}</small>`, t.n))}</div>`;
const tog = (a, q, v, t, on, off) => `<button class="tg${on ? ' on' : ''}" data-a="${a}" data-v="${q}.${v}" aria-pressed="${!!on}"${off ? ' disabled' : ''}>${t}</button>`, many = l => { const x = l.filter(Boolean).length; return `有特別的情況嗎？${x ? `（已選 ${x} 個）` : ''}`; };
const spec = (s, a, D, N) => fold('exd', many([D.fort, D.trench, D.home && S.fx(s, N).home, D.cut, D.air]), `<div class="tgs">${tog(a, 'D', 'fort', '旁邊有要塞 +2', D.fort)}${tog(a, 'D', 'trench', '有戰壕 +1', D.trench)}${tog(a, 'D', 'home', '在自己的城鎮旁', D.home)}${tog(a, 'D', 'cut', '被包圍', D.cut)}</div>${s.age > 1 ? stepper(a === 'dtg' ? 'du' : 'u', 'D.air', D.air || 0, 0, 5, '守方的空軍') : ''}`);

/* ---------- 進攻：一次一題。你派誰、他有誰、選一招 ---------- */
function battle(s, k) {
  const b = U.bt, n = me(s), sea = b.ter === 'sea', free = !S.verts(s); if (b.a !== n) b.a = n; if (free && b.d == null) { b.d = S.warsOf(s, n).flatMap(w => w[S.sideOf(w, n) === 'a' ? 'd' : 'a'])[0] || 'x'; }
  const na = s.N[n], nd = s.N[b.d], A1 = b.A, D1 = b.D, c = S.calc(s, b), w = S.odds(c.adv), pl = S.where(s, b.at), neu = b.d === 'x', away = !neu && !!s.who[b.d];   // away：守方有人玩，他有誰由他自己填
  const u = (q, o, N) => units(s, 'u', q, o, N, sea), tg = (q, v, t, on, off) => tog('tg', q, v, t, on, off);
  const ready = (sea ? A1.fl && D1.fl : c.cnt[0] && c.cnt[1]) && !A1.cut, chance = ready ? `<div class="chance"><p>打下來的機會 <b class="num">${P(w.win)}</b></p><div class="cbar" role="img" aria-label="${P(w.win)}"><i style="width:${P(w.win)}"></i></div></div>` : '';
  const calc = !ready ? '' : fold('calc', '怎麼算的', `<p>你 <b class="num">${c.a}</b>：${c.la.map(q => `${q[0]} ${sg(q[1])}`).join('、')}</p><p>他 <b class="num">${c.d}</b>：${c.ld.map(q => `${q[0]} ${sg(q[1])}`).join('、')}</p><p class="hint">兩邊再各擲 2 顆骰子，你的比較大就贏。</p>`);
  const guess = away ? `<p class="hint">送出以後，換${nm(s, b.d)}說那裡有誰，再選怎麼擋。</p>${fold('est', '算算看打得贏嗎', `<p class="hint">看桌上他有誰，填進來算。這只給你自己看，不算數。</p>${u('D', D1, nd)}${sea ? '' : spec(s, 'tg', D1, nd)}${chance}${calc}`)}` : '';
  const pages = {
    who: () => [`<h3>打誰？</h3><div class="chips">${map(S.warsOf(s, n).flatMap(x => x[S.sideOf(x, n) === 'a' ? 'd' : 'a']), i => btn('btd', i, `${flag(i)}${nm(s, i)}`, 'nat' + (b.d === i ? ' on' : '')))}${btn('btd', 'x', `${flag('x')}中立守軍`, 'nat' + (neu ? ' on' : ''))}</div><h3>那一格是什麼地形？</h3><div class="ter">${map(TERRAIN.filter(t => t.id !== 'sea' || s.age > 0 && !neu), t => `<button data-a="ter" data-v="${t.id}" class="${b.ter === t.id ? 'on' : ''}" aria-pressed="${b.ter === t.id}"><b>${t.n}</b><small>${t.s}</small></button>`)}</div>${neu ? stepper('u', 'D.l1', D1.l1 || 0, 0, 6, '有幾個守軍') : ''}`, neu && !D1.l1],
    sea: () => [`<h3>${away ? '你派幾支艦隊？' : '兩邊各有幾支艦隊？'}</h3>${u('A', A1, na)}${away ? '' : u('D', D1, nd)}${s.age > 1 ? stepper('u', 'A.air', A1.air || 0, 0, 5, '你的空軍') + (away ? '' : stepper('u', 'D.air', D1.air || 0, 0, 5, '他的空軍')) : ''}${away ? guess : chance + calc}`, away ? !A1.fl : !ready],
    mine: () => [`<h3>${flag(n)}你派誰去？</h3><p class="hint">最多 ${c.wa} 支能上場。你的軍力是 ${na.army}。</p>${u('A', A1, na)}<p class="lab">從幾個方向打？多一個方向，就多 1 支能上場</p><div class="seg">${map([1, 2, 3], i => `<button data-a="dir" data-v="${i}" class="${b.dir === i ? 'on' : ''}" aria-pressed="${b.dir === i}"${A1.amph ? ' disabled' : ''}>${i} 個</button>`)}</div>
      ${fold('exa', many([A1.art, A1.low, A1.amph, A1.river && !(s.ev && s.ev.id === 'cold'), A1.nuke, A1.cut, A1.air]), `<div class="tgs">${tg('A', 'art', '砲兵群 +2', A1.art, s.age < 1 || na.p < 1)}${S.hasRiver(s) ? tg('A', 'river', '渡河 −1', A1.river, A1.amph) : ''}${tg('A', 'low', '離城鎮太遠 −2', A1.low)}${tg('A', 'amph', '從海上登陸 −2', A1.amph)}${tg('A', 'cut', '被包圍', A1.cut)}${s.cfg.nuke && na.s >= 5 && !na.nuked ? tg('A', 'nuke', '原子計畫 +6', A1.nuke) : ''}</div>${A1.river && !A1.amph ? '<p class="hint">那一格的邊上有你的橋，或從河的兩岸一起打，就把「渡河」關掉。</p>' : ''}${A1.amph ? stepper('u', 'A.fl', A1.fl || 0, 0, 2, '支援的艦隊') : ''}${s.age > 1 ? stepper('u', 'A.air', A1.air || 0, 0, 5, '你的空軍') : ''}`)}${A1.cut ? '<p class="warn">被包圍的部隊不能主動進攻。</p>' : ''}`, !c.cnt[0] || A1.cut],
    theirs: () => [`<h3>${flag(b.d)}${nm(s, b.d)}有誰？</h3><p class="hint">看桌上那一格，最多 ${c.wd} 支能上場。</p>${u('D', D1, nd)}${!c.cnt[1] && !free ? `<p class="gap">${btn('walkin', b.at, '那裡沒有人，直接走進去', 'bt')}</p>` : ''}
      ${spec(s, 'tg', D1, nd)}`, !c.cnt[1]],
    plan: () => [`<h3>選一招</h3><p class="hint">先不要讓對方看到。</p><div class="acts">${map(TAC_A, t => { const y = S.tacOk(b, t.id); return btn('ta', t.id, `${t.n}<small>${y ? t.d : t.need}</small>`, 'ac' + (b.ta === t.id ? ' on' : ''), !y); })}</div>${away ? guess : chance}${fold('hand', '用真的骰子', `${tg('', 'hand', '我們自己擲骰', b.hand)}${b.hand ? `<p class="hint">兩邊各擲 2 顆，把加起來的點數填進來。${away ? '他的由他自己填。' : ''}</p>${stepper('hd', 'ha', b.ha, 2, 12, away ? '你的點數' : '進攻的人')}${away ? '' : stepper('hd', 'hd', b.hd, 2, 12, '防守的人')}` : ''}`)}${away ? '' : calc}`, away ? !c.cnt[0] || A1.cut : !ready],
  };
  const L = [free && 'who', ...(sea ? ['sea'] : ['mine', !neu && !away && 'theirs', 'plan'])].filter(Boolean), i = b.p = S.clamp(b.p, 0, L.length - 1), [body, stop] = pages[L[i]]();
  return `${closeX}<h2>進攻${esc(pl)}</h2>${L.length > 1 ? `<ol class="wdots" aria-label="第 ${i + 1} 步，共 ${L.length} 步">${map(L, (_, j) => `<li class="${j === i ? 'on' : j < i ? 'past' : ''}"></li>`)}</ol>` : ''}${neu && L[i] === 'mine' && !free ? `<p>這裡有戰力 ${D1.l1 || 0} 的中立守軍。</p>` : ''}${body}<div class="stepb">${i ? btn('bp', i - 1, '上一步', 'tx') : ''}${i < L.length - 1 ? btn('bp', i + 1, '下一步', 'go', stop) : btn('fight', null, away ? '進攻' : '開打', 'go', stop)}</div>`;
}

/* ---------- 動作 ---------- */
Object.assign(A, {
  bt2(v) { U.sheet = { k: 'build', t: v }; K.paint(); },
  mk(v) { const s = St.state, n = me(s); if (v === 'town' || v === 'city') { if (!S.verts(s)) { U.sheet = { k: 'mk', c: v }; return K.paint(); } if (!K.spots(s, n, v).length) return toast(v === 'city' ? '沒有村莊可以升級。' : '現在沒有地方可以蓋村莊。'); U.sheet = null; U.sel = null; U.mode = { k: 'put', n, w: v }; U.tab = 'map'; K.paint(); return K.show(1); } U.sheet = { k: 'mk', c: v }; K.paint(); },
  built(v) { const s = St.state, n = me(s), c = S.costs(s, s.N[n]).find(x => x.id === v); U.sheet = null; act('built', { n, k: v }); toast(`${c.n}，好了。`); K.paint(); }, arms() { const s = St.state, n = me(s); K.ack(S.at(s) + 'arms' + n); U.sheet = null; act('built', { n, k: 'inf', cash: 1 }); toast('買到 1 支新兵師。'); K.paint(); },
  nation(v) { U.sheet = { k: 'nation', v }; K.paint(); }, see(v) { U.nat = v; U.sheet = null; U.tab = 'nat'; K.paint(); topNow('right'); }, gold(v, d) { act('gold', { n: v, d }); },
  paywith(v) { U.sheet = { k: 'pay', v, x: 1 }; K.paint(); }, payx(v, d) { const n = St.state.N[me(St.state)]; U.sheet.x = S.clamp((U.sheet.x || 1) + d, 1, Math.max(1, n.gold)); K.paint(); }, dopay(v) { const x = U.sheet.x || 1; U.sheet = null; act('pay', { n: me(St.state), to: v, v: x }); toast(`給了${S.nm(St.state, v)} £${x}。`); K.paint(); },
  pactwith(v) { U.sheet = { k: 'pact', v }; K.paint(); }, askpact(v) { const [b, p] = v.split(','); U.sheet = null; act('ask', { k: 'pact', a: me(St.state), b, p }); toast(`問${S.nm(St.state, b)}要不要簽「${PACTS[p].n}」。`); K.paint(); }, unask(v) { act('unask', { id: v }); K.paint(); }, unpact(v) { act('unpact', { p: v, by: me(St.state) }); K.paint(); },
  /* 宣戰：地圖、國旗、打仗都走這裡 */
  war(v) { U.sheet = { k: 'war', t: v, g: [], pa: 'war' }; K.paint(); }, goal(v) { const g = U.sheet.g, i = g.indexOf(v); if (i >= 0) g.splice(i, 1); else g.push(v); K.paint(); }, real(v) { U.sheet.pa = v; K.paint(); },
  dowar() { const k = U.sheet, s = St.state; U.sheet = null; undress(); act('play', { a: me(s), d: k.t, goals: k.g.slice(), pa: k.pa, ...(St.net && St.net.stale().old ? {} : { all: 1 }) }); /* 房裡有人的網頁還是 4.2 以前的，就照以前的揭曉，兩邊才會算出一樣的局面 */ K.paint(); topNow('left'); }, dpwar() { const k = U.sheet; U.sheet = null; undress(); act('war', { a: me(St.state), d: k.t, g: k.g[0] }); K.paint(); }, early() { act('early', { n: mine() }); K.paint(); },
  peace(v) { U.sheet = { k: 'peace', w: v }; K.paint(); }, keepo(v) { const k = U.sheet.keep, i = k.indexOf(v); if (i >= 0) k.splice(i, 1); else k.push(v); K.paint(); }, dopeace(v) { const [w, b] = v.split(','), keep = U.sheet.keep; U.sheet = null; act('ask', { k: 'peace', a: me(St.state), b, w, v: 'w', keep }); toast(St.state.who[b] ? `等${S.nm(St.state, b)}回答。` : '停戰了。'); K.paint(); },
  force(v) { const s = St.state, w = s.wars.find(x => x.id === v); if (w) act('end', { w: v, v: S.sideOf(w, me(s)) }); K.paint(); }, joinw(v) { const [w, k] = v.split(','); act('join', { w, n: me(St.state), v: k }); K.paint(); }, bloc(v) { act('bloc', { n: me(St.state), v }); K.paint(); },
  takeold(v) { U.sheet = { k: 'takeold', w: v }; K.paint(); }, took(v) { const [f, k, c] = v.split(','); U.sheet = null; if (far(St.state, f)) return A.query('took', me(St.state), f, `${k},${c}`); act('take', { by: me(St.state), from: f, k, cap: !!c, at: null }); toast('登記好了。把你的一段路斜放在那座城鎮上。'); K.paint(); },
  /* 內閣 */
  law(v) { U.x = 0; U.sheet = { k: 'law', c: v }; K.paint(); }, xpp(v, d) { U.x = S.clamp(U.x + d, 0, 3); K.paint(); },
  vote(v) { const [c, id] = v.split(','), n = me(St.state); U.sheet = null; act('law', { n, cat: c, to: id, x: U.x, roll: roll100() }); const r = St.state.N[n].res; if (r) toast(r.ok ? `「${r.n}」通過了。` : `「${r.n}」沒過。`); K.paint(); },
  cab(v) { act('cab', { n: me(St.state), k: v }); }, prop(v) { U.sheet = null; act('cab', { n: me(St.state), k: 'prop', g: v }); K.paint(); }, spy(v) { const [t, w] = v.split(','); U.sheet = null; act('cab', { n: me(St.state), k: 'spy', to: t, w, roll: roll100() }); K.paint(); },
  /* 市場 */
  cart(v, d) { const n = St.state.N[me(St.state)]; U.cart[v] = S.clamp((U.cart[v] || 0) + d, -9, 9); if (n.tr[v] === 'b' && U.cart[v] < 0 || n.tr[v] === 's' && U.cart[v] > 0) U.cart[v] = 0; K.paint(); }, clear() { U.cart = {}; K.paint(); },
  deal() { const l = Object.entries(U.cart).filter(x => x[1]); U.cart = {}; act('trade', { n: me(St.state), l }); K.paint(); topNow('right'); }, port(v) { const n = St.state.N[me(St.state)]; act('port', { n: n.id, g: v, v: !n.ports[v] }); },
  cnt(v, d) { const [n, k] = v.split('.'); act('cnt', { n, k, v: St.state.N[n][k] + d }); }, adj(v, d) { const [n, k] = v.split('.'); act('adj', { n, k, d }); }, ambok(v) { act('ambok', { n: v, v: !St.state.N[v].ambOk }); },
  /* 進攻 */
  bp(v) { U.bt.p = +v; K.paint(); $('#sheet').scrollTop = 0; }, walkin(v) { U.sheet = null; U.bt = newBt(); undress(); act('flag', { c: +v, n: me(St.state) }); toast(St.state.own[v] === me(St.state) ? `走進${S.where(St.state, v)}，插上你的旗。` : '這裡還不能走進去。'); K.paint(); }, ta(v) { U.bt.ta = +v; K.paint(); }, hd(v, d) { U.bt[v] = S.clamp(U.bt[v] + d, 2, 12); K.paint(); }, btd(v) { const b = U.bt; b.d = v; b.D = {}; if (v === 'x' && b.ter === 'sea') { b.ter = 'plain'; b.A = {}; } K.paint(); }, dir(v) { U.bt.dir = +v; if (!S.tacOk(U.bt, U.bt.ta)) U.bt.ta = 0; K.paint(); },
  ter(v) { const o = U.bt.ter; U.bt.ter = v; if ((o === 'sea') !== (v === 'sea')) { U.bt.A = {}; U.bt.D = {}; } K.paint(); },
  u(v, d) { const [k, t] = v.split('.'), o = U.bt[k]; o[t] = S.clamp((o[t] || 0) + d, 0, 6); if (!S.tacOk(U.bt, U.bt.ta)) U.bt.ta = 0; K.paint(); },
  tg(v) { const [k, t] = v.split('.'); if (!k) U.bt[t] = !U.bt[t]; else { U.bt[k][t] = !U.bt[k][t]; if (t === 'amph') { U.bt.dir = 1; U.bt.A.fl = 0; U.bt.A.river = !U.bt.A.amph && S.riverAt(St.state, U.bt.at).length > 0; } } if (!S.tacOk(U.bt, U.bt.ta)) U.bt.ta = 0; K.paint(); },
  fight() { const b = U.bt, s = St.state, away = b.d !== 'x' && !!s.who[b.d], x = { b: JSON.parse(JSON.stringify({ a: b.a, d: b.d, ter: b.ter, dir: b.dir, A: b.A, D: away ? { home: !!b.D.home } : b.D, at: b.at })), ta: b.ta, ra: b.hand ? [b.ha, 0] : [d6(), d6()], rd: b.hand ? [b.hd, 0] : [d6(), d6()], ...(b.hand && away ? { hand: 1 } : {}) }; U.sheet = null; U.bt = newBt(); U.tab = 'map'; if (!away) act('battle', Object.assign(x, { td: Math.floor(rnd() * 3) })); else act('duel', x); if (away && far(s, b.d)) toast(`送出了，等${S.nm(s, b.d)}回答。`); K.paint(); topNow('left'); },
});
Object.assign(K, { cabinet, market, nation, world, finale, tree, riverCell, terOf, battle, units, spec, PANEL, PAGE: { mkt: market, nat: nation, world } });
})();
