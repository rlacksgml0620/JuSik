'use strict';
/* 클럭 업! — 화면 (규칙은 logic.js) */
const L = window.ClockLogic;
const { ico } = window.Icons;
const { GENS, UPGRADES, UPG_BY_ID, SHOPS, AUTOS, fmt, fmtGHz, archName, nodeName, precName, singName, ACHS } = L;
const SAVE_KEY = 'clockup-save-v1';

let G = L.createGame();
const S = () => G.S;

// 하단 전광판: 컴퓨터 TMI (무작위 순서)
const NEWS = [
  'TMI: 최초의 컴퓨터 "버그"는 1947년 하버드 Mark II 계전기에 끼어 있던 진짜 나방이었다',
  'TMI: 1971년 인텔 4004는 트랜지스터 약 2,300개, 클럭 740kHz로 돌아갔다',
  'TMI: ENIAC은 진공관 1만 7천여 개에 무게가 약 27톤이었다',
  'TMI: 고든 무어는 1965년 "매년 두 배"라고 했다가 1975년에 "2년마다 두 배"로 고쳤다',
  'TMI: 아폴로 11호 유도 컴퓨터의 클럭은 약 2MHz, 쓰기 가능한 메모리는 2K 워드였다',
  'TMI: 1956년 최초의 하드디스크 IBM 350은 캐비닛만 한 크기에 약 500만 글자를 저장했다',
  'TMI: 최초의 마우스는 1960년대 더글러스 엥겔바트가 만든 나무 상자였다',
  'TMI: Ctrl+Alt+Del은 IBM 엔지니어 데이비드 브래들리가 만들었다',
  'TMI: "x86"이라는 이름은 인텔 8086, 80286, 80386… 이름 끝자리에서 나왔다',
  'TMI: 1바이트 = 8비트가 표준처럼 굳은 건 1964년 IBM System/360 이후다',
  'TMI: QWERTY 자판 배열은 1870년대 타자기에서 그대로 내려왔다',
  '알림: 산업혁명은 가만히 있어도 평균 1시간에 한 번 일어납니다. 1차는 CP, 2차는 설계도, 3차는 웨이퍼, 4차는 큐비트를 크게 주고 3분 동안 수익 ×10',
  'TMI: "1.58비트" 모델은 가중치를 -1, 0, 1 셋 중 하나로 써서 log₂3 ≈ 1.58비트다',
];

// ===================== 환생 카드 정의 =====================
const LAYERS = [
  {
    key: 'oc', icon: 'flame', name: '오버클럭', cls: 'c-oc',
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
    key: 'arch', icon: 'arch', name: '아키텍처 변경', cls: 'c-arch',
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
    key: 'fab', icon: 'wafer', name: '팹 (공정 미세화)', cls: 'c-fab',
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
    key: 'quant', icon: 'atom', name: '양자화', cls: 'c-quant',
    shown: () => S().shrinkTotal > 0 || S().quantTotal > 0,
    can: () => G.canQuant(),
    gain: () => `+${fmt(G.qubitGain())} 큐비트`,
    info: () => (G.canQuant()
      ? `공정·웨이퍼까지 모두 초기화하고 <b>${precName(S().quants)} → ${precName(S().quants + 1)}</b>로 정밀도를 낮춥니다. 큐비트 <b>+${fmt(G.qubitGain())}</b>, 생산 ×5, 모든 환생 획득 ×1.3`
      : `이번 정밀도에서 공정을 <b>${G.quantReq()}번</b> 줄이면 양자화할 수 있어요. (${S().shrinkCount} / ${G.quantReq()})`),
    count: () => `이번 특이점 ${S().quantCount}회`,
    confirm: () => `양자화: ${precName(S().quants)} → ${precName(S().quants + 1)}\n\n공정(${nodeName(S().shrinks)}), 웨이퍼, 팹 상점, 그리고 그 아래 전부가 초기화됩니다.\n큐비트 +${fmt(G.qubitGain())}개를 얻습니다.`,
    run: () => G.quantize(),
  },
  {
    key: 'sing', icon: 'sing', name: '특이점', cls: 'c-sing',
    shown: () => S().quantTotal > 0 || S().singTotal > 0,
    can: () => G.canSing(),
    gain: () => `+${fmt(G.synGain())} 시냅스`,
    info: () => (G.canSing()
      ? `정밀도·큐비트까지 모두 초기화하고 <b>${singName(S().sings)} → ${singName(S().sings + 1)}</b>로 깨어납니다. 시냅스 <b>+${fmt(G.synGain())}</b>, 생산 ×10, 모든 환생 획득 ×2`
      : `이번 특이점에서 <b>${G.singReq()}번</b> 양자화하면 특이점에 도달해요. (${S().quantCount} / ${G.singReq()})`),
    count: () => `${S().singTotal}회`,
    confirm: () => `특이점: ${singName(S().sings)} → ${singName(S().sings + 1)}\n\n정밀도(${precName(S().quants)}), 큐비트, 양자화 상점, 그리고 그 아래 전부가 초기화됩니다.\n(자동화 해금은 남습니다)\n시냅스 +${fmt(G.synGain())}개를 얻습니다.`,
    run: () => G.singularity(),
  },
];
const LAYER_BY_KEY = Object.fromEntries(LAYERS.map((l) => [l.key, l]));
const SHOP_TITLE = { oc: '오버클럭', arch: '아키텍처', fab: '팹', quant: '양자화', sing: '특이점' };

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
  sing: '특이점 탭에서 시냅스로 자율 연구(자동 양자화)부터 사 보세요',
};
// 페이지 안 확인창 (브라우저 confirm()은 막힌 환경이 있어서 쓰지 않는다)
let confirmable = false;
function ask(text, yesLabel, onYes, canSkip = false) {
  confirmable = canSkip;
  $('modal-text').textContent = text;
  $('modal-yes').textContent = yesLabel;
  $('modal-skip').checked = false;
  $('modal-skip-row').hidden = !confirmable;
  $('modal').hidden = false;
  $('modal-yes').focus();
  const close = () => { $('modal').hidden = true; $('modal-yes').onclick = null; };
  $('modal-yes').onclick = () => {
    if (confirmable && $('modal-skip').checked) { S().confirm = false; syncControls(); toast('확인창을 껐어요 (기록·설정에서 다시 켤 수 있어요)'); }
    close(); onYes();
  };
  $('modal-no').onclick = close;
}
function doPrestige(key, manual) {
  const layer = LAYER_BY_KEY[key];
  if (!layer.can()) return;
  if (manual && layer.confirm && S().confirm) { ask(layer.confirm(), `${layer.name} 진행`, () => runPrestige(key, true), true); return; }
  runPrestige(key, manual);
}
function runPrestige(key, manual) {
  const layer = LAYER_BY_KEY[key];
  if (!layer.can()) return;
  const label = layer.gain();
  const firstTime = { oc: S().ocTotal, arch: S().archTotal, fab: S().shrinkTotal, quant: S().quantTotal, sing: S().singTotal }[key] === 0;
  layer.run();
  if (manual || firstTime) { flash(key); toast(`${ico(layer.icon)} ${layer.name}! ${label}`, key); }
  if (firstTime) { toast(FIRST_TIPS[key], key); refreshTabs(); }
  if (key !== 'oc') renderTracks();
  renderAll();
}

