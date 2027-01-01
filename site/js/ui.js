/* 鋼鐵列島：介面。畫面由目前局面算出來；按鈕都走 data-a（動作）和 data-v（值）。 */
(function () {
'use strict';
const S = window.SIL, St = S.Store, { by, esc, G, GOODS, NATS, AGES, LENS, IGS, CATS, LAWS, TRAITS, TRACKS, FOCUS, BRANCH, UNITS, TERRAIN, TAC_A, TAC_D, TAC, RESULTS, GOALS, PACTS, EVENTS, AMBS, COSTS, STEPS, BOXES, TILES, PIP, PRESETS, SHAPES, NC } = S;
/* 發佈時網址後面會加版本號，晚點才載的檔案也跟著用同一個 */
const VER = ((document.currentScript || {}).src || '').split('?')[1] || '';
const $ = q => document.querySelector(q), wide = matchMedia('(min-width:1000px)');
const roll100 = () => Math.floor(rnd() * 100), rnd = () => { const a = new Uint32Array(1); try { crypto.getRandomValues(a); return a[0] / 4294967296; } catch (e) { return Math.random(); } }, seed = () => Math.floor(rnd() * 2147483647), d6 = () => 1 + Math.floor(rnd() * 6);
const sg = v => v > 0 ? '+' + v : String(v).replace('-', '−'), map = (l, f) => l.map(f).join('');

/* ---------- 這台裝置自己的畫面狀態 ---------- */
const newSetup = () => ({ name: `${new Date().getMonth() + 1} 月 ${new Date().getDate()} 日的戰局`, np: 4, len: 'std', rolls: 0, amb: true, nuke: true, riv: true, map: 'r-tw', seed: seed(), code: null,
  nats: NATS.map((n, i) => ({ id: n.id, name: n.n, who: '', trait: ['land', 'sea', 'ind', 'merch'][i] })) });
const newBt = () => ({ a: null, d: null, ter: 'plain', dir: 1, A: {}, D: {}, ta: 0, td: 0, hand: false, ha: 7, hd: 7, at: null });
const U = Object.assign({ tab: 'room', page: null, nat: null, me: null, seg: 'dip', cart: {}, sheet: null, setup: null, bt: newBt(), dp: { d: null, g: [] }, ws: null, sel: null, brush: 'f', peek: null, x: 0, view: 'tile', pk: null }, {});
/* 有河流板塊以前存的清單沒有「商人與野蠻人」，補上去當作有 */
const boxes = () => St.LS.get('boxes2') || (St.LS.get('boxes') || ['base', 'sf', 'tda']).concat('tb');

/* ---------- 小零件 ---------- */
const flag = id => `<i class="flag" style="--c:${NC[id] || NC.x}"></i>`;
const who = (s, id) => `<span class="who">${flag(id)}${esc(S.nm(s, id))}</span>`;
const btn = (a, v, t, c, dis) => `<button class="${c || 'bt'}" data-a="${a}"${v != null ? ` data-v="${esc(v)}"` : ''}${dis ? ' disabled' : ''}>${t}</button>`;
const CG = { wood: '木', brick: '磚', wool: '羊', grain: '麥', ore: '礦', cloth: '布', steel: '鋼', paper: '紙' };
const cg = (k, n) => n > 3 ? `<span class="cg g-${k}">${CG[k]}</span><b class="x">×${n}</b>` : `<span class="cg g-${k}">${CG[k]}</span>`.repeat(n);
const cost = c => `<span class="cost">${Object.keys(c).map(k => cg(k, c[k])).join('')}</span>`;
const stepper = (a, k, v, lo, hi, l, al = l) => `<div class="stp"><span>${l}</span><button data-a="${a}" data-v="${k}" data-d="-1" aria-label="${al}減 1"${v <= lo ? ' disabled' : ''}>−</button><b class="num">${v}</b><button data-a="${a}" data-v="${k}" data-d="1" aria-label="${al}加 1"${v >= hi ? ' disabled' : ''}>+</button></div>`;
const natbar = (s, on, a, skip, extra) => `<div class="chips" role="group">${map(s.order.filter(i => i !== skip), i => `<button class="nat${i === on ? ' on' : ''}" data-a="${a}" data-v="${i}" aria-pressed="${i === on}">${flag(i)}${esc(S.nm(s, i))}${extra ? extra(i) : ''}</button>`)}</div>`;
const stabName = v => v <= 0 ? '革命' : v <= 3 ? '動盪' : v >= 8 ? '團結' : '平穩';
const gauge = (v, goal) => `<div class="gauge s${v <= 3 ? 'bad' : v >= 8 ? 'good' : 'mid'}" role="img" aria-label="穩定 ${v}，目標 ${goal}">${Array.from({ length: 10 }, (_, i) => `<i${i < v ? ' class="on"' : ''}></i>`).join('')}<em style="left:${goal * 10}%"></em></div>`;
const cur = s => s.N[U.nat] ? U.nat : (s.step === 'C' ? S.seat(s) : s.order[0]);
const lock = () => St.readonly();
const act = (t, d) => { if (lock()) { toast('你目前只能看。請開局的人在分享選單用 email 把你加成編輯者。'); return null; } return St.push(t, d); };

/* ---------- 頁首 ---------- */
function yearMark(y) { const a = String(y); return `<div class="yr num" aria-label="${y} 年"><small>${a.slice(0, 2)}</small>${a.slice(2)}</div>`; }
/* 連線狀態那一條：按下去開房間面板 */
function linkBar() {
  if (lock()) return '<p class="link">你目前只能看。要一起操作，請開局的人在分享選單用 email 把你加成編輯者。</p>';
  if (!rooms()) { const t = { off: '只存在這台裝置', wait: '連線中斷，先存在這台裝置' }[St.link]; return t ? `<p class="link">${t}</p>` : ''; }
  if (!St.room) return btn('sheet', 'room', '只存在這台裝置。找朋友用手機一起玩', 'link');
  const n = St.net && St.net.on() ? St.net.peers.size + 1 : 0; return btn('sheet', 'room', n ? `房間 ${St.room}，${n > 1 ? `${n} 台裝置在線` : '目前只有你'}` : `房間 ${St.room}，正在連線。動作先存在這台裝置`, 'link' + (n ? '' : ' wait'));
}
function head(s) {
  const L = LENS[s.cfg.len], n = L.y.length, cut = [0, L.a[0], L.a[0] + L.a[1]].filter((_, k) => L.a[k]);
  return `<div class="bar">${yearMark(s.year)}<div class="ttl"><b>${AGES[s.age].n}</b><span>第 ${s.round} 回合，共 ${s.last} 回合</span></div><div class="tools">${btn('page', 'rules', '規則', 'tl')}${btn('sheet', 'menu', '戰局', 'tl')}</div></div>
  <ol class="scale" style="--n:${n}" aria-label="時間軸">${map(L.y, (y, i) => `<li class="${i + 1 < s.round ? 'past' : i + 1 === s.round ? 'now' : i + 1 > s.last ? 'cut' : ''}">${cut.includes(i) || i === n - 1 ? `<span class="num">${y}</span>` : ''}</li>`)}</ol>
  ${linkBar()}`;
}
const TABS = [['room', '戰情'], ['nat', '國家'], ['mkt', '市場'], ['war', '戰爭'], ['map', '地圖']];
const TI = { room: '<path d="M4 20V4M4 5h13l-3 4 3 4H4"/>', nat: '<path d="M3 20h18M5 20v-9M10 20v-9M14 20v-9M19 20v-9M3 10l9-6 9 6Z"/>', mkt: '<path d="M4 20V10M10 20V5M16 20v-8M21 20H2"/>', war: '<rect x="3" y="6" width="18" height="12"/><path d="M3 6l18 12M21 6 3 18"/>', map: '<path d="M12 3l7.500 4.300v9.400L12 21l-7.500-4.300V7.300Z"/><path d="M12 8v8M8 10l8 4M16 10l-8 4"/>' };
function nav(s) {
  const dot = { war: s.play || (s.wars.length && s.step === 'C'), nat: s.step === 'B', mkt: s.step === 'C' };
  return map(TABS, ([k, n]) => `<button data-a="tab" data-v="${k}" class="${U.tab === k ? 'on' : ''}"${U.tab === k ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${TI[k]}</svg>${n}${dot[k] ? '<i class="dot"></i>' : ''}</button>`);
}

/* ---------- 戰情（流程） ---------- */
const FLOW = ['A', 'B', 'C', 'D', 'E'];
const doing = t => `<p class="do"><b>桌上</b>${t}</p>`;
function room(s) {
  const st = s.step, flow = st === 'S' || st === 'Z' ? '' : `<ol class="flow">${map(FLOW, k => `<li class="${k === st ? 'on' : FLOW.indexOf(k) < FLOW.indexOf(st) ? 'past' : ''}">${STEPS[k].n}</li>`)}</ol>`;
  const body = { S: stepS, A: stepA, B: stepB, C: stepC, D: stepD, E: stepE, Z: stepZ }[st](s);
  return flow + body + (st === 'Z' || st === 'S' ? '' : tension(s) + board(s)) + (st === 'S' ? '' : chron(s, st === 'Z' ? 999 : 5));
}
function goBar(s) {
  if (s.step === 'Z') return '';
  const nx = { S: `擺好了，進入 ${s.year} 年`, A: '牌拿好了，召開內閣', B: '內閣散會，開始行動', C: s.turn < s.order.length - 1 ? `換${esc(S.nm(s, S.seat(s, s.turn + 1)))}` : '行動結束，進入外交', D: '外交結束，結算', E: s.round >= s.last ? '翻開最後結果' : `進入 ${LENS[s.cfg.len].y[s.round]} 年` }[s.step];
  return `${btn('undo', null, '復原', 'tx', lock())}${btn('next', null, nx, 'go', lock())}`;
}
function stepS(s) {
  const L = LENS[s.cfg.len], blitz = s.cfg.len === 'blitz';
  return `<h1>佈置棋盤</h1><p>照著擺完就能開始。每一步都不用一次讀懂，時代到了網站會提醒。</p>
  <ol class="todo"><li>到「地圖」看這局的板塊，一個人逐排唸，其他人擺。${btn('tab', 'map', '看地圖', 'bt sm')}</li>
  ${S.hasRiver(s) && S.mapOf(s) ? '<li>地圖上的藍線是河。河流板塊整片放上去，其他的河用藍紙條標。清單在「地圖」最下面。</li>' : ''}
  <li>每國照下面放好棋子，城鎮之間至少隔兩段路。</li>
  <li>每人拿${blitz ? '五種原料各 2 張、£6' : '五種原料各 1 張、£3'}。</li>
  <li>地圖上畫了小兵的格子，放同樣數量的野蠻人。</li>
  ${blitz ? '<li>三條發展翻頁表都翻到 2 級。</li>' : ''}${s.cfg.amb ? '<li>輪流到「國家」頁最下面，偷看自己的兩個祕密野心，留一個。</li>' : ''}</ol>
  <div class="tbl">${map(S.natList(s), n => `<div class="rw col"><div>${who(s, n.id)}${n.who ? `<small>${esc(n.who)}</small>` : ''}<small>${TRAITS[n.trait].n}：${TRAITS[n.trait].d}</small></div>
   <div class="kit">${map([`城市 ${n.city}`, `村莊 ${n.town}`, `道路 ${(blitz ? 6 : 3) + (TRAITS[n.trait].rail || 0)}`, n.ship ? `船 ${n.ship}` : '', ...(blitz ? (n.army > 6 ? ['3 級騎士 1', '2 級騎士 1', '1 級騎士 2'] : ['2 級騎士 2', '1 級騎士 2']).concat('巨龍 1') : ['2 級騎士 1', `1 級騎士 ${n.army - 2}`])].filter(Boolean), k => `<span class="tk">${k}</span>`)}</div></div>`)}</div>
  <p class="hint">${L.grace ? `前 ${L.grace} 回合是和平期，不能發動外交博弈。` : '這局沒有和平期，第一回合就可以翻臉。'}</p>`;
}
function stepA(s) {
  const e = by(EVENTS, s.ev.id), f = e.fx, cnt = {}; s.dice.forEach(d => { const n = d[0] + d[1]; cnt[n] = (cnt[n] || 0) + 1; });
  const L = LENS[s.cfg.len].a, first = s.round === 1 || S.ageOf(s.cfg.len, s.round - 1) !== s.age;
  let ask = '';
  if (f.bid) ask = s.ev.win ? `<p class="ok">${who(s, s.ev.win)}得標。</p>` : `<p class="hint">得標：${f.bid}。誰得標了？</p>${natbar(s, null, 'evwin')}`;
  if (f.fail) ask = `<p class="hint">誰付不出來？</p>${natbar(s, null, 'evfail', null, i => s.ev.fail.includes(i) ? ' -1' : '')}`;
  if (s.ev.who) ask = `<p class="hint">這次是${who(s, s.ev.who)}。</p>`;
  if (e.id === 'flood' && S.hasRiver(s) && S.mapOf(s)) { const m = S.mapOf(s), l = [...new Set(m.rv.map(v => v.p.filter(k => m.c[k].t !== 's').pop()))].filter(k => m.c[k].n); if (l.length) ask = `<p class="hint">最下游的格子：${l.map(k => esc(S.where(s, k))).join('、')}。</p>`; }
  return `<article class="news"><h1>${e.n}</h1><p class="lead">${e.s}</p>${doing(e.do)}${ask}</article>
  <section><h2>這回合的產出</h2><div class="dice">${map(Object.keys(cnt).map(Number).filter(n => n !== 7), n => `<div><svg viewBox="-22 -22 44 44" width="58" height="58" aria-label="${n}">${S.token(n, 20)}</svg>${cnt[n] > 1 ? `<b class="num">×${cnt[n]}</b>` : ''}</div>`)}</div>
  ${doing('唸出號碼，大家同時拿牌。省城拿 1 張，工業城拿 2 張。有敵軍踩著的格子不產出。')}
  ${s.riot ? `<p class="warn"><b>擲出 7，罷工潮。</b>${who(s, s.riot)}目前最不穩，由其他人把強盜放到它的一塊地上。</p>` : ''}</section>
  ${first ? `<section class="era"><h2>${AGES[s.age].n}開始</h2><p>從現在起可以用：</p><ul>${map(AGES[s.age].un, x => `<li>${x}</li>`)}</ul></section>` : ''}`;
}
function stepB(s) {
  const n = s.N[cur(s)];
  return `<h1>內閣會議</h1><p>每國選一項國策，再做最多 3 件內閣事務。大家可以同時進行。</p>${natbar(s, n.id, 'nat', null, i => s.N[i].fc || s.N[i].cab ? '<span class="tick">✓</span>' : '')}${cabinet(s, n)}`;
}
function cabinet(s, n) {
  const d = S.drift(s, n), f = n.fc && by(FOCUS, n.fc), dis = lock(), c = b => S.cabCost(n, b), ok = b => !dis && n.cab < 3 && n.pp >= c(b), pts = b => c(b) ? `<em>${c(b)} 點</em>` : '<em>免費</em>';
  const r = n.res && n.res.r === s.round ? `<p class="${n.res.ok ? 'ok' : 'warn'}">「${n.res.n}」${n.res.ok ? '成功' : n.res.bad ? '失敗，還引發街頭衝突，穩定 −1' : '失敗'}。成功率 ${n.res.ch}%，擲出 ${n.res.roll}。${n.res.spy && n.res.ok && n.res.n === '竊取物資' ? `從${esc(S.nm(s, n.res.to))}手上隨機抽 1 張牌。` : !n.res.ok && !n.res.spy ? '下次再推同一條，成功率 +15%。' : ''}</p>` : '';
  return `<section class="cab"><div class="stab"><div><b class="big num">${n.stab}</b><span>穩定度，局勢${stabName(n.stab)}</span></div>${gauge(n.stab, d.goal)}<p class="hint">${d.v ? `正往目標 ${d.goal} 走，這回合結算時 ${sg(d.v)}。` : `已經在目標 ${d.goal}。`}${d.l.slice(1).some(x => x[1]) ? '原因：' + d.l.slice(1).filter(x => x[1]).map(x => `${x[0]} ${sg(x[1])}`).join('、') + '。' : ''}</p></div>
  <div class="fcs">${f ? `<div><b>${f.n}</b><small>${f.now || ''}${f.now && f.d ? '。' : ''}${f.d || ''}</small></div><div class="r">還要 ${n.fl} 回合${n.fl > 1 ? btn('rush', n.id, '加速，1 點', 'bt sm', dis || n.pp < 1) : ''}${btn('sheet', 'focus', '換一項', 'bt sm', dis)}</div>` : `<div><b>還沒選國策</b><small>國策不用花點數，不選就浪費了。</small></div>${btn('sheet', 'focus', '選國策', 'go sm', dis)}`}</div>
  <h3>內閣事務<span class="pp">政治點 <b class="num">${n.pp}</b></span></h3>${r}
  <div class="acts">${btn('sheet', 'laws', `推動立法${pts(3)}<small>改一條法律，成功率看議會</small>`, 'ac', !ok(3))}
  ${btn('cab', 'feed', `發放民生物資${pts(0)}<small>桌上付 1 布 1 小麥，穩定 +1</small>`, 'ac', !ok(0))}
  ${btn('sheet', 'prop', `政治宣傳${pts(1)}<small>一個集團的好感 +3，之後每回合退 1</small>`, 'ac', !ok(1))}
  ${btn('cab', 'supp', `警察清場${pts(1)}<small>穩定 +1，工會和知識分子記恨</small>`, 'ac', !ok(1))}
  ${btn('cab', 'envoy', `修復關係${pts(1)}<small>惡名 −2</small>`, 'ac', !ok(1) || !n.inf)}
  ${btn('sheet', 'spy', `間諜行動${pts(2)}<small>煽動對手民眾，或偷 1 張牌</small>`, 'ac', !ok(2))}</div></section>`;
}
function census(s, n) {
  const cap = AGES[s.age].cap, dis = lock();
  return `<div class="cnts${dis ? ' off' : ''}">${stepper('cnt', n.id + '.town', n.town, 0, 12, '省城')}${stepper('cnt', n.id + '.city', n.city, 0, 8, '工業城')}${stepper('cnt', n.id + '.army', n.army, 0, 40, '軍力')}${stepper('cnt', n.id + '.ship', n.ship, 0, 20, '航線加艦隊')}${map(TRACKS, t => stepper('cnt', n.id + '.' + t.id, n[t.id], 0, cap, t.n))}</div>`;
}
function stepC(s) {
  const n = s.N[S.seat(s)], e = s.ev.id, tips = [];
  if (['rail', 'migr', 'navy', 'elec', 'exile', 'arms'].includes(e)) tips.push(by(EVENTS, e).do);
  if (e === 'oil') tips.push('裝甲師和空軍每次行動多付 £1。'); if (e === 'cold') tips.push('所有攻擊 −1，部隊最多走 1 格。');
  const f = S.fx(s, n); if (f.supply) tips.push(`前 ${f.supply} 支部隊行動不用付小麥。`);
  return `<h1 class="turn">${flag(n.id)}輪到${esc(n.name)}</h1><p>交易、蓋東西、調兵、進攻，順序隨意。做完把下面的數字調對，再換下一國。</p>
  <p class="hint">這回合的順序：${s.order.map((_, k) => esc(S.nm(s, S.seat(s, k)))).join('、')}。</p>
  ${tips.length ? `<p class="hint">這回合：${tips.join('')}</p>` : ''}
  <div class="acts two">${btn('go', 'mkt', '上市場<small>買賣原料和商品</small>', 'ac')}${btn('go', 'bat', '進攻<small>試算勝率，然後開打</small>', 'ac')}</div>
  <section><h2>${esc(n.name)}的造價</h2>${costList(s, n)}</section>
  <section><h2>盤點${esc(n.name)}</h2><p class="hint">軍力是所有部隊級數的總和，裝甲師算 3。</p>${census(s, n)}</section>`;
}
function costList(s, n) { return `<div class="costs">${map(S.costs(s, n), c => `<div class="${c.lock ? 'dim' : ''}"><span>${c.n}${c.cut ? '<i class="off">折扣</i>' : ''}${c.note.length ? `<small>${c.note.join(';')}</small>` : ''}</span>${cost(c.c)}</div>`)}</div>`; }
function stepD(s) { return `<h1>外交</h1><p>可以發動外交博弈、簽約、撕約，或談和。沒人想動就直接結算。</p>${dip(s)}`; }
function stepE(s) {
  const L = s.led;
  return `<h1>${s.year} 年結算</h1>${doing('照下面拿錢拿牌，然後檢查：原料手牌超過 10 張的丟到剩 10 張；被包圍的部隊損失 1 級；有沒有城鎮被攻下。')}
  ${s.ww && s.ww.r === s.round && !s.over ? wwBanner(s) : ''}${s.due.length ? `<div class="warn">${map(s.due, x => `<p>${esc(x)}</p>`)}</div>` : ''}
  <div class="tbl">${map(S.natList(s), n => { const r = L.rows[n.id], f = r.focus && by(FOCUS, r.focus); return `<div class="rw led"><div>${who(s, n.id)}<b class="pay num">£${r.gold}</b>${map(r.take, t => `<span class="tk">${t}</span>`)}</div>
   ${f ? `<p class="ok">完成「${f.n}」。${f.now ? f.now + '。' : ''}${f.d ? '從現在起，' + f.d + '。' : ''}</p>` : ''}${map(r.now.filter(x => !f || x !== f.now), x => `<p class="ok">${x}。</p>`)}
   ${r.rev ? `<p class="warn">爆發革命，改行${r.rev}。拿掉軍力 2，強盜移到首都旁。</p>` : ''}
   <small>穩定 ${r.from} 變 ${n.stab}${r.goal !== n.stab ? `，目標 ${r.goal}` : ''}${map(r.sx, x => `,${esc(x[0])} ${x[1]}`)}。政治點 +${r.pp}。稅收：${r.gl.map(x => `${x[0]} ${sg(x[1])}`).join('、')}。</small></div>`; })}</div>
  ${L.cong ? `<section class="era"><h2>列強大會</h2><ul>${map(L.cong, ([t, w]) => `<li>${t}：${w.length ? map(w, i => who(s, i)) + ' +1 分' : '從缺'}</li>`)}</ul></section>` : ''}
  <section><h2>鐵路大王是誰？</h2><p class="hint">最長的連續鐵路，至少 5 段，2 分。平手時頭銜留在原主。</p>${natbar(s, s.title.rail, 'rail')}</section>`;
}
function wwBanner(s) {
  const w = s.wars.find(x => x.id === 'ww'), nmz = k => w[k].map(i => esc(S.nm(s, i))).join('、');
  return `<section class="era"><h2>世界大戰爆發</h2><p>${nmz('a')}一邊，${nmz('d')}一邊。陣營還能談，談好到「戰爭」換邊。再打 ${s.last - s.round} 回合就終局，平均戰爭支持度較高的陣營每國 +3 分。</p></section>`;
}
function stepZ(s) {
  const R = S.natList(s).map(n => ({ n, p: S.vp(s, n, true) })).sort((a, b) => b.p.v - a.p.v), top = R[0].p.v, win = R.filter(r => r.p.v === top);
  return `<h1>${win.map(r => esc(r.n.name)).join('、')}主宰了 1945</h1><p>${win.length > 1 ? '同分，共享霸權。' : `領先第二名 ${top - (R[1] ? R[1].p.v : 0)} 分。`}${s.ww && s.ww.win ? `世界大戰由${s.ww.win.map(i => esc(S.nm(s, i))).join('、')}陣營勝出。` : ''}</p>
  <div class="tbl">${map(R, ({ n, p }) => `<div class="rw fin"><div>${who(s, n.id)}<b class="pay num">${p.v}</b></div><small>${p.l.map(x => `${x[0]} ${sg(x[1])}`).join('、')}</small>
   ${s.cfg.amb && n.pick != null ? `<small>祕密野心：${by(AMBS, n.amb[n.pick]).n}，${by(AMBS, n.amb[n.pick]).d}。${by(AMBS, n.amb[n.pick]).auto ? (S.ambOk(s, n) ? '達成。' : '沒達成。') : btn('ambok', n.id, n.ambOk ? '已達成' : '有達成就按這裡', 'bt sm')}</small>` : ''}</div>`)}</div>
  <p class="hint">鐵路大王或盤點數字不對，還可以在「國家」頁修正，分數會跟著變。</p>
  <section><h2>每回合的分數</h2>${chart(s)}</section><div class="acts two">${btn('home', null, '回首頁，再開一局', 'ac')}${btn('copy', 'dump', '複製這局的存檔碼', 'ac')}</div>`;
}
function tension(s) {
  const t = s.tens; return `<section class="tens"><h2>世界緊張度<b class="num">${t}</b></h2><div class="meter" role="img" aria-label="世界緊張度 ${t}，滿 100 爆發世界大戰"><i style="width:${t}%"></i></div><p class="hint">${s.ww ? `世界大戰進行中，${s.last} 回合後終局。`.replace(`${s.last} 回合後`, s.round >= s.last ? '這回合就' : `再 ${s.last - s.round} 回合就`) : t >= 80 ? '再一次危機就可能滿 100，爆發世界大戰。' : '滿 100 就爆發世界大戰，再打 2 回合終局。'}</p></section>`;
}
function board(s) {
  const R = S.natList(s).map(n => ({ n, v: S.vp(s, n).v })).sort((a, b) => b.v - a.v);
  return `<section><h2>列強現況</h2><table class="brd"><thead><tr><th>國家</th><th>分數</th><th>穩定</th><th>軍力</th><th>惡名</th></tr></thead><tbody>${map(R, ({ n, v }) => `<tr data-a="see" data-v="${n.id}"><td>${who(s, n.id)}${map(Object.entries(s.title).filter(x => x[1] === n.id), x => `<small>${{ rail: '鐵路大王', army: '陸軍第一', sea: '海上霸主' }[x[0]]}</small>`)}</td><td class="num big">${v}</td><td class="num ${n.stab <= 3 ? 'neg' : ''}">${n.stab}</td><td class="num">${n.army}</td><td class="num ${n.inf >= 5 ? 'neg' : ''}">${n.inf}</td></tr>`)}</tbody></table></section>`;
}
const KEY = x => ['war', 'era', 'dip', 'bad', 'news', 'spy'].includes(x.k) || (x.k === 'gold' && /大王|大會|得標|都市|開局/.test(x.t));
const chronRow = x => `<li class="k-${x.k}"><span class="num">${x.y}</span><p>${esc(x.t)}</p></li>`;
function chron(s, k) {
  if (k <= 99) { const l = s.log.filter(x => x.k !== 'gold' || KEY(x)).slice(-k).reverse(); return l.length ? `<section class="chron"><h2>最近大事</h2><ol>${map(l, chronRow)}</ol></section>` : ''; }
  return `<section class="chron"><h2>這局的世界史</h2><ol>${map(s.log.filter(KEY), chronRow)}</ol><details class="fold" data-k="log"><summary>法律、國策和買賣紀錄</summary><ol>${map(s.log.filter(x => !KEY(x)), chronRow)}</ol></details></section>`;
}
/* 分數走勢 */
function chart(s) {
  const L = S.natList(s).filter(n => n.hist.length), n = Math.max(0, ...L.map(x => x.hist.length)); if (n < 2) return '';
  const fin = L.map(x => ({ id: x.id, name: x.name, h: x.hist })), hi = Math.max(5, ...fin.flatMap(x => x.h)), W = 340, H = 190, x = i => 26 + i / (n - 1) * 236, y = v => 160 - v / hi * 142, step = hi > 20 ? 10 : 5;
  const ends = fin.map(f => ({ f, y: y(f.h[f.h.length - 1]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  const yrs = LENS[s.cfg.len].y; let g = ''; for (let v = 0; v <= hi; v += step) g += `<path d="M26 ${y(v)}H262" stroke="var(--line)"/><text x="21" y="${y(v) + 4}" text-anchor="end" class="num">${v}</text>`;
  return `<figure class="cht"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="各國每回合分數">${g}<text x="26" y="180" class="num">${yrs[0]}</text><text x="262" y="180" text-anchor="end" class="num">${yrs[n - 1]}</text>${map(fin, f => `<path d="M${f.h.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" fill="none" stroke="${S.LINE[f.id]}" stroke-width="2.500" stroke-linejoin="round"/><circle cx="${x(f.h.length - 1)}" cy="${y(f.h[f.h.length - 1])}" r="4.500" fill="${S.LINE[f.id]}" stroke="var(--bg)" stroke-width="2"/>`)}${map(ends, e => `<text x="274" y="${e.y + 5}" class="lb">${esc(e.f.name)} ${e.f.h[e.f.h.length - 1]}</text>`)}</svg>
  <details data-k="cht"><summary>看數字</summary><div class="scroll"><table class="brd"><thead><tr><th class="name">國家</th>${map(yrs.slice(0, n), v => `<th>${v}</th>`)}</tr></thead><tbody>${map(fin, f => `<tr><td class="name">${esc(f.name)}</td>${map(f.h, v => `<td class="num">${v}</td>`)}</tr>`)}</tbody></table></div></details></figure>`;
}

/* ---------- 國家 ---------- */
function nation(s) {
  const n = s.N[cur(s)], f = S.fx(s, n), v = S.vp(s, n, s.over), d = S.drift(s, n), cl = S.clout(s, n), dis = lock(), tx = S.taxOf(s, n);
  const A = s.cfg.amb ? amb(s, n) : '';
  return `${natbar(s, n.id, 'nat')}<h1 class="turn">${flag(n.id)}${esc(n.name)}</h1><p class="hint">${TRAITS[n.trait].n}：${TRAITS[n.trait].d}</p>
  <div class="kpi"><div><b class="num">${v.v}</b>分數</div><div><b class="num">£${S.gdp(s, n)}</b>GDP（百萬）</div><div><b class="num">${n.pp}</b>政治點</div><div><b class="num${n.inf >= 5 ? ' neg' : ''}">${n.inf}</b>惡名</div></div>
  <p class="hint">分數來源：${v.l.map(x => `${x[0]} ${sg(x[1])}`).join('、') || '還沒有'}。下次結算稅收 £${tx.v}。</p>
  ${cabinet(s, n)}
  <section><h2>議會</h2>${S.parliament(cl)}<div class="igs">${map(S.IGO, k => { const m = S.mood(s, n, k); return `<div><i style="--c:${S.IGC[k]}"></i><span>${by(IGS, k).n}</span><b class="num">${Math.round(cl[k] * 100)}%</b><em class="${m < 0 ? 'neg' : m > 0 ? 'pos' : ''}">${m >= 4 ? '支持' : m > 0 ? '友善' : m === 0 ? '觀望' : m > -4 ? '不滿' : '憤怒'} ${sg(m)}</em></div>`; })}</div></section>
  <section><h2>現行法律</h2><div class="laws">${map(CATS, c => { const L = LAWS[c.id][n.laws[c.id]]; return `<button data-a="law" data-v="${c.id}"><span>${c.n}</span><b>${L.n}${L.old && s.age ? '<i class="off">過時</i>' : ''}</b><small>${L.d}</small></button>`; })}</div></section>
  <section><h2>國策</h2>${tree(s, n)}</section>
  <section><h2>盤點</h2><p class="hint">棋盤是真的，網站是抄本。數字不對就在這裡改。</p>${census(s, n)}<details class="fix" data-k="fix"><summary>手動修正其他數字</summary><div class="cnts">${stepper('adj', n.id + '.stab', n.stab, 0, 10, '穩定')}${stepper('adj', n.id + '.pp', n.pp, 0, 10, '政治點')}${stepper('adj', n.id + '.inf', n.inf, 0, 20, '惡名')}${stepper('adj', n.id + '.vx', n.vx, -20, 40, '威望分')}</div></details></section>
  <section><h2>造價</h2>${costList(s, n)}</section>
  <section><h2>生效中的加成</h2><ul class="spr">${map(spirits(s, n, f), x => `<li><b>${x[0]}</b>${x[1]}</li>`)}</ul></section>${A}`;
}
function spirits(s, n, f) {
  const l = []; n.done.forEach(id => { const c = by(FOCUS, id); if (c.d) l.push([c.n, c.d]); });
  TRACKS.forEach(t => { for (let i = 1; i <= n[t.id]; i++) l.push([`${t.n} ${i} 級`, t.d[i]]); });
  s.pacts.filter(p => p.a === n.id || p.b === n.id).forEach(p => l.push([PACTS[p.k].n, `和${esc(S.nm(s, p.a === n.id ? p.b : p.a))}，還有 ${p.r} 回合`]));
  s.trib.forEach(t => { if (t.from === n.id || t.to === n.id) l.push(['不平等條約', `${t.from === n.id ? '每回合少收 £2' : '每回合多收 £2'}，還有 ${t.r} 回合`]); });
  if (n.canal) l.push(['運河', `每回合稅收 +£${n.canal}`]); if (n.stab >= 8) l.push(['國家團結', '稅收 +£1，立法成功率 +10%']); if (n.stab <= 3) l.push(['社會動盪', '稅收 −£1，所有戰鬥 −1']);
  return l.length ? l : [['還沒有', '完成國策或升國力之後會出現在這裡。']];
}
function tree(s, n) {
  return `<div class="tree">${map(Object.keys(BRANCH), b => `<div><h3>${BRANCH[b]}</h3>${map(FOCUS.filter(f => f.b === b), f => { const w = S.focusWhy(s, n, f), st = n.done.includes(f.id) ? 'done' : n.fc === f.id ? 'now' : w ? 'no' : 'can'; return `<button class="f ${st}${f.req ? ' ln' : ''}" data-a="fc" data-v="${f.id}"${st === 'can' && !lock() ? '' : ' disabled'}><b>${f.n}</b><small>${f.now || ''}${f.now && f.d ? '。' : ''}${f.d || ''}</small><em>${st === 'done' ? '已完成' : st === 'now' ? `進行中，還要 ${n.fl} 回合` : w || `${f.t} 回合`}</em></button>`; })}</div>`)}</div>`;
}
function amb(s, n) {
  const show = U.peek === n.id;
  return `<section class="amb"><h2>祕密野心</h2>${n.pick != null && !show ? `<p>${esc(n.name)}已經選好了。</p>` : ''}${show ? `<p class="hint">達成 +3 分，終局才公布。${n.pick == null ? '選一個留下。' : ''}</p><div class="acts">${map(n.amb, (id, i) => { const a = by(AMBS, id); return btn('amb', i, `${a.n}${n.pick === i ? '<em>已選</em>' : ''}<small>${a.d}</small>`, 'ac' + (n.pick === i ? ' on' : ''), lock()); })}</div>${btn('peek', '', '蓋起來', 'go')}` : btn('peek', n.id, `只有${esc(n.name)}的人在看，翻開`, 'bt')}</section>`;
}

/* ---------- 市場 ---------- */
function market(s) {
  const n = s.N[cur(s)], f = S.fx(s, n), dis = lock(); let sum = 0;
  const rows = map(GOODS, g => { const q = U.cart[g.id] || 0, k = q ? S.quote(s, n, g.id, q) : null, p = S.price(s, g.id), h = s.mk[g.id].h, last = h.length > 1 ? h[h.length - 1] : g.base, dirn = n.tr[g.id]; if (k) sum += k.sum;
    return `<div class="gd${q ? ' has' : ''}"><span class="cg g-${g.id}">${CG[g.id]}</span><div class="nm"><b>${g.n}</b><small>${g.card ? g.card : ''}${dirn ? (dirn === 'b' ? '本回合已買' : '本回合已賣') : ''}</small></div>${S.spark(h.concat(h.length && h[h.length - 1] !== p ? [p] : []))}<b class="pr num">£${p}</b><div class="qt"><button data-a="cart" data-v="${g.id}" data-d="-1" aria-label="賣${g.n}"${dis || f.nosell || dirn === 'b' && q <= 0 ? ' disabled' : ''}>賣</button><output class="num ${q > 0 ? 'buy' : q < 0 ? 'sell' : ''}">${q ? Math.abs(q) : ''}</output><button data-a="cart" data-v="${g.id}" data-d="1" aria-label="買${g.n}"${dis || dirn === 's' && q >= 0 ? ' disabled' : ''}>買</button></div>${k ? `<p class="sub">${q > 0 ? '買' : '賣'} ${Math.abs(q)} 張：${k.each.map(x => '£' + x).join('、')}</p>` : ''}</div>`; });
  const any = Object.values(U.cart).some(Boolean), lt = n.lt && n.lt.r === s.round ? n.lt : null;
  const P = n.ports;
  return `<h1>世界市場</h1>${natbar(s, n.id, 'nat')}${lt && !any ? `<p class="ok">上一筆：${lt.sell.length ? '交出' + lt.sell.join('、') + '。' : ''}${lt.buy.length ? '拿走' + lt.buy.join('、') + '。' : ''}${lt.sum < 0 ? '付' : '收'} £${Math.abs(lt.sum)}。</p>` : ''}
  <div class="gds">${rows}</div>
  <div class="pay-bar"><div>${any ? (sum < 0 ? `付 <b class="num">£${-sum}</b>` : `收 <b class="num">£${sum}</b>`) : '按「買」或「賣」選張數'}</div>${any ? btn('clear', null, '清空', 'tx') : ''}${btn('deal', null, '成交', 'go', dis || !any)}</div>
  <section><h2>${esc(n.name)}的港口</h2><p class="hint">${f.port ? '目前一律算有通用港。' : '沒有港口，賣貨每張比牌價少 £1。'}有專用港，那種貨每張多賣 £1。${S.hasRiver(s) ? '城鎮貼著通海的河，也算有通用港。' : ''}</p><div class="chips">${map(['any', 'wood', 'brick', 'wool', 'grain', 'ore'], k => `<button class="nat${P[k] ? ' on' : ''}" data-a="port" data-v="${k}" aria-pressed="${!!P[k]}"${dis ? ' disabled' : ''}>${k === 'any' ? '通用港' : G[k].n + '港'}</button>`)}</div></section>
  <p class="hint">${s.wars.length ? '戰爭正在推高礦石和小麥的需求。' : '牌價每回合會往基準回穩，世界大事和時代會再推它一把。'}</p>`;
}

/* ---------- 戰爭 ---------- */
function war(s) {
  const segs = [['dip', '外交'], ['bat', '戰鬥'], ['pact', '條約']];
  return `<div class="seg" role="tablist">${map(segs, ([k, t]) => `<button role="tab" aria-selected="${U.seg === k}" data-a="seg" data-v="${k}" class="${U.seg === k ? 'on' : ''}">${t}</button>`)}</div>${U.seg === 'dip' ? dip(s) : U.seg === 'bat' ? battle(s) : pacts(s)}`;
}
function dip(s) { return (s.play ? play(s) : '') + map(s.wars, w => warCard(s, w)) + (s.play || s.ww ? '' : newPlay(s)) + (s.step === 'D' && U.tab === 'room' ? `<details class="fold" data-k="pact"><summary>條約</summary>${pacts(s)}</details>` : ''); }
const goalTxt = (s, g) => `<li>${who(s, g.by)}要${esc(S.nm(s, g.to))}：<b>${by(GOALS, g.g).n}</b><small>${by(GOALS, g.g).t}</small></li>`;
function newPlay(s) {
  const n = s.N[cur(s)], L = LENS[s.cfg.len], dis = lock(), foe = S.natList(s).filter(x => x !== n && !S.enemies(s, n.id, x.id)), t = s.N[U.dp.d] && U.dp.d !== n.id ? s.N[U.dp.d] : null;
  const lp = s.lastPlay, res = lp ? { war: '兩邊都不退，戰爭開始。', dback: `${esc(S.nm(s, lp.D))}退讓，交出第一個要求。`, aback: `${esc(S.nm(s, lp.A))}收手，什麼都沒拿到。`, both: '兩邊都退讓，虛驚一場。' }[lp.k] : '';
  if (s.round <= L.grace) return `<section class="card"><h2>和平期</h2><p>第 ${L.grace + 1} 回合起才能發動外交博弈。現在可以先簽條約、修鐵路、練兵。</p></section>`;
  const free = t && t.inf >= 5, inf = free ? 0 : U.dp.g.reduce((x, g) => x + by(GOALS, g).inf, 0), pay = Math.max(0, U.dp.g.length - (free ? 1 : 0)), sur = S.fx(s, n).surprise;
  return `${res ? `<p class="ok">${res}</p>` : ''}${s.due.length && s.step !== 'E' ? `<div class="warn">${map(s.due, x => `<p>${esc(x)}</p>`)}</div>` : ''}<section class="card"><h2>發動外交博弈</h2><p class="lab">誰發動</p>${natbar(s, n.id, 'nat')}<p class="lab">對象</p><div class="chips">${map(foe, x => `<button class="nat${t === x ? ' on' : ''}" data-a="dpd" data-v="${x.id}">${flag(x.id)}${esc(x.name)}${x.inf >= 5 ? '<small>惡名昭彰</small>' : ''}</button>`)}</div>
  <p class="lab">要求什麼（最多 2 個）</p><div class="acts">${map(GOALS.filter(g => g.id !== 'free'), g => btn('dpg', g.id, `${g.n}<em>惡名 ${g.inf}</em><small>${g.t}</small>`, 'ac' + (U.dp.g.includes(g.id) ? ' on' : ''), dis || (!U.dp.g.includes(g.id) && U.dp.g.length >= 2)))}</div>
  <p class="hint">${t && U.dp.g.length ? `付 ${pay} 政治點（${esc(n.name)}有 ${n.pp} 點），惡名 +${inf}。${free ? '對方惡名昭彰，第一個要求免費，也不累積惡名。' : ''}` : '選好對象和要求。'}</p>${btn('dpgo', null, t ? `對${esc(t.name)}發動` : '發動', 'go', dis || !t || !U.dp.g.length || n.pp < pay)}${sur && t && U.dp.g.length ? btn('dpwar', null, '不宣而戰，惡名多 +2', 'bt', dis) : ''}</section>`;
}
function play(s) {
  const p = s.play, A = p.a[0], D = p.d[0], dis = lock(), rest = s.order.filter(i => i !== A && i !== D), cg0 = p.goals.find(g => g.by === D), left = Math.max(0, Math.ceil((p.end - Date.now()) / 1000));
  const pk = (w, id, v) => `<div class="rw"><div>${who(s, id)}</div>${v ? '<b>已決定</b>' + btn('pick0', w, '重選', 'tx', dis) : `<div class="r">${btn('pick', w + ',war', '開戰', 'bt sm', dis)}${btn('pick', w + ',back', '退讓', 'bt sm', dis)}</div>`}</div>`;
  return `<section class="card hot"><h2>${esc(S.nm(s, A))}對${esc(S.nm(s, D))}的外交博弈</h2><ul class="gl">${map(p.goals, g => goalTxt(s, g))}</ul>
  <h3>一、${esc(S.nm(s, D))}提出反制要求</h3><div class="chips">${map(GOALS.filter(g => ['free', 'gold', 'humil', 'disarm', 'town'].includes(g.id)), g => `<button class="nat${cg0 && cg0.g === g.id ? ' on' : ''}" data-a="ctr" data-v="${g.id}"${dis ? ' disabled' : ''}>${g.n}</button>`)}</div>
  ${rest.length ? `<h3>二、斡旋<span class="pp" id="clock" data-end="${p.end}">${left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '時間到'}</span></h3><p class="hint">其他國家選邊，任何人都能開價收買。</p><div class="tbl">${map(rest, i => `<div class="rw"><div>${who(s, i)}${S.fx(s, s.N[i]).surprise ? '' : ''}${s.N[i].done.includes('x4') ? '<small>武裝中立</small>' : ''}</div><div class="tri">${map([['a', '挺' + S.nm(s, A)], ['', '中立'], ['d', '挺' + S.nm(s, D)]], ([v, t]) => `<button data-a="side" data-v="${i},${v}" class="${(p.side[i] || '') === v ? 'on' : ''}"${dis ? ' disabled' : ''}>${esc(t)}</button>`)}</div></div>`)}</div>` : ''}
  <h3>${rest.length ? '三' : '二'}、最後通牒</h3><p class="hint">兩國各拿 1 段路，手放桌下。握著路是開戰，空手是退讓，數到三一起打開。也可以各自在這裡祕密按。</p><div class="tbl">${pk('a', A, p.pa)}${pk('d', D, p.pd)}</div>${btn('fin', null, '揭曉', 'go', dis || !p.pa || !p.pd)}</section>`;
}
function warCard(s, w) {
  const dis = lock(), ww = w.id === 'ww', side = k => map(w[k], i => `<div class="ws"><span>${who(s, i)}</span><div class="meter"><i style="width:${Math.min(100, w.ws[i] * 10)}%"></i></div><b class="num ${w.ws[i] <= 2 ? 'neg' : ''}">${w.ws[i]}</b></div>`);
  const occ = s.occ.filter(o => S.sideOf(w, o.by) && S.sideOf(w, o.from)), ca = w.a.every(i => w.ws[i] <= 0), cd = w.d.every(i => w.ws[i] <= 0), all = [...w.a, ...w.d], rest = s.order.filter(i => !all.includes(i));
  return `<section class="card hot"><h2>${ww ? '世界大戰' : `${esc(S.nm(s, w.a[0]))}對${esc(S.nm(s, w.d[0]))}的戰爭`}</h2><p class="hint">戰爭支持度${ww ? '。終局時平均較高的陣營，每國 +3 分。' : '，歸 0 就要投降。'}</p><div class="sides"><div><h3>${ww ? '第一陣營' : '攻方'}</h3>${side('a')}</div><div><h3>${ww ? '第二陣營' : '守方'}</h3>${side('d')}</div></div>
  ${ww && s.order.length > 2 ? `<p class="lab">陣營不對？點一下換邊</p>${natbar(s, null, 'bloc')}` : ''}${w.goals.length ? `<ul class="gl">${map(w.goals, g => goalTxt(s, g))}</ul>` : ''}
  ${ca || cd ? `<p class="warn">${ca && cd ? '雙方都撐不下去了。' : `${ca ? '攻' : '守'}方支持度歸 0，必須投降。`}</p>` : ''}
  ${occ.length ? `<ul class="gl">${map(occ, o => `<li>${who(s, o.by)}佔著${esc(S.nm(s, o.from))}的${o.cap ? '首都' : o.k === 'city' ? '工業城' : '省城'}${esc(S.where(s, o.at))} ${btn('freed', o.id, '被收復了', 'bt sm', dis)}</li>`)}</ul>` : ''}
  <div class="r wrap">${btn('go', 'bat', '進攻', 'bt sm')}${btn('take', w.id, '登記攻下城鎮', 'bt sm', dis)}${!ww && rest.length ? btn('join', w.id, '有人參戰', 'bt sm', dis) : ''}${ww ? '' : btn('endw', w.id, '結束戰爭', 'bt sm', dis)}</div></section>`;
}
function pacts(s) {
  const n = s.N[cur(s)], dis = lock();
  return `<section class="card"><h2>條約簿</h2><p class="hint">口頭承諾不算數。登記在這裡的條約，撕毀的人惡名 +2、穩定 −1。</p>${s.pacts.length ? `<div class="tbl">${map(s.pacts, p => `<div class="rw"><div><b>${PACTS[p.k].n}</b><small>${esc(S.nm(s, p.a))}和${esc(S.nm(s, p.b))}，還有 ${p.r} 回合。${PACTS[p.k].d}</small></div>${btn('unpact', p.id, '撕毀', 'bt sm', dis)}</div>`)}</div>` : '<p>目前沒有任何條約。</p>'}
  <p class="lab">簽約國</p>${natbar(s, n.id, 'nat')}<p class="lab">對象</p>${natbar(s, U.dp.d, 'dpd', n.id)}<div class="acts">${map(Object.keys(PACTS).filter(k => !PACTS[k].riv || S.hasRiver(s)), k => btn('pact', k, `${PACTS[k].n}<em>${PACTS[k].r} 回合</em><small>${PACTS[k].d}</small>`, 'ac', dis || !s.N[U.dp.d] || U.dp.d === n.id))}</div></section>`;
}

/* ---------- 戰鬥 ---------- */
function btForm(s) {
  const b = U.bt; if (!s.N[b.a]) b.a = s.step === 'C' ? S.seat(s) : cur(s);
  if (b.d !== 'x' && (!s.N[b.d] || b.d === b.a)) { const w = S.warsOf(s, b.a)[0]; b.d = w ? w[S.sideOf(w, b.a) === 'a' ? 'd' : 'a'][0] : 'x'; }
  return b;
}
function bars(o) {
  const c = { crush: 'o1', break: 'o2', costly: 'o3', stall: 'o4', rout: 'o5' };
  return `<div class="odds" role="img" aria-label="${RESULTS.map(r => r.n + ' ' + Math.round(o[r.id] * 100) + '%').join(',')}">${map(RESULTS, r => { const p = Math.round(o[r.id] * 100); return p ? `<i class="${c[r.id]}" style="flex:${Math.max(p, 1)}" title="${r.n} ${p}%">${p >= 9 ? p + '%' : ''}</i>` : ''; })}</div><div class="lg">${map(RESULTS, r => `<span><i class="${c[r.id]}"></i>${r.n}${Math.round(o[r.id] * 100) < 9 ? ' ' + Math.round(o[r.id] * 100) + '%' : ''}</span>`)}</div>`;
}
function battle(s) {
  const b = btForm(s), sea = b.ter === 'sea', dis = lock(), c = S.calc(s, b), na = s.N[b.a], nd = s.N[b.d], x = s.bat, foe = nd && !S.enemies(s, b.a, b.d);
  const hi = S.odds(c.adv + 2).win, mid = S.odds(c.adv), lo = S.odds(c.adv - 2).win, P = v => Math.round(v * 100) + '%';
  const u = (k, o) => sea ? stepper('u', `${k}.fl`, o.fl || 0, 0, 3, `${S.counter('fl', k === 'A' ? b.a : b.d)}艦隊`, '艦隊') : map(UNITS.filter(t => (t.id !== 'arm' || s.age > 1) && (t.id !== 'l3' || s.age > 0) && !(k === 'D' && b.d === 'x' && t.id !== 'l1')), t => stepper('u', `${k}.${t.id}`, o[t.id] || 0, 0, k === 'D' && b.d === 'x' ? 6 : t.id === 'arm' ? 5 : 2, `${S.counter(k === 'D' && b.d === 'x' ? 'x' : t.id, k === 'A' ? b.a : b.d)}${k === 'D' && b.d === 'x' ? '野蠻人' : t.n}`, k === 'D' && b.d === 'x' ? '野蠻人' : t.n));
  const tg = (k, v, t, on, off) => `<button class="tg${on ? ' on' : ''}" data-a="tg" data-v="${k}.${v}" aria-pressed="${!!on}"${off ? ' disabled' : ''}>${t}</button>`;
  const A = b.A, D = b.D, ok = (sea ? A.fl && D.fl : c.cnt[0] > 0 && c.cnt[1] > 0) && !(A.cut) && !foe;
  return `${x ? report(s, x) : ''}<section class="card"><h2>戰鬥推演</h2>${s.map ? S.where(s, b.at) ? `<p class="at">地點<b>${esc(S.where(s, b.at))}</b>${btn('nowhere', null, '不指定', 'tx')}</p>` : '<p class="hint">想指定地點，就到「地圖」點那一格，按「在這裡開打」。地形和守軍會自動填好。</p>' : ''}<p class="lab">攻方</p>${natbar(s, b.a, 'bta')}<p class="lab">守方</p><div class="chips">${map(s.order.filter(i => i !== b.a), i => `<button class="nat${b.d === i ? ' on' : ''}" data-a="btd" data-v="${i}">${flag(i)}${esc(S.nm(s, i))}</button>`)}<button class="nat${b.d === 'x' ? ' on' : ''}" data-a="btd" data-v="x">${flag('x')}中立守軍</button></div>
  ${foe ? `<p class="warn">${esc(na.name)}和${esc(nd.name)}沒有交戰。先在「外交」發動博弈，或只當作試算。</p>` : ''}
  <p class="lab">目標格的地形</p><div class="ter">${map(TERRAIN.filter(t => t.id !== 'sea' || s.age > 0), t => `<button data-a="ter" data-v="${t.id}" class="${b.ter === t.id ? 'on' : ''}" aria-pressed="${b.ter === t.id}"><b>${t.n}</b><small>${t.s}</small></button>`)}</div>
  ${sea || A.amph ? '' : `<p class="lab">從幾個方向進攻</p><div class="seg">${map([1, 2, 3], i => `<button data-a="dir" data-v="${i}" class="${b.dir === i ? 'on' : ''}" aria-pressed="${b.dir === i}">${i} 個</button>`)}</div>`}
  <div class="two"><div><h3>攻方，最多 ${c.wa} 支上場</h3>${u('A', A)}${sea ? '' : `<div class="tgs">${tg('A', 'art', '砲兵群', A.art, s.age < 1 || na.p < 1)}${tg('A', 'low', '補給不足', A.low)}${tg('A', 'cut', '被包圍', A.cut)}${tg('A', 'amph', '兩棲登陸', A.amph)}${S.hasRiver(s) ? tg('A', 'river', '渡河', A.river, A.amph) : ''}${s.cfg.nuke && na.s >= 5 && !na.nuked ? tg('A', 'nuke', '原子計畫', A.nuke) : ''}</div>${A.amph ? stepper('u', 'A.fl', A.fl || 0, 0, 2, '支援艦隊') : ''}${A.river && !A.amph ? `<p class="hint">${s.ev && s.ev.id === 'cold' ? '這回合河面結冰，走過去就好，不扣分。' : `${S.riverAt(s, b.at).length ? `${esc(S.where(s, b.at))}有${esc(S.mapOf(s).rv[S.riverAt(s, b.at)[0].r].n)}。` : ''}攻方 −1。那一格的邊上有你的橋，或從兩岸一起打，就把「渡河」關掉。`}</p>` : ''}`}${s.age > 1 ? stepper('u', 'A.air', A.air || 0, 0, 5, `${S.counter('air', b.a)}空軍`, '空軍') : ''}</div>
  <div><h3>守方，最多 ${c.wd} 支上場</h3>${u('D', D)}${sea || b.d === 'x' ? '' : `<div class="tgs">${tg('D', 'fort', '旁有要塞', D.fort)}${tg('D', 'trench', '有戰壕', D.trench)}${tg('D', 'home', '在自己城鎮旁', D.home)}${tg('D', 'cut', '被包圍', D.cut)}</div>`}${s.age > 1 && b.d !== 'x' ? stepper('u', 'D.air', D.air || 0, 0, 5, `${S.counter('air', b.d)}空軍`, '空軍') : ''}</div></div>
  <div class="fore"><div class="vs"><div><b class="num">${c.a}</b><small>${c.la.map(q => `${q[0]} ${String(q[1]).replace('-', '−')}`).join('、')}</small></div><span>對</span><div><b class="num">${c.d}</b><small>${c.ld.map(q => `${q[0]} ${String(q[1]).replace('-', '−')}`).join('、')}</small></div></div>
  ${ok || foe && c.cnt[0] && c.cnt[1] ? `<p>攻方拿下這一格的機會：<b class="num">${P(mid.win)}</b>${sea ? '' : `。戰術猜中 ${P(hi)}，被猜中 ${P(lo)}`}</p>${bars(mid)}` : `<p class="hint">${A.cut ? '被包圍的部隊不能主動進攻。' : '兩邊都放上部隊，就會算出勝率。'}</p>`}</div>
  ${sea ? '' : `<h3>祕密選戰術</h3><p class="hint">${b.d === 'x' ? '你選自己的戰術，中立守軍的由網站抽。' : '手心藏 1、2、3 段路，代表第 1、2、3 種，一起打開後按在這裡。'}</p><div class="two tac"><div>${map(TAC_A, t => { const y = S.tacOk(b, t.id); return `<button data-a="ta" data-v="${t.id}" class="${b.ta === t.id ? 'on' : ''}"${y ? '' : ' disabled'}><b>${t.id + 1}. ${t.n}</b><small>${y ? t.d : t.need}</small></button>`; })}</div><div>${b.d === 'x' ? '' : map(TAC_D, t => `<button data-a="td" data-v="${t.id}" class="${b.td === t.id ? 'on' : ''}"><b>${t.id + 1}. ${t.n}</b><small>${t.d}</small></button>`)}</div></div>`}
  <div class="r wrap">${tg('', 'hand', '用實體骰', b.hand)}</div>${b.hand ? `<div class="two">${stepper('hd', 'ha', b.ha, 2, 12, '攻方兩顆和')}${stepper('hd', 'hd', b.hd, 2, 12, '守方兩顆和')}</div>` : ''}
  ${btn('fight', null, b.hand ? '用這個點數開打' : '擲骰開打', 'go', dis || !ok)}</section>`;
}
function report(s, x) {
  const R = by(RESULTS, x.res), win = ['crush', 'break', 'costly'].includes(x.res), sum = r => r[0] + r[1], sea = x.b.ter === 'sea', w = S.enemies(s, x.b.a, x.b.d);
  return `<section class="rep ${win ? 'win' : 'fail'}"><h2>${S.where(s, x.b.at) ? `<small>${esc(S.fight(s, x.b.at))}</small>` : ''}${R.n}</h2><p>${who(s, x.b.a)} 進攻 ${who(s, x.b.d)}</p><div class="calc num"><div>${x.a} + 骰 ${sum(x.ra)}${x.tac ? ` ${x.tac > 0 ? '+' : '−'} 戰術 ${Math.abs(x.tac)}` : ''}<b>${x.a + sum(x.ra) + x.tac}</b></div><div>${x.d} + 骰 ${sum(x.rd)}<b>${x.d + sum(x.rd)}</b></div></div>
  ${sea ? '' : `<p class="hint">${TAC_A[x.ta].n}對${TAC_D[x.td].n}。</p>`}${doing(sea ? `攻方沉 ${x.la} 支，守方沉 ${x.ld} 支。${win ? '守方退到相鄰海格。' : ''}` : R.t + (x.b.A.nuke ? '把這一格的數字片翻面，永遠不再產出。' : ''))}
  <div class="r wrap">${win && !x.trap && x.left ? btn('trap', x.no, `守方沒地方退，全滅`, 'bt sm', lock()) : ''}${win && w && !sea ? btn('take', w.id, '同時攻下城鎮', 'bt sm', lock()) : ''}</div>${x.trap ? '<p class="ok">守方全軍覆沒。</p>' : ''}</section>`;
}

/* ---------- 地圖 ---------- */
const THEATRES = S.THEATRES || [], thOf = id => THEATRES.find(t => t.id === id), preOf = id => PRESETS.find(p => p.id === id) || thOf(id);
/* 真實地圖要用的大檔案，用到才載 */
let worldP = null; const loadWorld = () => S.WORLD ? Promise.resolve(true) : worldP || (worldP = new Promise(ok => { const e = document.createElement('script'); e.src = 'js/world.js' + (VER && '?' + VER); e.onload = () => ok(true); e.onerror = () => { worldP = null; e.remove(); ok(false); }; document.head.append(e); }));
const view = () => `<div class="seg mini view" role="group" aria-label="地圖樣式"><button data-a="view" data-v="tile" class="${U.view === 'tile' ? 'on' : ''}" aria-pressed="${U.view === 'tile'}">板塊</button><button data-a="view" data-v="real" class="${U.view === 'real' ? 'on' : ''}" aria-pressed="${U.view === 'real'}">真實地形</button></div>`;
/* 一張地圖：板塊圖或真實地形。太寬的在手機上可以左右滑 */
function mapBox(m, kind, o) {
  const cols = Math.max(...m.rows), mw = cols > 9 ? `min-width:${cols * 46}px;` : '', real = m.geo && U.view === 'real', w = cols, h = (m.rows.length - 1) * .866 + 1.155;
  return `${m.geo && kind !== 'game' ? view() : ''}<div class="mapbox${mw ? ' pan' : ''}">${real ? `<canvas class="real" data-atlas="${kind}" style="${mw}aspect-ratio:${w}/${h.toFixed(3)}" role="img" aria-label="${esc(m.n)}的真實地形"></canvas>` : S.mapSVG(m, Object.assign({ css: mw }, o))}</div>`;
}
const landName = t => ({ s: '海上', f: '平地', p: '平地', d: '平地', w: '起伏地', h: '起伏地', g: '起伏地', m: '山地' })[t] || '平地', terOf = t => ({ s: 'sea', w: 'rough', h: 'rough', g: 'rough', m: 'mount' })[t] || 'plain';
/* 誰控制這一格：插了旗看旗，沒插旗看主場 */
const holder = (s, m, k) => s.own[k] === '-' ? null : s.own[k] || (/^[0-3]$/.test(m.c[k].h || '') ? s.order[+m.c[k].h] : null);
const guard = (s, m, k) => s.gone[k] ? 0 : m.c[k].g;
function mapTab(s) {
  if (U.page === 'pick') return picker(s); if (U.page === 'shop' || !s || !s.map) return shop(s);
  const m = S.mapOf(s); if (!m) return shop(s); const st = S.starts(m, s.order.length), has = m.c.some(x => x.h && x.h !== 'n'), own = {}; m.c.forEach((_, k) => { if (s.own[k] && s.own[k] !== '-') own[k] = s.own[k]; });
  return `<h1${m.geo && !THEATRES.some(t => t.n === m.n) ? ' class="pl"' : ''}>${esc(m.n)}</h1>${m.geo ? view() : ''}<div class="mapgrid">${mapBox(m, 'game', { nats: s.order, starts: has && s.step === 'S' ? st : [], coord: 1, tap: 1, sel: U.sel, own, gone: s.gone })}${U.sel != null && m.c[U.sel] ? cell(s, m, U.sel) : `<p class="hint">點一格看說明、開打或插旗。${s.step === 'S' ? '旗子是建議的首都位置，彩色框是各國主場。' : '彩色框是各國主場，插旗後會換成佔領國的顏色。'}</p>`}</div>
  ${rivers(m)}${readout(m)}<div class="r wrap">${m.rv ? '' : btn('addriv', null, m.geo ? '補上真的河' : '畫上河流', 'bt', lock())}${btn('shop', 'edit', '改這張地圖', 'bt')}${btn('copy', 'map', '複製地圖碼', 'bt')}${m.rv ? btn('noriv', null, '這局不要河', 'tx', lock()) : ''}</div>`;
}
function cell(s, m, k) {
  const L = S.mapOf.L, c = m.c[k], nm = m.nm && m.nm[k], id = S.coord(L[k]), h = holder(s, m, k), g = guard(s, m, k), sea = c.t === 's', dis = lock(), war = s.wars.some(w => h && s.order.some(i => i !== h && S.sideOf(w, i) && S.sideOf(w, h) && S.sideOf(w, i) !== S.sideOf(w, h)));
  if (c.t === 'x') return `<section class="cell"><button class="x" data-a="cell" data-v="${k}">收起</button><h2>${id}</h2><p>界外，不放板塊，也不能進入。</p></section>`;
  return `<section class="cell" aria-live="polite"><button class="x" data-a="cell" data-v="${k}">收起</button><h2>${nm ? esc(nm) + `<small>${id}</small>` : id}</h2><p>${c.t ? TILES[c.t].n : '空格'}${c.n ? `，數字 ${c.n}，36 次會中 ${PIP[c.n]} 次` : ''}${c.t === 'd' ? s.age > 1 ? '，現在是油田' : '，鋼鐵時代起是油田' : ''}${c.t === 'b' ? '，不產出' : ''}。戰鬥地形是${landName(c.t)}。${g ? `中立守軍 ${g}。` : ''}${h ? `${esc(S.nm(s, h))}控制。` : ''}</p>${riverCell(s, m, k)}
  <div class="r wrap">${!sea || s.age > 0 ? btn('here', k, '在這裡開打', 'go sm') : ''}${war && !sea ? btn('takeat', k, '登記攻下這裡的城鎮', 'bt sm', dis) : ''}</div>
  ${sea ? '' : `<p class="lab">插旗，標記誰控制這裡</p><div class="chips">${map(s.order, i => `<button class="nat${h === i ? ' on' : ''}" data-a="flag" data-v="${k},${i}" aria-pressed="${h === i}"${dis ? ' disabled' : ''}>${flag(i)}${esc(S.nm(s, i))}</button>`)}${h ? `<button class="nat" data-a="flag" data-v="${k},-"${dis ? ' disabled' : ''}>沒有人</button>` : ''}</div>`}</section>`;
}
/* 點到有河的格子：上下游、渡河、船能到哪 */
function riverCell(s, m, k) {
  const F = S.riverAt(s, k); if (!F.length) return ''; const L = S.mapOf.L, nm = j => esc(S.where(s, j)), dry = j => m.c[j].t !== 's' && m.c[j].t !== 'x', B = S.banks(m, k, L).map(l => l.filter(dry)).filter(l => l.length), go = S.sail(m, k), main = F.find(x => x.o != null) || F[0], v = m.rv[main.r], i = v.p.indexOf(k), sea = S.toSea(m, main.r);
  const way = [i > 0 ? `上游是${nm(v.p[i - 1])}` : v.a != null ? '上游在圖外' : '源頭在這裡', i < v.p.length - 1 ? (dry(v.p[i + 1]) ? `下游是${nm(v.p[i + 1])}` : `出海口在${nm(v.p[i + 1])}`) : v.b != null ? (v.z ? '往圖外出海' : '下游在圖外') : ''].filter(Boolean).join('，'), more = F.filter(x => x !== main).map(x => esc(m.rv[x.r].n));
  return `<details class="fold rvc" data-k="rvc"><summary>${esc(v.n)}流過這裡</summary><p>${way}。${more.length ? `${more.join('、')}在這裡匯入。` : ''}</p>
  <ul><li><b>渡河</b> 打進這一格，攻方 −1。邊上有你的橋就不扣${B.length > 1 ? `，從兩岸一起打也不扣：一岸是${B[0].map(nm).join('、')}，對岸是${B.slice(1).map(l => l.map(nm).join('、')).join('，還有')}` : ''}。</li>
  ${go.down.length || go.up.length ? `<li><b>河運</b> 部隊付 1 小麥，${[go.down.length ? `順流可以到${go.down.map(nm).join('、')}` : '', go.up.length ? `逆流可以到${go.up.map(nm).join('、')}` : ''].filter(Boolean).join('，')}。</li>` : ''}
  <li><b>河港</b> ${sea ? '這條河通海，貼著這一格的城鎮也算有通用港。' : '這條河在這張圖上不通海，不算港口。'}</li></ul></details>`;
}
/* 這張圖有哪些河，桌上怎麼擺。edit 時可以一條一條拿掉 */
function rivers(m, edit) {
  if (!m.rv) return ''; const pc = m.rv.filter(v => v.pc), n = S.strips(m), size = v => v.p.filter(k => m.c[k].t !== 's').length === 4 ? '長' : '短';
  const how = `${pc.length ? `<p>${pc.map(v => `${esc(v.n)}用${size(v)}的河流板塊`).join('，')}，在「商人與野蠻人」盒子裡，整片放上去。</p>` : ''}${n ? `<p>${pc.length ? '其他的河' : '河'}用藍紙條標，要 ${n} 條，每條 4 公分長、1.4 公分寬。從數字片底下往邊線放，兩條接起來就是一格的河。<a href="${rooms() ? '' : SITE}strips.html" target="_blank" rel="noopener">列印藍紙條</a></p>` : ''}`;
  const l = `<ul class="rvs">${map(m.rv, (v, i) => `<li><span class="ln"><b>${esc(v.n)}</b>${v.pc ? `<i class="off">${size(v)}板塊</i>` : ''}<small>${esc(S.course(m, i))}。</small></span>${edit ? btn('rvdel', i, '拿掉', 'tx') : ''}</li>`)}</ul>`;
  return edit ? how + l : `<details class="fold" data-k="riv"><summary>河流 ${m.rv.length} 條，怎麼擺</summary>${how}${l}</details>`;
}
const readout = m => `<details class="fold" data-k="read"><summary>逐排唸出來擺</summary>${m.geo && m.geo.rot ? '<p class="hint">這張圖轉過方向，照排唸就好，不用管東西南北。</p>' : ''}<ol class="read">${map(S.readout(m), r => `<li><b class="num">${r.r}</b><span>${r.l.map(esc).join('<i>，</i>')}</span></li>`)}</ol></details>`;
function shopState() { if (!U.ws) U.ws = { id: 'r-tw', np: 4, code: S.encode(make('r-tw', 4, seed())) }; return U.ws; }
const boxesFor = id => { const P = PRESETS.find(p => p.id === id), have = boxes(); return thOf(id) ? ['base', 'sf', 'tda'].concat(have.includes('tb') ? 'tb' : []) : P && P.box.every(b => have.includes(b)) ? P.box : have; };
/* 抽一張圖。自由拼圖另外畫河：放得下就用河流板塊，不然讓河從山上流到海 */
const make = (id, np, sd, riv) => { const bx = boxesFor(id), m = S.gen(id, np, sd, riv === false ? bx.filter(b => b !== 'tb') : bx); if (riv === false) delete m.rv; else if (!m.geo) S.streams(m, sd, boxes().includes('tb')); return m; };
const pickRow = (a, on) => `<p class="lab">真實地圖</p><div class="chips">${map(THEATRES, t => `<button class="nat${on === t.id ? ' on' : ''}" data-a="${a}" data-v="${t.id}" aria-pressed="${on === t.id}">${t.n}</button>`)}${btn('globe', null, '自己框一塊', 'nat pick')}</div><p class="lab">自由拼圖</p>`;
function shop(s) {
  const w = shopState(), m = S.decode(w.code), have = boxes(), au = S.audit(m, have), P = preOf(w.id), empty = m.c.some(c => !c.t), st = empty ? [] : S.starts(m, w.np), nats = s ? s.order : NATS.map(n => n.id), pips = st.map(x => x.pip), th = thOf(w.id);
  const lack = au.rows.filter(x => x.use > x.has), ln = au.nums.filter(x => x.use > x.has), who1 = i => s ? S.nm(s, nats[i]) : th ? natOf(th, w.np, i)[0] : (w.nat && w.nat[i]) || NATS[i].n;
  return `<h1>地圖工坊</h1><p>挑一張、重抽，或拿畫筆自己改。下面會算你的板塊夠不夠擺。</p>
  ${pickRow('ps', w.id)}<div class="chips">${map(PRESETS, p => `<button class="nat${w.id === p.id ? ' on' : ''}" data-a="ps" data-v="${p.id}" aria-pressed="${w.id === p.id}">${p.n}</button>`)}${map(Object.keys(SHAPES), k => `<button class="nat${w.id === 'x' + k ? ' on' : ''}" data-a="blank" data-v="${k}" aria-pressed="${w.id === 'x' + k}">空白 ${SHAPES[k].n}</button>`)}</div>
  ${P ? `<p class="hint">${P.d}${P.box && !P.box.every(b => have.includes(b)) ? ' 需要：' + P.box.map(b => BOXES[b].n).join('、') + '。' : ''}</p>` : w.id === 'geo' ? '<p class="hint">從真實地形換算來的。板塊和數字都可以再改。</p>' : '<p class="hint">選一種板塊，點格子上色。空著的可以讓網站補滿。</p>'}
  <div class="r wrap"><div class="seg mini">${map([2, 3, 4], i => `<button data-a="wnp" data-v="${i}" class="${w.np === i ? 'on' : ''}">${i} 國</button>`)}</div>${P || w.id === 'geo' ? btn('re', null, m.geo ? '重抽數字' : '重抽一張', 'bt') : btn('fill', null, '補滿空格和數字', 'bt', !empty && au.nums.some(x => x.use))}${btn('wundo', null, '退一步', 'tx', !(w.h && w.h.length))}</div>
  ${mapBox(m, 'shop', { nats, starts: st, tap: 1, coord: 1, sel: U.brush === 'v' && U.rd ? U.rd[U.rd.length - 1] : null })}
  <div class="brush" role="group" aria-label="畫筆">${map(Object.keys(TILES).filter(k => k !== 'b'), k => `<button data-a="br" data-v="${k}" class="${U.brush === k ? 'on' : ''}" aria-pressed="${U.brush === k}"><i style="--c:${S.FILL[TILES[k].k]}"></i>${TILES[k].n}</button>`)}<button data-a="br" data-v="v" class="${U.brush === 'v' ? 'on' : ''}" aria-pressed="${U.brush === 'v'}"><i class="rvi"><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M-2 5C10 4 5 14 14 14S18 23 28 21" fill="none" stroke="#0f4d6b" stroke-width="8"/><path d="M-2 5C10 4 5 14 14 14S18 23 28 21" fill="none" stroke="#74bfdd" stroke-width="5"/></svg></i>畫河</button><button data-a="br" data-v="n" class="${U.brush === 'n' ? 'on' : ''}"><i class="tkn num">6</i>換數字</button><button data-a="br" data-v="x" class="${U.brush === 'x' ? 'on' : ''}"><i class="nul"></i>清空</button></div>
  ${U.brush === 'v' ? `<p class="do" aria-live="polite">${U.rd ? '點旁邊的格子往下游畫。點到海就完成，點到別條河會匯流，再點一次最後那格就停在這裡。' : '先點河的源頭，再一格一格往下游點。'}</p>` : ''}
  <section><h2>${lack.length || ln.length ? '板塊不夠' : '板塊夠擺'}</h2>${lack.length || ln.length ? `<p class="warn">${lack.map(x => `${x.n}差 ${x.use - x.has} 片${x.k === 'sea' ? '（留空就好，桌面當海）' : ''}`).concat(ln.map(x => `數字 ${x.k} 差 ${x.use - x.has} 個`)).join('、')}。</p>` : ''}
  <div class="aud">${map(au.rows, x => `<div class="${x.use > x.has ? 'neg' : ''}"><i style="--c:${S.FILL[x.k]}"></i>${x.n}<b class="num">${x.use}/${x.has}</b></div>`)}</div>
  ${pips.length > 1 ? `<p class="hint">建議首都的產量點數：${st.map((x, i) => `${esc(who1(i))} ${x.pip}`).join('、')}。差距 3 以內都算公平。</p>` : ''}
  ${have.includes('tda') ? '<p class="hint">「寶藏、巨龍與冒險者」那 12 個數字片的分布是推估的，手上沒有的數字就點「換數字」改掉。</p>' : ''}<p class="lab">你有哪幾盒</p><div class="chips">${map(Object.keys(BOXES), k => `<button class="nat${have.includes(k) ? ' on' : ''}" data-a="box" data-v="${k}" aria-pressed="${have.includes(k)}">${BOXES[k].n}</button>`)}</div></section>
  <section><h2>河流</h2>${m.rv ? rivers(m, 1) : '<p>這張圖還沒有河。河會擋路、能運兵，也能當港口。</p>'}<div class="r wrap">${m.geo ? btn('rvreal', null, m.rv ? '還原成真的河' : '放上真的河', 'bt') : btn('rvauto', null, m.rv ? '重畫一次' : '自動畫河', 'bt', empty)}${m.rv ? btn('rvnone', null, '全部拿掉', 'tx') : ''}</div></section>
  ${readout(m)}<div class="r wrap">${s ? btn('usemap', null, '這局用這張', 'go', lock() || empty) : btn('newwith', null, '用這張開新戰局', 'go', empty)}${btn('copy', 'ws', '複製地圖碼', 'bt')}${btn('sheet', 'paste', '貼上地圖碼', 'bt')}${s && s.map ? btn('shop', '', '回這局的地圖', 'tx') : ''}</div>`;
}
/* 內建戰場建議的國名和特質 */
const natOf = (th, np, i) => { const k = { 2: [0, 3], 3: [0, 1, 3], 4: [0, 1, 2, 3] }[np][i]; return [th.nat[k], th.tr[k]]; };

/* 自己框的地圖，國名用各國主場裡最大的城市 */
const cityOf = (m, np) => Array.from({ length: np }, (_, i) => { let b = -1; m.c.forEach((c, k) => { if (c.h === String(i) && m.nm[k] && (b < 0 || m.city[k] > m.city[b])) b = k; }); return b < 0 ? '' : m.nm[b].slice(0, 8); });

/* ---------- 框一塊真實地圖 ---------- */
const alt = (a, b, n) => Array.from({ length: n }, (_, i) => i % 2 ? b : a), FRAMES = { s: { n: '小', r: [3, 4, 5, 4, 3] }, m: { n: '中', r: [4, 5, 6, 7, 6, 5, 4] }, l: { n: '大', r: [5, 6, 7, 8, 9, 8, 7, 6, 5] }, t: { n: '直幅', r: alt(5, 6, 10) }, w: { n: '橫幅', r: alt(10, 9, 6) } };
const pkState = () => U.pk || (U.pk = { g: { lon: 121, lat: 24, w: .5, a: 1, rot: 0 }, f: 'm' });
function picker() {
  const q = pkState(), rows = FRAMES[q.f].r;
  return `<div class="rtop">${btn('page', 'shop', '回地圖工坊', 'tl')}</div><h1>框一塊真實地圖</h1><p>拖地圖、放大縮小，把想打的地方移進格子裡。格子的顏色就是換算出來的板塊。</p>
  <form class="find" id="findf"><input id="find" list="plist" placeholder="輸入地名，例如 伊斯坦堡" aria-label="地名" autocomplete="off" enterkeyhint="search"><button class="bt">跳過去</button><datalist id="plist"></datalist></form>
  <div class="mapbox pickbox"><canvas class="real" data-atlas="pick" tabindex="0" role="application" aria-label="真實地圖，方向鍵移動，加減鍵縮放"></canvas><div class="zoom">${btn('zoom', '-1', '+', 'zb')}${btn('zoom', '1', '−', 'zb')}${btn('turn', '15', '轉', 'zb')}</div></div>
  <p id="pkinfo" class="do" aria-live="polite">正在載入地形資料……</p>
  <p class="lab">框的形狀</p><div class="seg">${map(Object.keys(FRAMES), k => `<button data-a="frame" data-v="${k}" class="${q.f === k ? 'on' : ''}" aria-pressed="${q.f === k}">${FRAMES[k].n}</button>`)}</div>
  <p class="hint">${rows.reduce((a, b) => a + b, 0)} 格。山看起伏，林和田看氣候與衛星影像，沙漠片只放在真的沙漠或油田，金礦放在真的產金的地方。</p>
  <p class="lab">幾個國家</p><div class="seg mini">${map([2, 3, 4], i => `<button data-a="wnp" data-v="${i}" class="${shopState().np === i ? 'on' : ''}">${i} 國</button>`)}</div>
  <div class="r wrap">${btn('frameok', null, '換成板塊', 'go')}</div>`;
}
let pkLive = null, pkTm = 0;
function pkDraw(cv, now) {
  const q = pkState(), rows = FRAMES[q.f].r; q.g.a = S.geo.flat(q.g.w); S.atlas.draw(cv, q.g, { rows, live: pkLive, pad: 26 });
  clearTimeout(pkTm); const go = () => { if (!S.WORLD || !cv.isConnected) return; const st = S.stock(['base', 'sf', 'tda']), m = S.geo.convert(q.g, { rows, boxes: ['base', 'sf', 'tda'], seed: 7, np: 2 }); if (!m) return; pkLive = m.c.map(c => c.t); S.atlas.draw(cv, q.g, { rows, live: pkLive, pad: 26 });
    const n = m.c.filter(c => c.t !== 's' && c.t !== 'x').length, np = shopState().np, km = S.geo.kmOf(q.g), e = $('#pkinfo'); if (e) e.innerHTML = `<b>${esc(m.n)}</b>一格約 ${km >= 100 ? Math.round(km / 10) * 10 : Math.round(km)} 公里，陸地 ${n} 格，你有 42 片。${m.over ? `多出來的 ${m.over} 格會留空。縮小範圍就擺得下。` : n < np * 4 ? '陸地太少，不夠分主場。縮小一點，把更多陸地框進來。' : ''}`; const b = document.querySelector('[data-a="frameok"]'); if (b) b.disabled = n < np * 4; };
  if (now) go(); else pkTm = setTimeout(go, 140);
}
function pkMove(dx, dy, z, rot) { /* 位移用畫面上的點；z 是縮放倍率 */
  const cv = document.querySelector('canvas[data-atlas=pick]'), q = pkState(), g = q.g; if (!cv || !cv.view) return; const k = cv.view.k, p = S.geo.proj(g), c = p.from(-dx / k, -dy / k); pkLive = null;
  g.lon = c[0]; g.lat = Math.max(-56, Math.min(76, c[1])); if (z) g.w = Math.max(.06, Math.min(27, g.w * z)); if (rot) g.rot = ((g.rot + rot + 180) % 360 + 360) % 360 - 180; pkDraw(cv);
}
/* 拖曳與兩指縮放 */
function pkBind(cv) {
  if (cv.bound) return; cv.bound = 1; const P = new Map(); let d0 = 0;
  const mid = () => { const l = [...P.values()]; return [l.reduce((a, p) => a + p[0], 0) / l.length, l.reduce((a, p) => a + p[1], 0) / l.length, l.length > 1 ? Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) : 0]; }; let m0 = null;
  cv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 測試環境沒有真的指標 */ } m0 = mid(); d0 = m0[2]; });
  cv.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]); const m = mid(); pkMove(m[0] - m0[0], m[1] - m0[1], d0 && m[2] ? d0 / m[2] : 0); m0 = m; d0 = m[2]; });
  const up = e => { P.delete(e.pointerId); if (P.size) { m0 = mid(); d0 = m0[2]; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); pkMove(0, 0, Math.exp(Math.sign(e.deltaY) * .12)); }, { passive: false });
  cv.addEventListener('keydown', e => { const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) { e.preventDefault(); pkMove(k[0], k[1]); } else if (e.key === '+' || e.key === '=') pkMove(0, 0, .85); else if (e.key === '-') pkMove(0, 0, 1.18); });
}

