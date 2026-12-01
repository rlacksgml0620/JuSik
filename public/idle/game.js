'use strict';
/* 클럭 업! — 화면 (규칙은 logic.js) */
const L = window.ClockLogic;
const { GENS, UPGRADES, UPG_BY_ID, SHOPS, AUTOS, fmt, fmtGHz, archName, nodeName, precName } = L;
const SAVE_KEY = 'clockup-save-v1';

let G = L.createGame();
const S = () => G.S;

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
  '아키텍처 변경 회의 3시간째… "그냥 코어 더 붙이자"로 결론',
  'INT4로 양자화한 모델, 정확도는 "체감상 비슷"',
  '486 PC 터보 버튼, 사실 누르면 느려지는 것으로 밝혀져',
  '팹 견학 간 부원들, 방진복 입고 단체사진 남겨',
];

// ===================== 환생 카드 정의 =====================
const LAYERS = [
  {
    key: 'oc', icon: '🔥', name: '오버클럭', cls: 'c-oc',
    shown: () => true,
    can: () => G.cpGain() > 0,
    gain: () => `+${fmt(G.cpGain())} CP`,
    info: () => (G.cpGain() > 0
      ? `하드웨어·업그레이드를 초기화하고 <b>CP ${fmt(G.cpGain())}</b>를 얻습니다.<br>다음 CP까지 ${fmt(Math.max(0, G.opsForNextCP() - S().runOps))} 연산`
      : `이번 판에 연산 <b>${fmt(G.OC_REQ)}</b>을 모으면 오버클럭할 수 있어요. (${fmt(S().runOps)} / ${fmt(G.OC_REQ)})`),
    count: () => `이번 설계 ${S().ocCount}회`,
    run: () => G.overclock(),
  },
  {
    key: 'arch', icon: '🧩', name: '아키텍처 변경', cls: 'c-arch',
    shown: () => S().ocTotal > 0 || S().archTotal > 0,
    can: () => G.canArch(),
    gain: () => `+${fmt(G.bpGain())} 설계도`,
    info: () => (G.canArch()
      ? `클럭을 초기화하고 <b>${archName(S().archLevel)} → ${archName(S().archLevel + 1)}</b>로 갈아탑니다. 설계도 <b>+${fmt(G.bpGain())}</b>, 생산 ×1.5`
      : `클럭이 <b>${fmtGHz(G.archReq())}</b>에 닿으면 새 아키텍처로 바꿀 수 있어요. (현재 ${fmtGHz(G.clock())})`),
    count: () => `이번 공정 ${S().archCount}회`,
    confirm: () => `아키텍처 변경: ${archName(S().archLevel)} → ${archName(S().archLevel + 1)}\n\n클럭(${fmtGHz(G.clock())}), CP, 오버클럭 상점, 하드웨어가 초기화됩니다.\n설계도 +${fmt(G.bpGain())}개를 얻습니다.`,
    run: () => G.rearchitect(),
  },
  {
    key: 'fab', icon: '💠', name: '팹 (공정 미세화)', cls: 'c-fab',
    shown: () => S().archTotal > 0 || S().shrinkTotal > 0,
    can: () => G.canFab(),
    gain: () => `+${fmt(G.waferGain())} 웨이퍼`,
    info: () => (G.canFab()
      ? `아키텍처·설계도까지 초기화하고 <b>${nodeName(S().shrinks)} → ${nodeName(S().shrinks + 1)}</b> 공정으로. 웨이퍼 <b>+${fmt(G.waferGain())}</b>, 생산 ×2`
      : `이번 공정에서 아키텍처를 <b>${G.fabReq()}번</b> 바꾸면 공정을 줄일 수 있어요. (${S().archCount} / ${G.fabReq()})`),
    count: () => `이번 정밀도 ${S().shrinkCount}회`,
    confirm: () => `공정 미세화: ${nodeName(S().shrinks)} → ${nodeName(S().shrinks + 1)}\n\n아키텍처(${archName(S().archLevel)}), 설계도, 아키텍처 상점, 그리고 그 아래 전부가 초기화됩니다.\n웨이퍼 +${fmt(G.waferGain())}개를 얻습니다.`,
    run: () => G.shrink(),
  },
  {
    key: 'quant', icon: '⚛️', name: '양자화', cls: 'c-quant',
    shown: () => S().shrinkTotal > 0 || S().quants > 0,
    can: () => G.canQuant(),
    gain: () => `+${fmt(G.qubitGain())} 큐비트`,
    info: () => (G.canQuant()
      ? `공정·웨이퍼까지 모두 초기화하고 <b>${precName(S().quants)} → ${precName(S().quants + 1)}</b>로 정밀도를 낮춥니다. 큐비트 <b>+${fmt(G.qubitGain())}</b>, 생산 ×5, 모든 환생 획득 ×1.5`
      : `이번 정밀도에서 공정을 <b>${G.quantReq()}번</b> 줄이면 양자화할 수 있어요. (${S().shrinkCount} / ${G.quantReq()})`),
    count: () => `${S().quants}회`,
    confirm: () => `양자화: ${precName(S().quants)} → ${precName(S().quants + 1)}\n\n공정(${nodeName(S().shrinks)}), 웨이퍼, 팹 상점, 그리고 그 아래 전부가 초기화됩니다.\n큐비트 +${fmt(G.qubitGain())}개를 얻습니다.`,
    run: () => G.quantize(),
  },
];
const LAYER_BY_KEY = Object.fromEntries(LAYERS.map((l) => [l.key, l]));
const SHOP_TITLE = { oc: '오버클럭', arch: '아키텍처', fab: '팹', quant: '양자화' };

