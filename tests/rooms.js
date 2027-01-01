/* 房間連線：加入、同步、離線補齊、伺服器重開、大家都離開後再進來 */
const { Broker, device, sig, same, next: step, wait } = require('./devices');
/* 認領國家；輪到誰就由誰的裝置按「做完了」 */
const claim = (d, ...l) => d.St.push('who', { set: Object.fromEntries(l.map(i => [i, d.St.id])), seed: 1 }), drop = (d, ...l) => d.St.push('who', { set: Object.fromEntries(l.map(i => [i, null])), seed: 1 }), has = (d, l) => d.St.mine().join() === l;
/* 想玩別人的國家：問他，他答應才換 */
const askFor = (d, n, t = Date.now()) => d.St.push('want', { n, t }), reply = (d, v) => { const q = d.St.state.want[0]; if (q) d.St.push('allow', { id: q.id, v }); return !!q; };
const next = (d, ...all) => { const s = d.St.state, o = s.step === 'C' ? [d, ...all].find(x => x.St.mine().includes(x.S.seat(s))) : d; step(o || d); };
(async () => {
  let ok = true; const check = (n, v) => { console.log((v ? '✓ ' : '✗ ') + n); ok = ok && v; };
  const U = ['ws://a', 'ws://demo@b'], A = new Broker('ws://a'), B = new Broker('ws://b', 'demo');
  const a = device('甲', U); a.St.create({ name: '測試局', len: 'blitz', seed: 3, nats: ['red', 'blue', 'white'].map((id, i) => ({ id, name: '甲乙丙'[i], trait: 'land' })) }); const code = a.St.share(); check('開房 ' + code, /^[A-Z2-9]{6}$/.test(code)); await wait(900);
  const b = device('乙', U, { hash: '#' + code }), c = device('丙', U, { old: true }); c.St.join(code.toLowerCase()); check('連結和房號都能加入，舊手機也行', await same([a, b, c]));
  check('開房的人先管全部', a.St.mine().length === 3 && !b.St.mine().length); drop(a, 'blue', 'white'); await same([a, b, c]); claim(b, 'blue'); claim(c, 'white'); check('認領以後各管各的', await same([a, b, c]) && [a, b, c].every((d, i) => d.St.mine().join() === ['red', 'blue', 'white'][i]));
  c.St.push('cnt', { n: 'red', k: 'army', v: 30 }); b.St.push('gold', { n: 'white', d: 50 }); check('按不動別人的國家', await same([a, b, c]) && a.St.state.N.red.army !== 30 && a.St.state.N.white.gold === 6); claim(c, 'red'); drop(c, 'blue'); check('不能直接拿走別人的國家', await same([a, b, c]) && has(a, 'red') && has(b, 'blue') && has(c, 'white'));
  askFor(c, 'blue'); await same([a, b, c]); const no = reply(b, 0); check('問他，他說不要就不換', no && await same([a, b, c]) && has(b, 'blue') && !c.St.state.want.length);
  next(b); c.St.push('cnt', { n: 'white', k: 'army', v: 9 }); a.St.push('cnt', { n: 'red', k: 'army', v: 7 }); check('同時按也一致', await same([a, b, c]) && a.St.state.N.white.army === 9 && a.St.state.N.red.army === 7);
  const t0 = b.S.at(b.St.state); b.St.push('ok', { at: t0, n: ['blue'], seed: 1 }); c.St.push('ok', { at: t0, n: ['white'], seed: 2 }); await same([a, b, c]); const w0 = a.S.at(a.St.state) === t0 && a.S.waitFor(a.St.state).join() === 'red'; a.St.push('ok', { at: t0, n: ['red'], seed: 3 }); check('大家都按好了才往下走', w0 && await same([a, b, c]) && a.S.at(a.St.state) !== t0);
  /* 走到輪流行動：三台同時按「好了」，只前進一步；輪到的人連按兩下「做完了」，也只換一個人 */
  for (let g = 0; g < 6 && a.St.state.step !== 'C'; g++) { const was = a.S.at(a.St.state); [a, b, c].forEach((d, k) => d.St.push('ok', { at: was, n: d.St.mine(), seed: k + 1 })); await same([a, b, c]); if (a.S.at(a.St.state) === was) break; }
  const was = a.S.at(a.St.state), seat = [a, b, c].find(x => x.St.mine().includes(x.S.seat(x.St.state))); const tap = { at: was, seed: 5 }; seat.St.push('next', tap); seat.St.push('next', tap); [a, b, c].filter(x => x !== seat).forEach(x => x.St.push('next', tap)); check('同時按、連按，都只前進一步', a.St.state && was.includes('C') && await same([a, b, c]) && a.St.state.turn === +was.slice(-1) + 1);
  b.cut(); b.St.push('cnt', { n: 'blue', k: 'army', v: 11 }); b.St.push('cnt', { n: 'blue', k: 'ship', v: 4 }); a.St.push('cnt', { n: 'red', k: 'ship', v: 5 }); await wait(400); check('斷線時各按各的', a.St.state.N.blue.army !== 11); b.back(); check('連回來後自動補齊', await same([a, b, c]) && a.St.state.N.blue.ship === 4);
  A.stop(true); a.St.push('cnt', { n: 'red', k: 'army', v: 3 }); check('一台伺服器停擺照玩', await same([a, b, c])); A.start(); B.stop(true); await wait(300); B.start(); next(c, a, b); check('伺服器都重開過也接得回來', await same([a, b, c], 30));
  await wait(6500); const end = sig(a); [a, b, c].forEach(d => d.quit()); await wait(400); const d = device('丁', U, { hash: '#' + code }); check('大家都離開後，後到的人拿得到整局', await same([d]) && sig(d) === end);
  const e = device('乙重開', U, { disk: b.g.disk }); /* 手機沒電，換一台新的進來：一起玩的人幫忙答應；原來那台回來了，可以直接拿回去 */
  const a2 = device('甲的新手機', U, { hash: '#' + code }); await same([d, a2]); askFor(a2, 'red'); await same([d, a2]); check('換手機要先問', !a2.St.mine().length);
  check('重新整理會回到同一間，還是同一國', e.St.room === code && await same([d, e]) && e.St.mine().join() === 'blue'); e.St.push('cnt', { n: 'blue', k: 'army', v: 13 }); check('回來後還能繼續按', await same([d, e]) && d.St.state.N.blue.army === 13);
  reply(e, 1); check('一起玩的人答應了就換過來', await same([d, e, a2]) && has(a2, 'red')); const a3 = device('甲回來了', U, { disk: a.g.disk }); await same([d, e, a2, a3]); claim(a3, 'red'); check('原來那台回來，可以直接拿回去', await same([d, e, a2, a3]) && has(a3, 'red') && !a2.St.mine().length);
  /* 有人不在線上：大家先跳過他，他回來按一下就接著玩 */
  const S = a3.S, at0 = S.at(a3.St.state); a3.St.push('out', { at: at0, n: ['white'], seed: 7 }); check('先跳過不在的人', await same([d, e, a2, a3]) && !S.present(e.St.state).includes('white')); const c2 = device('丙回來了', U, { disk: c.g.disk }); await same([d, e, a2, a3, c2]); c2.St.push('back', {}); check('他回來就接著玩', await same([d, e, a2, a3, c2]) && S.present(e.St.state).includes('white') && has(c2, 'white'));
  /* 兩台同時搶同一國，只有一台拿得到；別人退不掉我按的 */
  drop(c2, 'white'); await same([d, e, a2, a3, c2]); claim(d, 'white'); claim(a2, 'white'); check('同時認領只有一台拿到', await same([d, e, a2, a3, c2]) && d.St.mine().length + a2.St.mine().length === 1); e.St.push('cnt', { n: 'blue', k: 'army', v: 14 }); d.St.undo(); a2.St.undo(); e.St.undo(); check('復原只退自己的', await same([d, e, a2, a3, c2]) && d.St.state.N.blue.army === 13); [a2, a3, c2].forEach(x => x.quit()); await wait(300);
  /* 斷線時重新整理：網址帶著房號，要先看得到自己的存檔，離線按的動作不能掉 */
  A.stop(); B.stop(); await wait(200); e.St.push('cnt', { n: 'blue', k: 'ship', v: 13 }); const f = device('乙離線重開', U, { disk: e.g.disk, hash: '#' + code }); e.quit();
  check('連不上時重新整理，自己的存檔還在', !!f.St.state && f.St.state.N.blue.ship === 13 && !f.St.wait); A.start(); B.start(); check('離線按的動作，連上後別人也拿得到', await same([d, f], 30) && d.St.state.N.blue.ship === 13);
  /* 離開房間後又用連結進來：兩邊的動作要合在一起 */
  f.St.unshare(); f.St.push('cnt', { n: 'blue', k: 'ship', v: 12 }); d.St.push('name', { n: d.St.mine()[0] || 'white', name: '新國名' }); const g = device('乙又回來', U, { disk: f.g.disk, hash: '#' + code }); f.quit(); check('離開後再用連結進來，動作會合併', await same([d, g], 30) && d.St.state.N.blue.ship === 12 && (!d.St.mine().length || g.St.state.N[d.St.mine()[0]].name === '新國名'));
  /* 另存一局自己玩：原來房間裡的人完全不受影響 */
  const old = sig(d), gid = g.St.gid, all = g.St.state.order.length; g.St.fork(); check('另存一局，每一國都歸這台', g.St.gid !== gid && !g.St.room && g.St.mine().length === all); g.St.push('gold', { n: 'red', d: 50 }); await wait(500); check('原來那一局沒有變', sig(d) === old && d.St.state.N.red.gold !== g.St.state.N.red.gold);
  const c9 = g.St.share(), h = device('朋友進另存的那局', U, { hash: '#' + c9 }); check('另存的局也能開房間，不會跟原來的混在一起', await same([g, h], 30) && h.St.gid === g.St.gid && h.St.gid !== gid); const z = device('貼存檔碼', U); z.St.load(d.St.dump()); check('貼上存檔碼，整局歸這台', z.St.mine().length === all);
  const w = device('錯房號', U, { hash: '#ZZZZZZ' }); await wait(1500); check('打錯房號不會拿到別人的局', !w.St.state);
  const raw = [...A.keep.values()].map(x => new TextDecoder().decode(x)).join(); check('伺服器上看不到內容', A.keep.size > 0 && !raw.includes('測試局'));
  if (!ok) { console.error('✗ 房間連線'); process.exit(1); } console.log('✓ 房間連線'); process.exit(0);
})();
