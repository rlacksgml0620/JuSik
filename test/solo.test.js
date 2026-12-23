'use strict';
// 솔로 커리어 모드: 카드 효과, 변신, 소각, 실적 심사/해고, 방 진행
const assert = require('assert');
const { Market } = require('../src/market');
const { SoloRun, CARDS, DEADLINES } = require('../src/solo');
const { Room } = require('../src/room');

// 카드 효과 단위 테스트
const m = new Market();
const p = m.addPlayer('p', 'p');
const run = new SoloRun(m, p);
run.roundStart(1);
const c0 = p.cash;
run.addCard({ id: 'allowance' });
run.addCard({ id: 'piggy' });
run.addCard({ id: 'intern' });
run.roundEnd();
assert.strictEqual(p.cash - c0, 150_000 + 80_000, '용돈 + 인턴');
assert.strictEqual(run.deck.find((c) => c.id === 'piggy').n, 250_000, '저금통은 쌓기만');
for (let i = 0; i < 3; i++) { run.roundStart(2 + i); run.roundEnd(); }
assert.ok(run.deck.some((c) => c.id === 'regular') && !run.deck.some((c) => c.id === 'intern'), '인턴 4라운드 뒤 정규직');
const c1 = p.cash;
run.addCard({ id: 'hammer' });
assert.strictEqual(p.cash - c1, 1_000_000 * 3, '망치: 저금통 100만원 x3');
assert.ok(!run.deck.some((c) => c.id === 'piggy' || c.id === 'hammer'), '저금통과 망치는 사라짐');
// 태그 배율: 배당 왕국 x2, 가치투자의 거장 x3 (배당주는 장기+배당)
run.addCard({ id: 'divstock' });
m.grantShares(p, 'GRM', 100, m.symbols.get('GRM').last);
const val = 100 * m.symbols.get('GRM').last;
run.addCard({ id: 'divkingdom' }); run.addCard({ id: 'valuemaster' });
run.roundGains.clear();
const before = p.cash;
run.gain(run.deck.find((c) => c.id === 'divstock'), val * 0.009);
assert.ok(Math.abs(p.cash - before - val * 0.009 * 6) < 2, '배당주 x2 x3');
// 레버리지 카드 → 손익 배율
run.addCard({ id: 'leverage' }); run.addCard({ id: 'leverage' });
assert.strictEqual(p.mods.leverage, 2);
// 소각: 중고거래가 있으면 +60만
run.addCard({ id: 'resale' });
const b0 = run.burns, c2 = p.cash;
run.burn(run.deck.find((c) => c.id === 'leverage').uid);
assert.strictEqual(run.burns, b0 - 1);
assert.strictEqual(p.mods.leverage, 1.5, '소각하면 효과도 사라짐');
assert.ok(p.cash - c2 >= 600_000, '중고거래 보상');
assert.throws(() => { run.burns = 0; run.burn(run.deck[0].uid); }, /소각권/);
// 체결 훅: 개미(수익 매도마다)
run.addCard({ id: 'ant' });
run.roundStart(9); m.paused = false;
const gq = m.symbols.get('GRM');
p.positions.GRM.avgCost = gq.last * 0.5; // 수익 상태로 만들기
const c3 = p.cash;
m.placeOrder(p, { sym: 'GRM', side: 'sell', type: 'market', qty: 10 });
assert.ok([...run.roundGains.values()].some((g) => g.name === '개미'), '개미 발동');
assert.ok(p.cash > c3);
// 모든 카드가 오류 없이 설명/적용됨
for (const def of CARDS) {
  const mm = new Market(); const pp = mm.addPlayer('x', 'x'); const rr = new SoloRun(mm, pp);
  rr.roundStart(1);
  const opt = { id: def.id, sym: def.sym ? 'DKB' : undefined };
  assert.ok(rr.describeCard(opt).desc.length > 5);
  rr.addCard(opt);
  mm.paused = false;
  mm.placeOrder(pp, { sym: 'DKB', side: 'buy', type: 'market', qty: 50 });
  for (let i = 0; i < 40; i++) mm.step();
  mm.placeOrder(pp, { sym: 'DKB', side: 'sell', type: 'market', qty: 50 });
  rr.roundEnd(); rr.deadline();
  for (const r of rr.drawRelics()) rr.addRelic(r);
}

