/* 世界市場：價錢每回合都在動，「漲」「跌」算得對，而且畫面上看得出來。單數局是 3.2 起動得比較大的市場（mv）。node tests/market.js 局數 */
const { load, done } = require('./lib'), fs = require('fs'), no = () => {};
/* 一個假的瀏覽器，只夠把那幾頁的字畫出來 */
Object.assign(globalThis, { window: globalThis, addEventListener: no, scrollTo: no, matchMedia: () => ({ matches: false, addEventListener: no }), location: { hash: '', pathname: '/', search: '', hostname: 'localhost' }, localStorage: { getItem: () => null, setItem: no, removeItem: no }, document: { hidden: false, currentScript: null, addEventListener: no, querySelector: () => null, querySelectorAll: () => [] } });
const S = load('data', 'engine', 'mapgen', 'board', 'geo', 'theatres', 'rules', 'art', 'atlas', 'sync', 'kit', 'shop', 'play', 'pages', 'field'), K = S.kit, St = S.Store, bad = [], N = +process.argv[2] || 200, G = S.GOODS;
const text = h => h.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const sum = [0, 1].map(() => ({ moved: 0, rounds: 0, few: 0, first: 0, games: 0 })); let lines = 0, cards = 0;

for (let q = 1; q <= N; q++) {
  const r = S.rng(q * 6007 + 11), sd = () => Math.floor(r() * 2 ** 31), len = Object.keys(S.LENS)[q % Object.keys(S.LENS).length], ids = ['red', 'blue', 'white'], w = St.id, mv = q % 2, T = sum[mv]; let l = 0, s = null;
  const push = (t, d) => { s = S.apply(s, { id: String(++l).padStart(5, '0') + 'aaaaaa' + l.toString(36), l, t, d, w }); };
  push('new', { id: 'g' + q, name: '市場', v3: 2, ...(mv ? { mv: 1 } : {}), w, grace: 0, len, seed: sd(), nats: ids.map((id, i) => ({ id, name: '甲乙丙'[i], trait: 'land' })) });
  let last = G.map(g => g.base), seen = 0, guard = 0;
  while (!s.over && guard++ < 400) {
    const now = G.map(g => S.price(s, g.id)), say = `第 ${q} 局第 ${s.round} 回合`;
    G.forEach((g, i) => { if (s.step !== 'E' && S.swing(s, g.id) !== now[i] - last[i]) bad.push(`${say}${g.n}：牌價 £${last[i]} 變 £${now[i]}，卻說差 ${S.swing(s, g.id)}`); });
    if (s.step === 'C') {
      if (seen < s.round) { seen = s.round; const k = G.filter((g, i) => now[i] !== last[i]).length; if (s.round > 1) { T.moved += k; T.rounds++; if (k < 2) T.few++; } else { T.first += k; T.games++; } }
      if (q <= 40) {   // 市場那一頁，還有輪到你的那張卡
        St.state = s; const page = K.PAGE.mkt(s), rows = page.split(/<div class="gd(?: has)?">/).slice(1), card = text(K.card(s).b), up = [], dn = [];
        G.forEach((g, i) => { const v = now[i] - last[i], want = v ? `£${now[i]} ${v > 0 ? '漲' : '跌'} £${Math.abs(v)} ` : `£${now[i]} 賣`; if (v) (v > 0 ? up : dn).push(g.n); if (!rows[i] || !text(rows[i]).includes(want)) bad.push(`${say}市場那頁的${g.n}應該寫「${want.trim()}」，寫的是「${rows[i] && text(rows[i])}」`); if (s.round > 1 && !rows[i].includes('<svg class="spark"')) bad.push(`${say}${g.n}沒有畫出前幾回合的線`); lines++; });
        const line = [up.length && up.join('、') + '漲了', dn.length && dn.join('、') + '跌了'].filter(Boolean).join('，'); if (line ? !card.includes(`市場：${line}。`) : card.includes('市場：')) bad.push(`${say}輪到你的卡片應該說「${line || '沒有漲跌'}」，寫的是「${card}」`); cards++;
      }
      const i = S.seat(s), g = G[Math.floor(r() * 8)], p = S.price(s, g.id), v = r() < .5 ? 4 : -4; push('trade', { n: i, l: [[g.id, v]] });
      if (s.N[i].tr[g.id] && (v > 0 ? S.price(s, g.id) < p : S.price(s, g.id) > p)) bad.push(`${say}${v > 0 ? '買' : '賣'}了 4 張${g.n}，牌價從 £${p} 變成 £${S.price(s, g.id)}，方向反了`);
      push('next', { at: S.at(s), seed: sd() });
    } else { if (s.step === 'D') last = now; push('ok', { at: S.at(s), n: ids, seed: sd() }); }
  }
  if (!s.over) bad.push(`第 ${q} 局沒有玩完`);
}
const [old, now] = sum.map(t => ({ avg: t.moved / t.rounds, few: t.few / t.rounds * 100, first: t.first / t.games }));
if (old.avg < 2.5) bad.push(`舊的局平均一回合只有 ${old.avg.toFixed(1)} 種貨會漲跌`); if (now.avg < 4.3) bad.push(`平均一回合只有 ${now.avg.toFixed(1)} 種貨會漲跌，太少了`); if (now.few > 4) bad.push(`${now.few.toFixed(1)}% 的回合幾乎沒有漲跌，太多了`); if (now.first < 3) bad.push(`第 1 回合只有 ${now.first.toFixed(1)} 種貨跟平常不一樣，市場看起來像沒在動`);
done(`世界市場（${N} 局，平均每回合 ${now.avg.toFixed(1)} 種貨會漲跌；${lines} 行牌價、${cards} 張卡片都寫對）`, bad);
