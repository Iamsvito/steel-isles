/* 真實地形資料：已知地點的海陸要對，世界任何地方都框得出能玩的地圖 */
const { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'world', 'geo'), G = S.geo, bad = [], ALL = ['base', 'sf', 'tda'];
G.world();
[['台北', 25.04, 121.53, 1], ['台灣海峽', 24.5, 119.6, 0], ['玉山', 23.47, 120.957, 1], ['裡海', 42, 51, 0], ['密西根湖', 43.5, -87, 0], ['撒哈拉', 23, 10, 1], ['東京', 35.7, 139.7, 1], ['維多利亞湖', -1, 33, 0], ['巴黎', 48.85, 2.35, 1], ['太平洋', 0, -150, 0], ['貝加爾湖', 53.5, 108.2, 0], ['雪梨', -33.87, 151.1, 1]]
  .forEach(([n, la, lo, land]) => { if (G.isLand(lo, la) !== !!land) bad.push(n + ' 海陸相反'); });
['台北', '倫敦', '伊斯坦堡', '紐約', '開羅', '新加坡'].forEach(n => { const q = G.find(n); if (!q) bad.push('搜尋不到 ' + n); });
const r = S.rng(2026), rows = [4, 5, 6, 7, 6, 5, 4]; let made = 0;
for (let i = 0; i < 300; i++) {
  const g = { lon: r() * 360 - 180, lat: r() * 120 - 50, w: .4 * 12 ** r(), rot: 0 }; g.a = G.flat(g.w); const np = 2 + (i % 3);
  let m; try { m = G.fromFrame(g, rows, np, i + 1, ALL); } catch (e) { bad.push(`${g.lat.toFixed(1)},${g.lon.toFixed(1)} 出錯：${e.message}`); continue; }
  if (!m) { bad.push('沒有結果'); continue; } const land = m.c.filter(c => !'sx'.includes(c.t)).length; if (land < np * 4) continue; made++;
  if (!S.audit(m, ALL).ok) bad.push(`${g.lat.toFixed(1)},${g.lon.toFixed(1)} 配件不夠`); if (S.starts(m, np).length !== np) bad.push(`${g.lat.toFixed(1)},${g.lon.toFixed(1)} 首都不夠`);
  const c = S.encode(m), d = S.decode(c); if (!d || S.encode(d) !== c) bad.push(`${g.lat.toFixed(1)},${g.lon.toFixed(1)} 地圖碼不一致`);
}
done(`真實地形（隨機框 300 處，${made} 處有足夠陸地）`, bad);
