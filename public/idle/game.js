'use strict';
/* 클럭 업! — 컴퓨터 하드웨어 증분 게임
 *  1차 환생: 오버클럭   — 하드웨어·업그레이드·연산을 초기화하고 CP(클럭 포인트)를 얻는다. CP로 클럭(GHz)을 올린다.
 *  2차 환생: 공정 미세화 — 클럭과 오버클럭 상점까지 초기화하고 웨이퍼를 얻는다. 공정 노드가 한 단계 줄어든다.
 */

// ===================== 데이터 =====================
const GENS = [
  { name: '계산기', icon: '🧮', desc: '사칙연산은 자신 있습니다', base: 10, prod: 0.1 },
  { name: '8비트 MCU', icon: '🔌', desc: '아두이노 한 판이면 충분하죠', base: 100, prod: 1 },
  { name: '486 PC', icon: '🖥️', desc: '터보 버튼을 누르면 빨라집니다(아마도)', base: 1.1e3, prod: 8 },
  { name: '멀티코어 CPU', icon: '🧠', desc: '코어가 많을수록 좋습니다', base: 1.2e4, prod: 47 },
  { name: '그래픽카드', icon: '🎮', desc: '게임용이라고 샀지만 연산용입니다', base: 1.3e5, prod: 260 },
  { name: '서버 랙', icon: '🗄️', desc: '동아리방 구석에서 윙윙거립니다', base: 1.4e6, prod: 1400 },
  { name: '데이터센터', icon: '🏢', desc: '전기요금 고지서는 보지 않기로 해요', base: 2e7, prod: 7800 },
  { name: '슈퍼컴퓨터', icon: '🚀', desc: 'TOP500 진입을 노립니다', base: 3.3e8, prod: 44000 },
  { name: '양자컴퓨터', icon: '⚛️', desc: '켜져 있으면서 꺼져 있습니다', base: 5.1e9, prod: 2.6e5 },
  { name: 'AI 클러스터', icon: '🤖', desc: '과제를 대신 해주진 않습니다', base: 7.5e10, prod: 1.6e6 },
];

// 하드웨어별 업그레이드 3개: 보유 10/25/50개에 열림
const GEN_UPG_NAMES = [
  ['태양광 패널', '큰 버튼 키패드', '공학용 모드'],
  ['클럭 크리스털', '어셈블리 최적화', '인터럽트 핸들러'],
  ['수학 보조 프로세서', '메모리 4MB 증설', '터보 버튼'],
  ['하이퍼스레딩', 'L3 캐시', '분기 예측기'],
  ['CUDA 코어', 'GDDR 메모리', '텐서 코어'],
  ['RAID 구성', '10G 이더넷', '핫스왑 전원'],
  ['로드 밸런서', '액침 냉각', '재생에너지 계약'],
  ['인피니밴드', 'MPI 최적화', '엑사스케일 패치'],
  ['큐비트 안정화', '양자 오류 정정', '극저온 냉각기'],
  ['혼합 정밀도', '분산 학습', '자기 개선 루프'],
];
const GEN_UPG_TIERS = [
  { need: 10, cost: 25, mult: 2 },
  { need: 25, cost: 400, mult: 2 },
  { need: 50, cost: 2e4, mult: 3 },
];