/* 畫布：畫面排好後才知道多大，所以放進頁面後再畫 */
function mount() {
  const l = [...document.querySelectorAll('canvas[data-atlas]')]; if (!l.length) return; if (!S.WORLD && l.some(c => !c.dataset.atlas.startsWith('t:'))) loadWorld().then(ok => { if (ok) mount(); else { const e = $('#pkinfo'); if (e) e.textContent = '地形資料載不下來。確認網路後重新整理。'; } });
  const s = St.state; l.forEach(cv => { const k = cv.dataset.atlas;
    if (k === 'pick') { pkBind(cv); pkDraw(cv, 1); const dl = $('#plist'); if (dl && !dl.firstChild && S.WORLD) dl.innerHTML = [...new Set(S.geo.hints())].map(n => `<option value="${esc(n)}">`).join(''); return; }
    if (k.startsWith('t:')) { const t = thOf(k.slice(2)); if (t) S.atlas.draw(cv, t.geo, { rows: t.rows, map: { rows: t.rows, c: [...t.t].map((x, i) => ({ t: x, h: 'abcd'.includes(t.h[i]) ? String('abcd'.indexOf(t.h[i])) : null })), p: [] }, nats: NATS.map(n => n.id), pad: 2, thumb: 1 }); return; }
    const code = k === 'game' ? s && s.map : k === 'setup' ? U.setup && U.setup.code : shopState().code, m = code && S.decode(code); if (!m || !m.geo) return; const o = { rows: m.rows, map: m, nats: k === 'game' ? s.order : NATS.map(n => n.id), pad: 3, sel: k === 'game' ? U.sel : null }; if (k === 'game') { o.own = {}; m.c.forEach((c, i) => { const h = holder(s, m, i); if (h) o.own[i] = h; }); o.gone = s.gone; } S.atlas.draw(cv, m.geo, o); });
}
let mtRaf = 0; const remount = () => { cancelAnimationFrame(mtRaf); mtRaf = requestAnimationFrame(mount); }; S.atlas.onload(remount); addEventListener('resize', remount);

