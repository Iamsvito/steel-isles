/* 3.0：每國一台裝置，亂按整局。別國的東西按不動、錢不會變負的、城鎮和地圖對得上、重播一模一樣 */
const A = require('assert'), { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'geo', 'theatres'), bad = []; S.strict = true;
const J = JSON.stringify, MAPS = ['r-eu', 'r-tw', 'r-ea', 'r-med', 'old', 'isle', 'world', null];
function check(s, tag) {
  const V = S.verts(s); s.order.forEach(i => { const n = s.N[i]; if (!(Number.isInteger(n.gold) && n.gold >= 0)) bad.push(`${tag} ${i} 的錢是 ${n.gold}`); ['town', 'city', 'army', 'ship', 'rail'].forEach(k => { if (!(n[k] >= 0)) bad.push(`${tag} ${i} ${k} ${n[k]}`); });
    if (V) { const l = S.loose(s, i), c = Object.values(s.sites).filter(x => x.n === i && !x.o); ['town', 'city'].forEach(k => { if (c.filter(x => x.k === k).length + l[k] !== n[k]) bad.push(`${tag} ${i} 的${k}：地圖 ${c.filter(x => x.k === k).length}＋沒放 ${l[k]}≠${n[k]}`); }); } });
  if (V) { Object.keys(s.sites).forEach(v => { if (V[v].nb.some(j => s.sites[j])) bad.push(`${tag} 城鎮 ${v} 太近`); const c = s.sites[v], o = s.occ.filter(x => x.v === +v); if (!!c.o !== !!o.length || c.o && o[0].by !== c.o) bad.push(`${tag} 城鎮 ${v} 的佔領紀錄對不上`); });
    s.occ.forEach(o => { if (o.v == null || !s.sites[o.v]) bad.push(tag + ' 佔領的城鎮不在地圖上'); }); }
}
function game(seed) {
  const r = S.rng(seed * 101 + 7), pick = l => l[Math.floor(r() * l.length)], np = 2 + seed % 3, mp = MAPS[seed % MAPS.length], len = ['std', 'short', 'blitz'][seed % 3], acts = []; let s = null, l = 0;
  const push = (t, d, w) => { const a = { id: String(++l).padStart(5, '0') + 'aaaaaa' + l.toString(36), l, t, d, w }; acts.push(a); s = S.apply(s, a); return a; }, sd = () => Math.floor(r() * 2 ** 31), ids = S.NATS.slice(0, np).map(n => n.id), dev = Object.fromEntries(ids.map(i => [i, 'dev-' + i]));
  push('new', { id: 'g', name: 't', v3: 1, w: 'dev-red', grace: seed % 2 ? 0 : undefined, len, riv: 1, seed: sd(), map: mp ? S.encode(S.gen(mp, np, seed + 3)) : null, nats: ids.map((i, k) => ({ id: i, name: '甲乙丙丁'[k], trait: pick(Object.keys(S.TRAITS)) })) }, 'dev-red');
  A.equal(s.who.blue, 'dev-red'); ids.slice(1).forEach(i => push('who', { set: { [i]: dev[i] } }, dev[i])); if (seed % 5 === 0 && np > 2) { push('who', { set: { [ids[np - 1]]: null } }, 'dev-red'); }
  const stat = { war: 0, give: 0, take: 0, duel: 0, pact: 0, skip: 0 }, me = () => S.present(s), V = S.verts(s);
  /* 別人的裝置不能替他按 */
  const foul = () => { const i = pick(me()), o = pick(ids.filter(x => x !== i)), w = dev[i], n = s.N[o]; if (!s.who[o]) return; const was = J(s); [['gold', { n: o, d: 5 }], ['adj', { n: o, k: 'pp', d: 1 }], ['cnt', { n: o, k: 'army', v: n.army + 1 }], ['pay', { n: o, to: i, v: 1 }], ['site', { n: o, v: 3, k: 'town' }], ['built', { n: o, k: 'inf' }], ['trade', { n: o, l: [['wood', 1]] }], ['play', { a: o, d: i, goals: ['gold'] }], ['flag', { n: o, c: 5 }], ['law', { n: o, cat: 'gov', to: 'rep', roll: 0 }], ['ok', { at: S.at(s), n: [o], seed: 1 }], ['rail', { n: i }], ['pact', { k: 'trade', a: i, b: o }], ['fin', { pa: 'war', pd: 'war' }]].forEach(([t, d]) => S.apply(s, { id: 'x', l: 0, t, d, w })); if (J(s) !== was) bad.push(`#${seed} 別的裝置動得了${o}`);
    if (s.step === 'C' && S.seat(s) !== i) { S.apply(s, { id: 'x', l: 0, t: 'next', d: { at: S.at(s), seed: 1 }, w }); if (J(s) !== was) bad.push(`#${seed} 別人能結束${S.seat(s)}的回合`); } };
  const answer = () => { for (let g = 0; g < 40; g++) { const p = s.play, q = s.duel, n0 = l;
      if (q) { stat.duel++; push('defend', s.who[q.b.d] ? { td: pick([0, 1, 2]) } : { td: 1, auto: 1 }, s.who[q.b.d] || s.who[q.b.a]); }
      if (p) { const rest = me().filter(i => i !== p.a[0] && i !== p.d[0] && p.side[i] === undefined); rest.forEach(i => push('side', { n: i, v: pick(['', 'a', 'd']) }, s.who[i])); if (s.play) { if (s.who[p.d[0]]) push('pick', { w: 'd', v: pick(['war', 'war', 'back']) }, s.who[p.d[0]]); else push('unplay', {}, s.who[p.a[0]]); } if (s.play && s.play === p) bad.push(`#${seed} 都回答了還沒揭曉`); }
      s.asks.slice(0, 1).forEach(q => { push('ans', { id: q.id, v: r() < .6 ? 1 : 0 }, s.who[q.b] || 'nobody'); if (q.k === 'pact') stat.pact++; });
      s.give.slice(0, 1).forEach(x => { stat.give++; const v = Object.keys(s.sites).find(k => s.sites[k].n === x.from && s.sites[k].k === x.k && !s.sites[k].o); if (v == null) s.give = s.give.filter(y => y !== x); else push('given', { g: x.id, v: +v }, s.who[x.by] || 'nobody'); });
      if (l === n0) break; } };
  for (let guard = 0; !s.over && guard < 900; guard++) {
    if (r() < .3) foul(); const at = S.at(s);
    if (s.step === 'S') { if (V) me().forEach(i => { const p = S.autoSites(s, i); if (r() < .8 || seed % 5) p.forEach(([v, k]) => push('site', { n: i, v, k }, dev[i])); if (mp !== 'isle' && seed % 5 && Object.values(S.loose(s, i)).some(Boolean)) bad.push(`#${seed} ${mp} 幫 ${i} 放不完 ${J(S.loose(s, i))}`); }); }
    if (s.step === 'A') { const y = S.yields(s); if (V && !y) bad.push('沒有產出'); if (y) Object.values(y.got).forEach(g => Object.values(g).forEach(v => { if (!(v > 0)) bad.push(`#${seed} 產出 ${J(y.got)}`); })); if (s.riot && V) push('rob', { c: pick(s.riot ? S.sitesOf(s, s.riot).flatMap(v => V[v].c) : [0]) }, dev[pick(me())]); if (s.ev && S.by(S.EVENTS, s.ev.id).fx.bid && r() < .6) push('evwin', { n: pick(me()), v: 2 }, dev[pick(me())]); }
    if (s.step === 'B') me().forEach(i => { const n = s.N[i]; if (!n.fc) { const c = S.FOCUS.filter(f => !S.focusWhy(s, n, f)); if (c.length) push('focus', { n: i, f: pick(c).id }, dev[i]); } });
    if (s.step === 'C') { const i = S.seat(s), n = s.N[i], w = dev[i]; if (!s.who[i] && S.present(s).length < np) { bad.push(`#${seed} 輪到沒人玩的國家`); }
      for (let k = 0; k < 6; k++) { const c = pick(['town', 'city', 'built', 'built', 'trade', 'hit', 'play', 'flag', 'ask', 'peace', 'pay', 'len']);
        if ((c === 'town' || c === 'city') && V) { const o = V.filter(v => !S.siteWhy(s, i, v.i, c)); if (o.length) push('site', { n: i, v: pick(o).i, k: c }, w); }
        if (c === 'built') push('built', { n: i, k: pick(S.costs(s, n)).id, cash: r() < .1 }, w); if (c === 'len') push('cnt', { n: i, k: 'rail', v: n.rail + 1 }, w);
        if (c === 'trade') { const o = [[pick(S.GOODS).id, Math.floor(r() * 7) - 3]], b = S.bill(s, n, o), g0 = n.gold; push('trade', { n: i, l: o }, w); if (g0 + b >= 0 && n.gold !== Math.min(999, g0 + b)) bad.push(`#${seed} 買賣 ${J(o)} 應該 ${b}，錢從 ${g0} 變 ${n.gold}`); }
        if (c === 'flag' && V) push('flag', { n: i, c: Math.floor(r() * S.mapOf(s).c.length), off: r() < .2 }, w); if (c === 'pay') push('pay', { n: i, to: pick(ids), v: 2 }, w);
        const foes = ids.filter(x => S.enemies(s, i, x)), T = pick(ids.filter(x => x !== i));
        if (c === 'play' && !s.play) { n.pp = Math.max(n.pp, 1); push('play', { a: i, d: T, goals: [pick(['town', 'city', 'gold', 'humil'])], pa: r() < .8 ? 'war' : 'back' }, w); if (s.play && s.round <= S.grace(s)) bad.push('和平期能宣戰'); }
        if (c === 'ask') push('ask', { k: 'pact', a: i, b: T, p: pick(Object.keys(S.PACTS)) }, w); if (c === 'peace' && foes.length) { const x = S.enemies(s, i, foes[0]); push('ask', { k: 'peace', a: i, b: foes[0], w: x.id, v: 'w', keep: s.occ.slice(0, 1).map(o => o.id) }, w); }
        if (c === 'hit' && foes.length) { const d = pick(foes), at = V ? S.mapOf(s).c.findIndex((x, k) => S.holder(s, k) === d && x.t !== 's' && x.t !== 'x') : -1; stat.war++; push('duel', { b: { a: i, d, at: at >= 0 ? at : null, ter: 'plain', dir: 2, A: { l3: 2 }, D: { l1: 1 } }, ta: 0, ra: [5, 5], rd: [2, 2] }, w); answer();
          const v = V && Object.keys(s.sites).find(k => s.sites[k].n === d && !s.sites[k].o); if (v != null && v !== false && r() < .7 && s.enemies !== 1) { push('take', { by: i, v: +v }, w); stat.take++; const o = s.occ.find(y => y.by !== i && y.from === i); if (o) push('freed', { o: o.id }, w); } }
        answer(); check(s, `#${seed} ${at} ${c}`); if (bad.length) return { s, acts, stat }; }
      push('next', { at: S.at(s), seed: sd() }, w); }
    else { answer(); if (s.step === 'D') s.wars.forEach(w => { if (w.id !== 'ww' && r() < .3) push('yield', { w: w.id, n: w.a[0] }, s.who[w.a[0]] || 'nobody'); }); answer(); const a0 = S.at(s), M = me(); M.forEach((i, k) => { if (S.at(s) === a0) { push('ok', { at: a0, n: [i], seed: sd() }, dev[i]); if (k < M.length - 1 && S.at(s) !== a0) bad.push(`#${seed} ${a0} 還有人沒好就往下走`); } }); if (S.at(s) === a0) bad.push(`#${seed} ${a0} 大家都好了卻沒往下`); }
    check(s, `#${seed} ${at}`); if (bad.length) break;
  }
  if (!s.over) bad.push(`#${seed} 沒有走到終局 ${S.at(s)}`); return { s, acts, stat };
}
const N = +process.argv[2] || 240, sum = {}; let n = 0;
for (let i = 1; i <= N && !bad.length; i++) { const { s, acts, stat } = game(i); n += acts.length; Object.keys(stat).forEach(k => { sum[k] = (sum[k] || 0) + stat[k]; }); if (i % 8 === 0 && !bad.length) { const a = J(S.fold(acts)), b = J(S.fold(acts.slice().reverse())); if (a !== b) bad.push(`#${i} 重播順序不同，結果不一樣`); } }
if (!bad.length && ['war', 'give', 'take', 'duel', 'pact'].some(k => !sum[k])) bad.push('有些情況沒有測到 ' + J(sum));
done(`一方只能控制一方（${N} 局、${n} 個動作，${sum.take} 次攻城、${sum.give} 次割讓）`, bad);