const UPGRADES = [];
GENS.forEach((g, gi) => GEN_UPG_TIERS.forEach((t, ti) => UPGRADES.push({
  id: `g${gi}_${ti}`, name: GEN_UPG_NAMES[gi][ti], gen: gi, need: t.need,
  cost: g.base * t.cost, desc: `${g.name} 생산량 ×${t.mult}`, mult: t.mult,
})));
// 클릭·전체 업그레이드: 이번 판 누적 연산(runOps) 기준으로 열림
[
  { id: 'cable', name: '케이블 정리', cost: 300, unlock: 100, desc: '선이 정리되니 마음이 편합니다', fx: '전체 생산 ×1.1', all: 1.1 },
  { id: 'kbd', name: '기계식 키보드', cost: 500, unlock: 200, desc: '청축 소리가 연산 속도를 올립니다', fx: '클릭 ×2', click: 2 },
  { id: 'mouse', name: '게이밍 마우스', cost: 1e4, unlock: 3e3, desc: 'DPI가 높을수록 좋습니다', fx: '클릭에 초당 연산의 1% 추가', clickPct: 0.01 },
  { id: 'rgb', name: 'RGB 조명', cost: 5e4, unlock: 2e4, desc: '모두가 아는 사실: RGB는 성능을 올립니다', fx: '전체 생산 ×1.25', all: 1.25 },
  { id: 'paste', name: '써멀 그리스 재도포', cost: 2e6, unlock: 5e5, desc: '쌀알 크기만큼 짜는 게 정석', fx: '전체 생산 ×1.5', all: 1.5 },
  { id: 'macro', name: '매크로 키', cost: 5e6, unlock: 1e6, desc: '반복 작업은 자동으로', fx: '클릭에 초당 연산의 3% 추가', clickPct: 0.03 },
  { id: 'nvme', name: 'NVMe SSD', cost: 1e8, unlock: 2e7, desc: '부팅이 3초면 끝납니다', fx: '전체 생산 ×2', all: 2 },
  { id: 'ddr5', name: 'DDR5 듀얼채널', cost: 1e10, unlock: 2e9, desc: '램은 두 개 꽂아야 제맛', fx: '전체 생산 ×2', all: 2 },
  { id: 'psu', name: '80+ 티타늄 파워', cost: 1e12, unlock: 2e11, desc: '파워는 아끼는 게 아닙니다', fx: '전체 생산 ×3', all: 3 },
].forEach((u) => UPGRADES.push(u));
const UPG_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

// 오버클럭 상점 (CP) — 공정 미세화 시 초기화
const OC_SHOP = [
  { id: 'clock', name: '클럭 배수 상향', desc: 'BIOS에서 배수를 한 칸 올립니다. 클럭이 모든 생산량에 곱해집니다.', max: Infinity,
    cost: (l) => Math.ceil(1.55 ** l), fx: (l) => `클럭 ${fmtGHz(clockOf(l))} → ${fmtGHz(clockOf(l + 1))}`, feature: true },
  { id: 'volt', name: '전압 상향', desc: '코어 전압을 조금 더 줍니다. 손가락이 뜨거워집니다.', max: 10,
    cost: (l) => 2 * 2 ** l, fx: (l) => `클릭 ×${2 ** l} → ×${2 ** (l + 1)}` },
  { id: 'air', name: '공랭 쿨러', desc: '타워형 쿨러를 답니다. 부품값이 덜 오릅니다.', max: 1,
    cost: () => 3, fx: () => '하드웨어 가격 증가율 1.15 → 1.14' },
  { id: 'script', name: '자동화 스크립트', desc: 'while(true) { buy(); }', max: 1,
    cost: () => 8, fx: () => '하드웨어 자동 구매 해금' },
  { id: 'water', name: '수랭 쿨러', desc: '물이 새지 않기를 기도합니다.', max: 1,
    cost: () => 15, fx: () => '오버클럭 CP 획득 ×2' },
  { id: 'xmp', name: 'XMP 프로필', desc: '램 타이밍을 제조사 권장값으로.', max: 1,
    cost: () => 25, fx: () => '전체 생산 ×3' },
  { id: 'bios', name: 'BIOS 튜닝', desc: '숨겨진 메뉴를 엽니다.', max: 1,
    cost: () => 40, fx: () => '하드웨어 보유량 보너스 ×2 → ×3' },
  { id: 'boot', name: '빠른 부팅', desc: '오버클럭 후 바로 시작합니다.', max: 1,
    cost: () => 60, fx: () => '오버클럭 후 계산기 10개, MCU 5개 보유로 시작' },
  { id: 'ln2', name: '액체 질소', desc: '영하 196도. 장갑 필수.', max: 1,
    cost: () => 200, fx: () => '오버클럭 CP 획득 ×3' },
];
const OC_BY_ID = Object.fromEntries(OC_SHOP.map((u) => [u.id, u]));

