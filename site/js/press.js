/* 鋼鐵列島：號外和最後通牒長什麼樣子。
   宣戰有結果，印一張號外；守方被宣戰，先收到一封最後通牒。三個時代三種樣子：
   蒸汽時代是手寫公文，帝國時代是電報紙條，鋼鐵時代是打字的廣播稿。
   這裡只把資料變成網頁。什麼時候出現、看過了沒有，在 play.js；結果由引擎記在 s.press。 */
(function (root) {
'use strict';
const S = root.SIL, { esc, NC } = S, RED = '#7a1b20', INK = '#1d1812';
const map = (l, f) => l.map(f).join('');

/* ---------- 文字 ---------- */
/* 一行有幾個字寬，標題才知道要印多大。中文算 1，英文和數字窄一點 */
const wide = t => Math.max(1, [...String(t)].reduce((a, c) => a + (c > '\u2e7f' ? 1 : /[a-z ]/.test(c) ? .56 : .68), 0));
const han = y => String(y).replace(/\d/g, d => '〇一二三四五六七八九'[d]);
/* 五種頭條：前半句小一點，後半句印最大 */
const HEAD = {
  war: (a, d) => [[`${a}對`, d], '宣戰'],
  raid: (a, d) => [[`${a}對`, d], '不宣而戰'],
  dback: (a, d) => [[d], '接受通牒'],
  aback: a => [[a], '撤回要求'],
  both: () => [['兩國各退一步，'], '戰雲消散'],
};
const MARK = { dback: '答應', aback: '取消', both: '和平' };
const TELL = {
  war: () => '下一回合起，兩邊就能進攻。',
  raid: () => '沒有通牒，直接開打。下一回合起，兩邊就能進攻。',
  dback: (a, d) => `${d}照著做，沒有打起來。`,
  aback: a => `${a}只是嚇嚇人，什麼都沒拿到。`,
  both: () => '兩邊都退讓，沒有打起來。',
};
/* 名字太長就分兩行，不然字會太小 */
const lines = l => l.length > 1 && wide(l.join('')) <= 8 ? [l.join('')] : l;
const when = o => o.age ? `<u>${o.y}</u> 年` : han(o.y) + '年';
const title = (k, a, d) => { const [l, b] = HEAD[k](a, d); return l.join('') + b; };
/* 一個字一個字排，才能一個字一個字印出來。i 是第幾個字 */
const chars = (t, i0) => map([...t], (c, i) => `<i style="--i:${i + i0}">${esc(c)}</i>`);
/* 直寫的時候，£6 這種短的英文和數字要站著，不要躺下來 */
const up = t => esc(t).replace(/(^|[^&#\w])([£+−]?\d{1,3})(?!\w)/g, '$1<u>$2</u>');

/* ---------- 圖 ---------- */
/* 旗子：fly 迎風、hang 垂下來、roll 收起來。畫在旗桿的座標裡，桿底是原點。lean 是旗桿歪幾度，旗面再自己歪回來一點 */
const CLOTH = {
  fly: ['M0-92C14-99 27-84 43-90S61-96 68-92V-48C54-54 41-41 27-47S10-54 0-50Z', 'M17-92V-50M22-90.500V-48.500M27-88.500V-46.500M50-92.500V-49.500M55-94V-51'],
  hang: ['M0-92C9-92 20-88 25-80 30-66 23-52 27-35 21-31 17-38 13-33 9-39 4-35 0-46Z', 'M9-88C12-70 8-54 11-38M17-85C20-68 15-54 19-38'],
  roll: ['M-1-94C5-91 7-84 7-76 9-62 8-46 5-32 4-26 2-22-1-19-5-23-7-29-7-37-9-52-9-68-6-82-5-88-4-92-1-94Z', 'M-7-82C-1-80 4-76 7-71M-8-66C-2-63 3-59 8-54M-8-49C-3-46 2-42 7-37M-7-34C-4-31-1-28 3-26'],
};
function flag(id, x, y, lean, dir, kind, tip, size) {
  const [d, hatch] = CLOTH[kind], sk = kind === 'fly' ? (lean * dir * -.62).toFixed(1) : 0;
  return `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${size || 1})"><path d="M0 0V-100" stroke="${INK}" stroke-width="3.400" stroke-linecap="round"/><path d="${tip ? 'M0-112 4.500-101 0-95-4.500-101Z' : 'M0-98a4 4 0 1 1 .01 0Z'}" fill="${INK}"/>
    <g transform="scale(${dir} 1) skewY(${sk})"><path d="${d}" fill="${NC[id] || NC.x}" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/><path d="${hatch}" fill="none" stroke="${INK}" stroke-opacity=".38" stroke-width="1.300" stroke-linecap="round"/></g></g>`;
}
/* 兩面旗子擺的樣子，就是這次的結果：衝向對方、降下來、捲起來帶走、各自垂下 */
const CLOUD = (x, y) => `<path transform="translate(${x} ${y})" d="M0 0H34M6-7c0-8 11-9 13-3 6-5 13 0 10 6M-4 7H24" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="1.800" stroke-linecap="round"/>`;
const SCENE = {
  war: (a, d) => flag(a, 92, 116, 27, -1, 'fly', 1) + flag(d, 208, 116, -27, 1, 'fly', 1),
  raid: (a, d) => flag(d, 196, 116, 22, 1, 'fly', 1, .84) + flag(a, 70, 116, 46, -1, 'fly', 1, 1.1),
  dback: (a, d) => flag(a, 74, 116, -3, 1, 'fly', 0) + flag(d, 196, 114, 46, 1, 'hang', 0, .9),
  aback: (a, d) => flag(a, 92, 116, -24, 1, 'roll', 0) + flag(d, 200, 116, 3, 1, 'fly', 0),
  both: (a, d) => flag(a, 70, 116, -5, -1, 'hang', 0) + CLOUD(112, 44) + CLOUD(154, 66) + flag(d, 230, 116, 5, 1, 'hang', 0),
};
const scene = (k, A, D) => `<svg viewBox="0 0 300 118" role="img" aria-label="${esc(A.n)}和${esc(D.n)}的國旗">${SCENE[k](A.id, D.id)}<path d="M20 116.500H280" stroke="${INK}" stroke-width="1.600"/></svg>`;
const mini = x => `<i class="np-i" style="--c:${NC[x.id] || NC.x}"></i>${esc(x.n)}`;
/* 印章：外框加字。兩個字橫排，是結果；官印直排，從右邊讀起，是哪一國蓋的 */
const box = (w, h) => `<path d="M3 4.500 ${w - 2.500} 2.500 ${w - 3.500} ${h - 3} 2.500 ${h - 2.500}Z" fill="none" stroke="${RED}" stroke-width="3.400" stroke-linejoin="round"/><path d="M7.500 8.500 ${w - 7} 7 ${w - 8} ${h - 7.500} 7 ${h - 7}Z" fill="none" stroke="${RED}" stroke-width="1.100"/>`;
const stamp = t => `<svg class="np-s" viewBox="0 0 74 42" aria-hidden="true">${box(74, 42)}<text x="37" y="29.500" class="w2">${t}</text></svg>`;
const SEAL = ['', '國之印', '之印', '印', '', '印', ''];
function seal(name) {
  const n = [...String(name)], cjk = n.every(c => c > '\u2e7f'), l = cjk && n.length < 7 ? n.concat(...SEAL[n.length]) : [...'外交之印'], r = Math.ceil(l.length / 2), H = r * 24 + 15;
  return `<svg class="np-s np-seal" viewBox="0 0 64 ${H}" aria-hidden="true">${box(64, H)}${map(l, (c, i) => `<text x="${i < r ? 44.500 : 19.500}" y="${27.500 + (i % r) * 24}">${esc(c)}</text>`)}</svg>`;
}
/* 蠟封：一團壓扁的蠟，中間壓出寄信國家的第一個字 */
const wax = t => `<svg class="np-wax" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="wx" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#a8383a"/><stop offset=".5" stop-color="#86222a"/><stop offset="1" stop-color="#5c1118"/></radialGradient></defs>
  <path d="M51 4C64 2 72 11 81 15S97 31 94 43 99 62 92 73 75 84 67 92 45 98 35 93 16 88 11 76 1 59 5 46 7 25 19 17 38 6 51 4Z" fill="url(#wx)"/><path d="M51 4C64 2 72 11 81 15S97 31 94 43" fill="none" stroke="#c96a63" stroke-opacity=".55" stroke-width="1.600" stroke-linecap="round"/>
  <circle cx="50" cy="49" r="31" fill="#7a1b22" stroke="#4d0d13" stroke-width="2.500"/><path d="M23 64A31 31 0 0 0 77 64" fill="none" stroke="#c96a63" stroke-opacity=".6" stroke-width="1.500"/><text x="50" y="62.500" class="sh">${esc(t)}</text><text x="50" y="61">${esc(t)}</text></svg>`;
/* 電報局的日戳：圓圈裡是年份 */
const postmark = y => `<svg class="np-pm" viewBox="0 0 84 84" role="img" aria-label="${y} 年"><g fill="none" stroke="${INK}"><circle cx="42" cy="42" r="39.500" stroke-width="2.400"/><path d="M5 28.500H79M5 55.500H79" stroke-width="1.500"/></g><text x="42" y="51.500" class="yy">${y}</text><text x="42" y="23" class="tt">電報</text><text x="42" y="71" class="tt">年</text></svg>`;
/* 老式的麥克風：一圈框，中間用彈簧吊著 */
const mike = `<svg class="np-mic" viewBox="0 0 44 50" aria-hidden="true"><g fill="none" stroke="${INK}" stroke-linecap="round"><circle cx="22" cy="20" r="17.500" stroke-width="2.600"/><circle cx="22" cy="20" r="8.500" stroke-width="2.200"/><path d="M9.600 7.600 16 14M34.400 7.600 28 14M9.600 32.400 16 26M34.400 32.400 28 26" stroke-width="2.200" stroke-dasharray="1.600 2.200" stroke-linecap="butt"/><path d="M17.500 20H26.500M19 16.500H25M19 23.500H25" stroke-width="1.300"/><path d="M22 38V45M11 48H33" stroke-width="3"/></g></svg>`;
/* 摩斯密碼：電報那張的花邊就是年份，真的可以解出來 */
const MORSE = ['-----', '.----', '..---', '...--', '....-', '.....', '-....', '--...', '---..', '----.'];
const morse = y => `<span class="np-mo" aria-hidden="true">${map([...String(y)], d => `<u>${map([...MORSE[d]], c => `<i class="${c === '-' ? 'd' : ''}"></i>`)}</u>`)}</span>`;
/* 紅筆畫的線 */
const pencil = '<svg class="np-pen" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M3 8C40 3 92 4 128 6S180 9 197 4C160 8 120 9 92 12"/></svg>';

/* 報頭右邊：年份。電報那張蓋在日戳裡，廣播稿那張前面有一支麥克風 */
const year = o => o.age === 1 ? `<span class="np-on">列島日報</span>${postmark(o.y)}` : `${o.age ? `${mike}<span class="np-on">廣播稿</span>` : ''}<span class="np-y">${when(o)}</span>`;

/* ---------- 號外 ----------
   o：{ k 結果, age 時代, y 年份, A 攻方, D 守方, a 攻方的盟友, d 守方的盟友, want 要求, due 桌上要做的事 }，國家是 { id, n } */
function extra(o) {
  const { k, age, A, D } = o, [l0, big] = HEAD[k](A.n, D.n), l = lines(l0), n1 = Math.max(...l.map(wide)), off = k === 'aback' || k === 'both', mark = MARK[k] ? stamp(MARK[k]) : ''; let i = 0;
  const top = l.map(t => { const h = chars(t, i); i += [...t].length; return `<span class="np-l">${h}</span>`; }).join('');
  const side = (x, al) => `<div><b>${esc(x.n)}</b><small>${al.length ? `盟友 ${map(al, mini)}` : '沒有盟友'}</small></div>`;
  const tell = k === 'dback' && o.due && o.due.length ? o.due : [TELL[k](A.n, D.n)];   // 對方答應：直接說他做了什麼
  return `<div class="np np${age} is-${k}" tabindex="-1" autofocus style="--a:${n1.toFixed(2)};--b:${big.length};--n:${i}"><article class="np-p">
    <header class="np-h"><b class="np-x">號外</b>${year(o)}</header>${age === 1 ? morse(o.y) : ''}
    <figure class="np-f">${scene(k, A, D)}<figcaption>${side(A, o.a)}${side(D, o.d)}</figcaption></figure>
    <div class="np-b">${age === 2 ? '<p class="np-hi">各位聽眾：</p>' : ''}<h1 id="nph" aria-label="${esc(title(k, A.n, D.n))}">${top}<b class="np-v">${chars(big, 0)}</b>${age === 2 && off ? pencil : ''}</h1>
      <p class="np-w"><small>要求</small><span${off ? ' class="np-no"' : ''}>${up(o.want)}</span>${age ? '' : mark}</p>${age ? mark : ''}<p class="np-t">${map(tell, up)}</p></div>
    ${age ? '' : wax([...A.n][0])}
  </article><button class="np-k" data-a="knew">知道了</button></div>`;
}

/* ---------- 最後通牒 ----------
   只拿畫得出來的東西：誰寄的、寄給誰、要什麼、哪一年。攻方是不是在嚇人不會傳進來，從信上絕對看不出來 */
function letter(o) {
  const { age, A, D } = o;
  return `<article class="np-p np-note np${age}" data-k="${esc(o.id || '')}"><header class="np-h"><b class="np-x">最後通牒</b>${age === 1 ? postmark(o.y) : `<span class="np-y">${when(o)}</span>`}</header>
    <div class="np-b"><p class="np-to">${esc(D.n)}：</p><p class="np-q">我要你<b>${up(o.want)}</b>。</p><p class="np-or">不答應，就開戰。</p><p class="np-by">${esc(A.n)}${seal(A.n)}</p></div></article>`;
}

/* 一張要剛好放進畫面：放不下就整張縮小一點，再放不下才讓它往下捲。直寫的字多了會往左邊長，還要看寬度。信只看寬度 */
function fit(e) {
  const b = e && e.querySelector('.np-b'); if (!b) return; const box = e.classList.contains('np-note') ? null : e.parentElement, tate = e.classList.contains('np0');
  const side = () => !tate || b.scrollWidth <= b.clientWidth + 1, tall = () => !box || box.scrollHeight <= box.clientHeight + 1, shrink = ok => { for (let z = 1; z > .5; z -= .05) { e.style.setProperty('--z', z.toFixed(2)); if (ok()) return true; } return false; };
  e.style.removeProperty('--bh'); if (!shrink(() => side() && tall()) && !side()) { e.style.setProperty('--bh', '300px'); shrink(side); }
}

/* ---------- 字型 ----------
   只跟 Google 要用得到的字。有人宣戰就先載好，結果出來才不會等 */
const WORDS = '號外列島日報廣播稿各位聽眾電報年要求還盟友沒有最後通牒我你不答應就開戰之國印外交付了給還差用資源卡抵張，。：+−£0123456789〇一二三四五六七八九' + S.GOALS.map(g => g.q + (g.o || '')).join('') + Object.values(HEAD).map(f => f('', '')).flat(2).join('') + Object.values(TELL).map(f => f('', '')).join('') + Object.values(MARK).join('');
const FAM = ['family=LXGW+WenKai+TC:wght@700', 'family=Noto+Serif+TC:wght@600;900', 'family=Noto+Serif+TC:wght@600;900&family=Special+Elite'], got = {};
const fontURL = (age, t) => `https://fonts.googleapis.com/css2?${FAM[age]}&text=${encodeURIComponent([...new Set(WORDS + t)].filter(c => c > ' ').sort().join(''))}&display=swap`;
function fonts(age, t) { const u = fontURL(age, t); if (got[u] || !root.document) return; got[u] = 1; const e = document.createElement('link'); e.rel = 'stylesheet'; e.href = u; document.head.append(e); }

S.press = { extra, letter, title, fit, fonts, fontURL, wide };
})(window);
