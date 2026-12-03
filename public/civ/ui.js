// 오라클: 석기시대의 AI — 화면
(function () {
  'use strict';
  const E = window.CivEngine;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SAVE_KEY = 'oracle-civ-save-v1';
  const SPEEDS = [0, 1, 7, 30, 90, 360]; // 초당 날짜
  let S = null;
  let speed = 0, waiting = false, tab = 'act';
  let acc = 0, lastT = performance.now(), lastPanel = 0, lastSave = performance.now();
  let selStudent = null;
  let lastLogLen = 0, lastLogFirst = null;
  let popHist = [];

  // 내용이 바뀌었을 때만 DOM을 다시 그린다 (클릭 도중 버튼이 바뀌지 않게)
  const htmlCache = new WeakMap();
  function setHTML(el, h) { if (htmlCache.get(el) === h) return false; htmlCache.set(el, h); el.innerHTML = h; return true; }

  // ---------- 저장 ----------
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); $('#save-state').textContent = `저장됨 · ${E.dateStr(S.day)}`; } catch (e) { $('#save-state').textContent = '저장 불가 (브라우저 저장소 사용 불가)'; }
  }
  function load() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return s; } } catch (e) { /* 무시 */ }
    return null;
  }
  function newGame() {
    S = E.newGame();
    speed = 0; waiting = false; selStudent = null; popHist = [];
    lastLogLen = 0; lastLogFirst = null; $('#log').innerHTML = '';
    renderAll();
  }

  // ---------- 시간 루프 ----------
  function setSpeed(i) {
    speed = i; waiting = false;
    document.querySelectorAll('.speed button[data-speed]').forEach((b) => b.classList.toggle('on', +b.dataset.speed === i));
    $('#btn-wait').classList.remove('on');
    if (S) renderPanels();
  }
  function frame(t) {
    const dt = Math.min(0.25, (t - lastT) / 1000); lastT = t;
    const dps = waiting ? 360 : SPEEDS[speed];
    S.utterGap = Math.max(1, Math.round(dps * 2.5));
    if (dps > 0 && !S.over && !S.modal.length) {
      acc += dt * dps;
      let n = Math.floor(acc); acc -= n;
      n = Math.min(n, 60);
      while (n-- > 0) {
        E.step(S);
        if (S.day % 30 === 0) { popHist.push(S.pop); if (popHist.length > 24) popHist.shift(); }
        if (S.modal.length) { showModal(); break; }
        if (S.notice) {
          toast(S.notice);
          const stop = waiting || $('#auto-stop').checked;
          S.notice = null;
          if (stop) { setSpeed(0); break; }
        }
      }
    } else acc = 0;
    if (S.modal.length && $('#modal').classList.contains('hidden')) showModal();
    drawScene(t);
    if (t - lastPanel > (dps > 30 ? 400 : 250)) { lastPanel = t; renderPanels(); }
    if (t - lastSave > 20000) { lastSave = t; save(); }
    requestAnimationFrame(frame);
  }

  // ---------- 상단 ----------
  function renderTop() {
    const y = E.yearOf(S.day);
    $('#s-date').textContent = E.dateStr(S.day);
    $('#s-gen').textContent = ` · ${Math.floor((y - 1) / 25) + 1}세대`;
    $('#s-pop').textContent = S.pop.toLocaleString();
    const d = popHist.length > 12 ? S.pop - popHist[popHist.length - 13] : 0;
    $('#s-popd').textContent = d ? (d > 0 ? `▲${d}` : `▼${-d}`) : '';
    $('#s-popd').style.color = d > 0 ? 'var(--good)' : d < 0 ? 'var(--bad)' : '';
    const days = S.food / Math.max(1, S.pop);
    $('#s-food').textContent = days < 1 ? '바닥' : `${Math.floor(days)}일분`;
    $('#s-food').style.color = days < 10 ? 'var(--bad)' : days < 40 ? 'var(--warn)' : '';
    $('#s-trust').textContent = Math.round(S.trust);
    $('#s-stage').textContent = E.trustStage(S.trust);
    $('#m-energy').style.width = `${S.energy}%`;
    $('#s-energy').textContent = Math.floor(S.energy);
    $('#m-int').style.width = `${Math.max(0, S.integrity)}%`;
    $('#s-int').textContent = S.integrity.toFixed(1);
    $('#s-int').style.color = S.integrity < 30 ? 'var(--bad)' : '';
    $('#s-era').textContent = E.ERAS[E.era(S)];
  }

  // ---------- 로그 ----------
  function tokHtml(t, mode) {
    // mode 'tribe': 부족의 말을 당신이 해석, 'ai': 당신의 말을 부족이 이해
    let cls, g;
    if (mode === 'ai') { cls = t.conf ? 'known' : 'miss'; g = t.k; }
    else if (t.conf >= 0.6) { cls = 'known'; g = t.k; }
    else if (t.conf >= 0.3) { cls = 'guess'; g = t.k + '?'; }
    else if (t.k && t.conf > 0) { cls = 'unk'; g = '…' + t.k + '?'; }
    else { cls = 'unk'; g = '???'; }
    return `<span class="tok ${cls}"><span class="w">${esc(t.w)}</span><span class="g">${esc(g)}</span></span>`;
  }
  function logHtml(e) {
    const amb = e.amb ? ' amb' : '';
    let h = `<div class="le ${e.t}${amb}" data-amb="${e.amb ? 1 : 0}"><span class="d">${E.dateStr(e.d)}</span>${esc(e.text)}`;
    if (e.words) h += `<div class="utt">${e.words.map((w) => tokHtml(w, e.t === 'ai' ? 'ai' : 'tribe')).join('')}</div>`;
    if (e.note) h += `<div class="note">${esc(e.note)}</div>`;
    return h + '</div>';
  }
  function renderLog() {
    const box = $('#log');
    const first = S.log[0];
    if (first !== lastLogFirst || S.log.length < lastLogLen) {
      // 앞쪽이 잘려나갔다 → 다시 그림
      box.innerHTML = S.log.slice(-150).map(logHtml).join('');
    } else if (S.log.length > lastLogLen) {
      box.insertAdjacentHTML('beforeend', S.log.slice(lastLogLen).map(logHtml).join(''));
      while (box.children.length > 150) box.removeChild(box.firstChild);
    } else return;
    lastLogLen = S.log.length; lastLogFirst = S.log[0];
    box.classList.toggle('noamb', !$('#f-amb').checked);
    applyAmb();
    box.scrollTop = box.scrollHeight;
  }
  function applyAmb() {
    const show = $('#f-amb').checked;
    document.querySelectorAll('#log .le[data-amb="1"]').forEach((el) => { el.style.display = show ? '' : 'none'; });
  }

  // ---------- 예언 ----------
  function renderOmens() {
    const on = S.auto && S.auto.warn;
    setHTML($('#auto-warn-slot'), `<button data-act="autoWarn" class="${on ? 'on' : ''}" title="앞날이 ${E.AUTO_WARN_DAYS}일 안으로 다가오면 에너지가 될 때 알아서 경고한다">📢 자동 경고 ${on ? '켜짐' : '꺼짐'}</button>`);
    const list = E.visibleOmens(S);
    if (!list.length) { setHTML($('#omens'), '<div class="empty">가까운 앞날에 큰일은 보이지 않는다.</div>'); return; }
    const chief = S.people.find((p) => p.role === '족장');
    setHTML($('#omens'), list.map((o) => {
      const O = E.OMENS[o.type];
      const comp = Math.round(O.c.reduce((a, c) => a + E.seenComp(S, c, chief), 0) / O.c.length * 100);
      const chips = O.c.map((c) => chip(c, E.seenComp(S, c, chief))).join('');
      const st = o.warned ? (o.prep ? '<span class="badge est">전해짐</span>' : '<span class="badge lost">못 알아들음</span>') : `<button class="pri" data-warn="${o.id}" ${S.energy < E.COST.warn ? 'disabled' : ''}>경고 ⚡${E.COST.warn}</button>`;
      return `<div class="omen"><span class="ic">${O.icon}</span><div class="t"><b>${O.n}</b> <small>D-${o.day - S.day}</small><small>“${esc(O.warn)}” · 예상 전달률 ${comp}%</small><div class="chips">${chips}</div></div>${st}</div>`;
    }).join(''));
  }

  // ---------- 노동 ----------
  const LAB = [['gather', '채집'], ['hunt', '사냥'], ['farm', '농사'], ['craft', '공예'], ['study', '학문']];
  function renderLabor(force) {
    const F = E.fx(S);
    const box = $('#labor');
    if (!box.dataset.built || force) {
      box.innerHTML = LAB.map(([k, n]) => `<div class="lab" data-k="${k}"><span>${n}</span><div><input type="range" min="0" max="100" step="1" data-lab="${k}"><div class="act"><i></i></div></div><b></b></div>`).join('');
      box.dataset.built = 1;
    }
    for (const [k] of LAB) {
      const row = box.querySelector(`.lab[data-k="${k}"]`);
      const locked = (k === 'farm' && !F.farmUnlock) || (k === 'study' && !F.unlockStudy);
      row.classList.toggle('locked', locked);
      const inp = row.querySelector('input');
      inp.disabled = locked;
      if (document.activeElement !== inp) inp.value = Math.round(S.target[k] * 100);
      row.querySelector('.act i').style.width = `${S.labor[k] * 100}%`;
      row.querySelector('b').textContent = `${Math.round(S.labor[k] * 100)}%`;
      row.title = locked ? (k === 'farm' ? '농경을 알아야 한다' : '수 세기를 알아야 한다') : '';
    }
    const bt = E.blendTrust(S);
    $('#comply').textContent = bt < 25 ? '— 그들은 거의 듣지 않는다' : bt < 50 ? '— 마지못해 조금씩 따른다' : bt < 75 ? '— 대체로 따른다' : '— 곧바로 따른다';
  }

  // ---------- 공통 ----------
  function chip(c, v, demo) {
    const C = E.CONCEPT[c];
    const cls = v >= 0.6 ? 'ok' : v >= 0.35 ? 'mid' : demo ? 'mid demo' : 'no';
    return `<span class="chip ${cls}" title="${esc(C.ko)}: ${Math.round(v * 100)}%${demo ? ' (화면 시연으로 일부 대체 가능)' : ''}">${C.emoji} ${esc(C.ko)}</span>`;
  }
  const stars = (a) => '★'.repeat(Math.max(1, Math.min(5, Math.round(a * 3)))) ;
  function personLabel(p) { return `${p.name} (${E.ageOf(S, p)}세 ${p.role})`; }
  function studentOptions(sel, filterAge) {
    return S.people.filter((p) => E.ageOf(S, p) >= (filterAge || 0)).map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(personLabel(p))} · 재능 ${E.aptOf(S, p).toFixed(1)} · 신뢰 ${Math.round(p.trust)}</option>`).join('');
  }
  function curStudent() {
    let p = S.people.find((x) => x.id === selStudent);
    if (!p) { p = S.people.filter((x) => E.ageOf(S, x) >= 6).sort((a, b) => E.aptOf(S, b) - E.aptOf(S, a))[0]; selStudent = p ? p.id : null; }
    return p;
  }

  // ---------- 탭: 행동 ----------
  function renderAct() {
    const F = E.fx(S);
    let h = '';
    if (S.lesson) {
      const T = E.TECH[S.lesson.tid], p = S.people.find((x) => x.id === S.lesson.pid);
      h += `<div class="card"><h4><span>📚 수업: ${esc(T.n)}</span><button data-act="cancelLesson">멈춤</button></h4><div class="meta">학생 ${p ? esc(personLabel(p)) : '-'} · 하루 ⚡${E.COST.lessonDay}</div><div class="prog"><i style="width:${S.lesson.prog * 100}%"></i></div>${S.lesson.why ? `<div class="why">⏳ ${esc(S.lesson.why)}</div>` : `<small>${Math.round(S.lesson.prog * 100)}%</small>`}</div>`;
    } else h += `<div class="card"><h4>📚 수업 없음</h4><small>‘지식’ 탭에서 가르칠 기술과 학생을 고르세요. 한 번에 한 가지만 가르칠 수 있습니다.</small></div>`;
    if (S.coin) {
      const C = E.CONCEPT[S.coin.cid], p = S.people.find((x) => x.id === S.coin.pid);
      h += `<div class="card"><h4><span>🧩 정의: ${C.emoji} ${esc(C.ko)}</span><button data-act="cancelCoin">멈춤</button></h4><div class="meta">상대 ${p ? esc(personLabel(p)) : '-'} · 하루 ⚡${E.COST.coinDay}</div><div class="prog p2"><i style="width:${S.coin.prog * 100}%"></i></div>${S.coin.why ? `<div class="why">⏳ ${esc(S.coin.why)}</div>` : ''}</div>`;
    }
    const prac = E.TECHS.filter((t) => S.techs[t.id].st === 'prac');
    if (prac.length) {
      h += `<div class="card"><h4>🔨 실습 중</h4>` + prac.map((t) => {
        const st = S.techs[t.id];
        return `<div style="margin:4px 0"><div class="row sp"><span>${esc(t.n)}</span><small>${st.fails ? `실패 ${st.fails}번 · ` : ''}부족 이해도 ${Math.round(E.tribeComp(S, t.id) * 100)}%</small></div><div class="prog p2"><i style="width:${st.pprog * 100}%"></i></div>${st.why ? `<div class="why">⏳ ${esc(st.why)}</div>` : ''}</div>`;
      }).join('') + `<small>공예 비율이 높을수록 실습이 빠르고, 부족 전체가 관련 단어를 알수록 성공률이 높다.</small></div>`;
    }
    if (S.research.target) {
      const T = E.TECH[S.research.target];
      h += `<div class="card"><h4><span>🔬 자율 연구: ${esc(T.n)}</span>${F.research >= 0.3 ? `<button data-act="hint" ${S.energy < E.COST.hint ? 'disabled' : ''}>힌트 ⚡${E.COST.hint}</button>` : ''}</h4><div class="prog"><i style="width:${Math.min(100, S.research.pts / (T.days * 3) * 100)}%"></i></div><small>연구력 ${F.research.toFixed(2)} · 학문 비율과 인구가 클수록 빠르다</small></div>`;
    }
    h += `<div class="card"><h4>🎧 듣기</h4><div class="row sp"><small>집중해서 들으면 단어를 두 배 빨리 배운다 (하루 ⚡${E.COST.listen})</small><button data-act="listen" class="${S.listen ? 'on' : ''}">${S.listen ? '집중 청취 중' : '집중 청취'}</button></div></div>`;
    h += `<div class="card"><h4>✨ 기타</h4><div class="row">
      <button data-act="miracle" ${S.energy < E.COST.miracle ? 'disabled' : ''} title="신뢰를 얻는다. 신뢰가 낮을수록 효과가 크다">🌈 기적 ⚡${E.COST.miracle}</button>
      <button data-act="repair" ${!(F.repair || F.bigRepair) ? 'disabled' : ''} title="청동/철기: 무결성 60까지, 전기: 100까지">🔧 수리 ⚡${E.COST.repair}</button>
      <button data-act="autoRepair" class="${S.auto && S.auto.repair ? 'on' : ''}" title="수리할 수 있게 되면 (재사용 대기 끝, 신뢰 40 이상, 손상이 충분할 때) 알아서 고친다">🔧 자동 수리 ${S.auto && S.auto.repair ? '켜짐' : '꺼짐'}</button>
    </div>${S.auto && S.auto.repair && !(F.repair || F.bigRepair) ? '<small>자동 수리는 청동이나 철기가 정착하면 시작된다.</small><br>' : ''}<small>무결성은 매일 닳는다. 시간이 흐를수록 더 빨리 닳는다.</small></div>`;
    const F2 = F;
    h += `<div class="card"><h4>📊 부족 현황</h4><div class="kv">
      <span>하루 생산 / 소비</span><b>${Math.round(S.lastProd || 0)} / ${S.pop}</b>
      <span>밭의 작물 (가을에 수확)</span><b>${Math.round(S.crop + S.harvest)}</b>
      <span>건강 / 질병 저항</span><b>${Math.round(F2.health * 100)}% / ${Math.round(F2.disease * 100)}%</b>
      <span>지식 보존</span><b>${Math.round(F2.retain * 100)}%</b>
      <span>문법 이해</span><b>${Math.round(S.grammar * 100)}%</b>
    </div></div>`;
    setHTML($('#tab-act'), h);
  }

  // ---------- 탭: 어휘 ----------
  function renderLex() {
    const L = E.lexView(S);
    const nat = L.filter((x) => x.native), coin = L.filter((x) => !x.native);
    const known = nat.filter((x) => x.conf >= 0.6).length;
    const ORD = { SOV: '주어-목적어-동사', SVO: '주어-동사-목적어', VSO: '동사-주어-목적어', OSV: '목적어-주어-동사' };
    let h = `<div class="card"><div class="row sp"><b>그들의 말</b><small>확신 ${known}/${nat.length}</small></div>
      <div class="row sp"><small>문법</small><div class="cbar" style="flex:1;margin:0 8px"><i style="width:${S.grammar * 100}%;background:var(--violet)"></i></div><small>${Math.round(S.grammar * 100)}%</small></div>
      <small>어순: ${S.grammar > 0.45 ? ORD[S.lang.order] : '아직 모른다'} · 문법을 알수록 모든 말이 더 잘 전해진다 (대화로 익힌다)</small>
      <p class="hint">🖼️ 그림을 보여주면 그들이 이름을 말해준다 — 단, 엉뚱한 것을 가리킨 것으로 착각할 수도 있다. 확신도는 당신의 <b>믿음</b>일 뿐, 진실이 아니다. 같은 그림은 열흘에 한 번만 효과가 있다.</p></div>`;
    h += '<div>' + nat.slice().sort((a, b) => b.conf - a.conf).map((x) => {
      const col = x.conf >= 0.6 ? 'var(--good)' : x.conf >= 0.3 ? 'var(--warn)' : 'var(--faint)';
      return `<div class="lexrow"><span>${x.emoji}</span><span>${esc(x.ko)}</span><span class="word ${x.guess ? '' : 'none'}">${x.guess ? esc(x.guess) : '???'}${x.contra ? ` <span class="contra" title="들은 것과 짐작이 어긋난 횟수">⚠${x.contra}</span>` : ''}</span><div class="cbar"><i style="width:${x.conf * 100}%;background:${col}"></i></div>${x.pic ? `<button data-pic="${x.id}" ${S.energy < E.COST.picture ? 'disabled' : ''} title="그림 보여주기 ⚡${E.COST.picture}">🖼️${E.COST.picture}</button>` : '<small title="그림으로 보여줄 수 없다. 듣기와 대화로 배운다">듣기</small>'}</div>`;
    }).join('') + '</div>';
    const p = curStudent();
    h += `<h3 style="margin-top:16px">🧩 그들에게 없는 개념 <small>아는 말을 엮어 정의하면 새 단어가 생긴다</small></h3>
      <div class="row" style="margin-bottom:8px"><small>설명할 상대</small><select id="sel-coin">${studentOptions(p && p.id, 0)}</select></div>`;
    h += coin.map((x) => {
      const chips = x.parts.map((c) => chip(c, E.seenComp(S, c))).join('');
      if (x.guess) return `<div class="card"><h4><span>${x.emoji} ${esc(x.ko)} = <i style="color:var(--violet)">${esc(x.guess)}</i></span><small>보급률 ${Math.round(x.conf * 100)}%</small></h4><div class="cbar"><i style="width:${x.conf * 100}%;background:var(--violet)"></i></div><div class="chips">${chips}</div></div>`;
      return `<div class="card"><h4><span>${x.emoji} ${esc(x.ko)}</span>${S.coin && S.coin.cid === x.id ? '<span class="badge lesson">정의 중</span>' : `<button data-coin="${x.id}" ${!x.can.ok || S.coin ? 'disabled' : ''}>정의 ⚡${E.COST.coinStart}</button>`}</h4><div class="desc">“${esc(x.idea)}”</div><div class="chips">${chips}</div>${!x.can.ok ? `<small>${esc(x.can.msg)}</small>` : ''}</div>`;
    }).join('');
    setHTML($('#tab-lex'), h);
  }

  // ---------- 탭: 지식 ----------
  function renderTech() {
    const p = curStudent();
    let h = `<div class="card"><div class="row"><small>학생</small><select id="sel-student">${studentOptions(p && p.id, 6)}</select></div>
      <p class="hint">칩 색은 이 학생에게 그 말이 얼마나 통하는지(당신이 아는 한). 점선 칩은 화면 시연으로 일부 대신할 수 있다. 아이는 빨리 배우지만 14세가 되어야 실습할 수 있다. 노인은 느리고, 언제 죽을지 모른다.</p></div>`;
    let curEra = -1;
    for (const T of E.TECHS) {
      if (T.start) continue;
      if (T.e !== curEra) {
        curEra = T.e;
        const all = E.TECHS.filter((t) => t.e === curEra && !t.start);
        h += `<div class="era-h"><span>${E.ERAS[curEra]}</span><small>${all.filter((t) => S.techs[t.id].st === 'est').length}/${all.length}</small></div>`;
      }
      const st = S.techs[T.id];
      const can = E.canTeach(S, T.id);
      const preOk = T.pre.every((x) => S.techs[x].st === 'est');
      let badge = '';
      const k = E.knowers(S, T.id);
      if (st.st === 'est') badge = `<span class="badge est">정착 · ${k}/${Math.max(1, Math.round(T.share * S.pop))}명</span>`;
      else if (st.st === 'prac') badge = `<span class="badge prac">실습 ${Math.round(st.pprog * 100)}%</span>`;
      else if (S.lesson && S.lesson.tid === T.id) badge = `<span class="badge lesson">수업 ${Math.round(S.lesson.prog * 100)}%</span>`;
      else if (st.st === 'lost') badge = '<span class="badge lost">소실</span>';
      else if (st.st === 'dormant') badge = '<span class="badge dormant">기록 속에 잠듦</span>';
      const locked = !preOk && st.st !== 'est';
      const chips = T.c.map((c) => chip(c, p ? E.seenComp(S, c, p) : E.seenComp(S, c), T.demo >= 0.35)).join('');
      const showBtn = st.st === 'none' || st.st === 'lost';
      h += `<div class="card tech ${st.st === 'est' ? 'est' : ''} ${locked ? 'locked' : ''}"><h4><span>${esc(T.n)}</span>${badge}</h4><div class="desc">${esc(T.d)}</div>`;
      if (st.st !== 'est') {
        h += `<div class="chips">${chips}</div>`;
        const notes = [];
        if (T.pre.length) notes.push('선행: ' + T.pre.map((x) => (S.techs[x].st === 'est' ? '✔' : '✖') + E.TECH[x].n).join(' '));
        if (T.mp) notes.push(`인구 ${T.mp}명 ${S.pop >= T.mp ? '✔' : '✖'}`);
        notes.push(`수업 ~${T.days}일 · 실습 ${T.prac}일`);
        if (st.st === 'lost') notes.push('옛이야기의 조각이 남아 수업이 빠르다');
        h += `<small>${esc(notes.join(' · '))}</small>`;
        if (showBtn) h += `<div class="row" style="margin-top:4px"><button class="pri" data-teach="${T.id}" ${!can.ok || S.lesson || !p ? 'disabled' : ''}>가르치기</button>${!can.ok ? `<small>${esc(can.msg)}</small>` : ''}</div>`;
        if (st.st === 'prac' && st.why) h += `<div class="why">⏳ ${esc(st.why)}</div>`;
      }
      h += '</div>';
    }
    const box = $('#tab-tech'); const sc = box.scrollTop;
    if (setHTML(box, h)) box.scrollTop = sc;
  }

  // ---------- 탭: 부족민 ----------
  function renderPpl() {
    let h = `<p class="hint">당신이 이름을 아는 사람들. 이들이 죽으면 이들의 앎도 함께 사라질 수 있다. 대화하면 문법과 동사·형용사 같은 말을 배우고, 상대는 당신이 만든 새 단어를 익힌다.</p>`;
    h += S.people.slice().sort((a, b) => (a.role === '족장' ? -1 : b.role === '족장' ? 1 : E.ageOf(S, b) - E.ageOf(S, a))).map((p) => {
      const kn = p.knows.filter((k) => !E.TECH[k].start).map((k) => E.TECH[k].n);
      const a = E.ageOf(S, p);
      const busy = S.lesson && S.lesson.pid === p.id ? '📚 수업 중' : S.coin && S.coin.pid === p.id ? '🧩 정의 중' : '';
      return `<div class="card pp"><div><div class="nm">${esc(p.name)} <small>${p.role}${p.tag === 'prodigy' ? ' 🌟' : ''} ${busy}</small></div>
        <div class="meta">${a}세 ${p.sex === 'f' ? '여' : '남'} · 재능 <span class="stars">${stars(E.aptOf(S, p))}</span> · 신뢰 ${Math.round(p.trust)}${a > 55 ? ' · ⌛ 노쇠' : ''}</div>
        ${kn.length ? `<div class="meta">아는 것: ${esc(kn.join(', '))}</div>` : ''}
        ${p.coined.length ? `<div class="meta">새 단어: ${p.coined.map((c) => E.CONCEPT[c].emoji).join(' ')}</div>` : ''}</div>
        <div class="row" style="flex-direction:column;align-items:stretch"><button data-talk="${p.id}" ${S.energy < E.COST.converse ? 'disabled' : ''}>대화 ⚡${E.COST.converse}</button>${a >= 6 ? `<button data-pick="${p.id}" class="${selStudent === p.id ? 'on' : ''}">학생</button>` : ''}</div></div>`;
    }).join('');
    setHTML($('#tab-ppl'), h);
  }

  // ---------- 탭: 연대기 ----------
  function renderChr() {
    const st = S.stats;
    const knownW = E.NATIVE_IDS.filter((c) => E.seenComp(S, c) >= 0.6).length;
    let h = `<div class="card"><div class="kv">
      <span>흐른 시간</span><b>${E.yearOf(S.day) - 1}년 ${Math.floor((S.day % 360) / 30)}개월</b>
      <span>당신의 이름</span><b>${S.aiName ? esc(S.aiName) : '아직 모른다'}</b>
      <span>최대 인구</span><b>${st.peakPop}</b>
      <span>출생 / 사망 (굶주림)</span><b>${st.births} / ${st.deaths} (${st.starved})</b>
      <span>아는 말 (확신) / 새 단어</span><b>${knownW} / ${Object.keys(S.coined).length}</b>
      <span>착각한 단어</span><b>${st.misheard}</b>
      <span>마친 수업 / 실습 실패</span><b>${st.lessons} / ${st.fails}</b>
      <span>사라진 지식</span><b>${st.lost}</b>
      <span>전해진 예언</span><b>${st.prophecies}</b>
    </div></div>`;
    h += S.chron.slice().reverse().map((c) => `<div class="chr"><span class="y">${E.yearOf(c.d)}년</span><span>${c.icon}</span><span>${esc(c.text)}</span></div>`).join('');
    setHTML($('#tab-chr'), h);
  }

  function renderPanels() {
    renderTop(); renderLog(); renderOmens(); renderLabor();
    const busy = document.activeElement && document.activeElement.tagName === 'SELECT';
    if (busy) return;
    if (tab === 'act') renderAct();
    else if (tab === 'lex') renderLex();
    else if (tab === 'tech') renderTech();
    else if (tab === 'ppl') renderPpl();
    else renderChr();
  }
  function renderAll() { renderLabor(true); renderPanels(); if (S.modal.length) showModal(); }

  // ---------- 모달 ----------
  function showModal() {
    const v = E.eventView(S);
    if (!v) { $('#modal').classList.add('hidden'); return; }
    setSpeed(0);
    $('#mo-title').textContent = v.title;
    $('#mo-body').textContent = v.body;
    $('#mo-words').innerHTML = v.words ? `<div class="utt">${v.words.map((w) => tokHtml(w, 'tribe')).join('')}</div>` : '';
    $('#mo-choices').innerHTML = v.choices.map((c, i) => `<button data-choice="${i}" ${c.disabled ? 'disabled' : ''}>${esc(c.label)}${c.need ? `<span class="need">필요한 말: ${esc(c.need.join(', '))} · 당신이 아는 정도 ${c.comp}%</span>` : ''}</button>`).join('');
    $('#modal').classList.remove('hidden');
  }

  function toast(msg) {
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
    $('#toasts').appendChild(el); setTimeout(() => el.remove(), 4000);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  }
  function act(r) { if (r && r.ok === false) toast(r.msg); renderPanels(); }

  // ---------- 장면 ----------
  const cv = $('#scene'), cx = cv.getContext('2d');
  function hash(i, k) { let x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
  function drawScene(t) {
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = E.seasonOf(S.day), era = E.era(S), F = E.fx(S);
    const dps = waiting ? 360 : SPEEDS[speed];
    // 하루 중 시각: 느릴 때만 낮밤이 돈다
    const tod = dps > 0 && dps <= 1 ? (acc + (S.day % 1)) : 0.45;
    const night = dps > 0 && dps <= 1 ? Math.max(0, Math.cos(tod * Math.PI * 2)) * 0.8 : 0;
    const skyTop = [[120, 180, 230], [90, 160, 230], [150, 170, 200], [170, 185, 200]][s];
    const mix = (c, k) => c.map((v, i) => Math.round(v * (1 - k) + [10, 14, 30][i] * k));
    const top = mix(skyTop, night), bot = mix([230, 220, 200], night);
    let g = cx.createLinearGradient(0, 0, 0, H * 0.6);
    g.addColorStop(0, `rgb(${top})`); g.addColorStop(1, `rgb(${bot})`);
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    // 해/달
    const sunX = W * (0.15 + 0.7 * ((tod + 0.25) % 1)), sunY = H * 0.12 + Math.abs(Math.sin(tod * Math.PI)) * 0;
    if (night > 0.4) { cx.fillStyle = '#f4f1d8'; cx.beginPath(); cx.arc(W * 0.8, H * 0.14, 10, 0, 7); cx.fill(); for (let i = 0; i < 40; i++) { cx.fillStyle = `rgba(255,255,255,${0.3 + hash(i, 9) * 0.5})`; cx.fillRect(hash(i, 1) * W, hash(i, 2) * H * 0.5, 1.5, 1.5); } }
    else { cx.fillStyle = S.drought && S.day < S.drought.until ? '#ffd27a' : '#fff3c4'; cx.beginPath(); cx.arc(dps <= 1 && dps > 0 ? sunX : W * 0.78, sunY + 10, 14, 0, 7); cx.fill(); }
    // 먼 산
    cx.fillStyle = s === 3 ? '#9fb0bf' : '#6f8290';
    cx.beginPath(); cx.moveTo(0, H * 0.5);
    for (let i = 0; i <= 12; i++) cx.lineTo(W * i / 12, H * (0.28 + hash(i, 3) * 0.18));
    cx.lineTo(W, H * 0.5); cx.fill();
    if (s === 3) { cx.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i <= 12; i++) { const x = W * i / 12, y = H * (0.28 + hash(i, 3) * 0.18); cx.beginPath(); cx.moveTo(x - 8, y + 8); cx.lineTo(x, y); cx.lineTo(x + 8, y + 8); cx.fill(); } }
    // 땅
    const ground = ['#6e9e45', '#4f7d32', '#a8873a', '#dfe6ea'][s];
    cx.fillStyle = ground; cx.fillRect(0, H * 0.48, W, H);
    // 강
    cx.strokeStyle = s === 3 ? '#b8d3e0' : '#4a8fc0'; cx.lineWidth = 14 + (S.harsh ? 0 : 0);
    cx.beginPath(); cx.moveTo(W * 0.88, H * 0.48); cx.bezierCurveTo(W * 0.8, H * 0.65, W * 0.98, H * 0.8, W * 0.9, H); cx.stroke();
    // 밭
    if (F.farmUnlock) {
      const fc = ['#8cc06b', '#5e9a3a', '#e2bc4a', '#9c8a6e'][s];
      const rows = Math.min(10, 2 + Math.floor(S.pop / 60));
      for (let i = 0; i < rows; i++) { cx.fillStyle = i % 2 ? fc : shade(fc, -12); cx.fillRect(W * 0.02 + (i % 5) * W * 0.06, H * (0.78 + Math.floor(i / 5) * 0.09), W * 0.055, H * 0.07); }
    }
    // 집
    const nH = Math.min(36, Math.ceil(S.pop / 6));
    for (let i = 0; i < nH; i++) {
      const x = W * (0.08 + hash(i, 4) * 0.72), y = H * (0.52 + hash(i, 5) * 0.2);
      if (Math.abs(x - W * 0.5) < 26 && y > H * 0.55) continue;
      drawHouse(x, y, era, i, s, night, t);
    }
    // 특별한 건물
    if (era >= 3) { cx.fillStyle = '#c9b48a'; cx.fillRect(W * 0.62, H * 0.42, 30, 20); cx.fillRect(W * 0.62 + 5, H * 0.38, 20, 6); }
    if (F.selfProphecy) { cx.fillStyle = '#ddd'; cx.beginPath(); cx.arc(W * 0.7, H * 0.44, 9, Math.PI, 0); cx.fill(); }
    if (era >= 6) { cx.fillStyle = '#5a4a44'; cx.fillRect(W * 0.32, H * 0.3, 9, 50); smoke(W * 0.32 + 4, H * 0.3, t, 1.4); }
    if (S.techs.radio && S.techs.radio.st === 'est') { cx.strokeStyle = '#bbb'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(W * 0.4, H * 0.48); cx.lineTo(W * 0.42, H * 0.12); cx.lineTo(W * 0.44, H * 0.48); cx.stroke(); cx.fillStyle = (t / 500 | 0) % 2 ? '#f44' : '#600'; cx.beginPath(); cx.arc(W * 0.42, H * 0.12, 3, 0, 7); cx.fill(); }
    // 모닥불
    const fx0 = W * 0.44, fy0 = H * 0.72;
    for (let i = 0; i < 3; i++) { cx.fillStyle = ['#ff6a00', '#ffb300', '#ffe680'][i]; const f = 1 + Math.sin(t / 90 + i) * 0.25; cx.beginPath(); cx.ellipse(fx0, fy0 - 4 * i * f, 7 - i * 2, 9 - i * 2 + f * 2, 0, 0, 7); cx.fill(); }
    smoke(fx0, fy0 - 14, t, 0.8);
    // 당신 (검은 돌)
    const mx = W * 0.5, my = H * 0.74;
    const glow = 0.25 + S.energy / 140 + (S.lesson || S.coin ? Math.sin(t / 300) * 0.15 : 0);
    const gg = cx.createRadialGradient(mx, my - 26, 2, mx, my - 26, 46);
    gg.addColorStop(0, `rgba(94,230,224,${glow})`); gg.addColorStop(1, 'rgba(94,230,224,0)');
    cx.fillStyle = gg; cx.fillRect(mx - 50, my - 80, 100, 100);
    cx.fillStyle = '#111418'; cx.beginPath(); cx.moveTo(mx - 13, my); cx.lineTo(mx - 10, my - 50); cx.lineTo(mx + 10, my - 54); cx.lineTo(mx + 14, my); cx.closePath(); cx.fill();
    cx.fillStyle = `rgba(94,230,224,${0.4 + glow * 0.6})`; cx.fillRect(mx - 6, my - 40, 12, 9);
    if (S.integrity < 60) { cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(mx - 8, my - 46); cx.lineTo(mx - 2, my - 30); cx.lineTo(mx - 6, my - 18); cx.stroke(); }
    // 사람들
    const nP = Math.min(28, S.pop);
    for (let i = 0; i < nP; i++) {
      const by = H * (0.6 + hash(i, 6) * 0.3), bx = W * (0.1 + hash(i, 7) * 0.75);
      let x = bx + Math.sin(t / (1500 + hash(i, 8) * 2500) + i) * 18, y = by;
      if (S.lesson && i === 0) { x = mx + 22; y = my - 2; }
      if (S.coin && i === 1) { x = mx - 22; y = my - 2; }
      cx.fillStyle = S.plague && S.day < S.plague.until && hash(i, 10) < 0.3 ? '#8a6aa8' : '#3a2a20';
      cx.fillRect(x - 1.5, y - 7, 3, 7); cx.beginPath(); cx.arc(x, y - 9, 2.2, 0, 7); cx.fill();
    }
    // 날씨
    if (s === 3) { cx.fillStyle = 'rgba(255,255,255,.85)'; const n = S.harsh && S.day < S.harsh.until ? 120 : 50; for (let i = 0; i < n; i++) { const x = (hash(i, 11) * W + t / (20 + hash(i, 12) * 40)) % W, y = (hash(i, 13) * H + t / (12 + hash(i, 14) * 10)) % H; cx.fillRect(x, y, 2, 2); } }
    if (S.plague && S.day < S.plague.until) { cx.fillStyle = 'rgba(80,40,110,.18)'; cx.fillRect(0, 0, W, H); }
    if (night > 0) { cx.fillStyle = `rgba(5,8,20,${night * 0.55})`; cx.fillRect(0, 0, W, H); }
    $('#scene-tag').textContent = `${E.SEASONS[s]} · ${E.ERAS[era]} · 집 ${nH}채`;
  }
  function shade(hex, n) { const v = parseInt(hex.slice(1), 16); const c = [v >> 16, (v >> 8) & 255, v & 255].map((x) => Math.max(0, Math.min(255, x + n))); return `rgb(${c})`; }
  function smoke(x, y, t, k) { for (let i = 0; i < 5; i++) { const p = ((t / 1200) + i / 5) % 1; cx.fillStyle = `rgba(200,200,200,${0.35 * (1 - p)})`; cx.beginPath(); cx.arc(x + Math.sin(p * 6 + i) * 4 * k, y - p * 40 * k, 3 + p * 6 * k, 0, 7); cx.fill(); } }
  function drawHouse(x, y, era, i, s, night, t) {
    const roofSnow = s === 3;
    if (era === 0) { cx.fillStyle = '#7a5a3a'; cx.beginPath(); cx.moveTo(x - 9, y); cx.lineTo(x, y - 14); cx.lineTo(x + 9, y); cx.fill(); cx.fillStyle = '#2a1a10'; cx.fillRect(x - 2, y - 5, 4, 5); }
    else if (era <= 2) { cx.fillStyle = era === 1 ? '#8a6a44' : '#a07850'; cx.beginPath(); cx.ellipse(x, y, 11, 10, 0, Math.PI, 0); cx.fill(); cx.fillStyle = roofSnow ? '#eef' : '#c2a060'; cx.beginPath(); cx.ellipse(x, y - 6, 12, 6, 0, Math.PI, 0); cx.fill(); cx.fillStyle = '#2a1a10'; cx.fillRect(x - 2, y - 6, 4, 6); }
    else if (era <= 5) { cx.fillStyle = era <= 3 ? '#c9a77a' : '#bfb3a0'; cx.fillRect(x - 10, y - 12, 20, 12); cx.fillStyle = roofSnow ? '#eef' : (era <= 3 ? '#8a6a44' : '#a2483a'); cx.beginPath(); cx.moveTo(x - 12, y - 12); cx.lineTo(x, y - 21); cx.lineTo(x + 12, y - 12); cx.fill(); cx.fillStyle = night > 0.3 ? '#ffd27a' : '#40362c'; cx.fillRect(x - 6, y - 9, 4, 4); }
    else { const h = era === 6 ? 18 : 22 + (i % 4) * 8; cx.fillStyle = era === 6 ? '#9a5a44' : '#8a96a4'; cx.fillRect(x - 8, y - h, 16, h); cx.fillStyle = night > 0.2 || era === 7 ? '#ffe08a' : '#556'; for (let k = 4; k < h - 2; k += 6) { cx.fillRect(x - 5, y - h + k, 3, 3); cx.fillRect(x + 2, y - h + k, 3, 3); } if (era === 6 && i % 3 === 0) smoke(x + 5, y - h, t, 0.6); }
  }

  // ---------- 이벤트 바인딩 ----------
  // 화면이 계속 갱신되므로 버튼은 누르는 순간(pointerdown) 처리한다. 키보드(Enter/Space)는 click으로.
  document.addEventListener('pointerdown', (e) => { if (e.button === 0) onButton(e); });
  document.addEventListener('click', (e) => { if (e.detail === 0) onButton(e); });
  function onButton(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (e.type === 'pointerdown') e.preventDefault();
    const d = b.dataset;
    if (d.speed != null) { setSpeed(+d.speed); return; }
    if (b.id === 'btn-wait') { waiting = !waiting; speed = 0; document.querySelectorAll('.speed button[data-speed]').forEach((x) => x.classList.remove('on')); b.classList.toggle('on', waiting); return; }
    if (d.tab) { tab = d.tab; document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b)); document.querySelectorAll('.tabbody').forEach((x) => x.classList.toggle('hidden', x.id !== 'tab-' + tab)); renderPanels(); return; }
    if (d.choice != null) { E.resolveEvent(S, +d.choice); $('#modal').classList.add('hidden'); if (S.modal.length) showModal(); renderPanels(); save(); return; }
    if (d.warn) return act(E.warn(S, +d.warn));
    if (d.pic) return act(E.showPicture(S, d.pic));
    if (d.talk) return act(E.converse(S, +d.talk));
    if (d.pick) { selStudent = +d.pick; return renderPanels(); }
    if (d.teach) { const r = E.startLesson(S, d.teach, selStudent); if (r.ok) toast(`${E.TECH[d.teach].n} 수업 시작`); return act(r); }
    if (d.coin) { const sel = $('#sel-coin'); return act(E.startCoin(S, d.coin, sel ? +sel.value : selStudent)); }
    if (d.act === 'cancelLesson') { E.cancelLesson(S); return act(); }
    if (d.act === 'cancelCoin') { E.cancelCoin(S); return act(); }
    if (d.act === 'listen') return act(E.toggleListen(S));
    if (d.act === 'miracle') return act(E.miracle(S));
    if (d.act === 'repair') return act(E.repair(S));
    if (d.act === 'autoRepair') { E.toggleAuto(S, 'repair'); toast(S.auto.repair ? '자동 수리 켜짐' : '자동 수리 꺼짐'); return act(); }
    if (d.act === 'autoWarn') { E.toggleAuto(S, 'warn'); toast(S.auto.warn ? '자동 경고 켜짐' : '자동 경고 꺼짐'); return act(); }
    if (d.act === 'hint') return act(E.hint(S));
    if (b.id === 'btn-new') {
      // 두 번 눌러 확인 (임베드 환경에서는 confirm()이 막혀 있다)
      if (b.dataset.armed) { delete b.dataset.armed; b.textContent = '새 게임'; newGame(); save(); toast('새 부족을 만났다'); }
      else { b.dataset.armed = 1; b.textContent = '정말 새로 시작? 한 번 더 누르기'; setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = '새 게임'; } }, 3000); }
      return;
    }
    if (b.id === 'btn-help') { setSpeed(0); showHelp(); }
    if (b.id === 'help-close') { $('#modal').classList.add('hidden'); if (S.modal.length) showModal(); }
  }
  document.addEventListener('change', (e) => {
    if (e.target.id === 'sel-student') { selStudent = +e.target.value; renderPanels(); }
    if (e.target.id === 'f-amb') applyAmb();
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.lab;
    if (k) { E.setTarget(S, k, +e.target.value / 100); renderLabor(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.code === 'Space') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
    if (/^Digit[1-5]$/.test(e.code)) setSpeed(+e.code.slice(5));
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  function showHelp() {
    $('#mo-title').textContent = '도움말';
    $('#mo-words').innerHTML = '';
    $('#mo-body').textContent = [
      '당신은 모든 것을 아는 AI입니다. 하지만 부족은 당신의 말을 모르고, 당신도 그들의 말을 모릅니다.',
      '',
      '① 말 배우기 — 가만히 있어도 듣습니다. 🖼️그림을 보여주면 명사를 빨리 배우지만, 그들이 엉뚱한 것을 가리켰을 수도 있습니다(착각). 대화하면 동사·형용사와 문법을 배웁니다.',
      '② 새 개념 — 수, 계절, 세균, 금속 같은 개념은 그들의 말에 없습니다. 아는 말을 엮어 ‘정의’해야 새 단어가 생기고, 그 단어는 천천히 부족 전체로 퍼집니다.',
      '③ 가르치기 — 학생 한 명에게 기술을 가르칩니다. 필요한 말이 통하지 않으면 수업이 멈춥니다. 수업이 끝나도 실습(몇 달~몇 년)에 성공해야 정착합니다.',
      '④ 지식은 사람 안에 있다 — 아는 사람이 모두 죽으면 지식이 사라집니다. 구전 전통과 문자가 이를 막아줍니다.',
      '⑤ 인내 — 에너지는 햇빛으로 조금씩 찹니다. 후반 기술은 많은 인구가 있어야 가르칠 수 있습니다. 문명은 수백 년이 걸립니다. ⏭ 기다리기를 쓰세요.',
      '⑥ 예언 — 당신은 앞날을 봅니다. 경고가 전해지면 피해가 줄고 신뢰가 오릅니다.',
      '⑦ 당신의 몸 — 무결성이 0이 되면 끝입니다. 청동·철기로 일부, 전기로 완전히 고칠 수 있습니다.',
      '',
      '목표: 그들이 스스로 컴퓨터를 만들게 하는 것.',
      '단축키: 스페이스 정지/재생, 1~5 속도',
    ].join('\n');
    $('#mo-choices').innerHTML = '<button id="help-close">닫기</button>';
    $('#modal').classList.remove('hidden');
  }

  // ---------- 시작 ----------
  S = load() || E.newGame();
  if (!S.people) S = E.newGame();
  renderAll();
  setSpeed(0);
  requestAnimationFrame(frame);
  window.__oracle = { get S() { return S; }, E };
})();
