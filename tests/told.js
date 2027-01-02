/* 打完一定看得到結果。像真的在玩：按網站上的按鈕，每一回合都打，再加上復原重打、打到一半重新打開、兩支手機連線。
   4.3.1 以前用「這回合第幾場」來記看過了沒，每回合又從 1 重數，所以第二次打仗起，每回合的第一場都沒有結果。
   守方卡片上的戰力要跟真的打的時候一樣：那時候空軍只算在卡片上，沒有派出去 */
let z = 20270102; const rand = () => { z = (z + 0x6D2B79F5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, int = n => Math.floor(rand() * n);
Math.random = rand; Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: a => { a[0] = Math.floor(rand() * 4294967296); return a; } } });
const { page, done, NAME } = require('./lib'), P = page(), { S, K, St, U, B, T, text, odd, clean } = P, A = K.A, ids = ['red', 'blue', 'white', 'orange'], bad = [], cnt = { fight: 0, first: 0, air: 0, hand: 0, mob: 0, redo: 0, next: 0, again: 0, open: 0, link: 0, old: 0 }, FAR = 'zzzzzzzzzzzz';
/* 手機的記憶：這個測試要用到，所以給它一個真的 */
const box = new Map(); globalThis.localStorage = { getItem: k => box.has(k) ? box.get(k) : null, setItem: (k, v) => { box.set(k, String(v)); }, removeItem: k => { box.delete(k); } };
const say = (id, t) => { const x = `${id}：${t}`; if (!bad.includes(x)) bad.push(x); return 0; }, now = () => St.state, told = c => !!(c && c.go && c.go[0] === 'seen'), sum = l => l[0] + l[1];
const card = id => { const c = K.card(now()), t = text(c.h) + ' ' + text(c.b || ''); if (odd(t)) say(id, `卡片上有怪字：${t.slice(0, 80)}`); return c; };
/* 別支手機按的動作 */
let q = 0; const other = (t, d) => { let m = 0; St.acts.forEach(a => { m = Math.max(m, a.l); }); const a = { id: String(m + 1).padStart(5, '0') + 'qqqqqq' + (q++).toString(36), l: m + 1, t, d, w: FAR }; St.acts.set(a.id, a); St.state = S.fold([...St.acts.values()]); return now(); };
const push = (n, t, d) => now().who[n] === FAR ? other(t, d) : St.push(t, d);
/* 關掉網頁再打開。know：這支手機還記不記得看過哪一場 */
const reopen = know => { if (!know) { box.delete('sil.seen'); } U.seen = {}; const g = St.gid; St.open(g); if (K.remember) K.remember(now()); };

