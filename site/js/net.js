/* 鋼鐵列島：房間。沒有房主，每台裝置都有整局的動作紀錄，透過公用的 MQTT 訊息伺服器互相補齊，
   所以誰先離開、誰的手機鎖了螢幕都不要緊。內容用房號算出的金鑰加密，伺服器和路人只看得到亂碼。
   線路 a：即時訊息（hi 打招呼並附上我有哪些動作、acts 動作、bye 離開）。線路 s：整局快照，讓後到的人馬上拿到。 */
(function (root) {
'use strict';
const S = root.SIL, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LEN = 6;
/* 沒寫埠號的走 443：學校和公司的網路常常只放行這個。@ 前面是帳號 */
const HOSTS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://iot.coreflux.cloud/mqtt', 'wss://demo@demo.tbmq.io/mqtt'];
const nick = u => (/emqx|hivemq|coreflux|tbmq/.exec(u) || [''])[0].replace(/emqx|tbmq/, x => x.toUpperCase()).replace('hivemq', 'HiveMQ').replace('coreflux', 'Coreflux') || '自訂伺服器';
const enc = new TextEncoder(), dec = new TextDecoder(), rnd = n => root.crypto.getRandomValues(new Uint8Array(n)), sub = root.crypto && root.crypto.subtle;
const good = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LEN), fresh = () => { let s = ''; while (s.length < LEN) { const b = rnd(1)[0]; if (b < 248) s += ABC[b % 31]; } return s; };
const cat = (...l) => { const o = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let i = 0; l.forEach(x => { o.set(x, i); i += x.length; }); return o; };

/* ---------- 最小的 MQTT 3.1.1（走 WebSocket，只用 QoS 0） ---------- */
const mlen = n => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; };
const mstr = s => { const b = enc.encode(s); return cat([b.length >> 8, b.length & 255], b); };
const pkt = (h, body) => cat([h, ...mlen(body.length)], body);
class Link {
  constructor(url, on) { const m = /^(wss?:\/\/)(?:([^@/:]+)(?::([^@/]*))?@)?(.*)$/.exec(url) || [0, '', '', '', url]; this.url = m[1] + m[4]; this.name = nick(url); this.user = m[2]; this.pass = m[3]; this.on = on; this.tries = 0; this.ok = false; this.dial(); }
  dial() {
    clearTimeout(this.tm); if (this.dead) return; let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.again(); } w.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); this.at = Date.now();
    const give = setTimeout(() => { if (this.w === w && !this.ok) this.drop(); }, 12000);
    w.onopen = () => { if (this.w === w) this.raw(pkt(0x10, cat(mstr('MQTT'), [4, 2 | (this.user ? 128 : 0) | (this.pass ? 64 : 0), 0, 50], mstr('sil' + Array.from(rnd(9), x => ABC[x % 31]).join('')), this.user ? mstr(this.user) : [], this.pass ? mstr(this.pass) : []))); };
    w.onmessage = e => { if (this.w === w) { this.at = Date.now(); this.feed(new Uint8Array(e.data)); } };
    w.onclose = w.onerror = () => { clearTimeout(give); if (this.w === w) this.drop(); };
  }
  drop() { const w = this.w, was = this.ok; this.w = null; this.ok = false; clearInterval(this.iv); if (w) { w.onclose = w.onerror = w.onmessage = null; try { w.close(); } catch (e) { /* 已經關了 */ } } if (was) this.on.down(this); this.again(); }
  again() { if (this.dead) return; clearTimeout(this.tm); this.tm = setTimeout(() => this.dial(), Math.min(20000, 700 * 1.8 ** this.tries++) * (.8 + Math.random() * .4)); }
  raw(b) { if (this.w && this.w.readyState === 1) { this.w.send(b); return true; } return false; }
  feed(b) {
    this.buf = this.buf.length ? cat(this.buf, b) : b;
    for (;;) { const q = this.buf; if (q.length < 2) return; let n = 0, k = 1, i = 1, v; do { if (i >= q.length) return; v = q[i++]; n += (v & 127) * k; k *= 128; } while (v & 128 && i < 5); if (q.length < i + n) return; this.buf = q.slice(i + n); this.got(q[0], q.subarray(i, i + n)); }
  }
  got(h, b) {
    const t = h >> 4;
    if (t === 2) { if (b[1]) { this.tries = 6; return this.drop(); } this.ok = true; this.tries = 0; this.iv = setInterval(() => { if (Date.now() - this.at > 75000) return this.drop(); this.raw(new Uint8Array([0xc0, 0])); }, 25000); this.on.up(this); }
    if (t === 3) { const l = b[0] << 8 | b[1], q = h >> 1 & 3; this.on.msg(dec.decode(b.subarray(2, 2 + l)), b.slice(2 + l + (q ? 2 : 0)), !!(h & 1), this); if (q === 1) this.raw(new Uint8Array([0x40, 2, b[2 + l], b[3 + l]])); }
  }
  sub(t) { this.raw(pkt(0x82, cat([0, 1], mstr(t), [0]))); }
  unsub(t) { this.raw(pkt(0xa2, cat([0, 2], mstr(t)))); }
  pub(t, b, keep) { return this.ok && this.raw(pkt(keep ? 0x31 : 0x30, cat(mstr(t), b))); }
  /* 手機解鎖後馬上確認線還在不在 */
  wake() { if (this.dead) return; if (!this.w) { this.tries = 0; this.dial(); } else if (this.ok) { const w = this.w; this.raw(new Uint8Array([0xc0, 0])); const t = Date.now(); setTimeout(() => { if (this.w === w && this.at < t) this.drop(); }, 5000); } }
  end() { this.dead = true; clearTimeout(this.tm); clearInterval(this.iv); this.ok = false; const w = this.w; this.w = null; if (w) { w.onclose = w.onerror = w.onmessage = null; try { if (w.readyState === 1) w.send(new Uint8Array([0xe0, 0])); w.close(); } catch (e) { /* 已經關了 */ } } }
}