// 팹 상점 (웨이퍼) — 영구
const FAB_SHOP = [
  { id: 'yield', name: '수율 개선', desc: '불량 다이를 줄입니다.', max: Infinity,
    cost: (l) => 2 ** l, fx: (l) => `전체 생산 ×${fmt(3 ** l)} → ×${fmt(3 ** (l + 1))}` },
  { id: 'euv', name: 'EUV 노광기', desc: '더 작은 회로를 그립니다.', max: Infinity,
    cost: (l) => Math.ceil(2.5 ** l), fx: (l) => `CP 획득 ×${fmt(2 ** l)} → ×${fmt(2 ** (l + 1))}` },
  { id: 'keep', name: '클럭 유지 회로', desc: '미세화 후에도 클럭 일부가 남습니다.', max: 5,
    cost: (l) => 2 * 3 ** l, fx: (l) => `미세화 후 클럭 배수 ${2 * l}단 → ${2 * (l + 1)}단부터 시작` },
  { id: 'autoUpg', name: '업그레이드 매니저', desc: '살 수 있는 업그레이드를 알아서 삽니다.', max: 1,
    cost: () => 2, fx: () => '업그레이드 자동 구매 해금' },
  { id: 'autoOC', name: '자동 오버클럭', desc: '설정한 CP 이상이 모이면 알아서 오버클럭합니다.', max: 1,
    cost: () => 3, fx: () => '자동 오버클럭 해금' },
  { id: 'stack', name: '3D 적층', desc: '칩을 위로 쌓아 공간을 아낍니다.', max: 1,
    cost: () => 10, fx: () => '미세화해도 오버클럭 상점의 1회성 부품(쿨러 등) 유지' },
  { id: 'chiplet', name: '칩렛 설계', desc: '작은 다이 여러 개를 이어 붙입니다.', max: 1,
    cost: () => 25, fx: () => '오버클럭 횟수당 전체 생산 +5% (이번 공정 기준)' },
];
const FAB_BY_ID = Object.fromEntries(FAB_SHOP.map((u) => [u.id, u]));

const NODES = ['180nm', '130nm', '90nm', '65nm', '45nm', '32nm', '22nm', '14nm', '10nm', '7nm', '5nm', '3nm', '2nm', '1.4nm', '1nm', '7Å', '5Å', '3Å', '2Å', '1Å'];
const nodeName = (i) => NODES[i] ?? `${NODES[NODES.length - 1]}-${i - NODES.length + 1}`;

const NEWS = [
  '속보: 동아리방 에어컨 고장… 쿨링 성능 저하 우려',
  '부원 A씨 "RGB는 성능을 올린다" 주장, 반박 불가',
  '그래픽카드 가격 또 상승… 채굴 때문인지 AI 때문인지 아무도 모름',
  '오버클럭 중 블루스크린 목격담 잇따라',
  '전문가 "써멀 그리스는 쌀알 크기가 정답"… X자 파 반발',
  '동아리 회장, 서버 랙 소음 민원에 "화이트 노이즈라고 생각하라"',
  '양자컴퓨터 관측 시도, 관측하는 순간 연산 결과 바뀌어',
  'AI 클러스터, 스스로 동아리 회비 인상안 제출',
  '공정 미세화 소식에 무어의 법칙 "아직 안 죽었다"',
  '시험기간에도 꺼지지 않는 동아리방 컴퓨터, 전기세는 누가?',
  '부원 B씨, 케이블 정리 후 "성능이 체감된다" 주장',
  '486 PC 터보 버튼, 사실 누르면 느려지는 것으로 밝혀져',
];

// ===================== 상태 =====================
const SAVE_KEY = 'clockup-save-v1';
function freshState() {
  return {
    v: 1,
    ops: 10, runOps: 0, totalOps: 0, clicks: 0,
    gens: GENS.map(() => 0),
    upg: {},
    cp: 0, cpShrink: 0, cpTotal: 0, ocCount: 0, ocTotal: 0, bestRunOps: 0,
    oc: {},
    wafers: 0, wafersTotal: 0, shrinks: 0,
    fab: {},
    auto: { gen: false, upg: false, oc: false, ocAt: 10 },
    buyAmt: 1,
    started: Date.now(), last: Date.now(), runStart: Date.now(),
  };
}
let S = freshState();

const lv = (shop, id) => (shop === 'oc' ? S.oc[id] : S.fab[id]) || 0;