/* ---------- 首頁、開局 ---------- */
const SITE = S.SITE || '', rooms = () => S.Net && S.Net.can();
const joinBox = () => rooms() ? `<section><h2>加入朋友的房間</h2><form class="find" id="joinf"><input id="code" placeholder="6 個字的房號" aria-label="房號" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6"><button class="go">加入</button></form><p class="hint">掃朋友螢幕上的 QR 碼，或打開他傳來的連結，會直接進房。不用註冊。</p></section>` : '';
function home() {
  const gs = Object.values(St.games).sort((a, b) => b.at - a.at).slice(0, 8);
  return `<section class="hero"><div class="art">${heroMap}</div><div class="cap"><h1>鋼鐵列島</h1><p>用你的卡坦島，在真實的地圖上從 1836 年打到 1945 年。棋盤和棋子放桌上，物價、議會、外交倒數和戰鬥交給這裡。</p><div class="r wrap">${btn('setup', null, '開新戰局', 'go')}${btn('page', 'rules', '先看規則', 'bt')}${btn('page', 'shop', '地圖工坊', 'bt')}</div></div></section>
  <div class="in">${gs.length ? `<section><h2>繼續戰局</h2><div class="tbl">${map(gs, g => `<div class="rw"><button class="gm" data-a="open" data-v="${esc(g.id)}"><b>${esc(g.name)}</b><small>${g.nats.map(esc).join('、')}${g.y ? `，${g.over ? '已結束' : '打到 ' + g.y + ' 年'}` : ''}${g.room ? `，房間 ${esc(g.room)}` : ''}</small></button>${btn('del', g.id, '刪除', 'tx')}</div>`)}</div></section>` : ''}
  ${joinBox()}
  <section><h2>挑一個真實戰場</h2><div class="ths">${map(THEATRES, t => `<button class="th" data-a="thgo" data-v="${t.id}"><canvas data-atlas="t:${t.id}" aria-hidden="true"></canvas><b>${t.n}</b><small>${t.nat.join('、')}</small></button>`)}<button class="th" data-a="globe"><span class="own" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 4 41 14v20L24 44 7 34V14Z"/><path d="M24 17v14M17 24h14"/></svg></span><b>自己框一塊</b><small>地球上任何地方</small></button></div></section>
  <section class="tri3"><div><h2>桌上</h2><p>照真實地形拼圖、蓋城、修鐵路、沿著河運兵、面對面討價還價。五盒卡坦的配件都有角色，連巨龍都能當空軍。</p></div><div><h2>網站</h2><p>會漲跌的世界市場、五個利益集團的議會、國策樹、外交博弈、戰鬥勝率推演、世界大事和計分。</p></div><div><h2>手機</h2><p>一台裝置放桌上就能玩完整局。${rooms() ? '想每人一支手機，就開房間讓朋友掃 QR 碼，沒有房主，誰先離開都不影響。' : SITE ? `朋友要用自己的手機一起按，請改用<a href="${SITE}" target="_blank" rel="noopener">公開網站</a>開房間，不用帳號。` : '用 email 邀成編輯者的朋友，可以在自己的手機上一起操作。'}</p></div></section><p class="foot">玩家自製的規則，和 CATAN 沒有關係。板塊、棋子和卡片用你自己的桌遊。</p></div>`;
}
function setup() {
  const u = U.setup, m = S.decode(u.code), P = preOf(u.map);
  return `<div class="in"><h1>開新戰局</h1><label class="fld">戰局名稱<input id="sname" value="${esc(u.name)}" maxlength="24"></label>
  <h2>幾個國家</h2><div class="seg">${map([2, 3, 4], i => `<button data-a="snp" data-v="${i}" class="${u.np === i ? 'on' : ''}" aria-pressed="${u.np === i}">${i} 國</button>`)}</div><p class="hint">人比較多就兩人一國，一個當首相，一個當參謀長。</p>
  ${map(u.nats.slice(0, u.np), (n, i) => `<fieldset class="ns"><legend>${flag(n.id)}${NATS[i].n}</legend><div class="pair"><label class="fld">國名<input id="sn${i}" data-f="name" data-i="${i}" value="${esc(n.name)}" maxlength="10"></label><label class="fld">誰來玩<input id="sw${i}" data-f="who" data-i="${i}" value="${esc(n.who)}" maxlength="16" placeholder="可以不填"></label></div><label class="fld">國家特質<select id="st${i}" data-f="trait" data-i="${i}">${map(Object.keys(TRAITS), k => `<option value="${k}"${n.trait === k ? ' selected' : ''}>${TRAITS[k].n}</option>`)}</select></label><p class="hint" id="sd${i}">${TRAITS[n.trait].d}。</p></fieldset>`)}
  <h2>打多久</h2><div class="acts">${map(Object.keys(LENS), k => btn('slen', k, `${LENS[k].n}<small>${LENS[k].d}</small>`, 'ac' + (u.len === k ? ' on' : '')))}</div>
  <h2>地圖</h2>${pickRow('smap', u.map)}<div class="chips">${map(PRESETS, p => `<button class="nat${u.map === p.id ? ' on' : ''}" data-a="smap" data-v="${p.id}" aria-pressed="${u.map === p.id}">${p.n}</button>`)}<button class="nat${u.map === 'own' ? ' on' : ''}" data-a="smap" data-v="own"${U.ws ? '' : ' disabled'}>工坊那張</button><button class="nat${u.map === 'free' ? ' on' : ''}" data-a="smap" data-v="free">桌上自己拼</button></div>
  <p class="hint">${P ? P.d : u.map === 'free' ? '直接在桌上拼，網站不記地圖。戰鬥時自己選地形。桌上沒有擺河，就把下面的「河流」關掉。' : '用你在地圖工坊做好的那張。'}</p>
  ${m ? mapBox(m, 'setup', { nats: NATS.map(n => n.id), starts: S.starts(m, u.np) }) : ''}${P ? btn('sre', null, m && m.geo ? '重抽數字' : '重抽一張', 'bt') : ''}
  <h2>選配</h2><div class="tgs">${`<button class="tg${u.amb ? ' on' : ''}" data-a="stg" data-v="amb" aria-pressed="${u.amb}">祕密野心</button><button class="tg${u.nuke ? ' on' : ''}" data-a="stg" data-v="nuke" aria-pressed="${u.nuke}">原子計畫</button><button class="tg${u.riv ? ' on' : ''}" data-a="stg" data-v="riv" aria-pressed="${!!u.riv}">河流</button>`}</div>${stepper('srl', 'x', u.rolls || LENS[u.len].rolls, 3, 8, '每回合產出擲幾次')}<p class="hint">次數越多，資源越多，蓋得越快。這種局長建議 ${LENS[u.len].rolls} 次。河流會擋住進攻，也能運兵、當港口，第一次玩可以先關掉。</p>
  <div class="r wrap end">${btn('home', null, '取消', 'tx')}${btn('start', null, '開局', 'go')}</div></div>`;
}

