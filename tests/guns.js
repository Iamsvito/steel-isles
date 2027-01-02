/* 砲兵群也叫得動。落單的、同伴都動過的：按「軍隊」要框得出來、選得到、走得過去。
   這回合剛造好的、幫忙打過仗的、哪裡都去不了的：不能框，點了要說為什麼。
   規則沒有改：走不走得到一律問 board.js 的 reach，這裡檢查畫面有沒有照著它說的做 */
const { page, table, done } = require('./lib'), P = page(), { S, K, St, U, B, T, text, odd, clean } = P, bad = [], J = JSON.stringify, N = 'red', WAIT = '這裡的部隊這回合動過了，或剛造好。', LOST = '砲兵群要跟著部隊走，現在沒有別的地方可以去。', DONE = '部隊這回合都動過了，或剛造好。';
const ok = (t, v, w) => { if (J(v) !== J(w)) bad.push(`${t}：應該是 ${J(w)}，結果是 ${J(v)}`); }, keys = o => Object.keys(o || {}).map(Number).sort((a, b) => a - b), copy = s => JSON.parse(J(s));
const foot = (s, i) => !!B.POW[s.men[i].k], art = s => B.all(s, N).find(i => s.men[i].k === 'art'), reach = (s, c, u) => keys(B.reach(s, N, c, u)), free = (s, c) => B.grid(s).land(c) && !S.guardAt(s, c) && !B.inHex(s, c).length;
/* 按「軍隊」：回傳黃框在哪幾格。打不開的話，回傳網站說的那句話 */
const army = () => { clean(); K.A.army(); return U.mode ? keys(K.card(St.state).mv) : T.textContent; };
/* 按「軍隊」以後點第 c 格，網站說什麼（沒有框起來的格子） */
const tap = c => { clean(); U.mode = { k: 'army', n: N }; const x = K.card(St.state); return x.mv && x.mv[c] ? '（選到了）' : x.no ? x.no(c) : ''; };
/* 像手指一樣：按「軍隊」，點第 c 格的部隊，再點第 k 格 */
const send = (c, k) => { clean(); K.A.army(); K.A.muster(c); K.now = K.card(St.state); if (U.mode && U.mode.k === 'go' && K.now.mv[k]) K.A.goto(k); };
/* 平常點第 c 格：有沒有「行動」的按鈕，寫什麼 */
const tile = c => { clean(); const x = K.field.onHex(St.state, c, N, true); return [x.b.some(b => /data-a="march"/.test(b)), text(x.b.join(' ') + ' ' + x.tip.join(' '))]; };
/* 開一局，輪到東京。home 是東京的部隊站的那一格，men 是站在那裡的部隊 */
const begin = (seed, x) => { const g = table(P, 'r-eu', 3, seed, x); g.to(N); const s = g.s, u = B.all(s, N).filter(i => foot(s, i)), home = s.men[u[0]].c; return Object.assign(Object.create(Object.getPrototypeOf(g), Object.getOwnPropertyDescriptors(g)), { home, men: u.filter(i => s.men[i].c === home), only: u.every(i => s.men[i].c === home) }); };
/* 選到砲兵群以後：黃框就是規則說走得到的那幾格，每一格都真的走得過去，也不能自己進攻 */
function walk(t, g, c) {
  const s = g.s, i = art(s), R = reach(s, c, [i]), now = J(s); if (!R.length) return bad.push(`${t}：這個情況應該走得到別格，測試擺錯了`);
  ok(`${t}，平常點那一格有按鈕`, tile(c), [true, '叫砲兵群行動 走路']); ok(`${t}，按「軍隊」有框起來`, army().includes(c), true); K.A.muster(c); ok(`${t}，點下去就選到它`, U.mode && [U.mode.k, U.mode.c, U.mode.u], ['go', c, [i]]); if (!U.mode || U.mode.k !== 'go') return;
  const x = K.card(s); ok(`${t}，黃框是走得到的格子`, keys(x.mv), R); ok(`${t}，不能自己進攻`, keys(x.mark), []); if (!text(x.b).includes('砲兵群') || !x.tag.includes('砲兵群')) bad.push(`${t}：卡片上沒有寫砲兵群`);
  B.grid(s).L.forEach(h => { if (x.mv[h.k]) return; const w = x.no(h.k); if (!w || odd(w) || !/。$/.test(w)) bad.push(`${t}，點第 ${h.k} 格走不到，說的是「${w}」`); });
  R.forEach(k => { g.s = JSON.parse(now); send(c, k); ok(`${t}，走到第 ${k} 格`, [g.s.men[i].c, g.s.men[i].r], [k, g.s.round]); ok(`${t}，走過以後不再框它`, B.inHex(g.s, k).some(j => foot(g.s, j) && B.fresh(g.s, j)) || !keys(K.card(g.s).mv).includes(k), true); });
  g.s = JSON.parse(now);
}

