/* 鋼鐵列島：首頁、開新局、規則書、房間，還有把每一頁畫出來。遊戲畫面在 play.js 和 pages.js。 */
(function () {
'use strict';
const K = window.SIL.kit, { S, St, VER, $, wide, seed, sg, map, newBt, U, flag, who, btn, CN, cost, stepper, fold, closeX, lock, names, toast, A, act, topNow, esc, mine, nm, view, mapBox, rivers, readout, shop, picker, mount, thOf, preOf, THEATRES, make, natOf, dry, SITE, rooms } = K;
const { NATS, AGES, LENS, TRAITS, TRACKS, TERRAIN, TAC_A, TAC_D, TAC, RESULTS, COSTS, PRESETS } = S;

/* ---------- 頁首：年份，和每一國有多少錢 ---------- */
const yearMark = y => { const a = String(y); return `<div class="yr num" aria-label="${y} 年"><small>${a.slice(0, 2)}</small>${a.slice(2)}</div>`; };
/* 同一間房裡有人的網頁還是舊的，規則會對不起來：一台打仗、一台和平。
   這台比較舊，就趁沒在忙的時候自己重新整理一次；還是舊的，就留著按鈕請人按 */
const renew = () => { const v = St.net && St.net.stale(); if (!v || !v.me || U.sheet || U.mode || document.hidden || document.querySelector('dialog[open]')) return; try { if (sessionStorage.getItem('sil.renew') === VER) return; sessionStorage.setItem('sil.renew', VER); } catch (e) { return; } location.reload(); };
const stale = () => { const v = St.net && St.net.stale(); return !v ? '' : v.me ? `<p class="link">網站更新了。${btn('reload', null, '重新整理', 'tx in')}</p>` : v.old ? '<p class="link">有人的網頁還是舊的。請大家都重新整理一次。</p>' : ''; };
function head(s) {
  const V = s.cfg.v3, M = V ? mine() : [], now = s.step === 'C' ? S.seat(s) : null, n = St.net && St.net.on() ? St.net.peers.size + 1 : 0, link = St.room ? n ? `${n} 台連線` : '連線中…' : rooms() ? '' : { wait: '連線中斷' }[St.link] || '';
  return `<div class="bar">${yearMark(s.year)}<div class="ttl"><b>第 ${s.round} 回合</b><span>共 ${s.last} 回合，${AGES[s.age].n}</span></div><div class="tools">${link ? btn('sheet', rooms() ? 'room' : 'menu', link, 'tl ln') : ''}${btn('page', 'rules', '規則', 'tl')}${btn('sheet', 'menu', '選單', 'tl')}</div></div>
  <div class="nts" style="--n:${s.order.length}">${map(s.order, i => { const x = s.N[i]; return `<button class="nt${i === now ? ' on' : ''}${M.length && M.length < s.order.length && M.includes(i) ? ' you' : ''}" data-a="nation" data-v="${i}" style="--c:${S.NC[i]}" aria-label="${nm(s, i)}${V ? `，錢 ${x.gold} 英鎊` : ''}，${S.vp(s, x).v} 分${V && S.warsOf(s, i).length ? '，正在打仗' : ''}${s.out && s.out[i] ? '，現在不在' : ''}"><span class="nn"><i class="flag${'white orange'.includes(i) ? ' dk' : ''}" style="--c:${S.NC[i]}"></i>${nm(s, i)}</span>${V && S.warsOf(s, i).length ? '<i class="wr" aria-hidden="true">戰</i>' : ''}${V ? `<b class="num">£${x.gold}</b>` : ''}<small>${S.vp(s, x, s.over).v} 分${s.out && s.out[i] ? '，不在' : ''}</small></button>`; })}</div>${stale()}${lock() ? '<p class="link">你目前只能看。要一起玩，請開局的人在分享選單用 email 把你加成編輯者。</p>' : ''}`;
}
const TABS = [['map', '地圖'], ['mkt', '市場'], ['nat', '國家'], ['world', '世界']];
const TI = { map: '<path d="M12 3l7.500 4.300v9.400L12 21l-7.500-4.300V7.300Z"/><path d="M12 8v8M8 10l8 4M16 10l-8 4"/>', mkt: '<path d="M4 20V10M10 20V5M16 20v-8M21 20H2"/>', nat: '<path d="M3 20h18M5 20v-9M10 20v-9M14 20v-9M19 20v-9M3 10l9-6 9 6Z"/>', world: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c6 6 6 12 0 18M12 3c-6 6-6 12 0 18"/>' };
const nav = s => map(TABS, ([k, n]) => `<button data-a="tab" data-v="${k}" class="${U.tab === k ? 'on' : ''}"${U.tab === k ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${TI[k]}</svg>${k === 'map' && !S.mapOf(s) ? '戰情' : n}${k === 'map' && U.tab !== 'map' && (K.asked(s) || K.turn(s)) ? '<i class="dot"></i>' : ''}</button>`);

/* ---------- 首頁 ---------- */
let heroMap = '';
const joinBox = () => rooms() ? `<section><h2>加入朋友的房間</h2><form class="find" id="joinf"><input id="code" placeholder="6 個字的房號" aria-label="房號" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6"><button class="go">加入</button></form></section>` : '';
function home() {
  const gs = Object.values(St.games).sort((a, b) => b.at - a.at).slice(0, 8), row = g => `<div class="rw"><button class="gm" data-a="open" data-v="${esc(g.id)}"><b>${esc(g.name)}</b><small>${g.nats.map(esc).join('、')}${g.y ? `，${g.over ? '已結束' : '玩到 ' + g.y + ' 年'}` : ''}${g.room ? `，房間 ${esc(g.room)}` : ''}</small></button>${btn('del', g.id, '刪除', 'tx')}</div>`;
  return `<section class="hero"><div class="art">${heroMap}</div><div class="cap"><h1>鋼鐵列島</h1><p>用你的卡坦島，在真實的地圖上當一個國家。蓋城市、做買賣、談條約，也可以開戰。</p><div class="r wrap">${btn('setup', null, '開始玩', 'go')}${btn('page', 'rules', '規則', 'bt')}</div></div></section>
  <div class="in">${gs.length ? `<section><h2>繼續玩</h2><div class="tbl">${map(gs.slice(0, 3), row)}</div>${gs.length > 3 ? fold('more', `其他 ${gs.length - 3} 局`, `<div class="tbl">${map(gs.slice(3), row)}</div>`) : ''}</section>` : ''}${joinBox()}
  <p class="foot">${btn('page', 'shop', '自己做地圖', 'tx in')}　玩家自製的規則，和 CATAN 沒有關係。板塊、棋子和卡片用你自己的桌遊。</p></div>`;
}

/* ---------- 開新局：一次問一題 ---------- */
const newSetup = () => ({ i: 0, name: `${new Date().getMonth() + 1} 月 ${new Date().getDate()} 日的戰局`, np: 4, way: 'one', len: 'std', grace: true, rolls: 0, amb: true, nuke: true, riv: true, map: 'r-eu', seed: seed(), code: null, nats: NATS.map((n, i) => ({ id: n.id, name: n.n, who: '', trait: ['land', 'sea', 'ind', 'merch'][i] })) });
const LD = { std: '12 回合，大約 3 到 4 小時', short: '8 回合，大約 2 到 3 小時', blitz: '6 回合，2 小時內。一開始就有坦克和飛機' };
/* 換到真實戰場時帶入當年的國名和特質，自己改過的不動 */
const casting = () => { const u = U.setup, th = thOf(u.map); u.nats.forEach((n, i) => { if (n.mod) return; const w = u.map === 'own' && U.ws && U.ws.nat, d = th && i < u.np ? natOf(th, u.np, i) : [(w && w[i]) || NATS[i].n, ['land', 'sea', 'ind', 'merch'][i]]; n.name = d[0]; n.trait = d[1]; }); };
const regen = () => { const u = U.setup; casting(); u.code = u.map === 'free' ? null : u.map === 'own' ? (U.ws ? (u.riv ? U.ws.code : dry(U.ws.code)) : null) : S.encode(make(u.map, u.np, u.seed, !!u.riv)); };
const two = (a, l, on) => `<div class="acts big2">${map(l, ([v, t, d]) => btn(a, v, `${t}<small>${d}</small>`, 'ac' + (on === v ? ' on' : '')))}</div>`;
function setup() {
  const u = U.setup, m = S.decode(u.code), P = preOf(u.map), dots = `<ol class="wdots" aria-label="第 ${u.i + 1} 題，共 4 題">${map([0, 1, 2, 3], i => `<li class="${i === u.i ? 'on' : i < u.i ? 'past' : ''}"></li>`)}</ol>`;
  const page = [
    () => `<h1>選一張地圖</h1><div class="ths">${map(THEATRES, t => `<button class="th${u.map === t.id ? ' on' : ''}" data-a="smap" data-v="${t.id}" aria-pressed="${u.map === t.id}"><canvas data-atlas="t:${t.id}" aria-hidden="true"></canvas><b>${t.n}</b><small>${t.nat.join('、')}</small></button>`)}</div>${fold('omap', '其他地圖', `<div class="acts">${map(PRESETS, p => btn('smap', p.id, `${p.n}<small>${p.d}</small>`, 'ac' + (u.map === p.id ? ' on' : '')))}${btn('globe', null, '自己框一塊<small>地球上任何地方，換成板塊</small>', 'ac')}${U.ws ? btn('smap', 'own', '自己做的那張<small>地圖工坊裡的</small>', 'ac' + (u.map === 'own' ? ' on' : '')) : ''}${btn('smap', 'free', '不用網站的地圖<small>直接在桌上拼。網站就不會幫你算拿什麼牌</small>', 'ac' + (u.map === 'free' ? ' on' : ''))}</div>`)}`,
    () => `<h1>幾個國家一起玩？</h1><div class="seg bigseg">${map([2, 3, 4], i => `<button data-a="snp" data-v="${i}" class="${u.np === i ? 'on' : ''}" aria-pressed="${u.np === i}">${i} 國</button>`)}</div><div class="nmz">${map(u.nats.slice(0, u.np), (n, i) => `<label>${flag(n.id)}<input id="sn${i}" data-f="name" data-i="${i}" value="${esc(n.name)}" maxlength="10" aria-label="${NATS[i].n}的名字"></label>`)}</div><h2>怎麼玩？</h2>${rooms() ? two('sway', [['each', '每個人用自己的手機', '開一個房間，朋友掃 QR 碼進來，各管各的國家'], ['one', '大家輪流用這一台', '輪到誰，就只能按誰的國家']], u.way) : `<p>大家輪流用這一台。輪到誰，就只能按誰的國家。</p>${SITE ? `<p class="hint">想每個人用自己的手機，請到<a href="${SITE}" target="_blank" rel="noopener">公開網站</a>開房間，不用帳號。</p>` : ''}`}`,
    () => `<h1>要玩多久？</h1><div class="acts big2">${map(Object.keys(LENS), k => btn('slen', k, `${LENS[k].n}<small>${LD[k]}</small>`, 'ac' + (u.len === k ? ' on' : '')))}</div>${LENS[u.len].grace ? `<h2>什麼時候可以宣戰？</h2>${two('sgr', [['1', `第 ${LENS[u.len].grace + 1} 回合起`, '先和平一下，大家蓋東西'], ['', '一開始就可以', '第 1 回合就能打']], u.grace ? '1' : '')}` : ''}`,
    () => `<h1>準備好了</h1>${m ? mapBox(m, 'setup', { nats: NATS.map(n => n.id), starts: S.starts(m, u.np) }) : ''}<p class="sumy">${P ? P.n : u.map === 'free' ? '桌上自己拼' : '自己做的地圖'}，${u.nats.slice(0, u.np).map(n => esc(n.name)).join('、')}。${LENS[u.len].n}，${LENS[u.len].y.length} 回合。</p>${fold('mset', '更多設定', `<label class="fld">這局叫什麼<input id="sname" value="${esc(u.name)}" maxlength="24"></label>${P ? `<div class="r wrap">${btn('sre', null, m && m.geo ? '數字重抽一次' : '地圖重抽一張', 'bt sm')}</div>` : ''}<div class="tgs"><button class="tg${u.riv ? ' on' : ''}" data-a="stg" data-v="riv" aria-pressed="${!!u.riv}">河流</button><button class="tg${u.amb ? ' on' : ''}" data-a="stg" data-v="amb" aria-pressed="${u.amb}">祕密野心</button><button class="tg${u.nuke ? ' on' : ''}" data-a="stg" data-v="nuke" aria-pressed="${u.nuke}">原子計畫</button></div>${stepper('srl', 'x', u.rolls || LENS[u.len].rolls, 3, 8, '每回合擲幾次骰')}<p class="hint">擲越多次，牌越多，蓋得越快。這種局長建議 ${LENS[u.len].rolls} 次。</p><p class="lab">國家特質</p>${map(u.nats.slice(0, u.np), (n, i) => `<label class="fld inl3">${flag(n.id)}<span>${esc(n.name)}</span><select id="st${i}" data-f="trait" data-i="${i}">${map(Object.keys(TRAITS), k => `<option value="${k}"${n.trait === k ? ' selected' : ''}>${TRAITS[k].n}</option>`)}</select></label><p class="hint" id="sd${i}">${TRAITS[n.trait].d}。</p>`)}`)}`,
  ];
  return `<div class="in wz">${dots}${page[u.i]()}</div>`;
}
const setBar = () => { const u = U.setup, bad = u.i === 1 && !u.nats.slice(0, u.np).every(n => n.name.trim()); return `${btn(u.i ? 'sback' : 'home', null, u.i ? '上一步' : '取消', 'tx')}${u.i < 3 ? btn('snext', null, '下一步', 'go', bad) : btn('start', null, '開始', 'go')}`; };

/* ---------- 規則書 ---------- */
function rules() {
  const sp = { '@parts': () => `<div class="parts">${map(S.PARTS, p => `<div><span>${p[0]}<small>${p[1]}</small></span><b>${p[2]}</b><p>${p[3]}</p></div>`)}</div><p class="hint">錢由網站記，錢幣不用拿。發展卡、進步卡、事件骰、寶藏標記和「海霸」也用不到，可以留在盒子裡。</p>`,
    '@costs': () => `<p>跟卡坦和騎士擴充一樣的，就照原本的付。各國的折扣看「國家」頁。</p>${map([0, 1, 2], a => `<h3>${AGES[a].n}起</h3><div class="costs">${map(COSTS.filter(c => c.age === a), c => `<div><span>${c.n}${c.riv ? '<small>地圖上有河才用得到</small>' : ''}</span>${cost(c.c)}</div>`)}</div>`)}`,
    '@tech': () => `<p>三條科技樹，想升哪一條都可以。輪到你時，按「蓋東西」的「科技」，或到「國家」頁按「升級」。升到第幾級，就付幾張：工商付布，軍政付鋼，科技付紙。</p>${K.field.techs(null)}<p>第一個升到 4 級的人，拿走那一條的世界都市，2 分。</p>`,
    '@fight': () => `<ol><li>輪到你時按「軍隊」，點自己的部隊，再點粉紅框的格子。也可以直接點敵人站的格子，按「進攻」。部隊要在隔壁，每支付 1 張小麥。</li><li>網站會幫你挑好派誰去，想換就自己點。戰場擠得下幾支看地形，見下表。多一個方向進攻，就多擠 1 支。多派的不算戰力。砲兵群和空軍不佔名額。</li><li>偷偷選一招，再換守方選一招來擋。打中立守軍和沒有人玩的國家時，網站幫它選。</li><li>網站幫兩邊各擲 2 顆骰，加上戰力和加成，攻方減守方，查結果。想自己擲，選招的時候打開「用真的骰子」。</li><li>誰受傷、退到哪裡、誰走進去插旗，網站都會改好。照地圖把桌上的棋子擺成一樣。</li></ol>
      <h3>地形</h3><table class="brd l"><thead><tr><th>地形</th><th>包含</th><th>上場</th><th>守方</th></tr></thead><tbody>${map(TERRAIN.slice(0, 3), t => `<tr><td>${t.n}</td><td>${t.s}</td><td class="num">${t.w} 支</td><td class="num">+${t.d}</td></tr>`)}</tbody></table>
      <h3>加成</h3><p>攻方：砲兵群 +2，補給不足 −2，兩棲登陸 −2，渡河 −1。守方：旁邊有要塞 +2，戰壕 +1。雙方：軍政 2 級 +1、4 級 +2，空軍較多的一方加差額（最多 3），穩定 3 以下 −1，被包圍戰力減半。</p>
      <h3>戰術</h3><table class="brd l"><thead><tr><th>攻方加減</th>${map(TAC_D, t => `<th>${t.id + 1}. ${t.n}</th>`)}</tr></thead><tbody>${map(TAC_A, t => `<tr><td>${t.id + 1}. ${t.n}${t.need ? `<small>${t.need}</small>` : ''}</td>${map(TAC[t.id], v => `<td class="num ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${sg(v)}</td>`)}</tr>`)}</tbody></table>
      <h3>結果</h3><table class="brd l"><thead><tr><th>差值</th><th>結果</th></tr></thead><tbody>${map([['7 以上', 0], ['4 到 6', 1], ['1 到 3', 2], ['0 到 −3', 3], ['−4 以下', 4]], ([d, i]) => `<tr><td class="num">${d}</td><td><b>${RESULTS[i].n}</b><small>${RESULTS[i].t}</small></td></tr>`)}</tbody></table>
      <p><b>損失</b>從最弱的部隊開始算。步兵少 1 級，新兵師再少就沒了。1 支裝甲師抵 2 級。</p><p><b>撤退</b>到旁邊沒有敵人、還有空位的格子。沒有地方退，就全滅。所以先包圍、再進攻，比正面硬打划算得多。</p><p>打贏了卻一支都沒剩，就沒有人走進去，不算佔領。</p>` };
  const R = S.RULES.map(r => r.id === 'room' && !rooms() ? { id: r.id, n: r.n, h: `<p>每台裝置只能按自己的國家。只有一台的話就輪流用，網站會說輪到誰。朋友要在這個頁面上用自己的手機玩，請用 email 把他加成編輯者。${SITE ? `沒有帳號的朋友，改用<a href="${SITE}" target="_blank" rel="noopener">公開網站</a>開房間，掃 QR 碼就能加入。` : ''}</p>` } : r);
  return `<div class="in rules"><div class="rbar"><nav class="toc scroll" aria-label="章節">${map(R, r => `<a href="#r-${r.id}" data-a="toc" data-v="${r.id}">${r.n}</a>`)}</nav>${btn('page', '', '關閉', 'tl')}</div><h1>規則</h1>${map(R, r => `<section id="r-${r.id}"><h2>${r.n}</h2>${r.h[0] === '@' ? sp[r.h]() : r.h.replace('{site}', rooms() ? '' : SITE)}</section>`)}</div>`;
}

/* ---------- 房間、誰玩哪一國 ---------- */
const roomURL = () => location.origin + location.pathname + '#' + St.room;
const qr = t => { const q = S.qr(t, { minCorrectionLevel: 1 }); let d = ''; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) d += `M${x} ${y}h1v1h-1z`; return `<svg class="qr" viewBox="-3 -3 ${q.size + 6} ${q.size + 6}" role="img" aria-label="加入房間的 QR 碼" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${q.size + 6}" height="${q.size + 6}" fill="#fff"/><path d="${d}" fill="#13222b"/></svg>`; };
/* 管這一國的裝置在不在線上：true、false，或 null（看不出來） */
const online = i => St.net && St.net.on() ? [...St.net.peers.values()].some(p => String(p.n || '').includes(i[0])) : null;
/* 剛連上的前幾秒還不知道誰在線上，這時候不能當作他不在 */
let whoTm = 0;
const unsure = () => { const t = St.net ? 9000 - (Date.now() - St.net.t0) : 0; if (t > 0 && !whoTm) whoTm = setTimeout(() => { whoTm = 0; paint(); }, t + 200); return t > 0; };
/* 確定不在線上。Claude 頁面裡看不到誰在，就看這一步有沒有停了五分鐘 */
let idle = { k: '', t: 0 };
const still = () => { const k = St.gid + St.acts.size; if (idle.k !== k) idle = { k, t: Date.now() }; return Date.now() - idle.t; };
K.away = (s, i) => { const t = still(); return !(s.who && s.who[i]) || s.who[i] === St.id ? false : St.net ? online(i) === false && !unsure() : !!St.db && t > 300000; };
/* 只存在這台裝置的局：沒有開房間，也沒有共享資料庫 */
const apart = () => !St.room && !St.db && St.link !== 'try';
K.device = (s, i) => !s.who || !s.who[i] ? '還沒有人玩' : s.who[i] === St.id ? '這台裝置' : s.out && s.out[i] ? '不在，先跳過' : online(i) ? '在線上' : K.away(s, i) ? '不在線上' : '別台裝置';
function roomSheet(s) {
  if (!St.room) return `${closeX}<h2>找朋友一起玩</h2><p>開一個房間，朋友用手機掃 QR 碼就能進來，不用註冊。每個人選一個國家，只能按自己的。</p>${btn('share', null, '開房間', 'go full')}${fold('how', '安全嗎？會不會斷線？', '<p class="hint">同步要經過公用的訊息伺服器（EMQX、HiveMQ、Coreflux、TBMQ），內容用房號加密。房號只傳給一起玩的人。沒有房主，誰先離開、誰的手機鎖了螢幕都沒關係，回來會自動補上。</p>')}`;
  const N = St.net, on = N && N.on();
  return `${closeX}<h2>房間 ${St.room}</h2>${qr(roomURL())}<p class="center">掃這個 QR 碼，或在首頁輸入房號</p><div class="r wrap mid">${btn('copy', 'room', '複製連結', 'go')}${navigator.share ? btn('sendroom', null, '傳給朋友', 'bt') : ''}</div>
  <p class="lab">${on ? `現在有 ${N.peers.size + 1} 台在線上` : '正在連線，連上就會自動同步'}</p>${s && s.who ? `<div class="tbl">${map(s.order, i => `<div class="rw"><div>${who(s, i)}</div><small>${K.device(s, i)}</small></div>`)}</div>` : ''}<div class="r wrap">${btn('sheet', 'who', '換國家', 'bt sm')}${s && s.who && !s.over && mine().length && s.order.some(i => K.far(s, i)) ? btn('sheet', 'bye', '離開房間', 'tx') : btn('unshare', null, '離開房間', 'tx')}</div>${!on && N && Date.now() - N.t0 > 15000 ? '<p class="warn">一直連不上的話，可能是學校或公司的網路擋住了，換成手機網路試試。按過的都存在這台裝置，連上就會補傳。</p>' : ''}`;
}
/* 選國家。別人正在玩的不能拿；換了手機的人可以問，原來的裝置按「好」才換。他不在線上，而且等滿十分鐘都沒有人回答，才能直接玩 */
const WAIT = 600000, asking1 = (s, i) => (s.want || []).find(q => q.n === i && q.w === St.id);
function whoSheet(s, k) {
  const M = mine(), host = k.host, ap = apart(), back = i => s.lent && s.lent[i] === St.id, open = i => !s.who[i] || back(i), own = i => s.who[i] === St.id;
  /* 整局都在另一台上：可能是自己換了裝置，也可能是朋友開的。朋友要問，自己的局可以整個搬過來（那台不在線上，或看不出來的時候） */
  const whole = S.undivided(s) && !M.length, move = whole && !ap && (!St.net || K.away(s, s.order.find(i => s.who[i])));
  const rw = (i, t, b) => `<div class="rw"><div>${who(s, i)}<small>${t}</small></div>${b}</div>`, rest = s.order.filter(i => !own(i)), taken = rest.filter(i => !open(i)), asked = taken.filter(i => asking1(s, i)), gone = i => !St.net || K.away(s, i), left = i => Math.ceil((WAIT - (Date.now() - asking1(s, i).t)) / 60000), more = Math.max(0, ...asked.filter(gone).map(left));
  const list = map(s.order.filter(own), i => rw(i, '這台裝置', host ? btn('claim', i, '我玩這一國', 'go sm') : M.length > 1 ? btn('free1', i, '放掉', 'bt sm') : '<b>你</b>')) + map(rest.filter(open), i => rw(i, back(i) ? '別人先幫忙玩' : '可以選', btn('claim', i, back(i) ? '拿回來' : M.length && !host ? '也玩這一國' : '我玩這一國', 'go sm')))
    + map(asked, i => rw(i, '問過了，等他答應', left(i) > 0 || !gone(i) ? btn('unwant', i, '不問了', 'tx') : btn('want1', i, '直接玩', 'go sm'))) + map(taken.filter(i => !asked.includes(i)), i => rw(i, K.device(s, i), whole && !ap ? btn('want', i, '我想玩', 'go sm') : ''));
  return `${M.length ? closeX : ''}<h2>${M.length || whole || rest.some(open) ? '你要玩哪一國？' : '每一國都有人玩了'}</h2><p>${host ? '其他國家留給朋友選。' : rest.some(open) || M.length ? '選好以後，這台裝置只能按自己的國家。' : whole && !ap ? '現在都在同一台裝置上。選一國，那台按「好」，就換你玩。' : '可以在這台裝置上看大家玩。'}</p><div class="tbl">${list}</div>
  ${asked.length ? `<p class="hint">他的手機會跳出來問他。${whole || !asked.some(gone) ? '' : '他不在線上的話，其他人可以幫忙答應。'}${more ? `再等 ${more} 分鐘都沒有人回答，就可以直接玩。` : ''}</p>` : ''}${!ap && !host && !whole && taken.length > asked.length ? fold('swap', M.length ? '想玩別人的國家' : '我換了手機，要接著玩原來的國家', `<p class="hint">先問他一聲。${M.length ? '他' : '原來的手機'}按「好」，才會換到這台。</p><div class="tbl">${map(taken.filter(i => !asked.includes(i)), i => rw(i, K.device(s, i), btn('want', i, '問他', 'bt sm')))}</div>`) : ''}
  ${rest.length && !taken.length ? btn('claimall', null, '全部由這台輪流玩', 'tx') : move ? btn('claimall', null, '這是我自己開的局，換到這台玩', 'bt') : ''}${ap && taken.length ? btn('fork', null, '另存一局，全部由這台輪流玩', 'bt') : ''}${!M.length || host ? btn('watch', null, '這台只看，不玩', 'tx') : ''}`;
}
function waiting() {
  const t = Date.now() - St.wait, on = St.net && St.net.on(); return `<div class="in wait"><h1>房間 ${esc(St.room)}</h1><p class="lead">${on ? '連上了，正在拿這一局的資料……' : '正在連線……'}</p>${t > 12000 ? `<p class="warn">${on ? '還沒收到資料。確認房號沒打錯，並請朋友把那一局打開。這一頁開著就會繼續等。' : '連不上訊息伺服器。學校或公司的網路可能擋住了，換成手機網路試試。'}</p>` : ''}${btn('home', null, '回首頁', 'bt')}</div>`;
}

/* ---------- 彈出面板 ---------- */
function sheet(s) {
  const k = U.sheet; if (!k) return ''; if (s && s.cfg.v3 && K.PANEL[k.k] && (K.me(s) || k.k === 'nation')) return K.PANEL[k.k](s, k); if (K.PANEL[k.k]) return '';
  const m = s && S.mapOf(s);
  switch (k.k) {
    case 'room': return roomSheet(s);
    case 'who': return s && s.who ? whoSheet(s, k) : '';
    case 'bye': return `${closeX}<h2>要離開了嗎？</h2><p>${names(s, mine())}怎麼辦？</p><div class="bigs">${K.big('unshare', null, '留著，我等一下回來', '大家會先跳過你')}${K.big('unshare', 1, '我不玩了', '讓別人可以選')}</div>`;
    case 'left': return `<h2>這局沒有連線</h2><p>其他國家是別人的手機在玩。想一起接著玩，就再掃一次 QR 碼，或在首頁輸入房號。</p>${btn('home', null, '回首頁', 'go full')}<div class="r wrap">${btn('fork', null, '另存一局，自己接著玩', 'bt sm')}${btn('close', null, '只是看看', 'tx')}</div>`;
    case 'up3': return `<h2>這局是舊版開的</h2><p>新版會幫大家記錢，也能把村莊和城市放到地圖上。先告訴網站，每國現在有多少錢：</p>${map(s.order, i => stepper('up3g', i, (k.g && k.g[i]) || 0, 0, 200, `${flag(i)}${nm(s, i)}`, nm(s, i)))}${btn('up3', null, '用新版繼續玩', 'go full')}${btn('home', null, '先不要，回首頁', 'tx')}`;
    case 'up4': { const V = s.pcv || {}, yes = s.order.filter(i => V[i]), M = mine(), agreed = M.length && M.every(i => V[i]); return `${closeX}<h2>鐵路和軍隊也能放到地圖上了</h2><p>鐵路、航線、部隊都在地圖上點。能走到哪裡、打起來誰贏，網站會算。</p>${agreed ? `<p class="ok">你同意了，等${names(s, s.order.filter(i => s.who[i] && !V[i]))}也同意。</p>` : `<p class="hint">${s.order.some(i => K.far(s, i)) ? `每個人都同意才會換。${yes.length ? `已經同意：${names(s, yes)}。` : ''}` : '網站會照現在的軍力和鐵路先擺好，你再改成跟桌上一樣。'}</p>${btn('up4', 1, '好，換成新的', 'go full')}${btn('up4', '', '照舊，放桌上就好', 'tx')}`}`; }
    case 'read': return `${closeX}<h2>照這樣擺</h2>${readout(m)}`;
    case 'rivers': return `${closeX}<h2>河怎麼擺</h2>${m.rv ? rivers(m) : '<p>這張地圖沒有河。</p>'}`;
    case 'names': return `${closeX}<h2>改國名</h2>${map(mine(), i => `<label class="fld inl">${flag(i)}<input id="rn-${i}" data-rn="${i}" value="${nm(s, i)}" maxlength="10"></label>`)}`;
    case 'menu': return `${closeX}<h2>${esc(s.name)}</h2><div class="acts">${rooms() ? btn('sheet', 'room', `${St.room ? `房間 ${St.room}` : '找朋友一起玩'}<small>${St.room ? 'QR 碼、誰在線上' : '每個人用自己的手機'}</small>`, 'ac') : ''}${s.who ? btn('sheet', 'who', `誰玩哪一國<small>這台：${mine().length === s.order.length ? '大家輪流用' : names(s, mine()) || '只看'}</small>`, 'ac') : ''}${m && s.cfg.v3 && !s.cfg.pc && !s.over && mine().length ? btn('sheet', 'up4', '鐵路和軍隊也放到地圖上<small>走路和打仗都用點的</small>', 'ac') : ''}${m ? btn('sheet', 'read', '地圖怎麼擺<small>一排一排唸</small>', 'ac') : ''}${m && m.rv ? btn('sheet', 'rivers', '河怎麼擺<small>河流板塊和藍紙條</small>', 'ac') : ''}${btn('page', 'rules', '規則', 'ac')}${btn('home', null, '離開這局<small>會存起來，隨時可以回來</small>', 'ac')}</div>${fold('adv', '其他', `<div class="acts">${mine().length ? btn('sheet', 'names', '改國名', 'ac') : ''}${m && (!s.cfg.v3 || S.myMap(s, St.id)) ? btn('shop', 'edit', '改這張地圖<small>板塊或數字和桌上不一樣時</small>', 'ac') + (m.rv ? btn('noriv', null, '這局不要河', 'ac') : btn('addriv', null, m.geo ? '補上真的河' : '畫上河流', 'ac')) : ''}${btn('copy', 'dump', '複製存檔碼<small>貼到別台裝置接著玩</small>', 'ac')}${btn('sheet', 'load', '貼上存檔碼<small>會另開一局</small>', 'ac')}${m ? btn('copy', 'map', '複製地圖碼', 'ac') : ''}</div>`)}`;
    case 'load': case 'paste': return `${closeX}<h2>${k.k === 'load' ? '貼上存檔碼' : '貼上地圖碼'}</h2><textarea id="paste" rows="5" placeholder="貼在這裡"></textarea>${btn(k.k === 'load' ? 'doload' : 'dopaste', null, '載入', 'go')}`;
    case 'code': return `${closeX}<h2>複製這段文字</h2><p class="hint">瀏覽器不讓網頁直接複製，請長按全選。</p><textarea id="codebox" rows="6" readonly>${esc(k.t)}</textarea>`;
    case 'del': return `${closeX}<h2>刪除「${esc((St.games[k.id] || {}).name || '這局')}」？</h2><p>刪掉就找不回來了。${St.cloud.has(k.id) ? '有別人在玩的局，不能刪。' : (St.games[k.id] || {}).room ? '只刪這台裝置的，房間裡其他人不受影響。' : ''}</p>${btn('delx', k.id, '刪除', 'go')}`;
    case 'num': { const w = S.decode(K.shopState().code), c = w.c[k.c]; return `${closeX}<h2>放哪個數字？</h2><div class="nums">${map([2, 3, 4, 5, 6, 8, 9, 10, 11, 12], v => `<button data-a="setn" data-v="${v}" class="${c.n === v ? 'on' : ''}"><svg viewBox="-22 -22 44 44" width="52" height="52" aria-label="${v}">${S.token(v, 20)}</svg></button>`)}</div><div class="r wrap">${btn('setn', 0, '不放數字', 'bt')}${btn('setg', '', c.g ? '拿掉守軍' : '放 2 個中立守軍', 'bt')}</div>`; }
  }
  return '';
}

/* ---------- 繪製 ---------- */
const last = {};
function put(id, html) {
  const el = $('#' + id); if (last[id] === html && el.innerHTML) return; last[id] = html; const f = document.activeElement, fid = f && el.contains(f) && f.id ? f.id : null, pos = fid && 'selectionStart' in f ? [f.selectionStart, f.selectionEnd] : null, open = [...el.querySelectorAll('details[data-k][open]')].map(d => d.dataset.k), b = el.querySelector('#mbox'), sc = b && [b.scrollLeft, b.scrollTop];
  el.innerHTML = html; open.forEach(k => { const d = el.querySelector(`details[data-k="${k}"]`); if (d) d.open = true; }); const nb = el.querySelector('#mbox'); if (nb && sc) { nb.scrollLeft = sc[0]; nb.scrollTop = sc[1]; }
  if (fid) { const g = document.getElementById(fid); if (g) { g.focus({ preventScroll: true }); if (pos && pos[0] != null) try { g.setSelectionRange(pos[0], pos[1]); } catch (e) { /* 下拉選單沒有游標 */ } } }
}
let asking = '';
function paint() {
  const s = St.state, b = document.body, page = U.page, game = s && !page, old = s && !s.cfg.v3 && !s.over;
  if (!s && !heroMap) heroMap = S.mapSVG(S.gen('r-ea', 4, 5), { pad: 0, nats: NATS.map(n => n.id) });
  b.className = (game ? 'game' : 'front') + (page === 'rules' ? ' ruling' : '') + (s && s.ww && !s.over ? ' ww' : '') + (wide.matches ? ' wide' : '');
  let bar = '';
  if (page === 'rules') { put('top', ''); put('left', rules()); put('right', ''); }
  else if (page === 'pick') { put('top', ''); put('left', `<div class="in">${picker()}</div>`); put('right', ''); }
  else if (page === 'shop') { put('top', ''); put('left', `<div class="in">${s ? '' : `<div class="rtop">${btn('home', null, '回首頁', 'tl')}</div>`}${shop(s)}</div>`); put('right', ''); }
  else if (!s) { put('top', ''); put('left', St.wait ? waiting() : U.setup ? setup() : home()); put('right', ''); if (!St.wait && U.setup) bar = setBar(); }
  else {
    /* 有人在等這台裝置回答：跳回那一張卡 */
    const q = K.asked(s), id = q ? q.id + q.n : ''; if (id !== asking) { asking = id; if (id) { U.tab = 'map'; U.sheet = null; K.undress(); } }
    const c = K.now = old ? { k: 'old', h: '這局是舊版開的', b: '<p>換成新版，就能繼續玩。原來的進度都會留著。</p>' } : K.card(s), P = old ? null : K.PAGE[U.tab], stage = K.stage(s, c), card = K.cardHTML(s, c), onMap = c.dots || c.mark || c.mv || ['sel', 'mode', 'old'].includes(c.k) || s.step === 'C' && !['war', 'pass', 'win', 'fail'].includes(c.k); /* 手機上，要點地圖的時候地圖在上面，其他時候先看卡片 */
    put('top', head(s));
    if (wide.matches) { put('left', card); put('right', P ? P(s) : stage || (old ? '' : K.PAGE.world(s))); } else { put('left', P ? P(s) : onMap ? stage + card : card + stage); put('right', ''); }
    if (old) bar = btn('home', null, '回首頁', 'tx') + btn('sheet', 'up3', '用新版繼續玩', 'go'); else if (!P || wide.matches) bar = K.goBar(s, c);
  }
  put('go', bar); put('nav', game && !old ? nav(s) : '');
  const d = $('#sheet'), h = sheet(s); if (h) { put('sheet', h); if (!d.open) d.showModal(); } else if (d.open) d.close();
  /* 號外蓋在最上面；守方的信打開時放一次動畫 */
  const play = game && !old; K.extra(play ? s : null); if (play) { K.unfold(); if (s.play || !s.over && s.round > S.grace(s)) K.ink(s, s.age); }
  mount(); const mine1 = game && !s.over && !old && (K.asked(s) || K.turn(s)) && !K.alone(s); document.title = mine1 ? '輪到你了 - 鋼鐵列島' : '鋼鐵列島';
}
K.paint = paint;
/* 手機上把地圖或卡片捲進畫面 */
K.show = m => {
  if (wide.matches) return; const e = $(m ? '.stage' : '.task'); if (!e) return; const r = e.getBoundingClientRect(), t = $('#top').getBoundingClientRect().height, low = innerHeight - $('#dock').getBoundingClientRect().height;
  /* 看得到第一顆按鈕就好，不要把地圖整個捲走 */
  const b = $('.task .bigb, .task .ac'), y = m ? r.top - t : Math.min(r.top - t, (b ? b.getBoundingClientRect().bottom + 12 : r.top + Math.min(r.height, 150)) - low); if (m || y > 0) scrollBy({ top: y, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('已複製。'); } catch (e) { U.sheet = { k: 'code', t }; paint(); } }

/* ---------- 動作 ---------- */
const claim = set => act('who', { set, seed: seed() });
/* 換了國家以後：說一聲，也讓別台知道這台現在管誰 */
const got = l => { const M = mine(), no = l.filter(i => !M.includes(i)), s = St.state; if (no.length) { U.sheet = { k: 'who' }; toast(`${no.map(i => S.nm(s, i)).join('、')}已經有人選了。`); } else { St.LS.del('watch'); if (l.length) toast(`你是${l.map(i => S.nm(s, i)).join('、')}。`); if (U.sheet && U.sheet.k === 'who' && !U.sheet.host) U.sheet = null; } if (St.net) St.net.hi(1); paint(); };
Object.assign(A, {
  tab(v) { U.tab = v; paint(); topNow('right'); }, page(v) { U.page = v || null; U.sheet = null; paint(); topNow(); }, view(v) { U.view = v; paint(); },
  home() { U.setup = null; U.page = null; U.sheet = null; U.tab = 'map'; U.zoom = 1; K.undress(); St.open(null); topNow(); },
  setup() { U.setup = newSetup(); regen(); paint(); topNow(); }, newwith() { U.setup = newSetup(); U.setup.np = K.shopState().np; U.setup.map = 'own'; U.setup.i = 1; regen(); U.page = null; paint(); topNow(); },
  snext() { U.setup.i++; paint(); topNow(); }, sback() { U.setup.i--; paint(); topNow(); }, smap(v) { const u = U.setup; u.map = v; regen(); if (v !== 'free') u.i = 1; else toast('好，地圖在桌上自己拼。'); paint(); if (v !== 'free') topNow(); },
  snp(v) { U.setup.np = +v; if (U.setup.map !== 'own') regen(); else casting(); paint(); }, sway(v) { U.setup.way = v; paint(); }, slen(v) { U.setup.len = v; U.setup.rolls = 0; paint(); }, sgr(v) { U.setup.grace = !!v; paint(); }, srl(v, d) { const u = U.setup; u.rolls = S.clamp((u.rolls || LENS[u.len].rolls) + d, 3, 8); paint(); }, sre() { U.setup.seed = seed(); regen(); paint(); }, stg(v) { U.setup[v] = !U.setup[v]; if (v === 'riv') regen(); paint(); },
  start() { const u = U.setup; U.setup = null; U.tab = 'map'; U.nat = null; U.cart = {}; U.bt = newBt(); U.zoom = 1; K.undress();
    St.create({ name: u.name.trim() || '戰局', len: u.len, rolls: u.rolls || LENS[u.len].rolls, amb: u.amb, nuke: u.nuke, riv: u.riv && (!u.code || S.decode(u.code).rv) ? 1 : 0, grace: u.grace ? LENS[u.len].grace : 0, seed: seed(), map: u.code, pc: u.code ? 2 : 0, nats: u.nats.slice(0, u.np).map(n => ({ id: n.id, name: n.name.trim(), who: n.who.trim(), trait: n.trait })) });
    if (u.way === 'each' && rooms() && St.share()) { U.sheet = { k: 'who', host: 1 }; } paint(); topNow(); },
  open(v) { U.tab = 'map'; U.nat = null; K.undress(); St.open(v); topNow(); }, del(v) { U.sheet = { k: 'del', id: v }; paint(); }, delx(v) { U.sheet = null; St.remove(v).then(ok => { if (!ok) toast('這局有別人在玩，不能刪。'); paint(); }); paint(); },
  share() { if (!St.share()) return toast('這個瀏覽器不能開房間。'); const s = St.state; U.sheet = s && s.cfg.v3 && !s.over && mine().length > 1 ? { k: 'who', host: 1 } : { k: 'room' }; paint(); }, unshare(v) { U.sheet = null; if (v) { claim(Object.fromEntries(mine().map(i => [i, null]))); St.LS.set('watch', St.gid); } St.unshare(); told = null; lonely(); toast('已離開房間。這局還在這台裝置上。'); paint(); }, sendroom() { navigator.share({ title: '鋼鐵列島', text: `一起玩鋼鐵列島，房號 ${St.room}`, url: roomURL() }).catch(() => {}); },
  claim(v) { const s = St.state, host = U.sheet && U.sheet.host, set = { [v]: St.id }; if (host) s.order.forEach(i => { if (i !== v && s.who[i] === St.id) set[i] = null; }); U.sheet = host ? { k: 'room' } : null; claim(set); got([v]); },
  free1(v) { claim({ [v]: null }); if (St.net) St.net.hi(1); paint(); }, claimall() { const s = St.state; U.sheet = null; claim(Object.fromEntries(s.order.map(i => [i, St.id]))); got([]); },
  /* 別人的國家：問他。他答應了，或等滿十分鐘都沒有人回答，才換過來 */
  want(v) { act('want', { n: v, t: Date.now() }); if (mine().includes(v)) return got([v]); toast(`問玩${S.nm(St.state, v)}的人了。`); paint(); }, want1(v) { act('want', { n: v, t: Date.now(), f: 1 }); got([v]); }, unwant(v) { act('unwant', { n: v }); paint(); },
  fork() { if (!St.fork()) return; U.sheet = null; K.undress(); toast('另存了一局，每一國都由這台輪流玩。'); paint(); topNow(); }, reload() { location.reload(); }, watch() { const M = mine(); St.LS.set('watch', St.gid); U.sheet = M.length && St.room ? { k: 'room' } : null; if (M.length) claim(Object.fromEntries(M.map(i => [i, null]))); paint(); },
  up3g(v, d) { const k = U.sheet; k.g = k.g || {}; k.g[v] = S.clamp((k.g[v] || 0) + d, 0, 200); paint(); }, up3() { const s = St.state, g = (U.sheet && U.sheet.g) || {}; U.sheet = St.room ? { k: 'who', host: 1 } : null; act('v3', { v3: 2, mv: 1, w: St.id, gold: Object.fromEntries(s.order.map(i => [i, g[i] || 0])) }); paint(); },
  sheet(v) { const [k, x] = String(v).split(','); U.x = 0; U.sheet = { k, v: x }; paint(); }, close() { U.sheet = null; paint(); },
  copy(v) { copy(v === 'room' ? roomURL() : v === 'dump' ? St.dump() : v === 'map' ? St.state.map : K.shopState().code); }, doload() { if (!St.load($('#paste').value)) return toast('這段不是存檔碼。'); U.sheet = null; U.tab = 'map'; paint(); topNow(); },
  toc(v) { const e = document.getElementById('r-' + v); if (e) e.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
});
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (!f) return; if (b.tagName === 'A') e.preventDefault(); f(b.dataset.v, b.dataset.d ? +b.dataset.d : 0); });
document.addEventListener('input', e => { const t = e.target; if (U.setup) { if (t.id === 'sname') U.setup.name = t.value; if (t.dataset.f) { U.setup.nats[+t.dataset.i][t.dataset.f] = t.value; U.setup.nats[+t.dataset.i].mod = 1; if (t.dataset.f === 'trait') $('#sd' + t.dataset.i).textContent = TRAITS[t.value].d + '。'; if (t.dataset.f === 'name') put('go', setBar()); } last.left = null; } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'joinf') { const c = S.Net.good($('#code').value); if (c.length !== S.Net.LEN) return toast('房號是 6 個英文字母和數字。'); U.tab = 'map'; St.join(c); topNow(); }
  if (e.target.id === 'findf') { const v = $('#find').value; K.loadWorld().then(ok => { if (!ok) return toast('地形資料載不下來。'); const q = S.geo.find(v); if (!q) return toast(`找不到「${v.trim()}」。試試附近的大城市或國名。`); const g = K.pkState().g; g.lon = q.lon; g.lat = q.lat; g.w = q.z ? Math.min(27, q.z) : Math.min(g.w, 2); K.pkReset(); $('#find').blur(); mount(); }); } });
document.addEventListener('click', e => { const c = e.target.closest('canvas[data-atlas=shop]'); if (!c) return; const r = c.getBoundingClientRect(), k = S.atlas.hit(c, e.clientX - r.left, e.clientY - r.top); if (k >= 0) A.cell(k); });
document.addEventListener('change', e => { const t = e.target; if (t.dataset.rn && t.value.trim()) act('name', { n: t.dataset.rn, name: t.value.trim() }); });
/* 關閉的通知會晚一點才到。這時如果已經又打開別的面板，就不要理它 */
$('#sheet').addEventListener('close', e => { if (e.target.open) return; U.sheet = null; last.sheet = null; });
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') { U.sheet = null; paint(); } });
wide.addEventListener('change', paint);

/* ---------- 啟動 ---------- */
$('#defs').innerHTML = S.artDefs();
U.ack = St.LS.get('ack') || {};
/* 別台裝置做了什麼，說一聲；輪到自己時震一下 */
let heard = { g: null, n: 0, turn: '' };
function news() {
  const s = St.state; if (!s) return; if (heard.g !== St.gid) { heard = { g: St.gid, n: s.log.length, turn: '' }; return; }
  const x = s.log.slice(heard.n).filter(y => y.k !== 'news' && !(y.n && mine().includes(y.n))).pop(); heard.n = s.log.length; const t = K.turn(s) && !K.alone(s) ? S.at(s) : '';
  if (t && t !== heard.turn) { toast('輪到你了！'); try { navigator.vibrate && navigator.vibrate(80); } catch (e) { /* 不能震動 */ } } else if (x && !K.asked(s) && !K.fresh(s).length) toast(x.t); heard.turn = t;
}
/* 打開一局時問一次：舊戰局要不要換新版、這台玩哪一國。雲端的局晚一點才到，到了再問 */
let greeted = null;
function opened(why) {
  const s = St.state; if (why === 'open') greeted = null; if (!s || greeted === St.gid) return; greeted = St.gid; const q = St.LS.get('seen'); U.seen = { bat: q && q.g === St.gid ? q.bat : s.bat && s.bat.no }; if (!q || q.g !== St.gid) St.LS.set('seen', { g: St.gid, bat: U.seen.bat }); K.caught(s); if (s.over || lock()) return;
  if (!s.cfg.v3) { U.sheet = { k: 'up3' }; return; } if (s.cfg.v3 < 2 || !s.cfg.mv) act('v3', { v3: 2, mv: 1 });
  if (!mine().length && St.LS.get('watch') !== St.gid) U.sheet = { k: 'who' };
  else if (mine().length && S.verts(s) && !s.cfg.pc && !U.sheet && St.LS.get('no4') !== St.gid && !mine().some(i => { const o = S.loose(s, i); return o.town + o.city; })) U.sheet = { k: 'up4' };   // 城鎮都放好了才問，部隊才知道要站在哪裡
}
/* 沒有連線，卻有別人在玩的國家：等不到他們，問要不要另存一局自己玩 */
let told = null;
function lonely() { const s = St.state; if (!s || !s.cfg.v3 || s.over || told === St.gid || !apart() || !mine().length || !s.order.some(i => K.far(s, i))) return; told = St.gid; if (!U.sheet) U.sheet = { k: 'left' }; }
/* 別台傳來的動作可能換了誰玩哪一國；這台剛剛不在線上、被先跳過的話，一打開就自動說「我回來了」 */
let held = { g: null, l: [] };
function seats(why) {
  const s = St.state, was = held; if (!s || !s.cfg.v3) { held = { g: St.gid, l: [] }; return; } const M = mine(); held = { g: St.gid, l: M };
  if (why === 'remote' && was.g === St.gid) { const more = M.filter(i => !was.l.includes(i)), less = was.l.filter(i => !M.includes(i)); if (more.length) got(more); else if (less.length && !s.over) { toast(`${names(s, less)}換別人玩了。`); if (!M.length) U.sheet = { k: 'who' }; if (St.net) St.net.hi(1); } }
  if (!document.hidden && !s.over && !lock() && s.out && M.some(i => s.out[i])) { toast('你回來了，接著玩。'); act('back', {}); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) seats(); });
const boot = d => { if (d && d.u) { ['tab', 'page', 'nat', 'setup', 'bt', 'ws', 'cart', 'view', 'zoom'].forEach(k => { if (d.u[k] !== undefined) U[k] = d.u[k]; }); if (!['map', 'mkt', 'nat', 'world'].includes(U.tab)) U.tab = 'map'; if (U.setup && U.setup.i == null) U.setup = null; } setInterval(() => { const s = St.state; if (St.wait || St.net && !St.net.on() || s && s.cfg.v3 && !s.over && (U.sheet && U.sheet.k === 'who' && (s.want || []).some(q => q.w === St.id) || !St.net && St.db && s.order.some(i => K.far(s, i)))) paint(); }, 4000);
  St.start(why => { if (why === 'open') told = null; opened(why); seats(why); lonely(); if (why === 'remote') news(); else if (St.state && heard.g === St.gid) heard.n = St.state.log.length; else news(); paint(); if (why === 'link') renew(); }); opened(); paint(); };
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ u: { tab: U.tab, page: U.page, nat: U.nat, setup: U.setup, bt: U.bt, ws: U.ws, cart: U.cart, view: U.view, zoom: U.zoom } }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.SILUI = { U, paint, K };
})();