/* ---------- 規則書 ---------- */
function rules() {
  const sp = { '@parts': () => `<div class="parts">${map(S.PARTS, p => `<div><span>${p[0]}<small>${p[1]}</small></span><b>${p[2]}</b><p>${p[3]}</p></div>`)}</div><p class="hint">發展卡、進步卡、事件骰、寶藏標記和「海霸」用不到，可以留在盒子裡。</p>`,
    '@costs': () => `<p>跟卡坦和騎士擴充一樣的，就照原本的付。各國的折扣看「國家」頁。</p>${map([0, 1, 2], a => `<h3>${AGES[a].n}起</h3><div class="costs">${map(COSTS.filter(c => c.age === a), c => `<div><span>${c.n}${c.riv ? '<small>地圖上有河才用得到</small>' : ''}</span>${cost(c.c)}</div>`)}</div>`)}<h3>國力升級</h3><p>升到第 n 級付 n 張：工商付布，軍政付鋼，科技付紙。蒸汽時代最高 2 級，帝國時代 4 級，鋼鐵時代 5 級。</p><div class="scroll"><table class="brd l"><thead><tr><th class="name">級</th>${map(TRACKS, t => `<th>${t.n}</th>`)}</tr></thead><tbody>${map([1, 2, 3, 4, 5], i => `<tr><td class="name num">${i}</td>${map(TRACKS, t => `<td>${t.d[i]}</td>`)}</tr>`)}</tbody></table></div>`,
    '@fight': () => `<ol><li>攻方指定一格，從相鄰格派部隊進攻。每支付 1 小麥。</li><li>戰場擠得下多少部隊看地形，見下表。多一個進攻方向就多擠 1 支。超過的當預備隊，不算戰力。</li><li>雙方在手心藏 1、2、3 段路，代表第 1、2、3 種戰術，一起打開。</li><li>各擲 2 顆骰，加上戰力和加成，攻方減守方，查結果。</li><li>打中立守軍時，它的戰術用骰子決定：1、2 是死守，3、4 是彈性防禦，5、6 是反擊。</li></ol>
      <h3>地形</h3><table class="brd l"><thead><tr><th>地形</th><th>包含</th><th>上場</th><th>守方</th></tr></thead><tbody>${map(TERRAIN.slice(0, 3), t => `<tr><td>${t.n}</td><td>${t.s}</td><td class="num">${t.w} 支</td><td class="num">+${t.d}</td></tr>`)}</tbody></table>
      <h3>加成</h3><p>攻方：砲兵群 +2，補給不足 −2，兩棲登陸 −2，渡河 −1。守方：旁邊有要塞 +2，戰壕 +1。雙方：軍政 2 級 +1、4 級 +2，空軍較多的一方加差額（最多 3），穩定 3 以下 −1，被包圍戰力減半。</p>
      <h3>戰術</h3><table class="brd l"><thead><tr><th>攻方加減</th>${map(TAC_D, t => `<th>${t.id + 1}. ${t.n}</th>`)}</tr></thead><tbody>${map(TAC_A, t => `<tr><td>${t.id + 1}. ${t.n}${t.need ? `<small>${t.need}</small>` : ''}</td>${map(TAC[t.id], v => `<td class="num ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${sg(v)}</td>`)}</tr>`)}</tbody></table>
      <h3>結果</h3><table class="brd l"><thead><tr><th>差值</th><th>結果</th></tr></thead><tbody>${map([['7 以上', 0], ['4 到 6', 1], ['1 到 3', 2], ['0 到 −3', 3], ['−4 以下', 4]], ([d, i]) => `<tr><td class="num">${d}</td><td><b>${RESULTS[i].n}</b><small>${RESULTS[i].t}</small></td></tr>`)}</tbody></table>
      <p>損失 1 級就把一支部隊換成低一級的圓片，新兵師直接移除。移除 1 支裝甲師抵 2 級。</p><p><b>撤退</b>到相鄰、沒有敵人、還有空位的格子。沒有地方可退就全滅，在戰報按「守方沒地方退」。所以先包圍、再進攻，比正面硬打划算得多。</p>` };
  const R = S.RULES.map(r => r.id === 'room' && !rooms() ? { id: r.id, n: r.n, h: `<p>一台裝置放桌上就能玩完整局。朋友要在這個頁面上一起操作，請用 email 把他加成編輯者。${SITE ? `沒有帳號的朋友，改用<a href="${SITE}" target="_blank" rel="noopener">公開網站</a>開房間，掃 QR 碼就能加入。` : ''}</p>` } : r);
  return `<div class="in rules"><div class="rbar"><nav class="toc scroll" aria-label="章節">${map(R, r => `<a href="#r-${r.id}" data-a="toc" data-v="${r.id}">${r.n}</a>`)}</nav>${btn('page', '', '關閉', 'tl')}</div><h1>規則</h1>${map(R, r => `<section id="r-${r.id}"><h2>${r.n}</h2>${r.h[0] === '@' ? sp[r.h]() : r.h.replace('{site}', rooms() ? '' : SITE)}</section>`)}</div>`;
}