function begin(mp, np, seed, x) {
  const N = ids.slice(0, np); clean(); U.hand = null; St.create({ name: 't', len: 'blitz', rolls: 6, amb: 0, nuke: 0, riv: 0, grace: 0, seed, ...(mp ? { map: S.encode(S.gen(mp, np, seed)) } : {}), pc: 2, nats: N.map(i => ({ id: i, name: NAME[i], trait: 'land' })), ...x }); if (K.remember) K.remember(now());
  if (mp) N.forEach(i => { S.autoSites(now(), i).forEach(([v, k]) => St.push('site', { n: i, v, k })); if (now().cfg.pc) St.push('auto4', { n: i }); }); return N;
}
/* 走到某一步。C 的話走到輪到 n */
function onward(n, step = 'C') {
  for (let g = 0; g < 200; g++) {
    let s = now(); if (s.over) return 0; if (g && s.step === step && (step !== 'C' || S.seat(s) === n)) return 1; const r = S.robber(s);
    if (s.step === 'A' && r && S.verts(s)) { push(r, 'rob', { c: S.verts(s)[S.sitesOf(s, s.riot)[0]].c.find(k => S.mapOf(s).c[k].n) }); s = now(); }
    if (s.step === 'C') push(S.seat(s), 'next', { at: S.at(s), seed: g }); else { const at = S.at(s); s.order.filter(i => s.who[i] !== FAR).length && St.push('ok', { at, n: s.order.filter(i => s.who[i] !== FAR), seed: g }); if (S.at(now()) === at && s.order.some(i => s.who[i] === FAR)) other('ok', { at, n: s.order.filter(i => s.who[i] === FAR), seed: g }); }
  } return 0;
}
const war = (a, d) => { push(a, 'adj', { n: a, k: 'pp', d: 9 }); push(a, 'play', { a, d, goals: ['gold'], pa: 'war', all: 1 }); now().order.filter(i => i !== a && i !== d).forEach(i => push(i, 'side', { n: i, v: '', seed: 1 })); push(d, 'pick', { w: 'd', v: 'war', seed: 1 }); return !!S.enemies(now(), a, d); };
/* 照桌上的樣子改：把一支部隊放到第 c 格 */
const put = (n, c) => { const s = now(), i = B.all(s, n).find(j => B.POW[s.men[j].k] && s.men[j].c !== c && B.fresh(s, j)) || B.all(s, n).find(j => B.POW[s.men[j].k] && s.men[j].c !== c); if (i) { const k = s.men[i].k; push(n, 'lift', { n, i }); push(n, 'lay', { n, k, c, fix: 1 }); } else push(n, 'lay', { n, k: 'l1', c, fix: 1 }); return B.inHex(now(), c).some(j => now().men[j].n === n); };
/* 讓 n 打得到 d：找兩個相鄰的空格，一邊站一支 */
function face(n, d) {
  for (let g = 0; g < 40; g++) {
    const s = now(), r = B.grid(s), ok = c => r.land(c) && !S.guardAt(s, c) && !B.inHex(s, c).length, L = r.L.filter(h => ok(h.k)), e = L[int(L.length)]; if (!e) return null; const h = e.nb.filter(c => ok(c)); if (!h.length) continue;
    if (!put(d, e.k) || !put(n, h[int(h.length)])) continue; if (!B.raidWhy(now(), n, e.k, now().who[n]) && B.best(now(), n, e.k).length) return e.k;
  } return null;
}

