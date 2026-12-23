'use strict';
// 솔로 상환 모드 밸런스 시뮬레이션: node tools/solo-sim.js [판 수] [전략 passive|synergy]
// 거래는 단순하게(라운드 시작에 4종목 고르게 매수 후 보유), 카드 고르는 방식만 다르게 해서 몇 번째 상환까지 버티는지 봅니다.
const { Room } = require('../src/room');
const { CARDS } = require('../src/solo');
const N = Number(process.argv[2] || 60), STRAT = process.argv[3] || 'passive';
const BY = Object.fromEntries(CARDS.map((c) => [c.id, c]));
let now = Date.now();
Date.now = () => now;
Math.random = (() => { let s = 12345 + N; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })();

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
console.log(STRAT, '상환 성공 횟수 분포(8=승리):', hist, '승률', Math.round(res.filter((r) => r === 8).length / N * 100) + '%');
if (process.env.SHOW) { const cnt = {}; for (const c of CARDS) cnt[c.name] = picks[c.id] || 0; console.log(Object.entries(earn).map(([k, v]) => [k, Math.round(v / 1e4 / Math.max(1, cnt[k] || 1)) / 100]).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(' | ')); }
console.log('최종 총자산(백만) 중간값', eqs.sort((a, b) => a - b)[Math.floor(N / 2)]);
