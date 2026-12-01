'use strict';
/* 클럭 업! — 게임 규칙 (DOM 없음: 브라우저와 Node 시뮬레이션에서 함께 씀)
 *
 *  환생 4단계 (아래 단계일수록 자주, 위 단계는 아래를 전부 초기화)
 *   1차 🔥 오버클럭        : 하드웨어·업그레이드 초기화 → CP          (CP로 클럭 GHz 상향)
 *   2차 🧩 아키텍처 변경   : + 클럭·CP·오버클럭 상점 초기화 → 설계도   (아키텍처 세대 +1)
 *   3차 💠 팹(공정 미세화) : + 아키텍처·설계도 초기화 → 웨이퍼         (공정 노드 한 단계 축소)
 *   4차 ⚛️ 양자화          : + 공정·웨이퍼 초기화 → 큐비트             (정밀도 한 단계 낮춤)
 */
(function (root) {
  // ===================== 하드웨어 =====================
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

  const GEN_UPG_NAMES = [
    ['태양광 패널', '큰 버튼 키패드', '공학용 모드'],
    ['클럭 크리스털', '어셈블리 최적화', '인터럽트 핸들러'],
    ['수학 보조 프로세서', '메모리 4MB 증설', '터보 버튼'],
    ['하이퍼스레딩', 'L3 캐시', '분기 예측 테이블'],
    ['CUDA 코어', 'GDDR 메모리', '텐서 코어'],
    ['RAID 구성', '10G 이더넷', '핫스왑 전원'],
    ['로드 밸런서', '액침 냉각', '재생에너지 계약'],
    ['인피니밴드', 'MPI 최적화', '엑사스케일 패치'],
    ['큐비트 안정화', '양자 오류 정정', '극저온 냉각기'],
    ['혼합 정밀도 학습', '분산 학습', '자기 개선 루프'],
  ];
  const GEN_UPG_TIERS = [{ need: 10, cost: 25, mult: 2 }, { need: 25, cost: 400, mult: 2 }, { need: 50, cost: 2e4, mult: 3 }];
  const UPGRADES = [];
  GENS.forEach((g, gi) => GEN_UPG_TIERS.forEach((t, ti) => UPGRADES.push({
    id: `g${gi}_${ti}`, name: GEN_UPG_NAMES[gi][ti], gen: gi, need: t.need, cost: g.base * t.cost, mult: t.mult, fx: `${g.name} 생산량 ×${t.mult}`,
  })));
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

  // ===================== 단계 이름 =====================
  const ARCHS = ['단일 사이클', '파이프라인', '슈퍼스칼라', '비순차 실행', '멀티코어', 'SIMD 벡터', '이기종 코어', 'SoC 통합', '칩렛', '뉴로모픽', '광 컴퓨팅', '양자-고전 하이브리드'];
  const archName = (i) => ARCHS[i] ?? `${ARCHS[ARCHS.length - 1]} Mk.${i - ARCHS.length + 2}`;
  const NODES = ['180nm', '130nm', '90nm', '65nm', '45nm', '32nm', '22nm', '14nm', '10nm', '7nm', '5nm', '3nm', '2nm', '1.4nm', '1nm', '7Å', '5Å', '3Å', '2Å', '1Å'];
  const nodeName = (i) => NODES[i] ?? `원자 ${i - NODES.length + 1}층`;
  const PRECS = ['FP64', 'FP32', 'TF32', 'FP16', 'BF16', 'FP8', 'INT8', 'INT4', 'INT2', '1비트'];
  const precName = (i) => PRECS[i] ?? `0.${'5'.repeat(i - PRECS.length + 1)}비트`;

  // ===================== 상점 =====================
  // 반복 구매 비용: c0 × g^l × h^(l²) — 레벨이 오를수록 증가율 자체가 커져 폭주를 막는다
  const sx = (c0, g, h) => (l) => Math.ceil(c0 * g ** l * h ** (l * l));
  // cur: 그 상점의 화폐 키, keepOnce: 1회성 부품 유지 조건
  const SHOPS = {
    oc: { cur: 'cp', unit: 'CP', items: [
      { id: 'clock', name: '클럭 배수 상향', desc: 'BIOS에서 배수를 한 칸 올립니다. 클럭은 모든 생산량에 곱해집니다.', max: Infinity, feature: true,
        cost: sx(1, 1.6, 1.01), fx: (l) => `클럭 ${fmtGHz(clockOf(l))} → ${fmtGHz(clockOf(l + 1))}` },
      { id: 'volt', name: '전압 상향', desc: '코어 전압을 조금 더 줍니다. 손가락이 뜨거워집니다.', max: 10, cost: (l) => 2 * 2 ** l, fx: (l) => `클릭 ×${2 ** l} → ×${2 ** (l + 1)}` },
      { id: 'air', name: '공랭 쿨러', desc: '타워형 쿨러를 답니다. 부품값이 덜 오릅니다.', max: 1, cost: () => 3, fx: () => '하드웨어 가격 증가율 1.15 → 1.14' },
      { id: 'script', name: '자동화 스크립트', desc: 'while(true) { buy(); }', max: 1, cost: () => 8, fx: () => '🤖 하드웨어 자동 구매 해금' },
      { id: 'water', name: '수랭 쿨러', desc: '물이 새지 않기를 기도합니다.', max: 1, cost: () => 15, fx: () => 'CP 획득 ×2' },
      { id: 'xmp', name: 'XMP 프로필', desc: '램 타이밍을 제조사 권장값으로.', max: 1, cost: () => 25, fx: () => '전체 생산 ×3' },
      { id: 'bios', name: 'BIOS 튜닝', desc: '숨겨진 메뉴를 엽니다.', max: 1, cost: () => 40, fx: () => '하드웨어 보유량 보너스 ×2 → ×3' },
      { id: 'boot', name: '빠른 부팅', desc: '오버클럭 후 바로 시작합니다.', max: 1, cost: () => 60, fx: () => '오버클럭 후 계산기 10개, MCU 5개로 시작' },
      { id: 'ln2', name: '액체 질소', desc: '영하 196도. 장갑 필수.', max: 1, cost: () => 200, fx: () => 'CP 획득 ×3' },
    ] },
    arch: { cur: 'bp', unit: '설계도', items: [
      { id: 'ipc', name: 'IPC 개선', desc: '클럭당 처리하는 명령어 수를 늘립니다. 성능 = 클럭 × IPC.', max: Infinity, feature: true,
        cost: sx(1, 3, 1.05), fx: (l) => `IPC ${fmt(2 ** l)} → ${fmt(2 ** (l + 1))} (전체 생산)` },
      { id: 'branch', name: '분기 예측기', desc: '다음에 올 명령을 미리 맞힙니다.', max: Infinity, cost: sx(2, 3, 1.05), fx: (l) => `CP 획득 ×${fmt(1.5 ** l)} → ×${fmt(1.5 ** (l + 1))}` },
      { id: 'icache', name: '명령어 캐시', desc: '자주 쓰는 설정을 기억해 둡니다.', max: 5, cost: (l) => 2 * 3 ** l, fx: (l) => `아키텍처 변경 후 클럭 배수 ${2 * l}단 → ${2 * (l + 1)}단부터 시작` },
      { id: 'microcode', name: '마이크로코드 업데이트', desc: '업그레이드를 알아서 적용합니다.', max: 1, cost: () => 2, fx: () => '🤖 업그레이드 자동 구매 해금' },
      { id: 'dvfs', name: 'DVFS', desc: '동적 전압·주파수 조절. 클럭을 알아서 올립니다.', max: 1, cost: () => 3, fx: () => '🤖 클럭 배수 자동 구매 해금' },
      { id: 'pmu', name: '전력 관리 유닛', desc: '설정한 CP가 모이면 알아서 오버클럭합니다.', max: 1, cost: () => 5, fx: () => '🤖 자동 오버클럭 해금' },
      { id: 'smt', name: '동시 멀티스레딩', desc: '코어 하나로 두 일을 합니다.', max: 1, cost: () => 15, fx: () => '이번 아키텍처의 오버클럭 1회마다 전체 생산 +10% (최대 +300%)' },
      { id: 'rename', name: '레지스터 리네이밍', desc: '부품 목록을 새 설계로 옮겨 적습니다.', max: 1, cost: () => 30, fx: () => '아키텍처 변경 후에도 오버클럭 1회성 부품 유지' },
    ] },
    fab: { cur: 'wafers', unit: '웨이퍼', items: [
      { id: 'yield', name: '수율 개선', desc: '불량 다이를 줄입니다.', max: Infinity, feature: true, cost: sx(1, 2.5, 1.05), fx: (l) => `전체 생산 ×${fmt(3 ** l)} → ×${fmt(3 ** (l + 1))}` },
      { id: 'euv', name: 'EUV 노광기', desc: '더 작은 회로를 그립니다.', max: Infinity, cost: sx(1, 2.5, 1.05), fx: (l) => `설계도 획득 ×${fmt(2 ** l)} → ×${fmt(2 ** (l + 1))}` },
      { id: 'reuse', name: '설계 자산(IP) 재사용', desc: '검증된 설계를 그대로 가져옵니다.', max: 3, cost: (l) => 3 * 3 ** l, fx: (l) => `미세화 후 아키텍처 ${archName(l)} → ${archName(l + 1)}부터 시작` },
      { id: 'eda', name: 'EDA 자동 설계', desc: '설계 툴이 알아서 아키텍처를 바꿉니다.', max: 1, cost: () => 3, fx: () => '🤖 자동 아키텍처 변경 해금' },
      { id: 'stack', name: '3D 적층', desc: '칩을 위로 쌓아 공간을 아낍니다.', max: 1, cost: () => 8, fx: () => '미세화 후에도 아키텍처 1회성 부품 유지' },
      { id: 'cowos', name: '어드밴스드 패키징', desc: '남는 웨이퍼도 패키지에 활용합니다.', max: 1, cost: () => 20, fx: () => '전체 생산 ×√(보유 웨이퍼+1)' },
    ] },
    quant: { cur: 'qubits', unit: '큐비트', items: [
      { id: 'supremacy', name: '양자 우위', desc: '고전 컴퓨터로는 못 푸는 문제를 풉니다.', max: Infinity, feature: true, cost: sx(1, 2, 1.05), fx: (l) => `전체 생산 ×${fmt(5 ** l)} → ×${fmt(5 ** (l + 1))}` },
      { id: 'distill', name: '지식 증류', desc: '큰 모델의 지식을 작은 모델로.', max: Infinity, cost: sx(1, 2.5, 1.05), fx: (l) => `웨이퍼 획득 ×${fmt(2 ** l)} → ×${fmt(2 ** (l + 1))}` },
      { id: 'sparse', name: '희소화', desc: '쓸모없는 가중치를 0으로 만듭니다.', max: Infinity, cost: sx(1, 3, 1.05), fx: (l) => `CP·설계도 획득 ×${fmt(2 ** l)} → ×${fmt(2 ** (l + 1))}` },
      { id: 'mixed', name: '혼합 정밀도', desc: '중요한 부분만 높은 정밀도로.', max: 3, cost: (l) => 2 * 3 ** l, fx: (l) => `양자화 후 공정 ${nodeName(2 * l)} → ${nodeName(2 * (l + 1))}부터 시작` },
      { id: 'automl', name: 'AutoML', desc: '모델이 알아서 공정을 줄입니다.', max: 1, cost: () => 2, fx: () => '🤖 자동 공정 미세화 해금' },
      { id: 'lora', name: 'LoRA 어댑터', desc: '작은 어댑터만 갈아 끼웁니다.', max: 1, cost: () => 6, fx: () => '양자화 후에도 팹 1회성 부품 유지' },
      { id: 'ckpt', name: '체크포인트 저장', desc: '꺼져 있어도 학습은 계속됩니다.', max: 1, cost: () => 4, fx: () => '오프라인 진행 최대 12시간 → 48시간' },
    ] },
  };
  for (const k in SHOPS) SHOPS[k].byId = Object.fromEntries(SHOPS[k].items.map((i) => [i.id, i]));

  // 자동화 목록 (해금 조건 = 상점 아이템)
  const AUTOS = [
    { key: 'gen', name: '하드웨어 자동 구매', desc: '비싼 하드웨어부터 살 수 있는 만큼 삽니다.', shop: 'oc', item: 'script' },
    { key: 'upg', name: '업그레이드 자동 구매', desc: '살 수 있는 업그레이드를 바로 삽니다.', shop: 'arch', item: 'microcode' },
    { key: 'clock', name: '클럭 배수 자동 구매', desc: 'CP가 생기면 클럭 배수를 올립니다.', shop: 'arch', item: 'dvfs' },
    { key: 'oc', name: '자동 오버클럭', desc: '획득 CP가 설정값 이상이면 오버클럭합니다.', shop: 'arch', item: 'pmu', param: 'ocAt', paramLabel: 'CP' },
    { key: 'arch', name: '자동 아키텍처 변경', desc: '조건을 채우면 바로 아키텍처를 바꿉니다.', shop: 'fab', item: 'eda' },
    { key: 'fab', name: '자동 공정 미세화', desc: '조건을 채우면 바로 공정을 줄입니다.', shop: 'quant', item: 'automl' },
  ];

  // ===================== 숫자 =====================
  const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n, d = 2) {
    if (!isFinite(n)) return '∞';
    if (n < 0) return '-' + fmt(-n, d);
    if (n < 1000) return n < 10 && n % 1 ? n.toFixed(d) : n < 100 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
    const e = Math.floor(Math.log10(n) / 3);
    if (e < SUFFIX.length) return (n / 1000 ** e).toFixed(2) + SUFFIX[e];
    return n.toExponential(2).replace('+', '');
  }
  const clockOf = (l) => 1.25 ** l;
  const fmtGHz = (g) => (g < 1000 ? `${g.toFixed(2)} GHz` : g < 1e6 ? `${(g / 1000).toFixed(2)} THz` : `${fmt(g / 1e6)} PHz`);

  // ===================== 상태 =====================
  function freshState() {
    const now = Date.now();
    return {
      v: 2,
      ops: 10, runOps: 0, totalOps: 0, clicks: 0, gens: GENS.map(() => 0), upg: {},
      cp: 0, cpArch: 0, cpTotal: 0, ocCount: 0, ocTotal: 0, oc: {},
      bp: 0, bpFab: 0, bpTotal: 0, archLevel: 0, archCount: 0, archTotal: 0, arch: {},
      wafers: 0, wafersQuant: 0, wafersTotal: 0, shrinks: 0, shrinkCount: 0, shrinkTotal: 0, fab: {},
      qubits: 0, qubitsTotal: 0, quants: 0, quant: {},
      auto: { master: true, gen: true, upg: true, clock: true, oc: false, ocAt: 10, arch: false, fab: false },
      confirm: true, buyAmt: 1,
      started: now, last: now, runStart: now,
    };
  }

  function createGame(S = freshState()) {
    const G = { get S() { return S; }, set S(v) { S = v; } };
    const lv = (shop, id) => S[shop][id] || 0;

    // ---------- 배율 ----------
    const clock = () => clockOf(lv('oc', 'clock'));
    const ipc = () => 2 ** lv('arch', 'ipc');
    const costRate = () => (lv('oc', 'air') ? 1.14 : 1.15);
    const archMult = () => 1.5 ** S.archLevel;
    const nodeMult = () => 2 ** S.shrinks;
    const precMult = () => 5 ** S.quants;
    function globalMult() {
      let m = clock() * ipc() * archMult() * nodeMult() * precMult();
      m *= 3 ** lv('fab', 'yield') * 5 ** lv('quant', 'supremacy');
      if (lv('oc', 'xmp')) m *= 3;
      if (lv('arch', 'smt')) m *= 1 + 0.1 * Math.min(30, S.ocCount);
      if (lv('fab', 'cowos')) m *= (1 + S.wafers) ** 0.5;
      for (const id in S.upg) if (UPG_BY_ID[id]?.all) m *= UPG_BY_ID[id].all;
      return m;
    }
    const milestones = (n) => (n >= 25) + (n >= 50) + (n >= 100 ? Math.floor(n / 100) : 0);
    const nextMilestone = (n) => (n < 25 ? 25 : n < 50 ? 50 : (Math.floor(n / 100) + 1) * 100);
    const prevMilestone = (n) => (n < 25 ? 0 : n < 50 ? 25 : n < 100 ? 50 : Math.floor(n / 100) * 100);
    const msMult = () => (lv('oc', 'bios') ? 3 : 2);
    function genMult(i) {
      let m = msMult() ** milestones(S.gens[i]);
      for (let t = 0; t < 3; t++) { const u = UPG_BY_ID[`g${i}_${t}`]; if (S.upg[u.id]) m *= u.mult; }
      return m;
    }
    const genRate = (i, gm = globalMult()) => GENS[i].prod * S.gens[i] * genMult(i) * gm;
    function rate() { const gm = globalMult(); let r = 0; for (let i = 0; i < GENS.length; i++) r += genRate(i, gm); return r; }
    function clickValue(r = rate()) {
      let base = 2 ** lv('oc', 'volt') * clock() * ipc() * archMult() * nodeMult() * precMult(), pct = 0;
      for (const id in S.upg) { const u = UPG_BY_ID[id]; if (u?.click) base *= u.click; if (u?.clickPct) pct += u.clickPct; }
      return base + r * pct;
    }

    // ---------- 하드웨어 ----------
    function genCost(i, n) { const r = costRate(), c0 = GENS[i].base * r ** S.gens[i]; return c0 * (r ** n - 1) / (r - 1); }
    function maxAffordable(i) {
      const r = costRate(), c0 = GENS[i].base * r ** S.gens[i];
      if (S.ops < c0) return 0;
      return Math.max(1, Math.floor(Math.log(S.ops * (r - 1) / c0 + 1) / Math.log(r)));
    }
    function buyGen(i, n) {
      if (n === -1) n = maxAffordable(i);
      if (n <= 0) return false;
      let c = genCost(i, n);
      while (n > 1 && c > S.ops) c = genCost(i, --n);  // 부동소수 오차 보정
      if (c > S.ops) return false;
      S.ops -= c; S.gens[i] += n;
      return true;
    }
    const upgUnlocked = (u) => (u.gen !== undefined ? S.gens[u.gen] >= u.need : S.runOps >= u.unlock);
    function buyUpg(id) {
      const u = UPG_BY_ID[id];
      if (S.upg[id] || !upgUnlocked(u) || S.ops < u.cost) return false;
      S.ops -= u.cost; S.upg[id] = true;
      return true;
    }
    function buyShop(shop, id) {
      const sh = SHOPS[shop], it = sh.byId[id], l = lv(shop, id);
      if (l >= it.max) return false;
      const c = it.cost(l);
      if (S[sh.cur] < c) return false;
      S[sh.cur] -= c; S[shop][id] = l + 1;
      return true;
    }

    // ---------- 환생 공식 ----------
    const OC_REQ = 3e4;
    const allGain = () => 1.5 ** S.quants;
    const cpMult = () => 1.5 ** lv('arch', 'branch') * (lv('oc', 'water') ? 2 : 1) * (lv('oc', 'ln2') ? 3 : 1) * 2 ** lv('quant', 'sparse') * allGain();
    const bpMult = () => 2 ** lv('fab', 'euv') * 2 ** lv('quant', 'sparse') * 1.2 ** S.shrinks * allGain();
    const waferMult = () => 2 ** lv('quant', 'distill') * allGain();
    const qubitMult = () => allGain();

    const cpGain = () => (S.runOps < OC_REQ ? 0 : Math.floor(2 * Math.sqrt(S.runOps / OC_REQ) * cpMult()));
    const opsForNextCP = () => OC_REQ * ((cpGain() + 1) / (2 * cpMult())) ** 2;

    const archReq = () => 4 * 2.5 ** S.archCount;                 // 필요 클럭 GHz
    const canArch = () => clock() >= archReq();
    const bpGain = () => Math.max(1, Math.floor(Math.cbrt(S.cpArch / 20) * bpMult()));

    const fabReq = () => 4 + S.shrinkCount;                           // 이번 공정에서 필요한 아키텍처 변경 횟수
    const canFab = () => S.archCount >= fabReq();
    const waferGain = () => Math.max(1, Math.floor(Math.cbrt(S.bpFab / 10) * waferMult()));

    const quantReq = () => 6 + S.quants;                          // 이번 정밀도에서 필요한 미세화 횟수
    const canQuant = () => S.shrinkCount >= quantReq();
    const qubitGain = () => Math.max(1, Math.floor(Math.cbrt(S.wafersQuant / 5) * qubitMult()));

    // ---------- 초기화 ----------
    function keepOnce(shop, cond) {
      const old = S[shop]; S[shop] = {};
      if (cond) for (const it of SHOPS[shop].items) if (it.max === 1 && old[it.id]) S[shop][it.id] = 1;
    }
    function resetRun() {
      S.ops = 10; S.runOps = 0; S.upg = {}; S.gens = GENS.map(() => 0);
      if (lv('oc', 'boot')) { S.gens[0] = 10; S.gens[1] = 5; }
      S.runStart = Date.now();
    }
    function resetOC() {
      S.cp = 0; S.cpArch = 0; S.ocCount = 0;
      keepOnce('oc', lv('arch', 'rename'));
      if (lv('arch', 'icache')) S.oc.clock = 2 * lv('arch', 'icache');
    }
    function resetArch() {
      S.bp = 0; S.bpFab = 0; S.archCount = 0;
      keepOnce('arch', lv('fab', 'stack'));
      S.archLevel = lv('fab', 'reuse');
    }
    function resetFab() {
      S.wafers = 0; S.wafersQuant = 0; S.shrinkCount = 0;
      keepOnce('fab', lv('quant', 'lora'));
      S.shrinks = 2 * lv('quant', 'mixed');
    }

    // ---------- 환생 ----------
    function overclock() {
      const g = cpGain(); if (g <= 0) return 0;
      S.cp += g; S.cpArch += g; S.cpTotal += g; S.ocCount++; S.ocTotal++;
      resetRun();
      return g;
    }
    function rearchitect() {
      if (!canArch()) return 0;
      const g = bpGain();
      S.bp += g; S.bpFab += g; S.bpTotal += g; S.archLevel++; S.archCount++; S.archTotal++;
      resetOC(); resetRun();
      return g;
    }
    function shrink() {
      if (!canFab()) return 0;
      const g = waferGain();
      S.wafers += g; S.wafersQuant += g; S.wafersTotal += g; S.shrinks++; S.shrinkCount++; S.shrinkTotal++;
      resetArch(); resetOC(); resetRun();
      return g;
    }
    function quantize() {
      if (!canQuant()) return 0;
      const g = qubitGain();
      S.qubits += g; S.qubitsTotal += g; S.quants++;
      resetFab(); resetArch(); resetOC(); resetRun();
      return g;
    }

    // ---------- 진행 ----------
    function gain(x) { S.ops += x; S.runOps += x; S.totalOps += x; }
    const autoOn = (key) => {
      const a = AUTOS.find((x) => x.key === key);
      return S.auto.master && S.auto[key] && lv(a.shop, a.item) > 0;
    };
    // dt초 진행. 자동 환생이 일어나면 그 이름을 events에 담아 돌려준다.
    function step(dt) {
      const events = [];
      gain(rate() * dt);
      if (autoOn('clock')) while (buyShop('oc', 'clock'));
      if (autoOn('gen')) for (let i = GENS.length - 1; i >= 0; i--) buyGen(i, -1);
      if (autoOn('upg')) for (const u of UPGRADES) buyUpg(u.id);
      if (autoOn('fab') && canFab()) { events.push(['fab', shrink()]); }
      else if (autoOn('arch') && canArch()) { events.push(['arch', rearchitect()]); }
      else if (autoOn('oc') && cpGain() >= Math.max(1, S.auto.ocAt)) { events.push(['oc', overclock()]); }
      return events;
    }
    const offlineCap = () => (lv('quant', 'ckpt') ? 48 : 12) * 3600;

    Object.assign(G, {
      lv, clock, ipc, costRate, archMult, nodeMult, precMult, globalMult, genMult, genRate, rate, clickValue,
      milestones, nextMilestone, prevMilestone, msMult,
      genCost, maxAffordable, buyGen, upgUnlocked, buyUpg, buyShop,
      OC_REQ, cpMult, bpMult, waferMult, cpGain, opsForNextCP, archReq, canArch, bpGain, fabReq, canFab, waferGain, quantReq, canQuant, qubitGain,
      overclock, rearchitect, shrink, quantize, gain, step, autoOn, offlineCap,
    });
    return G;
  }

  // 예전 저장(v1: 공정 미세화가 2차였음)을 불러올 때: 오버클럭까지만 살리고 나머지는 새 규칙으로 시작
  function migrate(obj) {
    const s = Object.assign(freshState(), obj);
    s.auto = Object.assign(freshState().auto, obj.auto || {});
    s.gens = GENS.map((_, i) => (obj.gens && obj.gens[i]) || 0);
    for (const k of ['oc', 'arch', 'fab', 'quant', 'upg']) if (typeof s[k] !== 'object' || !s[k]) s[k] = {};
    if (!obj.v || obj.v < 2) {
      s.fab = {}; s.wafers = 0; s.wafersTotal = 0; s.shrinks = 0;
      s.cpArch = obj.cpShrink || 0;
      delete s.cpShrink; s.v = 2;
    }
    for (const k of ['ops', 'runOps', 'totalOps', 'cp', 'bp', 'wafers', 'qubits']) if (!isFinite(s[k])) s[k] = 0;
    return s;
  }

  const api = { GENS, UPGRADES, UPG_BY_ID, SHOPS, AUTOS, ARCHS, archName, NODES, nodeName, PRECS, precName, fmt, fmtGHz, clockOf, freshState, createGame, migrate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClockLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
