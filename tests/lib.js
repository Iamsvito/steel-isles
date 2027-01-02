/* 測試共用：把網站的程式載進 Node */
const path = require('path'), SITE = path.join(__dirname, '../site/'), no = () => {};
exports.SITE = SITE;
exports.load = (...names) => { names.forEach(n => require(path.join(SITE, 'js', n + '.js'))); return globalThis.SIL; };
exports.done = (name, bad) => { if (bad.length) { console.error(`✗ ${name}\n  ` + bad.slice(0, 20).join('\n  ')); process.exit(1); } console.log(`✓ ${name}`); };

/* 一個假的瀏覽器，只夠把卡片和地圖畫出來。T.textContent 是網站剛跳出來的那句話 */
exports.page = () => {
  const T = { textContent: '', className: '' };
  Object.assign(globalThis, { window: globalThis, innerWidth: 390, innerHeight: 760, addEventListener: no, scrollTo: no, matchMedia: () => ({ matches: false, addEventListener: no }), location: { hash: '', pathname: '/', search: '', hostname: 'localhost' }, localStorage: { getItem: () => null, setItem: no, removeItem: no }, document: { hidden: false, currentScript: null, addEventListener: no, querySelector: q => q === '#toast' ? T : null, querySelectorAll: () => [] } });
  const S = exports.load('data', 'engine', 'mapgen', 'board', 'geo', 'theatres', 'rules', 'art', 'atlas', 'press', 'sync', 'kit', 'shop', 'play', 'pages', 'field'), K = S.kit, U = K.U; Object.assign(K, { show: no, away: () => false, device: () => '在線上' });
  return { S, K, St: S.Store, U, B: S.bd, T, text: h => String(h).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), odd: t => /undefined|NaN|null|\[object/.test(t), clean: () => { K.undress(); U.sheet = null; U.sel = null; U.tab = 'map'; T.textContent = ''; } };
};
/* 一台輪流用的一局，城鎮和棋子都放好了。put 送出一個動作，to 走到輪到某一國，war 開戰。按網站上的按鈕，動作也會進到這一局 */
const ids = ['red', 'blue', 'white', 'orange'], NAME = exports.NAME = { red: '東京', blue: '臺北', white: '上海', orange: '漢城' };
exports.table = ({ S, St, B }, mp, np, seed, x) => {
  let s = null, l = 0; const N = ids.slice(0, np), at = () => S.at(s), put = (t, d) => { s = S.apply(s, { id: String(++l).padStart(5, '0') + 'aaaaaa' + l.toString(36), l, t, d, w: St.id }); St.state = s; return s; };
  St.push = (t, d) => (put(t, d), {});
  put('new', { id: 'g', name: 't', v3: 2, mv: 1, pc: mp ? 2 : 0, riv: 1, w: St.id, grace: 0, len: 'std', seed, ...(mp ? { map: S.encode(S.gen(mp, np, seed)) } : {}), nats: N.map(i => ({ id: i, name: NAME[i], trait: 'land' })), ...x }); if (mp) N.forEach(i => { S.autoSites(s, i).forEach(([v, k]) => put('site', { n: i, v, k })); put('auto4', { n: i }); });
  const to = (n, step = 'C') => { for (let g = 0; g < 300; g++) { const r = S.robber(s); if (s.step === step && (step !== 'C' || S.seat(s) === n) && g) return; if (s.step === 'A' && r && mp) put('rob', { c: S.verts(s)[S.sitesOf(s, s.riot)[0]].c.find(k => B.grid(s).land(k)) }); put(...(s.step === 'C' ? ['next', { at: at(), seed: g }] : ['ok', { at: at(), n: N.filter(i => s.who[i]), seed: g }])); } };
  const war = (a, d) => { put('adj', { n: a, k: 'pp', d: 9 }); put('play', { a, d, goals: ['gold'], pa: 'war', all: 1 }); N.filter(i => i !== a && i !== d).forEach(i => put('side', { n: i, v: '', seed: 1 })); put('pick', { w: 'd', v: 'war', seed: 1 }); };
  return { put, to, war, N, get s() { return s; }, set s(v) { s = St.state = v; } };
};