/* ---------- 房間 ---------- */
const roomURL = () => location.origin + location.pathname + '#' + St.room;
const qr = t => { const q = S.qr(t, { minCorrectionLevel: 1 }); let d = ''; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) d += `M${x} ${y}h1v1h-1z`; return `<svg class="qr" viewBox="-3 -3 ${q.size + 6} ${q.size + 6}" role="img" aria-label="加入房間的 QR 碼" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${q.size + 6}" height="${q.size + 6}" fill="#fff"/><path d="${d}" fill="#13222b"/></svg>`; };
function roomSheet(s, close) {
  if (!St.room) return `${close}<h2>找朋友一起玩</h2><p>開一個房間，朋友用手機掃 QR 碼或打開連結就能一起操作，不用註冊。沒有房主，誰先離開、誰的手機鎖了螢幕都沒關係，回來會自動補上。</p>${btn('share', null, '開房間', 'go full')}<p class="hint">同步要經過公用的訊息伺服器（EMQX、HiveMQ、Coreflux、TBMQ）。內容用房號加密，但拿到房號的人都能操作，所以只傳給一起玩的人。</p>`;
  const N = St.net, on = N && N.on(), l = N ? [...N.peers.values()] : [], nmz = i => s && s.N[i] ? who(s, i) : '總部';
  return `${close}<h2>房間 ${St.room}</h2>${qr(roomURL())}<p class="center">掃這個 QR 碼，或在首頁輸入房號</p><div class="r wrap mid">${btn('copy', 'room', '複製連結', 'go')}${navigator.share ? btn('sendroom', null, '傳給朋友', 'bt') : ''}</div>
  <p class="lab">${on ? `現在有 ${l.length + 1} 台裝置在線` : '正在連線，連上就會自動同步'}</p><ul class="peers"><li>${nmz(U.me)}<small>這台</small></li>${map(l, p => `<li>${nmz(p.n)}</li>`)}</ul>${on ? `<p class="hint">目前走 ${N.links.filter(x => x.ok).map(x => x.name).join('、')} 連線。</p>` : ''}${!on && N && Date.now() - N.t0 > 15000 ? '<p class="warn">一直連不上的話，可能是學校或公司的網路擋住了，換成手機網路試試。動作都存在這台裝置，連上就會補傳。</p>' : ''}
  ${btn('unshare', null, '離開房間，這局留在這台裝置', 'tx')}`;
}
function waiting() {
  const t = Date.now() - St.wait, on = St.net && St.net.on(); return `<div class="in wait"><h1>房間 ${esc(St.room)}</h1><p class="lead">${on ? '連上了，正在拿這一局的資料……' : '正在連線……'}</p>${t > 12000 ? `<p class="warn">${on ? '還沒收到資料。確認房號沒打錯，並請朋友把那一局打開。這一頁開著就會繼續等。' : '連不上訊息伺服器。學校或公司的網路可能擋住了，換成手機網路試試。'}</p>` : ''}${btn('home', null, '回首頁', 'bt')}</div>`;
}

