/* 發佈前替網頁引用的程式和樣式加上版本號，更新後瀏覽器才不會新舊混用。
   只改發佈用的那一份，不進版本控制。node tools/stamp.js 版本 */
const fs = require('fs'), p = require('path').join(__dirname, '../site/index.html'), v = String(process.argv[2] || Date.now().toString(36)).slice(0, 8); let n = 0;
fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/((?:src|href)="(?:js|css)\/[^"?]+)"/g, (_, a) => { n++; return `${a}?v=${v}"`; }));
console.log(`${n} 個檔案加上版本 ${v}`); if (n < 10) process.exit(1);
