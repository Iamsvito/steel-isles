/* 鋼鐵列島：圖。板塊用地形圖的符號畫，不用任何卡坦或 Paradox 的美術。 */
(function (root) {
'use strict';
const S = root.SIL, { TILES, PIP, layout, coord } = S;
S.esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NC = { red: '#c8372d', blue: '#2563a8', white: '#f7f7f4', orange: '#e07b1a', x: '#8a6a4a' };
const LINE = { red: '#c8372d', blue: '#2563a8', white: '#7b8a93', orange: '#e07b1a' };
const FILL = { sea: '#1d6686', field: '#efd274', forest: '#9dbd85', pasture: '#cfdd97', hill: '#dea27a', mount: '#c5bab1', desert: '#efe2c1', gold: '#e6b93f', swamp: '#a7b98f', river: '#74bfdd' };
const HEX = 'M0-50 43.3-25V25L0 50-43.3 25V-25Z';

/* 每種地形一組符號，中央留給數字片 */
const tree = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-13 8 3H-8Z" fill="#4f8048"/><path d="M0-13 8 3H0Z" fill="#3a6538"/><path d="M0 3v5" stroke="#4a3a28" stroke-width="2"/></g>`;
const peak = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-17 17 11H-17Z" fill="#8f8178"/><path d="M0-17 17 11H3L-3-2Z" fill="#6b5f58"/><path d="M0-17-5-8.500-1-5 2-9 5-8.500Z" fill="#fff"/></g>`;
const tuft = (x, y) => `<path transform="translate(${x} ${y})" d="M-5 0-7-6M-1.500 0V-8.500M3 0 6-6" stroke="#6f8a36" stroke-width="2" fill="none" stroke-linecap="round"/>`;
const SYM = {
  forest: [[-25,-14,1],[-13,-27,1.050],[3,-31,1.100],[19,-25,1],[28,-10,1],[-29,8,1],[27,13,1.050],[-18,25,1],[0,34,1.050],[16,28,1]].map(a => tree(...a)).join(''),
  mount: [[-20,-16,1],[2,-24,1.150],[23,-14,.950],[-24,18,.950],[24,20,1],[1,33,1]].map(a => peak(...a)).join(''),
  pasture: [[-24,-14],[-6,-28],[14,-24],[29,-8],[-30,8],[28,16],[-16,28],[4,36],[17,29]].map(a => tuft(...a)).join('') + '<path d="M-33-2h14M22 3h13" stroke="#a08a55" stroke-width="2"/>',
  field: '<g fill="none" stroke="#b58a1c" stroke-width="2.500" stroke-linecap="round"><path d="M-30-20Q-8-34 26-24M-34-11Q-24-17-21-18M20-15Q28-14 34-10M-35 0q6-3 12-4M23-3q7 1 12 4M-35 11q6-2 11-2M23 10q7 1 12 3M-28 22Q-6 14 30 23M-17 31Q0 25 18 32"/></g>',
  hill: '<g fill="none" stroke="#a2592c" stroke-width="2"><path d="M-33-9q2-13 15-15t15 9q-2 6-8 7M-27-9q3-8 9-8t8 5"/><path d="M8-23q10-9 20 1t6 19q-5 5-10 0M15-19q7-4 11 3t2 11"/><path d="M-26 17q8-8 17 0t13 10q-3 9-17 7t-13-17ZM-19 20q6-4 11 1t5 7"/><path d="M20 15q10-1 11 6t-9 9q-6-2-6-8"/></g>',
  desert: '<g fill="none" stroke="#b79452" stroke-width="2" stroke-linecap="round"><path d="M-32-13q9-9 19-1M-9-25q10-9 21 0M16-12q8-7 17-1M-32 17q9-8 18 0M-5 32q9-8 19 0M19 19q7-6 14 0"/></g><g fill="#b79452">' + [[-22,2],[-28,-2],[24,3],[30,7],[4,-35],[-17,-19],[14,38],[-12,25],[21,-22]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="1.600"/>`).join('') + '</g>',
  gold: '<g stroke="#8a5f0c" stroke-width="3" stroke-linecap="round"><path d="M-27-6-13-26M-13-6-27-26M13 28 27 10M27 28 13 10"/></g><g fill="#8a5f0c"><path d="M-31-24-23-30-20-26-28-20ZM-9-24-17-30-20-26-12-20ZM9 12 17 6 20 10 12 16ZM31 12 23 6 20 10 28 16Z"/></g><g fill="#fff3c4">' + [[14,-26],[25,-14],[-24,14],[-10,30],[4,-36],[33,2]].map(p => `<path transform="translate(${p[0]} ${p[1]})" d="M0-5 1.500-1.500 5 0 1.500 1.500 0 5-1.500 1.500-5 0-1.500-1.500Z"/>`).join('') + '</g>',
  swamp: '<g fill="#7fb0b8" stroke="#5d8f98" stroke-width="1.200"><ellipse cx="-22" cy="-15" rx="10" ry="4.500"/><ellipse cx="20" cy="-22" rx="8" ry="3.600"/><ellipse cx="24" cy="17" rx="9" ry="4"/><ellipse cx="-19" cy="24" rx="9" ry="4"/></g><g stroke="#5b6f38" stroke-width="2" fill="none" stroke-linecap="round">' + [[-30, -20], [-13, -24], [11, -30], [30, -16], [-30, 14], [-8, 32], [14, 28], [33, 10]].map(a => `<path transform="translate(${a[0]} ${a[1]})" d="M-3 5-4-5M0 5V-8M3 5 5-4"/>`).join('') + '</g>',
  sea: '<g fill="none" stroke="#5fa3bd" stroke-width="1.600" stroke-linecap="round" opacity=".75"><path d="M-28-14q5-5 10 0t10 0M8-27q4-4 8 0t8 0M6 4q5-5 10 0t10 0M-30 12q4-4 8 0t8 0M-8 30q5-5 10 0t10 0"/></g>',
};
function defs() { return Object.keys(SYM).map(k => `<symbol id="t-${k}" viewBox="-50 -50 100 100" overflow="visible">${SYM[k]}</symbol>`).join(''); }

const token = (n, r) => { const hot = n === 6 || n === 8, c = hot ? '#b3261e' : '#1b2a33', p = PIP[n];
  return `<circle r="${r}" fill="#fff"/><circle r="${r}" fill="none" stroke="#1b2a33" stroke-opacity=".28"/><text y="${r * .3}" text-anchor="middle" class="num" font-size="${r * 1.250}" font-weight="700" fill="${c}">${n}</text>` +
    Array.from({ length: p }, (_, i) => `<circle cx="${(i - (p - 1) / 2) * r * .260}" cy="${r * .640}" r="${r * .085}" fill="${c}"/>`).join(''); };
const pawn = (x, y) => `<path transform="translate(${x} ${y})" d="M0-9a3.500 3.500 0 0 1 2 6.300L5 5H-5L-2-2.700A3.500 3.500 0 0 1 0-9Z" fill="#8a5a2b" stroke="#fff" stroke-width="1.200"/>`;
const PORTCH = { any: '港', wood: '木', brick: '磚', wool: '羊', grain: '麥', ore: '礦' };

/* 河：從邊線中點流向格子中央，再從另一條邊流出去，中間壓在數字片下面，和桌上的紙條一樣 */
const RIM = S.DIR.map(d => [d[0] * 43.3, d[1] * 37.5]), CUT = [[43.3, -25, 43.3, 25], [0, -50, 43.3, -25], [-43.3, -25, 0, -50], [-43.3, -25, -43.3, 25], [-43.3, 25, 0, 50], [0, 50, 43.3, 25]];
const stream = l => { const p = l.map(x => { const a = x.i != null && RIM[x.i], b = x.o != null && RIM[x.o]; return a && b ? `M${a}Q0 0 ${b}` : a ? `M${a}L0 0` : b ? `M0 0L${b}` : ''; }).join('');
  const way = l.filter(x => x.o != null).map(x => { const [u, v] = S.DIR[x.o], a = Math.atan2(v * 37.5, u * 43.3) * 180 / Math.PI; return `<path transform="translate(${RIM[x.o][0] * .74} ${RIM[x.o][1] * .74}) rotate(${a.toFixed(0)})" d="M-2.500-3 1.500 0-2.500 3"/>`; }).join('');
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${p}" stroke="#0f4d6b" stroke-width="13"/><path d="${p}" stroke="#74bfdd" stroke-width="9"/><g stroke="#0f4d6b" stroke-width="1.800">${way}</g></g>`; };

/* 真實地名：寫在格子上緣，字多就縮小 */
const place = n => { if (!n) return ''; const l = [...n].length, z = l <= 3 ? 21 : l === 4 ? 19 : 78 / l; return `<text y="${-24 + (21 - z) * .3}" text-anchor="middle" class="pn" font-size="${z.toFixed(1)}" fill="#13222b" stroke="#fff" stroke-opacity=".9" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${S.esc(n)}</text>`; };
/* 城鎮：村莊是小房子，城市是大房子，首都有星星。被佔的插著對方的旗 */
const HOUSE = { town: 'M0-19 18-3V19H-18V-3Z', city: 'M-12-26 5-10V0H30V26H-29V-10Z' }, STAR = 'M0-9 2.600-3 9-3 4 1.200 6 8 0 4-6 8-4 1.200-9-3-2.600-3Z', FLAG = 'M0 0V-30M0-30H24L18-22 24-14H0', ROB = 'M0-15a6 6 0 0 1 3.400 10.800L8 9H-8L-3.400-4.200A6 6 0 0 1 0-15Z';
const house = (q, x, y, z) => { const dark = '#13222b', w = q.n === 'white'; return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${z || .62})"><path d="${HOUSE[q.k]}" fill="${NC[q.n]}" stroke="${w ? dark : '#fff'}" stroke-width="${w ? 4 : 5}" stroke-linejoin="round" paint-order="stroke"/>${q.cap ? `<path transform="translate(0 ${q.k === 'city' ? 11 : 6})" d="${STAR}" fill="${w ? dark : '#fff'}"/>` : ''}${q.o ? `<g transform="translate(${q.k === 'city' ? 18 : 6} -6)"><path d="${FLAG}" fill="${NC[q.o]}" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/></g>` : ''}</g>`; };
/* 一張小圖：房子 */
const houseIcon = (k, n) => `<svg class="hs" viewBox="-36 -36 72 72" aria-hidden="true">${house({ k, n: n || 'red' }, 0, k === 'city' ? 0 : 0, 1)}</svg>`;
/* 棋子：路、部隊、要塞、戰壕。板塊圖和真實地形圖用同一份清單畫，才不會兩邊不一樣。
   每一筆：{ x, y 位置（格和排）, z 放大, d 路徑, f 填色, l 線的顏色, w 線寬, da 虛線, o 透明度, t 字, s 字級, c 字的顏色, b 字往下移 } */
const SHIELD = 'M-13-14H13V3C13 9 7 13 0 17-7 13-13 9-13 3Z', BOAT = 'M-10 0H10L6 7H-6ZM-1-2V-13L8-3Z', WALL = 'M-25 23V7H-17V12H-11V7H-3.500V12H3.500V7H11V12H17V7H25V23Z', DIRT = 'M-25 37-18 31-12 36-6 31 0 36 6 31 12 36 18 31 25 37 16 43H-16Z', GLYPH = { l1: '1', l2: '2', l3: '3', arm: '坦', art: '砲', fl: '艦', air: '機', up: '升' };
function pieces(o, L) {
  const low = [], tip1 = [], top = [], dark = '#13222b', rag = (o.front || []).map(([k, d, hot]) => { const e = CUT[d], x = L[k].x * 86.6, y = L[k].y * 75; return { hot, d: `M${(x + e[0]).toFixed(1)} ${(y + e[1]).toFixed(1)}L${(x + e[2]).toFixed(1)} ${(y + e[3]).toFixed(1)}` }; }), war = l => l.map(q => q.d).join(''), ink = n => n === 'white' || n === 'orange' ? dark : '#fff', rim = n => n === 'white' ? dark : '#fff', u = o.us || 1;
  /* 交戰國的邊界：暗紅線，外面襯一圈米黃才看得清楚。兩國貼在一起的那一段加粗 */
  if (rag.length) { const f = o.few ? 1.35 : 1, hot = rag.filter(q => q.hot > 1); low.push({ x: 0, y: 0, d: war(rag), l: '#f6e7c4', w: 11 * f }); if (hot.length) low.push({ x: 0, y: 0, d: war(hot), l: '#f6e7c4', w: 17 * f }); low.push({ x: 0, y: 0, d: war(rag), l: '#7a1b20', w: 6.5 * f }); if (hot.length) low.push({ x: 0, y: 0, d: war(hot), l: '#7a1b20', w: 12 * f }); }
  /* 紅箭頭：打仗的時候往哪裡走。從部隊那一格畫到敵人的地，穿過每一格的正中間，停在數字片旁邊。數字片會再畫一次，蓋在箭頭上面；線畫在地名下面，箭頭的尖端（tip）畫在地名和黃框上面，才看得到指哪裡 */
  if (o.push) {
    const P = o.push.p.map(k => [L[k].x * 86.6, L[k].y * 75]), n = P.length, f = o.few ? 1.45 : 1, [ax, ay] = P[n - 2], [bx, by] = P[n - 1], h = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / h, uy = (by - ay) / h, tip = [bx - ux * 19, by - uy * 19], neck = [tip[0] - ux * 24 * f, tip[1] - uy * 24 * f], w = 17 * f, pt = a => `${a[0].toFixed(1)} ${a[1].toFixed(1)}`;
    const mid = P.slice(1, -1).map((q, i) => { const a = P[i], b = i + 2 < n - 1 ? P[i + 2] : neck, c = (u, v) => [u[0] + (v[0] - u[0]) * .7, u[1] + (v[1] - u[1]) * .7]; return `L${pt(c(a, q))}Q${pt(q)} ${pt([q[0] + (b[0] - q[0]) * .3, q[1] + (b[1] - q[1]) * .3])}`; }).join(''), line = `M${pt([P[0][0] + (P[1][0] - P[0][0]) * .2, P[0][1] + (P[1][1] - P[0][1]) * .2])}${mid}L${pt(neck)}`, head = `M${pt(tip)}L${pt([neck[0] - uy * w, neck[1] + ux * w])}L${pt([neck[0] + uy * w, neck[1] - ux * w])}Z`;
    tip1.push({ x: 0, y: 0, d: head, f: '#f6e7c4', l: '#f6e7c4', w: 7 * f }, { x: 0, y: 0, d: head, f: '#a3161f', l: '#a3161f', w: 1 });
    low.push({ x: 0, y: 0, d: line, l: '#f6e7c4', w: 17 * f, cap: 'butt' }, { x: 0, y: 0, d: line, l: '#a3161f', w: 10.5 * f, cap: 'butt', da: o.push.wait ? `${15 * f} ${9 * f}` : '' });
  }
  (o.ways || []).forEach(q => { const dx = (q.x2 - q.x1) * 86.6, dy = (q.y2 - q.y1) * 75, at = (a, b) => `M${(dx * a).toFixed(1)} ${(dy * a).toFixed(1)}L${(dx * b).toFixed(1)} ${(dy * b).toFixed(1)}`, h = Math.hypot(dx, dy), px = -dy / h, py = dx / h, tie = a => `M${(dx * a - px * 9).toFixed(1)} ${(dy * a - py * 9).toFixed(1)}L${(dx * a + px * 9).toFixed(1)} ${(dy * a + py * 9).toFixed(1)}`, p = { x: q.x1, y: q.y1 };
    /* 鐵路是實心的一條，航線是一節一節的，放大以後中間有一艘船 */
    const d = q.k === 'ship' && !o.few ? at(.15, .33) + at(.67, .85) : at(.17, .83); low.push({ ...p, d, l: rim(q.n), w: 16 }, { ...p, d, l: NC[q.n], w: 10, da: q.k === 'ship' ? o.few ? '7 8' : '4 5' : '', cap: q.k === 'ship' ? 'butt' : '' });
    if (q.k === 'bridge') low.push({ ...p, d: tie(.3) + tie(.7), l: dark, w: 4.5 }); if (q.k === 'ship' && !o.few) low.push({ x: (q.x1 + q.x2) / 2, y: (q.y1 + q.y2) / 2, d: BOAT, f: NC[q.n], l: rim(q.n), w: 4 }); });
  (o.sites || []).forEach(q => { const z = o.hs || .62; if (q.f) top.push({ x: q.x, y: q.y, z, d: WALL, f: '#7d878c', l: '#fff', w: 4 }); if (q.air) top.push({ x: q.x + .2 * z, y: q.y + .2 * z, z: z * 1.05, d: SHIELD, f: NC[q.n], l: rim(q.n), w: 4, t: GLYPH.air + (q.air > 1 ? q.air : ''), s: q.air > 1 ? 13 : 17, c: ink(q.n), b: 6 }); });
  Object.keys(o.men || {}).forEach(k => { const l = o.men[k], h = L[k], n = l[0].n, sea = l[0].k === 'fl', guns = l.some(x => x.k === 'art'), body = l.filter(x => x.k !== 'art'), done = l.every(x => x.done), put = (x, z, t, off) => top.push({ x: h.x + x / 86.6, y: h.y + (sea ? 0 : 30) / 75, z, d: SHIELD, f: NC[n], l: rim(n), w: 4, o: off ? .62 : 1, t, s: t.length > 1 ? 15 : /\d/.test(t) ? 23 : 18, c: ink(n), b: /\d/.test(t) && t.length < 2 ? 8 : 6 });
    /* 戰壕畫在盾牌後面，才不會蓋住數字 */
    if (o.digs && o.digs[k]) { const z = o.few ? u : 1; top.push({ x: h.x, y: h.y + (o.few ? 32 - 29 * z : -6) / 75, z: z * (o.few ? 1.05 : 1.3), d: DIRT, f: '#7a5530', l: '#fff', w: 3 }); }
    /* 格子小的時候只畫一面盾牌，寫總共的戰力；放大以後一支一支畫 */
    if (o.few) put(0, u, sea ? GLYPH.fl + (l.length > 1 ? l.length : '') : body.length ? String(body.reduce((a, x) => a + ({ l1: 1, l2: 2 }[x.k] || 3), 0)) : GLYPH.art, done);
    else { const a = body.slice().sort((x, y) => (y.k > x.k ? 1 : -1)).concat(guns ? l.filter(x => x.k === 'art') : []), w = Math.min(25, 80 / a.length); a.forEach((x, i) => put((i - (a.length - 1) / 2) * w, a.length > 3 ? .8 : .92, GLYPH[x.k], x.done)); } });
  if (o.pir != null) top.push({ x: L[o.pir].x, y: L[o.pir].y, d: 'M0-16A16 16 0 1 1 0 16 16 16 0 1 1 0-16Z', f: dark, l: '#fff', w: 4, t: '盜', s: 18, c: '#fff', b: 6.5 });
  Object.keys(o.dead || {}).forEach(k => low.push({ x: L[k].x, y: L[k].y, d: 'M-15-15 15 15M15-15-15 15', l: '#b3261e', w: 7 }));
  return { low, tip: tip1, top };
}
const ink2 = l => l.map(p => `<g transform="translate(${(p.x * 86.6).toFixed(1)} ${(p.y * 75).toFixed(1)})${p.z && p.z !== 1 ? ` scale(${p.z.toFixed(2)})` : ''}"${p.o && p.o < 1 ? ` opacity="${p.o}"` : ''}><path d="${p.d}" fill="${p.f || 'none'}" stroke="${p.l}" stroke-width="${p.w}" stroke-linecap="${p.cap || 'round'}" stroke-linejoin="round"${p.f ? ' paint-order="stroke"' : ''}${p.da ? ` stroke-dasharray="${p.da}"` : ''}/>${p.t ? `<text y="${p.b}" text-anchor="middle" class="${/^\d+$/.test(p.t) ? 'num' : 'pn'}" font-size="${p.s}" font-weight="700" fill="${p.c}">${p.t}</text>` : ''}</g>`).join('');
/* 整張地圖。o: { coord 顯示座標, sel 選中的格, starts, nats 主場對應的國家 id, tap 可點, pad } */
function mapSVG(m, o) {
  o = o || {}; const L = layout(m.rows), W = 86.6, X = c => c.x * W, Y = c => c.y * 75, w = Math.max(...m.rows) * W, h = (m.rows.length - 1) * 75 + 100, pad = o.pad == null ? 8 : o.pad, nm = o.names === 0 ? null : m.nm && m.nm.some(Boolean) ? m.nm : null, seas = {};
  if (nm && S.atlas) S.atlas.seaLabel(m, L).forEach(([n, k]) => { seas[k] = n; });
  const R = m.rv && o.river !== 0 ? S.flow(m, L) : {}, tag = {};
  /* 河名寫在中間那一格的數字片下面，避開有守軍的格子。沼澤沒有數字，就寫在正中間 */
  if (m.rv && o.river !== 0) m.rv.forEach(v => { const l = v.p.filter(k => R[k] && !tag[k]), q = l.filter(k => !m.c[k].g || o.gone && o.gone[k]), k = q[(q.length - 1) >> 1]; if (k != null && v.n) tag[k] = v.n; });
  const label = [], gd = k => o.mob && o.mob[k] ? o.mob[k].g : o.gone && o.gone[k] ? 0 : m.c[k].g;
  /* 數字片和守軍。紅箭頭經過的格子，蓋在箭頭上面再畫一次 */
  const face = k => (m.c[k].n ? token(m.c[k].n, 17) : '') + (gd(k) ? Array.from({ length: gd(k) }, (_, i) => pawn((i - (gd(k) - 1) / 2) * 12, m.c[k].n ? 32 : 6)).join('') : ''), lift = o.push ? o.push.p.map(k => `<g transform="translate(${X(L[k])} ${Y(L[k])})">${face(k)}</g>`).join('') : '';
  const g = L.map(c => { const x = m.c[c.k]; if (x.t === 'x') return ''; const t = x.t ? TILES[x.t] : null, own = o.nats && x.h && x.h !== 'n' ? o.nats[+x.h] : null;
    return `<g transform="translate(${X(c)} ${Y(c)})"${o.tap ? ` ${o.tap === 'map' ? 'data-k' : 'data-a="cell" data-v'}="${c.k}" role="button" tabindex="-1" aria-label="${nm && nm[c.k] ? S.esc(nm[c.k]) + ' ' : ''}${coord(c)} ${t ? t.n : '空格'}${x.n || ''}${R[c.k] ? ' 有河' : ''}"` : ''}>` +
      `<path d="${HEX}" transform="scale(.970)" fill="${t ? FILL[t.k] : 'var(--slot)'}"${t ? '' : ' stroke="var(--line)" stroke-dasharray="5 5"'}/>` + (t ? `<use href="#t-${t.k}" x="-50" y="-50" width="100" height="100"/>` : '') +
      (own ? `<path d="${HEX}" transform="scale(.910)" fill="none" stroke="${NC[own]}" stroke-width="4.500"${own === 'white' ? ' style="paint-order:stroke"' : ''}/>` : x.h === 'n' ? `<path d="${HEX}" transform="scale(.910)" fill="none" stroke="#6b5f58" stroke-width="3" stroke-dasharray="7 5"/>` : '') +
      (R[c.k] ? stream(R[c.k]) : '') +
      face(c.k) +
      (o.rob === c.k ? `<path transform="translate(25 12) scale(1.300)" d="${ROB}" fill="#1b2a33" stroke="#fff" stroke-width="2"/>` : '') + (o.stop && o.stop[c.k] ? '<g transform="translate(-26 10)"><circle r="11" fill="#1b2a33" stroke="#fff" stroke-width="2"/><text y="4.500" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">停</text></g>' : '') +
      (o.own && o.own[c.k] && !(o.men && o.men[c.k]) ? `<path transform="translate(-30 20)" d="M0 0H20L15 6 20 12H0Z" fill="${NC[o.own[c.k]]}" stroke="#1b2a33" stroke-width="1.500"/>` : '') +
      (nm ? (t && t.k !== 'sea' ? o.few && o.sel !== c.k ? '' : o.ways ? (label.push(`<g transform="translate(${X(c).toFixed(1)} ${Y(c)})">${place(nm[c.k] || coord(c))}</g>`), '') : place(nm[c.k] || coord(c)) : seas[c.k] ? `<text y="5" text-anchor="middle" class="sn" font-size="${seas[c.k].length > 4 ? 15 : 18}">${S.esc(seas[c.k])}</text>` : '') : o.coord ? `<text y="-30" text-anchor="middle" class="num" font-size="12" ${t && t.k !== 'sea' ? 'fill="#1b2a33" stroke="#fff" stroke-opacity=".82" stroke-width="3.500" paint-order="stroke" stroke-linejoin="round"' : 'fill="#cfe6ee"'}>${coord(c)}</text>` : '') +
      (o.sel === c.k ? `<path d="${HEX}" transform="scale(.950)" fill="none" stroke="var(--act)" stroke-width="6"/>` : '') + '</g>'; }).join('');
  /* 橋位：河穿過的整條邊線畫成虛線，這裡不能蓋鐵路，要蓋橋 */
  const cut = {}; if (m.rv && o.river !== 0) Object.keys(R).forEach(k => R[k].forEach(x => [x.i, x.o].forEach(d => { if (d == null) return; const j = S.nextTo(L, +k, d); cut[j == null ? k + 'r' + d : Math.min(k, j) + '-' + Math.max(k, j)] = [+k, d]; })));
  const span = Object.values(cut).map(([k, d]) => { const e = CUT[d], x = X(L[k]), y = Y(L[k]); return `M${(x + e[0]).toFixed(1)} ${y + e[1]}L${(x + e[2]).toFixed(1)} ${y + e[3]}`; }).join('');
  /* 河流板塊是一整片，外圍描一圈，擺的時候才認得出來 */
  const edge = !m.rv || o.river === 0 ? '' : m.rv.filter(v => v.pc).map(v => v.p.filter(k => m.c[k].t !== 's').flatMap((k, i, l) => CUT.map((e, d) => { const j = S.nextTo(L, k, d); return l.includes(j) ? '' : `M${(X(L[k]) + e[0]).toFixed(1)} ${Y(L[k]) + e[1]}L${(X(L[k]) + e[2]).toFixed(1)} ${Y(L[k]) + e[3]}`; })).join('')).join('');
  const rim = edge ? `<path d="${edge}" fill="none" stroke="#0f4d6b" stroke-width="4.500" stroke-linecap="round"/>` : '';
  const names = o.few ? '' : Object.keys(tag).map(k => `<text x="${X(L[k]).toFixed(1)}" y="${Y(L[k]) + (m.c[k].n ? 32 : 6)}" text-anchor="middle" class="rn" font-size="${tag[k].length > 4 ? 11 : 13}">${S.esc(tag[k])}</text>`).join('');
  const w8 = span ? `<g fill="none" stroke-linecap="round"><path d="${span}" stroke="#0f4d6b" stroke-width="5"/><path d="${span}" stroke="#fff" stroke-width="2.600" stroke-dasharray="1 6.500"/></g>` : '';
  const p = m.p.map(q => { const a = L[q.k], b = L[q.d]; if (!a || !b) return ''; const dx = X(b) - X(a), dy = Y(b) - Y(a), n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
    return `<g transform="translate(${X(a) + ux * 14} ${Y(a) + uy * 14})"><path d="M${-uy * 9} ${ux * 9}L${ux * 28 - uy * 24} ${uy * 28 + ux * 24}M${uy * 9} ${-ux * 9}L${ux * 28 + uy * 24} ${uy * 28 - ux * 24}" stroke="#e9dcc0" stroke-width="3.500" stroke-linecap="round"/><circle r="13" fill="#fff"/><text y="5" text-anchor="middle" font-size="14" font-weight="700" fill="#1d6686">${PORTCH[q.t] || '港'}</text></g>`; }).join('');
  const s = (o.starts || []).map((q, i) => { const c = o.nats ? NC[o.nats[i]] : '#c8372d'; return `<g transform="translate(${q.x * W} ${q.y * 75})"><path d="M0 0V-26" stroke="#1b2a33" stroke-width="3" stroke-linecap="round"/><path d="M0-27H22L16-20 22-13H0Z" fill="${c}" stroke="#1b2a33" stroke-width="1.500"/><circle r="4.500" fill="#1b2a33"/></g>`; }).join('');
  /* 亮起來的格子：這回合有產出，或可以點的目標 */
  const pcs = pieces(o, L), /* 黃框先描一圈深色，放在麥田上才看得清楚 */
    mvk = Object.keys(o.mv || {}), mvs = c => mvk.map(k => `<path class="${c}" d="${HEX}" transform="translate(${X(L[k])} ${Y(L[k])}) scale(.920)"/>`).join(''), mv = mvs('mvo') + mvs('mv'), lit = Object.keys(o.lit || {}).map(k => `<path class="lit" d="${HEX}" transform="translate(${X(L[k])} ${Y(L[k])}) scale(.930)"/>`).join(''), mark = Object.keys(o.mark || {}).map(k => `<path class="mark" d="${HEX}" transform="translate(${X(L[k])} ${Y(L[k])}) scale(.930)"/>`).join('');
  const towns = (o.sites || []).map(q => house(q, q.x * W, q.y * 75, o.hs)).join(''), /* 可以點的邊線畫在城鎮下面，才看得到自己的城鎮在哪裡；圓點畫在最上面 */
    segs = (o.dots || []).filter(q => q.x1 != null).map(q => (d => `<path class="seg${q.hot ? ' hot' : ''}" d="${d}"/><path class="seg in" d="${d}"/>`)(`M${((q.x1 * .8 + q.x2 * .2) * W).toFixed(1)} ${((q.y1 * .8 + q.y2 * .2) * 75).toFixed(1)}L${((q.x1 * .2 + q.x2 * .8) * W).toFixed(1)} ${((q.y1 * .2 + q.y2 * .8) * 75).toFixed(1)}`)).join(''),
    dots = (o.dots || []).filter(q => q.x1 == null).map(q => `<circle class="spot" cx="${(q.x * W).toFixed(1)}" cy="${(q.y * 75).toFixed(1)}" r="${o.dr || 10}"/>`).join(''), ring = o.at ? `<circle class="ring" cx="${(o.at.x * W).toFixed(1)}" cy="${(o.at.y * 75).toFixed(1)}" r="23"/>` : '';
  return `<svg class="map"${o.css ? ` style="${o.css}"` : ''} viewBox="${-W / 2 - pad} ${-50 - pad} ${w + pad * 2} ${h + pad * 2}" role="img" aria-label="${S.esc(m.n || '地圖')}">${g}${rim}${w8}${ink2(pcs.low)}${lift}${label.join('')}${names}${lit}${mv}${mark}${ink2(pcs.tip)}${p}${s}${segs}${towns}${ink2(pcs.top)}${ring}${dots}</svg>`;
}

/* 北約式兵牌 */
function counter(id, nat, v, big) {
  const c = NC[nat] || NC.x, ink = nat === 'white' ? '#1b2a33' : '#fff', W = 40, H = 26;
  const sym = { l1: `<path d="M0 0 ${W} ${H}M${W} 0 0 ${H}"/>`, l2: `<path d="M0 0 ${W} ${H}M${W} 0 0 ${H}"/>`, l3: `<path d="M0 0 ${W} ${H}M${W} 0 0 ${H}"/>`, arm: `<rect x="9" y="7" width="22" height="12" rx="6"/>`,
    art: `<circle cx="20" cy="13" r="4.500" fill="${ink}"/>`, air: `<path d="M20 13C14 5 8 8 8 13s6 8 12 0c6-8 12-5 12 0s-6 8-12 0Z"/>`, fl: `<path d="M20 6v14M15 9h10M11 15c1 7 17 7 18 0"/><circle cx="20" cy="5" r="1.800"/>`, x: `<path d="M8 20 20 6 32 20"/>` }[id] || '';
  const dots = { l1: 1, l2: 2, l3: 3 }[id] || 0;
  return `<svg class="ctr${big ? ' big' : ''}" viewBox="-2 -9 44 37" aria-hidden="true">${Array.from({ length: dots }, (_, i) => `<circle cx="${20 + (i - (dots - 1) / 2) * 7}" cy="-5" r="2.400" fill="currentColor"/>`).join('')}<rect width="${W}" height="${H}" fill="${c}" stroke="${nat === 'white' ? '#1b2a33' : c}" stroke-width="1.500"/><g fill="none" stroke="${ink}" stroke-width="2">${sym}</g></svg>`;
}

/* 議會：座位依政治光譜由左到右 */
const IGC = { uni: 'var(--g1)', int: 'var(--g2)', ind: 'var(--g3)', mil: 'var(--g4)', land: 'var(--g5)' }, IGO = ['uni', 'int', 'ind', 'mil', 'land'];
function parliament(share) {
  const rows = [9, 12, 15, 18, 21], seats = []; rows.forEach((n, r) => { const R = 62 + r * 21; for (let i = 0; i < n; i++) { const a = Math.PI * (1 - (i + .5) / n); seats.push({ a, x: 160 + R * Math.cos(a), y: 156 - R * Math.sin(a) }); } });
  seats.sort((p, q) => q.a - p.a); let cnt = IGO.map(k => [k, share[k] * seats.length]); const fl = cnt.map(x => Math.floor(x[1])); let left = seats.length - fl.reduce((a, b) => a + b, 0);
  cnt.map((x, i) => [i, x[1] - fl[i]]).sort((a, b) => b[1] - a[1]).forEach(([i]) => { if (left-- > 0) fl[i]++; });
  let k = 0, u = 0; return `<svg class="parl" viewBox="0 0 320 166" role="img" aria-label="議會席次">${seats.map(q => { while (k < 5 && u >= fl[k]) { k++; u = 0; } u++; return `<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="7.600" fill="${IGC[IGO[k]]}"/>`; }).join('')}<path d="M118 160h84" stroke="var(--ink)" stroke-width="3"/></svg>`;
}
/* 一種貨前幾回合的價錢。只差 £1 就畫一半高，免得小變動看起來像大變動 */
const spark = h => { if (h.length < 2) return '<i class="spark"></i>'; const lo = Math.min(...h), hi = Math.max(...h), y = v => +(11 - (v - (lo + hi) / 2) / Math.max(2, hi - lo) * 14).toFixed(1), x = i => 3 + i / (h.length - 1) * 50;
  return `<svg class="spark" viewBox="0 0 60 22" aria-hidden="true"><path d="M${h.map((v, i) => x(i).toFixed(1) + ' ' + y(v)).join('L')}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(h.length - 1)}" cy="${y(h[h.length - 1])}" r="3" fill="var(--mute)"/></svg>`; };

/* 一面小盾牌：清單和按鈕裡的部隊圖示 */
const badge = (k, n) => { const c = NC[n] || NC.x; return `<svg class="bdg" viewBox="-17 -18 34 38" aria-hidden="true"><path d="${SHIELD}" fill="${c}" stroke="${n === 'white' ? '#13222b' : 'rgb(255 255 255/.85)'}" stroke-width="2.500"/><text y="${/\d/.test(GLYPH[k]) ? 8 : 6}" text-anchor="middle" class="num" font-size="${/\d/.test(GLYPH[k]) ? 22 : 17}" font-weight="700" fill="${n === 'white' || n === 'orange' ? '#13222b' : '#fff'}">${GLYPH[k] || ''}</text></svg>`; };
Object.assign(S, { HOUSE, STAR, FLAG, ROB, pieces, badge, houseIcon, NC, LINE, FILL, artDefs: defs, mapSVG, counter, parliament, spark, token, IGC, IGO, PORTCH });
})(window);