/* ---------- 壓縮與加密 ---------- */
const squeeze = async (b, S1) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new S1('deflate-raw'))).arrayBuffer());
/* 舊手機沒有內建解壓縮，自己解 */
function inflate(src) {
  let p = 0, bit = 0, n = 0; const out = [], need = k => { while (n < k) { bit |= src[p++] << n; n += 8; } const v = bit & (1 << k) - 1; bit >>>= k; n -= k; return v; };
  const tree = l => { const c = new Uint16Array(16), o = new Uint16Array(16), s = []; l.forEach(x => c[x]++); c[0] = 0; for (let i = 1; i < 16; i++) o[i] = o[i - 1] + c[i - 1]; l.forEach((x, i) => { if (x) s[o[x]++] = i; }); return { c, s }; };
  const sym = t => { let code = 0, first = 0, idx = 0; for (let i = 1; i < 16; i++) { code |= need(1); const k = t.c[i]; if (code - k < first) return t.s[idx + code - first]; idx += k; first = first + k << 1; code <<= 1; } throw new Error('壞掉的資料'); };
  const LB = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258], LX = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0], DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577], DX = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13], OR = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  const fl = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)), fd = tree(new Array(30).fill(5));
  for (let last = 0; !last;) { last = need(1); const ty = need(2);
    if (!ty) { bit = n = 0; const l = src[p] | src[p + 1] << 8; p += 4; for (let i = 0; i < l; i++) out.push(src[p++]); continue; }
    let L = fl, D = fd; if (ty === 2) { const hl = need(5) + 257, hd = need(5) + 1, hc = need(4) + 4, cl = new Array(19).fill(0); for (let i = 0; i < hc; i++) cl[OR[i]] = need(3); const T = tree(cl), l = []; while (l.length < hl + hd) { const s = sym(T); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0, k = s === 16 ? 3 + need(2) : s === 17 ? 3 + need(3) : 11 + need(7); for (let i = 0; i < k; i++) l.push(v); } } L = tree(l.slice(0, hl)); D = tree(l.slice(hl)); }
    for (;;) { const s = sym(L); if (s < 256) out.push(s); else if (s === 256) break; else { const k = LB[s - 257] + need(LX[s - 257]), d = sym(D), q = DB[d] + need(DX[d]); for (let i = 0; i < k; i++) out.push(out[out.length - q]); } } }
  return Uint8Array.from(out);
}
async function keys(code) { const base = await sub.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await sub.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('steel-isles-room-v1'), iterations: 60000 }, base, 384));
  return { key: await sub.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), top: 'steelisles/' + Array.from(bits.slice(32), x => x.toString(16).padStart(2, '0')).join('') }; }