// ===================== 숫자 표시 =====================
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
function fmt(n, d = 2) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n, d);
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(d) : n < 100 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
  const e = Math.floor(Math.log10(n) / 3);
  if (e < SUFFIX.length) return (n / 1000 ** e).toFixed(2) + SUFFIX[e];
  return n.toExponential(2).replace('+', '');
}
const fmtInt = (n) => (n < 1e6 ? Math.floor(n).toLocaleString('ko-KR') : fmt(n));
const fmtGHz = (g) => (g < 1000 ? `${g.toFixed(2)} GHz` : `${fmt(g / 1000)} THz`);
function fmtTime(sec) {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}시간 ${m}분` : m ? `${m}분 ${s}초` : `${s}초`;
}

// ===================== 공식 =====================
const clockOf = (l) => 1.2 ** l;           // GHz
const clock = () => clockOf(lv('oc', 'clock'));
const costRate = () => (lv('oc', 'air') ? 1.14 : 1.15);
const nodeMult = () => 2 ** S.shrinks;

function milestones(n) { return (n >= 25) + (n >= 50) + (n >= 100 ? Math.floor(n / 100) : 0); }
function nextMilestone(n) { return n < 25 ? 25 : n < 50 ? 50 : (Math.floor(n / 100) + 1) * 100; }
function prevMilestone(n) { return n < 25 ? 0 : n < 50 ? 25 : n < 100 ? 50 : Math.floor(n / 100) * 100; }

function globalMult() {
  let m = clock() * nodeMult() * 3 ** lv('fab', 'yield');
  if (lv('oc', 'xmp')) m *= 3;
  if (lv('fab', 'chiplet')) m *= 1 + 0.05 * S.ocCount;
  for (const id in S.upg) if (UPG_BY_ID[id]?.all) m *= UPG_BY_ID[id].all;
  return m;
}
function genMult(i) {
  let m = (lv('oc', 'bios') ? 3 : 2) ** milestones(S.gens[i]);
  for (const t of [0, 1, 2]) { const u = UPG_BY_ID[`g${i}_${t}`]; if (S.upg[u.id]) m *= u.mult; }
  return m;
}
const genRate = (i, gm = globalMult()) => GENS[i].prod * S.gens[i] * genMult(i) * gm;
function rate() { const gm = globalMult(); let r = 0; for (let i = 0; i < GENS.length; i++) r += genRate(i, gm); return r; }

function clickValue(r = rate()) {
  let base = 1 * 2 ** lv('oc', 'volt') * clock() * nodeMult();
  let pct = 0;
  for (const id in S.upg) { const u = UPG_BY_ID[id]; if (u?.click) base *= u.click; if (u?.clickPct) pct += u.clickPct; }
  return base + r * pct;
}

function genCost(i, n) {
  const r = costRate(), c0 = GENS[i].base * r ** S.gens[i];
  return c0 * (r ** n - 1) / (r - 1);
}
function maxAffordable(i) {
  const r = costRate(), c0 = GENS[i].base * r ** S.gens[i];
  if (S.ops < c0) return 0;
  return Math.floor(Math.log(S.ops * (r - 1) / c0 + 1) / Math.log(r));
}

// 오버클럭
const OC_REQ = 1e6;
function cpMult() {
  let m = 2 ** lv('fab', 'euv') * 1.5 ** S.shrinks;
  if (lv('oc', 'water')) m *= 2;
  if (lv('oc', 'ln2')) m *= 3;
  return m;
}
function cpGain() { return S.runOps < OC_REQ ? 0 : Math.floor(Math.sqrt(S.runOps / OC_REQ) * cpMult()); }
function opsForNextCP() { const g = cpGain() + 1; return OC_REQ * (g / cpMult()) ** 2; }

// 공정 미세화
const shrinkReq = () => 10 * 1.5 ** S.shrinks;  // 필요한 클럭(GHz)
const canShrink = () => clock() >= shrinkReq();
const waferGain = () => Math.max(1, Math.floor(Math.sqrt(S.cpShrink / 100)));

// ===================== 행동 =====================
function buyGen(i, n) {
  if (n === -1) n = maxAffordable(i);
  if (n <= 0) return false;
  const c = genCost(i, n);
  if (c > S.ops) return false;
  S.ops -= c; S.gens[i] += n;
  return true;
}
function upgUnlocked(u) {
  if (u.gen !== undefined) return S.gens[u.gen] >= u.need;
  return S.runOps >= u.unlock;
}
function buyUpg(id) {
  const u = UPG_BY_ID[id];
  if (S.upg[id] || !upgUnlocked(u) || S.ops < u.cost) return false;
  S.ops -= u.cost; S.upg[id] = true;
  return true;
}
function buyShop(shop, id) {
  const item = shop === 'oc' ? OC_BY_ID[id] : FAB_BY_ID[id];
  const bag = shop === 'oc' ? S.oc : S.fab;
  const l = bag[id] || 0;
  if (l >= item.max) return false;
  const c = item.cost(l);
  if (shop === 'oc') { if (S.cp < c) return false; S.cp -= c; } else { if (S.wafers < c) return false; S.wafers -= c; }
  bag[id] = l + 1;
  if (id === 'script') S.auto.gen = true;
  if (id === 'autoUpg') S.auto.upg = true;
  return true;
}

function resetRun() {
  S.ops = 10; S.runOps = 0; S.upg = {};
  S.gens = GENS.map(() => 0);
  if (lv('oc', 'boot')) { S.gens[0] = 10; S.gens[1] = 5; }
  S.runStart = Date.now();
}
function overclock(silent) {
  const g = cpGain();
  if (g <= 0) return;
  S.cp += g; S.cpShrink += g; S.cpTotal += g; S.ocCount++; S.ocTotal++;
  S.bestRunOps = Math.max(S.bestRunOps, S.runOps);
  resetRun();
  flash('oc');
  if (!silent || S.ocTotal === 1) toast(`🔥 오버클럭 성공! CP +${fmt(g)}`, 'oc');
  if (S.ocTotal === 1) toast('오버클럭 탭에서 CP로 클럭을 올려보세요', 'oc');
  renderAll();
}
function shrink() {
  if (!canShrink()) return;
  const w = waferGain();
  if (!confirm(`공정 미세화: ${nodeName(S.shrinks)} → ${nodeName(S.shrinks + 1)}\n\n클럭(${fmtGHz(clock())}), CP, 오버클럭 상점, 하드웨어가 모두 초기화됩니다.\n웨이퍼 +${w}개를 얻고 모든 생산량이 영구히 ×2가 됩니다.\n\n진행할까요?`)) return;
  S.wafers += w; S.wafersTotal += w; S.shrinks++;
  S.cp = 0; S.cpShrink = 0; S.ocCount = 0;
  const keepOneTime = lv('fab', 'stack');
  const old = S.oc;
  S.oc = {};
  if (keepOneTime) for (const it of OC_SHOP) if (it.max === 1 && old[it.id]) S.oc[it.id] = 1;
  if (lv('fab', 'keep')) S.oc.clock = 2 * lv('fab', 'keep');
  if (!lv('oc', 'script')) S.auto.gen = false;
  resetRun();
  flash('fab');
  toast(`💠 공정 미세화! 이제 ${nodeName(S.shrinks)} 공정입니다. 웨이퍼 +${w}`, 'fab');
  if (S.shrinks === 1) toast('팹(Fab) 탭에서 웨이퍼로 영구 업그레이드를 사세요', 'fab');
  renderAll();
}

// ===================== 루프 =====================
function gain(x) { S.ops += x; S.runOps += x; S.totalOps += x; }
let lastTick = performance.now();
function tick() {
  const now = performance.now();
  const dt = Math.min(1, (now - lastTick) / 1000);
  lastTick = now;
  gain(rate() * dt);
  S.last = Date.now();

  if (S.auto.gen && lv('oc', 'script')) for (let i = GENS.length - 1; i >= 0; i--) buyGen(i, -1);
  if (S.auto.upg && lv('fab', 'autoUpg')) for (const u of UPGRADES) buyUpg(u.id);
  if (S.auto.oc && lv('fab', 'autoOC') && cpGain() >= Math.max(1, S.auto.ocAt)) overclock(true);
}

// ===================== UI =====================
const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

function toast(msg, kind = '') {
  const t = el('div', `toast ${kind}`, msg);
  $('toasts').append(t);
  setTimeout(() => t.remove(), 4000);
}
function flash(kind) { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = kind; }

// --- 하드웨어 목록 ---
const genRows = [];
function buildGens() {
  const list = $('gen-list');
  GENS.forEach((g, i) => {
    const row = el('div', 'gen');
    row.innerHTML = `<div class="gen-icon">${g.icon}</div>
      <div><div><span class="gen-name">${g.name}</span><span class="gen-own"></span></div>
      <div class="gen-desc">${g.desc}</div><div class="gen-prod"></div><div class="ms" title=""><i></i></div></div>
      <button class="buy"><span class="bl"></span><small></small></button>`;
    const btn = row.querySelector('.buy');
    btn.addEventListener('click', () => { if (buyGen(i, S.buyAmt)) renderAll(); });
    list.append(row);
    genRows.push({ row, own: row.querySelector('.gen-own'), prod: row.querySelector('.gen-prod'), ms: row.querySelector('.ms'), bar: row.querySelector('.ms > i'), btn, bl: btn.querySelector('.bl'), cost: btn.querySelector('small') });
  });
}
function renderGens() {
  const gm = globalMult(), total = rate() || 1;
  let shownLocked = false;
  GENS.forEach((g, i) => {
    const r = genRows[i];
    const visible = S.gens[i] > 0 || i === 0 || S.gens[i - 1] > 0 || S.totalOps >= g.base / 2;
    if (!visible) { if (shownLocked) { r.row.hidden = true; return; } shownLocked = true; r.row.hidden = false; r.row.classList.add('locked'); }
    else { r.row.hidden = false; r.row.classList.remove('locked'); }
    const each = g.prod * genMult(i) * gm, gr = genRate(i, gm);
    r.own.textContent = S.gens[i] ? `×${S.gens[i]}` : '';
    r.prod.innerHTML = `개당 <b>${fmt(each)}</b>/초 · 합계 <b>${fmt(gr)}</b>/초${S.gens[i] ? ` (${(gr / total * 100).toFixed(1)}%)` : ''}`;
    const nm = nextMilestone(S.gens[i]), pm = prevMilestone(S.gens[i]);
    r.bar.style.width = `${((S.gens[i] - pm) / (nm - pm)) * 100}%`;
    r.ms.title = `${nm}개 보유 시 생산량 ×${lv('oc', 'bios') ? 3 : 2}`;
    let n = S.buyAmt === -1 ? Math.max(1, maxAffordable(i)) : S.buyAmt;
    const c = genCost(i, n);
    r.bl.textContent = S.buyAmt === -1 ? `구매 ×${n}` : `구매 ×${n}`;
    r.cost.textContent = fmt(c);
    r.btn.disabled = c > S.ops;
  });
}

// --- 업그레이드 ---
let upgKey = '';
function renderUpgs() {
  const avail = UPGRADES.filter((u) => !S.upg[u.id] && upgUnlocked(u)).sort((a, b) => a.cost - b.cost);
  const key = avail.map((u) => u.id).join();
  const list = $('upg-list');
  if (key !== upgKey) {
    upgKey = key;
    list.innerHTML = '';
    for (const u of avail) {
      const b = el('button', 'card');
      b.dataset.id = u.id;
      const fx = u.fx || u.desc;
      const desc = u.gen !== undefined ? `${GENS[u.gen].icon} ${GENS[u.gen].name} ${u.need}개 달성` : u.desc;
      b.innerHTML = `<div class="t">${u.name}</div><div class="d">${desc}</div><div class="fx">${fx}</div><div class="c">${fmt(u.cost)} 연산</div>`;
      b.addEventListener('click', () => { if (buyUpg(u.id)) renderAll(); });
      list.append(b);
    }
  }
  let affordable = 0;
  for (const b of list.children) { const ok = S.ops >= UPG_BY_ID[b.dataset.id].cost; b.disabled = !ok; affordable += ok; }
  $('upg-empty').hidden = avail.length > 0;
  $('upg-badge').textContent = affordable || '';
}

// --- 상점 (오버클럭 / 팹) ---
function buildShop(shop, items, listId) {
  const list = $(listId);
  list.innerHTML = '';
  for (const it of items) {
    const b = el('button', `card${it.feature ? ' feature' : ''}`);
    b.innerHTML = `<div class="t"><span>${it.name}</span><span class="lv"></span></div><div class="d">${it.desc}</div><div class="fx"></div><div class="c"></div>`;
    b.addEventListener('click', () => { if (buyShop(shop, it.id)) renderAll(); });
    it._el = b;
    list.append(b);
  }
}
function renderShop(shop, items) {
  const have = shop === 'oc' ? S.cp : S.wafers;
  const unit = shop === 'oc' ? 'CP' : '웨이퍼';
  for (const it of items) {
    const l = lv(shop, it.id), b = it._el, maxed = l >= it.max;
    b.querySelector('.lv').textContent = it.max === 1 ? '' : it.max === Infinity ? `Lv.${l}` : `${l}/${it.max}`;
    b.querySelector('.fx').textContent = maxed ? (it.max === 1 ? it.fx(0) : '최대 레벨') : it.fx(l);
    b.querySelector('.c').textContent = maxed ? '보유 중' : `${fmt(it.cost(l))} ${unit}`;
    b.classList.toggle('bought', maxed);
    b.disabled = maxed || have < it.cost(l);
  }
}

function renderNodes() {
  const track = $('node-track');
  const upto = Math.max(S.shrinks + 4, 8);
  track.innerHTML = '';
  for (let i = 0; i <= upto; i++) {
    const s = el('span', `nd${i < S.shrinks ? ' done' : i === S.shrinks ? ' now' : ''}`, nodeName(i));
    track.append(s);
  }
  track.querySelector('.now')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function renderStats() {
  const now = Date.now();
  const rows = [
    ['현재 초당 연산', fmt(rate())], ['클릭당 연산', fmt(clickValue())],
    ['이번 판 연산', fmt(S.runOps)], ['전체 누적 연산', fmt(S.totalOps)],
    ['이번 판 시간', fmtTime((now - S.runStart) / 1000)], ['총 플레이 시간', fmtTime((now - S.started) / 1000)],
    ['클릭 수', fmtInt(S.clicks)], ['전체 배율', '×' + fmt(globalMult())],
    ['오버클럭 (이번 공정)', `${S.ocCount}회`], ['오버클럭 (전체)', `${S.ocTotal}회`],
    ['누적 CP', fmt(S.cpTotal)], ['공정 미세화', `${S.shrinks}회`],
    ['누적 웨이퍼', fmt(S.wafersTotal)], ['공정 보너스', `생산 ×${fmt(nodeMult())}, CP ×${fmt(1.5 ** S.shrinks)}`],
  ];
  $('stat-grid').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
}

function renderHeader() {
  const r = rate();
  $('ops').textContent = fmt(S.ops);
  $('ops-rate').textContent = `${fmt(r)} /초`;
  $('clock').textContent = fmtGHz(clock());
  $('cp-line').textContent = `CP ${fmt(S.cp)}`;
  $('node').textContent = nodeName(S.shrinks);
  $('wafer-line').textContent = `웨이퍼 ${fmt(S.wafers)}`;
  $('click-val').textContent = `+${fmt(clickValue(r))}`;
  $('chip').classList.toggle('hot', S.ocTotal > 0);

  // 오버클럭 카드
  const g = cpGain();
  $('oc-count').textContent = `이번 공정 ${S.ocCount}회`;
  $('btn-oc').disabled = g <= 0;
  $('btn-oc').textContent = g > 0 ? `오버클럭 (+${fmt(g)} CP)` : '오버클럭';
  $('oc-info').innerHTML = g > 0
    ? `하드웨어와 업그레이드를 초기화하고 <b>CP ${fmt(g)}</b>를 얻습니다.<br>다음 CP까지 ${fmt(Math.max(0, opsForNextCP() - S.runOps))} 연산`
    : `이번 판에 연산 <b>${fmt(OC_REQ)}</b>을 모으면 오버클럭할 수 있어요. (${fmt(S.runOps)} / ${fmt(OC_REQ)})`;

  // 미세화 카드
  const seen = S.shrinks > 0 || S.ocTotal > 0;
  $('shrink-card').hidden = !seen;
  $('tab-fab').hidden = !(S.shrinks > 0 || canShrink());
  $('shrink-count').textContent = `${S.shrinks}회`;
  $('btn-shrink').disabled = !canShrink();
  $('btn-shrink').textContent = canShrink() ? `미세화 → ${nodeName(S.shrinks + 1)} (+${waferGain()} 웨이퍼)` : '공정 미세화';
  $('shrink-info').innerHTML = canShrink()
    ? `클럭을 <b>1.00 GHz로 초기화</b>하고 ${nodeName(S.shrinks + 1)} 공정으로 넘어갑니다. 생산 영구 ×2.`
    : `클럭이 <b>${fmtGHz(shrinkReq())}</b>에 도달하면 다음 공정으로 넘어갈 수 있어요. (현재 ${fmtGHz(clock())})`;

  $('auto-gen-wrap').hidden = !lv('oc', 'script');
  $('auto-gen').checked = S.auto.gen;
  $('auto-upg-wrap').hidden = !lv('fab', 'autoUpg');
  $('auto-upg').checked = S.auto.upg;
  $('auto-oc-wrap').hidden = !lv('fab', 'autoOC');
  $('auto-oc').checked = S.auto.oc;
}

let activeTab = 'hw';
function renderAll() {
  renderHeader();
  if (activeTab === 'hw') renderGens();
  renderUpgs();
  if (activeTab === 'oc') renderShop('oc', OC_SHOP);
  if (activeTab === 'fab') renderShop('fab', FAB_SHOP);
  if (activeTab === 'etc') renderStats();
}

// ===================== 저장 =====================
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 저장 불가 환경 */ } }
function loadFrom(obj) {
  const base = freshState();
  const s = Object.assign(base, obj);
  s.auto = Object.assign(freshState().auto, obj.auto);
  s.gens = GENS.map((_, i) => (obj.gens && obj.gens[i]) || 0);
  for (const k of ['ops', 'runOps', 'totalOps', 'cp', 'cpShrink', 'cpTotal', 'wafers']) if (!isFinite(s[k])) s[k] = 0;
  S = s;
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* 무시 */ }
  if (!raw) return;
  try {
    loadFrom(JSON.parse(raw));
    const away = Math.min(12 * 3600, (Date.now() - S.last) / 1000);
    if (away > 10) {
      const earned = rate() * away;
      gain(earned);
      setTimeout(() => toast(`💤 자리를 비운 ${fmtTime(away)} 동안 연산 ${fmt(earned)}을 처리했어요`), 300);
    }
  } catch (e) { console.error('저장 데이터 불러오기 실패', e); }
}

// ===================== 이벤트 연결 =====================
function bind() {
  $('chip').addEventListener('click', (ev) => {
    const v = clickValue();
    gain(v); S.clicks++;
    const f = el('span', 'floater', `+${fmt(v)}`);
    const x = ev.clientX || (ev.target.getBoundingClientRect().left + 100), y = ev.clientY || (ev.target.getBoundingClientRect().top + 60);
    f.style.left = `${x - 20 + (Math.random() * 30 - 15)}px`; f.style.top = `${y - 20}px`;
    document.body.append(f);
    setTimeout(() => f.remove(), 900);
    renderHeader();
  });
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${t.dataset.tab}`));
    activeTab = t.dataset.tab;
    if (activeTab === 'fab') renderNodes();
    renderAll();
  }));
  document.querySelectorAll('#buy-amt button').forEach((b) => b.addEventListener('click', () => {
    S.buyAmt = Number(b.dataset.n);
    document.querySelectorAll('#buy-amt button').forEach((x) => x.classList.toggle('on', x === b));
    renderGens();
  }));
  $('btn-oc').addEventListener('click', () => overclock(false));
  $('btn-shrink').addEventListener('click', shrink);
  $('auto-gen').addEventListener('change', (e) => { S.auto.gen = e.target.checked; });
  $('auto-upg').addEventListener('change', (e) => { S.auto.upg = e.target.checked; });
  $('auto-oc').addEventListener('change', (e) => { S.auto.oc = e.target.checked; });
  $('auto-oc-at').addEventListener('change', (e) => { S.auto.ocAt = Math.max(1, Number(e.target.value) || 1); e.target.value = S.auto.ocAt; });

  $('btn-save').addEventListener('click', () => { save(); toast('💾 저장했어요'); });
  $('btn-export').addEventListener('click', () => {
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    $('save-text').value = code;
    $('save-text').select();
    try { navigator.clipboard?.writeText(code); toast('저장 코드를 복사했어요'); } catch (e) { /* 무시 */ }
  });
  $('btn-import').addEventListener('click', () => {
    const code = $('save-text').value.trim();
    if (!code) return toast('저장 코드를 붙여넣어 주세요');
    try { loadFrom(JSON.parse(decodeURIComponent(escape(atob(code))))); save(); syncControls(); renderNodes(); renderAll(); toast('불러왔어요'); }
    catch (e) { toast('저장 코드가 올바르지 않아요'); }
  });
  $('btn-reset').addEventListener('click', () => {
    if (!confirm('정말 모든 진행을 지우고 처음부터 시작할까요? 되돌릴 수 없습니다.')) return;
    S = freshState(); save(); syncControls(); renderNodes(); renderAll();
  });
  window.addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}
function syncControls() {
  document.querySelectorAll('#buy-amt button').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) === S.buyAmt));
  $('auto-oc-at').value = S.auto.ocAt;
}

function startNews() {
  let i = Math.floor(Math.random() * NEWS.length);
  const n = $('news');
  n.addEventListener('animationiteration', () => { i = (i + 1) % NEWS.length; n.textContent = NEWS[i]; });
  n.textContent = NEWS[i];
}

// ===================== 시작 =====================
buildGens();
buildShop('oc', OC_SHOP, 'oc-list');
buildShop('fab', FAB_SHOP, 'fab-list');
load();
bind();
syncControls();
startNews();
renderAll();
setInterval(tick, 50);
setInterval(renderAll, 100);
setInterval(save, 10000);

// 콘솔 디버그용
window.ClockUp = { get state() { return S; }, rate, cpGain, overclock, shrink, save };
