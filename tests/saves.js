/* 舊存檔要重播出一樣的結果。old-saves.json 是加上河流以前那一版引擎玩出來的六局 */
const crypto = require('crypto'), { load, done } = require('./lib'), S = load('data', 'engine', 'mapgen', 'geo', 'theatres'), bad = [];
/* mk 的 c 是後來才加的「上回合牌價」，只拿來寫漲跌，不影響規則，比的時候拿掉 */
const mk = s => Object.fromEntries(Object.entries(s.mk).map(([g, { b, s, h }]) => [g, { b, s, h }]));
/* bats、since、bat.id 和號外的 by 是 4.3.2 才加的「哪個動作帶來的」，只給畫面認看過了沒，規則不看，比的時候也拿掉 */
const plain = s => { const o = Object.assign({}, s, { log: s.log.length, mk: mk(s) }), cut = (x, k) => x && Object.fromEntries(Object.entries(x).filter(e => e[0] !== k)); delete o.bats; delete o.since; o.bat = cut(o.bat, 'id'); if (o.press) o.press = o.press.map(x => cut(x, 'by')); return o; };
const sig = s => crypto.createHash('sha256').update(JSON.stringify(plain(s))).digest('hex'), L = require('./old-saves.json');
L.forEach(g => { if (sig(S.fold(g.acts)) !== g.sha) bad.push(g.name + ' 重播後不一樣'); });
done(`舊存檔（${L.length} 局，${L.reduce((n, g) => n + g.acts.length, 0)} 個動作）`, bad);