/* 一台輪流的一場仗，從按「進攻」到按「知道了」 */
function fight(id, n, d, o = {}) {
  const a = K.asked(now()); if (a) { if (a.k === 'lose') A.yield(a.w.id + ',' + a.n); return 0; } const c = face(n, d); if (c == null) return 0; clean(); A.assault(c); if (!U.sheet || U.sheet.k !== 'raid') return say(id, `按「進攻」打不開：${T.textContent}`);
  U.rd.p = 1; U.rd.ta = int(3); if (o.hand) { A.rdh(); for (let i = int(5); i--;) A.rdhd('ha', 1); } const first = !now().bat, rd = U.rd; A.rdgo(); if (!now().duel) return say(id, `按了「進攻」，沒有打起來：${T.textContent}`);
  if (o.redo) { cnt.redo++; A.hand(now().duel.id); A.undo(); if (now().duel) say(id, '守方還沒選，按復原卻沒有收回進攻'); clean(); U.rd = rd; A.rdgo(); if (!now().duel) return say(id, '收回以後再打一次，沒有打起來'); }
  const press = () => {
    let x = card(id); if (x.k !== 'pass') say(id, `要先請他把手機交給守方，看到的是「${text(x.h)}」`); else A.hand(x.go[1]); x = card(id); if (x.k !== 'war' || !x.b.includes('data-a="defend"')) return say(id, `守方看不到選哪一招，看到的是「${text(x.h)}」`);
    if (x.b.includes('data-a="dair"')) { cnt.air++; if (rand() < .3) A.dair('x', -1); } if (x.b.includes('data-a="dhd2"')) { cnt.hand++; for (let i = 1 + int(4); i--;) A.dhd2('x', 1); } else if (o.hand) say(id, '用真的骰子，守方卻沒有地方填點數');
    const pow = +(/你，戰力 (\d+)/.exec(text(card(id).b)) || [])[1], typed = U.da && U.da.hd; A.defend(int(3)); const s = now(), r = card(id); cnt.fight++; if (!told(r)) return say(id, `打完沒有看到結果，看到的是「${text(r.h)}」`);
    if (!text(r.tag).includes(NAME[n]) || !text(r.tag).includes(NAME[d])) say(id, `結果寫錯人：${text(r.tag)}`); if (s.bat.d !== pow) say(id, `守方的卡片寫戰力 ${pow}，打的時候變成 ${s.bat.d}`); if (o.hand && sum(s.bat.rd) !== typed) say(id, `守方擲出 ${typed}，算的時候用 ${sum(s.bat.rd)}`);
    const w = S.enemies(s, n, d), ws = w && Object.assign({}, w.ws); if (w && w.id !== 'ww') { w.ws[d] = 0; w.ws[n] = 5; if (!told(card(id)) || K.me(s) !== n) say(id, `攻方的結果卡片，按下去卻算${NAME[K.me(s)]}的`); w.ws = ws; } return 1;
  };
  if (!press()) { if (told(card(id))) A.seen(); return 0; } if (first) cnt.first++;
  const gone = t => { A.seen(); if (told(card(id))) say(id, `${t}按了「知道了」，結果還在`); };
  /* 還沒按「知道了」就關掉網頁：再打開要看得到。按過的就不要再出現 */
  if (o.open) { cnt.open++; reopen(o.open > 1); if (!told(card(id))) say(id, `還沒按「知道了」就重新打開${o.open > 1 ? '' : '（手機沒有記住）'}，結果不見了`); gone('重新打開，'); reopen(1); if (told(card(id))) say(id, '看過的結果，重新打開又出現了'); } else gone('');
  /* 復原再打一次：要再看到結果 */
  if (o.again) { cnt.again++; for (let i = 0; i < o.again; i++) { A.undo(); if (!now().duel) { say(id, '復原以後，沒有回到守方選哪一招'); break; } if (!press()) break; gone('復原再打，'); } }
  return 1;
}
/* 清中立守軍：按「開打」馬上就有結果，不用等誰 */
const wild = n => { const s = now(), r = B.grid(s), ok = c => r.land(c) && !S.guardAt(s, c) && !B.inHex(s, c).length, e = r.L.find(h => B.guard(s, h.k) === 'x' && r.land(h.k) && !B.raidWhy(s, n, h.k, s.who[n]) && h.nb.some(ok)); return e && put(n, e.nb.find(ok)) && B.best(now(), n, e.k).length ? e : null; };
function clear(id, n) {
  const e = wild(n); if (!e) return 0; clean(); A.assault(e.k); if (!U.sheet || U.sheet.k !== 'raid') return 0; A.rdgo(); cnt.mob++; const x = card(id); if (!told(x)) say(id, `打中立守軍，打完沒有看到結果，看到的是「${text(x.h)}」`); A.seen(); if (told(card(id))) say(id, '打完中立守軍，按了「知道了」，結果還在'); return 1;
}
/* 一、一台輪流：每一回合都打 */
const maps = Object.keys(S.THEATRES).map(k => S.THEATRES[k].id || k);
maps.forEach((mp, i) => { const np = 2 + i % 3;
  const N = begin(mp, np, 31 + i * 5 + np, np === 3 ? { len: 'short', grace: 0 } : {}), id = `${mp}（${np} 國）`; onward('red'); if (!war('red', 'blue')) return; if (np > 2) { onward('white'); if (!S.enemies(now(), 'white', 'red')) war('white', 'red'); }
  for (let t = 0; t < 6 * np && !now().over; t++) { const s = now(), n = s.step === 'C' ? S.seat(s) : null, foe = n && N.find(d => d !== n && S.enemies(s, n, d) && !B.raidWhy(s, n, (B.all(s, d).map(j => s.men[j].c).find(c => c != null && B.guard(s, c) === d)) ?? -1, s.who[n])); if (n && rand() < .5) clear(`${id}第 ${s.round} 回合`, n); if (foe) { const k = int(7); fight(`${id}第 ${s.round} 回合`, n, foe, k === 5 ? { redo: 1 } : k === 1 ? { hand: 1 } : k === 2 ? { again: 2 } : k === 3 ? { open: 1 } : k === 4 ? { open: 2 } : {}); if (rand() < .4) fight(`${id}第 ${s.round} 回合，再打一場`, n, foe); } if (!onward(N[(N.indexOf(S.seat(now())) + 1) % np])) break; }
});

