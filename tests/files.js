/* 每個程式都能解析，網頁引用的檔案都在 */
const fs = require('fs'), vm = require('vm'), { SITE, done } = require('./lib'), bad = [];
const js = fs.readdirSync(SITE + 'js').filter(f => f.endsWith('.js')).map(f => 'js/' + f).concat('js/vendor/qr.js');
js.forEach(f => { try { new vm.Script(fs.readFileSync(SITE + f, 'utf8'), { filename: f }); } catch (e) { bad.push(`${f}：${e.message}`); } });
const html = fs.readFileSync(SITE + 'index.html', 'utf8');
[...html.matchAll(/(?:src|href)="(?!https?:|#|data:)([^"]+)"/g)].forEach(m => { if (!fs.existsSync(SITE + m[1])) bad.push('找不到 ' + m[1]); });
js.filter(f => f !== 'js/world.js').forEach(f => { if (!html.includes(`src="${f}"`)) bad.push('網頁沒有載入 ' + f); });
['js/world.js', 'img/world.webp', 'img/share.jpg', 'strips.html'].forEach(f => { if (!fs.existsSync(SITE + f)) bad.push('找不到 ' + f); });
for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) if (!fs.existsSync(`${SITE}img/t${x}${y}.webp`)) bad.push(`找不到圖磚 ${x}${y}`);
done(`檔案（${js.length} 個程式）`, bad);