// ===================== 도우미 =====================
const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
function fmtTime(sec) {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}시간 ${m}분` : m ? `${m}분 ${s}초` : `${s}초`;
}
function toast(msg, kind = '') {
  const t = el('div', `toast ${kind}`, msg);
  $('toasts').append(t);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => t.remove(), 4000);
}
function flash(kind) { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = kind; }

// ===================== 환생 실행 =====================
const FIRST_TIPS = {
  oc: '오버클럭 탭에서 CP로 클럭을 올려보세요',
  arch: '아키텍처 탭에서 설계도로 IPC를 올리고 자동화를 해금하세요',
  fab: '팹 탭에서 웨이퍼로 영구 업그레이드를 사세요',
  quant: '양자화 탭에서 큐비트로 가장 강력한 업그레이드를 사세요',
};
function doPrestige(key, manual) {
  const layer = LAYER_BY_KEY[key];
  if (!layer.can()) return;
  if (manual && layer.confirm && S().confirm && !confirm(`${layer.confirm()}\n\n진행할까요?`)) return;
  const label = layer.gain();
  const firstTime = { oc: S().ocTotal, arch: S().archTotal, fab: S().shrinkTotal, quant: S().quants }[key] === 0;
  layer.run();
  if (manual || firstTime) { flash(key); toast(`${layer.icon} ${layer.name}! ${label}`, key); }
  if (firstTime) { toast(FIRST_TIPS[key], key); refreshTabs(); }
  if (key !== 'oc') renderTracks();
  renderAll();
}

// ===================== 하드웨어 =====================
const genRows = [];
function buildGens() {
  const list = $('gen-list');
  GENS.forEach((g, i) => {
    const row = el('div', 'gen');
    row.innerHTML = `<div class="gen-icon">${g.icon}</div>
      <div><div><span class="gen-name">${g.name}</span><span class="gen-own"></span></div>
      <div class="gen-desc">${g.desc}</div><div class="gen-prod"></div><div class="ms"><i></i></div></div>
      <button class="buy"><span class="bl"></span><small></small></button>`;
    const btn = row.querySelector('.buy');
    btn.addEventListener('click', () => { if (G.buyGen(i, S().buyAmt)) renderAll(); });
    list.append(row);
    genRows.push({ row, own: row.querySelector('.gen-own'), prod: row.querySelector('.gen-prod'), ms: row.querySelector('.ms'), bar: row.querySelector('.ms > i'), btn, bl: btn.querySelector('.bl'), cost: btn.querySelector('small') });
  });
}
function renderGens() {
  const gm = G.globalMult(), total = G.rate() || 1;
  let shownLocked = false;
  GENS.forEach((g, i) => {
    const r = genRows[i], n0 = S().gens[i];
    const visible = n0 > 0 || i === 0 || S().gens[i - 1] > 0 || S().totalOps >= g.base / 2;
    if (!visible) { r.row.hidden = shownLocked; shownLocked = true; r.row.classList.add('locked'); }
    else { r.row.hidden = false; r.row.classList.remove('locked'); }
    if (r.row.hidden) return;
    const each = g.prod * G.genMult(i) * gm, gr = G.genRate(i, gm);
    r.own.textContent = n0 ? `×${n0}` : '';
    r.prod.innerHTML = `개당 <b>${fmt(each)}</b>/초 · 합계 <b>${fmt(gr)}</b>/초${n0 ? ` (${(gr / total * 100).toFixed(1)}%)` : ''}`;
    const nm = G.nextMilestone(n0), pm = G.prevMilestone(n0);
    r.bar.style.width = `${((n0 - pm) / (nm - pm)) * 100}%`;
    r.ms.title = `${nm}개 보유 시 생산량 ×${G.msMult()}`;
    const n = S().buyAmt === -1 ? Math.max(1, G.maxAffordable(i)) : S().buyAmt;
    const c = G.genCost(i, n);
    r.bl.textContent = `구매 ×${n}`;
    r.cost.textContent = fmt(c);
    r.btn.disabled = c > S().ops;
  });
}

// ===================== 업그레이드 =====================
let upgKey = '';
function renderUpgs() {
  const avail = UPGRADES.filter((u) => !S().upg[u.id] && G.upgUnlocked(u)).sort((a, b) => a.cost - b.cost);
  const key = avail.map((u) => u.id).join();
  const list = $('upg-list');
  if (key !== upgKey) {
    upgKey = key;
    list.innerHTML = '';
    for (const u of avail) {
      const b = el('button', 'card');
      b.dataset.id = u.id;
      const desc = u.gen !== undefined ? `${GENS[u.gen].icon} ${GENS[u.gen].name} ${u.need}개 달성` : u.desc;
      b.innerHTML = `<div class="t">${u.name}</div><div class="d">${desc}</div><div class="fx">${u.fx}</div><div class="c">${fmt(u.cost)} 연산</div>`;
      b.addEventListener('click', () => { if (G.buyUpg(u.id)) renderAll(); });
      list.append(b);
    }
  }
  let affordable = 0;
  for (const b of list.children) { const ok = S().ops >= UPG_BY_ID[b.dataset.id].cost; b.disabled = !ok; affordable += ok; }
  $('upg-empty').hidden = avail.length > 0;
  $('upg-badge').textContent = affordable || '';
}

// ===================== 상점 =====================
function buildShop(shop) {
  const list = $(`${shop}-list`);
  list.innerHTML = '';
  for (const it of SHOPS[shop].items) {
    const b = el('button', `card${it.feature ? ' feature' : ''}`);
    b.innerHTML = `<div class="t"><span>${it.name}</span><span class="lv"></span></div><div class="d">${it.desc}</div><div class="fx"></div><div class="c"></div>`;
    b.addEventListener('click', () => { if (G.buyShop(shop, it.id)) { renderAll(); if (it.fx(0).includes('🤖')) renderAutos(); } });
    it._el = b;
    list.append(b);
  }
}
function renderShop(shop) {
  const sh = SHOPS[shop], have = S()[sh.cur];
  let affordable = 0;
  for (const it of sh.items) {
    const l = G.lv(shop, it.id), b = it._el, maxed = l >= it.max, c = maxed ? 0 : it.cost(l);
    b.querySelector('.lv').textContent = it.max === 1 ? '' : it.max === Infinity ? `Lv.${l}` : `${l}/${it.max}`;
    b.querySelector('.fx').textContent = maxed ? (it.max === 1 ? it.fx(0) : '최대 레벨') : it.fx(l);
    b.querySelector('.c').textContent = maxed ? '보유 중' : `${fmt(c)} ${sh.unit}`;
    b.classList.toggle('bought', maxed);
    b.disabled = maxed || have < c;
    if (!b.disabled) affordable++;
  }
  return affordable;
}
function shopBadges() {
  for (const shop of ['oc', 'arch', 'fab', 'quant']) {
    const sh = SHOPS[shop], have = S()[sh.cur];
    const n = sh.items.filter((it) => G.lv(shop, it.id) < it.max && have >= it.cost(G.lv(shop, it.id))).length;
    $(`${shop}-badge`).textContent = n || '';
  }
}

// 단계 표시줄 (아키텍처 / 공정 / 정밀도)
function renderTrack(id, cur, nameFn, minLen) {
  const track = $(id);
  track.innerHTML = '';
  const upto = Math.max(cur + 4, minLen);
  for (let i = 0; i <= upto; i++) track.append(el('span', `nd${i < cur ? ' done' : i === cur ? ' now' : ''}`, nameFn(i)));
  const now = track.querySelector('.now');
  if (now) track.scrollLeft = now.offsetLeft - track.clientWidth / 2;
}
function renderTracks() {
  renderTrack('arch-track', S().archLevel, archName, 6);
  renderTrack('fab-track', S().shrinks, nodeName, 7);
  renderTrack('quant-track', S().quants, precName, 7);
}

// ===================== 자동화 =====================
const autoRows = {};
function buildAutos() {
  const list = $('auto-list');
  for (const a of AUTOS) {
    const row = el('div', 'auto-row');
    const it = SHOPS[a.shop].byId[a.item];
    row.innerHTML = `<div class="auto-main"><div class="auto-name">${a.name}</div><div class="auto-desc">${a.desc}</div>
      <div class="auto-lock">🔒 ${SHOP_TITLE[a.shop]} 상점의 <b>${it.name}</b>로 해금</div></div>
      ${a.param ? `<label class="auto-param"><input type="number" min="1" value="10"> ${a.paramLabel} 이상</label>` : ''}
      <label class="switch"><input type="checkbox"><span></span></label>`;
    const cb = row.querySelector('.switch input');
    cb.addEventListener('change', () => { S().auto[a.key] = cb.checked; renderAutos(); });
    const num = row.querySelector('.auto-param input');
    if (num) num.addEventListener('change', () => { S().auto[a.param] = Math.max(1, Number(num.value) || 1); num.value = S().auto[a.param]; });
    list.append(row);
    autoRows[a.key] = { row, cb, num, a };
  }
  $('auto-master').addEventListener('change', (e) => { S().auto.master = e.target.checked; renderAutos(); });
  $('auto-chip').addEventListener('click', () => { S().auto.master = !S().auto.master; renderAutos(); toast(S().auto.master ? '🤖 자동화 켜짐' : '⏸️ 자동화 일시정지'); });
}
function renderAutos() {
  let unlocked = 0, running = 0;
  for (const key in autoRows) {
    const { row, cb, num, a } = autoRows[key];
    const ok = G.lv(a.shop, a.item) > 0;
    unlocked += ok;
    running += ok && S().auto[key] && S().auto.master;
    row.classList.toggle('locked', !ok);
    row.classList.toggle('paused', ok && !S().auto.master);
    cb.disabled = !ok;
    cb.checked = ok && !!S().auto[key];   // 잠긴 자동화는 꺼진 것처럼 보이게 (설정값은 유지)
    if (num && document.activeElement !== num) num.value = S().auto[a.param];
  }
  $('auto-master').checked = S().auto.master;
  $('auto-summary').textContent = unlocked ? `해금 ${unlocked}/${AUTOS.length} · 작동 중 ${running}개` : '아직 해금된 자동화가 없어요';
  const chip = $('auto-chip');
  chip.hidden = unlocked === 0;
  chip.textContent = S().auto.master ? `🤖 자동화 ${running}` : '⏸️ 자동화 꺼짐';
  chip.classList.toggle('off', !S().auto.master);
}

// ===================== 기록 =====================
function renderStats() {
  const now = Date.now(), s = S();
  const rows = [
    ['현재 초당 연산', fmt(G.rate())], ['클릭당 연산', fmt(G.clickValue())],
    ['이번 판 연산', fmt(s.runOps)], ['전체 누적 연산', fmt(s.totalOps)],
    ['이번 판 시간', fmtTime((now - s.runStart) / 1000)], ['총 플레이 시간', fmtTime((now - s.started) / 1000)],
    ['클릭 수', Math.floor(s.clicks).toLocaleString('ko-KR')], ['전체 배율', '×' + fmt(G.globalMult())],
    ['성능 = 클럭 × IPC', `${fmtGHz(G.clock())} × ${fmt(G.ipc())}`], ['오버클럭 (전체)', `${s.ocTotal}회`],
    ['아키텍처 변경 (전체)', `${s.archTotal}회`], ['공정 미세화 (전체)', `${s.shrinkTotal}회`],
    ['양자화', `${s.quants}회`], ['누적 CP / 설계도', `${fmt(s.cpTotal)} / ${fmt(s.bpTotal)}`],
    ['누적 웨이퍼 / 큐비트', `${fmt(s.wafersTotal)} / ${fmt(s.qubitsTotal)}`],
    ['단계 보너스', `아키 ×${fmt(G.archMult())} · 공정 ×${fmt(G.nodeMult())} · 정밀도 ×${fmt(G.precMult())}`],
  ];
  $('stat-grid').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
}

// ===================== 머리글·카드 =====================
const cardEls = {};
function buildCards() {
  const wrap = $('prestige-cards');
  for (const ly of LAYERS) {
    const c = el('div', `prestige-card pc-${ly.key}`);
    c.innerHTML = `<div class="pc-head"><span>${ly.icon} ${ly.name}</span><span class="pc-count"></span></div><p class="pc-info"></p><button class="btn pbtn pbtn-${ly.key}" disabled>${ly.name}</button>`;
    c.querySelector('button').addEventListener('click', () => doPrestige(ly.key, true));
    wrap.append(c);
    cardEls[ly.key] = { c, count: c.querySelector('.pc-count'), info: c.querySelector('.pc-info'), btn: c.querySelector('button') };
  }
}
function renderHeader() {
  const s = S(), r = G.rate();
  $('ops').textContent = fmt(s.ops);
  $('ops-rate').textContent = `${fmt(r)} /초`;
  $('clock').textContent = fmtGHz(G.clock());
  $('cp-line').textContent = `CP ${fmt(s.cp)}`;
  $('arch').textContent = archName(s.archLevel);
  $('bp-line').textContent = `설계도 ${fmt(s.bp)} · IPC ${fmt(G.ipc())}`;
  $('node').textContent = nodeName(s.shrinks);
  $('wafer-line').textContent = `웨이퍼 ${fmt(s.wafers)}`;
  $('prec').textContent = precName(s.quants);
  $('qubit-line').textContent = `큐비트 ${fmt(s.qubits)}`;
  $('stat-arch').hidden = !LAYER_BY_KEY.arch.shown();
  $('stat-node').hidden = !LAYER_BY_KEY.fab.shown();
  $('stat-prec').hidden = !LAYER_BY_KEY.quant.shown();
  $('click-val').textContent = `+${fmt(G.clickValue(r))}`;
  $('chip').classList.toggle('hot', s.ocTotal > 0);

  for (const ly of LAYERS) {
    const e = cardEls[ly.key], can = ly.can();
    e.c.hidden = !ly.shown();
    if (e.c.hidden) continue;
    e.count.textContent = ly.count();
    e.info.innerHTML = ly.info();
    e.btn.disabled = !can;
    e.btn.textContent = can ? `${ly.name} (${ly.gain()})` : ly.name;
    e.c.classList.toggle('ready', can);
  }
}

// ===================== 탭 =====================
let activeTab = 'hw';
function refreshTabs() {
  $('tab-arch').hidden = !(S().archTotal > 0 || G.canArch());
  $('tab-fab').hidden = !(S().shrinkTotal > 0 || G.canFab());
  $('tab-quant').hidden = !(S().quants > 0 || G.canQuant());
}
function renderAll() {
  renderHeader();
  refreshTabs();
  renderUpgs();
  shopBadges();
  renderAutos();
  if (activeTab === 'hw') renderGens();
  if (SHOPS[activeTab]) renderShop(activeTab);
  if (activeTab === 'etc') renderStats();
}

// ===================== 저장 =====================
function save() { try { S().last = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S())); } catch (e) { /* 저장 불가 환경 */ } }
function setState(obj) { G = L.createGame(L.migrate(obj)); }
function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* 무시 */ }
  if (!raw) return;
  try {
    const obj = JSON.parse(raw);
    const old = !obj.v || obj.v < 2;
    setState(obj);
    if (old) setTimeout(() => toast('환생 단계가 4개로 바뀌어서 오버클럭 위 단계는 새로 시작합니다'), 500);
    const away = Math.min(G.offlineCap(), (Date.now() - S().last) / 1000);
    if (away > 10) {
      const earned = G.rate() * away;
      G.gain(earned);
      setTimeout(() => toast(`💤 자리를 비운 ${fmtTime(away)} 동안 연산 ${fmt(earned)}을 처리했어요`), 300);
    }
  } catch (e) { console.error('저장 데이터 불러오기 실패', e); }
}
function afterStateChange() { syncControls(); renderTracks(); renderAutos(); renderAll(); }

// ===================== 이벤트 =====================
function bind() {
  $('chip').addEventListener('click', (ev) => {
    const v = G.clickValue();
    G.gain(v); S().clicks++;
    const f = el('span', 'floater', `+${fmt(v)}`);
    const rect = $('chip').getBoundingClientRect();
    const x = ev.clientX || rect.left + rect.width / 2, y = ev.clientY || rect.top + rect.height / 3;
    f.style.left = `${x - 20 + (Math.random() * 30 - 15)}px`; f.style.top = `${y - 20}px`;
    document.body.append(f);
    setTimeout(() => f.remove(), 900);
    renderHeader();
  });
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${t.dataset.tab}`));
    activeTab = t.dataset.tab;
    if (activeTab === 'auto') renderAutos();
    renderTracks();
    renderAll();
  }));
  document.querySelectorAll('#buy-amt button').forEach((b) => b.addEventListener('click', () => {
    S().buyAmt = Number(b.dataset.n);
    syncControls();
    renderGens();
  }));
  $('opt-confirm').addEventListener('change', (e) => { S().confirm = e.target.checked; });

  $('btn-save').addEventListener('click', () => { save(); toast('💾 저장했어요'); });
  $('btn-export').addEventListener('click', () => {
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(S()))));
    $('save-text').value = code;
    $('save-text').select();
    try { navigator.clipboard?.writeText(code); toast('저장 코드를 복사했어요'); } catch (e) { /* 무시 */ }
  });
  $('btn-import').addEventListener('click', () => {
    const code = $('save-text').value.trim();
    if (!code) return toast('저장 코드를 붙여넣어 주세요');
    try { setState(JSON.parse(decodeURIComponent(escape(atob(code))))); save(); afterStateChange(); toast('불러왔어요'); }
    catch (e) { toast('저장 코드가 올바르지 않아요'); }
  });
  $('btn-reset').addEventListener('click', () => {
    if (!confirm('정말 모든 진행을 지우고 처음부터 시작할까요? 되돌릴 수 없습니다.')) return;
    G = L.createGame(); save(); afterStateChange();
  });
  window.addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}
function syncControls() {
  document.querySelectorAll('#buy-amt button').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) === S().buyAmt));
  $('opt-confirm').checked = S().confirm;
}
function startNews() {
  let i = Math.floor(Math.random() * NEWS.length);
  const n = $('news');
  n.addEventListener('animationiteration', () => { i = (i + 1) % NEWS.length; n.textContent = NEWS[i]; });
  n.textContent = NEWS[i];
}

// ===================== 루프 =====================
let lastTick = performance.now();
function tick() {
  const now = performance.now();
  const dt = Math.min(1, (now - lastTick) / 1000);
  lastTick = now;
  for (const [key] of G.step(dt)) if (key !== 'oc') { renderTracks(); refreshTabs(); }
}

buildGens();
for (const shop of Object.keys(SHOPS)) buildShop(shop);
buildAutos();
buildCards();
load();
bind();
startNews();
afterStateChange();
setInterval(tick, 50);
setInterval(renderAll, 100);
setInterval(save, 10000);

// 콘솔 디버그용
window.ClockUp = { get G() { return G; }, get state() { return S(); }, save };