/* 一、落單：自己站在一格，旁邊有自己的部隊或城鎮 */
for (let q = 1; q <= 12; q++) { const g = begin(q), c = B.grid(g.s).L[g.home].nb.find(j => free(g.s, j)); if (c == null) continue; g.put('lay', { n: N, k: 'art', c, fix: 1 }); if (!reach(g.s, c, [art(g.s)]).length) continue; walk(`落單（第 ${q} 局）`, g, c); ok('落單：別的部隊照樣有框', army().includes(g.home), true); }

/* 二、同一格的部隊都動過了，只剩砲兵群 */
for (let q = 1; q <= 12; q++) {
  const g = begin(q), c = g.home, to = reach(g.s, c, g.men)[0]; if (!g.only || to == null) continue; g.put('lay', { n: N, k: 'art', c, fix: 1 }); const i = art(g.s), t = `同伴都動過（第 ${q} 局）`;
  ok(`${t}：還沒動以前，一起選`, (army(), K.A.muster(c), U.mode.u.length), g.men.length + 1); g.put('go', { n: N, u: g.men, c: to }); ok(`${t}：砲兵群留在原地`, g.s.men[i].c, c); ok(`${t}：「軍隊」打得開，只框它那一格`, army(), [c]); walk(t, g, c);
  send(c, to); ok(`${t}：跟上去了`, g.s.men[i].c, to); ok(`${t}：全部動過，就沒有東西可以選`, [U.mode, army()], [null, DONE]);
  /* 反過來：砲兵群在那裡等，動過的部隊走進來 */
  const h = begin(q), e = reach(h.s, h.home, h.men).find(j => free(h.s, j)); if (e == null) continue; h.put('lay', { n: N, k: 'art', c: e, fix: 1 }); h.put('go', { n: N, u: h.men, c: e }); if (reach(h.s, e, [art(h.s)]).length) walk(`動過的部隊走進來（第 ${q} 局）`, h, e);
}

/* 三、這回合剛造好：不能框。下一回合就可以 */
{
  const g = begin(3, { len: 'blitz' }); for (let q = 0; q < 6 && B.why(g.s, N, 'art'); q++) { g.to(null, 'B'); g.put('built', { n: N, k: 'p' }); g.to(N); } ok('造得出砲兵群', B.why(g.s, N, 'art'), '');
  const s = g.s, c = B.spots(s, N, 'art').map(x => x.c).find(j => free(s, j)); g.put('lay', { n: N, k: 'art', c }); const i = art(g.s); ok('真的造在那一格', i && [g.s.men[i].c, g.s.men[i].r], [c, g.s.round]);
  ok('剛造好：沒有框', army().includes(c), false); ok('剛造好：點了說為什麼', tap(c), WAIT); ok('剛造好：平常點那一格也不能叫它', tile(c), [false, WAIT]); const was = J(g.s); g.put('go', { n: N, u: [i], c: B.grid(g.s).L[c].nb[0] }); ok('剛造好：規則也不讓它走', J(g.s), was);
  g.to(N); walk('造好的下一回合', g, c);
}

/* 四、這回合幫忙打過仗：不能再走 */
{
  const g = begin(5); g.war(N, 'blue'); g.to(N); const s = g.s, e = s.men[B.all(s, 'blue').find(i => foot(s, i))].c, c = B.grid(s).L[e].nb.find(j => free(s, j)); g.put('lay', { n: N, k: 'l3', c, fix: 1 }); g.put('lay', { n: N, k: 'art', c, fix: 1 }); const u = B.inHex(g.s, c).find(i => foot(g.s, i)), i = art(g.s);
  ok('打仗以前，砲兵群和部隊一起選', (army(), K.A.muster(c), U.mode.u.slice().sort()), [u, i].sort()); g.put('raid', { n: N, c: e, u: [u], air: 0, ta: 0, td: 0, ra: [1, 1], rd: [6, 6] }); if (g.s.duel) g.put('defend', { td: 0 }); ok('真的打了一場', !!g.s.bat, true); U.seen.bat = g.s.bat && g.s.bat.no; /* 結果看過了，按「知道了」 */ ok('幫忙打過仗', g.s.men[i] && g.s.men[i].r, g.s.round); ok('幫忙打過仗：只框沒動過的部隊', army(), [g.home]); ok('幫忙打過仗：點了說為什麼', tap(c), WAIT);
}