// 실적 심사: 운용자산(수수료·세금 뺀 청산가치) >= 목표면 통과·승진, 돈은 그대로. 미달이면 해고
const dm = new Market(); const dp = dm.addPlayer('d', 'd'); const dr = new SoloRun(dm, dp);
dm.paused = false;
dm.placeOrder(dp, { sym: 'GRM', side: 'buy', type: 'market', qty: Math.floor(9_000_000 / dm.symbols.get('GRM').last) });
dm.paused = true;
const lv = dr.liquidationValue();
assert.ok(lv < dm.equity(dp), '청산가치는 수수료·세금만큼 작음');
dp.cash += DEADLINES[0] - lv; // 청산가치를 목표와 딱 같게
const cashBefore = dp.cash;
const res = dr.deadline();
assert.ok(res.ok && dr.idx === 1 && res.to === '주니어 매니저', '목표 딱 맞추면 통과·승진');
assert.strictEqual(dp.cash, cashBefore, '돈은 가져가지 않음');
dp.cash -= DEADLINES[1] - dr.liquidationValue() + 1; // 목표보다 1원 모자라게
const res2 = dr.deadline();
assert.ok(!res2.ok && dr.status === 'lost' && dr.idx === 1, '1원 모자라도 해고');

// 방 진행: 혼자만 입장, 3라운드마다 상환, 파산하면 종료
const sent = [];
const io = { sendTo: (pid, msg) => sent.push(msg), broadcast: (r, msg) => sent.push(msg) };
const room = new Room('SOLO', io, 'solo');
const a = room.join('혼자');
assert.throws(() => room.join('둘째'), /혼자/);
assert.strictEqual(room.settings.rounds, DEADLINES.length * 3);
let now = Date.now();
Date.now = () => now;
const advance = (ms) => { for (let t = 0; t < ms; t += 250) { now += 250; room.tick(); if (room.market && !room.market.paused && t % 1000 === 0) room.market.step(); } };
room.start(a.id);
assert.ok(room.solo, '솔로 런 생성');
const kinds = [];
for (let i = 0; i < 4000 && room.phase !== 'ended'; i++) {
  if (room.phase === 'draft') {
    const d = room.drafts.get(a.id);
    if (d && d.picked == null) { kinds.push(room.round + ':' + d.kind); room.pick(a.id, d.kind === 'relic' ? 0 : (room.round % 2 ? -1 : 0)); }
  }
  if (room.round === 3 && room.phase === 'trading') room.market.players.get(a.id).cash = 20_000_000; // 1번째 심사는 통과
  if (room.round >= 4 && room.phase === 'trading') { const mp = room.market.players.get(a.id); mp.cash = 0; mp.positions = {}; room.solo.deck = []; } // 2번째 심사에서 해고
  advance(1000);
}
assert.strictEqual(room.phase, 'ended');
assert.ok(kinds.includes('3:relic') && kinds.includes('3:card') && kinds.includes('1:card'), '상환 뒤 유물 → 카드 ' + kinds.join(','));
assert.ok(sent.some((x) => x.t === 'deadline' && x.ok && x.n === 1), '1번째 심사 통과');
const fin = sent.find((x) => x.t === 'final');
assert.ok(fin && fin.solo && fin.status === 'lost' && fin.paid === 1, '2번째 심사에서 해고 ' + JSON.stringify({ ...fin, deck: fin.deck.length }));
console.log(`OK: 솔로 커리어 모드 (카드 ${CARDS.length}종, 진행 ${kinds.join(' → ')})`);
