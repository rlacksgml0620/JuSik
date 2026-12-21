// 오라클: 석기시대의 AI — 화면 v3 (턴제 · 해독 · 문장 조립 · 수업 · 건설 · 저장 슬롯)
(function () {
  'use strict';
  const E = window.CivEngine;
  const D = window.CivData;
  const VSET = new Set(D.VERBS), ASET = new Set(D.ADJS);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SLOT_N = 3, KEY = (n) => `oracle-civ-v3-slot-${n}`, META = (n) => `oracle-civ-v3-meta-${n}`, ACTIVE = 'oracle-civ-v3-active';
  const LANG_NAME = { home: '부족의 말', nb: '이방인의 말' };

  let S = null;
  let tab = 'act', ctab = 'feed', feedFilter = 'open', noteLang = 'home';
  let running = false;
  let sheet = null; // { kind: 'word'|'compose'|'result', ... }
  let selStudent = null, selTech = null, selCoin = null, selPic = null, selTalk = null;
  let selStudents = [], selWordP = null, selWordC = null, slot = 1;

  // ---------- 저장: 슬롯 3개 ----------
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } },
  };
  function metaOf(s) { return { turn: s.turn, date: E.dateStr(s.day), pop: s.pop, era: E.ERAS[E.era(s)], ok: E.okCount(s), over: s.over ? (s.over.win ? '승리' : '끝') : null, at: Date.now() }; }
  function save() {
    const ok = ls.set(KEY(slot), JSON.stringify(S)) && ls.set(META(slot), JSON.stringify(metaOf(S))) && ls.set(ACTIVE, String(slot));
    $('#save-state').textContent = ok ? `슬롯 ${slot} 저장됨 · ${S.turn}턴` : '저장 불가 (브라우저 저장소 사용 불가)';
  }
  function readSlot(n) {
    const raw = ls.get(KEY(n)); if (!raw) return null;
    try { const s = JSON.parse(raw); return s && s.v === 3 && s.langs && s.lessons ? s : null; } catch (e) { return null; }
  }
  function readMeta(n) { try { return JSON.parse(ls.get(META(n)) || 'null'); } catch (e) { return null; } }
  function load() {
    const a = +(ls.get(ACTIVE) || 1); slot = a >= 1 && a <= SLOT_N ? a : 1;
    return readSlot(slot);
  }
  function resetSel() { running = false; sheet = null; selStudent = selTech = selCoin = selPic = selTalk = selWordP = selWordC = null; selStudents = []; noteLang = 'home'; ctab = 'feed'; feedFilter = 'open'; }
  function newGame() { S = E.newGame(); resetSel(); renderAll(); save(); toast(`슬롯 ${slot}에서 새 게임 — 새로운 부족, 새로운 언어`, 'n'); }
  function loadSlot(n) {
    const s = readSlot(n);
    slot = n; ls.set(ACTIVE, String(n)); resetSel();
    if (s) { S = s; if (!S.inTurn && !S.over) running = true; renderAll(); save(); toast(`슬롯 ${n} 불러옴 · ${S.turn}턴`, 'n'); }
    else newGame();
  }
  function resetAll() {
    for (let n = 1; n <= SLOT_N; n++) { ls.del(KEY(n)); ls.del(META(n)); }
    ls.del(ACTIVE); ls.del('oracle-civ-save-v2');
    slot = 1; newGame(); toast('모든 저장을 지우고 처음부터 시작한다', 'n');
  }
  function slotsSheet() {
    let h = `<h2>💾 저장 슬롯</h2><p class="desc">게임마다 부족·언어(소리, 철자, 어순, 문법)가 새로 정해진다. 슬롯 세 개에 서로 다른 세계를 저장해 둘 수 있다. 진행은 행동할 때마다 자동 저장된다.</p>`;
    for (let n = 1; n <= SLOT_N; n++) {
      const m = n === slot ? metaOf(S) : readMeta(n);
      const has = n === slot || !!ls.get(KEY(n));
      h += `<div class="card slot ${n === slot ? 'cur' : ''}"><h4><span>슬롯 ${n}${n === slot ? ' · 지금 플레이 중' : ''}</span><small>${m && has ? `${m.turn}턴 · ${esc(m.date)}` : '비어 있음'}</small></h4>
        ${m && has ? `<small>${esc(m.era)} · 인구 ${m.pop} · 확인한 단어 ${m.ok}${m.over ? ' · ' + m.over : ''}</small>` : ''}
        <div class="row" style="margin-top:6px">${n !== slot ? `<button class="pri" data-slot-load="${n}">${has ? '불러오기' : '여기서 새 게임'}</button>` : ''}
        ${has ? `<button data-slot-new="${n}" class="${sheet.armed === 'n' + n ? 'warn' : ''}">${sheet.armed === 'n' + n ? '정말? 다시 누르기' : '이 슬롯에 새 게임'}</button>` : ''}
        ${has && n !== slot ? `<button data-slot-del="${n}" class="${sheet.armed === 'd' + n ? 'warn' : ''}">${sheet.armed === 'd' + n ? '정말 지울까?' : '지우기'}</button>` : ''}</div></div>`;
    }
    h += `<div class="row sheet-foot"><button data-act="resetAll" class="${sheet.armed === 'reset' ? 'warn' : ''}">${sheet.armed === 'reset' ? '정말 모두 지울까? 다시 누르기' : '🗑️ 초기화 (모든 슬롯 지우기)'}</button><span style="flex:1"></span><button class="pri" data-act="closeSheet">닫기</button></div>`;
    return h;
  }

  // ---------- 공통 조각 ----------
  const C = (c) => E.CONCEPT[c];
  function glossHtml(lang, w) {
    const g = E.glossFor(S, lang, w);
    if (!g) return '<span class="g">?</span>';
    return `<span class="g">${g.e} ${esc(g.k)}${g.ok ? ' ✓' : ''}</span>`;
  }
  function tokCls(lang, w) { const g = E.glossFor(S, lang, w); return g ? (g.ok ? 'ok' : 'guess') : 'unk'; }
  function tokBtn(lang, w, extra) {
    return `<button class="tok ${tokCls(lang, w)} ${extra || ''}" data-word="${esc(w)}" data-lang="${lang}"><span class="w">${esc(w)}</span>${glossHtml(lang, w)}</button>`;
  }
  function stBadge(s) {
    if (s.st === 'solved') return '<span class="badge est">✓ 해독</span>';
    if (s.st === 'wrong') return '<span class="badge lost">✗ 어딘가 틀렸다</span>';
    const N = S.notes[s.lang];
    const n = s.toks.filter((t) => N[t.w]).length;
    return `<span class="badge">${n}/${s.toks.length}</span>`;
  }
  const KIND = { amb: '', obs: '👂', talk: '💬', pic: '🖼️', story: '📜', nb: '🏕️' };
  function sceneHtml(s, hl) {
    return `<div class="scn ${s.st} ${s.isNew ? 'new' : ''} k-${s.kind}" data-scene="${s.id}">
      <div class="sh"><span class="se">${s.e}</span><span class="st">${KIND[s.kind] ? KIND[s.kind] + ' ' : ''}${esc(s.t)}</span>${stBadge(s)}</div>
      <div class="utt">${s.toks.map((t) => tokBtn(s.lang, t.w, (hl && t.w === hl ? 'hl ' : '') + (s.probe === t.w ? 'bad' : ''))).join('')}</div>
      ${s.st === 'wrong' && !hl ? (s.probe ? `<small class="why">🔍 “${esc(s.probe)}”의 뜻이 틀렸다</small>` : `<button class="probe" data-probe="${s.id}" ${canAp(1) ? '' : 'disabled'}>🔍 어디가 틀렸지? ⚡1</button>`) : ''}</div>`;
  }
  function noteWord(lang, c) {
    if (lang === 'home' && S.coined[c]) return S.coined[c].word;
    let best = null, bs = -1;
    for (const [w, n] of Object.entries(S.notes[lang] || {})) if (n.c === c) { const sc = (n.ok ? 1000 : 0) + (S.heard[lang][w] || 0); if (sc > bs) { bs = sc; best = w; } }
    return best;
  }
  function cchip(lang, c) {
    const w = noteWord(lang, c);
    const g = w ? E.glossFor(S, lang, w) : null;
    const cls = !C(c).native && lang === 'home' ? (S.coined[c] ? 'ok' : 'no') : g ? (g.ok ? 'ok' : 'mid') : 'no';
    const title = cls === 'ok' ? `“${w}”` : cls === 'mid' ? `“${w}” (짐작)` : !C(c).native ? '아직 없는 말 — 새 단어로 정의해야 한다' : '노트에 이 뜻의 말이 없다';
    return `<span class="chip ${cls}" title="${esc(title)}">${C(c).emoji} ${esc(C(c).ko)}${w ? ` <i>${esc(w)}</i>` : ''}</span>`;
  }
  const apTxt = (n) => `⚡${n}`;
  const canAp = (n) => S.ap >= n && !running;
  const stars = (a) => '★'.repeat(Math.max(1, Math.min(5, Math.round(a * 3))));
  function personOpts(sel, minAge) {
    return S.people.filter((p) => E.ageOf(S, p) >= (minAge || 0)).map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)} (${E.ageOf(S, p)}세 ${p.role}, 재능 ${E.aptOf(S, p).toFixed(1)}, ${esc(p.traits.join('·'))})</option>`).join('');
  }

  // ---------- 상단 ----------
  function renderTop() {
    const era = E.era(S);
    $('#s-date').textContent = E.dateStr(S.day);
    $('#s-turn').textContent = `${S.turn}턴`;
    $('#s-pop').textContent = S.pop;
    $('#s-food').textContent = `${Math.round(S.food / Math.max(1, S.pop))}일`;
    $('#s-trust').textContent = Math.round(S.trust);
    $('#s-stage').textContent = E.trustStage(S.trust);
    const cap = E.apCap(S);
    $('#s-ap').innerHTML = Array.from({ length: cap }, (_, i) => `<i class="${i < S.ap ? 'on' : ''}"></i>`).join('') + `<b>${S.ap}/${cap}</b>`;
    $('#m-int').style.width = `${Math.max(0, S.integrity)}%`;
    $('#s-int').textContent = Math.round(S.integrity);
    $('#s-era').textContent = E.ERAS[era];
    const b = $('#btn-end');
    b.disabled = running || !!S.over || S.modal.length > 0;
    b.innerHTML = running ? '⏳ 시간이 흐른다…' : `다음 ${E.TURN_NAMES[era]} ▶ <small>+⚡${E.apGain(S)}</small>`;
    document.body.classList.toggle('running', running);
  }

  // ---------- 가운데: 들은 말 / 기록 ----------
  function renderFeed() {
    let list = S.scenes.slice().reverse();
    if (feedFilter === 'open') list = list.filter((s) => s.st !== 'solved');
    else if (feedFilter === 'story') list = list.filter((s) => s.kind === 'story');
    else if (feedFilter === 'nb') list = list.filter((s) => s.lang === 'nb');
    const total = S.scenes.length, solved = S.scenes.filter((s) => s.st === 'solved').length;
    const segs = [['open', '미해독'], ['all', '전체'], ['story', '📜 이야기']];
    if (S.langs.nb) segs.push(['nb', '🏕️ 이방인']);
    let h = `<div class="row sp feed-h"><div class="row seg">${segs.map(([k, n]) => `<button data-ff="${k}" class="${feedFilter === k ? 'on' : ''}">${n}</button>`).join('')}</div><small>해독 ${solved}/${total}</small></div>`;
    if (!list.length) h += `<div class="empty">${feedFilter === 'open' ? '들은 문장을 모두 해독했다. 👂 관찰하거나 🖼️ 그림을 보여주거나 💬 대화해서 새 말을 들어 보자.' : '아직 없다.'}</div>`;
    h += list.slice(0, 50).map((s) => sceneHtml(s)).join('');
    const box = $('#feed'); const sc = box.scrollTop; box.innerHTML = h; box.scrollTop = sc;
  }
  function logHtml(e) {
    if (e.t === 'turn') return `<div class="le turn">${esc(e.text)}</div>`;
    const words = e.words && e.words.length ? `<div class="utt">${e.words.map((w) => `<span class="tok said ${tokCls(e.lang || 'home', w)}"><span class="w">${esc(w)}</span>${glossHtml(e.lang || 'home', w)}</span>`).join('')}</div>` : '';
    return `<div class="le ${e.t}"><span class="d">${E.dateStr(e.d)}</span>${esc(e.text)}${words}${e.note ? `<div class="note">${esc(e.note)}</div>` : ''}</div>`;
  }
  function renderLog() { $('#log').innerHTML = S.log.slice(-160).reverse().map(logHtml).join(''); }
  function renderCenter() {
    document.querySelectorAll('#ctabs button').forEach((b) => b.classList.toggle('on', b.dataset.ctab === ctab));
    const unsolved = S.scenes.filter((s) => s.st !== 'solved').length;
    $('#ctab-feed-n').textContent = unsolved || '';
    $('#feed').classList.toggle('hidden', ctab !== 'feed');
    $('#log').classList.toggle('hidden', ctab !== 'log');
    if (ctab === 'feed') renderFeed(); else renderLog();
  }

  // ---------- 왼쪽 ----------
  function renderOmens() {
    const on = S.auto.warn;
    $('#auto-warn-slot').innerHTML = `<button data-act="autoWarn" class="${on ? 'on' : ''}" title="재난이 다음 턴 안에 닥치면, 턴이 시작될 때 노트대로 문장을 만들어 알아서 경고한다">📢 자동 경고 ${on ? '켜짐' : '꺼짐'}</button>`;
    const list = E.visibleOmens(S);
    if (!list.length) { $('#omens').innerHTML = '<div class="empty">가까운 앞날에 큰일은 보이지 않는다.</div>'; return; }
    $('#omens').innerHTML = list.map((o) => {
      const O = E.OMENS[o.type];
      const turns = Math.max(0, Math.ceil((o.day - S.day) / E.turnDays(S)));
      const st = o.warned ? (o.prep ? '<span class="badge est">전해짐</span>' : '<span class="badge lost">못 알아들음</span>') : `<button class="pri" data-warn="${o.id}" ${canAp(E.COST.warn) ? '' : 'disabled'}>경고 ${apTxt(E.COST.warn)}</button>`;
      return `<div class="omen"><span class="ic">${O.icon}</span><div class="t"><b>${O.n}</b> <small>${turns <= 1 ? '이번 턴 안에' : `${turns}턴 뒤`} (D-${o.day - S.day})</small><small>“${esc(O.warn)}”</small><div class="chips">${O.c.map((c) => cchip('home', c)).join('')}</div></div>${st}</div>`;
    }).join('');
  }
  const LAB = [['gather', '채집'], ['hunt', '사냥'], ['farm', '농사'], ['craft', '공예'], ['study', '학문']];
  function renderLabor() {
    const F = E.fx(S);
    const box = $('#labor');
    if (!box.dataset.built) {
      box.innerHTML = LAB.map(([k, n]) => `<div class="lab" data-k="${k}"><span>${n}</span><div><input type="range" min="0" max="100" step="1" data-lab="${k}" aria-label="${n} 조언"><div class="act"><i></i></div></div><b></b></div>`).join('');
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

  // ---------- 탭: 행동 ----------
  function missionsHtml() {
    const e = E.era(S);
    const open = E.MISSIONS.filter((m) => S.missions[m.id] == null && m.e <= e + 1).slice(0, 4);
    if (!open.length) return '';
    return `<div class="card"><h4><span>🏆 목표</span><small>${Object.keys(S.missions).length}/${E.MISSIONS.length}</small></h4>${open.map((m) => `<div class="mis ${m.e > e ? 'later' : ''}">☐ ${esc(m.n)} <small>→ ${esc(m.rw)}</small></div>`).join('')}</div>`;
  }
  const traitTag = (p) => p.traits.map((t) => `<span class="trait" title="${esc(E.TRAIT_DESC[t] || '')}">${esc(t)}</span>`).join('');
  function effChips(cs, eff) { return cs.map((c, i) => `<span class="chip ${eff[i] >= 0.6 ? 'ok' : eff[i] >= 0.22 ? 'mid' : 'no'}" title="전달 ${Math.round(eff[i] * 100)}%">${C(c).emoji} ${esc(C(c).ko)}</span>`).join(''); }
  function lessonCard(L) {
    const T = E.TECH[L.tid];
    const known = E.knownTech(S, L.tid);
    let h = `<div class="card lessonc"><h4><span>📚 ${esc(T.n)}</span><small>학생 ${L.students.length}/${E.classCap(S)}${known ? ' · 시연 가능' : ''}</small></h4>`;
    for (const x of L.students) {
      const p = S.people.find((q) => q.id === x.pid); if (!p) continue;
      const eff = E.lessonEff(S, L.tid, p, L.comp);
      const miss = T.c.filter((c) => !C(c).native && S.coined[c] && !p.coined.includes(c));
      h += `<div class="stu"><div class="row sp"><span><b>${esc(p.name)}</b> <small>${E.ageOf(S, p)}세</small> ${traitTag(p)}</span><small>${Math.round(x.prog * 100)}%</small></div>
        <div class="prog"><i style="width:${Math.min(100, x.prog * 100)}%"></i></div>
        <div class="chips">${effChips(T.c, eff)}</div>
        ${x.why ? `<div class="why">⚠ ${esc(x.why)}</div>` : ''}
        ${miss.length ? `<div class="row">${miss.map((c) => `<button data-tw="${p.id}:${c}" ${canAp(E.COST.teachWord) ? '' : 'disabled'}>💬 “${esc(S.coined[c].word)}”(${esc(C(c).ko)}) 가르치기 ${apTxt(E.COST.teachWord)}</button>`).join('')}</div>` : ''}</div>`;
    }
    h += `<small>지난 설명 전달률 ${Math.round((L.u || 0) * 100)}% · 수업마다 턴당 ${apTxt(E.COST.upkeep)}</small>
      ${L.why ? `<div class="why">⚠ ${esc(L.why)}</div>` : ''}
      ${L.fb && L.fb.length && L.why ? `<div class="fb">${L.fb.map((x) => `· ${esc(x)}`).join('<br>')}</div>` : ''}`;
    const add = L.students.length < E.classCap(S) ? E.teachable(S, L.tid) : [];
    h += `<div class="row" style="margin-top:6px"><button class="pri" data-relesson="${L.id}" ${canAp(E.COST.reexplain) ? '' : 'disabled'}>다시 설명하기 ${apTxt(E.COST.reexplain)}</button>
      ${add.length ? `<select id="sel-add-${L.id}" aria-label="학생 추가">${add.map((p) => `<option value="${p.id}">${esc(p.name)} (${E.ageOf(S, p)}세, ${esc(p.traits.join('·'))})</option>`).join('')}</select><button data-addstu="${L.id}" ${canAp(E.COST.reexplain) ? '' : 'disabled'}>+ 학생 ${apTxt(E.COST.reexplain)}</button>` : ''}
      <button data-stoplesson="${L.id}">멈추기</button></div></div>`;
    return h;
  }
  function coinCard() {
    const L = S.coin;
    const p = S.people.find((x) => x.id === L.pid);
    const cs = C(L.cid).parts, eff = cs.map((c) => L.comp[c] || 0);
    return `<div class="card"><h4><span>🧩 '${esc(C(L.cid).ko)}' 정의</span><small>${p ? esc(p.name) : ''}</small></h4>
      <div class="prog"><i style="width:${Math.min(100, L.prog * 100)}%"></i></div>
      <div class="chips">${effChips(cs, eff)}</div>
      <small>지난 설명 전달률 ${Math.round((L.u || 0) * 100)}% · 진행 중엔 턴마다 ${apTxt(E.COST.upkeep)}</small>
      ${L.why ? `<div class="why">⚠ ${esc(L.why)}</div>` : ''}
      ${L.fb && L.fb.length && L.why ? `<div class="fb">${L.fb.map((x) => `· ${esc(x)}`).join('<br>')}</div>` : ''}
      <div class="row" style="margin-top:6px"><button class="pri" data-act="reCoin" ${canAp(E.COST.reexplain) ? '' : 'disabled'}>다시 설명하기 ${apTxt(E.COST.reexplain)}</button><button data-act="cancelCoin">멈추기</button></div></div>`;
  }
  function newLessonCard() {
    const teach = E.TECHS.filter((t) => E.canTeach(S, t.id).ok);
    if (!teach.some((t) => t.id === selTech)) selTech = (teach.find((t) => !E.knownTech(S, t.id)) || teach[0] || {}).id || null;
    const cap = E.classCap(S), lcap = E.lessonCap(S);
    let h = `<div class="card"><h4><span>📚 새 수업 열기</span><small>수업 ${S.lessons.length}/${lcap} · 학생 최대 ${cap}명 · 신뢰 25</small></h4>`;
    if (S.lessons.length >= lcap) return h + `<div class="empty">지금은 수업을 더 열 수 없다. 인구가 늘거나 학교를 지으면 동시에 여러 수업을 열 수 있다.</div></div>`;
    if (!teach.length) return h + '<div class="empty">지금 가르칠 수 있는 지식이 없다. 지식 탭에서 조건을 보자.</div></div>';
    const T = E.TECH[selTech], known = E.knownTech(S, selTech);
    const cands = E.teachable(S, selTech).sort((a, b) => E.aptOf(S, b) - E.aptOf(S, a));
    selStudents = selStudents.filter((id) => cands.some((p) => p.id === id)).slice(0, cap);
    if (!selStudents.length && cands.length) selStudents = [cands[0].id];
    h += `<div class="row"><select id="sel-tech" aria-label="가르칠 지식">${teach.map((t) => `<option value="${t.id}" ${t.id === selTech ? 'selected' : ''}>${E.knownTech(S, t.id) ? '↻ ' : ''}${esc(t.n)}${E.knownTech(S, t.id) ? ' (아직 모르는 사람에게)' : ''}</option>`).join('')}</select></div>
      <div class="desc">${esc(T.d)}</div><div class="chips">${T.c.map((c) => cchip('home', c)).join('')}</div>
      <small>${known ? `이미 아는 사람이 있어 직접 보여줄 수 있다 — 시연 ${Math.round((T.demo + 0.25) * 100)}%, 수업 1.5배 빠름.` : `이 뜻을 그들의 말로 설명해야 한다. 화면 시연으로 ${Math.round(T.demo * 100)}%까지는 대신할 수 있다.`}</small>
      <h3 style="margin:8px 0 4px">학생 고르기 <small>${selStudents.length}/${cap}명 — 많을수록 조금씩 느려진다</small></h3>
      <div class="stulist">${cands.map((p) => { const on = selStudents.includes(p.id); const a = E.ageOf(S, p); return `<button class="stu-pick ${on ? 'on' : ''}" data-tsel="${p.id}" ${!on && selStudents.length >= cap ? 'disabled' : ''}><b>${on ? '☑' : '☐'} ${esc(p.name)}</b> <small>${a}세 ${esc(p.role)} · 재능 ${E.aptOf(S, p).toFixed(1)}${a < 14 ? ' · 어려서 실습은 커서' : ''}</small> ${traitTag(p)}</button>`; }).join('')}</div>
      <div class="row" style="margin-top:6px"><button class="pri" data-act="lesson" ${canAp(E.COST.lesson) && S.trust >= 25 && selStudents.length ? '' : 'disabled'}>설명 문장 만들기 ${apTxt(E.COST.lesson)}</button></div></div>`;
    return h;
  }
  function teachWordCard() {
    const ws = Object.keys(S.coined);
    if (!ws.length) return '';
    const ppl = S.people.filter((p) => E.ageOf(S, p) >= 3 && ws.some((c) => !p.coined.includes(c)));
    if (!ppl.length) return '';
    if (!ppl.some((p) => p.id === selWordP)) selWordP = ppl[0].id;
    const p = ppl.find((x) => x.id === selWordP);
    const left = ws.filter((c) => !p.coined.includes(c));
    if (!left.includes(selWordC)) selWordC = left[0];
    return `<div class="card"><h4><span>💬 새 말 가르치기</span><small>한 사람에게 콕 집어 ${apTxt(E.COST.teachWord)}</small></h4>
      <div class="row"><select id="sel-wp" aria-label="누구에게">${ppl.map((q) => `<option value="${q.id}" ${q.id === selWordP ? 'selected' : ''}>${esc(q.name)} (${E.ageOf(S, q)}세, 모르는 말 ${ws.filter((c) => !q.coined.includes(c)).length})</option>`).join('')}</select>
      <select id="sel-wc" aria-label="어떤 말">${left.map((c) => `<option value="${c}" ${c === selWordC ? 'selected' : ''}>${C(c).emoji} ${esc(S.coined[c].word)} = ${esc(C(c).ko)}</option>`).join('')}</select>
      <button data-act="teachWord" ${canAp(E.COST.teachWord) ? '' : 'disabled'}>가르치기 ${apTxt(E.COST.teachWord)}</button></div>
      <small>수업이 “새 말을 모른다”며 막혔다면 그 학생에게 바로 가르치자. 이야기꾼은 배운 말을 두 사람에게 옮긴다.</small></div>`;
  }
  function renderAct() {
    let h = missionsHtml();
    if (!selPic || !C(selPic).pic) selPic = E.PIC_IDS.find((c) => { const w = E.wordOf(S, 'home', c); const n = S.notes.home[w]; return !n || !n.ok; }) || E.PIC_IDS[0];
    if (!selTalk || !S.people.some((p) => p.id === selTalk)) selTalk = S.people.length ? S.people[0].id : null;
    h += `<div class="card"><h4><span>👂 말 듣기</span><small>들은 문장은 ‘들은 말’에 쌓인다</small></h4>
      <div class="row"><button data-act="observe" ${canAp(E.COST.observe) ? '' : 'disabled'}>👂 관찰 ${apTxt(E.COST.observe)}</button><small>일상 대화 두 마디를 엿듣는다</small></div>
      <div class="row"><select id="sel-pic" aria-label="보여줄 그림">${E.PIC_IDS.map((c) => `<option value="${c}" ${c === selPic ? 'selected' : ''}>${C(c).emoji} ${esc(C(c).ko)}</option>`).join('')}</select><button data-act="picture" ${canAp(E.COST.picture) && S.picTurn !== S.turn ? '' : 'disabled'}>🖼️ 그림 ${apTxt(E.COST.picture)}</button></div>
      <small>${S.picTurn === S.turn ? '🔋 이번 턴엔 이미 그림을 띄웠다 — 화면을 밝히는 데 전력이 많이 든다.' : '그림은 턴당 한 번, 전력을 많이 쓴다. 그들은 그 이름을 외치지만 엉뚱한 것을 가리킬 때도 있다.'}</small>
      ${S.people.length ? `<div class="row" style="margin-top:4px"><select id="sel-talk" aria-label="대화 상대">${personOpts(selTalk)}</select><button data-act="talk" ${canAp(E.COST.talk) ? '' : 'disabled'}>💬 대화 ${apTxt(E.COST.talk)}</button></div><small>대화하면 신뢰가 쌓이고, 상대는 당신이 만든 새 말을 익힌다.</small>` : ''}</div>`;
    for (const L of S.lessons) h += lessonCard(L);
    h += newLessonCard();
    h += teachWordCard();
    if (S.coin) h += coinCard();
    else {
      const coins = E.COINED_IDS.filter((c) => !S.coined[c]);
      if (coins.length) {
        if (!coins.includes(selCoin)) selCoin = coins.find((c) => E.canCoin(S, c).ok) || coins[0];
        const K = C(selCoin); const ok = E.canCoin(S, selCoin);
        h += `<div class="card"><h4><span>🧩 새 단어 만들기</span><small>신뢰 30 필요</small></h4>
          <div class="row"><select id="sel-coin" aria-label="정의할 개념">${coins.map((c) => `<option value="${c}" ${c === selCoin ? 'selected' : ''}>${C(c).emoji} ${esc(C(c).ko)}${E.canCoin(S, c).ok ? '' : ' 🔒'}</option>`).join('')}</select><select id="sel-student2" aria-label="설명할 상대">${personOpts(selStudent, 6)}</select></div>
          <div class="desc">“${esc(K.idea)}”</div><div class="chips">${K.parts.map((c) => cchip('home', c)).join('')}</div>
          ${ok.ok ? '' : `<div class="why">${esc(ok.msg)}</div>`}
          <div class="row" style="margin-top:4px"><button class="pri" data-act="coin" ${ok.ok && canAp(E.COST.coin) && S.trust >= 30 ? '' : 'disabled'}>정의 문장 만들기 ${apTxt(E.COST.coin)}</button></div></div>`;
      }
    }
    if (S.camp) {
      h += `<div class="card camp"><h4><span>🏕️ 강 건너 이방인</span><small>${Math.max(0, S.camp.until - S.turn)}턴 더 머문다</small></h4>
        <div class="row"><small>호감</small><div class="prog p2" style="flex:1"><i style="width:${S.camp.mood}%"></i></div><small>${Math.round(S.camp.mood)}</small></div>
        <small>그들의 말로 말해야 한다 (노트 탭 → ‘이방인의 말’). 호감 70 이상이면 떠날 때 일부가 합류하고, 30 미만이면 습격한다. 한 턴에 한 번.</small>
        <div class="row" style="margin-top:4px">${Object.entries(E.CAMP_SAY).map(([k, v]) => `<button data-camp="${k}" ${canAp(E.COST.camp) && S.camp.spoke !== S.turn ? '' : 'disabled'}>${esc(v.n)} ${apTxt(E.COST.camp)}</button>`).join('')}</div></div>`;
    }
    const F = E.fx(S);
    h += `<div class="card"><h4><span>✨ 기타</span></h4><div class="row">
      <button data-act="miracle" ${canAp(E.COST.miracle) ? '' : 'disabled'} title="신뢰가 낮을수록 효과가 크다">🌈 기적 ${apTxt(E.COST.miracle)}</button>
      ${F.repair || F.bigRepair ? `<button data-act="repair" ${canAp(E.COST.repair) ? '' : 'disabled'}>🔧 수리 ${apTxt(E.COST.repair)}</button><button data-act="autoRepair" class="${S.auto.repair ? 'on' : ''}">자동 수리 ${S.auto.repair ? '켜짐' : '꺼짐'}</button>` : ''}
      ${F.research >= 0.3 && S.research.target ? `<button data-act="hint" ${canAp(E.COST.hint) ? '' : 'disabled'}>💡 연구 힌트 ${apTxt(E.COST.hint)}</button>` : ''}
      </div>${S.research.target ? `<small>부족이 스스로 연구 중: ${esc(E.TECH[S.research.target].n)} (${Math.round(S.research.pts / (E.TECH[S.research.target].days * 3) * 100)}%)</small>` : ''}</div>`;
    const box = $('#tab-act'); const sc = box.scrollTop; box.innerHTML = h; box.scrollTop = sc;
  }

  // ---------- 탭: 노트 ----------
  const GROUPS = [['명사', (c) => !ASET.has(c) && !VSET.has(c) && c !== 'no' && c !== 'q'], ['동작', (c) => VSET.has(c)], ['성질·수', (c) => ASET.has(c)], ['기능어', (c) => c === 'no' || c === 'q']];
  function renderLex() {
    const lang = S.langs[noteLang] ? noteLang : 'home';
    const N = S.notes[lang];
    let h = '';
    if (S.langs.nb) h += `<div class="row seg" style="margin-bottom:8px">${['home', 'nb'].map((l) => `<button data-nl="${l}" class="${lang === l ? 'on' : ''}">${LANG_NAME[l]}</button>`).join('')}</div>`;
    h += `<div class="card"><h4><span>📐 문법 노트</span><small>해독한 문장으로 검증된다</small></h4>`;
    for (const f of ['order', 'mod', 'neg', 'q']) {
      const chk = E.gramCheck(S, lang, f);
      const res = chk.state === 'ok' ? `<span class="badge est">✓ ${chk.n}문장과 일치</span>` : chk.state === 'bad' ? `<button class="badge lost" data-goto="${chk.scene}">✗ 해독한 문장과 어긋남 ↗</button>` : chk.state === 'none' ? '<span class="badge">아직 증거 없음</span>' : '';
      h += `<div class="gram"><span>${E.GRAM_NAMES[f]}</span><select data-gram="${f}" aria-label="${E.GRAM_NAMES[f]}"><option value="">— 모름 —</option>${E.GRAM_OPTS[f].map(([v, n]) => `<option value="${v}" ${S.gram[lang][f] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${res}</div>`;
    }
    h += '<small>문장을 조립할 때 이 노트대로 단어를 늘어놓는다 (모르면 주어-목적어-동사, 앞 꾸밈, 뒤 부정, 끝 물음으로 짐작). 해독한(✓) 문장을 보며 규칙을 찾아보자. 주어는 첫 명사, 서술어는 동작·성질이다.</small></div>';
    const choices = E.conceptChoices(S, lang);
    const okN = choices.filter((c) => { const w = noteWord(lang, c); return w && N[w] && N[w].ok; }).length;
    h += `<div class="card"><h4><span>🗺️ 알아낸 뜻</span><small>✓ ${okN}/${choices.length}</small></h4><div class="cmap">`;
    for (const c of choices) {
      const w = noteWord(lang, c); const n = w && N[w];
      h += `<button class="cm ${n ? (n.ok ? 'ok' : 'guess') : ''}" ${w ? `data-word="${esc(w)}" data-lang="${lang}"` : 'disabled'} title="${esc(C(c).ko)}${w ? ` = “${esc(w)}”` : ''}"><span>${C(c).emoji}</span><small>${esc(C(c).ko)}</small>${w ? `<i>${esc(w)}</i>` : ''}</button>`;
    }
    h += '</div></div>';
    const coinedWords = new Set(Object.values(S.coined).map((k) => k.word));
    const words = Object.keys(S.heard[lang]).filter((w) => !(lang === 'home' && coinedWords.has(w))).sort((a, b) => (S.heard[lang][b] || 0) - (S.heard[lang][a] || 0));
    const un = words.filter((w) => !N[w]).length;
    h += `<div class="card"><h4><span>🔤 들은 단어</span><small>${words.length}개 · 뜻 모름 ${un}</small></h4><div class="utt">${words.map((w) => tokBtn(lang, w)).join('') || '<span class="empty">아직 없다</span>'}</div><small>단어를 누르면 그 말이 들린 문장을 모아 보고 뜻을 적을 수 있다.</small></div>`;
    if (lang === 'home' && Object.keys(S.coined).length) {
      h += `<div class="card"><h4><span>✨ 당신이 만든 말</span></h4>${Object.entries(S.coined).map(([c, k]) => `<div class="row sp"><span>${C(c).emoji} <i class="cw">${esc(k.word)}</i> = ${esc(C(c).ko)}</span><small>부족의 ${Math.round(k.share * 100)}%가 안다</small></div>`).join('')}</div>`;
    }
    const box = $('#tab-lex'); const sc = box.scrollTop; box.innerHTML = h; box.scrollTop = sc;
  }

  // ---------- 탭: 지식 ----------
  function renderTech() {
    let h = '<p class="hint">지식은 학생들에게 설명해(수업) → 그가 직접 해봐야(실습) → 부족에 정착한다. 정착한 지식은 사람에게서 사람으로 퍼진다. 아는 사람이 모두 죽으면 사라진다.</p>';
    let curEra = -1;
    for (const T of E.TECHS) {
      if (T.start) continue;
      if (T.e !== curEra) {
        curEra = T.e;
        const all = E.TECHS.filter((t) => t.e === curEra && !t.start);
        h += `<div class="era-h"><span>${E.ERAS[curEra]} <small>(한 턴 = ${E.TURN_NAMES[curEra]})</small></span><small>${all.filter((t) => S.techs[t.id].st === 'est').length}/${all.length}</small></div>`;
      }
      const st = S.techs[T.id];
      const can = E.canTeach(S, T.id);
      const preOk = T.pre.every((x) => S.techs[x].st === 'est');
      const k = E.knowers(S, T.id);
      let badge = '';
      if (st.st === 'est') badge = `<span class="badge est">정착 · ${k}/${Math.max(1, Math.round(T.share * S.pop))}명</span>`;
      else if (st.st === 'prac') badge = `<span class="badge prac">실습 ${Math.round(st.pprog * 100)}%</span>`;
      else if (E.inLesson(S, T.id)) { const L = S.lessons.find((x) => x.tid === T.id); badge = `<span class="badge lesson">수업 ${Math.round(Math.max(0, ...L.students.map((x) => x.prog)) * 100)}%</span>`; }
      else if (st.st === 'lost') badge = '<span class="badge lost">소실</span>';
      else if (st.st === 'dormant') badge = '<span class="badge dormant">기록 속에 잠듦</span>';
      const locked = !preOk && st.st !== 'est';
      h += `<div class="card tech ${st.st === 'est' ? 'est' : ''} ${locked ? 'locked' : ''}"><h4><span>${esc(T.n)}</span>${badge}</h4><div class="desc">${esc(T.d)}</div>`;
      if (st.st !== 'est') {
        h += `<div class="chips">${T.c.map((c) => cchip('home', c)).join('')}</div>`;
        const notes = [];
        if (T.pre.length) notes.push('선행: ' + T.pre.map((x) => (S.techs[x].st === 'est' ? '✔' : '✖') + E.TECH[x].n).join(' '));
        if (T.mp) notes.push(`인구 ${T.mp}명 ${S.pop >= T.mp ? '✔' : '✖'}`);
        notes.push(`실습 ${T.prac}일`);
        if (st.saved) notes.push(`진도 ${Math.round(st.saved * 100)}%에서 시작`);
        if (st.st === 'lost') notes.push('옛이야기의 조각이 남아 수업이 빠르다');
        h += `<small>${esc(notes.join(' · '))}</small>`;
        if ((st.st === 'none' || st.st === 'lost') && can.ok && S.lessons.length < E.lessonCap(S)) h += `<div class="row" style="margin-top:4px"><button class="pri" data-teach="${T.id}">이 지식 가르치기 →</button></div>`;
        if (st.st === 'prac' && st.why) h += `<div class="why">⏳ ${esc(st.why)}</div>`;
      }
      if (st.st === 'est' || st.st === 'prac') { const kn = S.people.filter((p) => p.knows.includes(T.id)).map((p) => p.name); h += `<small>이름 아는 사람 중 아는 이: ${kn.length ? esc(kn.slice(0, 6).join(', ')) + (kn.length > 6 ? ` 외 ${kn.length - 6}명` : '') : '없음'}</small>`; if (can.ok && S.lessons.length < E.lessonCap(S)) h += `<div class="row" style="margin-top:4px"><button data-teach="${T.id}">↻ 모르는 사람에게 가르치기 →</button></div>`; }
      h += '</div>';
    }
    const box = $('#tab-tech'); const sc = box.scrollTop; box.innerHTML = h; box.scrollTop = sc;
  }

  // ---------- 탭: 건설 ----------
  function effTxt(eff) {
    const N = { spoil: '부패 감소', health: '건강', drought: '가뭄 대비', retain: '지식 보존', adopt: '말·지식 확산', prac: '실습 속도', farm: '농사', hunt: '사냥', repairPlus: '수리량 +5', defense: '방어', gather: '채집', teach: '가르침', classPlus: '학생 수', lessonPlus: '동시 수업', research: '자율 연구', disease: '병 저항', winter: '겨울나기', cap: '땅의 수용력' };
    return Object.entries(eff).map(([k, v]) => `${N[k] || k}${typeof v === 'number' && !['classPlus', 'lessonPlus', 'repairPlus', 'defense'].includes(k) ? ` +${Math.round(v * 100)}%` : typeof v === 'number' && k !== 'repairPlus' && k !== 'defense' ? ` +${v}` : ''}`).join(' · ');
  }
  function projBar(P) { const D = P.kind === 'h' ? E.HOUSES[P.id] : E.BLD[P.id]; return `<div class="row sp"><span>${D.icon} ${esc(D.n)} <small>짓는 중 · 이해도 ${Math.round(P.rate * 100)}%</small></span><small>${Math.round(P.prog * 100)}%</small></div><div class="prog p2"><i style="width:${Math.min(100, P.prog * 100)}%"></i></div>`; }
  function preTxt(pre) { return pre.map((x) => (E.TECH[x] ? (S.techs[x].st === 'est' ? '✔' : '✖') + E.TECH[x].n : (S.built[x] ? '✔' : '✖') + E.BLD[x].n)).join(' '); }
  function renderBld() {
    const v = E.buildView(S);
    let h = `<p class="hint">건물과 집은 말로 설명해야 생긴다. 무엇을 지을지 그들의 말로 전하면 장인들이 짓기 시작한다 (전달률 40% 이상). 짓는 속도는 장인 노동과 인구에 달렸다. 동시에 ${v.cap}개까지.</p>`;
    if (S.projects.length) h += `<div class="card"><h4><span>🏗️ 공사 중</span><small>${v.n}/${v.cap}</small></h4>${S.projects.map(projBar).join('')}</div>`;
    const H0 = E.HOUSES[S.house];
    h += `<div class="card"><h4><span>${H0.icon} 지금의 집: ${esc(H0.n)}</span><small>${S.house + 1}/${E.HOUSES.length}단계</small></h4><div class="desc">${esc(H0.d)}</div>`;
    if (v.next) {
      const N = E.HOUSES[v.next.id];
      h += `<h3 style="margin:8px 0 4px">다음 단계: ${N.icon} ${esc(N.n)}</h3><div class="desc">${esc(N.d)}</div><div class="chips">${N.c.map((c) => cchip('home', c)).join('')}</div><small>${esc(effTxt(N.eff))} · 선행: ${preTxt(N.pre)} · 약 ${N.days}일</small>`;
      if (v.next.proj) h += '<div class="empty">짓는 중</div>';
      else h += `${v.next.chk.ok ? '' : `<div class="why">${esc(v.next.chk.msg)}</div>`}<div class="row" style="margin-top:4px"><button class="pri" data-bld="h:${v.next.id}" ${v.next.chk.ok && canAp(E.COST.build) && v.n < v.cap ? '' : 'disabled'}>집 짓는 법 설명하기 ${apTxt(E.COST.build)}</button></div>`;
    } else h += '<div class="empty">더 발전할 집이 없다.</div>';
    h += '</div>';
    const done = v.list.filter((b) => b.built), open = v.list.filter((b) => !b.built);
    if (done.length) h += `<div class="card"><h4><span>🏛️ 세운 건물</span><small>${done.length}/${v.list.length}</small></h4>${done.map((b) => `<div class="row sp"><span>${b.icon} ${esc(b.n)}</span><small>${esc(effTxt(b.eff))}</small></div>`).join('')}</div>`;
    for (const b of open) {
      const avail = b.chk.ok;
      h += `<div class="card tech ${avail || b.proj ? '' : 'locked'}"><h4><span>${b.icon} ${esc(b.n)}</span>${b.proj ? `<span class="badge prac">공사 ${Math.round(b.proj.prog * 100)}%</span>` : ''}</h4><div class="desc">${esc(b.d)}</div>
        <div class="chips">${b.c.map((c) => cchip('home', c)).join('')}</div><small>${esc(effTxt(b.eff))} · 선행: ${preTxt(b.pre)} · 약 ${b.days}일</small>
        ${!b.proj ? `<div class="row" style="margin-top:4px"><button class="pri" data-bld="b:${b.id}" ${avail && canAp(E.COST.build) && v.n < v.cap ? '' : 'disabled'}>지을 것을 설명하기 ${apTxt(E.COST.build)}</button>${avail ? '' : `<small>${esc(b.chk.msg)}</small>`}</div>` : ''}</div>`;
    }
    const box = $('#tab-bld'); const sc = box.scrollTop; box.innerHTML = h; box.scrollTop = sc;
  }

  // ---------- 탭: 부족민 ----------
  function renderPpl() {
    let h = `<p class="hint">당신이 이름을 아는 사람 ${S.people.length}명 (부족 ${S.pop}명 · 인구가 늘면 최대 ${E.namedCap(S)}명까지). 이들이 죽으면 이들의 앎도 함께 사라질 수 있다. 성격은 배우는 속도, 실습, 수명, 신뢰를 바꾼다.</p>`;
    h += S.people.slice().sort((a, b) => (a.role === '족장' ? -1 : b.role === '족장' ? 1 : E.ageOf(S, b) - E.ageOf(S, a))).map((p) => {
      const kn = p.knows.filter((k) => !E.TECH[k].start).map((k) => E.TECH[k].n);
      const a = E.ageOf(S, p);
      const Lp = E.studying(S, p.id); const busy = Lp ? `📚 ${E.TECH[Lp.tid].n} 수업 중` : S.coin && S.coin.pid === p.id ? '🧩 정의 중' : '';
      return `<div class="card pp"><div><div class="nm">${esc(p.name)} <small>${p.role}${p.tag === 'prodigy' ? ' 🌟' : ''} ${busy}</small></div>
        <div class="meta">${a}세 ${p.sex === 'f' ? '여' : '남'} · 재능 <span class="stars">${stars(E.aptOf(S, p))}</span> · 신뢰 ${Math.round(p.trust)}${a > 55 ? ' · ⌛ 노쇠' : ''}</div>
        ${p.traits.map((t) => `<div class="meta"><span class="trait">${esc(t)}</span> ${esc(E.TRAIT_DESC[t] || '')}</div>`).join('')}
        ${kn.length ? `<div class="meta">아는 것: ${esc(kn.join(', '))}</div>` : ''}
        ${p.coined.length ? `<div class="meta">새 말: ${p.coined.map((c) => C(c).emoji).join(' ')}</div>` : ''}</div>
        <div class="row" style="flex-direction:column;align-items:stretch"><button data-talk="${p.id}" ${canAp(E.COST.talk) ? '' : 'disabled'}>💬 대화 ${apTxt(E.COST.talk)}</button>${a >= 6 && !Lp ? `<button data-pick="${p.id}" class="${selStudents.includes(p.id) ? 'on' : ''}">${selStudents.includes(p.id) ? '☑ 학생' : '학생으로'}</button>` : ''}</div></div>`;
    }).join('');
    $('#tab-ppl').innerHTML = h;
  }

  // ---------- 탭: 연대기 ----------
  function renderChr() {
    const st = S.stats;
    let h = `<div class="card"><div class="kv">
      <span>흐른 시간</span><b>${E.yearOf(S.day) - 1}년 · ${S.turn}턴</b>
      <span>당신의 이름</span><b>${S.aiName ? esc(S.aiName) : '아직 모른다'}</b>
      <span>최대 인구</span><b>${st.peakPop}</b>
      <span>출생 / 사망 (굶주림)</span><b>${st.births} / ${st.deaths} (${st.starved})</b>
      <span>확인한 단어 / 만든 말</span><b>${E.okCount(S)} / ${Object.keys(S.coined).length}</b>
      <span>해독한 문장 / 틀린 시도</span><b>${st.solved} / ${st.wrongTries}</b>
      <span>마친 수업 / 실습 실패</span><b>${st.lessons} / ${st.fails}</b>
      <span>건물 / 집</span><b>${Object.keys(S.built).length} / ${E.HOUSES[S.house].n}</b>
      <span>이 언어</span><b>${esc(E.GRAM_OPTS.order.find((o) => o[0] === S.langs.home.order) && S.missions.order != null ? E.GRAM_OPTS.order.find((o) => o[0] === S.langs.home.order)[1] : '어순 미확인')}</b>
      <span>사라진 지식</span><b>${st.lost}</b>
      <span>막아낸 재난</span><b>${st.prophecies}</b>
    </div></div>`;
    h += '<div class="card"><h4><span>📜 부족의 이야기</span><small>가을·겨울 밤 불가에서 한 구절씩 들린다</small></h4>';
    h += E.storyStatus(S).map((x) => `<div class="story ${x.done ? 'done' : ''}"><div class="row sp"><b>${x.done ? '📖' : '📜'} ${x.heard ? esc(x.n) : '???'}</b><small>들음 ${x.heard}/${x.total} · 해독 ${x.solved}/${x.total}</small></div>${x.done ? `<div class="desc">“${esc(x.ko)}”</div><small>${esc(x.reward)}</small>` : ''}</div>`).join('');
    h += '</div>';
    const doneM = E.MISSIONS.filter((m) => S.missions[m.id] != null);
    if (doneM.length) h += `<div class="card"><h4><span>🏆 달성한 목표</span></h4>${doneM.map((m) => `<div class="mis done">☑ ${esc(m.n)} <small>${S.missions[m.id]}턴</small></div>`).join('')}</div>`;
    h += S.chron.slice().reverse().map((c) => `<div class="chr"><span class="y">${E.yearOf(c.d)}년</span><span>${c.icon}</span><span>${esc(c.text)}</span></div>`).join('');
    $('#tab-chr').innerHTML = h;
  }

  function renderRight() {
    document.querySelectorAll('#rtabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    for (const k of ['act', 'lex', 'tech', 'bld', 'ppl', 'chr']) $(`#tab-${k}`).classList.toggle('hidden', k !== tab);
    if (tab === 'act') renderAct(); else if (tab === 'lex') renderLex(); else if (tab === 'tech') renderTech(); else if (tab === 'bld') renderBld(); else if (tab === 'ppl') renderPpl(); else renderChr();
  }
  function renderAll() {
    renderTop(); renderCenter(); renderOmens(); renderLabor(); renderRight();
    if (S.modal.length) showModal(); else if (!$('#modal').dataset.help) $('#modal').classList.add('hidden');
    renderSheet();
  }

  // ---------- 사건 창 ----------
  function showModal() {
    const v = E.eventView(S);
    if (!v) { $('#modal').classList.add('hidden'); return; }
    delete $('#modal').dataset.help;
    $('#mo-title').textContent = v.title;
    $('#mo-body').textContent = v.body;
    $('#mo-words').innerHTML = v.words ? `<div class="utt">${v.words.map((w) => tokBtn(w.lang, w.w)).join('')}</div><small>그들이 한 말 — 단어를 눌러 뜻을 적을 수 있다</small>` : '';
    $('#mo-choices').innerHTML = v.choices.map((c, i) => `<button data-choice="${i}" ${c.disabled ? 'disabled' : ''}>${c.say ? '🗣️ ' : ''}${esc(c.label)}${c.say ? `<span class="need">그들의 말로 문장을 만들어 말한다 — ${c.say.cs.map((x) => C(x).emoji + C(x).ko).join(' · ')}</span>` : ''}</button>`).join('');
    $('#modal').classList.remove('hidden');
  }

  // ---------- 시트: 단어 편집 / 문장 조립 / 반응 ----------
  function openWord(lang, w, sceneId) { if (!S.heard[lang] || !S.heard[lang][w]) return; sheet = { kind: 'word', lang, w, scene: sceneId || null, msg: null }; renderSheet(); }
  function openCompose(o) { sheet = Object.assign({ kind: 'compose', q: false }, o); sheet.words = E.autoCompose(S, o.lang, o.cs, o.q).map((t) => t.w).filter(Boolean); renderSheet(); }
  function closeSheet() { sheet = null; renderAll(); }
  function renderSheet() {
    const el = $('#sheet');
    if (!sheet) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    const card = el.querySelector('.card');
    const sc = card ? card.scrollTop : 0;
    const h = sheet.kind === 'word' ? wordSheet() : sheet.kind === 'compose' ? composeSheet() : sheet.kind === 'slots' ? slotsSheet() : resultSheet();
    el.innerHTML = `<div class="card" role="dialog" aria-modal="true">${h}</div>`;
    if (sheet.kind === 'word') applyFilter();
    if (sheet.keepScroll) el.querySelector('.card').scrollTop = sc;
    sheet.keepScroll = false;
  }
  function wordSheet() {
    const { lang, w } = sheet;
    const n = S.notes[lang][w];
    const sc = E.corpus(S, lang, w).slice().reverse();
    const choices = E.conceptChoices(S, lang);
    const owner = {};
    for (const [ww, nn] of Object.entries(S.notes[lang])) if (ww !== w) (owner[nn.c] = owner[nn.c] || []).push(ww);
    let h = `<h2><span class="bigw">${esc(w)}</span> <small>${LANG_NAME[lang]} · ${S.heard[lang][w] || 0}번 들음</small></h2>
      <div class="row">내 노트: ${n ? `<b>${C(n.c).emoji} ${esc(C(n.c).ko)}</b> ${n.ok ? '<span class="badge est">✓ 확인됨</span>' : '<span class="badge prac">짐작</span>'}` : '<span class="empty">아직 모른다</span>'}</div>`;
    if (sheet.msg) h += `<div class="msg ${sheet.msg.cls}">${esc(sheet.msg.t)}</div>`;
    h += `<h3>이 말이 들린 문장 (${sc.length})</h3><div class="corp">${sc.slice(0, 8).map((s) => sceneHtml(s, w)).join('')}</div>`;
    h += `<h3>뜻 고르기 <small>${choices.length}개</small></h3><input id="pick-q" class="pick-q" type="search" placeholder="🔎 뜻 찾기 (예: 물, 먹다, 큰)" value="${esc(sheet.filter || '')}" aria-label="뜻 찾기">`;
    for (const [gn, f] of GROUPS) {
      const cs = choices.filter(f); if (!cs.length) continue;
      h += `<div class="pick-h">${gn}</div><div class="pick">${cs.map((c) => `<button data-k="${esc(C(c).ko + ' ' + C(c).emoji + ' ' + c)}" data-setc="${c}" class="${n && n.c === c ? 'on' : ''} ${owner[c] ? 'taken' : ''}" title="${owner[c] ? `이미 “${esc(owner[c].join(', '))}”에 적은 뜻` : ''}">${C(c).emoji} ${esc(C(c).ko)}${owner[c] ? `<i>${esc(owner[c][0])}</i>` : ''}</button>`).join('')}</div>`;
    }
    const next = nextUnknown();
    h += `<div class="row sheet-foot">${n ? '<button data-act="clearNote">지우기</button>' : ''}${next ? `<button data-act="nextWord">다음 모르는 말 → <i>${esc(next.w)}</i></button>` : ''}<span style="flex:1"></span><button class="pri" data-act="closeSheet">닫기</button></div>`;
    return h;
  }
  function applyFilter() {
    const q = (sheet.filter || '').trim().toLowerCase();
    document.querySelectorAll('#sheet [data-setc]').forEach((b) => { b.style.display = !q || b.dataset.k.toLowerCase().includes(q) ? '' : 'none'; });
    document.querySelectorAll('#sheet .pick').forEach((g) => { const any = [...g.children].some((b) => b.style.display !== 'none'); g.style.display = any ? '' : 'none'; if (g.previousElementSibling) g.previousElementSibling.style.display = any ? '' : 'none'; });
  }
  function nextUnknown() {
    const lang = sheet.lang, N = S.notes[lang];
    const order = [];
    if (sheet.scene) { const s = S.scenes.find((x) => x.id === sheet.scene); if (s) order.push(s); }
    for (const s of S.scenes.slice().reverse()) if (s.lang === lang && s.st !== 'solved') order.push(s);
    for (const s of order) for (const t of s.toks) if (!N[t.w] && t.w !== sheet.w) return { w: t.w, scene: s.id };
    return null;
  }
  function composeSheet() {
    const o = sheet;
    const N = S.notes[o.lang];
    const words = o.words;
    const missing = o.cs.filter((c) => !noteWord(o.lang, c));
    let h = `<h2>${esc(o.title)}</h2>${o.desc ? `<p class="desc">${esc(o.desc)}</p>` : ''}
      <h3>전하려는 뜻 ${o.q ? '<small>(묻는 말)</small>' : ''}</h3><div class="chips">${o.cs.map((c) => cchip(o.lang, c)).join('')}${o.q ? cchip(o.lang, 'q') : ''}</div>
      <h3>내 문장 <small>${LANG_NAME[o.lang]}</small></h3>
      <div class="sent">${words.length ? words.map((w, i) => `<span class="slot"><span class="tok ${tokCls(o.lang, w)}"><span class="w">${esc(w)}</span>${glossHtml(o.lang, w)}</span><span class="sb"><button data-mv="${i}:-1" aria-label="앞으로">◀</button><button data-mv="${i}:1" aria-label="뒤로">▶</button><button data-rm="${i}" aria-label="빼기">✕</button></span></span>`).join('') : '<span class="empty">아래 단어를 눌러 문장을 만드세요</span>'}</div>
      <div class="row"><button data-act="autofill">📐 노트대로 채우기</button><button data-act="clearSent">비우기</button></div>`;
    if (missing.length) h += `<div class="why">노트에 없는 뜻: ${missing.map((c) => C(c).emoji + ' ' + esc(C(c).ko)).join(', ')} — 이 부분은 전해지지 않는다${missing.some((c) => !C(c).native && o.lang === 'home') ? ' (새 단어부터 만들어야 한다)' : ''}</div>`;
    const coinedWords = o.lang === 'home' ? Object.values(S.coined).map((k) => k.word) : [];
    const cw = new Set(coinedWords);
    const rel = new Set(o.cs.concat(o.q ? ['q'] : []));
    const pal = Object.keys(N).filter((w) => !cw.has(w)).sort((a, b) => (rel.has(N[b].c) - rel.has(N[a].c)) || (N[b].ok - N[a].ok) || ((S.heard[o.lang][b] || 0) - (S.heard[o.lang][a] || 0)));
    h += `<h3>내 단어장 <small>눌러서 문장 끝에 넣기 · 테두리 = 이 뜻에 필요한 말</small></h3><div class="utt pal">${coinedWords.concat(pal).map((w) => `<button class="tok ${tokCls(o.lang, w)} ${N[w] && rel.has(N[w].c) ? 'rel' : ''}" data-add="${esc(w)}"><span class="w">${esc(w)}</span>${glossHtml(o.lang, w)}</button>`).join('') || '<span class="empty">노트에 적은 단어가 없다</span>'}</div>`;
    h += `<div class="row sheet-foot"><button data-act="closeSheet">취소</button><span style="flex:1"></span><button class="pri" data-act="submitSay" ${words.length ? '' : 'disabled'}>🗣️ ${esc(o.submitLabel || '말하기')}${o.cost ? ' ' + apTxt(o.cost) : ''}</button></div>`;
    return h;
  }
  function resultSheet() {
    const r = sheet.res;
    const pct = Math.round(r.u * 100);
    const parts = E.reaction(S, r, sheet.who || '그들');
    return `<h2>${esc(sheet.title)}</h2>
      <div class="row"><b>전달률 ${pct}%</b><div class="prog" style="flex:1"><i style="width:${pct}%"></i></div></div>
      <div class="utt">${r.words.map((w) => `<span class="tok said ${tokCls(sheet.lang, w)}"><span class="w">${esc(w)}</span>${glossHtml(sheet.lang, w)}</span>`).join('')}</div>
      <div class="fb">${parts.length ? parts.map((x) => `· ${esc(x)}`).join('<br>') : '· 그들은 단번에 알아들었다.'}</div>
      ${sheet.after ? `<p>${esc(sheet.after)}</p>` : ''}
      <small>반응을 단서로 삼자 — 엉뚱한 것을 떠올렸다면 그 단어의 뜻을 잘못 적었다는 뜻이다.</small>
      <div class="row sheet-foot"><span style="flex:1"></span><button class="pri" data-act="closeSheet">확인</button></div>`;
  }
  function submitSay() {
    const o = sheet;
    const r = o.submit(o.words.slice());
    if (!r || r.ok === false) { toast(r ? r.msg : '할 수 없다.'); return; }
    sheet = r.res ? { kind: 'result', res: r.res, title: o.title, lang: o.lang, who: o.who, after: r.after || '' } : null;
    flushNotice(); save(); renderAll();
  }

  // ---------- 알림 ----------
  function toast(msg, cls) {
    const el = document.createElement('div'); el.className = 'toast ' + (cls || ''); el.textContent = msg;
    $('#toasts').appendChild(el); setTimeout(() => el.remove(), 4500);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  }
  function act(r) { if (r && r.ok === false) toast(r.msg); flushNotice(); save(); renderAll(); return r; }
  function flushNotice() { if (S.notice) { toast(S.notice, 'n'); S.notice = null; } }

  // ---------- 턴 진행 ----------
  function endTurn() {
    if (running || sheet) return;
    const r = E.endTurn(S);
    if (!r.ok) { toast(r.msg); return; }
    running = true;
    renderAll();
  }
  function tickTurn() {
    if (!running) return;
    if (S.modal.length) { if ($('#modal').classList.contains('hidden')) { renderTop(); showModal(); } return; }
    E.advance(S, Math.max(3, Math.ceil(E.turnDays(S) / 24)));
    renderTop();
    if (S.inTurn || S.over) {
      running = false;
      flushNotice();
      ctab = 'feed'; feedFilter = 'open';
      save(); renderAll();
      const last = S.log.slice().reverse().find((e) => e.t === 'turn');
      if (last) toast(last.text, 'turn');
    } else {
      if (S.notice) { toast(S.notice, 'n'); S.notice = null; }
      if (S.modal.length) showModal();
    }
  }

  // ---------- 입력 ----------
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.word) { const sc = b.closest('[data-scene]'); openWord(d.lang, d.word, sc ? +sc.dataset.scene : null); return; }
    if (d.goto) { const s = S.scenes.find((x) => x.id === +d.goto); if (s && s.toks[0]) openWord(s.lang, s.toks[0].w, s.id); return; }
    if (d.tab) { tab = d.tab; renderRight(); return; }
    if (d.ctab) { ctab = d.ctab; renderCenter(); return; }
    if (d.ff) { feedFilter = d.ff; renderFeed(); return; }
    if (d.nl) { noteLang = d.nl; renderLex(); return; }
    if (d.choice != null && !sheet) { onChoice(+d.choice); return; }
    if (b.id === 'btn-end') { endTurn(); return; }
    if (b.id === 'btn-help') { showHelp(); return; }
    if (b.id === 'btn-new' || b.id === 'btn-reset') {
      const lab = b.id === 'btn-new' ? '새 게임' : '초기화';
      if (d.armed) { delete d.armed; b.textContent = lab; b.classList.remove('warn'); if (b.id === 'btn-new') newGame(); else resetAll(); }
      else { d.armed = 1; b.classList.add('warn'); b.textContent = b.id === 'btn-new' ? `슬롯 ${slot}을 새 게임으로? 한 번 더` : '모든 저장 삭제? 한 번 더'; setTimeout(() => { delete b.dataset.armed; b.classList.remove('warn'); b.textContent = lab; }, 3000); }
      return;
    }
    if (b.id === 'btn-slots') { if (running) return; sheet = { kind: 'slots' }; renderSheet(); return; }
    if (b.id === 'help-close') { delete $('#modal').dataset.help; $('#modal').classList.add('hidden'); if (S.modal.length) showModal(); return; }
    if (sheet && b.closest('#sheet')) {
      if (d.setc) {
        const r = E.setNote(S, sheet.lang, sheet.w, d.setc);
        sheet.msg = r.solved && r.solved.length ? { cls: 'good', t: `✓ 문장 ${r.solved.length}개 해독!` } : r.wrong ? { cls: 'bad', t: '✗ 이렇게 적으니 어딘가 틀린 문장이 생겼다.' } : { cls: '', t: `${C(d.setc).emoji} ${C(d.setc).ko}(으)로 적었다.` };
        sheet.keepScroll = true; flushNotice(); save(); renderSheet(); return;
      }
      if (d.act === 'clearNote') { E.setNote(S, sheet.lang, sheet.w, null); sheet.msg = { cls: '', t: '지웠다.' }; save(); renderSheet(); return; }
      if (d.act === 'nextWord') { const nx = nextUnknown(); if (nx) openWord(sheet.lang, nx.w, nx.scene); return; }
      if (d.act === 'closeSheet') { closeSheet(); return; }
      if (sheet.kind === 'slots') {
        const arm = (k, fn) => { if (sheet.armed === k) { sheet.armed = null; fn(); } else { sheet.armed = k; renderSheet(); } };
        if (d.slotLoad) { loadSlot(+d.slotLoad); return; }
        if (d.slotNew) { arm('n' + d.slotNew, () => { slot = +d.slotNew; newGame(); }); return; }
        if (d.slotDel) { arm('d' + d.slotDel, () => { ls.del(KEY(+d.slotDel)); ls.del(META(+d.slotDel)); renderSheet(); }); return; }
        if (d.act === 'resetAll') { arm('reset', () => resetAll()); return; }
        return;
      }
      if (d.add) { sheet.words.push(d.add); sheet.keepScroll = true; renderSheet(); return; }
      if (d.rm != null) { sheet.words.splice(+d.rm, 1); sheet.keepScroll = true; renderSheet(); return; }
      if (d.mv) { const [i, k] = d.mv.split(':').map(Number); const j = i + k; if (j >= 0 && j < sheet.words.length) [sheet.words[i], sheet.words[j]] = [sheet.words[j], sheet.words[i]]; sheet.keepScroll = true; renderSheet(); return; }
      if (d.act === 'autofill') { sheet.words = E.autoCompose(S, sheet.lang, sheet.cs, sheet.q).map((t) => t.w).filter(Boolean); sheet.keepScroll = true; renderSheet(); return; }
      if (d.act === 'clearSent') { sheet.words = []; renderSheet(); return; }
      if (d.act === 'submitSay') { submitSay(); return; }
      return;
    }
    if (running) return;
    if (d.warn) { const o = S.forecast.find((x) => x.id === +d.warn); if (!o) return; const O = E.OMENS[o.type]; openCompose({ title: `📢 ${O.n} 경고`, desc: `“${O.warn}”`, lang: 'home', cs: O.c, cost: E.COST.warn, submitLabel: '경고하기', submit: (w) => { const r = E.warn(S, o.id, w); if (r.ok) r.after = r.prep ? '그들은 서둘러 대비하기 시작했다.' : '그들은 제대로 알아듣지 못한 것 같다.'; return r; } }); return; }
    if (d.camp) { const I = E.CAMP_SAY[d.camp]; openCompose({ title: `🏕️ 이방인에게: ${I.n}`, lang: 'nb', cs: I.cs, cost: E.COST.camp, submit: (w) => E.campSpeak(S, d.camp, w) }); return; }
    if (d.probe) { act(E.probe(S, +d.probe)); return; }
    if (d.talk) { act(E.talk(S, +d.talk)); return; }
    if (d.pick) { const id = +d.pick; selStudent = id; selStudents = selStudents.includes(id) ? selStudents.filter((x) => x !== id) : selStudents.concat([id]); renderRight(); return; }
    if (d.tsel) { const id = +d.tsel; selStudents = selStudents.includes(id) ? selStudents.filter((x) => x !== id) : selStudents.concat([id]).slice(0, E.classCap(S)); renderAct(); return; }
    if (d.tw) { const [pid, c] = d.tw.split(':'); act(E.teachWord(S, +pid, c)); return; }
    if (d.relesson) { const L = S.lessons.find((x) => x.id === +d.relesson); if (!L) return; const T = E.TECH[L.tid]; openCompose({ title: `📚 ${T.n} 다시 설명하기`, lang: 'home', cs: T.c, cost: E.COST.reexplain, submit: (w) => E.reexplain(S, L.id, w) }); return; }
    if (d.addstu) { const sel = $(`#sel-add-${d.addstu}`); if (sel) act(E.addStudent(S, +d.addstu, +sel.value)); return; }
    if (d.stoplesson) { act(E.cancelLesson(S, +d.stoplesson)); return; }
    if (d.bld) { const [k, id] = d.bld.split(':'); const kind = k; const key = kind === 'h' ? +id : id; const Dd = kind === 'h' ? E.HOUSES[key] : E.BLD[key]; openCompose({ title: `${Dd.icon} ${Dd.n} 짓자고 설명하기`, desc: Dd.d, lang: 'home', cs: Dd.c, cost: E.COST.build, submitLabel: '설명하기', submit: (w) => { const r = E.startBuild(S, kind, key, w); if (r.res) { r.after = r.ok ? '그들은 고개를 끄덕이며 재료를 모으러 흩어졌다.' : '그들은 서로 얼굴만 쳐다볼 뿐이다. 단어나 어순을 고쳐 다시 설명해 보자.'; return Object.assign({}, r, { ok: true }); } return r; } }); return; }
    if (d.teach) { selTech = d.teach; tab = 'act'; renderRight(); return; }
    switch (d.act) {
      case 'observe': ctab = 'feed'; feedFilter = 'open'; act(E.observe(S)); break;
      case 'picture': ctab = 'feed'; feedFilter = 'open'; act(E.showPicture(S, selPic)); break;
      case 'talk': ctab = 'feed'; if (selTalk) act(E.talk(S, selTalk)); break;
      case 'lesson': { const T = E.TECH[selTech]; const ps = selStudents.map((id) => S.people.find((x) => x.id === id)).filter(Boolean); if (!T || !ps.length) return; const ids = ps.map((p) => p.id); openCompose({ title: `📚 ${ps.map((p) => p.name).join(', ')}에게 ${T.n} 설명하기`, desc: T.d, lang: 'home', cs: T.c, cost: E.COST.lesson, who: ps.length > 1 ? '학생들' : ps[0].name, submitLabel: '수업 시작', submit: (w) => { const r = E.startLesson(S, T.id, ids, w); if (r.ok) selStudents = []; return r; } }); break; }
      case 'teachWord': if (selWordP && selWordC) act(E.teachWord(S, selWordP, selWordC)); break;
      case 'coin': { const K = C(selCoin); const p = S.people.find((x) => x.id === selStudent); if (!p) return; openCompose({ title: `🧩 ${p.name}에게 '${K.ko}' 정의하기`, desc: `“${K.idea}”`, lang: 'home', cs: K.parts, cost: E.COST.coin, who: p.name, submitLabel: '정의 시작', submit: (w) => E.startCoin(S, selCoin, p.id, w) }); break; }
      case 'reCoin': { const K = C(S.coin.cid); openCompose({ title: `🧩 '${K.ko}' 다시 설명하기`, lang: 'home', cs: K.parts, cost: E.COST.reexplain, submit: (w) => E.reexplainCoin(S, w) }); break; }
      case 'cancelCoin': E.cancelCoin(S); act(); break;
      case 'miracle': act(E.miracle(S)); break;
      case 'repair': act(E.repair(S)); break;
      case 'hint': act(E.hint(S)); break;
      case 'autoWarn': E.toggleAuto(S, 'warn'); act(); break;
      case 'autoRepair': E.toggleAuto(S, 'repair'); act(); break;
      default: break;
    }
  });
  function onChoice(i) {
    const v = E.eventView(S); if (!v) return;
    const c = v.choices[i]; if (!c || c.disabled) return;
    if (c.say) { openCompose({ title: `🗣️ ${v.title}`, desc: c.label, lang: 'home', cs: c.say.cs, q: c.say.q, submit: (w) => E.resolveEvent(S, i, w) || { ok: false, msg: '?' } }); return; }
    E.resolveEvent(S, i);
    flushNotice(); save(); renderAll();
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sel-pic') selPic = t.value;
    else if (t.id === 'sel-talk') selTalk = +t.value;
    else if (t.id === 'sel-tech') { selTech = t.value; selStudents = []; renderAct(); }
    else if (t.id === 'sel-wp') { selWordP = +t.value; selWordC = null; renderAct(); }
    else if (t.id === 'sel-wc') selWordC = t.value;
    else if (t.id === 'sel-student' || t.id === 'sel-student2') selStudent = +t.value;
    else if (t.id === 'sel-coin') { selCoin = t.value; renderAct(); }
    else if (t.dataset.gram) { E.setGram(S, S.langs[noteLang] ? noteLang : 'home', t.dataset.gram, t.value); flushNotice(); save(); renderLex(); renderTop(); }
  });
  document.addEventListener('input', (e) => { const t = e.target; if (t.id === 'pick-q' && sheet) { sheet.filter = t.value; applyFilter(); return; } if (t.dataset.lab) { E.setTarget(S, t.dataset.lab, t.value / 100); renderLabor(); } });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheet) { closeSheet(); return; }
    if ((e.key === 'n' || e.key === 'N') && !sheet && !/INPUT/.test(document.activeElement.tagName) && !S.modal.length && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) endTurn();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  function showHelp() {
    $('#modal').dataset.help = 1;
    $('#mo-title').textContent = '도움말';
    $('#mo-words').innerHTML = '';
    $('#mo-body').textContent = [
      '당신은 모든 것을 아는 AI입니다. 하지만 부족은 당신의 말을 모르고, 당신도 그들의 말을 모릅니다.',
      '',
      '① 듣고 해독하기 — ‘들은 말’에는 상황 설명과 함께 그들이 한 문장이 쌓입니다. 단어를 눌러 뜻을 직접 적으세요. 한 문장의 단어가 모두 맞으면 ✓ 해독되고, 그 단어들은 확인됩니다. 하나라도 틀리면 “어딘가 틀렸다”고만 알려줍니다 — 여러 문장을 비교해 추리하세요.',
      '② 문법 노트 — 어순, 꾸미는 말의 위치, 부정어, 물음 표지. 해독한 문장으로 맞는지 검증됩니다. 문장을 조립할 때 이 노트대로 단어가 놓입니다.',
      '③ 말하기 — 경고·수업·설득은 모두 그들의 말로 문장을 만들어 말해야 합니다. 틀린 단어를 쓰면 그들이 엉뚱한 것을 떠올리고, 어순이 틀리면 고개를 갸웃합니다. 그 반응이 다음 해독의 단서입니다.',
      '④ 새 개념 — 수, 계절, 세균, 금속은 그들의 말에 없습니다. 아는 말을 엮어 정의하면 새 단어가 생기고, 대화를 통해 사람들에게 퍼집니다.',
      '⑤ 턴 — 턴마다 태양 전지로 ⚡에너지가 찹니다. 그림은 ⚡3에 턴당 한 번뿐입니다. 다 쓰면 ‘다음 계절’을 누르세요. 시대가 갈수록 한 턴이 반년, 1년, 몇 년으로 길어집니다. 수업·정의는 진행 중인 동안 턴마다 ⚡1을 씁니다.',
      '⑥ 지식은 사람 안에 있다 — 아는 사람이 모두 죽으면 사라집니다. 수업 → 실습 → 정착.',
      '⑦ 수업과 학생 — 인구가 늘수록 한 수업에 여러 학생을, 여러 수업을 동시에 열 수 있습니다. 이미 부족이 아는 지식도 아직 모르는 사람(특히 아이)에게 다시 가르칠 수 있고, 그땐 직접 보여줄 수 있어 빠릅니다. 새 말은 한 사람에게 콕 집어 가르칠 수도 있습니다.',
      '⑧ 건설 — 집과 건물(우물, 대장간, 학교…)은 무엇을 지을지 그들의 말로 설명해야 생깁니다. 집은 한 단계씩 발전합니다.',
      '⑨ 성격 — 호기심·총명은 빨리 배우고, 고집은 느리지만 실습에 강하며, 이야기꾼은 말을 퍼뜨리고, 튼튼/병약은 수명을, 겁많음·의심은 신뢰를 바꿉니다.',
      '⑩ 매 게임 다른 언어 — 소리·철자·단어 길이·어순·문법이 게임마다 새로 정해집니다. 저장 슬롯 3개에 서로 다른 세계를 둘 수 있습니다.',
      '⑪ 이야기와 이방인 — 가을·겨울 밤엔 부족의 옛이야기가 들립니다. 다 해독하면 보상이 있습니다. 강 건너 이방인은 전혀 다른 말을 씁니다.',
      '',
      '목표: 그들이 스스로 컴퓨터를 만들게 하는 것.',
      '단축키: N 다음 턴, Esc 닫기',
    ].join('\n');
    $('#mo-choices').innerHTML = '<button id="help-close">닫기</button>';
    $('#modal').classList.remove('hidden');
  }

  // ---------- 마을 풍경 ----------
  const cv = $('#scene'), cx = cv.getContext('2d');
  function hash(i, k) { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
  function drawScene(t) {
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = E.seasonOf(S.day), era = E.era(S), F = E.fx(S);
    cx.textAlign = 'start';
    const night = running ? Math.max(0, Math.cos(t / 260)) * 0.75 : 0;
    const skyTop = [[120, 180, 230], [90, 160, 230], [150, 170, 200], [170, 185, 200]][s];
    const mix = (c, k) => c.map((v, i) => Math.round(v * (1 - k) + [10, 14, 30][i] * k));
    const g = cx.createLinearGradient(0, 0, 0, H * 0.6);
    g.addColorStop(0, `rgb(${mix(skyTop, night)})`); g.addColorStop(1, `rgb(${mix([230, 220, 200], night)})`);
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    if (night > 0.4) { cx.fillStyle = '#f4f1d8'; cx.beginPath(); cx.arc(W * 0.8, H * 0.14, 10, 0, 7); cx.fill(); for (let i = 0; i < 40; i++) { cx.fillStyle = `rgba(255,255,255,${0.3 + hash(i, 9) * 0.5})`; cx.fillRect(hash(i, 1) * W, hash(i, 2) * H * 0.5, 1.5, 1.5); } }
    else { cx.fillStyle = S.drought && S.day < S.drought.until ? '#ffd27a' : '#fff3c4'; cx.beginPath(); cx.arc(W * 0.78, H * 0.12 + 10, 14, 0, 7); cx.fill(); }
    cx.fillStyle = s === 3 ? '#9fb0bf' : '#6f8290';
    cx.beginPath(); cx.moveTo(0, H * 0.5);
    for (let i = 0; i <= 12; i++) cx.lineTo(W * i / 12, H * (0.28 + hash(i, 3) * 0.18));
    cx.lineTo(W, H * 0.5); cx.fill();
    if (s === 3) { cx.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i <= 12; i++) { const x = W * i / 12, y = H * (0.28 + hash(i, 3) * 0.18); cx.beginPath(); cx.moveTo(x - 8, y + 8); cx.lineTo(x, y); cx.lineTo(x + 8, y + 8); cx.fill(); } }
    cx.fillStyle = ['#6e9e45', '#4f7d32', '#a8873a', '#dfe6ea'][s]; cx.fillRect(0, H * 0.48, W, H);
    cx.strokeStyle = s === 3 ? '#b8d3e0' : '#4a8fc0'; cx.lineWidth = 14;
    cx.beginPath(); cx.moveTo(W * 0.88, H * 0.48); cx.bezierCurveTo(W * 0.8, H * 0.65, W * 0.98, H * 0.8, W * 0.9, H); cx.stroke();
    if (S.camp) { for (let i = 0; i < 4; i++) { const x = W * (0.93 + (i % 2) * 0.04), y = H * (0.56 + i * 0.05); cx.fillStyle = '#b5652e'; cx.beginPath(); cx.moveTo(x - 7, y); cx.lineTo(x, y - 11); cx.lineTo(x + 7, y); cx.fill(); } }
    if (F.farmUnlock) {
      const fc = ['#8cc06b', '#5e9a3a', '#e2bc4a', '#9c8a6e'][s];
      const rows = Math.min(10, 2 + Math.floor(S.pop / 60));
      for (let i = 0; i < rows; i++) { cx.fillStyle = i % 2 ? fc : shade(fc, -12); cx.fillRect(W * 0.02 + (i % 5) * W * 0.06, H * (0.78 + Math.floor(i / 5) * 0.09), W * 0.055, H * 0.07); }
    }
    const nH = Math.min(36, Math.ceil(S.pop / 6));
    for (let i = 0; i < nH; i++) {
      const x = W * (0.08 + hash(i, 4) * 0.72), y = H * (0.52 + hash(i, 5) * 0.2);
      if (Math.abs(x - W * 0.5) < 26 && y > H * 0.55) continue;
      drawHouse(x, y, S.house, i, s, night, t);
    }
    const bl = E.BUILDINGS.filter((b) => S.built[b.id]);
    cx.font = '16px serif'; cx.textAlign = 'center';
    bl.forEach((b, i) => { cx.fillText(b.icon, W * (0.12 + (i % 7) * 0.1), H * (0.46 + Math.floor(i / 7) * 0.05)); });
    if (F.selfProphecy) { cx.fillStyle = '#ddd'; cx.beginPath(); cx.arc(W * 0.7, H * 0.44, 9, Math.PI, 0); cx.fill(); }
    if (era >= 6) { cx.fillStyle = '#5a4a44'; cx.fillRect(W * 0.32, H * 0.3, 9, 50); smoke(W * 0.32 + 4, H * 0.3, t, 1.4); }
    if (S.techs.radio && S.techs.radio.st === 'est') { cx.strokeStyle = '#bbb'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(W * 0.4, H * 0.48); cx.lineTo(W * 0.42, H * 0.12); cx.lineTo(W * 0.44, H * 0.48); cx.stroke(); cx.fillStyle = (t / 500 | 0) % 2 ? '#f44' : '#600'; cx.beginPath(); cx.arc(W * 0.42, H * 0.12, 3, 0, 7); cx.fill(); }
    const fx0 = W * 0.44, fy0 = H * 0.72;
    for (let i = 0; i < 3; i++) { cx.fillStyle = ['#ff6a00', '#ffb300', '#ffe680'][i]; const f = 1 + Math.sin(t / 90 + i) * 0.25; cx.beginPath(); cx.ellipse(fx0, fy0 - 4 * i * f, 7 - i * 2, 9 - i * 2 + f * 2, 0, 0, 7); cx.fill(); }
    smoke(fx0, fy0 - 14, t, 0.8);
    const mx = W * 0.5, my = H * 0.74;
    const glow = 0.25 + S.ap / Math.max(1, E.apCap(S)) * 0.6 + (S.lessons.length || S.coin ? Math.sin(t / 300) * 0.15 : 0);
    const gg = cx.createRadialGradient(mx, my - 26, 2, mx, my - 26, 46);
    gg.addColorStop(0, `rgba(94,230,224,${Math.max(0, glow)})`); gg.addColorStop(1, 'rgba(94,230,224,0)');
    cx.fillStyle = gg; cx.fillRect(mx - 50, my - 80, 100, 100);
    cx.fillStyle = '#111418'; cx.beginPath(); cx.moveTo(mx - 13, my); cx.lineTo(mx - 10, my - 50); cx.lineTo(mx + 10, my - 54); cx.lineTo(mx + 14, my); cx.closePath(); cx.fill();
    cx.fillStyle = `rgba(94,230,224,${Math.min(1, 0.4 + glow * 0.6)})`; cx.fillRect(mx - 6, my - 40, 12, 9);
    if (S.integrity < 60) { cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(mx - 8, my - 46); cx.lineTo(mx - 2, my - 30); cx.lineTo(mx - 6, my - 18); cx.stroke(); }
    const nP = Math.min(28, S.pop);
    for (let i = 0; i < nP; i++) {
      const by = H * (0.6 + hash(i, 6) * 0.3), bx = W * (0.1 + hash(i, 7) * 0.75);
      let x = bx + Math.sin(t / (1500 + hash(i, 8) * 2500) + i) * 18, y = by;
      const nst = S.lessons.reduce((a, L) => a + L.students.length, 0);
      if (i < Math.min(8, nst)) { x = mx + 20 + (i % 4) * 7; y = my - 2 + Math.floor(i / 4) * 8; }
      if (S.coin && i === 9) { x = mx - 22; y = my - 2; }
      cx.fillStyle = S.plague && S.day < S.plague.until && hash(i, 10) < 0.3 ? '#8a6aa8' : '#3a2a20';
      cx.fillRect(x - 1.5, y - 7, 3, 7); cx.beginPath(); cx.arc(x, y - 9, 2.2, 0, 7); cx.fill();
    }
    if (s === 3) { cx.fillStyle = 'rgba(255,255,255,.85)'; const n = S.harsh && S.day < S.harsh.until ? 120 : 50; for (let i = 0; i < n; i++) { const x = (hash(i, 11) * W + t / (20 + hash(i, 12) * 40)) % W, y = (hash(i, 13) * H + t / (12 + hash(i, 14) * 10)) % H; cx.fillRect(x, y, 2, 2); } }
    if (S.plague && S.day < S.plague.until) { cx.fillStyle = 'rgba(80,40,110,.18)'; cx.fillRect(0, 0, W, H); }
    if (night > 0) { cx.fillStyle = `rgba(5,8,20,${night * 0.55})`; cx.fillRect(0, 0, W, H); }
    $('#scene-tag').textContent = `${E.SEASONS[s]} · ${E.ERAS[era]} · ${E.HOUSES[S.house].n} ${nH}채${bl.length ? ` · 건물 ${bl.length}` : ''}`;
  }
  function shade(hex, n) { const v = parseInt(hex.slice(1), 16); const c = [v >> 16, (v >> 8) & 255, v & 255].map((x) => Math.max(0, Math.min(255, x + n))); return `rgb(${c})`; }
  function smoke(x, y, t, k) { for (let i = 0; i < 5; i++) { const p = ((t / 1200) + i / 5) % 1; cx.fillStyle = `rgba(200,200,200,${0.35 * (1 - p)})`; cx.beginPath(); cx.arc(x + Math.sin(p * 6 + i) * 4 * k, y - p * 40 * k, 3 + p * 6 * k, 0, 7); cx.fill(); } }
  function drawHouse(x, y, tier, i, s, night, t) {
    const snow = s === 3, lit = night > 0.3;
    if (tier === 0) { cx.fillStyle = '#7a5a3a'; cx.beginPath(); cx.moveTo(x - 9, y); cx.lineTo(x, y - 14); cx.lineTo(x + 9, y); cx.fill(); cx.fillStyle = '#2a1a10'; cx.fillRect(x - 2, y - 5, 4, 5); }
    else if (tier === 1) { cx.fillStyle = '#8a6a44'; cx.beginPath(); cx.ellipse(x, y, 11, 10, 0, Math.PI, 0); cx.fill(); cx.fillStyle = snow ? '#eef' : '#c2a060'; cx.beginPath(); cx.ellipse(x, y - 6, 12, 6, 0, Math.PI, 0); cx.fill(); cx.fillStyle = '#2a1a10'; cx.fillRect(x - 2, y - 6, 4, 6); }
    else if (tier <= 4) { cx.fillStyle = tier === 2 ? '#c9a77a' : tier === 3 ? '#bfb3a0' : '#d8cfc0'; cx.fillRect(x - 10, y - 12, 20, 12); cx.fillStyle = snow ? '#eef' : (tier === 2 ? '#8a6a44' : tier === 3 ? '#6a6058' : '#3d4a5a'); cx.beginPath(); cx.moveTo(x - 13, y - 12); cx.quadraticCurveTo(x, tier === 4 ? y - 24 : y - 21, x + 13, y - 12); cx.fill(); cx.fillStyle = lit ? '#ffd27a' : '#40362c'; cx.fillRect(x - 6, y - 9, 4, 4); }
    else { const h = tier === 5 ? 18 : 22 + (i % 4) * 8; cx.fillStyle = tier === 5 ? '#9a5a44' : '#8a96a4'; cx.fillRect(x - 8, y - h, 16, h); cx.fillStyle = lit || tier === 6 ? '#ffe08a' : '#556'; for (let k = 4; k < h - 2; k += 6) { cx.fillRect(x - 5, y - h + k, 3, 3); cx.fillRect(x + 2, y - h + k, 3, 3); } if (tier === 5 && i % 3 === 0) smoke(x + 5, y - h, t, 0.6); }
  }

  function frame(t) { tickTurn(); drawScene(t); requestAnimationFrame(frame); }

  // ---------- 시작 ----------
  S = load();
  if (!S) { S = E.newGame(); save(); }
  if (!S.inTurn && !S.over) running = true;
  renderAll();
  requestAnimationFrame(frame);
  window.__oracle = { get S() { return S; }, E };
})();
