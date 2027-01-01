/* 測連線用的假裝置和假伺服器：在同一支程式裡開一台小小的 MQTT 伺服器和好幾台裝置 */
const fs = require('fs'), vm = require('vm'), { SITE } = require('./lib'), wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 迷你 MQTT 伺服器（只做網站用到的部分） ---------- */
const enc = new TextEncoder(), dec = new TextDecoder(), servers = {};
const wrap = (h, b) => { const l = []; let n = b.length; do { let v = n % 128; n = Math.floor(n / 128); if (n) v |= 128; l.push(v); } while (n); return Uint8Array.from([h, ...l, ...b]); };
class Broker {
  constructor(url, user) { this.url = url; this.user = user; this.keep = new Map(); this.on = new Set(); this.up = true; servers[url] = this; this.bytes = 0; }
  stop(wipe) { this.up = false; [...this.on].forEach(c => c.kick()); if (wipe) this.keep.clear(); } start() { this.up = true; }
  got(c, m) {
    let i = 1, n = 0, k = 1, v; do { v = m[i++]; n += (v & 127) * k; k *= 128; } while (v & 128); const b = m.subarray(i, i + n), t = m[0] >> 4, topic = at => dec.decode(b.subarray(at + 2, at + 2 + (b[at] << 8 | b[at + 1])));
    if (t === 1) { let i = 10; const next = () => { const n = b[i] << 8 | b[i + 1], v = dec.decode(b.subarray(i + 2, i + 2 + n)); i += 2 + n; return v; }; next(); c.user = b[7] & 128 ? next() : ''; c.pass = b[7] & 64 ? next() : ''; c.give(wrap(0x20, [0, i === b.length && c.user === (this.user || '') ? 0 : 5])); } if (t === 12) c.give(Uint8Array.from([0xd0, 0])); if (t === 14) c.close();
    if (t === 8) { const x = topic(2); c.subs.add(x); c.give(wrap(0x90, [b[0], b[1], 0])); if (this.keep.has(x)) c.give(this.pack(x, this.keep.get(x), 1)); }
    if (t === 10) { c.subs.delete(topic(2)); c.give(wrap(0xb0, [b[0], b[1]])); }
    if (t === 3) { const x = topic(0), p = b.slice(2 + enc.encode(x).length); this.bytes += p.length; if (m[0] & 1) this.keep.set(x, p); this.on.forEach(o => { if (o.subs.has(x)) o.give(this.pack(x, p, 0)); }); }
  }
  pack(x, p, r) { const s = enc.encode(x); return wrap(0x30 | r, [s.length >> 8, s.length & 255, ...s, ...p]); }
}
class Socket {
  constructor(url) { this.url = url; this.subs = new Set(); this.readyState = 0; setTimeout(() => { const b = servers[url]; if (!b || !b.up || this.dev.off) { this.readyState = 3; if (this.onclose) this.onclose({}); return; } this.b = b; b.on.add(this); this.readyState = 1; if (this.onopen) this.onopen({}); }, 5); }
  give(m) { setTimeout(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: m.slice().buffer }); }, 2 + Math.random() * 6); }
  send(m) { if (this.readyState === 1) { const c = Uint8Array.from(m); setTimeout(() => { if (this.b && this.b.on.has(this)) this.b.got(this, c); }, 1); } }
  kick() { if (this.b) this.b.on.delete(this); this.readyState = 3; if (this.onclose) this.onclose({}); } close() { if (this.b) this.b.on.delete(this); this.readyState = 3; }
}
/* ---------- 假裝置：各有自己的全域變數和儲存空間 ---------- */
function device(name, urls, { disk = {}, hash = '', old = false, real = false } = {}) {
  const ear = {}, g = { console, setTimeout, clearTimeout, setInterval, clearInterval, TextEncoder, TextDecoder, Blob, Response, crypto: globalThis.crypto, URL, Event, btoa, atob, off: false, disk };
  if (!old) Object.assign(g, { CompressionStream, DecompressionStream });
  if (real) g.WebSocket = globalThis.WebSocket; else { g.WebSocket = class extends Socket { constructor(u) { super(u); this.dev = g; } }; g.WebSocket.OPEN = 1; }
  g.localStorage = { getItem: k => k in disk ? disk[k] : null, setItem: (k, v) => { disk[k] = String(v); }, removeItem: k => { delete disk[k]; } };
  g.location = { hash, pathname: '/', search: '', hostname: 'localhost', origin: 'http://localhost' }; g.history = { replaceState: (a, b, u) => { g.location.hash = u.includes('#') ? u.slice(u.indexOf('#')) : ''; } };
  g.document = { hidden: false, addEventListener: (t, f) => (ear[t] = ear[t] || []).push(f), removeEventListener() {} }; g.addEventListener = (t, f) => (ear[t] = ear[t] || []).push(f); g.removeEventListener = () => {}; g.navigator = { onLine: true };
  g.window = g; vm.createContext(g); ['data', 'engine', 'mapgen', 'board', 'net', 'sync'].forEach(f => vm.runInContext(fs.readFileSync(`${SITE}js/${f}.js`, 'utf8'), g, { filename: f + '.js' }));
  const S = g.SIL; S.BROKERS = urls; S.Store.start(() => {}); return { name, g, S, St: S.Store, fire: t => (ear[t] || []).forEach(f => f({})), cut() { g.off = true; S.Store.net.links.forEach(l => { if (l.w) l.w.kick(); }); }, back() { g.off = false; S.Store.net.links.forEach(l => l.wake()); }, quit() { (ear.pagehide || []).forEach(f => f({})); setTimeout(() => { g.off = true; if (S.Store.net) S.Store.net.end(); }, 60); } };
}
const sig = d => d.St.state ? JSON.stringify([d.St.state.name, d.St.state.round, d.St.state.step, d.St.state.turn, d.St.state.order.map(i => [d.St.state.N[i].name, d.St.state.N[i].army, d.St.state.N[i].pp]), d.St.state.who, d.St.acts.size, [...d.St.acts.keys()].sort().slice(-12)]) : '無';
const same = async (l, s = 12) => { for (let i = 0; i < s * 10; i++) { const v = l.map(sig); if (v[0] !== '無' && new Set(v).size === 1) return true; await wait(100); } console.log(l.map(d => d.name + ' ' + sig(d).slice(0, 160)).join('\n')); return false; };
const next = d => { const s = d.St.state; d.St.push('next', { at: d.S.at(s), seed: s.round * 97 + s.turn + 5 }); };
module.exports = { Broker, device, sig, same, next, wait };
