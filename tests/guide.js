/* 開戰以後的畫面：看得出在打仗、說得出下一步、按鈕按了有反應、地圖上每一格點了都有回答。
   12 張內建地圖、2 到 4 國，還有沒有地圖的局、世界大戰、有人不在、有人沒人玩 */
const { load, done } = require('./lib'), no = () => {}, T = { textContent: '', className: '' };
/* 一個假的瀏覽器，只夠把卡片和地圖畫出來 */
Object.assign(globalThis, { window: globalThis, innerWidth: 390, innerHeight: 760, addEventListener: no, scrollTo: no, matchMedia: () => ({ matches: false, addEventListener: no }), location: { hash: '', pathname: '/', search: '', hostname: 'localhost' }, localStorage: { getItem: () => null, setItem: no, removeItem: no }, document: { hidden: false, currentScript: null, addEventListener: no, querySelector: q => q === '#toast' ? T : null, querySelectorAll: () => [] } });
const S = load('data', 'engine', 'mapgen', 'board', 'geo', 'theatres', 'rules', 'art', 'atlas', 'press', 'sync', 'kit', 'shop', 'play', 'pages', 'field'), K = S.kit, St = S.Store, U = K.U, B = S.bd, bad = [], W = St.id, ids = ['red', 'blue', 'white', 'orange'], NAME = { red: '東京', blue: '臺北', white: '上海', orange: '漢城' };
K.show = no; K.away = () => false; K.device = () => '在線上'; const text = h => String(h).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), odd = t => /undefined|NaN|null|\[object/.test(t), cnt = {}, seen = new Set(); let wars = 0, taps = 0, presses = 0;
function game(mp, np, seed) {
  let s = null, l = 0; const acts = [], put = (t, d, w) => { const a = { id: String(++l).padStart(5, '0') + 'aaaaaa' + l.toString(36), l, t, d, w: w || W }; acts.push(a); s = S.apply(s, a); St.state = s; return s; }, N = ids.slice(0, np), at = () => S.at(s);
  put('new', { id: 'g', name: 't', v3: 2, mv: 1, pc: mp ? 2 : 0, riv: 1, w: W, grace: 0, len: 'std', seed, ...(mp ? { map: S.encode(S.gen(mp, np, seed)) } : {}), nats: N.map(i => ({ id: i, name: NAME[i], trait: 'land' })) }); if (mp) N.forEach(i => { S.autoSites(s, i).forEach(([v, k]) => put('site', { n: i, v, k })); put('auto4', { n: i }); });
  const to = (n, step = 'C') => { for (let g = 0; g < 300; g++) { const r = S.robber(s); if (s.step === step && (step !== 'C' || S.seat(s) === n) && g) return; if (s.step === 'A' && r && mp) put('rob', { c: S.verts(s)[S.sitesOf(s, s.riot)[0]].c.find(k => B.grid(s).land(k)) }); put(...(s.step === 'C' ? ['next', { at: at(), seed: g }] : ['ok', { at: at(), n: N.filter(i => s.who[i]), seed: g }])); } };
  const war = (a, d) => { put('adj', { n: a, k: 'pp', d: 9 }); put('play', { a, d, goals: ['gold'], pa: 'war', all: 1 }); N.filter(i => i !== a && i !== d).forEach(i => put('side', { n: i, v: '', seed: 1 })); put('pick', { w: 'd', v: 'war', seed: 1 }); };
  return { put, to, war, N, get s() { return s; } };
}
const clean = () => { K.undress(); U.sheet = null; U.sel = null; U.tab = 'map'; T.textContent = ''; }, say = (id, t) => { if (!bad.some(x => x.endsWith(t))) bad.push(`${id}：${t}`); };
/* 輪到 n、正在跟 d 打仗：把每個畫面都看一次 */
function look(g, n, l, id) {
  const s = g.s, d = l[0]; clean(); const c = K.card(s), body = text(c.b), bar = /<div class="atwar">.*?<\/div>/.exec(c.b); wars++;
  if (!bar) return say(id, '卡片上沒有紅條'); const b = text(bar[0]); if (!l.every(i => b.includes(NAME[i])) || !/打仗中|世界大戰/.test(b)) say(id, `紅條沒說在跟誰打：${b}`); if (odd(body)) say(id, `卡片上有怪字：${body}`);
  const L = B.on(s) ? K.field.route(s, n, K.field.rivals(s, n)[0]) : null; if (L) cnt[L.k] = (cnt[L.k] || 0) + 1; seen.add(b.replace(/東京|臺北|上海|漢城/g, '某國').replace(/\d+/g, '幾'));
  /* 箭頭：有路就有箭頭，畫得出來 */
  const p = K.field.arrow(s), m = s.map && S.mapOf(s); if (L && !!L.path !== !!p && !S.warsOf(s, n).every(w => s.out[K.field.rivals(s, n)[0]])) say(id, '有路卻沒有箭頭'); if (m) { const svg = K.stage(s, c); if (odd(svg.replace(/null\b(?=;)/g, ''))) say(id, '地圖上有怪字'); if (p && !svg.includes('#a3161f')) say(id, '箭頭沒有畫出來'); if (p && !!p.wait !== /#a3161f"[^>]*stroke-dasharray/.test(svg)) say(id, '過不去的路要畫虛線'); }
  /* 紅條上的按鈕：按了要帶到別的畫面，不然也要說為什麼 */
  const q = /data-a="charge" data-v="(\w+)"/.exec(bar[0]); if (q) { presses++; K.A.charge(q[1]); const at = U.mode ? 'mode' : U.sheet ? 'sheet' : ''; if (!at && !T.textContent) say(id, `按「${b.split(' ').pop()}」沒有反應`); if (U.mode) { const x = K.card(s); if (x.k !== 'mode' || odd(text(x.b) + text(x.h))) say(id, `按「${b.split(' ').pop()}」以後的卡片不對`); if (U.mode.w === 'ship' && !x.dots.some(y => y.hot)) say(id, '沒有標出下一段航線'); } clean(); }
  /* 「找別國」裡那一國的那一頁，也要有同樣的紅條 */
  l.forEach(d => { const h = K.PANEL.nation(s, { v: d }); if (!h.includes('class="atwar"') || odd(text(h))) say(id, `${NAME[d]}那一頁沒有說正在打仗`); });
  if (!B.on(s)) return;
  /* 地圖上每一格：軍隊、選好部隊、平常，三種情況都點點看 */
  const own = B.all(s, n).filter(i => B.POW[s.men[i].k] && B.fresh(s, i)), grid = B.grid(s), modes = [{ k: 'army', n }]; if (own.length) modes.push({ k: 'go', n, c: s.men[own[0]].c, u: B.inHex(s, s.men[own[0]].c).filter(i => s.men[i].n === n && B.fresh(s, i)) });
  modes.forEach(o => { clean(); U.mode = o; const x = K.card(s); if (!x || x.k !== 'mode') return; if (odd(text(x.b) + text(x.h))) say(id, `${o.k} 的卡片有怪字`); grid.L.forEach(h => { taps++; if (x.mv && x.mv[h.k] || x.mark && x.mark[h.k]) return; const t = x.no ? x.no(h.k) : x.miss; if (!t || odd(t) || !/。$/.test(t)) say(id, `${o.k === 'army' ? '軍隊' : '選好部隊'}的時候點第 ${h.k} 格，說的是「${t}」`); }); });
  clean(); grid.L.forEach(h => { taps++; const x = K.field.onHex(s, h.k, n, true), t = text(x.body + x.b.join('') + x.tip.join('')); if (odd(t)) say(id, `點第 ${h.k} 格的卡片有怪字：${t}`); const foe = B.guard(s, h.k); if (l.includes(foe) && !x.b.length && !x.tip.length) say(id, `點敵人的部隊（第 ${h.k} 格）沒有說能不能打`); });
}
const maps = Object.keys(S.THEATRES).map(k => S.THEATRES[k].id || k);
for (const mp of maps) for (const np of [2, 3, 4]) {
  const base = game(mp, np, 11 + np), N = base.N;
  /* 每一國打每一國，都看一次剛開戰的畫面 */
  for (const a of N) for (const d of N) if (a !== d) { const g = game(mp, np, 7 + np); g.to(a); g.war(a, d); if (S.enemies(g.s, a, d)) look(g, a, [d], `${mp}：${NAME[a]}打${NAME[d]}`); }
  for (const d of N.slice(1)) {
    const g = game(mp, np, 11 + np), id = `${mp}（${np} 國）東京打${NAME[d]}`; g.to('red'); clean(); if (/class="atwar"/.test(K.card(g.s).b)) bad.push(`${id}：還沒開戰就有紅條`); const sc = K.field.scout(g.s, 'red', d); if (!sc || odd(sc) || !K.PANEL.war(g.s, { t: d, g: [] }).includes(sc)) bad.push(`${id}：宣戰以前沒有說離多遠`);
    /* 還沒揭曉：不能說已經開戰 */
    g.put('adj', { n: 'red', k: 'pp', d: 9 }); g.put('play', { a: 'red', d, goals: ['gold'], pa: 'war', all: 1 }); clean(); const w0 = S.warsOf(g.s, 'red').length, c0 = K.card(g.s); if (w0 || /class="atwar"/.test(c0.b)) bad.push(`${id}：還沒揭曉就有紅條`); N.filter(i => i !== 'red' && i !== d).forEach(i => g.put('side', { n: i, v: '', seed: 1 })); g.put('pick', { w: 'd', v: 'war', seed: 1 });
    if (!S.enemies(g.s, 'red', d)) { bad.push(`${id}：沒有開戰`); continue; } const s0 = JSON.stringify(g.s); K.mine().forEach(() => 0); (g.s.press || []).forEach(x => K.noted && 0);
    look(g, 'red', [d], id + '，剛開戰'); if (JSON.stringify(g.s) !== s0) bad.push(`${id}：看一看就改到了局面`); g.to('red'); if (S.enemies(g.s, 'red', d)) look(g, 'red', [d], id + '，下一回合'); g.to(d); if (S.enemies(g.s, 'red', d)) look(g, d, ['red'], id + '，換對方');
    if (np === 4 && d === 'blue') { g.to('red'); if (!S.warsOf(g.s, 'red').length) continue; g.war('red', 'white'); const l = K.field.rivals(g.s, 'red'); if (l.length > 1) look(g, 'red', l, id + '，再打一國'); g.put('who', { set: { white: null }, seed: 1 }); look(g, 'red', l, id + '，有一國沒人玩'); }
  }
}
/* 沒有地圖的局 */
{ const g = game(null, 3, 5); g.to('red'); g.war('red', 'blue'); look(g, 'red', ['blue'], '沒有地圖'); g.to('red'); look(g, 'red', ['blue'], '沒有地圖，下一回合'); }
/* 世界大戰 */
{ const t = S.AGES.map(a => a.tens); S.AGES.forEach(a => { a.tens = 120; }); for (const mp of ['r-eu', 'r-world', 'r-jp']) { const g = game(mp, 4, 3); g.to('red'); g.to('red'); if (!g.s.ww) { bad.push(mp + '：沒有打起世界大戰'); continue; } look(g, 'red', K.field.rivals(g.s, 'red'), mp + ' 世界大戰'); } S.AGES.forEach((a, i) => { a.tens = t[i]; }); }
for (const k of ['at', 'walk', 'mob', 'sea', 'pass', 'block', 'no']) if (!cnt[k]) bad.push(`沒有試到「${k}」`);
if (process.argv[2]) console.log([...seen].sort().join('\n'));
done(`開戰以後的畫面（${wars} 個畫面，按了 ${presses} 次紅條上的按鈕，點了 ${taps} 格地圖）`, bad);