// ===================== 하드웨어 =====================
// 한 줄: [아이콘] 이름 ×n / 진행 막대(주기마다 입금) / 수익 · 속도 업그레이드 / 구매
const genRows = [];
function buildGens() {
  const list = $('gen-list');
  GENS.forEach((g, i) => {
    const row = el('div', 'gen');
    row.style.setProperty('--hue', String(190 + i * 17));
    row.innerHTML = `<div class="gen-icon">${ico(g.icon)}</div>
      <div class="gen-body">
        <div class="gen-top"><span class="gen-name">${g.name}</span><span class="gen-own"></span><span class="gen-rate"></span></div>
        <div class="gen-desc">${g.desc}</div>
        <div class="bar"><i></i><span class="bar-txt"></span></div>
        <div class="gen-ms"></div>
        <div class="gen-ups">
          <button class="up up-rev"><span class="up-t">${ico('coin')} 수익 <em></em></span><small></small></button>
          <button class="up up-spd"><span class="up-t">${ico('bolt')} 속도 <em></em></span><small></small></button>
        </div>
      </div>
      <button class="buy"><span class="bl"></span><small></small></button>`;
    const q = (sel) => row.querySelector(sel);
    const r = {
      row, own: q('.gen-own'), rate: q('.gen-rate'), bar: q('.bar'), fill: q('.bar > i'), txt: q('.bar-txt'), ms: q('.gen-ms'),
      rev: q('.up-rev'), spd: q('.up-spd'), btn: q('.buy'), bl: q('.bl'), cost: q('.buy small'), pend: 0, lastPop: 0,
    };
    r.btn.addEventListener('click', () => { if (G.buyGen(i, S().buyAmt)) renderAll(); });
    r.rev.addEventListener('click', () => { if (G.buyGenUpg(i, 'rev')) { pulse(r.rev); renderAll(); } });
    r.spd.addEventListener('click', () => { if (G.buyGenUpg(i, 'spd')) { pulse(r.spd); renderAll(); } });
    list.append(row);
    genRows.push(r);
  });
}
function fmtSec(t) { return t >= 1 ? `${t.toFixed(t < 10 ? 1 : 0)}초` : `${Math.round(t * 1000)}ms`; }
function renderGens() {
  const gr = G.globalRev(), gs = G.globalSpd(), total = G.rate() || 1;
  let shownLocked = false;
  $('mult-line').innerHTML = `전체 <b class="c-rev">${ico('coin')} 수익 ×${fmt(gr)}</b> · <b class="c-spd">${ico('bolt')} 속도 ×${fmt(gs)}</b>`;
  GENS.forEach((g, i) => {
    const r = genRows[i], n0 = S().gens[i];
    const visible = n0 > 0 || i === 0 || S().gens[i - 1] > 0 || S().totalOps >= g.base / 2;
    if (!visible) { r.row.hidden = shownLocked; shownLocked = true; r.row.classList.add('locked'); }
    else { r.row.hidden = false; r.row.classList.remove('locked'); }
    if (r.row.hidden) return;
    const ct = G.cycleTime(i, gs), pay = n0 ? G.payout(i, gr) : g.prod * g.t * G.genRevMult(i, gr);
    r.row.classList.toggle('idle', !n0);
    r.own.textContent = n0 ? `×${n0}` : '';
    r.rate.textContent = n0 ? `${fmt(G.genRate(i, gr, gs))}/초 · ${(G.genRate(i, gr, gs) / total * 100).toFixed(0)}%` : '';
    r.fast = ct < 0.2;
    r.ct = ct;
    r.bar.classList.toggle('fast', r.fast && n0 > 0);
    r.txt.textContent = !n0 ? `1대당 ${fmtSec(ct)}마다 +${fmt(pay)}` : r.fast ? `초당 ${fmt(1 / ct)}회 × +${fmt(pay)}` : `${fmtSec(ct)}마다 +${fmt(pay)}`;
    const nm = G.nextMilestone(n0);
    r.ms.textContent = `${nm}대 보유 시 속도 ×${G.msMult()} (${n0}/${nm})`;
    // / 
    const rc = G.revCost(i), sc = G.spdCost(i);
    r.rev.querySelector('em').textContent = `Lv.${S().rev[i]}`;
    r.rev.querySelector('small').textContent = `×2 · ${fmt(rc)}`;
    r.rev.disabled = !n0 || S().ops < rc;
    r.spd.querySelector('em').textContent = `Lv.${S().spd[i]}`;
    r.spd.querySelector('small').textContent = `×2 · ${fmt(sc)}`;
    r.spd.disabled = !n0 || S().ops < sc;
    const n = S().buyAmt === -1 ? Math.max(1, G.maxAffordable(i)) : S().buyAmt;
    const c = G.genCost(i, n);
    r.bl.textContent = n0 ? `구매 ×${n}` : `가동 ×${n}`;
    r.cost.textContent = fmt(c);
    r.btn.disabled = c > S().ops;
  });
}

