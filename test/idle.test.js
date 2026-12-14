'use strict';
// 클럭 업! 규칙 테스트: 환생 5단계의 초기화 범위, 자동화 켜기/끄기, 밸런스 하한선
const assert = require('assert');
const L = require('../public/idle/logic.js');

// ---- 1차: 오버클럭은 하드웨어만 초기화 ----
let G = L.createGame();
G.S.runOps = 4e6; G.S.ops = 1e5; G.S.gens[0] = 30; G.S.upg.cable = true; G.S.rev[0] = 2;
const cp = G.overclock();
assert.ok(cp > 0, '오버클럭하면 CP를 얻는다');
assert.strictEqual(G.S.gens[0], 0); assert.deepStrictEqual(G.S.upg, {}); assert.strictEqual(G.S.rev[0], 0); assert.strictEqual(G.S.cp, cp);

// ---- 2차: 아키텍처 변경은 클럭(오버클럭 상점)까지 초기화 ----
G.S.cp = 1e6;
while (!G.canArch()) assert.ok(G.buyShop('oc', 'clock'));
G.buyShop('oc', 'air');
const bp = G.rearchitect();
assert.ok(bp >= 1);
assert.strictEqual(G.clock(), 1, '아키텍처를 바꾸면 클럭이 1.00GHz로 돌아간다');
assert.strictEqual(G.S.cp, 0); assert.strictEqual(G.lv('oc', 'air'), 0);
assert.strictEqual(G.S.archLevel, 1); assert.strictEqual(G.S.bp, bp);

// 레지스터 리네이밍이 있으면 1회성 부품은 남고 클럭 배수는 초기화
G.S.arch.rename = 1; G.S.arch.icache = 2; G.S.oc = { clock: 30, air: 1, volt: 3 };
G.S.oc.clock = 60;
G.rearchitect();
assert.strictEqual(G.lv('oc', 'air'), 1); assert.strictEqual(G.lv('oc', 'volt'), 0); assert.strictEqual(G.lv('oc', 'clock'), 4);

// ---- 3차: 팹은 아키텍처까지 초기화 ----
G.S.archCount = G.fabReq();
const w = G.shrink();
assert.ok(w >= 1);
assert.strictEqual(G.S.archLevel, 0); assert.strictEqual(G.S.bp, 0); assert.deepStrictEqual(G.S.arch, {});
assert.strictEqual(G.S.shrinks, 1); assert.strictEqual(G.S.wafers, w);

// ---- 4차: 양자화는 공정까지 초기화 ----
G.S.shrinkCount = G.quantReq(); G.S.fab.yield = 3;
const q = G.quantize();
assert.ok(q >= 1);
assert.strictEqual(G.S.shrinks, 0); assert.strictEqual(G.S.wafers, 0); assert.deepStrictEqual(G.S.fab, {});
assert.strictEqual(G.S.quants, 1); assert.strictEqual(G.S.qubits, q);
assert.ok(G.precMult() > 1);

// ---- 5차: 특이점은 정밀도까지 초기화, 자동화 해금(🤖)은 남는다 ----
G.S.quantCount = G.singReq(); G.S.quant.automl = 1; G.S.quant.lora = 1; G.S.fab.eda = 1; G.S.quant.supremacy = 4;
const syn = G.singularity();
assert.ok(syn >= 1);
assert.strictEqual(G.S.quants, 0); assert.strictEqual(G.S.qubits, 0); assert.strictEqual(G.S.sings, 1); assert.strictEqual(G.S.syn, syn);
assert.strictEqual(G.lv('quant', 'automl'), 1, '자동화 해금은 특이점 후에도 남는다');
assert.strictEqual(G.lv('fab', 'eda'), 1, '자동화 해금은 아래 단계 초기화에도 남는다');
assert.strictEqual(G.lv('quant', 'lora'), 0); assert.strictEqual(G.lv('quant', 'supremacy'), 0);
assert.strictEqual(G.singMult(), 10);