/* ---------- 彈出面板 ---------- */
function sheet(s) {
  const k = U.sheet; if (!k) return ''; const n = s && s.N[cur(s)], close = `<button class="x" data-a="close" aria-label="關閉">關閉</button>`;
  if (k.k === 'laws') return `${close}<h2>要改哪一類法律？</h2><div class="acts">${map(CATS, c => btn('law', c.id, `${c.n}<small>現在是「${LAWS[c.id][n.laws[c.id]].n}」</small>`, 'ac'))}</div>`;
  if (k.k === 'law') { const c = by(CATS, k.c), pay = S.cabCost(n, 3) + U.x, can = !lock() && n.cab < 3 && n.pp >= pay;
    return `${close}<h2>${c.n}</h2><p class="hint">推一次付 ${S.cabCost(n, 3)} 政治點，${esc(n.name)}有 ${n.pp} 點。${n.cab >= 3 ? '這回合的內閣事務用完了。' : ''}</p>${stepper('xpp', 'x', U.x, 0, 3, '多花幾點遊說，每點 +10%')}<div class="opts">${map(Object.keys(LAWS[c.id]), id => { const L = LAWS[c.id][id], on = n.laws[c.id] === id, late = (L.age || 0) > s.age; return `<div class="${on ? 'on' : ''}"><b>${L.n}</b><p>${L.d}。</p><p class="like">${map(IGS, (g, i) => L.like[i] ? `<span class="${L.like[i] > 0 ? 'pos' : 'neg'}">${g.n} ${sg(L.like[i])}</span>` : '')}</p>${on ? '<em>現行法律</em>' : late ? `<em>${AGES[L.age].n}開放</em>` : btn('vote', `${c.id},${id}`, `表決，成功率 ${S.lawChance(s, n, c.id, id, U.x)}%`, 'go sm', !can)}</div>`; })}</div>`; }
  if (k.k === 'focus') return `${close}<h2>${esc(n.name)}的國策</h2><p class="hint">換掉進行中的國策，進度會歸零。</p>${tree(s, n)}`;
  if (k.k === 'prop') return `${close}<h2>向誰示好？</h2><div class="acts">${map(S.IGO, g => btn('prop', g, `${by(IGS, g).n}<small>目前 ${sg(S.mood(s, n, g))}，勢力 ${Math.round(S.clout(s, n)[g] * 100)}%</small>`, 'ac'))}</div>`;
  if (k.k === 'spy') return `${close}<h2>間諜行動</h2><p class="hint">失敗惡名 +1。科技比對方高，成功率就高。</p>${map(S.natList(s).filter(x => x !== n), t => `<div class="rw"><div>${who(s, t.id)}<small>成功率 ${S.spyChance(s, n, t)}%</small></div><div class="r">${btn('spy', t.id + ',riot', '煽動，穩定 −1', 'bt sm')}${btn('spy', t.id + ',steal', '偷 1 張牌', 'bt sm')}</div></div>`)}`;
  if (k.k === 'take') { const w = s.wars.find(x => x.id === k.w); if (!w) return ''; const all = [...w.a, ...w.d], a = s.N[k.by] && all.includes(k.by) ? k.by : (s.step === 'C' && all.includes(S.seat(s)) ? S.seat(s) : w.a[0]), foes = w[S.sideOf(w, a) === 'a' ? 'd' : 'a'], only = foes.includes(k.from) ? [k.from] : foes, pl = S.where(s, k.at); k.by = a;
    return `${close}<h2>誰攻下了${pl ? esc(pl) : '城鎮'}？</h2><div class="chips">${map(all, i => `<button class="nat${i === a ? ' on' : ''}" data-a="tby" data-v="${i}">${flag(i)}${esc(S.nm(s, i))}</button>`)}</div>${map(only, i => `<p class="lab">從${esc(S.nm(s, i))}手上</p><div class="acts two">${btn('took', `${i},town,`, '省城', 'ac', !s.N[i].town)}${btn('took', `${i},city,`, '工業城', 'ac', !s.N[i].city)}${btn('took', `${i},city,1`, '首都<small>對方支持度 −5</small>', 'ac', !s.N[i].city)}</div>`)}`; }
  if (k.k === 'join') { const w = s.wars.find(x => x.id === k.w); if (!w) return ''; return `${close}<h2>誰參戰？</h2>${map(s.order.filter(i => !S.sideOf(w, i)), i => `<div class="rw"><div>${who(s, i)}</div><div class="r">${btn('joinw', `${w.id},${i},a`, '加入攻方', 'bt sm')}${btn('joinw', `${w.id},${i},d`, '加入守方', 'bt sm')}</div></div>`)}`; }
  if (k.k === 'endw') { const w = s.wars.find(x => x.id === k.w); if (!w) return ''; const occ = s.occ.filter(o => S.sideOf(w, o.by) && S.sideOf(w, o.from)); k.keep = k.keep || [];
    return `${close}<h2>戰爭怎麼收場？</h2><div class="acts">${btn('endx', w.id + ',a', `攻方獲勝<small>${w.goals.filter(g => w.a.includes(g.by)).map(g => by(GOALS, g.g).n).join('、') || '沒有要求'}生效</small>`, 'ac')}${btn('endx', w.id + ',d', `守方獲勝<small>${w.goals.filter(g => w.d.includes(g.by)).map(g => by(GOALS, g.g).n).join('、') || '沒有要求'}生效</small>`, 'ac')}${btn('endx', w.id + ',w', '停戰<small>沒有輸贏，條件自己談</small>', 'ac')}</div>
    ${occ.length ? `<p class="lab">被佔的城鎮預設歸還。談好要割讓的，點一下保留</p><div class="chips">${map(occ, o => `<button class="nat${k.keep.includes(o.id) ? ' on' : ''}" data-a="keepo" data-v="${o.id}">${esc(S.nm(s, o.by))}留下${esc(S.nm(s, o.from))}的${o.cap ? '首都' : o.k === 'city' ? '工業城' : '省城'}</button>`)}</div>` : ''}`; }
  if (k.k === 'room') return roomSheet(s, close);
  if (k.k === 'who') return `${close}<h2>這台裝置是誰的？</h2><p>選了國家，這支手機打開時就先看到它。祕密野心也在自己的手機上看。</p><div class="acts">${map(S.natList(s), n => btn('mew', n.id, `${flag(n.id)}${esc(n.name)}${n.who ? `<small>${esc(n.who)}</small>` : ''}`, 'ac'))}${btn('mew', '', '總部<small>放在桌上給大家看，或代替大家操作</small>', 'ac')}</div>`;
  if (k.k === 'menu') return `${close}<h2>${esc(s.name)}</h2><p class="lab">這台裝置是誰的</p><div class="chips"><button class="nat${U.me ? '' : ' on'}" data-a="me" data-v="">總部，大家共用</button>${map(s.order, i => `<button class="nat${U.me === i ? ' on' : ''}" data-a="me" data-v="${i}">${flag(i)}${esc(S.nm(s, i))}</button>`)}</div>
    <p class="hint">${rooms() ? (St.room ? `房間 ${St.room}。` : '目前只存在這台裝置。') : St.link === 'on' ? (St.can === false ? '你目前只能看。' : '已連線，其他受邀的人會即時看到變化。') : '目前只存在這台裝置。'}</p><p class="lab">國名</p>${map(S.natList(s), x => `<label class="fld inl">${flag(x.id)}<input id="rn-${x.id}" data-rn="${x.id}" value="${esc(x.name)}" maxlength="10"${lock() ? ' disabled' : ''}></label>`)}
    <div class="acts">${rooms() ? btn('sheet', 'room', '找朋友一起玩<small>開房間，朋友掃 QR 碼加入</small>', 'ac') : ''}${btn('copy', 'dump', '複製存檔碼<small>貼到別台裝置接著玩</small>', 'ac')}${btn('sheet', 'load', '貼上存檔碼<small>會另開一局，不影響這局</small>', 'ac')}${btn('home', null, '離開這局<small>隨時可以從首頁回來</small>', 'ac')}</div>`;
  if (k.k === 'load' || k.k === 'paste') return `${close}<h2>${k.k === 'load' ? '貼上存檔碼' : '貼上地圖碼'}</h2><textarea id="paste" rows="5" placeholder="貼在這裡"></textarea>${btn(k.k === 'load' ? 'doload' : 'dopaste', null, '載入', 'go')}`;
  if (k.k === 'code') return `${close}<h2>複製這段文字</h2><p class="hint">瀏覽器不讓網頁直接複製，請長按全選。</p><textarea id="codebox" rows="6" readonly>${esc(k.t)}</textarea>`;
  if (k.k === 'del') return `${close}<h2>刪除「${esc((St.games[k.id] || {}).name || '這局')}」？</h2><p>刪掉就找不回來了。${St.cloud.has(k.id) ? '其他人那邊也會一起刪掉。' : (St.games[k.id] || {}).room ? '只刪這台裝置的，房間裡其他人不受影響。' : ''}</p>${btn('delx', k.id, '刪除', 'go')}`;
  if (k.k === 'num') { const m = S.decode(shopState().code), c = m.c[k.c]; return `${close}<h2>放哪個數字？</h2><div class="nums">${map([2, 3, 4, 5, 6, 8, 9, 10, 11, 12], v => `<button data-a="setn" data-v="${v}" class="${c.n === v ? 'on' : ''}"><svg viewBox="-22 -22 44 44" width="52" height="52" aria-label="${v}">${S.token(v, 20)}</svg></button>`)}</div><div class="r wrap">${btn('setn', 0, '不放數字', 'bt')}${btn('setg', '', c.g ? '拿掉守軍' : '放 2 個中立守軍', 'bt')}</div>`; }
  return '';
}