// ===================== 업그레이드 (수익 / 속도) =====================
let upgKey = '';
function renderUpgs() {
  const avail = UPGRADES.filter((u) => !S().upg[u.id] && G.upgUnlocked(u)).sort((a, b) => a.cost - b.cost);
  const key = avail.map((u) => u.id).join() + '|' + Object.keys(S().upg).join();
  if (key !== upgKey) {
    upgKey = key;
    for (const kind of ['rev', 'spd']) {
      const list = $(`upg-${kind}`);
      list.innerHTML = '';
      for (const u of avail.filter((x) => x.kind === kind)) {
        const b = el('button', `card ${kind}`);
        b.dataset.id = u.id;
        b.innerHTML = `<div class="t">${u.name}</div><div class="d">${u.desc}</div><div class="fx">${u.fx}</div><div class="c">${fmt(u.cost)} 연산</div>`;
        b.addEventListener('click', () => { if (G.buyUpg(u.id)) renderAll(); });
        list.append(b);
      }
      const next = UPGRADES.find((x) => x.kind === kind && !S().upg[x.id] && !G.upgUnlocked(x));
      if (next) list.append(el('div', 'card teaser', `<div class="t">???</div><div class="d">이번 판 연산 ${fmt(next.unlock)} 달성 시 공개</div>`));
      const owned = UPGRADES.filter((x) => x.kind === kind && S().upg[x.id]);
      $(`upg-${kind}-owned`).textContent = owned.length ? `보유: ${owned.map((x) => x.name).join(', ')}` : '';
    }
  }
  let affordable = 0;
  for (const b of document.querySelectorAll('#panel-upg .card[data-id]')) { const ok = S().ops >= UPG_BY_ID[b.dataset.id].cost; b.disabled = !ok; affordable += ok; }
  $('upg-badge').textContent = affordable || '';
}

