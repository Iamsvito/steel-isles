/* 打仗的帶路：開戰以後照著紅箭頭走，真的走得到、打得到。
   每張內建地圖、每一對國家都試：照 lead 說的走路、打守軍、放航線，最後一定走進他的地，或打到他的部隊；步數也要跟它說的一樣 */
const { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'board', 'geo', 'theatres'), B = S.bd, ids = ['red', 'blue', 'white', 'orange'], bad = [], J = JSON.stringify;
const maps = Object.keys(S.THEATRES).map(k => S.THEATRES[k].id || k), cnt = { at: 0, walk: 0, mob: 0, pass: 0, block: 0, sea: 0, no: 0, none: 0 }; let wars = 0, met = 0, far = 0, treaty = 0, pirates = 0, blocked = 0;
function game(mp, np, seed) {
  let s = null, l = 0; const put = (t, d) => { s = S.apply(s, { id: String(++l).padStart(5, '0') + 'aaaaaa' + l.toString(36), l, t, d, w: 'z' }); return s; }, N = ids.slice(0, np), at = () => S.at(s);
  put('new', { id: 'g', name: 't', v3: 2, mv: 1, pc: 2, riv: 1, w: 'z', grace: 0, len: 'std', seed, map: S.encode(S.gen(mp, np, seed)), nats: N.map(i => ({ id: i, name: i, trait: 'land' })) }); N.forEach(i => { S.autoSites(s, i).forEach(([v, k]) => put('site', { n: i, v, k })); put('auto4', { n: i }); });
  const to = n => { for (let g = 0; g < 300; g++) { const r = S.robber(s); if (s.step === 'A' && r) put('rob', { c: S.verts(s)[S.sitesOf(s, s.riot)[0]].c.find(k => B.grid(s).land(k)) }); if (s.step === 'C') { if (S.seat(s) === n && g) return; put('next', { at: at(), seed: g }); } else put('ok', { at: at(), n: N, seed: g }); } };
  return { put, to, at, get s() { return s; } };
}
for (const mp of maps) for (const np of [2, 3, 4]) {
  const G = game(mp, np, 7 + np), N = G.s.order;
  for (const n of N) for (const d of N) {
    if (n === d) continue; const g = game(mp, np, 7 + np); g.to(n); g.put('adj', { n, k: 'pp', d: 3 }); g.put('play', { a: n, d, goals: ['gold'], pa: 'war', all: 1 }); N.filter(i => i !== n && i !== d).forEach(i => g.put('side', { n: i, v: '', seed: 1 })); g.put('pick', { w: 'd', v: 'war', seed: 1 });
    if (!S.enemies(g.s, n, d)) { bad.push(`${mp} ${n} 對 ${d} 沒有開戰`); continue; } wars++;
    const was = J(g.s), L0 = B.lead(g.s, n, d), id = `${mp}（${np} 國）${n} 打 ${d}`; if (J(g.s) !== was) bad.push(`${id}：帶路改到了局面`); cnt[L0.k]++;
    if (L0.path && (!B.all(g.s, n).some(i => g.s.men[i].c === L0.path[0]) || L0.path.length !== L0.t + 2)) bad.push(`${id}：路線的頭尾不對`);
    /* 要先簽「軍隊通行」的：簽了以後，就不會再叫人跟同一國簽 */
    if (L0.k === 'pass') { g.put('ask', { k: 'pact', a: n, b: L0.by, p: 'pass' }); const q = g.s.asks.find(x => x.p === 'pass'); if (!q) bad.push(`${id}：沒辦法找 ${L0.by} 簽軍隊通行`); else { g.put('ans', { id: q.id, v: 1 }); const L = B.lead(g.s, n, d); if (L.k === 'pass' && L.by === L0.by) bad.push(`${id}：簽了軍隊通行，還說要跟 ${L0.by} 簽`); if (L.k === 'no') bad.push(`${id}：簽了軍隊通行，反而過不去`); treaty++; } }
    /* 別國的部隊擋在路上的：拿開以後，就不會再說他擋路 */
    if (L0.k === 'block') { B.all(g.s, L0.by).filter(i => L0.path.includes(g.s.men[i].c)).forEach(i => g.put('lift', { n: L0.by, i })); const L = B.lead(g.s, n, d); if (L.k === 'no' || L.k === 'block' && L.by === L0.by) bad.push(`${id}：${L0.by} 的部隊讓開了，還是過不去（${J(L)}）`); }
    if (['pass', 'block', 'no', 'none'].includes(L0.k)) { far++; continue; }
    /* 照著走。打守軍時骰子都給最好的（只試走法），放航線的牌不管 */
    let ok = 0, steps = 0, segs = 0; for (let r = 0; r < 40 && !ok; r++) {
      for (let q = 0; q < 30 && !ok; q++) {
        const s = g.s, us = B.all(s, n).filter(i => B.POW[s.men[i].k] && B.fresh(s, i)); if (!us.length) break; const L = B.lead(s, n, d, us); if (L.k === 'pass' && ['at', 'walk', 'mob'].includes(B.lead(s, n, d).k)) break; /* 走在前面的那支已經過去了，下回合再走 */ if (!['at', 'walk', 'mob', 'sea'].includes(L.k)) { bad.push(`${id}：走到一半變成 ${L.k}`); ok = -1; break; }
        if (L.k === 'sea') { const a = s.way[L.e]; if (a || B.why(s, n, 'ship')) { bad.push(`${id}：叫人放航線，卻放不了：${B.why(s, n, 'ship')}`); ok = -1; break; } g.put('lay', { n, k: 'ship', e: L.e }); if (!g.s.way[L.e]) { bad.push(`${id}：說好的那一段航線放不下去`); ok = -1; break; } segs++; continue; }
        const c = L.path[1], u = us.filter(i => s.men[i].c === L.path[0]), x = B.guard(s, c);
        if (L.k === 'at') { if (x === d) { if (B.raidWhy(s, n, c, 'z')) break; if (!B.strike(s, n, c).length) { bad.push(`${id}：說在旁邊，卻打不到`); ok = -1; break; } ok = 1; } else { const q = B.reach(s, n, L.path[0], u.slice(0, 1))[c]; if (!q) { if (S.enemies(s, n, d).r >= s.round) break; bad.push(`${id}：說在旁邊，卻走不進去`); ok = -1; break; } g.put('go', { n, u: u.slice(0, 1), c }); ok = S.holder(g.s, c) === n || g.s.men[u[0]].c === c ? 1 : -1; } break; }
        if (L.k === 'mob') { if (!B.strike(s, n, c).length) { bad.push(`${id}：叫人打守軍，卻打不到`); ok = -1; break; } const m = B.best(s, n, c); g.put('raid', { n, c, u: m, air: 0, ta: 0, td: 0, ra: [6, 6], rd: [1, 1] }); if (S.guardAt(g.s, c)) { bad.push(`${id}：守軍打不掉`); ok = -1; break; } steps++; break; }
        if (!B.reach(s, n, L.path[0], u.slice(0, 1))[c]) { bad.push(`${id}：叫人走到 ${c}，卻走不到`); ok = -1; break; } g.put('go', { n, u: u.slice(0, 1), c }); if (g.s.men[u[0]].c !== c) { bad.push(`${id}：走了卻沒到`); ok = -1; break; } steps++; break;
      }
      if (!ok) g.to(n);
    }
    /* 航線放好以後來了海盜：不能叫人去蓋村莊，要說是海盜擋的 */
    if (segs && pirates < 60) { const s = g.s, G4 = B.grid(s), sea = [...new Set(Object.keys(s.way).filter(e => s.way[e].n === n && s.way[e].k === 'ship').flatMap(e => G4.E[e].h.filter(c => G4.sea(c))))]; sea.forEach(c => { const q = B.lead(Object.assign({}, s, { pir: c }), n, d), q0 = B.lead(s, n, d); pirates++; if (q.k === 'no' && q0.path && q.why !== 'pir') bad.push(`${id}：海盜擋住航線，卻說是 ${q.why}`); if (q.why === 'pir') blocked++; }); }
    if (ok === 1 && ['at', 'walk'].includes(L0.k) && steps !== L0.t) bad.push(`${id}：說走 ${L0.t} 次，結果走了 ${steps} 次`);
    if (ok === 1) met++; else if (!ok) bad.push(`${id}：照著走 40 回合還碰不到（${J(L0)}）`);
  }
}
for (const k of ['at', 'walk', 'mob', 'sea', 'pass', 'block']) if (!cnt[k]) bad.push(`沒有試到「${k}」`);
if (!blocked) bad.push('沒有試到海盜擋住航線');
done(`打仗的帶路（12 張地圖、${wars} 場戰爭，${met} 場照著走都碰得到，${far} 場要先談條約或真的到不了。簽了 ${treaty} 次軍隊通行）`, bad);