async function seal(key, o) { let b = enc.encode(JSON.stringify(o)), f = 0; if (b.length > 500 && root.CompressionStream) { try { b = await squeeze(b, root.CompressionStream); f = 1; } catch (e) { f = 0; } } const iv = rnd(12); return cat([f], iv, new Uint8Array(await sub.encrypt({ name: 'AES-GCM', iv }, key, b))); }
async function open(key, m) { let b = new Uint8Array(await sub.decrypt({ name: 'AES-GCM', iv: m.slice(1, 13) }, key, m.slice(13))); if (m[0] === 1) b = root.DecompressionStream ? await squeeze(b, root.DecompressionStream).catch(() => inflate(b)) : inflate(b); return JSON.parse(dec.decode(b)); }

/* ---------- 房間 ---------- */
/* 每台裝置的動作是連號的。告訴別人「這台裝置的我連續拿到第幾號、總共幾個」，對方就知道要補什麼 */
const part = a => { const d = a.id.slice(5, 11), n = parseInt(a.id.slice(11), 36); return [d, n >= 0 ? n : 0]; };
function census(l) { const m = {}; l.forEach(a => { const [d, n] = part(a); (m[d] = m[d] || new Set()).add(n); }); const v = {}; for (const d in m) { let k = 0; while (m[d].has(k)) k++; v[d] = [k, m[d].size]; } return v; }
const fine = a => a && typeof a.id === 'string' && /^\d{5}[a-z0-9]{6}[a-z0-9]{1,6}$/.test(a.id) && Number.isFinite(a.l) && typeof a.t === 'string' && a.t.length < 16;

/* 規則改到不同版的網頁會算出不同結果時，就加 1。同一間房裡有人的網頁比較舊，要請他重新整理 */
const EV = 5;