// ===================== 상점 =====================
function buildShop(shop) {
  const list = $(`${shop}-list`);
  list.innerHTML = '';
  for (const it of SHOPS[shop].items) {
    const b = el('button', `card${it.feature ? ' feature' : ''}`);
    b.innerHTML = `<div class="t"><span>${it.name}</span><span class="lv"></span></div><div class="d">${it.desc}</div><div class="fx"></div><div class="c"></div>`;
    b.addEventListener('click', () => { if (G.buyShop(shop, it.id)) { renderAll(); if (it.auto) renderAutos(); } });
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
  for (const shop of ['oc', 'arch', 'fab', 'quant', 'sing']) {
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
  renderTrack('sing-track', S().sings, singName, 5);
}

// ===================== 자동화 =====================
const autoRows = {};
function buildAutos() {
  const list = $('auto-list');
  for (const a of AUTOS) {
    const row = el('div', 'auto-row');
    const it = SHOPS[a.shop].byId[a.item];
    row.innerHTML = `<div class="auto-main"><div class="auto-name">${a.name}</div><div class="auto-desc">${a.desc}</div>
      <div class="auto-lock">${ico('lock')} ${SHOP_TITLE[a.shop]} 상점의 <b>${it.name}</b>로 해금</div></div>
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
  $('auto-chip').addEventListener('click', () => { S().auto.master = !S().auto.master; renderAutos(); toast(S().auto.master ? `${ico('robot')} 자동화 켜짐` : `${ico('pause')} 자동화 일시정지`); });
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
  chip.innerHTML = S().auto.master ? `${ico('robot')} 자동화 ${running}` : `${ico('pause')} 자동화 꺼짐`;
  chip.classList.toggle('off', !S().auto.master);
}

// ===================== 기록 =====================
function renderStats() {
  const now = Date.now(), s = S();
  const rows = [
    ['현재 초당 연산', fmt(G.rate())], ['수익 / 속도', `×${fmt(G.globalRev())} / ×${fmt(G.globalSpd())}`],
    ['이번 판 연산', fmt(s.runOps)], ['전체 누적 연산', fmt(s.totalOps)],
    ['이번 판 시간', fmtTime((now - s.runStart) / 1000)], ['총 플레이 시간', fmtTime((now - s.started) / 1000)],
    ['가동 중인 하드웨어', `${s.gens.reduce((a, b) => a + b, 0).toLocaleString('ko-KR')}대`], ['전체 배율', '×' + fmt(G.globalMult())],
    ['성능 = 클럭 × IPC', `${fmtGHz(G.clock())} × ${fmt(G.ipc())}`], ['오버클럭 (전체)', `${s.ocTotal}회`],
    ['아키텍처 변경 (전체)', `${s.archTotal}회`], ['공정 미세화 (전체)', `${s.shrinkTotal}회`],
    ['양자화 (전체)', `${s.quantTotal}회`], ['특이점 (전체)', `${s.singTotal}회`],
    ['누적 CP / 설계도', `${fmt(s.cpTotal)} / ${fmt(s.bpTotal)}`],
    ['누적 웨이퍼 / 큐비트 / 시냅스', `${fmt(s.wafersTotal)} / ${fmt(s.qubitsTotal)} / ${fmt(s.synTotal)}`],
    ['단계 보너스', `아키 ×${fmt(G.archMult())} · 공정 ×${fmt(G.nodeMult())} · 정밀도 ×${fmt(G.precMult())} · 특이점 ×${fmt(G.singMult())}`],
    ['산업혁명', `${s.revoCount}회 (1차 ${s.revoTiers[1] || 0} · 2차 ${s.revoTiers[2] || 0} · 3차 ${s.revoTiers[3] || 0} · 4차 ${s.revoTiers[4] || 0})`],
    ['업적 보너스', `+${fmtPct(G.achBonus())} (×${fmt(G.achMult())})`],
  ];
  $('stat-grid').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
}

// ===================== 업적 =====================
const fmtPct = (x) => `${Math.round(x * 100).toLocaleString('ko-KR')}%`;
let achDirty = true;
function buildAchs() {
  const list = $('ach-list');
  for (const a of ACHS) {
    const c = el('div', 'ach');
    c.title = a.desc;
    c.innerHTML = `<span class="ach-i">${ico(a.icon)}</span><div><b>${a.name}</b><small>${a.desc}</small></div><em>+${fmtPct(a.bonus)}</em>`;
    a._el = c;
    list.append(c);
  }
}
function renderAchs() {
  if (!achDirty) return;
  achDirty = false;
  let n = 0;
  for (const a of ACHS) { const got = !!S().ach[a.id]; n += got; a._el.classList.toggle('got', got); }
  const amp = G.lv('sing', 'amplify');
  $('ach-summary').innerHTML = `업적 <b>${n} / ${ACHS.length}</b> · 연산 <b class="c-rev">+${fmtPct(G.achBonus())}</b> (최종 생산 ×${fmt(G.achMult())})${amp ? ` · 업적 증폭 ×${(1 + 0.5 * amp).toFixed(1)} 적용` : ''}`;
}
// 전부 최대 구매: 비싼 하드웨어부터 최대로 사고, 그다음 싼 업그레이드부터
function buyAll() {
  let n = 0;
  for (let i = GENS.length - 1; i >= 0; i--) n += G.buyGen(i, -1) || 0;
  for (let k = 0; k < 500 && G.buyCheapestUpg(); k++) n++;
  if (n) { pulse($('btn-buyall')); renderAll(); }
}

// ===================== 산업혁명 =====================
const REVO_NAMES = { 1: ['1차 산업혁명', '증기기관이 돌기 시작했다'], 2: ['2차 산업혁명', '전기와 대량생산의 시대'], 3: ['3차 산업혁명', '컴퓨터와 자동화의 시대'], 4: ['4차 산업혁명', 'AI와 초연결의 시대'] };
const REVO_CLS = { 1: 'oc', 2: 'arch', 3: 'fab', 4: 'quant' };
// 산업혁명은 하단 전광판 속보로 알린다 (설명 포함, 두 바퀴 돈다)
function showRevolution(r) {
  const [name, sub] = REVO_NAMES[r.tier];
  const what = { 1: '오버클럭', 2: '아키텍처', 3: '팹', 4: '양자화' }[r.tier];
  const msg = `[속보] ${name} 발생! ${sub}. ${r.unit} +${fmt(r.amount)}를 얻고 ${G.REVO_SECS / 60}분 동안 수익 ×${G.REVO_BOOST}`
    + ` — ${what} 탭에서 ${r.unit}를 써 보세요. (산업혁명은 평균 1시간에 한 번, 지금까지 연 단계 중 하나가 골라져 그 단계 화폐를 크게 줍니다)`;
  breakNews(msg, `breaking t${r.tier}`, 2);
  flash(REVO_CLS[r.tier]);
  achDirty = true;
  renderAll();
}
function renderRevo() {
  const s = S(), on = s.revoT > 0;
  const open = G.revoOpen().map((r) => `${r.tier}차 ${r.unit}`).join(' · ');
  $('revo-count').textContent = s.revoCount ? `${s.revoCount}회` : '';
  $('revo-info').innerHTML = on
    ? `<b class="c-rev">산업혁명 가동 중!</b> 수익 ×${G.REVO_BOOST} · ${fmtTime(s.revoT)} 남음`
    : `가만히 있어도 <b>평균 1시간에 한 번</b> 일어나 그 단계 화폐를 크게 줍니다.<br>지금 일어날 수 있는 것: ${open}`
      + (s.revoLast ? `<br>지난 산업혁명: ${fmtTime((Date.now() - s.revoLast) / 1000)} 전` : '');
  $('revo-bar').hidden = !on;
  $('revo-fill').style.width = `${(s.revoT / G.REVO_SECS) * 100}%`;
  $('revo-card').classList.toggle('on', on);
}

// ===================== 머리글·카드 =====================
const cardEls = {};
function buildCards() {
  const wrap = $('prestige-cards');
  for (const ly of LAYERS) {
    const c = el('div', `prestige-card pc-${ly.key}`);
    c.innerHTML = `<div class="pc-head"><span>${ico(ly.icon)} ${ly.name}</span><span class="pc-count"></span></div><p class="pc-info"></p><button class="btn pbtn pbtn-${ly.key}" disabled>${ly.name}</button>`;
    c.querySelector('button').addEventListener('click', () => doPrestige(ly.key, true));
    wrap.append(c);
    cardEls[ly.key] = { c, count: c.querySelector('.pc-count'), info: c.querySelector('.pc-info'), btn: c.querySelector('button') };
  }
}
function renderGoal() {
  const pr = G.goalProgress(), lg = Math.log10(Math.max(1, S().totalOps));
  $('goal-target').textContent = fmt(L.GOAL);
  $('goal-fill').style.width = `${(pr * 100).toFixed(2)}%`;
  $('goal-pct').textContent = `${(pr * 100).toFixed(2)}%`;
  $('goal-sub').textContent = `누적 10^${lg.toFixed(1)} / 10^${Math.log10(L.GOAL)}`;
  $('goal').classList.toggle('done', pr >= 1);
  if (pr >= 1 && !S().goalDone) { S().goalDone = true; flash('quant'); toast(ico('target') + ' 목표 달성! 누적 연산 ' + fmt(L.GOAL) + '을 넘었어요', 'quant'); }
}
function renderHeader() {
  renderGoal();
  renderRevo();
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
  $('sing').textContent = singName(s.sings);
  $('syn-line').textContent = `시냅스 ${fmt(s.syn)}`;
  $('stat-sing').hidden = !LAYER_BY_KEY.sing.shown();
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
  $('tab-quant').hidden = !(S().quantTotal > 0 || G.canQuant());
  $('tab-sing').hidden = !(S().singTotal > 0 || G.canSing());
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
  if (activeTab === 'ach') renderAchs();
  $('ach-badge').textContent = `${Object.keys(S().ach).length}`;
}

// ===================== 저장 =====================
function save() { try { S().last = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S())); } catch (e) { /* 저장 불가 환경 */ } }
function setState(obj) { G = L.createGame(L.migrate(obj)); G.onPayout = onPayout; }
function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* 무시 */ }
  if (!raw) return;
  try {
    const obj = JSON.parse(raw);
    const old = !obj.v || obj.v < 2;
    setState(obj);
    if (old) setTimeout(() => toast('환생 단계가 4개로 바뀌어서 오버클럭 위 단계는 새로 시작합니다'), 500);
    if (obj.v === 2) setTimeout(() => toast('클릭이 사라지고 하드웨어가 주기마다 연산을 벌어오는 방식으로 바뀌었어요'), 700);
    const away = Math.min(G.offlineCap(), (Date.now() - S().last) / 1000);
    if (away > 10) {
      const earned = G.rate() * away;
      G.gain(earned);
      if (away >= 3600) S().flags.slept = true;
      setTimeout(() => toast(`${ico('moon')} 자리를 비운 ${fmtTime(away)} 동안 연산 ${fmt(earned)}을 처리했어요`), 300);
    }
  } catch (e) { console.error('저장 데이터 불러오기 실패', e); }
}
// ===================== 파일 저장/불러오기 =====================
// 저장 파일 = 저장 코드(진행 상태 JSON을 base64로) 한 줄짜리 텍스트 파일
const encodeSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(S()))));
function decodeSave(text) {
  text = String(text).trim();
  const obj = JSON.parse(text.startsWith('{') ? text : decodeURIComponent(escape(atob(text.replace(/\s+/g, '')))));
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.gens)) throw new Error('클럭 업! 저장 데이터가 아님');
  return obj;
}
function saveToFile() {
  save();
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  const name = `clockup_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.txt`;
  const url = URL.createObjectURL(new Blob([encodeSave()], { type: 'text/plain' }));
  const a = el('a'); a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`${ico('save')} ${name} 파일로 저장했어요`);
}
function loadFromFile(file) {
  if (file.size > 5e6) return toast('파일이 너무 커요. 클럭 업! 저장 파일이 맞나요?');
  const r = new FileReader();
  r.onload = () => applySave(r.result, `파일 "${file.name}"`);
  r.onerror = () => toast('파일을 읽지 못했어요');
  r.readAsText(file);
}
// 불러오기 전에 무엇으로 덮어쓰는지 보여주고 확인받는다
function applySave(text, from) {
  let obj;
  try { obj = decodeSave(text); } catch (e) { return toast(`${from}을(를) 불러올 수 없어요. 클럭 업! 저장 데이터가 아니에요`); }
  const when = obj.last ? new Date(obj.last).toLocaleString('ko-KR') : '알 수 없음';
  ask(`${from}에서 불러올까요?\n\n저장 시각: ${when}\n누적 연산: ${fmt(obj.totalOps || 0)}\n\n지금 진행 상태는 이 데이터로 바뀝니다.`, '불러오기', () => {
    setState(obj); save(); afterStateChange(); toast(`${ico('load')} 불러왔어요`);
  });
}
function afterStateChange() { achDirty = true; syncControls(); renderTracks(); renderAutos(); renderAll(); }

// ===================== 이벤트 =====================
function bind() {
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${t.dataset.tab}`));
    activeTab = t.dataset.tab;
    if (activeTab === 'auto') renderAutos();
    achDirty = true;
    renderTracks();
    renderAll();
  }));
  document.querySelectorAll('#buy-amt button').forEach((b) => b.addEventListener('click', () => {
    S().buyAmt = Number(b.dataset.n);
    syncControls();
    renderGens();
  }));
  $('opt-confirm').addEventListener('change', (e) => { S().confirm = e.target.checked; });

  $('btn-save').addEventListener('click', () => { save(); toast(`${ico('save')} 저장했어요`); });
  $('btn-file-save').addEventListener('click', saveToFile);
  $('btn-file-load').addEventListener('click', () => $('file-input').click());
  $('file-input').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) loadFromFile(f); });
  const drop = $('drop');
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loadFromFile(f); });
  drop.addEventListener('click', () => $('file-input').click());
  $('btn-export').addEventListener('click', () => {
    const code = encodeSave();
    $('save-text').value = code;
    $('save-text').select();
    try { navigator.clipboard.writeText(code).then(() => toast('저장 코드를 복사했어요'), () => toast('코드를 선택해 두었어요. 직접 복사해 주세요')); }
    catch (e) { toast('코드를 선택해 두었어요. 직접 복사해 주세요'); }
  });
  $('btn-import').addEventListener('click', () => {
    const code = $('save-text').value.trim();
    if (!code) return toast('저장 코드를 붙여넣어 주세요');
    applySave(code, '저장 코드');
  });
  $('btn-reset').addEventListener('click', () => {
    ask('정말 모든 진행을 지우고 처음부터 시작할까요? 되돌릴 수 없습니다.', '완전 초기화', () => {
      G = L.createGame(); G.onPayout = onPayout; save(); afterStateChange();
    });
  });
  $('btn-buyall').addEventListener('click', buyAll);
  document.addEventListener('keydown', (e) => {
    if (!$('modal').hidden) { if (e.key === 'Escape') $('modal-no').click(); return; }
    if (e.target.closest('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'm') buyAll();
    else if (k === 'a') $('auto-chip').click();
    else if ('12345'.includes(k) && k) doPrestige(LAYERS[Number(k) - 1].key, true);
  });
  window.addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}
function syncControls() {
  document.querySelectorAll('#buy-amt button').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) === S().buyAmt));
  $('opt-confirm').checked = S().confirm;
}
// HTML의 <i data-icon="이름"> 자리에 아이콘을 그려 넣는다
function paintIcons() { document.querySelectorAll('[data-icon]').forEach((e) => { e.outerHTML = ico(e.dataset.icon); }); }
// 전광판: 한 바퀴 돌 때마다 무작위 TMI(바로 전 것은 피함). 속보가 있으면 그것부터 보여준다
const newsQ = [];
let newsI = 0;
function setNews(text, cls = '') {
  const n = $('news');
  n.textContent = text;
  n.className = cls;
  n.style.animationDuration = `${Math.max(22, text.length * 0.3)}s`;   // 긴 글은 천천히
}
function nextNews() {
  if (newsQ.length) { const [t, c] = newsQ.shift(); setNews(t, c); return; }
  newsI = (newsI + 1 + Math.floor(Math.random() * (NEWS.length - 1))) % NEWS.length;
  setNews(NEWS[newsI]);
}
function breakNews(text, cls, times) {
  newsQ.length = 0;
  for (let k = 1; k < times; k++) newsQ.push([text, cls]);
  const n = $('news');
  setNews(text, cls);
  n.style.animation = 'none'; void n.offsetWidth; n.style.animation = '';   // 지금 바로 처음부터
}
function startNews() {
  newsI = Math.floor(Math.random() * NEWS.length);
  $('news').addEventListener('animationiteration', nextNews);
  setNews(NEWS[newsI]);
}

