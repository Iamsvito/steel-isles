/* 內建的 12 個真實戰場和自由拼圖：配件夠擺、紅字不相鄰、主場公平、地圖碼來回一致 */
const { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'geo', 'theatres'), bad = [], ALL = ['base', 'sf', 'tda'], TB = ALL.concat('tb'), N = +process.argv[2] || 40;
const look = (id, name, box, real) => {
  for (const np of [2, 3, 4]) for (let i = 0; i < N; i++) {
    const m = S.gen(id, np, i * 7 + 1, box), code = S.encode(m), back = S.decode(code), L = S.layout(m.rows), tag = `${name} ${np} 國 #${i}`;
    if (!back || S.encode(back) !== code) bad.push(tag + ' 地圖碼不一致');
    const au = S.audit(m, box); if (!au.ok) bad.push(tag + ' 配件不夠');
    m.c.forEach((x, k) => L[k].nb.forEach(j => { if (j > k && [6, 8].includes(x.n) && [6, 8].includes(m.c[j].n)) bad.push(tag + ' 6 和 8 相鄰'); }));
    const st = S.starts(m, np), p = st.map(x => x.pip); if (st.length !== np) bad.push(tag + ' 首都不夠'); else if (real && Math.max(...p) - Math.min(...p) > 4) bad.push(tag + ' 首都差太多 ' + p);
    if (real) { const h = {}; m.c.forEach(x => { if (/^[0-3]$/.test(x.h || '')) h[x.h] = (h[x.h] || 0) + (S.PIP[x.n] || 0); }); const v = Object.values(h); if (v.length !== np || Math.max(...v) - Math.min(...v) > 1) bad.push(tag + ' 主場不公平 ' + v); }
  }
};
S.THEATRES.forEach(t => { look(t.id, t.n, TB, true); if (t.dry) look(t.id, t.n + '（沒有河流板塊）', ALL, true); }); S.PRESETS.forEach(p => look(p.id, p.n, p.box, false));
done(`地圖（${S.THEATRES.length} 個真實戰場、${S.PRESETS.length} 種自由拼圖，各 ${N * 3} 張）`, bad);