// ---- 업적: 보너스끼리는 더하고, 최종 생산에 곱한다. 환생해도 남는다 ----
G = L.createGame();
G.S.gens[0] = 1;
const base = G.globalRev();
const got = G.checkAch().map((a) => a.id);
assert.deepStrictEqual(got, ['own1_0']);
assert.ok(Math.abs(G.globalRev() / base - 1.05) < 1e-9, '업적 하나 → ×1.05');
G.S.gens[1] = 1; G.checkAch();
assert.ok(Math.abs(G.achMult() - 1.1) < 1e-9, '업적 둘 → 곱이 아니라 합: ×1.10');
G.S.runOps = 4e6; G.overclock();
assert.strictEqual(Object.keys(G.S.ach).length, 2, '업적은 환생해도 남는다');
assert.ok(L.ACHS.length >= 80, '업적이 충분히 많다');

// ---- 자동화: 해금 전에는 안 돌고, 켜고 끌 수 있고, 전체 스위치가 우선 ----
G = L.createGame();
G.S.ops = 1e4;
G.step(0);
assert.strictEqual(G.S.gens[0], 0, '해금 전에는 자동 구매하지 않는다');
G.S.oc.script = 1;
G.S.auto.gen = false; G.step(0);
assert.strictEqual(G.S.gens[0], 0, '꺼 두면 자동 구매하지 않는다');
G.S.auto.gen = true; G.S.auto.master = false; G.step(0);
assert.strictEqual(G.S.gens[0], 0, '전체 스위치가 꺼지면 멈춘다');
G.S.auto.master = true; G.step(0);
assert.ok(G.S.gens[0] > 0, '켜면 자동 구매한다');

G.S.arch.pmu = 1; G.S.auto.oc = true; G.S.auto.ocAt = 5; G.S.runOps = G.OC_REQ * 4; // 획득 CP 4
assert.strictEqual(G.step(0).length, 0, '설정값 미만이면 자동 오버클럭하지 않는다');
G.S.runOps = G.OC_REQ * 9;                                                     // 획득 CP 6
assert.deepStrictEqual(G.step(0).map((e) => e[0]).filter((k) => k !== 'ach'), ['oc']);

// ---- 주기 입금: 막대가 다 차야 들어오고, 💰는 양을 ⚡는 주기를 바꾼다 ----
G = L.createGame();
G.S.ops = 100; assert.ok(G.buyGen(1, 1));      // MCU: 2초마다
const before = G.S.ops;
G.step(1.5); assert.strictEqual(G.S.ops, before, '주기가 끝나기 전에는 입금이 없다');
G.step(0.6); const one = G.S.ops - before; assert.ok(one > 0, '주기가 끝나면 한 번에 들어온다');
G.S.ops = 1e9;
const ct0 = G.cycleTime(1, G.globalSpd()), pay0 = G.payout(1, G.globalRev());
assert.ok(G.buyGenUpg(1, 'spd')); assert.ok(Math.abs(G.cycleTime(1, G.globalSpd()) - ct0 / 2) < 1e-9, '⚡ 속도는 주기를 반으로');
assert.strictEqual(G.payout(1, G.globalRev()), pay0, '⚡ 속도는 입금액을 바꾸지 않는다');
assert.ok(G.buyGenUpg(1, 'rev')); assert.strictEqual(G.payout(1, G.globalRev()), pay0 * 2, '💰 수익은 입금액을 두 배로');
assert.ok(!G.buyGenUpg(5, 'rev'), '없는 하드웨어의 업그레이드는 못 산다');
const r0 = G.rate(); let paid = 0; G.onPayout = (i, a) => { paid += a; };
for (let k = 0; k < 200; k++) G.step(0.05);
assert.ok(Math.abs(paid / 10 - r0) / r0 < 0.15, '평균 입금은 초당 생산과 맞는다');

// ---- 예전 저장 불러오기 ----
const old = L.migrate({ ops: 5, gens: [3], cp: 7, oc: { clock: 4 }, shrinks: 2, wafers: 9, fab: { yield: 1 }, cpShrink: 50 });
assert.strictEqual(old.v, 4); assert.deepStrictEqual(old.ach, {}); assert.deepStrictEqual(old.rev, L.GENS.map(() => 0)); assert.strictEqual(old.cp, 7); assert.strictEqual(old.shrinks, 0); assert.strictEqual(old.wafers, 0); assert.strictEqual(old.cpArch, 50);