// ===================== 연출 =====================
// 입금이 들어오면: 그 하드웨어 줄에 +숫자, CPU 코어 깜빡임, 연산 숫자 튀기, 처리량 그래프에 기록
const FX = { income: 0, hist: [], lastBump: 0, coreQ: 0 };
function pulse(e) { e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); }
function onPayout(i, amt) {
  FX.income += amt;
  const r = genRows[i];
  r.pend += amt;
  FX.coreQ = Math.min(FX.coreQ + 1, 12);
  r.flash = performance.now();
}
function popRow(r, now) {
  if (!r.pend || r.row.hidden || activeTab !== 'hw') { r.pend = 0; return; }
  if (now - r.lastPop < (r.fast ? 400 : 120)) return;
  const f = el('span', 'pop', `+${fmt(r.pend)}`);
  r.bar.append(f);
  setTimeout(() => f.remove(), 900);
  r.pend = 0; r.lastPop = now;
}
let cores = [];
function buildRig() {
  const grid = $('cores');
  for (let k = 0; k < 16; k++) grid.append(el('i'));
  cores = [...grid.children];
}
function drawSpark() {
  const cv = $('spark'), ctx = cv.getContext('2d');
  const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
  if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const css = getComputedStyle(document.documentElement);
  const accent = css.getPropertyValue('--accent').trim() || '#38d6ff';
  ctx.strokeStyle = css.getPropertyValue('--line').trim() || '#26324a';
  ctx.lineWidth = 1;
  for (let y = 1; y < 4; y++) { ctx.beginPath(); ctx.moveTo(0, (h * y) / 4); ctx.lineTo(w, (h * y) / 4); ctx.stroke(); }
  const hs = FX.hist, N = 60;
  if (hs.length < 2) return;
  // 로그 눈금: 숫자가 몇 자리씩 커져도 그래프 모양이 살아있게
  const lg = hs.map((v) => Math.log10(v + 1));
  let lo = Math.min(...lg), hi = Math.max(...lg);
  if (hi - lo < 0.5) { const m = (hi + lo) / 2; lo = m - 0.25; hi = m + 0.25; }
  const X = (k) => w - ((hs.length - 1 - k) / (N - 1)) * w, Y = (v) => h - 4 - ((v - lo) / (hi - lo)) * (h - 10);
  ctx.beginPath();
  lg.forEach((v, k) => (k ? ctx.lineTo(X(k), Y(v)) : ctx.moveTo(X(k), Y(v))));
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineTo(X(lg.length - 1), h); ctx.lineTo(X(0), h); ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, accent + '55'); grad.addColorStop(1, accent + '00');
  ctx.fillStyle = grad; ctx.fill();
}
function sampleIncome() {
  FX.hist.push(FX.income * 2);   // 0.5초마다 → 초당
  FX.income = 0;
  if (FX.hist.length > 60) FX.hist.shift();
  const now = FX.hist[FX.hist.length - 1];
  $('mon-rate').textContent = `${fmt(now)}/초`;
  drawSpark();
}
let lastTickAt = performance.now();
function animate(now) {
  // 진행 막대: 마지막 계산 시점 이후 흐른 시간만큼 앞당겨 그려서 매끄럽게
  if (activeTab === 'hw') {
    const ahead = (now - lastTickAt) / 1000;
    for (let i = 0; i < genRows.length; i++) {
      const r = genRows[i];
      if (r.row.hidden) continue;
      if (S().gens[i] && !r.fast) r.fill.style.width = `${Math.min(1, S().prog[i] + ahead / r.ct) * 100}%`;
      else if (!S().gens[i]) r.fill.style.width = '0%';
      r.row.classList.toggle('hit', now - (r.flash || 0) < 160);
      popRow(r, now);
    }
  }
  // 코어 깜빡임
  if (FX.coreQ > 0 && cores.length) {
    const n = Math.ceil(FX.coreQ / 3);
    for (let k = 0; k < n; k++) {
      const c = cores[Math.floor(Math.random() * cores.length)];
      c.classList.add('on'); setTimeout(() => c.classList.remove('on'), 140 + Math.random() * 120);
    }
    FX.coreQ = Math.max(0, FX.coreQ - n * 3);
  }
  if (FX.income > 0 && now - FX.lastBump > 160) { pulse($('ops')); FX.lastBump = now; }
  requestAnimationFrame(animate);
}
// [이 온도 미만, 상태]
const TEMP_TIERS = [[45, '쾌적'], [70, '따뜻함'], [85, '뜨거움'], [100, '스로틀링 직전'], [183, '끓는점 돌파'], [327, '땜납이 녹는 중'], [1000, '납이 녹는 중'], [1538, '용암 수준'], [5500, '철이 녹는 중'], [1e9, '태양 표면 돌파']];
// 온도 글자색: 45°C부터 노랑 → 주황 → 빨강, 100°C를 넘으면 점점 짙고 번지는 빨강
function tempStyle(t) {
  if (t < 45) return { color: '', shadow: '', weight: '' };
  const hue = Math.max(0, 55 - (t - 45) * 0.55);              // 145°C에서 완전한 빨강
  const light = t < 145 ? 62 : Math.max(38, 62 - (t - 145) * 0.08);
  const glow = t < 100 ? 0 : Math.min(14, (t - 100) / 15);
  return { color: `hsl(${hue.toFixed(0)} 95% ${light.toFixed(0)}%)`, shadow: glow ? `0 0 ${glow.toFixed(1)}px hsl(0 100% 50% / .8)` : '', weight: t >= 100 ? '700' : '' };
}
function renderRig() {
  // 팬 회전: 생산이 커질수록 빨라진다 (로그 눈금, 0.15초~3초에 한 바퀴)
  const r = G.rate(), lg = Math.log10(r + 1);
  const dur = r > 0 ? Math.max(0.15, 3 / (1 + lg / 2)) : 0;
  $('fan').style.animationDuration = dur ? `${dur.toFixed(2)}s` : '0s';
  $('fan').classList.toggle('spin', dur > 0);
  const temp = G.temp();
  const tier = TEMP_TIERS.find((t) => temp < t[0]) || TEMP_TIERS[TEMP_TIERS.length - 1];
  $('temp').textContent = `${Math.round(temp).toLocaleString('ko-KR')}°C`;
  $('temp-state').textContent = tier[1];
  const ts = tempStyle(temp);
  for (const id of ['temp', 'temp-state']) Object.assign($(id).style, { color: ts.color, textShadow: ts.shadow, fontWeight: ts.weight });
  // 막대: 100°C까지 차오르고, 넘으면 꽉 찬 채로 깜빡인다
  $('temp-bar').style.width = `${Math.min(100, temp)}%`;
  $('temp-bar').classList.toggle('hot', temp > 75);
  $('temp-row').classList.toggle('boil', temp >= 100);
  $('chip').style.setProperty('--heat', Math.min(1, Math.max(0, (temp - 60) / 120)).toFixed(2));
  $('mon-clock').textContent = `${fmtGHz(G.clock())} · IPC ${fmt(G.ipc())}`;
  const busy = S().gens.reduce((a, b) => a + b, 0);
  $('mon-busy').textContent = busy ? `${busy.toLocaleString('ko-KR')}대 가동 중` : '가동 중인 하드웨어 없음';
}

// ===================== 루프 =====================
function tick() {
  const now = performance.now();
  const dt = Math.min(1, (now - lastTickAt) / 1000);
  lastTickAt = now;
  for (const [key, v] of G.step(dt)) {
    if (key === 'revo') showRevolution(v);
    else if (key === 'ach') { toast(`${ico('trophy')} 업적 달성: <b>${v.name}</b> · 연산 +${fmtPct(v.bonus)}`, 'ach'); achDirty = true; }
    else if (key !== 'oc') { renderTracks(); refreshTabs(); }
  }
}

paintIcons();
buildGens();
buildRig();
for (const shop of Object.keys(SHOPS)) buildShop(shop);
buildAutos();
buildCards();
buildAchs();
load();
bind();
startNews();
afterStateChange();
G.onPayout = onPayout;
setInterval(tick, 50);
setInterval(sampleIncome, 500);
setInterval(renderRig, 250);
requestAnimationFrame(animate);
setInterval(renderAll, 100);
setInterval(save, 10000);

// 콘솔 디버그용
window.ClockUp = { get G() { return G; }, get state() { return S(); }, save };
