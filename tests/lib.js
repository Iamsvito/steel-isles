/* 測試共用：把網站的程式載進 Node */
const path = require('path'), SITE = path.join(__dirname, '../site/');
exports.SITE = SITE;
exports.load = (...names) => { names.forEach(n => require(path.join(SITE, 'js', n + '.js'))); return globalThis.SIL; };
exports.done = (name, bad) => { if (bad.length) { console.error(`✗ ${name}\n  ` + bad.slice(0, 20).join('\n  ')); process.exit(1); } console.log(`✓ ${name}`); };
