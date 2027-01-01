/* 鋼鐵列島：地圖工坊、框一塊真實地圖，還有把地圖放進頁面的共用零件。 */
(function () {
'use strict';
const K = window.SIL.kit, { S, St, VER, $, seed, map, U, btn, lock, toast, A, act, topNow, esc } = K, paint = () => K.paint();
const { NATS, BOXES, TILES, PRESETS, SHAPES } = S, SITE = S.SITE || '', rooms = () => S.Net && S.Net.can();
/* 有河流板塊以前存的清單沒有「商人與野蠻人」，補上去當作有 */
const boxes = () => St.LS.get('boxes2') || (St.LS.get('boxes') || ['base', 'sf', 'tda']).concat('tb');
/* ---------- 地圖 ---------- */
const THEATRES = S.THEATRES || [], thOf = id => THEATRES.find(t => t.id === id), preOf = id => PRESETS.find(p => p.id === id) || thOf(id);
/* 真實地圖要用的大檔案，用到才載 */
let worldP = null; const loadWorld = () => S.WORLD ? Promise.resolve(true) : worldP || (worldP = new Promise(ok => { const e = document.createElement('script'); e.src = 'js/world.js' + (VER && '?' + VER); e.onload = () => ok(true); e.onerror = () => { worldP = null; e.remove(); ok(false); }; document.head.append(e); }));
const view = () => `<div class="seg mini view" role="group" aria-label="地圖樣式"><button data-a="view" data-v="tile" class="${U.view === 'tile' ? 'on' : ''}" aria-pressed="${U.view === 'tile'}">板塊</button><button data-a="view" data-v="real" class="${U.view === 'real' ? 'on' : ''}" aria-pressed="${U.view === 'real'}">真實地形</button></div>`;
/* 一張地圖：板塊圖或真實地形。太寬的在手機上可以左右滑 */
function mapBox(m, kind, o) {
  const cols = Math.max(...m.rows), mw = cols > 9 ? `min-width:${cols * 46}px;` : '', real = m.geo && U.view === 'real', w = cols, h = (m.rows.length - 1) * .866 + 1.155;
  return `${m.geo ? view() : ''}<div class="mapbox${mw ? ' pan' : ''}">${real ? `<canvas class="real" data-atlas="${kind}" style="${mw}aspect-ratio:${w}/${h.toFixed(3)}" role="img" aria-label="${esc(m.n)}的真實地形"></canvas>` : S.mapSVG(m, Object.assign({ css: mw }, o))}</div>`;
}
/* 這張圖有哪些河，桌上怎麼擺。edit 時可以一條一條拿掉 */
function rivers(m, edit) {
  if (!m.rv) return ''; const pc = m.rv.filter(v => v.pc), n = S.strips(m), size = v => v.p.filter(k => m.c[k].t !== 's').length === 4 ? '長' : '短';
  const how = `${pc.length ? `<p>${pc.map(v => `${esc(v.n)}用${size(v)}的河流板塊`).join('，')}，在「商人與野蠻人」盒子裡，整片放上去。</p>` : ''}${n ? `<p>${pc.length ? '其他的河' : '河'}用藍紙條標，要 ${n} 條，每條 4 公分長、1.4 公分寬。從數字片底下往邊線放，兩條接起來就是一格的河。<a href="${rooms() ? '' : SITE}strips.html" target="_blank" rel="noopener">列印藍紙條</a></p>` : ''}`;
  const l = `<ul class="rvs">${map(m.rv, (v, i) => `<li><span class="ln"><b>${esc(v.n)}</b>${v.pc ? `<i class="off">${size(v)}板塊</i>` : ''}<small>${esc(S.course(m, i))}。</small></span>${edit ? btn('rvdel', i, '拿掉', 'tx') : ''}</li>`)}</ul>`;
  return how + l;
}
const readout = m => `${m.geo && m.geo.rot ? '<p class="hint">這張圖轉過方向，照排唸就好，不用管東西南北。</p>' : ''}<ol class="read">${map(S.readout(m), r => `<li><b class="num">${r.r}</b><span>${r.l.map(esc).join('<i>，</i>')}</span></li>`)}</ol>`;
function shopState() { if (!U.ws) U.ws = { id: 'r-tw', np: 4, code: S.encode(make('r-tw', 4, seed())) }; return U.ws; }
const boxesFor = id => { const P = PRESETS.find(p => p.id === id), have = boxes(); return thOf(id) ? ['base', 'sf', 'tda'].concat(have.includes('tb') ? 'tb' : []) : P && P.box.every(b => have.includes(b)) ? P.box : have; };
/* 抽一張圖。自由拼圖另外畫河：放得下就用河流板塊，不然讓河從山上流到海 */
const make = (id, np, sd, riv) => { const bx = boxesFor(id), m = S.gen(id, np, sd, riv === false ? bx.filter(b => b !== 'tb') : bx); if (riv === false) delete m.rv; else if (!m.geo) S.streams(m, sd, boxes().includes('tb')); return m; };
const pickRow = (a, on) => `<p class="lab">真實地圖</p><div class="chips">${map(THEATRES, t => `<button class="nat${on === t.id ? ' on' : ''}" data-a="${a}" data-v="${t.id}" aria-pressed="${on === t.id}">${t.n}</button>`)}${btn('globe', null, '自己框一塊', 'nat pick')}</div><p class="lab">自由拼圖</p>`;
/* 開始以後只能換同樣形狀的地圖，城鎮才對得上 */
const swapOk = (s, m) => { const o = S.mapOf(s); return s.step === 'S' && !Object.keys(s.sites || {}).length || !!o && o.rows.join() === m.rows.join(); };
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
  ${K.fold('read', '一排一排唸出來擺', readout(m))}<div class="r wrap">${s ? btn('usemap', null, '這局用這張', 'go', lock() || empty || !swapOk(s, m)) : btn('newwith', null, '用這張開新戰局', 'go', empty)}${btn('copy', 'ws', '複製地圖碼', 'bt')}${btn('sheet', 'paste', '貼上地圖碼', 'bt')}${s ? btn('shop', '', '回到這一局', 'tx') : ''}</div>${s && !swapOk(s, m) ? '<p class="hint">這局已經開始了，只能改同樣形狀的地圖。</p>' : ''}`;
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
    const code = k === 'game' ? s && s.map : k === 'setup' ? U.setup && U.setup.code : shopState().code, m = code && S.decode(code); if (!m || !m.geo) return;
    const o = Object.assign({ rows: m.rows, map: m, pad: 3 }, k === 'game' ? Object.assign({}, K.over(s, K.now || {})) : { nats: NATS.map(n => n.id) }); if (k === 'game') { o.own = o.real; o.pad = 8; } S.atlas.draw(cv, m.geo, o); });
}
let mtRaf = 0; const remount = () => { cancelAnimationFrame(mtRaf); mtRaf = requestAnimationFrame(mount); }; S.atlas.onload(remount); addEventListener('resize', remount);


/* ---------- 動作 ---------- */
const wsPush = code => { const w = shopState(); w.h = (w.h || []).concat([[w.code, w.nat]]).slice(-30); w.code = code; };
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
Object.assign(A, {
  frame(v) { pkState().f = v; pkLive = null; paint(); }, zoom(v) { pkMove(0, 0, +v > 0 ? 1.25 : .8); }, turn(v) { pkMove(0, 0, 0, +v); },
  frameok() { const q = pkState(), w = shopState(), m = S.geo.fromFrame(q.g, FRAMES[q.f].r, w.np, seed(), ['base', 'sf', 'tda']); if (!m) return toast('地形資料還在載入，等一下再按。'); if (w.code) wsPush(S.encode(m)); w.id = 'geo'; w.nat = cityOf(m, w.np); U.page = 'shop'; U.view = 'tile'; paint(); topNow('right'); const b = $('.mapbox'); if (b) b.scrollIntoView({ block: 'center' }); },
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
  cell(v) { if (U.brush === 'v') return drawRiver(+v); const w = shopState(), m = S.decode(w.code), c = m.c[+v]; if (U.brush === 'n') { if (!c.t || c.t === 's') return toast('先放陸地，再放數字。'); U.sheet = { k: 'num', c: +v }; return paint(); } if (U.brush === 'x') Object.assign(c, { t: null, n: 0, g: 0, h: null }); else { c.t = U.brush; if ('sd'.includes(c.t)) c.n = 0; } m.p = m.p.filter(p => m.c[p.k].t === 's' && m.c[p.d].t && m.c[p.d].t !== 's'); if (m.n !== '自訂') m.n = m.n.replace(/改?$/, '改').slice(0, 16); wsPush(S.encode(m)); paint(); },
  setn(v) { const m = S.decode(shopState().code), c = m.c[U.sheet.c]; c.n = +v; wsPush(S.encode(m)); U.sheet = null; paint(); }, setg() { const m = S.decode(shopState().code), c = m.c[U.sheet.c]; c.g = c.g ? 0 : 2; wsPush(S.encode(m)); U.sheet = null; paint(); },
  box(v) { const b = boxes(), i = b.indexOf(v); if (i >= 0) b.splice(i, 1); else b.push(v); St.LS.set('boxes2', b.length ? b : ['base']); paint(); },
  usemap() { act('map', { code: shopState().code }); U.page = null; K.undress(); paint(); topNow(); }, shop(v) { if (v === 'edit') { U.ws = { id: 'own', np: St.state.order.length, code: St.state.map, h: [] }; U.rd = null; U.page = 'shop'; U.sheet = null; } else U.page = null; paint(); topNow(); },
  globe() { if (U.setup) U.setup = null; U.page = 'pick'; paint(); topNow(); }, dopaste() { const m = S.decode($('#paste').value); if (!m) return toast('這段不是地圖碼。'); wsPush(S.encode(m)); U.ws.id = 'own'; U.ws.nat = null; U.sheet = null; paint(); },
});
Object.assign(K, { THEATRES, thOf, preOf, loadWorld, view, mapBox, rivers, readout, shopState, boxes, boxesFor, make, pickRow, shop, natOf, cityOf, picker, pkState, mount, remount, dry, SITE, rooms, pkReset: () => { pkLive = null; } });
})();