/* ---------- 繪製 ---------- */
const last = {};
function put(id, html) { const el = $('#' + id); if (last[id] === html && el.innerHTML) return; last[id] = html; const f = document.activeElement, fid = f && el.contains(f) && f.id ? f.id : null, pos = fid && 'selectionStart' in f ? [f.selectionStart, f.selectionEnd] : null, open = [...el.querySelectorAll('details[data-k][open]')].map(d => d.dataset.k); el.innerHTML = html; open.forEach(k => { const d = el.querySelector(`details[data-k="${k}"]`); if (d) d.open = true; }); if (fid) { const g = document.getElementById(fid); if (g) { g.focus({ preventScroll: true }); if (pos && pos[0] != null) try { g.setSelectionRange(pos[0], pos[1]); } catch (e) { /* 下拉選單沒有游標 */ } } } }
let heroMap = '';
function paint() {
  const s = St.state, b = document.body, full = U.page === 'rules' || !s;
  if (!s && !heroMap) heroMap = S.mapSVG(S.gen('r-ea', 4, 5), { pad: 0, nats: NATS.map(n => n.id) });
  const wt = !s && St.wait; b.className = (s ? 'game' : 'front') + (U.page === 'rules' ? ' ruling' : '') + (s && s.ww && !s.over ? ' ww' : '') + (wide.matches ? ' wide' : '');
  put('top', s && U.page !== 'rules' ? head(s) : '');
  if (U.page === 'rules') { put('left', rules()); put('right', ''); }
  else if (wt) { put('left', waiting()); put('right', ''); }
  else if (!s) { put('left', U.page === 'pick' ? `<div class="in">${picker()}</div>` : U.page === 'shop' ? `<div class="in"><div class="rtop">${btn('home', null, '回首頁', 'tl')}</div>${shop(null)}</div>` : U.setup ? setup() : home()); put('right', ''); }
  else {
    const T = { room, nat: nation, mkt: market, war, map: mapTab };
    if (wide.matches) { const t = U.tab === 'room' ? (s.map ? 'map' : 'nat') : U.tab; put('left', room(s)); put('right', T[t](s)); }
    else { put('left', (T[U.tab] || room)(s)); put('right', ''); }
  }
  put('go', s && !full && (U.tab === 'room' || wide.matches) ? goBar(s) : '');
  put('nav', s && !full ? nav(s) : '');
  const d = $('#sheet'), h = sheet(s); if (h) { put('sheet', h); if (!d.open) d.showModal(); } else if (d.open) d.close();
  mount();
}
let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { e.className = ''; }, 3200); }
const topNow = side => { if (wide.matches && St.state) { if (side !== 'left') $('#right').scrollTop = 0; if (side !== 'right') $('#left').scrollTop = 0; } else scrollTo(0, 0); };
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('已複製。'); } catch (e) { U.sheet = { k: 'code', t }; paint(); } }

