/* 鋼鐵列島：介面共用的零件和狀態。按鈕都走 data-a（動作）和 data-v（值），動作登記在 kit.A。 */
(function () {
'use strict';
const S = window.SIL, St = S.Store, { by, esc, GOODS, NC } = S;
/* 發佈時網址後面會加版本號，晚點才載的檔案也跟著用同一個 */
const VER = ((document.currentScript || {}).src || '').split('?')[1] || '';
const $ = q => document.querySelector(q), wide = matchMedia('(min-width:860px)');
const rnd = () => { const a = new Uint32Array(1); try { crypto.getRandomValues(a); return a[0] / 4294967296; } catch (e) { return Math.random(); } }, roll100 = () => Math.floor(rnd() * 100), seed = () => Math.floor(rnd() * 2147483647), d6 = () => 1 + Math.floor(rnd() * 6);
const sg = v => v > 0 ? '+' + v : String(v).replace('-', '−'), map = (l, f) => l.map(f).join('');

/* ---------- 這台裝置自己的畫面狀態 ---------- */
const newBt = () => ({ a: null, d: null, ter: 'plain', dir: 1, A: {}, D: {}, ta: 0, hand: false, ha: 7, hd: 7, at: null, p: 0 });
const U = { tab: 'map', page: null, nat: null, cart: {}, sheet: null, setup: null, bt: newBt(), ws: null, sel: null, mode: null, brush: 'f', hand: null, x: 0, view: 'tile', zoom: 1, pk: null, ack: {}, seen: {} };
/* 看過的說明記在這台裝置上，重新整理不會從頭再來 */
const ackKey = k => St.gid + '|' + k, acked = k => !!U.ack[ackKey(k)], ack = k => { U.ack[ackKey(k)] = 1; const l = Object.keys(U.ack); if (l.length > 120) l.slice(0, 60).forEach(x => { delete U.ack[x]; }); St.LS.set('ack', U.ack); };

/* ---------- 小零件 ---------- */
const flag = id => `<i class="flag" style="--c:${NC[id] || NC.x}"></i>`;
const who = (s, id) => `<span class="who">${flag(id)}${esc(S.nm(s, id))}</span>`;
const btn = (a, v, t, c, dis) => `<button class="${c || 'bt'}" data-a="${a}"${v != null ? ` data-v="${esc(v)}"` : ''}${dis ? ' disabled' : ''}>${t}</button>`;
const CG = { wood: '木', brick: '磚', wool: '羊', grain: '麥', ore: '礦', cloth: '布', steel: '鋼', paper: '紙', any: '任選' };
const CN = Object.assign(Object.fromEntries(GOODS.map(g => [g.id, g.n])), { any: '自選原料' });
const cg = (k, n) => n > 3 ? `<span class="cg g-${k}">${CG[k]}</span><b class="x">×${n}</b>` : `<span class="cg g-${k}">${CG[k]}</span>`.repeat(n);
const cost = c => `<span class="cost" role="img" aria-label="${Object.keys(c).map(k => `${CN[k]} ${c[k]}`).join('、')}">${Object.keys(c).map(k => cg(k, c[k])).join('')}</span>`;
/* 一疊牌：圖章加張數，拿牌時看 */
const haul = o => `<div class="haul">${map(Object.keys(CG).filter(k => o[k]), k => `<div class="g-${k}"><b>${CG[k]}</b><span>×${o[k]}</span><small>${CN[k]}</small></div>`)}</div>`;
const stepper = (a, k, v, lo, hi, l, al = l) => `<div class="stp"><span>${l}</span><button data-a="${a}" data-v="${k}" data-d="-1" aria-label="${al}減 1"${v <= lo ? ' disabled' : ''}>−</button><b class="num">${v}</b><button data-a="${a}" data-v="${k}" data-d="1" aria-label="${al}加 1"${v >= hi ? ' disabled' : ''}>+</button></div>`;
const natbar = (s, on, a, skip, extra) => `<div class="chips" role="group">${map(s.order.filter(i => i !== skip), i => `<button class="nat${i === on ? ' on' : ''}" data-a="${a}" data-v="${i}" aria-pressed="${i === on}">${flag(i)}${esc(S.nm(s, i))}${extra ? extra(i) : ''}</button>`)}</div>`;
const fold = (k, t, h) => `<details class="fold" data-k="${k}"><summary>${t}</summary>${h}</details>`;
const closeX = '<button class="x" data-a="close" aria-label="關閉">關閉</button>';
const lock = () => St.readonly();
const names = (s, l) => l.map(i => esc(S.nm(s, i))).join('、');

/* ---------- 說話、重畫、送出動作 ---------- */
/* 小訊息要蓋在面板上面，所以用 popover；舊瀏覽器沒有就照普通的元素畫 */
let tt; const pop = (e, on) => { if (!e.showPopover) return; if (e.popover !== 'manual') e.popover = 'manual'; try { e.hidePopover(); } catch (x) { /* 本來就關著 */ } if (on) e.showPopover(); };
const toast = t => { const e = $('#toast'); e.textContent = t; pop(e, 1); e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { e.className = ''; tt = setTimeout(() => pop(e), 260); }, 3200); };
const A = {}, kit = { paint: () => {} };
const act = (t, d) => { if (lock()) { toast('你目前只能看。請開局的人在分享選單用 email 把你加成編輯者。'); return null; } return St.push(t, d); };
const topNow = side => { if (wide.matches && St.state) { if (side !== 'left') $('#right').scrollTop = 0; if (side !== 'right') $('#left').scrollTop = 0; } else scrollTo(0, 0); };

Object.assign(kit, { S, St, VER, $, wide, rnd, roll100, seed, d6, sg, map, newBt, U, acked, ack, flag, who, btn, CG, CN, cg, cost, haul, stepper, natbar, fold, closeX, lock, names, toast, A, act, topNow, by, esc });
S.kit = kit;
})();
