'use strict';
/* 클럭 업! — 게임 규칙 (DOM 없음: 브라우저와 Node 시뮬레이션에서 함께 씀)
 *
 *  환생 4단계 (아래 단계일수록 자주, 위 단계는 아래를 전부 초기화)
 *   1차 오버클럭        : 하드웨어·업그레이드 초기화 → CP          (CP로 클럭 GHz 상향)
 *   2차 아키텍처 변경   : + 클럭·CP·오버클럭 상점 초기화 → 설계도   (아키텍처 세대 +1)
 *   3차 팹(공정 미세화) : + 아키텍처·설계도 초기화 → 웨이퍼         (공정 노드 한 단계 축소)
 *   4차 양자화          : + 공정·웨이퍼 초기화 → 큐비트             (정밀도 한 단계 낮춤)
 */
(function (root) {
  // ===================== 하드웨어 =====================
  const GENS = [
    { name: '계산기', icon: 'calc', desc: '사칙연산은 자신 있습니다', base: 10, prod: 1, t: 1 },
    { name: '8비트 MCU', icon: 'mcu', desc: '아두이노 한 판이면 충분하죠', base: 100, prod: 3, t: 2 },
    { name: '486 PC', icon: 'pc', desc: '터보 버튼을 누르면 빨라집니다(아마도)', base: 1.1e3, prod: 20, t: 3 },
    { name: '멀티코어 CPU', icon: 'cpu', desc: '코어가 많을수록 좋습니다', base: 1.2e4, prod: 100, t: 4 },
    { name: '그래픽카드', icon: 'gpu', desc: '게임용이라고 샀지만 연산용입니다', base: 1.3e5, prod: 500, t: 6 },
    { name: '서버 랙', icon: 'server', desc: '동아리방 구석에서 윙윙거립니다', base: 1.4e6, prod: 2500, t: 8 },
    { name: '데이터센터', icon: 'dc', desc: '전기요금 고지서는 보지 않기로 해요', base: 2e7, prod: 13000, t: 12 },
    { name: '슈퍼컴퓨터', icon: 'super', desc: 'TOP500 진입을 노립니다', base: 3.3e8, prod: 7e4, t: 16 },
    { name: '양자컴퓨터', icon: 'atom', desc: '켜져 있으면서 꺼져 있습니다', base: 5.1e9, prod: 4e5, t: 24 },
    { name: 'AI 클러스터', icon: 'ai', desc: '과제를 대신 해주진 않습니다', base: 7.5e10, prod: 2.4e6, t: 32 },
  ];
  // 하드웨어별 반복 업그레이드: 수익(한 번에 들어오는 양 ×2) / 속도(주기 ÷2)
  // 비용이 c0 × g^l × 1.3^(l²)로 커져서 한 판 안에서 끝없이 오르지 않는다
  const REV_COST = (i, l) => GENS[i].base * 20 * 8 ** l * 1.3 ** (l * l);
  const SPD_COST = (i, l) => GENS[i].base * 10 * 10 ** l * 1.3 ** (l * l);

  // 전체 업그레이드: kind = rev(수익) / spd(속도)
  const UPGRADES = [];
  [
    { id: 'cable', kind: 'spd', name: '케이블 정리', cost: 100, unlock: 50, desc: '선이 정리되니 공기가 잘 통합니다', mult: 1.1 },
    { id: 'rgb', kind: 'rev', name: 'RGB 조명', cost: 500, unlock: 200, desc: '모두가 아는 사실: RGB는 성능을 올립니다', mult: 1.25 },
    { id: 'fan', kind: 'spd', name: '케이스 팬 추가', cost: 5e3, unlock: 2e3, desc: '앞에서 넣고 뒤로 뺍니다', mult: 1.25 },
    { id: 'ram', kind: 'rev', name: '램 증설', cost: 5e4, unlock: 2e4, desc: '크롬 탭을 더 열 수 있습니다', mult: 1.5 },
    { id: 'paste', kind: 'spd', name: '써멀 그리스 재도포', cost: 2e6, unlock: 5e5, desc: '쌀알 크기만큼 짜는 게 정석', mult: 1.5 },
    { id: 'os', kind: 'rev', name: 'OS 클린 설치', cost: 2e7, unlock: 5e6, desc: '쌓인 프로그램을 싹 밀었습니다', mult: 2 },
    { id: 'nvme', kind: 'spd', name: 'NVMe SSD', cost: 1e8, unlock: 2e7, desc: '부팅이 3초면 끝납니다', mult: 2 },
    { id: 'ddr5', kind: 'rev', name: 'DDR5 듀얼채널', cost: 1e10, unlock: 2e9, desc: '램은 두 개 꽂아야 제맛', mult: 2 },
    { id: 'aio', kind: 'spd', name: '360mm 수랭 쿨러', cost: 1e11, unlock: 2e10, desc: '라디에이터가 케이스에 겨우 들어갑니다', mult: 2 },
    { id: 'psu', kind: 'rev', name: '80+ 티타늄 파워', cost: 1e12, unlock: 2e11, desc: '파워는 아끼는 게 아닙니다', mult: 3 },
  ].forEach((u) => UPGRADES.push(u));
  UPGRADES.forEach((u) => { u.fx = `${u.kind === 'rev' ? '전체 수익' : '전체 속도'} ×${u.mult}`; });
  const UPG_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

  // ===================== 단계 이름 =====================
  const ARCHS = ['단일 사이클', '파이프라인', '슈퍼스칼라', '비순차 실행', '멀티코어', 'SIMD 벡터', '이기종 코어', 'SoC 통합', '칩렛', '뉴로모픽', '광 컴퓨팅', '양자-고전 하이브리드'];
  const archName = (i) => ARCHS[i] ?? `${ARCHS[ARCHS.length - 1]} Mk.${i - ARCHS.length + 2}`;
  const NODES = ['180nm', '130nm', '90nm', '65nm', '45nm', '32nm', '22nm', '14nm', '10nm', '7nm', '5nm', '3nm', '2nm', '1.4nm', '1nm', '7Å', '5Å', '3Å', '2Å', '1Å'];
  const nodeName = (i) => NODES[i] ?? `원자 ${i - NODES.length + 1}층`;
  const PRECS = ['FP64', 'FP32', 'TF32', 'FP16', 'BF16', 'FP8', 'INT8', 'INT4', 'INT2', '1.58비트', '1비트'];
  const precName = (i) => PRECS[i] ?? `1비트 Mk.${i - PRECS.length + 2}`;
  const SINGS = ['인간 수준', 'AGI', 'ASI', '행성 규모 지능', '항성 규모 지능', '은하 규모 지능', '우주 규모 지능'];
  const singName = (i) => SINGS[i] ?? `다중우주 ${i - SINGS.length + 1}`;

  // ===================== 상점 =====================
  // 반복 구매 비용: c0 × g^l × h^(l²) — 레벨이 오를수록 증가율 자체가 커져 폭주를 막는다
  const sx = (c0, g, h) => (l) => Math.ceil(c0 * g ** l * h ** (l * l));
  // cur: 그 상점의 화폐 키, keepOnce: 1회성 부품 유지 조건
  const SHOPS = {
    oc: { cur: 'cp', unit: 'CP', items: [
      { id: 'clock', name: '클럭 배수 상향', desc: 'BIOS에서 배수를 한 칸 올립니다. 클럭이 오르면 모든 하드웨어가 빨라집니다.', max: Infinity, feature: true,
        cost: sx(1, 1.6, 1.01), fx: (l) => `클럭 ${fmtGHz(clockOf(l))} → ${fmtGHz(clockOf(l + 1))} (전체 속도)` },
      { id: 'volt', name: '전압 상향', desc: '코어 전압을 조금 더 줍니다. 온도계가 무섭습니다.', max: 5, cost: (l) => 4 * 3 ** l, fx: (l) => `전체 속도 ×${fmt(1.2 ** l)} → ×${fmt(1.2 ** (l + 1))}` },
      { id: 'air', name: '공랭 쿨러', desc: '타워형 쿨러를 답니다. 부품값이 덜 오릅니다.', max: 1, cost: () => 3, fx: () => '하드웨어 가격 증가율 1.15 → 1.14' },
      { id: 'script', name: '자동화 스크립트', desc: 'while(true) { buy(); }', max: 1, cost: () => 8, fx: () => '하드웨어 자동 구매 해금' },
      { id: 'water', name: '수랭 쿨러', desc: '물이 새지 않기를 기도합니다.', max: 1, cost: () => 15, fx: () => 'CP 획득 ×2' },
      { id: 'xmp', name: 'XMP 프로필', desc: '램 타이밍을 제조사 권장값으로.', max: 1, cost: () => 25, fx: () => '전체 생산 ×3' },
      { id: 'bios', name: 'BIOS 튜닝', desc: '숨겨진 메뉴를 엽니다.', max: 1, cost: () => 40, fx: () => '보유량 보너스(속도) ×2 → ×3' },
      { id: 'boot', name: '빠른 부팅', desc: '오버클럭 후 바로 시작합니다.', max: 1, cost: () => 60, fx: () => '오버클럭 후 계산기 10개, MCU 5개로 시작' },
      { id: 'ln2', name: '액체 질소', desc: '영하 196도. 장갑 필수.', max: 1, cost: () => 200, fx: () => 'CP 획득 ×3' },
    ] },
    arch: { cur: 'bp', unit: '설계도', items: [
      { id: 'ipc', name: 'IPC 개선', desc: '클럭당 처리하는 명령어 수를 늘립니다. 성능 = 클럭 × IPC.', max: Infinity, feature: true,
        cost: sx(1, 3, 1.05), fx: (l) => `IPC ${fmt(2 ** l)} → ${fmt(2 ** (l + 1))} (전체 수익)` },
      { id: 'branch', name: '분기 예측기', desc: '다음에 올 명령을 미리 맞힙니다.', max: Infinity, cost: sx(2, 3, 1.05), fx: (l) => `CP 획득 ×${fmt(1.5 ** l)} → ×${fmt(1.5 ** (l + 1))}` },
      { id: 'icache', name: '명령어 캐시', desc: '자주 쓰는 설정을 기억해 둡니다.', max: 5, cost: (l) => 2 * 3 ** l, fx: (l) => `아키텍처 변경 후 클럭 배수 ${2 * l}단 → ${2 * (l + 1)}단부터 시작` },
      { id: 'microcode', name: '마이크로코드 업데이트', desc: '업그레이드를 알아서 적용합니다.', max: 1, cost: () => 2, fx: () => '업그레이드 자동 구매 해금' },
      { id: 'dvfs', name: 'DVFS', desc: '동적 전압·주파수 조절. 클럭을 알아서 올립니다.', max: 1, cost: () => 3, fx: () => '클럭 배수 자동 구매 해금' },
      { id: 'pmu', name: '전력 관리 유닛', desc: '설정한 CP가 모이면 알아서 오버클럭합니다.', max: 1, cost: () => 5, fx: () => '자동 오버클럭 해금' },
      { id: 'smt', name: '동시 멀티스레딩', desc: '코어 하나로 두 일을 합니다.', max: 1, cost: () => 15, fx: () => '이번 아키텍처의 오버클럭 1회마다 전체 생산 +10% (최대 +300%)' },
      { id: 'rename', name: '레지스터 리네이밍', desc: '부품 목록을 새 설계로 옮겨 적습니다.', max: 1, cost: () => 30, fx: () => '아키텍처 변경 후에도 오버클럭 1회성 부품 유지' },
    ] },
    fab: { cur: 'wafers', unit: '웨이퍼', items: [
      { id: 'yield', name: '수율 개선', desc: '불량 다이를 줄입니다.', max: Infinity, feature: true, cost: sx(1, 2.5, 1.05), fx: (l) => `전체 생산 ×${fmt(3 ** l)} → ×${fmt(3 ** (l + 1))}` },
      { id: 'euv', name: 'EUV 노광기', desc: '더 작은 회로를 그립니다.', max: Infinity, cost: sx(1, 2.5, 1.05), fx: (l) => `설계도 획득 ×${fmt(2 ** l)} → ×${fmt(2 ** (l + 1))}` },
      { id: 'reuse', name: '설계 자산(IP) 재사용', desc: '검증된 설계를 그대로 가져옵니다.', max: 3, cost: (l) => 3 * 3 ** l, fx: (l) => `미세화 후 아키텍처 ${archName(l)} → ${archName(l + 1)}부터 시작` },
      { id: 'eda', name: 'EDA 자동 설계', desc: '설계 툴이 알아서 아키텍처를 바꿉니다.', max: 1, cost: () => 3, fx: () => '자동 아키텍처 변경 해금' },
      { id: 'stack', name: '3D 적층', desc: '칩을 위로 쌓아 공간을 아낍니다.', max: 1, cost: () => 8, fx: () => '미세화 후에도 아키텍처 1회성 부품 유지' },
      { id: 'cowos', name: '어드밴스드 패키징', desc: '남는 웨이퍼도 패키지에 활용합니다.', max: 1, cost: () => 20, fx: () => '전체 생산 ×√(보유 웨이퍼+1)' },
    ] },
    quant: { cur: 'qubits', unit: '큐비트', items: [
      { id: 'supremacy', name: '양자 우위', desc: '고전 컴퓨터로는 못 푸는 문제를 풉니다.', max: Infinity, feature: true, cost: sx(1, 3, 1.15), fx: (l) => `전체 수익 ×${fmt(3 ** l)} → ×${fmt(3 ** (l + 1))}` },
      { id: 'distill', name: '지식 증류', desc: '큰 모델의 지식을 작은 모델로.', max: Infinity, cost: sx(1, 3, 1.15), fx: (l) => `웨이퍼 획득 ×${fmt(1.6 ** l)} → ×${fmt(1.6 ** (l + 1))}` },
      { id: 'sparse', name: '희소화', desc: '쓸모없는 가중치를 0으로 만듭니다.', max: Infinity, cost: sx(2, 4, 1.15), fx: (l) => `CP·설계도 획득 ×${fmt(1.6 ** l)} → ×${fmt(1.6 ** (l + 1))}` },
      { id: 'mixed', name: '혼합 정밀도', desc: '중요한 부분만 높은 정밀도로.', max: 3, cost: (l) => 2 * 3 ** l, fx: (l) => `양자화 후 공정 ${nodeName(2 * l)} → ${nodeName(2 * (l + 1))}부터 시작` },
      { id: 'automl', name: 'AutoML', desc: '모델이 알아서 공정을 줄입니다.', max: 1, cost: () => 2, fx: () => '자동 공정 미세화 해금' },
      { id: 'lora', name: 'LoRA 어댑터', desc: '작은 어댑터만 갈아 끼웁니다.', max: 1, cost: () => 6, fx: () => '양자화 후에도 팹 1회성 부품 유지' },
      { id: 'ckpt', name: '체크포인트 저장', desc: '꺼져 있어도 학습은 계속됩니다.', max: 1, cost: () => 4, fx: () => '오프라인 진행 최대 12시간 → 48시간' },
    ] },
    sing: { cur: 'syn', unit: '시냅스', items: [
      { id: 'accel', name: '시간 가속', desc: '생각하는 속도가 물리 법칙을 앞지릅니다.', max: Infinity, feature: true, cost: sx(1, 3, 1.1), fx: (l) => `전체 속도 ×${fmt(4 ** l)} → ×${fmt(4 ** (l + 1))}` },
      { id: 'self', name: '자기 개선', desc: '스스로 더 나은 자신을 설계합니다.', max: Infinity, cost: sx(1, 3, 1.1), fx: (l) => `큐비트 획득 ×${fmt(2 ** l)} → ×${fmt(2 ** (l + 1))}` },
      { id: 'amplify', name: '업적 증폭', desc: '지난 기록을 다시 학습합니다.', max: 5, cost: (l) => 2 * 3 ** l, fx: (l) => `업적 보너스 ×${(1 + 0.5 * l).toFixed(1)} → ×${(1 + 0.5 * (l + 1)).toFixed(1)}` },
      { id: 'recur', name: '재귀 학습', desc: '배운 정밀도부터 다시 시작합니다.', max: 3, cost: (l) => 2 * 3 ** l, fx: (l) => `특이점 후 정밀도 ${precName(2 * l)} → ${precName(2 * (l + 1))}부터 시작` },
      { id: 'research', name: '자율 연구', desc: '사람 없이도 양자화를 진행합니다.', max: 1, cost: () => 1, fx: () => '자동 양자화 해금' },
      { id: 'memory', name: '장기 기억', desc: '중요한 부품은 잊지 않습니다.', max: 1, cost: () => 3, fx: () => '특이점 후에도 양자화 1회성 부품 유지' },
      { id: 'genesis', name: '창세기', desc: '처음부터 넉넉하게 시작합니다.', max: 1, cost: () => 2, fx: () => '모든 초기화 후 연산 1M과 계산기·MCU 25대로 시작' },
    ] },
  };
  for (const k in SHOPS) {
    SHOPS[k].byId = Object.fromEntries(SHOPS[k].items.map((i) => [i.id, i]));
  }

  // 자동화 목록 (해금 조건 = 상점 아이템)
  const AUTOS = [
    { key: 'gen', name: '하드웨어 자동 구매', desc: '비싼 하드웨어부터 살 수 있는 만큼 삽니다.', shop: 'oc', item: 'script' },
    { key: 'upg', name: '업그레이드 자동 구매', desc: '전체 업그레이드와 하드웨어별 수익·속도를 싼 것부터 삽니다.', shop: 'arch', item: 'microcode' },
    { key: 'clock', name: '클럭 배수 자동 구매', desc: 'CP가 생기면 클럭 배수를 올립니다.', shop: 'arch', item: 'dvfs' },
    { key: 'oc', name: '자동 오버클럭', desc: '획득 CP가 설정값 이상이면 오버클럭합니다.', shop: 'arch', item: 'pmu', param: 'ocAt', paramLabel: 'CP' },
    { key: 'arch', name: '자동 아키텍처 변경', desc: '조건을 채우면 바로 아키텍처를 바꿉니다.', shop: 'fab', item: 'eda' },
    { key: 'fab', name: '자동 공정 미세화', desc: '조건을 채우면 바로 공정을 줄입니다.', shop: 'quant', item: 'automl' },
    { key: 'quant', name: '자동 양자화', desc: '조건을 채우면 바로 양자화합니다.', shop: 'sing', item: 'research' },
  ];
  for (const a of AUTOS) SHOPS[a.shop].byId[a.item].auto = true; // 자동화 해금은 어떤 초기화에도 남는다

  // ===================== 업적 =====================
  // 업적마다 연산 보너스(%)가 있고, 업적끼리는 더한다. 합계가 최종 생산에 곱해진다: ×(1 + 합계)
  const ACHS = [];
  const ach = (id, icon, name, desc, bonus, check) => ACHS.push({ id, icon, name, desc, bonus, check });
  const E = (n) => `1e${n}`;
  GENS.forEach((g, i) => ach(`own1_${i}`, g.icon, `${g.name} 가동`, `${g.name}을(를) 처음 산다`, 0.05, (S) => S.gens[i] >= 1));
  GENS.forEach((g, i) => ach(`own100_${i}`, g.icon, `${g.name} 100대`, `한 판에 ${g.name} 100대`, 0.05, (S) => S.gens[i] >= 100));
  ach('own200_9', 'ai', 'AI 데이터센터', '한 판에 AI 클러스터 200대', 0.1, (S) => S.gens[9] >= 200);
  ach('all300', 'factory', '하드웨어 박물관', '모든 하드웨어를 한 판에 300대씩', 0.25, (S) => S.gens.every((n) => n >= 300));
  [[3, '천 단위'], [6, '메가'], [9, '기가'], [12, '테라'], [15, '페타'], [18, '엑사'], [21, '제타'], [24, '요타'], [30, '1e30'], [40, '1e40'], [50, '1e50'], [60, '1e60'], [75, '1e75'], [100, '구골'], [150, '1e150'], [200, '1e200']]
    .forEach(([n, nm], k) => ach(`tot${n}`, 'calc', `누적 ${nm}`, `전체 누적 연산 ${E(n)}`, n >= 100 ? 0.25 : n >= 40 ? 0.1 : 0.05, (S) => S.totalOps >= 10 ** n));
  [[2, '100'], [6, '1M'], [9, '1B'], [12, '1T'], [18, '1e18'], [24, '1e24'], [36, '1e36'], [50, '1e50'], [75, '1e75'], [100, '1e100']]
    .forEach(([n, nm]) => ach(`rate${n}`, 'chart', `초당 ${nm}`, `초당 연산 ${E(n)} 달성`, n >= 50 ? 0.1 : 0.05, (S, G) => G.rate() >= 10 ** n));
  [[1, 0.05], [10, 0.05], [100, 0.1], [1000, 0.1], [10000, 0.25]].forEach(([n, b]) => ach(`oc${n}`, 'flame', `오버클럭 ${n}회`, `오버클럭 누적 ${n}회`, b, (S) => S.ocTotal >= n));
  [[1, 0.05], [10, 0.05], [100, 0.1], [1000, 0.25]].forEach(([n, b]) => ach(`arch${n}`, 'arch', `아키텍처 변경 ${n}회`, `아키텍처 변경 누적 ${n}회`, b, (S) => S.archTotal >= n));
  [[1, 0.05], [10, 0.1], [100, 0.25]].forEach(([n, b]) => ach(`fab${n}`, 'wafer', `미세화 ${n}회`, `공정 미세화 누적 ${n}회`, b, (S) => S.shrinkTotal >= n));
  [[1, 0.1], [5, 0.1], [25, 0.25]].forEach(([n, b]) => ach(`quant${n}`, 'atom', `양자화 ${n}회`, `양자화 누적 ${n}회`, b, (S) => S.quantTotal >= n));
  [[1, 0.25], [3, 0.25], [10, 0.5]].forEach(([n, b]) => ach(`sing${n}`, 'sing', `특이점 ${n}회`, `특이점 누적 ${n}회`, b, (S) => S.singTotal >= n));
  [[10, '10 GHz'], [1e3, '1 THz'], [1e6, '1 PHz'], [1e9, '1000 PHz']].forEach(([g, nm], k) => ach(`clk${k}`, 'timer', `클럭 ${nm}`, `클럭 ${nm} 달성`, k >= 2 ? 0.1 : 0.05, (S, G) => G.clock() >= g));
  [[4, 0.05], [9, 0.1]].forEach(([n, b]) => ach(`archL${n}`, 'arch', ARCHS[n], `아키텍처 ${ARCHS[n]} 도달`, b, (S) => S.archLevel >= n));
  [[9, 0.05], [14, 0.1]].forEach(([n, b]) => ach(`node${n}`, 'wafer', NODES[n], `공정 ${NODES[n]} 도달`, b, (S) => S.shrinks >= n));
  [[7, 0.1], [10, 0.25]].forEach(([n, b]) => ach(`prec${n}`, 'atom', PRECS[n], `정밀도 ${PRECS[n]} 도달`, b, (S) => S.quants >= n));
  ach('rev10', 'coin', '수익 마스터', '한 하드웨어의 수익 Lv.10', 0.05, (S) => S.rev.some((l) => l >= 10));
  ach('spd10', 'bolt', '속도 마스터', '한 하드웨어의 속도 Lv.10', 0.05, (S) => S.spd.some((l) => l >= 10));
  ach('allupg', 'cart', '풀옵션', '한 판에 전체 업그레이드를 모두 구매', 0.1, (S) => UPGRADES.every((u) => S.upg[u.id]));
  ach('rgb', 'rainbow', 'RGB 신봉자', 'RGB 조명을 산다', 0.05, (S) => !!S.upg.rgb);
  ach('fast', 'wind', '0.1초의 벽', '한 하드웨어의 주기를 0.1초 아래로', 0.05, (S, G) => S.gens.some((n, i) => n && G.cycleTime(i, G.globalSpd()) < 0.1));
  ach('auto6', 'robot', '손 놓고 보기', '자동화 6개를 동시에 켜 둔다', 0.1, (S, G) => AUTOS.filter((a) => G.autoOn(a.key)).length >= 6);
  ach('ocbig', 'ice', '한 방에', '오버클럭 한 번에 CP 1M 이상', 0.05, (S) => S.bestCp >= 1e6);
  [[80, '스로틀링 직전', 0.05], [100, '끓는점 돌파', 0.05], [183, '땜납이 녹는다', 0.1], [327, '납이 녹는다', 0.25]]
    .forEach(([c, nm, b]) => ach(`temp${c}`, 'thermo', nm, `CPU 온도 ${c}°C 돌파`, b, (S, G) => G.temp() >= c));
  ach('sleep', 'moon', '푹 잤다', '1시간 넘게 자리를 비웠다 돌아온다', 0.05, (S) => !!S.flags.slept);
  ach('goal', 'target', '목표 달성', '목표 누적 연산 도달', 0.5, (S, G) => G.goalProgress() >= 1);
  ach('revo1', 'factory', '산업혁명', '산업혁명을 처음 겪는다', 0.05, (S) => S.revoCount >= 1);
  ach('revo10', 'factory', '혁명의 시대', '산업혁명을 10번 겪는다', 0.1, (S) => S.revoCount >= 10);
  ach('revo4', 'ai', '4차 산업혁명', '4차 산업혁명을 겪는다', 0.1, (S) => !!(S.revoTiers || {})[4]);
  const ACH_BY_ID = Object.fromEntries(ACHS.map((a) => [a.id, a]));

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
  const GOAL = 1e100; // 구골
  function freshState() {
    const now = Date.now();
    return {
      v: 4,
      ops: 10, runOps: 0, totalOps: 0, gens: GENS.map(() => 0), rev: GENS.map(() => 0), spd: GENS.map(() => 0), prog: GENS.map(() => 0), upg: {},
      cp: 0, cpArch: 0, cpTotal: 0, ocCount: 0, ocTotal: 0, oc: {},
      bp: 0, bpFab: 0, bpTotal: 0, archLevel: 0, archCount: 0, archTotal: 0, arch: {},
      wafers: 0, wafersQuant: 0, wafersTotal: 0, shrinks: 0, shrinkCount: 0, shrinkTotal: 0, fab: {},
      qubits: 0, qubitsSing: 0, qubitsTotal: 0, quants: 0, quantCount: 0, quantTotal: 0, quant: {},
      syn: 0, synTotal: 0, sings: 0, singTotal: 0, sing: {},
      ach: {}, flags: {}, bestCp: 0,
      revoCount: 0, revoTiers: {}, revoT: 0, revoLast: 0,
      auto: { master: true, gen: true, upg: true, clock: true, oc: false, ocAt: 10, arch: true, fab: true, quant: true },
      confirm: true, buyAmt: 1,
      started: now, last: now, runStart: now,
    };
  }

  function createGame(S = freshState()) {
    const G = { get S() { return S; }, set S(v) { S = v; }, rng: Math.random };
    const lv = (shop, id) => S[shop][id] || 0;

    // ---------- 배율 ----------
    const clock = () => clockOf(lv('oc', 'clock'));
    const ipc = () => 2 ** lv('arch', 'ipc');
    const costRate = () => (lv('oc', 'air') ? 1.14 : 1.15);
    const archMult = () => 1.5 ** S.archLevel;
    const nodeMult = () => 2 ** S.shrinks;
    const precMult = () => 5 ** S.quants;
    const singMult = () => 10 ** S.sings;
    const achBonus = () => { let b = 0; for (const id in S.ach) b += ACH_BY_ID[id]?.bonus || 0; return b * (1 + 0.5 * lv('sing', 'amplify')); };
    const achMult = () => 1 + achBonus();
    // 수익: 한 번에 들어오는 양 / 속도: 1초에 몇 번 도는가. 초당 생산 = 수익 × 속도
    function globalRev() {
      let m = ipc() * archMult() * precMult() * singMult() * achMult() * revoMult() * 3 ** lv('fab', 'yield') * 3 ** lv('quant', 'supremacy');
      if (lv('oc', 'xmp')) m *= 3;
      if (lv('arch', 'smt')) m *= 1 + 0.1 * Math.min(30, S.ocCount);
      if (lv('fab', 'cowos')) m *= (1 + S.wafers) ** 0.5;
      for (const id in S.upg) { const u = UPG_BY_ID[id]; if (u?.kind === 'rev') m *= u.mult; }
      return m;
    }
    function globalSpd() {
      let m = clock() * nodeMult() * 1.2 ** lv('oc', 'volt') * 4 ** lv('sing', 'accel');
      for (const id in S.upg) { const u = UPG_BY_ID[id]; if (u?.kind === 'spd') m *= u.mult; }
      return m;
    }
    const globalMult = () => globalRev() * globalSpd();
    const milestones = (n) => (n >= 25) + (n >= 50) + (n >= 100 ? Math.floor(n / 100) : 0);
    const nextMilestone = (n) => (n < 25 ? 25 : n < 50 ? 50 : (Math.floor(n / 100) + 1) * 100);
    const prevMilestone = (n) => (n < 25 ? 0 : n < 50 ? 25 : n < 100 ? 50 : Math.floor(n / 100) * 100);
    const msMult = () => (lv('oc', 'bios') ? 3 : 2);
    const genRevMult = (i, gr = globalRev()) => 2 ** S.rev[i] * gr;
    const genSpdMult = (i, gs = globalSpd()) => msMult() ** milestones(S.gens[i]) * 2 ** S.spd[i] * gs;
    const payout = (i, gr) => GENS[i].prod * GENS[i].t * S.gens[i] * genRevMult(i, gr);   // 한 주기에 들어오는 연산
    const cycleTime = (i, gs) => GENS[i].t / genSpdMult(i, gs);                            // 초
    const genRate = (i, gr = globalRev(), gs = globalSpd()) => (S.gens[i] ? payout(i, gr) / cycleTime(i, gs) : 0);
    // CPU 온도: 생산량(로그)과 클럭이 클수록 뜨겁다. 상한 없음 — 얼마나 미쳐 돌아가는지 보여주는 지표
    const temp = () => 30 + 1.3 * Math.log10(rate() + 1) + 4 * Math.log10(clock());
    function rate() { const gr = globalRev(), gs = globalSpd(); let r = 0; for (let i = 0; i < GENS.length; i++) r += genRate(i, gr, gs); return r; }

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
    const upgUnlocked = (u) => S.runOps >= u.unlock;
    const revCost = (i) => REV_COST(i, S.rev[i]);
    const spdCost = (i) => SPD_COST(i, S.spd[i]);
    // 하드웨어별 /업그레이드: 1대 이상 있어야 살 수 있다
    function buyGenUpg(i, kind) {
      if (!S.gens[i]) return false;
      const c = kind === 'rev' ? revCost(i) : spdCost(i);
      if (S.ops < c) return false;
      S.ops -= c; S[kind][i]++;
      return true;
    }
    // 자동 구매용: 살 수 있는 업그레이드(전체·하드웨어별) 중 가장 싼 것을 하나 산다
    function buyCheapestUpg() {
      let best = null;
      for (const u of UPGRADES) if (!S.upg[u.id] && upgUnlocked(u) && (!best || u.cost < best.c)) best = { c: u.cost, f: () => buyUpg(u.id) };
      for (let i = 0; i < GENS.length; i++) {
        if (!S.gens[i]) continue;
        const r = revCost(i), p = spdCost(i);
        if (!best || r < best.c) best = { c: r, f: () => buyGenUpg(i, 'rev') };
        if (!best || p < best.c) best = { c: p, f: () => buyGenUpg(i, 'spd') };
      }
      return best && best.c <= S.ops ? best.f() : false;
    }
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
    const OC_REQ = 2e6;
    const allGain = () => 1.3 ** S.quants * 2 ** S.sings;
    const cpMult = () => 1.5 ** lv('arch', 'branch') * (lv('oc', 'water') ? 2 : 1) * (lv('oc', 'ln2') ? 3 : 1) * 1.6 ** lv('quant', 'sparse') * allGain();
    const bpMult = () => 2 ** lv('fab', 'euv') * 1.6 ** lv('quant', 'sparse') * 1.2 ** S.shrinks * allGain();
    const waferMult = () => 1.6 ** lv('quant', 'distill') * allGain();
    const qubitMult = () => 2 ** lv('sing', 'self') * allGain();
    const synMult = () => 1;

    const cpGain = () => (S.runOps < OC_REQ ? 0 : Math.floor(2 * Math.sqrt(S.runOps / OC_REQ) * cpMult()));
    const opsForNextCP = () => OC_REQ * ((cpGain() + 1) / (2 * cpMult())) ** 2;

    const archReq = () => 6 * 2.5 ** S.archCount;                 // 필요 클럭 GHz
    const canArch = () => clock() >= archReq();
    const bpGain = () => Math.max(1, Math.floor(Math.cbrt(S.cpArch / 20) * bpMult()));

    const fabReq = () => 5 + S.shrinkCount;                           // 이번 공정에서 필요한 아키텍처 변경 횟수
    const canFab = () => S.archCount >= fabReq();
    const waferGain = () => Math.max(1, Math.floor(Math.cbrt(S.bpFab / 10) * waferMult()));

    const quantReq = () => 6 + S.quantCount;                      // 이번 정밀도에서 필요한 미세화 횟수
    const canQuant = () => S.shrinkCount >= quantReq();
    const qubitGain = () => Math.max(1, Math.floor(Math.cbrt(S.wafersQuant / 5) * qubitMult()));

    const singReq = () => 5 + S.sings;                            // 이번 특이점에서 필요한 양자화 횟수
    const canSing = () => S.quantCount >= singReq();
    const synGain = () => Math.max(1, Math.floor(Math.cbrt(S.qubitsSing / 5) * synMult()));

    // ---------- 초기화 ----------
    // 자동화 해금()은 늘 남고, 그 밖의 1회성 부품은 cond일 때만 남는다
    function keepOnce(shop, cond) {
      const old = S[shop]; S[shop] = {};
      for (const it of SHOPS[shop].items) if (it.max === 1 && old[it.id] && (cond || it.auto)) S[shop][it.id] = 1;
    }
    function resetRun() {
      S.ops = 10; S.runOps = 0; S.upg = {};
      S.gens = GENS.map(() => 0); S.rev = GENS.map(() => 0); S.spd = GENS.map(() => 0); S.prog = GENS.map(() => 0);
      if (lv('oc', 'boot')) { S.gens[0] = 10; S.gens[1] = 5; }
      if (lv('sing', 'genesis')) { S.ops = 1e6; S.gens[0] = Math.max(S.gens[0], 25); S.gens[1] = Math.max(S.gens[1], 25); }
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
    function resetQuant() {
      S.qubits = 0; S.qubitsSing = 0; S.quantCount = 0;
      keepOnce('quant', lv('sing', 'memory'));
      S.quants = 2 * lv('sing', 'recur');
    }

    // ---------- 환생 ----------
    function overclock() {
      const g = cpGain(); if (g <= 0) return 0;
      S.cp += g; S.cpArch += g; S.cpTotal += g; S.ocCount++; S.ocTotal++; S.bestCp = Math.max(S.bestCp, g);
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
      S.qubits += g; S.qubitsSing += g; S.qubitsTotal += g; S.quants++; S.quantCount++; S.quantTotal++;
      resetFab(); resetArch(); resetOC(); resetRun();
      return g;
    }
    function singularity() {
      if (!canSing()) return 0;
      const g = synGain();
      S.syn += g; S.synTotal += g; S.sings++; S.singTotal++;
      resetQuant(); resetFab(); resetArch(); resetOC(); resetRun();
      return g;
    }

    // ---------- 진행 ----------
    // ===================== 산업혁명 (운) =====================
    // 가만히 있어도 평균 1시간에 한 번 일어난다. 몇 차인지는 지금까지 연 단계 중에서 고르고(가장 높은 단계 50%),
    // 그 단계의 화폐를 크게 준다: 1차 CP, 2차 설계도, 3차 웨이퍼, 4차 큐비트. 3분 동안 수익 ×10도 함께.
    const REVO_RATE = 1 / 3600, REVO_BOOST = 10, REVO_SECS = 180;
    const revoMult = () => (S.revoT > 0 ? REVO_BOOST : 1);
    const REVOS = [
      { tier: 1, cur: 'cp', unit: 'CP', open: () => true,
        amount: () => Math.max(20, cpGain() * 10, Math.floor(S.cpArch * 0.5)), add: (x) => { S.cp += x; S.cpArch += x; S.cpTotal += x; } },
      { tier: 2, cur: 'bp', unit: '설계도', open: () => S.archTotal > 0,
        amount: () => Math.max(5, bpGain() * 10, Math.floor(S.bpFab * 0.5)), add: (x) => { S.bp += x; S.bpFab += x; S.bpTotal += x; } },
      { tier: 3, cur: 'wafers', unit: '웨이퍼', open: () => S.shrinkTotal > 0,
        amount: () => Math.max(3, waferGain() * 10, Math.floor(S.wafersQuant * 0.5)), add: (x) => { S.wafers += x; S.wafersQuant += x; S.wafersTotal += x; } },
      { tier: 4, cur: 'qubits', unit: '큐비트', open: () => S.quantTotal > 0,
        amount: () => Math.max(2, qubitGain() * 10, Math.floor(S.qubitsSing * 0.5)), add: (x) => { S.qubits += x; S.qubitsSing += x; S.qubitsTotal += x; } },
    ];
    const revoOpen = () => REVOS.filter((r) => r.open());
    function revolution(tier) {
      const open = revoOpen();
      let r = tier ? REVOS[tier - 1] : open[open.length - 1];
      if (!tier && open.length > 1 && G.rng() >= 0.5) r = open[Math.floor(G.rng() * (open.length - 1))];
      const amt = r.amount();
      r.add(amt);
      S.revoCount++; S.revoTiers[r.tier] = (S.revoTiers[r.tier] || 0) + 1;
      S.revoT = REVO_SECS; S.revoLast = Date.now();
      return { tier: r.tier, unit: r.unit, amount: amt };
    }
    function gain(x) { S.ops += x; S.runOps += x; S.totalOps += x; }
    const autoOn = (key) => {
      const a = AUTOS.find((x) => x.key === key);
      return S.auto.master && S.auto[key] && lv(a.shop, a.item) > 0;
    };
    // dt초 진행. 자동 환생이 일어나면 그 이름을 events에 담아 돌려준다.
    function step(dt) {
      const events = [];
      if (S.revoT > 0) S.revoT = Math.max(0, S.revoT - dt);
      if (G.rng() < dt * REVO_RATE) events.push(['revo', revolution()]);
      const gr = globalRev(), gs = globalSpd();
      for (let i = 0; i < GENS.length; i++) {
        if (!S.gens[i]) continue;
        S.prog[i] += dt / cycleTime(i, gs);
        if (S.prog[i] >= 1) {
          const k = Math.floor(S.prog[i]);
          S.prog[i] -= k;
          const amt = k * payout(i, gr);
          gain(amt);
          if (G.onPayout) G.onPayout(i, amt, k);
        }
      }
      if (autoOn('clock')) while (buyShop('oc', 'clock'));
      if (autoOn('gen')) for (let i = GENS.length - 1; i >= 0; i--) buyGen(i, -1);
      if (autoOn('upg')) for (let n = 0; n < 200 && buyCheapestUpg(); n++);
      if (autoOn('quant') && canQuant()) { events.push(['quant', quantize()]); }
      else if (autoOn('fab') && canFab()) { events.push(['fab', shrink()]); }
      else if (autoOn('arch') && canArch()) { events.push(['arch', rearchitect()]); }
      else if (autoOn('oc') && cpGain() >= Math.max(1, S.auto.ocAt)) { events.push(['oc', overclock()]); }
      for (const a of checkAch()) events.push(['ach', a]);
      return events;
    }
    // 새로 달성한 업적을 기록하고 돌려준다
    function checkAch() {
      const got = [];
      for (const a of ACHS) if (!S.ach[a.id] && a.check(S, G)) { S.ach[a.id] = Date.now(); got.push(a); }
      return got;
    }
    // 목표: 전체 누적 연산 GOAL. 달성도는 로그 비율 = log10(누적) / log10(GOAL)
    const goalProgress = () => Math.min(1, Math.log10(Math.max(1, S.totalOps)) / Math.log10(GOAL));
    const offlineCap = () => (lv('quant', 'ckpt') ? 48 : 12) * 3600;

    Object.assign(G, {
      lv, clock, ipc, costRate, archMult, nodeMult, precMult, globalRev, globalSpd, globalMult, genRevMult, genSpdMult, payout, cycleTime, genRate, rate,
      revCost, spdCost, buyGenUpg, buyCheapestUpg,
      milestones, nextMilestone, prevMilestone, msMult,
      genCost, maxAffordable, buyGen, upgUnlocked, buyUpg, buyShop,
      OC_REQ, cpMult, bpMult, waferMult, cpGain, opsForNextCP, archReq, canArch, bpGain, fabReq, canFab, waferGain, quantReq, canQuant, qubitGain,
      overclock, rearchitect, shrink, quantize, singularity, gain, step, autoOn, offlineCap, goalProgress,
      temp, revoMult, revolution, revoOpen, REVO_RATE, REVO_BOOST, REVO_SECS, singMult, achBonus, achMult, synMult, singReq, canSing, synGain, checkAch,
    });
    return G;
  }

  // 예전 저장(v1: 공정 미세화가 2차였음)을 불러올 때: 오버클럭까지만 살리고 나머지는 새 규칙으로 시작
  function migrate(obj) {
    const s = Object.assign(freshState(), obj);
    s.auto = Object.assign(freshState().auto, obj.auto || {});
    for (const k of ['gens', 'rev', 'spd', 'prog']) s[k] = GENS.map((_, i) => (obj[k] && obj[k][i]) || 0);
    s.upg = Object.fromEntries(Object.keys(obj.upg || {}).filter((id) => UPG_BY_ID[id]).map((id) => [id, true]));
    if (s.oc && s.oc.volt > 5) s.oc.volt = 5;
    delete s.clicks;
    if ((obj.v || 0) < 4) { s.quantTotal = s.quants; s.quantCount = s.quants; s.qubitsSing = s.qubitsTotal || 0; s.auto.quant = true; }
    s.v = 4;
    for (const k of ['oc', 'arch', 'fab', 'quant', 'sing', 'upg', 'ach', 'flags', 'revoTiers']) if (typeof s[k] !== 'object' || !s[k]) s[k] = {};
    if (!obj.v || obj.v < 2) {
      s.fab = {}; s.wafers = 0; s.wafersTotal = 0; s.shrinks = 0;
      s.cpArch = obj.cpShrink || 0;
      delete s.cpShrink;
    }
    for (const k of ['ops', 'runOps', 'totalOps', 'cp', 'bp', 'wafers', 'qubits', 'syn']) if (!isFinite(s[k])) s[k] = 0;
    return s;
  }

  const api = { GOAL, GENS, UPGRADES, UPG_BY_ID, SHOPS, AUTOS, ACHS, ACH_BY_ID, ARCHS, archName, NODES, nodeName, PRECS, precName, SINGS, singName, fmt, fmtGHz, clockOf, freshState, createGame, migrate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClockLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
