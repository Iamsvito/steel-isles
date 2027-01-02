/* 鋼鐵列島：把真實地圖畫在畫布上。底圖是 img/ 裡的陰影地形圖，顏色和板塊一致。 */
(function (root) {
'use strict';
const S = root.SIL, { layout, TILES, geo: { proj, pos, my, iy, R3, world } } = S;
const SEA = '#1d6686', DEG = 7.5, imgs = {}; let ask = () => {};
/* 圖還沒載好就先畫現有的，載好再重畫 */
function img(n) { let i = imgs[n]; if (!i) { i = imgs[n] = new Image(); i.onload = () => { i.ok = 1; ask(); }; i.src = 'img/' + n + '.webp'; } return i.ok ? i : null; }
const fit = (w, h, rows, pad) => Math.min((w - pad * 2) / Math.max(...rows), (h - pad * 2) / ((rows.length - 1) * R3 + 1.1547));
function hex(c, x, y, r) { c.moveTo(x, y - r); for (let i = 1; i < 6; i++) { const a = Math.PI / 3 * i; c.lineTo(x + r * Math.sin(a), y - r * Math.cos(a)); } c.closePath(); }

/* 底圖：一條一條橫著貼，讓圖片跟著投影走 */
function relief(c, g, k, R) {
  const p = proj(g), w = g.w, half = R / k * w, L0 = g.lon - half, L1 = g.lon + half, hi = k / w * (root.devicePixelRatio > 1 ? 1.6 : 1) > 11;
  const blit = (im, lo0, lo1, la1, la0, ppd) => { for (let m = -1; m <= 1; m++) { const a = Math.max(L0, lo0 + 360 * m), b = Math.min(L1, lo1 + 360 * m); if (a >= b) continue; const sx = (a - lo0 - 360 * m) * ppd, sw = Math.min(im.width - sx, (b - a) * ppd), dx = (a - g.lon) / w * k, dw = (b - a) / w * k; if (sw <= 0) continue;
    const y1 = Math.max(-R, (p.y0 - my(Math.min(la1, 85), p.a)) / w * k), y2 = Math.min(R, (p.y0 - my(la0, p.a)) / w * k), st = 3; for (let y = y1; y < y2; y += st) { const h = Math.min(st, y2 - y), s0 = (la1 - iy(p.y0 - y / k * w, p.a)) * ppd, s1 = (la1 - iy(p.y0 - (y + h) / k * w, p.a)) * ppd, sy = Math.max(0, s0), sh = Math.min(im.height, s1) - sy; if (sh > 0) c.drawImage(im, sx, sy, sw, Math.max(sh, .5), dx, y, dw + .6, h + .6); } } };
  const base = img('world'); if (base) blit(base, -180, 180, 84, -60, DEG);
  if (hi) { const t0 = iy(p.y0 + R / k * w, p.a), b0 = iy(p.y0 - R / k * w, p.a); for (let ty = 0; ty < 4; ty++) { const la1 = 84 - ty * 36; if (la1 < b0 || la1 - 36 > t0) continue; for (let tx = 0; tx < 8; tx++) { const lo = -180 + tx * 45; let see = false; for (let m = -1; m <= 1; m++) if (lo + 360 * m < L1 && lo + 45 + 360 * m > L0) see = true; if (see) { const i = img('t' + tx + ty); if (i) blit(i, lo, lo + 45, la1, la1 - 36, 30); } } } }
}
function coast(c, g, k, R) {
  const D = world(); if (!D) return; const p = proj(g), w = g.w, half = R / k * w, L0 = g.lon - half, L1 = g.lon + half, t = iy(p.y0 + half, p.a), b = iy(p.y0 - half, p.a), min = 1.1 * w / k;
  const run = (l, bx) => l.forEach((q, i) => { const e = bx[i]; if (e[2] > t || e[3] < b || (e[1] - e[0] < min && e[3] - e[2] < min)) return; for (let m = -1; m <= 1; m++) { const o = 360 * m; if (e[0] + o > L1 || e[1] + o < L0) continue; let lx = 1e9, ly = 1e9; for (let j = 0; j < q.length; j += 2) { const x = (q[j] + o - g.lon) / w * k, y = (p.y0 - my(Math.min(q[j + 1], 85), p.a)) / w * k; if (j && Math.abs(x - lx) + Math.abs(y - ly) < 1) continue; if (j) c.lineTo(x, y); else c.moveTo(x, y); lx = x; ly = y; } c.closePath(); } });
  c.lineJoin = 'round'; c.beginPath(); run(D.lake, D.box[1]); c.fillStyle = SEA; c.fill(); c.lineWidth = .8; c.strokeStyle = 'rgba(10,36,50,.55)'; c.stroke(); c.beginPath(); run(D.land, D.box[0]); c.lineWidth = 1; c.strokeStyle = 'rgba(10,36,50,.72)'; c.stroke();
}
/* 真實的河道：全部畫細線，讓人認得出地理 */
const WAY = { w: 2.1, c: 1.5, r: 1.1 };
function brooks(c, g, k, R) {
  const D = world(); if (!D || !D.riv) return; const p = proj(g), w = g.w, z = Math.max(.7, Math.min(1.7, k / 46)); c.lineJoin = c.lineCap = 'round';
  [['rgba(8,48,70,.5)', 1.6], ['rgba(126,203,232,.92)', 0]].forEach(([col, pad]) => ['r', 'c', 'w'].forEach(kind => { c.beginPath(); D.riv.forEach(r => { if (r.k !== kind) return; let up = true; for (let j = 0; j < r.p.length; j += 2) { let d = r.p[j] - g.lon; d -= 360 * Math.round(d / 360); const x = d / w * k, y = (p.y0 - my(r.p[j + 1], p.a)) / w * k; if (Math.abs(x) > R + 40 || Math.abs(y) > R + 40) { up = true; continue; } if (up) c.moveTo(x, y); else c.lineTo(x, y); up = false; } }); c.lineWidth = WAY[kind] * z + pad; c.strokeStyle = col; c.stroke(); }));
}
/* 規則上算數的河：在它流過的格子裡加粗。真實河道流過每一格就照著畫；河流板塊和自己畫的河畫成彎線 */
function bold(c, g, m, L, X, Y, r, k) {
  const D = world(), pr = proj(g), F = S.flow(m, L), E = (i, d) => [X(i) + S.DIR[d][0] * k / 2, Y(i) + S.DIR[d][1] * k * R3 / 2], cx = c.canvas.clientWidth / 2, cy = c.canvas.clientHeight / 2;
  const track = v => { if (v.pc || !D || !D.riv) return null; for (const x of D.riv) { if (x.n.replace(/（.*/, '') !== v.n && '上' + x.n !== v.n) continue; const q = []; for (let j = 0; j < x.p.length; j += 2) { const [u, w] = pr.to(x.p[j], x.p[j + 1]); q.push([u * k + cx, w * k + cy]); }
    if (v.p.every(i => m.c[i].t === 's' || q.some((z, j) => { if (!j) return false; const a = q[j - 1], dx = z[0] - a[0], dy = z[1] - a[1], l = dx * dx + dy * dy; if (l > 40 * k * k) return false; const t = l ? Math.max(0, Math.min(1, ((X(i) - a[0]) * dx + (Y(i) - a[1]) * dy) / l)) : 0; return Math.hypot(a[0] + dx * t - X(i), a[1] + dy * t - Y(i)) < .5 * k; }))) return q; } return null; };
  m.rv.forEach((v, n) => { const real = track(v), cells = v.p.filter(i => m.c[i].t !== 's'); c.save(); c.beginPath(); if (real) { cells.forEach(i => hex(c, X(i), Y(i), r * 1.01)); c.clip(); c.beginPath(); real.forEach(([x, y], j) => { if (j && Math.hypot(x - real[j - 1][0], y - real[j - 1][1]) < 6.3 * k) c.lineTo(x, y); else c.moveTo(x, y); }); }
    else cells.forEach(i => (F[i] || []).filter(x => x.r === n).forEach(x => { const a = x.i != null ? E(i, x.i) : [X(i), Y(i)], b = x.o != null ? E(i, x.o) : [X(i), Y(i)]; c.moveTo(...a); c.quadraticCurveTo(X(i), Y(i), ...b); }));
    c.lineJoin = c.lineCap = 'round'; c.lineWidth = Math.max(5, k * .1); c.strokeStyle = 'rgba(8,44,66,.88)'; c.stroke(); c.lineWidth = Math.max(3, k * .062); c.strokeStyle = '#7fd2f2'; c.stroke(); c.restore(); });
  /* 橋位 */
  c.beginPath(); const seen = {}; Object.keys(F).forEach(i => F[i].forEach(x => [x.i, x.o].forEach(d => { if (d == null) return; const j = S.nextTo(L, +i, d), q = j == null ? i + 'r' + d : Math.min(i, j) + '-' + Math.max(i, j); if (seen[q]) return; seen[q] = 1; const a = Math.atan2(S.DIR[d][1] * R3, S.DIR[d][0]), x0 = X(+i), y0 = Y(+i); c.moveTo(x0 + r * Math.cos(a - Math.PI / 6), y0 + r * Math.sin(a - Math.PI / 6)); c.lineTo(x0 + r * Math.cos(a + Math.PI / 6), y0 + r * Math.sin(a + Math.PI / 6)); })));
  c.lineCap = 'round'; c.lineWidth = Math.max(3.4, k * .06); c.strokeStyle = '#0f4d6b'; c.stroke(); c.lineWidth = Math.max(1.8, k * .032); c.setLineDash([.5, Math.max(4, k * .078)]); c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]);
}
const halo = (c, t, x, y, f, line) => { c.lineWidth = line; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = f; c.fillText(t, x, y); };
/* 海域名稱每個只寫一次，寫在最靠中間的那格 */
function seaLabel(map, L) { const by = {}; map.c.forEach((c, k) => { if (c.t === 's' && map.nm[k] && !map.p.some(q => q.k === k)) (by[map.nm[k]] = by[map.nm[k]] || []).push(k); }); return Object.keys(by).map(n => { const l = by[n], x = l.reduce((a, k) => a + L[k].x, 0) / l.length, y = l.reduce((a, k) => a + L[k].y, 0) / l.length; return [n, l.slice().sort((a, b) => Math.hypot(L[a].x - x, L[a].y - y) - Math.hypot(L[b].x - x, L[b].y - y))[0], l.length]; }); }

