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
const halo = (c, t, x, y, f, line) => { c.lineWidth = line; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = f; c.fillText(t, x, y); };
/* 海域名稱每個只寫一次，寫在最靠中間的那格 */
function seaLabel(map, L) { const by = {}; map.c.forEach((c, k) => { if (c.t === 's' && map.nm[k] && !map.p.some(q => q.k === k)) (by[map.nm[k]] = by[map.nm[k]] || []).push(k); }); return Object.keys(by).map(n => { const l = by[n], x = l.reduce((a, k) => a + L[k].x, 0) / l.length, y = l.reduce((a, k) => a + L[k].y, 0) / l.length; return [n, l.slice().sort((a, b) => Math.hypot(L[a].x - x, L[a].y - y) - Math.hypot(L[b].x - x, L[b].y - y))[0], l.length]; }); }

/* o: { rows, map, live 即時換算的板塊, nats, own 佔領, sel, dim } */
function draw(cv, g, o) {
  const cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return null; const q = Math.min(2, root.devicePixelRatio || 1); if (cv.width !== Math.round(cw * q)) cv.width = Math.round(cw * q); if (cv.height !== Math.round(ch * q)) cv.height = Math.round(ch * q);
  const c = cv.getContext('2d'), rows = o.rows, L = layout(rows), P = pos(L, rows), k = fit(cw, ch, rows, o.pad == null ? 6 : o.pad), R = Math.hypot(cw, ch) / 2 + 4; c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = SEA; c.fillRect(0, 0, cw, ch); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.save(); c.translate(cw / 2, ch / 2); if (g.rot) c.rotate(g.rot * Math.PI / 180); relief(c, g, k, R); coast(c, g, k, R); c.restore();
  const X = i => cw / 2 + P[i][0] * k, Y = i => ch / 2 + P[i][1] * k, r = .57735 * k; cv.view = { k, X, Y, L };
  const m = o.map, th = o.thumb; if (!th) { c.beginPath(); c.rect(0, 0, cw, ch); L.forEach((_, i) => { if (!(m && m.c[i].t === 'x')) hex(c, X(i), Y(i), r); }); c.fillStyle = 'rgba(9,34,48,.52)'; c.fill('evenodd'); }
  const t = i => m ? m.c[i].t : o.live ? o.live[i] : null;
  /* 換過手的格子：底色加深，再插一面旗，和板塊圖一樣 */
  const lost = i => o.own && o.own[i] && m && (o.nats || [])[/^[0-3]$/.test(m.c[i].h || '') ? +m.c[i].h : -1] !== o.own[i];
  L.forEach((_, i) => { const z = t(i); if (z === 'x') return; const own = o.own && o.own[i]; if (own) { c.beginPath(); hex(c, X(i), Y(i), r * .96); c.globalAlpha = lost(i) ? .66 : .42; c.fillStyle = S.NC[own]; c.fill(); c.globalAlpha = 1; } else if (o.live && z && z !== 's') { c.beginPath(); hex(c, X(i), Y(i), r * .96); c.globalAlpha = .55; c.fillStyle = S.FILL[TILES[z].k]; c.fill(); c.globalAlpha = 1; } if (th) return; c.beginPath(); hex(c, X(i), Y(i), r); c.lineWidth = z && z !== 's' ? 1.5 : .7; c.strokeStyle = z && z !== 's' ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.34)'; c.stroke(); });
  if (m) L.forEach((_, i) => { const h = m.c[i].h; if (h == null) return; c.beginPath(); hex(c, X(i), Y(i), r * (th ? .98 : .9)); if (th) { c.globalAlpha = .62; c.fillStyle = S.NC[(o.nats || [])[+h]] || '#fff'; c.fill(); c.globalAlpha = 1; return; } c.lineWidth = h === 'n' ? 1.6 : 3; c.setLineDash(h === 'n' ? [5, 4] : []); c.strokeStyle = h === 'n' ? '#4d433e' : S.NC[(o.nats || [])[+h]] || '#fff'; c.stroke(); c.setLineDash([]); });
  /* 中立守軍 */
  if (m && k > 24) L.forEach((_, i) => { const g = m.c[i].g; if (!g || o.gone && o.gone[i]) return; for (let j = 0; j < g; j++) { const x = X(i) + (j - (g - 1) / 2) * k * .15, y = Y(i) + r * .56, z = k * .011; c.beginPath(); c.arc(x, y - 6 * z, 3.6 * z, 0, 7); c.moveTo(x - 5 * z, y + 6 * z); c.lineTo(x - 2 * z, y - 4 * z); c.lineTo(x + 2 * z, y - 4 * z); c.lineTo(x + 5 * z, y + 6 * z); c.closePath(); c.fillStyle = '#6d4218'; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke(); c.fill(); } });
  if (m && !th) L.forEach((_, i) => { if (!lost(i)) return; const z = k / 100, x = X(i) - 30 * z, y = Y(i) + 17 * z; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 24 * z, y); c.lineTo(x + 18 * z, y + 7 * z); c.lineTo(x + 24 * z, y + 14 * z); c.lineTo(x, y + 14 * z); c.closePath(); c.fillStyle = S.NC[o.own[i]]; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#13222b'; c.stroke(); });
  if (o.sel != null) { c.beginPath(); hex(c, X(o.sel), Y(o.sel), r * .96); c.lineWidth = 4; c.strokeStyle = '#ff9ad3'; c.stroke(); }
  if (m && m.nm) { const f = Math.max(9, Math.min(17, k * .215)); c.textAlign = 'center'; c.textBaseline = 'middle'; seaLabel(m, L).forEach(([n, i, z]) => { if (z < 2 && k < 44) return; c.font = `italic 600 ${f * .95}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; c.strokeStyle = 'rgba(14,54,74,.55)'; halo(c, n, X(i), Y(i), '#cfe8f1', 2.5); });
    L.forEach((_, i) => { if ('sx'.includes(m.c[i].t) || !m.nm[i]) return; let z = f; c.font = `700 ${z}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; const w = c.measureText(m.nm[i]).width; if (w > k * .98) { z = z * k * .98 / w; c.font = `700 ${z}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; } c.strokeStyle = 'rgba(255,255,255,.88)'; halo(c, m.nm[i], X(i), Y(i), '#13222b', 3.2); }); }
  return cv.view;
}
const hit = (cv, x, y) => { const v = cv.view; if (!v) return -1; let b = -1, d = (v.k * .56) ** 2; v.L.forEach((_, i) => { const e = (v.X(i) - x) ** 2 + (v.Y(i) - y) ** 2; if (e < d) { d = e; b = i; } }); return b; };
S.atlas = { draw, hit, fit, seaLabel, onload: f => { ask = f; } };
})(window);
