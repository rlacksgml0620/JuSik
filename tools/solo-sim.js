'use strict';
// 솔로 커리어 모드 밸런스 시뮬레이션: node tools/solo-sim.js [판 수] [전략 passive|synergy]
// 거래는 단순하게(라운드 시작에 4종목 고르게 매수 후 보유), 카드 고르는 방식만 다르게 해서 몇 번째 실적 심사까지 통과하는지 봅니다.
const { Room } = require('../src/room');
const { CARDS } = require('../src/solo');
const N = Number(process.argv[2] || 60), STRAT = process.argv[3] || 'passive';
const BY = Object.fromEntries(CARDS.map((c) => [c.id, c]));
let now = Date.now();
Date.now = () => now;
// 재현 가능한 난수 (mulberry32)
Math.random = (() => { let a = 12345 + N; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();

function score(run, o) {
  const d = BY[o.id];
  let v = d.rarity * 10 + Math.random() * 3;
  if (STRAT === 'synergy') {
    const top = run.topTag()[0];
    if (top && d.tags.includes(top)) v += 8;
    if (['divkingdom', 'valuemaster', 'perpetual', 'copier'].includes(d.id)) v += 6;
    if (d.id === 'seed' && run.round > 14) v -= 20;
  }
  return v;
}

const res = [], eqs = [];
const earn = {}, picks = {};
for (let g = 0; g < N; g++) {
  const io = { sendTo() {}, broadcast() {} };
  const room = new Room('S' + g, io, 'solo');
  const pl = room.join('시뮬봇');
  room.start(pl.id);
  const m = room.market, p = m.players.get(pl.id), run = room.solo;
  let lastRound = 0;
  for (let i = 0; i < 100000 && room.phase !== 'ended'; i++) {
    if (room.phase === 'trading' && room.round !== lastRound) {
      lastRound = room.round;
      const syms = m.listed().filter((s) => s.status === 'normal');
      const budget = (p.cash - p.reservedCash) * 0.95 / syms.length;
      for (const s of syms) { const q = Math.floor(budget / s.last); if (q > 0) try { m.placeOrder(p, { sym: s.code, side: 'buy', type: 'market', qty: q }); } catch (e) {} }
    }
    if (room.phase === 'trading' && room.round === lastRound && Math.random() < 0.01) {
      // 가끔 수익 난 종목을 팔았다 다시 사는 단타 흉내
      for (const [sym, ps] of Object.entries(p.positions)) {
        const s = m.symbols.get(sym);
        if (ps.qty > 0 && s.status !== 'delisted' && s.last > ps.avgCost * 1.02) { try { m.placeOrder(p, { sym, side: 'sell', type: 'market', qty: ps.qty }); lastRound = -1; } catch (e) {} break; }
      }
    }
    if (room.phase === 'draft') {
      const d = room.drafts.get(pl.id);
      if (d && d.picked == null) {
        if (d.kind === 'relic') room.pick(pl.id, Math.floor(Math.random() * d.options.length));
        else {
          let best = 0;
          d.options.forEach((o, k) => { if (score(run, o) > score(run, d.options[best])) best = k; });
          picks[d.options[best].id] = (picks[d.options[best].id] || 0) + 1;
          for (const x of run.lastPayouts) earn[x.name] = (earn[x.name] || 0) + x.amount;
          room.pick(pl.id, best);
        }
      }
    }
    now += 250; room.tick();
    if (!m.paused && i % 4 === 0) m.step();
  }
  res.push(run.status === 'won' ? 8 : run.idx);
  eqs.push(Math.round(m.equity(p) / 1e4) / 100);
}
const hist = {};
for (const r of res) hist[r] = (hist[r] || 0) + 1;
console.log(STRAT, '심사 통과 횟수 분포(8=승리):', JSON.stringify(hist), '승률', Math.round(res.filter((r) => r === 8).length / N * 100) + '%');
if (process.env.SHOW) { const cnt = {}; for (const c of CARDS) cnt[c.name] = picks[c.id] || 0; console.log(Object.entries(earn).map(([k, v]) => [k, Math.round(v / 1e4 / Math.max(1, cnt[k] || 1)) / 100]).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(' | ')); }
console.log('최종 총자산(백만) 중간값', eqs.sort((a, b) => a - b)[Math.floor(N / 2)]);