/* ---------- 動作 ---------- */
const wsPush = code => { const w = shopState(); w.h = (w.h || []).concat([[w.code, w.nat]]).slice(-30); w.code = code; };
/* 換到真實戰場時帶入當年的國名和特質，自己改過的不動 */
const casting = () => { const u = U.setup, th = thOf(u.map); u.nats.forEach((n, i) => { if (n.mod) return; const w = u.map === 'own' && U.ws && U.ws.nat, d = th && i < u.np ? natOf(th, u.np, i) : [(w && w[i]) || NATS[i].n, ['land', 'sea', 'ind', 'merch'][i]]; n.name = d[0]; n.trait = d[1]; }); };
const regen = () => { const u = U.setup; casting(); u.code = u.map === 'free' ? null : u.map === 'own' ? (U.ws ? (u.riv ? U.ws.code : dry(U.ws.code)) : null) : S.encode(make(u.map, u.np, u.seed, !!u.riv)); };
/* 把地圖上的河拿掉。河流板塊的沼澤沒了，改放沙漠 */
const dry = code => { const m = S.decode(code); if (!m || !m.rv) return code; m.rv.forEach(v => { if (v.pc) v.p.forEach(k => { if (m.c[k].t === 'b') m.c[k].t = 'd'; }); }); delete m.rv; return S.encode(m); };
/* 在工坊畫河：U.rd 是正在畫的這條，由上游到下游 */
const drawRiver = k => {
  const w = shopState(), m = S.decode(w.code), L = S.layout(m.rows), t = m.c[k].t, q = U.rd || [], e = q[q.length - 1], here = (m.rv || []).filter(v => v.p.includes(k)), end = say => { U.rd = null; if (say) toast(say); paint(); }, land = t && !'sx'.includes(t);
  const cur1 = q.length > 1 ? (m.rv || []).findIndex(v => v.p.join() === q.join()) : -1;
  if (!q.length) { if (!land) return toast('源頭要在陸地上。'); const v = here.find(x => x.p[x.p.length - 1] === k && x.b == null && !x.pc && (m.rv || []).every(o => o === x || !o.p.includes(k))); if (here.length && !v) return toast('這格已經有河。支流要從別的格子開始，往這裡畫。'); U.rd = v ? v.p.slice() : [k]; return paint(); }
  if (k === e) { if (q.length < 2) return end(); const v = m.rv[cur1]; if (v) { const u = S.DIR[S.edgeOf(L, q[q.length - 2], e)], l = S.DIR.map((d, i) => [d[0] * u[0] + d[1] * u[1] * .75, i]).filter(x => { const j = S.nextTo(L, e, x[1]); return j == null || m.c[j].t === 'x'; }).sort((a, b) => b[0] - a[0])[0]; if (l && l[0] > 0) { v.b = l[1]; wsPush(S.encode(m)); } } return end(`${v ? v.n : '河'}畫好了。`); }
  if (!L[e].nb.includes(k)) return toast('河要一格接一格，請點旁邊的格子。'); if (q.includes(k)) return toast('河不能流回自己。'); if (!t || t === 'x') return toast('河不能流到空格。');
  m.rv = m.rv || []; if (cur1 >= 0) m.rv[cur1].p.push(k); else m.rv.push({ n: ['青河', '白河', '沙河', '玉河', '清水河', '黑水河'].find(n => !m.rv.some(v => v.n === n)) || '新河', p: q.concat(k) }); const n = (cur1 >= 0 ? m.rv[cur1] : m.rv[m.rv.length - 1]).n; wsPush(S.encode(m));
  if (t === 's') return end(`${n}流進海裡，畫好了。`); if (here.length) return end(`${n}匯入${here[0].n}，畫好了。`); U.rd = q.concat(k); paint();
};
const A = {
  tab(v) { U.tab = v; U.page = null; U.peek = null; paint(); topNow('right'); }, page(v) { U.page = v || null; paint(); topNow(); }, view(v) { U.view = v; paint(); },
  go(v) { if (v === 'mkt') U.tab = 'mkt'; else { U.tab = 'war'; U.seg = 'bat'; } const s = St.state; if (s.step === 'C') { U.nat = S.seat(s); if (v === 'bat' && U.bt.a !== U.nat) { U.bt = newBt(); U.bt.a = U.nat; } } U.cart = {}; paint(); topNow('right'); },
  thgo(v) { U.setup = newSetup(); U.setup.map = v; regen(); paint(); topNow(); }, globe() { if (U.setup) U.setup = null; U.page = 'pick'; if (St.state) U.tab = 'map'; paint(); topNow('right'); },
  frame(v) { pkState().f = v; pkLive = null; paint(); }, zoom(v) { pkMove(0, 0, +v > 0 ? 1.25 : .8); }, turn(v) { pkMove(0, 0, 0, +v); },
  frameok() { const q = pkState(), w = shopState(), m = S.geo.fromFrame(q.g, FRAMES[q.f].r, w.np, seed(), ['base', 'sf', 'tda']); if (!m) return toast('地形資料還在載入，等一下再按。'); if (w.code) wsPush(S.encode(m)); w.id = 'geo'; w.nat = cityOf(m, w.np); U.page = 'shop'; U.view = 'tile'; paint(); topNow('right'); const b = $('.mapbox'); if (b) b.scrollIntoView({ block: 'center' }); },
  home() { U.setup = null; U.page = null; U.sheet = null; U.tab = 'room'; St.open(null); topNow(); },
  setup() { U.setup = newSetup(); U.setup.np = 4; regen(); paint(); topNow(); }, newwith() { U.setup = newSetup(); U.setup.np = shopState().np; U.setup.map = 'own'; regen(); U.page = null; paint(); topNow(); },
  snp(v) { U.setup.np = +v; if (U.setup.map !== 'own') regen(); else casting(); paint(); }, slen(v) { U.setup.len = v; U.setup.rolls = 0; paint(); }, srl(v, d) { const u = U.setup; u.rolls = S.clamp((u.rolls || LENS[u.len].rolls) + d, 3, 8); paint(); }, smap(v) { U.setup.map = v; regen(); paint(); }, sre() { U.setup.seed = seed(); regen(); paint(); }, stg(v) { U.setup[v] = !U.setup[v]; if (v === 'riv') regen(); paint(); },
  start() { const u = U.setup; if (!u.nats.slice(0, u.np).every(n => n.name.trim())) return toast('每個國家都要有名字。'); U.setup = null; U.tab = 'room'; U.nat = null; U.cart = {}; U.bt = newBt(); U.dp = { d: null, g: [] };
    St.create({ name: u.name.trim() || '戰局', len: u.len, rolls: u.rolls || LENS[u.len].rolls, amb: u.amb, nuke: u.nuke, riv: u.riv && (!u.code || S.decode(u.code).rv) ? 1 : 0, seed: seed(), map: u.code, nats: u.nats.slice(0, u.np).map(n => ({ id: n.id, name: n.name.trim(), who: n.who.trim(), trait: n.trait })) }); topNow(); },
  open(v) { U.tab = 'room'; U.nat = null; U.sel = null; St.open(v); topNow(); }, del(v) { U.sheet = { k: 'del', id: v }; paint(); }, delx(v) { U.sheet = null; St.remove(v); paint(); },
  next() { const s = St.state, st = s.step; U.nat = U.me; U.cart = {}; U.peek = null; act('next', { at: S.at(s), seed: seed() }); if (St.state.step === 'C') U.nat = S.seat(St.state); if (st === 'E' || St.state.step === 'E') U.dp = { d: null, g: [] }; paint(); topNow('left'); },
  undo() { const a = lock() ? null : St.undo(); toast(a ? '已退回一步。' : '沒有可以復原的動作。'); },
  nat(v) { U.nat = v; U.cart = {}; U.peek = null; if (U.dp.d === v) U.dp.d = null; paint(); }, see(v) { U.nat = v; U.tab = 'nat'; paint(); topNow('right'); }, me(v) { U.me = v || null; U.nat = v || null; St.LS.set('me', U.me); if (St.net) St.net.hi(); paint(); }, mew(v) { U.sheet = null; A.me(v); },
  share() { const c = St.share(); if (!c) return toast('這個瀏覽器不能開房間。'); paint(); }, unshare() { St.unshare(); U.sheet = null; toast('已離開房間。這局還在這台裝置上。'); paint(); }, sendroom() { navigator.share({ title: '鋼鐵列島', text: `一起玩鋼鐵列島，房號 ${St.room}`, url: roomURL() }).catch(() => {}); },
  evwin(v) { act('evwin', { n: v }); }, evfail(v) { act('evfail', { n: v }); }, rail(v) { act('rail', { n: St.state.title.rail === v ? null : v }); },
  sheet(v) { U.x = 0; U.sheet = { k: v }; paint(); }, close() { U.sheet = null; paint(); }, law(v) { U.x = 0; U.sheet = { k: 'law', c: v }; paint(); }, xpp(v, d) { U.x = S.clamp(U.x + d, 0, 3); paint(); },
  vote(v) { const [c, id] = v.split(','), n = cur(St.state); U.sheet = null; act('law', { n, cat: c, to: id, x: U.x, roll: roll100() }); const r = St.state.N[n].res; if (r) toast(r.ok ? `「${r.n}」通過。` : `「${r.n}」沒過。`); },
  cab(v) { act('cab', { n: cur(St.state), k: v }); }, prop(v) { U.sheet = null; act('cab', { n: cur(St.state), k: 'prop', g: v }); }, spy(v) { const [t, w] = v.split(','); U.sheet = null; act('cab', { n: cur(St.state), k: 'spy', to: t, w, roll: roll100() }); },
  fc(v) { U.sheet = null; act('focus', { n: cur(St.state), f: v }); toast(`開始推動「${by(FOCUS, v).n}」。`); }, rush(v) { act('rush', { n: v }); },
  cnt(v, d) { const [n, k] = v.split('.'); act('cnt', { n, k, v: St.state.N[n][k] + d }); }, adj(v, d) { const [n, k] = v.split('.'); act('adj', { n, k, d }); },
  peek(v) { U.peek = v || null; paint(); }, amb(v) { act('amb', { n: cur(St.state), i: +v }); }, ambok(v) { act('ambok', { n: v, v: !St.state.N[v].ambOk }); },
  cart(v, d) { U.cart[v] = S.clamp((U.cart[v] || 0) + d, -9, 9); const n = St.state.N[cur(St.state)]; if (n.tr[v] === 'b' && U.cart[v] < 0 || n.tr[v] === 's' && U.cart[v] > 0) U.cart[v] = 0; paint(); }, clear() { U.cart = {}; paint(); },
  deal() { const l = Object.entries(U.cart).filter(x => x[1]); U.cart = {}; act('trade', { n: cur(St.state), l }); topNow(); }, port(v) { const n = St.state.N[cur(St.state)]; act('port', { n: n.id, g: v, v: !n.ports[v] }); },
  seg(v) { U.seg = v; paint(); }, dpd(v) { U.dp.d = v; paint(); }, dpg(v) { const g = U.dp.g, i = g.indexOf(v); if (i >= 0) g.splice(i, 1); else g.push(v); paint(); },
  dpgo() { const s = St.state; act('play', { a: cur(s), d: U.dp.d, goals: U.dp.g.slice(), end: Date.now() + 120000 }); act('counter', { g: 'free' }); U.dp = { d: null, g: [] }; paint(); topNow(); },
  dpwar() { act('war', { a: cur(St.state), d: U.dp.d, g: U.dp.g[0] }); U.dp = { d: null, g: [] }; paint(); }, ctr(v) { act('counter', { g: v }); }, side(v) { const [n, k] = v.split(','); act('side', { n, v: k }); },
  pick(v) { const [w, k] = v.split(','); act('pick', { w, v: k }); toast('已決定，別人看不到。'); }, pick0(v) { act('pick', { w: v, v: null }); }, fin() { act('fin', {}); topNow(); },
  bloc(v) { const w = St.state.wars.find(x => x.id === 'ww'); act('bloc', { n: v, v: w.a.includes(v) ? 'd' : 'a' }); }, freed(v) { act('freed', { o: v }); },
  here(v) { const s = St.state, m = S.mapOf(s), k = +v, c = m.c[k], h = holder(s, m, k), g = guard(s, m, k), a = s.step === 'C' ? S.seat(s) : cur(s); U.bt = newBt(); Object.assign(U.bt, { a, at: k, ter: terOf(c.t), d: g ? 'x' : h && h !== a ? h : null }); if (S.riverAt(s, k).length) U.bt.A = { river: true }; if (g) U.bt.D = { l1: g }; U.nat = a; U.tab = 'war'; U.seg = 'bat'; paint(); topNow('right'); }, nowhere() { U.bt.at = null; paint(); }, flag(v) { const [c, n] = v.split(','); act('flag', { c: +c, n }); },
  takeat(v) { const s = St.state, m = S.mapOf(s), h = holder(s, m, +v), w = s.wars.find(x => S.sideOf(x, h)); if (!w) return; U.sheet = { k: 'take', w: w.id, at: +v, from: h }; paint(); }, take(v) { const x = St.state.bat, s = St.state; U.sheet = { k: 'take', w: v, at: x && x.r === s.round && x.b.at != null ? x.b.at : null }; paint(); }, tby(v) { U.sheet.by = v; paint(); }, took(v) { const [f, k, c] = v.split(','), by1 = U.sheet.by, at = U.sheet.at; U.sheet = null; act('take', { by: by1, from: f, k, cap: !!c, at }); toast('已登記。把你的一段路斜放在那座城鎮上。'); },
  join(v) { U.sheet = { k: 'join', w: v }; paint(); }, joinw(v) { const [w, n, k] = v.split(','); U.sheet = null; act('join', { w, n, v: k }); }, endw(v) { U.sheet = { k: 'endw', w: v }; paint(); }, keepo(v) { const k = U.sheet.keep, i = k.indexOf(v); if (i >= 0) k.splice(i, 1); else k.push(v); paint(); }, endx(v) { const [w, k] = v.split(','), keep = U.sheet.keep; U.sheet = null; act('end', { w, v: k, keep }); topNow(); },
  pact(v) { act('pact', { k: v, a: cur(St.state), b: U.dp.d }); }, unpact(v) { const s = St.state, p = s.pacts.find(x => x.id === v), n = cur(s); act('unpact', { p: v, by: [p.a, p.b].includes(n) ? n : p.a }); },
  bta(v) { const d = U.bt.d; U.bt.a = v; if (d === v) U.bt.d = null; U.bt.A = U.bt.A.river ? { river: true } : {}; paint(); }, btd(v) { U.bt.d = v; U.bt.D = {}; paint(); }, ter(v) { const o = U.bt.ter; U.bt.ter = v; if (o !== v) U.bt.at = null; if ((o === 'sea') !== (v === 'sea')) { U.bt.A = {}; U.bt.D = {}; } paint(); }, dir(v) { U.bt.dir = +v; if (!S.tacOk(U.bt, U.bt.ta)) U.bt.ta = 0; paint(); },
  u(v, d) { const [k, t] = v.split('.'), o = U.bt[k]; o[t] = S.clamp((o[t] || 0) + d, 0, 6); if (!S.tacOk(U.bt, U.bt.ta)) U.bt.ta = 0; paint(); }, tg(v) { const [k, t] = v.split('.'); if (!k) U.bt[t] = !U.bt[t]; else { U.bt[k][t] = !U.bt[k][t]; if (t === 'amph') { U.bt.dir = 1; U.bt.A.fl = 0; U.bt.A.river = !U.bt.A.amph && S.riverAt(St.state, U.bt.at).length > 0; } } if (!S.tacOk(U.bt, U.bt.ta)) U.bt.ta = 0; paint(); },
  ta(v) { U.bt.ta = +v; paint(); }, td(v) { U.bt.td = +v; paint(); }, hd(v, d) { U.bt[v] = S.clamp(U.bt[v] + d, 2, 12); paint(); },
  fight() { const b = U.bt; act('battle', { b: JSON.parse(JSON.stringify({ a: b.a, d: b.d, ter: b.ter, dir: b.dir, A: b.A, D: b.D, at: b.at })), ta: b.ta, td: b.d === 'x' ? Math.floor(rnd() * 3) : b.td, ra: b.hand ? [b.ha, 0] : [d6(), d6()], rd: b.hand ? [b.hd, 0] : [d6(), d6()] }); const k = U.bt; U.bt = newBt(); U.bt.a = k.a; U.bt.d = k.d; paint(); topNow('right'); }, trap(v) { act('trap', { no: +v }); },
  shop(v) { if (v === 'edit') { U.ws = { id: 'own', np: St.state.order.length, code: St.state.map, h: [] }; U.rd = null; U.page = 'shop'; } else U.page = null; paint(); topNow(); },
  ps(v) { const w = shopState(); wsPush(S.encode(make(v, w.np, seed()))); w.id = v; w.nat = null; U.rd = null; paint(); }, blank(v) { const w = shopState(); wsPush(S.encode(S.blank(v))); w.id = 'x' + v; w.nat = null; paint(); }, wnp(v) { const w = shopState(); w.np = +v; if (U.page === 'pick') { paint(); return; } if (preOf(w.id) || w.id === 'geo') A.re(); else paint(); },
  re() { const w = shopState(); if (w.id === 'geo') { const q = pkState(), rows = FRAMES[q.f].r, go = () => { const m = S.geo.fromFrame(q.g, rows, w.np, seed(), ['base', 'sf', 'tda']); if (m) { wsPush(S.encode(m)); w.nat = cityOf(m, w.np); } paint(); }; if (S.WORLD) go(); else loadWorld().then(go); return; } wsPush(S.encode(make(w.id, w.np, seed()))); U.rd = null; paint(); },
  fill() { const w = shopState(); wsPush(S.encode(S.fill(S.decode(w.code), seed(), boxes()))); paint(); }, wundo() { const w = shopState(); if (w.h && w.h.length) [w.code, w.nat] = w.h.pop(); U.rd = null; paint(); }, br(v) { U.brush = v; U.rd = null; paint(); },
  /* 河：工坊裡加減，或補進正在玩的這局 */
  rvdel(v) { const w = shopState(), m = S.decode(w.code), x = m.rv[+v]; if (x.pc) x.p.forEach(k => { if (m.c[k].t === 'b') m.c[k].t = 'd'; }); m.rv.splice(+v, 1); U.rd = null; wsPush(S.encode(m)); paint(); }, rvnone() { U.rd = null; wsPush(dry(shopState().code)); paint(); },
  rvauto() { const w = shopState(), m = S.decode(dry(w.code)); S.streams(m, seed(), false); U.rd = null; if (!m.rv) return toast('找不到能從山上流到海的路，用「畫河」自己畫一條。'); wsPush(S.encode(m)); paint(); },
  rvreal() { const w = shopState(), m = S.decode(w.code), put = r => { U.rd = null; if (!r) return toast('地形資料載不下來。確認網路後再按一次。'); if (!m.rv) return toast('這裡沒有夠長的河。'); wsPush(S.encode(m)); paint(); }, r = S.geo.addRivers(m); if (r) put(r); else loadWorld().then(() => put(S.geo.addRivers(m))); },
  addriv() { const s = St.state, m = S.decode(s.map), put = () => { if (!m.rv) return toast(m.geo ? '這裡沒有夠長的河。' : '這張圖排不出河。'); if (act('riv', { code: S.encode(m) })) { toast(`標出 ${m.rv.length} 條河。怎麼擺，看下面的清單。`); paint(); } };
    if (!m.geo) { S.streams(m, seed(), false); return put(); } if (S.geo.addRivers(m)) return put(); loadWorld().then(() => { if (S.geo.addRivers(m)) put(); else toast('地形資料載不下來。確認網路後再按一次。'); }); },
  noriv() { const m = S.decode(St.state.map); delete m.rv; act('riv', { code: S.encode(m) }); },
  cell(v) { if (U.page !== 'shop' && St.state && St.state.map) { U.sel = U.sel === +v ? null : +v; return paint(); } if (U.brush === 'v') return drawRiver(+v); const w = shopState(), m = S.decode(w.code), c = m.c[+v]; if (U.brush === 'n') { if (!c.t || c.t === 's') return toast('先放陸地，再放數字。'); U.sheet = { k: 'num', c: +v }; return paint(); } if (U.brush === 'x') Object.assign(c, { t: null, n: 0, g: 0, h: null }); else { c.t = U.brush; if ('sd'.includes(c.t)) c.n = 0; } m.p = m.p.filter(p => m.c[p.k].t === 's' && m.c[p.d].t && m.c[p.d].t !== 's'); if (m.n !== '自訂') m.n = m.n.replace(/改?$/, '改').slice(0, 16); wsPush(S.encode(m)); paint(); },
  setn(v) { const m = S.decode(shopState().code), c = m.c[U.sheet.c]; c.n = +v; wsPush(S.encode(m)); U.sheet = null; paint(); }, setg() { const m = S.decode(shopState().code), c = m.c[U.sheet.c]; c.g = c.g ? 0 : 2; wsPush(S.encode(m)); U.sheet = null; paint(); },
  box(v) { const b = boxes(), i = b.indexOf(v); if (i >= 0) b.splice(i, 1); else b.push(v); St.LS.set('boxes2', b.length ? b : ['base']); paint(); }, usemap() { act('map', { code: shopState().code }); U.page = null; paint(); topNow(); },
  copy(v) { copy(v === 'room' ? roomURL() : v === 'dump' ? St.dump() : v === 'map' ? St.state.map : shopState().code); }, dopaste() { const m = S.decode($('#paste').value); if (!m) return toast('這段不是地圖碼。'); wsPush(S.encode(m)); U.ws.id = 'own'; U.ws.nat = null; U.sheet = null; paint(); }, doload() { if (!St.load($('#paste').value)) return toast('這段不是存檔碼。'); U.sheet = null; U.tab = 'room'; paint(); topNow(); },
  toc(v) { const e = document.getElementById('r-' + v); if (e) e.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (!f) return; if (b.tagName === 'A') e.preventDefault(); f(b.dataset.v, b.dataset.d ? +b.dataset.d : 0); });
document.addEventListener('input', e => { const t = e.target; if (U.setup) { if (t.id === 'sname') U.setup.name = t.value; if (t.dataset.f) { U.setup.nats[+t.dataset.i][t.dataset.f] = t.value; if (t.dataset.f !== 'who') U.setup.nats[+t.dataset.i].mod = 1; if (t.dataset.f === 'trait') $('#sd' + t.dataset.i).textContent = TRAITS[t.value].d + '。'; } last.left = null; } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'joinf') { const c = S.Net.good($('#code').value); if (c.length !== S.Net.LEN) return toast('房號是 6 個英文字母和數字。'); U.tab = 'room'; St.join(c); topNow(); }
  if (e.target.id === 'findf') { const v = $('#find').value; loadWorld().then(ok => { if (!ok) return toast('地形資料載不下來。'); const q = S.geo.find(v); if (!q) return toast(`找不到「${v.trim()}」。試試附近的大城市或國名。`); const g = pkState().g; g.lon = q.lon; g.lat = q.lat; g.w = q.z ? Math.min(27, q.z) : Math.min(g.w, 2); pkLive = null; $('#find').blur(); mount(); }); } });
document.addEventListener('click', e => { const c = e.target.closest('canvas[data-atlas]'); if (!c || c.dataset.atlas !== 'game' && c.dataset.atlas !== 'shop') return; const r = c.getBoundingClientRect(), k = S.atlas.hit(c, e.clientX - r.left, e.clientY - r.top); if (k >= 0) A.cell(k); });
document.addEventListener('change', e => { const t = e.target; if (t.dataset.rn && t.value.trim()) act('name', { n: t.dataset.rn, name: t.value.trim() }); });
$('#sheet').addEventListener('close', () => { if (U.sheet) { U.sheet = null; } last.sheet = null; });
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') { U.sheet = null; paint(); } });
wide.addEventListener('change', paint);
setInterval(() => { const c = $('#clock'); if (!c) return; const l = Math.max(0, Math.ceil((+c.dataset.end - Date.now()) / 1000)); c.textContent = l ? `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` : '時間到'; }, 500);

/* ---------- 啟動 ---------- */
$('#defs').innerHTML = S.artDefs();
U.me = St.LS.get('me');
const boot = d => { if (d && d.u) { ['tab', 'page', 'nat', 'seg', 'setup', 'bt', 'dp', 'ws', 'cart'].forEach(k => { if (d.u[k] !== undefined) U[k] = d.u[k]; }); } setInterval(() => { if (St.wait || (St.net && !St.net.on())) paint(); }, 4000);
  St.start(why => { if (why === 'open' && St.room && St.state && !U.me && !St.state.over && St.LS.get('asked') !== St.room) { St.LS.set('asked', St.room); if (St.net && !St.own.length) U.sheet = { k: 'who' }; } if (why === 'remote' && St.state && St.state.step === 'C' && !U.me) U.nat = null; paint(); }); paint(); };
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ u: { tab: U.tab, page: U.page, nat: U.nat, seg: U.seg, setup: U.setup, bt: U.bt, dp: U.dp, ws: U.ws, cart: U.cart } }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.SILUI = { U, paint };
})();
