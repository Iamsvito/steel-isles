/* 真的公用訊息伺服器還在不在：用網站的程式，兩台裝置各走一台伺服器開房、加入、按一步。
   只是體檢，不影響發佈：有一台通就能玩。node tests/live.js */
const { device, same, next } = require('./devices');
(async () => {
  const HOSTS = device('看名單', []).S.Net.HOSTS; let good = 0;
  for (const u of HOSTS) {
    const t = Date.now(), a = device('甲', [u], { real: true }); a.St.create({ name: '連線體檢', len: 'blitz', seed: 3, nats: ['red', 'blue'].map((id, i) => ({ id, name: '甲乙'[i], trait: 'land' })) }); const code = a.St.share();
    const b = device('乙', [u], { real: true, hash: '#' + code }); let ok = await same([a, b], 20).catch(() => false); const ms = Date.now() - t; if (ok) { next(b); ok = await same([a, b], 10); }
    const up = a.St.net && a.St.net.on(); [a, b].forEach(d => d.St.net && d.St.net.end()); console.log(`${ok ? '✓' : '✗'} ${u}${ok ? ` 加入花了 ${(ms / 1000).toFixed(1)} 秒` : up ? ' 連上了，但訊息傳不過去' : ' 連不上'}`); if (ok) good++;
  }
  console.log(`${HOSTS.length} 台裡有 ${good} 台可用`); process.exit(good ? 0 : 1);
})();