// ---- 산업혁명: n차는 n단계 화폐를 크게 주고, 3분 동안 수익 ×10 ----
G = L.createGame();
G.rng = () => 0;   // 반드시 일어나고, 가장 높은 단계를 고른다
const base0 = G.globalRev();
let ev = G.step(1).find((e) => e[0] === 'revo');
assert.ok(ev && ev[1].tier === 1 && G.S.cp >= 20, '1차 산업혁명은 CP를 준다');
assert.strictEqual(G.revoMult(), 10); assert.ok(G.globalRev() > base0 * 9);
G.rng = () => 0.99; G.step(G.REVO_SECS); assert.strictEqual(G.revoMult(), 1, '3분 뒤 끝난다');
G.S.archTotal = 1; G.S.shrinkTotal = 1; G.S.quantTotal = 1;
assert.strictEqual(G.revolution(2).unit, '설계도'); assert.ok(G.S.bp >= 5);
assert.strictEqual(G.revolution(4).unit, '큐비트'); assert.ok(G.S.qubits >= 2);
G.rng = () => 0; assert.strictEqual(G.revolution().tier, 4, '열린 단계 중 가장 높은 것');
// 평균 1시간에 한 번
G = L.createGame(); let n = 0; const H = 2000;
for (let k = 0; k < H * 3600; k += 10) if (Math.random() < 10 * G.REVO_RATE) n++;
assert.ok(n > H * 0.9 && n < H * 1.1, `산업혁명 빈도: ${n}/${H}시간`);

// ---- 밸런스 하한선: 성실한 봇이 12시간 안에 4단계를 모두 처음 밟는다 ----
G = L.createGame();
G.rng = () => 1;   // 밸런스 하한선은 운 없이 잰다
const first = {};
let runT = 0;
const buyAll = () => {
  for (let i = L.GENS.length - 1; i >= 0; i--) G.buyGen(i, -1);
  while (G.buyCheapestUpg());
  for (const shop of ['sing', 'quant', 'fab', 'arch', 'oc']) for (;;) {
    const its = L.SHOPS[shop].items.filter((it) => G.lv(shop, it.id) < it.max).sort((a, b) => a.cost(G.lv(shop, a.id)) - b.cost(G.lv(shop, b.id)));
    if (!its.length || !G.buyShop(shop, its[0].id)) break;
  }
};
for (let t = 1; t <= 12 * 3600 && !first.sing; t++, runT++) {
  G.step(1); buyAll();
  const s = G.S, mark = (k) => { first[k] ??= t; runT = 0; };
  if (G.canSing()) { G.singularity(); mark('sing'); }
  else if (G.canQuant()) { G.quantize(); mark('quant'); }
  else if (G.canFab()) { G.shrink(); mark('fab'); }
  else if (G.canArch()) { G.rearchitect(); mark('arch'); }
  else { const g = G.cpGain(); if (g >= 1 && ((runT >= 20 && g >= Math.max(1, s.cpArch * 0.3)) || runT >= 600)) { G.overclock(); mark('oc'); } }
  assert.ok(isFinite(s.ops) && isFinite(G.rate()), '숫자가 무한대가 되면 안 된다');
}
const h = (k) => (first[k] / 3600).toFixed(1) + 'h';
assert.ok(first.oc < 40 * 60, `첫 오버클럭이 너무 늦다: ${h('oc')}`);
assert.ok(first.arch > first.oc && first.fab > first.arch && first.quant > first.fab && first.sing > first.quant, '환생 순서');
assert.ok(first.arch > 30 * 60, `첫 아키텍처 변경이 너무 빠르다: ${h('arch')}`);
assert.ok(first.sing, '12시간 안에 특이점에 도달해야 한다');
console.log(`OK: 환생 5단계·업적 초기화·자동화 스위치·저장 이전 확인. 첫 도달 — 오버클럭 ${h('oc')}, 아키텍처 ${h('arch')}, 팹 ${h('fab')}, 양자화 ${h('quant')}, 특이점 ${h('sing')}`);