/* 二、兩支手機連線。我玩東京，別支手機玩臺北 */
for (let g = 0; g < 10; g++) {
  const id = `連線第 ${g + 1} 局`; begin(['r-jp', 'r-eu', 'r-ea', 'r-world'][g % 4], 2, 60 + g); St.push('who', { set: { blue: null }, seed: 1 }); other('who', { set: { blue: FAR }, seed: 1 }); if (now().who.blue !== FAR || K.mine().join() !== 'red') { say(id, '測試擺錯了：沒有分成兩支手機'); continue; } onward('red'); if (!war('red', 'blue')) continue;
  for (let r = 0; r < 3 && onward('red'); r++) {
    /* 我打他：他選好以後，我這邊要跳出結果 */
    if (!S.enemies(now(), 'red', 'blue') || K.asked(now())) break; let c = face('red', 'blue'); if (c != null) { clean(); A.assault(c); A.rdgo(); if (now().duel) { if (!/^等/.test(text(card(id).h))) say(id, `送出進攻以後沒有說在等誰：${text(card(id).h)}`); other('defend', { td: int(3) }); cnt.link++; if (!told(card(id))) say(id, `第 ${now().round} 回合我進攻，他選好了，我卻沒有看到結果`); else if (K.me(now()) !== 'red') say(id, '結果卡片算成別國的'); A.seen(); } }
    if (!onward('blue')) break;
    /* 他打我，打完馬上又打：我還沒看完的那一場不能不見 */
    const hit = () => { const e = face('blue', 'red'), s = now(); if (e == null) return 0; other('raid', { n: 'blue', c: e, u: B.best(s, 'blue', e), air: 0, ta: 0, td: 0, ra: [1 + int(6), 1 + int(6)], rd: [1 + int(6), 1 + int(6)] }); return !!now().duel; };
    if (hit()) {
      const x = card(id); if (x.k !== 'war') say(id, `他打過來，我看到的是「${text(x.h)}」`); A.defend(int(3)); cnt.link++; if (!told(card(id))) { say(id, `第 ${now().round} 回合他打我，打完我沒有看到結果`); A.seen(); continue; } const h = text(card(id).h), b1 = (now().bat || {}).no;
      const e = wild('blue'); if (e) { cnt.next++; other('raid', { n: 'blue', c: e.k, u: B.best(now(), 'blue', e.k), air: 0, ta: 0, td: 0, ra: [6, 6], rd: [1, 1] }); if (!told(card(id)) || text(card(id).h) !== h) say(id, '他接著去打中立守軍，我還沒看完的那一場就不見了'); }
      if (hit()) { if (!told(card(id)) || text(card(id).h) !== h) say(id, '他又打過來，我還沒看完的那一場就不見了'); A.seen(); const y = card(id); if (y.k !== 'war' || !y.b.includes('data-a="defend"')) say(id, `看完上一場，沒有接著問我怎麼擋：「${text(y.h)}」`); A.defend(1); if (!told(card(id)) || now().bat.no === b1) say(id, '第二場打完，我沒有看到結果'); A.seen(); } else A.seen();
      if (told(card(id))) say(id, '都看完了，結果還在');
      /* 支持度歸 0：先看這一場怎麼輸的，再說「撐不下去了」 */
      if (hit()) { A.defend(0); const w = S.enemies(now(), 'red', 'blue'); if (w && w.id !== 'ww') { w.ws.red = 0; w.ws.blue = 5; if (!told(card(id))) say(id, `還沒看到結果，就先出現「${text(card(id).h)}」`); A.seen(); if (!/撐不下去/.test(text(card(id).h))) say(id, '看完結果，沒有說支持度歸 0'); } }
    }
  }
}

/* 三、復原以後，時局、拿牌、號外都要當作新的 */
for (let g = 0; g < 6; g++) {
  const id = `復原第 ${g + 1} 局`; begin('r-jp', 2, 90 + g); onward('red', 'E'); const ok = () => St.push('ok', { at: S.at(now()), n: K.mine(), seed: 7 + int(99999) });
  const dawn = t => { ok(); if (now().step !== 'A') return 0; let x = card(id); if (!x.go || !/news$/.test(x.go[1])) return say(id, `${t}沒有看到時局，看到的是「${text(x.h)}」`); A.ack(x.go[1]); x = card(id); if (!x.go || !/haul$/.test(x.go[1])) return say(id, `${t}沒有看到拿什麼牌，看到的是「${text(x.h)}」`); return 1; };
  if (now().step === 'E' && dawn('新的一回合，')) { A.ack(card(id).go[1]); while (now().step !== 'E') A.undo(); dawn('復原再走到下一回合，'); }
  onward('red'); const p = () => { A.undo(); return K.fresh(now()).length; }; if (K.caught) { war('red', 'blue'); const L = (now().press || []).length; if (!L) { say(id, '宣戰沒有號外'); continue; } const mark = JSON.parse(box.get('sil.press') || '{}'); delete mark[St.gid]; box.set('sil.press', JSON.stringify(mark)); U.diary = null; K.caught(now()); if (K.fresh(now()).length) say(id, '看過的號外又出現了'); p(); St.push('pick', { w: 'd', v: 'war', seed: 1 }); if (K.fresh(now()).length !== 1) say(id, '復原再宣戰一次，沒有號外'); }
  /* 4.3.1 存的記號（沒有動作的代號）也算看過 */
  { const all = JSON.parse(box.get('sil.press') || '{}'); all[St.gid] = { ok: (now().press || []).map(x => [x.id, x.k, x.a, x.d, x.g].join('.')), run: [] }; box.set('sil.press', JSON.stringify(all)); U.diary = null; if (K.fresh(now()).length) say(id, '更新網站以後，看過的號外又出現了'); }
}