/* o: { rows, map, live 即時換算的板塊, nats, own 佔領, sel, dim } */
function draw(cv, g, o) {
  const cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return null; const q = Math.min(2, root.devicePixelRatio || 1); if (cv.width !== Math.round(cw * q)) cv.width = Math.round(cw * q); if (cv.height !== Math.round(ch * q)) cv.height = Math.round(ch * q);
  const c = cv.getContext('2d'), rows = o.rows, L = layout(rows), P = pos(L, rows), k = fit(cw, ch, rows, o.pad == null ? 6 : o.pad), R = Math.hypot(cw, ch) / 2 + 4; c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = SEA; c.fillRect(0, 0, cw, ch); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.save(); c.translate(cw / 2, ch / 2); if (g.rot) c.rotate(g.rot * Math.PI / 180); relief(c, g, k, R); coast(c, g, k, R); if (!o.thumb) brooks(c, g, k, R); c.restore();
  const X = i => cw / 2 + P[i][0] * k, Y = i => ch / 2 + P[i][1] * k, r = .57735 * k; cv.view = { k, X, Y, L };
  const m = o.map, th = o.thumb; if (!th) { c.beginPath(); c.rect(0, 0, cw, ch); L.forEach((_, i) => { if (!(m && m.c[i].t === 'x')) hex(c, X(i), Y(i), r); }); c.fillStyle = 'rgba(9,34,48,.52)'; c.fill('evenodd'); }
  const t = i => m ? m.c[i].t : o.live ? o.live[i] : null;
  /* 換過手的格子：底色加深，再插一面旗，和板塊圖一樣 */
  const lost = i => !(o.men && o.men[i]) && o.own && o.own[i] && m && (o.nats || [])[/^[0-3]$/.test(m.c[i].h || '') ? +m.c[i].h : -1] !== o.own[i];
  L.forEach((_, i) => { const z = t(i); if (z === 'x') return; const own = o.own && o.own[i]; if (own) { c.beginPath(); hex(c, X(i), Y(i), r * .96); c.globalAlpha = lost(i) ? .66 : .42; c.fillStyle = S.NC[own]; c.fill(); c.globalAlpha = 1; } else if (o.live && z && z !== 's') { c.beginPath(); hex(c, X(i), Y(i), r * .96); c.globalAlpha = .55; c.fillStyle = S.FILL[TILES[z].k]; c.fill(); c.globalAlpha = 1; } if (th) return; c.beginPath(); hex(c, X(i), Y(i), r); c.lineWidth = z && z !== 's' ? 1.5 : .7; c.strokeStyle = z && z !== 's' ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.34)'; c.stroke(); });
  if (m) L.forEach((_, i) => { const h = m.c[i].h; if (h == null) return; c.beginPath(); hex(c, X(i), Y(i), r * (th ? .98 : .9)); if (th) { c.globalAlpha = .62; c.fillStyle = S.NC[(o.nats || [])[+h]] || '#fff'; c.fill(); c.globalAlpha = 1; return; } c.lineWidth = h === 'n' ? 1.6 : 3; c.setLineDash(h === 'n' ? [5, 4] : []); c.strokeStyle = h === 'n' ? '#4d433e' : S.NC[(o.nats || [])[+h]] || '#fff'; c.stroke(); c.setLineDash([]); });
  if (m && m.rv && !th) bold(c, g, m, L, X, Y, r, k);
  /* 中立守軍 */
  if (m && k > 24) L.forEach((_, i) => { const g = o.mob && o.mob[i] ? o.mob[i].g : o.gone && o.gone[i] ? 0 : m.c[i].g; if (!g) return; for (let j = 0; j < g; j++) { const x = X(i) + (j - (g - 1) / 2) * k * .15, y = Y(i) + r * .56, z = k * .011; c.beginPath(); c.arc(x, y - 6 * z, 3.6 * z, 0, 7); c.moveTo(x - 5 * z, y + 6 * z); c.lineTo(x - 2 * z, y - 4 * z); c.lineTo(x + 2 * z, y - 4 * z); c.lineTo(x + 5 * z, y + 6 * z); c.closePath(); c.fillStyle = '#6d4218'; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke(); c.fill(); } });
  if (m && !th) L.forEach((_, i) => { if (!lost(i)) return; const z = k / 100, x = X(i) - 30 * z, y = Y(i) + 17 * z; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 24 * z, y); c.lineTo(x + 18 * z, y + 7 * z); c.lineTo(x + 24 * z, y + 14 * z); c.lineTo(x, y + 14 * z); c.closePath(); c.fillStyle = S.NC[o.own[i]]; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#13222b'; c.stroke(); });
  const Q = m && !th && root.Path2D ? S.pieces(o, L) : null; if (Q) Q.low.forEach(p => stamp(c, p, X, Y, k, L));   // 路畫在地名下面
  if (o.sel != null) { c.beginPath(); hex(c, X(o.sel), Y(o.sel), r * .96); c.lineWidth = 4; c.strokeStyle = '#ff9ad3'; c.stroke(); }
  if (m && m.nm) { const f = Math.max(9, Math.min(17, k * .215)); c.textAlign = 'center'; c.textBaseline = 'middle'; seaLabel(m, L).forEach(([n, i, z]) => { if (z < 2 && k < 44) return; c.font = `italic 600 ${f * .95}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; c.strokeStyle = 'rgba(14,54,74,.55)'; halo(c, n, X(i), Y(i), '#cfe8f1', 2.5); });
    L.forEach((_, i) => { if ('sx'.includes(m.c[i].t) || !m.nm[i] || o.few && i !== o.sel) return; let z = f; c.font = `700 ${z}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; const w = c.measureText(m.nm[i]).width; if (w > k * .98) { z = z * k * .98 / w; c.font = `700 ${z}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; } c.strokeStyle = 'rgba(255,255,255,.88)'; halo(c, m.nm[i], X(i), Y(i), '#13222b', 3.2); }); }
  /* 河名寫在格子下半部，一條寫一次 */
  if (m && m.rv && !th && !o.few && k > 40) { const used = {}, f = Math.max(9, Math.min(13, k * .15)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${f}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; m.rv.forEach(v => { const l = v.p.filter(i => m.c[i].t !== 's' && !used[i] && (!m.c[i].g || o.gone && o.gone[i])), i = l[(l.length - 1) >> 1]; if (i == null) return; used[i] = 1; c.strokeStyle = 'rgba(8,44,66,.9)'; halo(c, v.n, X(i), Y(i) + r * .5, '#b9e8fb', 3); }); }
  if (m && !th) { marks(c, o, X, Y, r, k, L, () => Q && Q.tip.forEach(p => stamp(c, p, X, Y, k, L))); if (Q) Q.top.forEach(p => stamp(c, p, X, Y, k, L)); extras(c, o, X, Y, r, k, L); }
  return cv.view;
}
/* 畫一個棋子。位置和形狀跟板塊圖用同一份清單 */
function stamp(c, p, X, Y, k, L) {
  const a = (p.z || 1) * k / 86.6; c.save(); c.translate(X(0) + (p.x - L[0].x) * k, Y(0) + (p.y - L[0].y) * k * R3); c.scale(a, a); c.globalAlpha = p.o || 1; c.lineJoin = 'round'; c.lineCap = p.cap || 'round'; c.setLineDash(p.da ? p.da.split(' ').map(Number) : []);
  const d = new root.Path2D(p.d); c.lineWidth = p.w; c.strokeStyle = p.l; c.stroke(d); if (p.f) { c.fillStyle = p.f; c.fill(d); } if (p.t) { c.font = `700 ${p.s}px ${/^\d+$/.test(p.t) ? '"Barlow Condensed","Arial Narrow",' : '"PingFang TC","Noto Sans TC",'}sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = p.c; c.fillText(p.t, 0, p.b); } c.restore();
}
/* 城鎮、強盜、亮起來的格子，和板塊圖用同樣的圖形 */
function marks(c, o, X, Y, r, k, L, tip) {
  const P2 = root.Path2D; if (!P2) return; const z = k / 86.6, dark = '#13222b', at = q => [X(0) + (q.x - L[0].x) * k, Y(0) + (q.y - L[0].y) * k * R3], put = (d, x, y, s, fill, line, w) => { c.save(); c.translate(x, y); c.scale(s, s); const p = new P2(d); c.lineJoin = c.lineCap = 'round'; if (line) { c.lineWidth = w; c.strokeStyle = line; c.stroke(p); } if (fill) { c.fillStyle = fill; c.fill(p); } c.restore(); };
  const ringOf = (set, col, w, dash) => Object.keys(set || {}).forEach(i => { c.beginPath(); hex(c, X(+i), Y(+i), r * .93); c.setLineDash(dash || []); c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.setLineDash([]); });
  ringOf(o.lit, '#fff3b0', 5); ringOf(o.mark, '#ff9ad3', 4, [9, 5]);
  if (o.rob != null) put(S.ROB, X(o.rob) + 25 * z, Y(o.rob) + 12 * z, 1.3 * z, '#1b2a33', '#fff', 4);
  Object.keys(o.stop || {}).forEach(i => { const x = X(+i) - 26 * z, y = Y(+i) + 10 * z; c.beginPath(); c.arc(x, y, 11 * z, 0, 7); c.fillStyle = '#1b2a33'; c.fill(); c.lineWidth = 2 * z; c.strokeStyle = '#fff'; c.stroke(); c.font = `700 ${13 * z}px "PingFang TC","Noto Sans TC",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('停', x, y); });
  ringOf(o.mv, 'rgba(19,34,43,.75)', 8); ringOf(o.mv, '#ffe14d', 4.5); tip();
  /* 可以點的邊線畫在城鎮下面 */
  (o.dots || []).filter(q => q.x1 != null).forEach(q => { const [a, b] = at({ x: q.x1 * .8 + q.x2 * .2, y: q.y1 * .8 + q.y2 * .2 }), [d, e] = at({ x: q.x1 * .2 + q.x2 * .8, y: q.y1 * .2 + q.y2 * .8 }); c.lineCap = 'round'; [[q.hot ? '#f6e7c4' : '#a31c78', q.hot ? 27 : 18], [q.hot ? '#c11a24' : '#fff', q.hot ? 16 : 9]].forEach(([s, w]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.strokeStyle = s; c.lineWidth = Math.max(w / 3, w * z); c.stroke(); }); });
  (o.sites || []).forEach(q => { const [x, y] = at(q), w = q.n === 'white', s = (o.hs || .62) * z; put(S.HOUSE[q.k], x, y, s, S.NC[q.n], w ? dark : '#fff', w ? 4 : 6); if (q.cap) put(S.STAR, x, y + (q.k === 'city' ? 11 : 6) * s, s, w ? dark : '#fff'); if (q.o) put(S.FLAG, x + (q.k === 'city' ? 18 : 6) * s, y - 6 * s, s, S.NC[q.o], dark, 4); });
}
/* 圓圈和可以點的地方，畫在最上面 */
function extras(c, o, X, Y, r, k, L) {
  const z = k / 86.6, at = q => [X(0) + (q.x - L[0].x) * k, Y(0) + (q.y - L[0].y) * k * R3];
  if (o.at) { const [x, y] = at(o.at); c.beginPath(); c.arc(x, y, 23 * z, 0, 7); c.lineWidth = 4; c.strokeStyle = '#ff9ad3'; c.stroke(); }
  (o.dots || []).filter(q => q.x1 == null).forEach(q => { const [x, y] = at(q); c.beginPath(); c.arc(x, y, Math.max(6, (o.dr || 10) * z), 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = Math.max(3, 4 * z); c.strokeStyle = '#a31c78'; c.stroke(); });
}
const hit = (cv, x, y) => { const v = cv.view; if (!v) return -1; let b = -1, d = (v.k * .56) ** 2; v.L.forEach((_, i) => { const e = (v.X(i) - x) ** 2 + (v.Y(i) - y) ** 2; if (e < d) { d = e; b = i; } }); return b; };
S.atlas = { draw, hit, fit, seaLabel, onload: f => { ask = f; } };
})(window);
