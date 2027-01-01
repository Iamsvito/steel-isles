/* 每個程式都把東西掛在同一個 SIL 上。兩個程式用了同一個名字，後面的會悄悄蓋掉前面的，所以載入時檢查。
   （2.1 版就是這樣壞掉的：河流的 sideOf 蓋掉戰爭的 sideOf，一開戰，地圖頁就不會動。） */
const fs = require('fs'), vm = require('vm'), { SITE, done } = require('./lib'), bad = [];
/* 假的瀏覽器：問什麼都給自己，程式只要能載完就好 */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : any, apply: () => any, construct: () => any, set: () => true });
const box = { console, document: any, localStorage: any, navigator: any, location: any, matchMedia: any, addEventListener: any, setInterval: any, setTimeout: any, clearTimeout: any, requestAnimationFrame: any, crypto: any, WebSocket: any, TextEncoder, TextDecoder, innerWidth: 1000, innerHeight: 800, __hit: (k, f) => bad.push(`${f} 又用了一次「${k}」，會蓋掉前面的`) };
box.window = box; const ctx = vm.createContext(box);
vm.runInContext(`{ const old = Object.assign; Object.assign = (t, ...l) => { const S = globalThis.SIL, K = S && S.kit, w = t && (t === S || t === K || K && t === K.A); if (w) l.forEach(o => Object.keys(o || {}).forEach(k => { if (k in t && t[k] !== o[k]) __hit(k, globalThis.__file); })); return old(t, ...l); }; }`, ctx);
const html = fs.readFileSync(SITE + 'index.html', 'utf8'), list = [...html.matchAll(/<script src="([^"?]+)"/g)].map(m => m[1]);
list.forEach(f => { box.__file = f; try { vm.runInContext(fs.readFileSync(SITE + f, 'utf8'), ctx, { filename: f, timeout: 20000 }); } catch (e) { if (!/ui\.js$/.test(f)) bad.push(`${f} 載不完：${e.message}`); } });
done(`名字沒有撞到（${list.length} 個程式）`, bad);