/* 四、更新網站以前記的是第幾場：不能拿來擋新的一場 */
{ begin('r-jp', 2, 5); onward('red'); war('red', 'blue'); onward('red'); if (fight('更新以前就開的局', 'red', 'blue')) { onward('red'); box.set('sil.seen', JSON.stringify({ g: St.gid, bat: 1 })); const c = face('red', 'blue'); A.assault(c); A.rdgo(); A.defend(1); U.seen = {}; St.open(St.gid); if (K.remember) K.remember(now()); if (!told(card('更新以前就開的局'))) say('更新以前就開的局', '剛打的這一場沒有結果'); A.seen(); } }

/* 五、棋子不在地圖上的局：自己說派了誰、誰在守 */
for (let g = 0; g < 4; g++) {
  const id = `沒有棋子的局 ${g + 1}`; begin(g % 2 ? 'r-eu' : null, 3, 40 + g, { pc: 0 }); onward('red'); if (!war('red', 'blue')) continue;
  for (let r = 0; r < 3 && onward('red'); r++) for (let k = 0; k < 2; k++) { if (!S.enemies(now(), 'red', 'blue')) break; St.push('duel', { b: { a: 'red', d: 'blue', ter: 'plain', dir: 1, A: { l2: 2 }, D: {}, at: null }, ta: 0, ra: [1 + int(6), 1 + int(6)], rd: [1 + int(6), 1 + int(6)] }); if (!now().duel) { say(id, '沒有打起來'); break; } const x = card(id); if (x.k === 'pass') A.hand(x.go[1]); card(id); if (U.df) U.df.D = { l1: 1 }; A.defend(int(3)); cnt.old++; if (!told(card(id))) say(id, `第 ${now().round} 回合第 ${k + 1} 場，打完沒有看到結果`); A.seen(); if (told(card(id))) say(id, '按了「知道了」，結果還在'); }
}
/* 六、很舊的戰局：3.0 以前沒有記城鎮和裝置。玩完的局打開來，要直接看到誰贏，不能又跳出最後一場，更不能打不開 */
require('./old-saves.json').forEach(g => { [0, 1].forEach(m => { box.delete('sil.seen'); U.seen = {}; clean(); St.gid = 'old'; St.acts = new Map(g.acts.map(a => [a.id, a])); St.state = S.fold(g.acts); try { if (m && K.remember) K.remember(now()); const c = card(`舊戰局 ${g.name}`); if (told(c)) say(`舊戰局 ${g.name}`, '已經玩完了，打開來卻又跳出最後一場的結果'); } catch (e) { say(`舊戰局 ${g.name}`, `打不開：${e.message}`); } }); });
for (const k in cnt) if (cnt[k] < (k === 'fight' ? 60 : 4)) bad.push(`「${k}」只試到 ${cnt[k]} 次，不夠`);
if (process.argv[2]) console.log(cnt, bad.length);
done(`打完一定看得到結果（一台輪流 ${cnt.fight} 場，其中每回合的第一場 ${cnt.first}、有空軍 ${cnt.air}、自己擲骰 ${cnt.hand}、收回再打 ${cnt.redo}、復原再打 ${cnt.again}、重新打開 ${cnt.open}；中立守軍 ${cnt.mob} 場；兩支手機 ${cnt.link} 場；沒有棋子 ${cnt.old} 場）`, bad);