class Room {
  /* h: { all() 我有的動作, acts(清單) 收到新的, status(), me() 這台裝置代表誰 } */
  constructor(code, dev, h) { this.code = code; this.dev = dev; this.h = h; this.links = []; this.peers = new Map(); this.sent = new Map(); this.got = false; this.t0 = Date.now(); this.go().catch(() => { this.fail = 1; h.status(); }); }
  async go() {
    Object.assign(this, await keys(this.code)); if (this.dead) return;
    const on = { up: l => { l.sub(this.top + '/a'); l.sub(this.top + '/s'); setTimeout(() => { if (l.ok) l.unsub(this.top + '/s'); }, 9000); this.h.status(); this.hi(1); this.snap(4000); }, down: () => this.h.status(), msg: (t, b, keep) => this.take(t, b, keep) };
    const own = S.Store.LS.get('broker'); this.links = (own ? [own] : S.BROKERS || HOSTS).map(u => new Link(u, on));
    this.iv = setInterval(() => { const now = Date.now(); let n = 0; this.peers.forEach((p, k) => { if (now - p.t > 70000) { this.peers.delete(k); n = 1; } }); if (n) this.h.status(); if (!document.hidden) this.hi(); }, 24000);
    this.see = () => { if (document.hidden) { this.snap(0); return; } this.links.forEach(l => l.wake()); setTimeout(() => this.hi(1), 600); }; document.addEventListener('visibilitychange', this.see); root.addEventListener('online', this.see); this.bye = () => this.cast({ t: 'bye' }); root.addEventListener('pagehide', this.bye);
  }
  on() { return this.links.some(l => l.ok); }
  async cast(o, topic, keep) { if (!this.key || !this.on()) return false; const b = await seal(this.key, Object.assign({ f: this.dev }, o)); this.links.forEach(l => l.pub(this.top + (topic || '/a'), b, keep)); return true; }
  /* 打招呼：太密就合併成一次 */
  hi(q) { const now = Date.now(); if (now - (this.hiAt || 0) < 1500) { if (!this.hiTm) this.hiTm = setTimeout(() => { this.hiTm = 0; this.hi(q); }, 1600); return; } this.hiAt = now; this.cast({ t: 'hi', n: this.h.me(), v: census(this.h.all()), q: q || 0, e: EV }); }
  push(l) { this.mark(l); this.cast({ t: 'acts', a: l }); this.snap(6000); }
  mark(l) { const now = Date.now(); l.forEach(a => this.sent.set(a.id, now)); if (this.sent.size > 3000) this.sent.forEach((t, k) => { if (now - t > 5000) this.sent.delete(k); }); }
  /* 快照：最後動作的人過幾秒存一份，後到的人不必等別人在線 */
  snap(ms) { clearTimeout(this.snTm); const go = () => { const l = this.h.all(); if (!l.length || !this.on() || this.snN === l.length) return; this.snN = l.length; this.cast({ t: 'acts', a: l }, '/s', true); }; if (!ms) go(); else this.snTm = setTimeout(go, ms); }
  async take(topic, b, keep) {
    if (b.length < 30) return; let m; try { m = await open(this.key, b); } catch (e) { return; } if (this.dead || !m || m.f === this.dev || typeof m.f !== 'string') return;
    if (topic.endsWith('/a') && m.t !== 'bye') { const p = this.peers.get(m.f), hi = m.t === 'hi', n = hi ? String(m.n || '').slice(0, 12) : p ? p.n : '', e = hi ? +m.e || 1 : p ? p.e : 0; this.peers.set(m.f, { t: Date.now(), n, e }); if (!p || p.n !== n || p.e !== e) this.h.status(); if (!p) this.hi(); }
    if (m.t === 'bye') { this.peers.delete(m.f); this.h.status(); }
    if (m.t === 'acts' && Array.isArray(m.a)) { const l = m.a.filter(fine); if (!keep) this.mark(l); this.got = true; this.h.acts(l); }
    if (m.t === 'hi' && m.v && typeof m.v === 'object') { const mine = census(this.h.all()), v = m.v, at = Date.now(); let lack = false; for (const d in v) if (Array.isArray(v[d]) && v[d][1] > (mine[d] || [0, 0])[1]) lack = true; if (lack) this.hi(1);
      const gap = Object.keys(mine).filter(d => mine[d][1] > ((v[d] || [0, 0])[1] || 0)); if (gap.length) setTimeout(() => { if (this.dead) return; const l = this.h.all().filter(a => { const [d, n] = part(a); return gap.includes(d) && n >= ((v[d] || [0])[0] || 0) && !((this.sent.get(a.id) || 0) > at); }); for (let i = 0; i < l.length; i += 250) { const c = l.slice(i, i + 250); this.mark(c); this.cast({ t: 'acts', a: c }); } }, 60 + Math.random() * 700); }
  }
  /* 同房的人裡，網頁比這台舊的有幾台；這台是不是比別人舊 */
  stale() { const l = [...this.peers.values()].map(p => p.e).filter(Boolean); return { old: l.filter(e => e < EV).length, me: l.some(e => e > EV) }; }
  end() { this.snap(0); this.cast({ t: 'bye' }); this.dead = true; clearInterval(this.iv); clearTimeout(this.snTm); clearTimeout(this.hiTm); document.removeEventListener('visibilitychange', this.see); root.removeEventListener('online', this.see); root.removeEventListener('pagehide', this.bye); setTimeout(() => this.links.forEach(l => l.end()), 500); }
}
/* 公開網站的網址。Claude 頁面不能開房間，會請人改用這裡 */
S.SITE = 'https://iamsvito.github.io/steel-isles/';
S.Net = { Room, good, fresh, LEN, HOSTS, inflate, census, /* Claude 頁面裡連不出去，那裡用頁面自己的共享資料庫 */
  can: () => !!(root.WebSocket && sub && !(root.claude && root.claude.use) && !/claude/.test(location.hostname)) };
})(window);