/* 五、哪裡都去不了：不能框，也不能說成「動過了」 */
{
  const g = begin(2), s0 = J(g.s), c = B.grid(g.s).L.map(h => h.k).find(j => { const s = JSON.parse(s0); if (!free(s, j) || B.entry(s, N, j)) return false; s.men.gun = { n: N, k: 'art', c: j, r: 0 }; return !reach(s, j, ['gun']).length; }); g.put('lay', { n: N, k: 'art', c, fix: 1 });
  ok('去不了：沒有框', army(), [g.home]); ok('去不了：點了說為什麼', tap(c), LOST); ok('去不了：平常點那一格也說為什麼', tile(c), [false, LOST]); g.put('go', { n: N, u: g.men, c: reach(g.s, g.home, g.men)[0] }); if (!reach(g.s, c, [art(g.s)]).length) ok('去不了：別的部隊都動過，按「軍隊」說為什麼', army(), LOST);
}

/* 六、跟沒動過的部隊站在一起，只派砲兵群：黃框要換成它走得到的 */
{ const g = begin(4), c = g.home; g.put('lay', { n: N, k: 'art', c, fix: 1 }); const i = art(g.s); army(); K.A.muster(c); ok('一起選：黃框', keys(K.card(g.s).mv), reach(g.s, c, [...g.men, i])); g.men.forEach(j => K.A.gowith(j)); ok('只派砲兵群', U.mode.u, [i]); ok('只派砲兵群：黃框', keys(K.card(g.s).mv), reach(g.s, c, [i])); }

/* 七、12 張地圖，把砲兵群放在每一格都試：框不框跟規則一樣，別的部隊的框不變。打仗的時候，不能叫它去佔領 */
let spots = 0, yes = 0, lone = 0;
for (const k of Object.keys(S.THEATRES)) for (const np of [2, 3, 4]) {
  const mp = S.THEATRES[k].id || k, g = table(P, mp, np, 20 + np); g.to(N); g.war(N, 'blue'); g.to(N); if (g.s.over) continue; const base = J(g.s), others = keys(B.all(g.s, N).filter(i => g.s.men[i].c != null && B.fresh(g.s, i) && (foot(g.s, i) || g.s.men[i].k === 'fl')).reduce((o, i) => (o[g.s.men[i].c] = 1, o), {}));
  B.grid(g.s).L.forEach(({ k: c }) => {
    const s = JSON.parse(base); if (!B.grid(s).land(c) || S.guardAt(s, c) || B.host(s, c) && B.host(s, c) !== N || art(s)) return; s.men.gun = { n: N, k: 'art', c, r: 0 }; g.s = s; const R = reach(s, c, ['gun']), f = army(), want = [...new Set([...others, ...(R.length ? [c] : [])])].sort((a, b) => a - b), id = `${mp}（${np} 國）砲兵群在第 ${c} 格`; spots++; if (R.length) { yes++; if (!others.includes(c)) lone++; }
    ok(`${id}：黃框`, f, want); ok(`${id}：點那一格`, tap(c), want.includes(c) ? '（選到了）' : LOST); ok(`${id}：平常點那一格的按鈕`, tile(c)[0], want.includes(c));
    B.grid(s).L.forEach(h => { const x = K.field.onHex(s, h.k, N, true), m = /data-a="march" data-v="(\d+)"[^>]*>(?:(?!<\/button>).)*派部隊走進去/.exec(x.b.join('')); if (m && !B.inHex(s, +m[1]).some(i => foot(s, i) && B.fresh(s, i) && B.reach(s, N, +m[1], [i])[h.k])) bad.push(`${id}：叫砲兵群去佔領第 ${h.k} 格`); });
    s.men.gun.r = s.round; g.s = copy(s); if (!others.includes(c)) ok(`${id}：這回合動過就不框`, army(), others.length ? others : DONE);
  });
}
if (!lone) bad.push('沒有試到落單又走得到別格的');
done(`砲兵群叫得動（12 張地圖放了 ${spots} 格，${yes} 格走得到別處，其中 ${lone} 格是落單的）`, bad);
