// 화면. 상태 s는 engine.js가 바꾸고, 여기서는 그리기와 입력만 맡습니다.
(function () {
  'use strict';
  const E = RapEngine, C = RapContent, A = RapArt, B = RapBeat;
  const $ = (q) => document.querySelector(q);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const SAVE = 'rapper-sim-save', ENDS = 'rapper-sim-endings';
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 불가 환경에서도 게임은 진행 */ } };

  let s = null, tab = 'chart', modal = null, delta = null, last = null;
  let form = { name: '', origin: 'poet', hat: 'cap', top: A.TOPS[0] };

  const num = (n) => { n = Math.round(n); return Math.abs(n) >= 1e4 ? (Math.floor(Math.abs(n) / 1e3) / 10 * Math.sign(n)).toLocaleString('ko') + '만' : n.toLocaleString('ko'); };
  const won = (n) => { n = Math.round(n); return Math.abs(n) >= 1e4 ? (Math.trunc(n / 1e3) / 10).toLocaleString('ko') + '억원' : n.toLocaleString('ko') + '만원'; };
  const NAMES = { ...C.STATS, energy: '체력', mental: '멘탈', money: '돈', fans: '팬', respect: '리스펙', buzz: '화제성' };
  function chips(d) {
    if (!d) return '';
    const h = Object.keys(NAMES).filter((k) => d[k] && Math.abs(d[k]) >= 0.05).map((k) => {
      const v = d[k], a = Math.abs(v), t = k === 'money' ? won(a) : k === 'fans' ? num(a) : (Math.round(a * 10) / 10);
      return `<span class="${v > 0 ? 'up' : 'down'}">${NAMES[k]} ${v > 0 ? '+' : '−'}${t}</span>`;
    }).join('');
    return h ? `<div class="chips">${h}</div>` : '';
  }
  const bar = (n, v, c) => `<div class="bar"><span>${n}</span><i style="--w:${Math.min(100, v)}%;--c:${c}"></i><b>${Math.round(v)}</b></div>`;
  const btn = (a, v, html, cls, extra) => `<button type="button" id="b-${a}-${v}" data-a="${a}" data-v="${v}" class="${cls || ''}" ${extra || ''}>${html}</button>`;
  const press = (x) => `aria-pressed="${!!x}"`;

  // ---------- 시작 화면 ----------
  function startView() {
    const got = load(ENDS) || [], look = { hat: form.hat, top: form.top };
    return `<div class="start"><div class="pic">${A.scene({ place: 'home', home: 0, look, mental: 80 })}</div>
      <form id="f"><div><h1>래퍼 시뮬레이션</h1><p>반지하 원룸의 무명 래퍼. 3년 안에 씬의 정상까지 올라가세요.</p></div>
      <div><label for="nm">랩네임</label><input type="text" id="nm" maxlength="10" placeholder="MC 무명" autocomplete="off" value="${esc(form.name)}"></div>
      <fieldset><legend>출신</legend><div class="opts">${Object.entries(C.ORIGINS).map(([k, o]) => btn('origin', k, `${o.name}<small>${o.desc}</small>`, '', press(form.origin === k))).join('')}</div></fieldset>
      <div class="looks"><fieldset><legend>머리</legend><div class="row">${Object.entries(A.HATS).map(([k, n]) => btn('hat', k, n, '', press(form.hat === k))).join('')}</div></fieldset>
      <fieldset><legend>옷 색</legend><div class="row">${A.TOPS.map((c, i) => btn('top', i, '', 'sw', `${press(form.top === c)} aria-label="${['빨강', '파랑', '초록', '흰색', '분홍'][i]}" style="--c:${c};background:${c}"`)).join('')}</div></fieldset></div>
      <div class="foot"><button class="go" id="begin">데뷔 준비 시작</button></div>
      <p class="ends">${got.length ? `지금까지 본 엔딩 ${got.length}/${Object.keys(C.ENDINGS).length}: ${got.filter((e) => C.ENDINGS[e]).map((e) => C.ENDINGS[e][0]).join(', ')}` : `엔딩은 모두 ${Object.keys(C.ENDINGS).length}가지입니다. 진행 상황은 이 브라우저에 자동으로 저장됩니다.`}</p></form></div>`;
  }

  // ---------- 게임 화면 ----------
  const GOALS = ['봄 사이퍼 대회', '여름 페스티벌', '오디션 〈랩 스타디움〉', '연말 시상식'];
  function gameView() {
    const d = E.date(s), rk = E.ranking(s).findIndex((r) => r.me) + 1;
    const a = (id, cls) => { const x = E.ACTIONS[id], why = E.blocked(s, id), c = E.costOf(s, x.cost); return btn('act', id, `<b>${x.name}</b><small>${id === 'show' ? E.venue(s) + '. ' : ''}${x.desc}</small><small>${why || (c ? `체력 −${c}` : '체력 +')}</small>`, cls, why ? 'disabled' : ''); };
    const sp = (id, n, t, cls) => { const why = E.blocked(s, id); return btn('open', id, `<b>${n}</b><small>${t}</small><small>${why || `체력 −${E.costOf(s, E.COST[id])}`}</small>`, cls, why ? 'disabled' : ''); };
    const r = s.report;
    return `<header><h1>${esc(s.name)}</h1><span class="date">${d.year}년차 ${E.SEASONS[d.season]} ${d.week}주</span>${btn('help', 0, '도움말')}${btn('quit', 0, '새 게임')}</header>
    <div class="game"><div class="left">
      <div class="pic">${A.scene(s)}</div>
      <div class="nums"><div><b>${num(s.fans)}</b><span>팬</span></div><div><b>${won(s.money)}</b><span>${s.label ? C.LABELS[s.label].name : '독립 래퍼'}</span></div><div><b>${rk}위</b><span>씬 순위 (6명 중)</span></div><div><b>${s.best ? s.best + '위' : '없음'}</b><span>차트 최고</span></div></div>
      <div class="say"><p>${esc(s.msg)}</p>${chips(delta)}${r && s.slot === 0 && r.week === s.week - 1 ? `<p class="s mute" style="font-size:14px;font-weight:400">지난주 결산: 팬 ${r.fans < 0 ? '−' : '+'}${num(Math.abs(r.fans))}, 음원 수입 ${won(r.music)}, 월세 ${won(r.rent)}</p>` : ''}</div>
      <div class="slots">남은 행동 ${[0, 1, 2].map((i) => `<i class="${i < E.SLOTS - s.slot ? 'on' : ''}"></i>`).join('')}<span>${GOALS[d.season]} (${d.week === 4 ? '이번 주' : 4 - d.week + '주 뒤'})</span></div>
      <div class="acts">${sp('track', '곡 만들기', `유행: ${C.BEATS[s.trend].name}`, 'go')}${sp('release', '발매하기', `미발매 ${E.unreleased(s).length}곡`, 'go')}${a('show', 'dark')}${sp('battle', '길거리 배틀', '이기면 리스펙 상승', 'dark')}${['write', 'flow', 'voice', 'lesson', 'sns', 'crew', 'job', 'rest'].map((x) => a(x)).join('')}</div>
    </div><div class="right">
      <div class="panel bars">${bar('체력', s.energy, s.energy < 25 ? '#d9261f' : '#1f7a4a')}${bar('멘탈', s.mental, s.mental < 25 ? '#d9261f' : '#1746d1')}<div class="sep"></div>${Object.entries(C.STATS).map(([k, n]) => bar(n, s.stats[k], '#17130a')).join('')}<div class="sep"></div>${bar('리스펙', s.respect, '#ef7b1c')}${bar('화제성', s.buzz, '#ef7b1c')}</div>
      <div class="panel"><div class="tabs">${[['chart', '차트'], ['music', '내 곡'], ['shop', '상점'], ['scene', '씬']].map(([k, n]) => btn('tab', k, n, '', press(tab === k))).join('')}</div>${TABS[tab]()}</div>
    </div></div>`;
  }
  const playBtn = (t) => btn('play', t.id, B.on === 't' + t.id ? '정지' : '듣기', 'ghost', `data-b="${t.beat}" aria-label="${esc(t.title)} 비트 ${B.on === 't' + t.id ? '정지' : '듣기'}"`);
  const TABS = {
    chart: () => `<ol class="list">${s.chart.slice(0, 10).map((c, i) => { const m = !c.last ? '신곡' : c.last > i + 1 ? `▲${c.last - i - 1}` : c.last < i + 1 ? `▼${i + 1 - c.last}` : '유지'; return `<li class="${c.me ? 'me' : ''}"><span class="n">${i + 1}</span><div>${esc(c.title)}<small>${esc(c.artist)}</small></div><small>${m}</small></li>`; }).join('')}</ol>${s.chart.slice(10).filter((c) => c.me).map((c) => `<p class="s mute">〈${esc(c.title)}〉 현재 ${E.rankOf(s, c.id)}위</p>`).join('')}`,
    music: () => {
      const un = E.unreleased(s), line = (t) => `<li><div>${esc(t.title)}<small>${C.BEATS[t.beat].name}, ${C.TOPICS[t.topic].name}</small><small>“${esc(t.line[0])} / ${esc(t.line[1])}”</small></div><span class="q">${t.q}점</span>${playBtn(t)}</li>`;
      return `<h3>미발매 곡</h3>${un.length ? `<ul class="list">${un.map(line).join('')}</ul>` : '<p class="mute s">아직 없습니다. ‘곡 만들기’로 첫 곡을 녹음하세요.</p>'}<h3>발매 기록</h3>${s.releases.length ? `<ul class="list">${s.releases.slice().reverse().map((r) => `<li><div>${esc(r.title)}<small>${E.KINDS[r.kind].name}, 평균 ${r.q}점</small><small>팬 +${num(r.fans)}, 수입 ${won(r.money)}</small></div><span class="q">최고 ${r.peak}위</span></li>`).join('')}</ul>` : '<p class="mute s">4곡을 모으면 EP, 8곡이면 정규 앨범을 낼 수 있습니다.</p>'}`;
    },
    shop: () => {
      const h = C.HOMES[s.home + 1], buy = (id, p, dis) => btn('buy', id, won(p), 'ghost', dis ? 'disabled' : '');
      return `<p class="s mute">쇼핑은 행동을 쓰지 않습니다. 지금 집: ${C.HOMES[s.home].name}, 월세 매주 ${won(C.HOMES[s.home].rent)}</p><ul class="list">${h ? `<li><div>${h.name}<small>휴식 회복 +${h.rest}, 곡 완성도 +${h.q}, 월세 매주 ${won(h.rent)}</small></div>${buy('home', h.price, s.money < h.price)}</li>` : ''}${C.ITEMS.map((i) => `<li><div>${i.name}<small>${i.desc}</small></div>${s.items.includes(i.id) ? '<span class="q">보유</span>' : buy(i.id, i.price, s.money < i.price)}</li>`).join('')}</ul>`;
    },
    scene: () => `<h3>래퍼 순위</h3><ol class="list">${E.ranking(s).map((r, i) => `<li class="${r.me ? 'me' : ''}"><span class="n">${i + 1}</span><div>${esc(r.name)}<small>${r.me ? '당신' : r.desc}</small></div><span class="q">${num(r.fans)}</span></li>`).join('')}</ol><h3>수상 기록</h3>${s.awards.length ? `<ul class="list">${s.awards.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="mute s">아직 없습니다.</p>'}<h3>지난 일</h3><ul class="list">${s.log.slice(1, 9).map((l) => `<li><small>${l.w}주차</small><div class="s">${esc(l.t)}</div></li>`).join('')}</ul>`,
  };

  // ---------- 창 ----------
  const dlg = (title, body, foot, cls) => `<div class="veil"><div class="dlg ${cls || ''}" role="dialog" aria-modal="true" aria-labelledby="dt" tabindex="-1">${body.startsWith('<div class="vs"') || body.startsWith('<div class="pic"') ? body.replace('<!--h-->', `<h2 id="dt">${title}</h2>`) : `<h2 id="dt">${title}</h2>${body}`}${foot ? `<div class="foot">${foot}</div>` : ''}</div></div>`;
  function trackDlg() {
    const m = modal, b = C.BEATS[m.beat], ok = b.best.includes(m.topic), bad = b.bad.includes(m.topic), bars = E.barFor(s, m.topic);
    return dlg('곡 만들기', `
      <fieldset><legend>비트</legend><div class="opts">${Object.entries(C.BEATS).map(([k, x]) => btn('beat', k, `${x.name}<small>${Object.keys(x.w).slice(0, 2).map((q) => C.STATS[q]).join(', ')} 중요${s.trend === k ? '. 유행 중' : ''}</small>`, '', press(m.beat === k))).join('')}</div></fieldset>
      <div class="row">${btn('play', 'pv', B.on === 'tpv' ? '정지' : '비트 들어 보기', 'ghost', `data-b="${m.beat}"`)}<span class="s">이 주제와의 궁합: <b>${ok ? '아주 좋음' : bad ? '나쁨' : '보통'}</b></span></div>
      <fieldset><legend>주제</legend><div class="opts">${Object.entries(C.TOPICS).map(([k, x]) => btn('topic', k, x.name, '', press(m.topic === k))).join('')}</div></fieldset>
      <fieldset><legend>비트 구하기</legend><div class="opts">${Object.entries(E.SOURCES).map(([k, x]) => btn('source', k, `${x.name}<small>${x.price ? won(x.price) + ', 완성도 +' + x.q : '공짜'}</small>`, '', `${press(m.source === k)} ${s.money < x.price ? 'disabled' : ''}`)).join('')}</div></fieldset>
      <fieldset><legend>다음 줄을 골라 가사를 완성하세요</legend><div class="verse">${bars.line}<br><em>${m.bar == null ? '……' : bars.opts[m.bar][0]}</em></div><div class="stack" style="margin-top:8px">${bars.opts.map((o, i) => btn('bar', i, o[0], 'pick', press(m.bar === i))).join('')}</div></fieldset>`,
      btn('close', 0, '취소', 'ghost') + btn('record', 0, m.bar == null ? '가사를 먼저 고르세요' : '녹음하기', 'go', m.bar == null ? 'disabled' : ''));
  }
  function trackDone() {
    const r = modal.r, t = r.track;
    return dlg(`〈${esc(t.title)}〉 완성`, `<div class="row"><span class="score">${t.q}</span><span>점<br><small class="mute">${C.BEATS[t.beat].name}, ${C.TOPICS[t.topic].name}</small></span></div>
      <div class="verse">${t.line[0]}<br><em>${t.line[1]}</em></div>${r.grade < 2 ? `<p class="s">라임까지 맞는 줄은 “${r.best}”였습니다.</p>` : '<p class="s">라임과 내용이 모두 맞아떨어졌습니다.</p>'}
      <ul class="sum">${r.parts.map(([n, v]) => `<li><span>${n}</span><b class="${v < 0 ? 'down' : ''}">${v < 0 ? '−' : '+'}${Math.abs(Math.round(v))}</b></li>`).join('')}</ul>`, playBtn(t) + btn('close', 0, '좋아', 'go'));
  }
  function releaseDlg() {
    const m = modal, un = E.unreleased(s), K = E.KINDS[m.kind], ids = m.ids;
    return dlg('발매하기', `<fieldset><legend>형태</legend><div class="opts">${Object.entries(E.KINDS).map(([k, x]) => btn('kind', k, `${x.name}<small>${x.n}곡${x.n > 1 ? `, 파급력 ${x.mul}배` : ''}</small>`, '', `${press(m.kind === k)} ${un.length < x.n ? 'disabled' : ''}`)).join('')}</div></fieldset>
      <fieldset><legend>곡 고르기 (${ids.length}/${K.n})</legend><p class="s mute">완성도가 가장 높은 곡이 타이틀이 됩니다. 이번 시즌 유행은 ${C.BEATS[s.trend].name}입니다.</p><div class="stack">${un.slice().sort((a, b) => b.q - a.q).map((t) => btn('song', t.id, `${esc(t.title)} <small>${t.q}점, ${C.BEATS[t.beat].name}</small>`, 'pick', press(ids.includes(t.id)))).join('')}</div></fieldset>
      <fieldset><legend>뮤직비디오</legend>${btn('mv', 0, `촬영하기 <small>${won(E.MV)}, 차트 점수 크게 상승</small>`, 'pick', `${press(m.mv)} ${s.money < E.MV ? 'disabled' : ''}`)}</fieldset>`,
      btn('close', 0, '취소', 'ghost') + btn('drop', 0, '발매', 'go', ids.length === K.n ? '' : 'disabled'));
  }
  function battleDlg(b) {
    const rv = C.RIVALS.find((r) => r.id === b.rival), names = { street: '길거리 배틀', diss: '디스 배틀', cypher: '봄 사이퍼 대회', audition: `랩 스타디움 ${['예선', '본선', '준결승', '결승'][b.stage]}` };
    const hats = { cloud: 'bucket', zero: 'cap', magenta: 'curly', noodle: 'beanie', lunch: 'cap' };
    const shown = last && last.t === 'b' ? last : null, i = shown ? shown.i : b.i, r = b.rounds[Math.min(i, 2)], pk = shown ? b.picks[i] : null;
    const head = `<div class="vs">${A.bust(s.look)}<b>VS</b><div style="transform:scaleX(-1)">${A.bust({ hat: hats[rv.id], top: rv.color }, { any: 1 })}</div><p>${esc(s.name)}</p><p>${rv.name}</p></div>`;
    const m = `<div><div class="meter" style="--w:${Math.max(4, Math.min(96, 50 + b.score))}%"><i style="--w:${Math.max(4, Math.min(96, 50 + b.score))}%"></i></div><small class="mute">관객 반응: 빨간 칸이 가운데를 넘으면 당신이 앞섭니다.</small></div>`;
    if (b.done && !shown) return dlg('', `${head}<!--h-->${m}<p>${b.win ? '관객이 당신의 이름을 외칩니다.' : '이번에는 상대가 한 수 위였습니다.'}</p><ul class="sum">${b.picks.map((p, j) => `<li><span>${b.rounds[j].opts[p.k][0]}</span><b class="${p.d < 0 ? 'down' : 'up'}">${p.d < 0 ? '−' : '+'}${Math.abs(p.d)}</b></li>`).join('')}</ul>`, btn('bend', 0, '확인', 'go')).replace('id="dt"></h2>', `id="dt">${b.win ? '승리!' : '패배'}</h2>`);
    const body = `${head}<!--h-->${b.i === 0 && !shown ? `<p class="s mute">라임을 맞추면서 상대의 말을 뒤집는 줄이 가장 강합니다. 능력치도 함께 반영됩니다. 상대 실력 ${b.lv}, 내 실력 ${Math.round(E.skill(s))}</p>` : ''}${m}<div class="verse">“${r.line}”</div><div class="stack">${r.opts.map((o, k) => btn('hit', k, o[0], 'pick' + (pk ? (o[1] === 2 ? ' g2' : pk.k === k && o[1] === 0 ? ' g0' : '') : ''), pk ? `disabled style="opacity:${pk.k === k || o[1] === 2 ? 1 : 0.45}"` : '')).join('')}</div>${pk ? `<p><b>${['썰렁합니다.', '나쁘지 않지만 라임이 아쉽습니다.', '객석이 뒤집어졌습니다!'][pk.g]}</b> 핵심 라임은 ${r.note}. 이번 라운드 <b class="${pk.d < 0 ? 'down' : 'up'}">${pk.d < 0 ? '−' : '+'}${Math.abs(pk.d)}</b></p>` : ''}`;
    return dlg(`${names[b.mode]}, ${i + 1}라운드`, body, pk ? btn('next', 0, '계속', 'go') : '');
  }
  function festDlg(f) {
    const shown = last && last.t === 'f' ? last : null, i = shown ? shown.i : f.i, pk = shown ? f.picks[i] : null;
    if (f.i >= 3 && !shown) return dlg('공연이 끝났습니다', `<p>세 번의 선택 중 ${f.picks.filter((p) => p.g === 2).length}번이 완벽했습니다. 무대 능력치도 함께 반영됩니다.</p>`, btn('fend', 0, '결과 보기', 'go'));
    const c = C.CROWDS[f.rounds[i]];
    return dlg(`여름 페스티벌, ${i + 1}번째 곡`, `<div class="verse">${c[0]}</div><div class="stack">${Object.entries(C.MOVES).map(([k, n]) => btn('move', k, n, 'pick' + (pk ? (c[1][k] === 2 ? ' g2' : pk.m === k && !c[1][k] ? ' g0' : '') : ''), pk ? 'disabled style="opacity:1"' : '')).join('')}</div>${pk ? `<p><b>${['분위기가 식었습니다.', '무난하게 넘어갔습니다.', '함성이 터졌습니다!'][pk.g]}</b> ${c[2]}</p>` : ''}`, pk ? btn('next', 0, '계속', 'go') : '');
  }
  function queueDlg(q) {
    if (q.t === 'battle') return battleDlg(q);
    if (q.t === 'fest') return festDlg(q);
    if (q.t === 'burn') return dlg('번아웃', '<p>멘탈이 0이 됐습니다. 며칠 동안 아무도 만나지 않았고, 팬도 조금 떠났습니다. 한 번 더 무너지면 래퍼 생활이 끝납니다. 휴식과 크루 모임으로 멘탈을 챙기세요.</p>', btn('ok', 0, '다시 일어난다', 'go'));
    if (q.t === 'award') return dlg(`${q.year}년차 한국 랩 어워즈`, `<ul class="list">${q.res.map(([n, ok, why]) => `<li class="${ok ? 'me' : ''}"><div>${n}<small>${why}</small></div><span class="q">${ok ? '수상' : '불발'}</span></li>`).join('')}</ul>`, btn('ok', 0, '확인', 'go'));
    const e = C.EVENTS.find((x) => x.id === q.id);
    return q.res ? dlg(e.title, `<p>${q.res.text}</p>${chips(q.res.d)}`, btn('ok', 0, '확인', 'go')) : dlg(e.title, `<p>${e.text}</p><div class="stack">${e.opts.map((o, i) => btn('ev', i, o[0], 'pick')).join('')}</div>`);
  }
  function endDlg() {
    const [n, t] = C.ENDINGS[s.end], top = s.releases.slice().sort((a, b) => a.peak - b.peak)[0];
    return dlg(n, `<div class="pic">${A.scene({ ...s, place: ['office', 'broke', 'burnout'].includes(s.end) ? 'street' : 'stage' })}</div><!--h--><p>${t}</p><ul class="sum"><li><span>최종 팬</span><b>${num(s.fans)}명</b></li><li><span>씬 순위</span><b>${E.ranking(s).findIndex((r) => r.me) + 1}위</b></li><li><span>모은 돈</span><b>${won(s.money)}</b></li><li><span>차트 1위</span><b>${s.wins}주</b></li><li><span>발매 / 수상</span><b>${s.releases.length}장 / ${s.awards.length}회</b></li>${top ? `<li><span>대표곡</span><b>${esc(top.title)} (최고 ${top.peak}위)</b></li>` : ''}</ul>`, btn('again', 0, '새 래퍼로 다시', 'go'), 'end');
  }
  const helpDlg = () => dlg('도움말', `<ul class="stack"><li><b>한 주에 행동 세 번.</b> 다 쓰면 결산하고 다음 주로 넘어갑니다. 3년(48주) 뒤에 엔딩이 나옵니다.</li><li><b>곡을 만들고 발매하세요.</b> 비트와 주제의 궁합, 라임, 능력치가 완성도를 정합니다. 차트에 오른 곡은 매주 팬과 돈을 벌어 줍니다.</li><li><b>묶어서 내면 셉니다.</b> 4곡은 EP, 8곡은 정규 앨범입니다. 시즌마다 바뀌는 유행 비트를 타이틀로 쓰면 유리합니다.</li><li><b>체력과 멘탈이 낮으면</b> 연습 효과와 곡 완성도가 떨어집니다. 멘탈이 두 번 바닥나거나 빚이 300만원을 넘으면 게임이 끝납니다.</li><li><b>시즌 마지막 주</b>에는 봄 사이퍼, 여름 페스티벌, 가을 오디션, 겨울 시상식이 열립니다.</li></ul>`, btn('close', 0, '알겠어요', 'go'));
  const quitDlg = () => dlg('새 게임을 시작할까요?', '<p>지금까지의 진행 상황은 지워집니다. 본 엔딩 기록은 남습니다.</p>', btn('close', 0, '계속하기', 'ghost') + btn('again', 0, '지우고 새로 시작', 'go'));

  // ---------- 그리기 ----------
  let shownKey = '';
  function draw() {
    const f = document.activeElement && document.activeElement.id, dl = $('.dlg'), sc = dl ? dl.scrollTop : 0;
    $('#app').innerHTML = s ? gameView() : startView();
    let h = '', key = '';
    if (s) {
      const q = s.queue[0];
      if (modal) { h = { track: trackDlg, done: trackDone, release: releaseDlg, help: helpDlg, quit: quitDlg }[modal.t](); key = modal.t; }
      else if (q || (last && last.q)) { const x = last ? last.q : q; h = queueDlg(x); key = x.t + (x.id || '') + (x.res ? 'r' : '') + (x.i || 0) + (x.stage || 0) + !!last; }
      else if (s.end) { h = endDlg(); key = 'end'; }
    }
    $('#layer').innerHTML = h;
    $('#app').inert = !!h; document.body.style.overflow = h ? 'hidden' : '';
    const nd = $('.dlg');
    if (nd && key !== shownKey) nd.focus({ preventScroll: true });
    else { if (nd) nd.scrollTop = sc; const e = f && document.getElementById(f); if (e && !e.disabled) e.focus({ preventScroll: true }); else if (nd) nd.focus({ preventScroll: true }); }
    if (s && !h) $('#live').textContent = s.msg;
    shownKey = key;
  }
  function save() {
    store(SAVE, s);
    if (s && s.end) { const g = load(ENDS) || []; if (!g.includes(s.end)) store(ENDS, [...g, s.end]); }
  }

  const ACT = {
    origin: (v) => { form.origin = v; }, hat: (v) => { form.hat = v; }, top: (v) => { form.top = A.TOPS[v]; },
    tab: (v) => { tab = v; }, help: () => { modal = { t: 'help' }; }, quit: () => { modal = { t: 'quit' }; },
    close: () => { B.stop(); modal = null; }, again: () => { B.stop(); s = null; modal = null; last = null; delta = null; tab = 'chart'; scrollTo(0, 0); },
    act: (v) => { delta = E.act(s, v); },
    open: (v) => {
      if (E.blocked(s, v)) return;
      delta = null;
      if (v === 'track') modal = { t: 'track', beat: s.trend, topic: C.BEATS[s.trend].best[0], source: 'free', bar: null };
      else if (v === 'release') { const un = E.unreleased(s).sort((a, b) => b.q - a.q), k = un.length >= 8 ? 'lp' : un.length >= 4 ? 'ep' : 'single'; modal = { t: 'release', kind: k, ids: un.slice(0, E.KINDS[k].n).map((t) => t.id), mv: false }; }
      else E.startBattle(s);
    },
    beat: (v) => { modal.beat = v; B.stop(); }, topic: (v) => { modal.topic = v; modal.bar = null; }, source: (v) => { modal.source = v; }, bar: (v) => { modal.bar = +v; },
    record: () => { const r = E.makeTrack(s, modal); if (r) { B.stop(); modal = { t: 'done', r }; } },
    kind: (v) => { modal.kind = v; modal.ids = E.unreleased(s).sort((a, b) => b.q - a.q).slice(0, E.KINDS[v].n).map((t) => t.id); },
    song: (v) => { v = +v; const n = E.KINDS[modal.kind].n; if (modal.ids.includes(v)) modal.ids = modal.ids.filter((x) => x !== v); else modal.ids = [...modal.ids, v].slice(-n); },
    mv: () => { modal.mv = !modal.mv; },
    drop: () => { if (E.release(s, modal.kind, modal.ids, modal.mv)) { modal = null; tab = 'chart'; } },
    buy: (v) => { E.buy(s, v); delta = null; },
    play: (v, el) => { if (B.on === 't' + v) B.stop(); else B.play(el.dataset.b, 't' + v, draw); },
    hit: (v) => { const q = s.queue[0], i = q.i; if (E.battlePick(s, +v)) last = { t: 'b', i, q }; },
    move: (v) => { const q = s.queue[0], i = q.i; if (E.festPick(s, v)) last = { t: 'f', i, q }; },
    next: () => { last = null; },
    bend: () => { delta = E.battleEnd(s); }, fend: () => { delta = E.festEnd(s); },
    ev: (v) => { E.eventPick(s, +v); }, ok: () => { E.closeTop(s); delta = null; },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    ACT[b.dataset.a](b.dataset.v, b); if (s || b.dataset.a === 'again') save(); draw();
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'nm') form.name = e.target.value; });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    s = E.newGame({ name: form.name, origin: form.origin, look: { hat: form.hat, top: form.top } });
    delta = null; modal = { t: 'help' }; scrollTo(0, 0); save(); draw();
  });
  document.addEventListener('keydown', (e) => {
    const d = $('.dlg'); if (!d) return;
    if (e.key === 'Escape' && modal) { ACT.close(); draw(); }
    if (e.key === 'Tab') { const f = [...d.querySelectorAll('button:not(:disabled)')], a = document.activeElement; if (!f.length) return; if (e.shiftKey && (a === f[0] || a === d)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } }
  });

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ s, tab, form }));
  function boot(d) {
    d = d || {};
    const sv = d.s || load(SAVE);
    if (sv && sv.v === 1 && sv.stats) s = sv;
    if (d.form) form = d.form; if (d.tab) tab = d.tab;
    draw();
  }
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
