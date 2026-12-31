// 게임 규칙. 화면과 무관하며 상태(s)는 그대로 JSON으로 저장할 수 있습니다.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./content.js')); else root.RapEngine = make(root.RapContent); })(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const WEEKS = 48, SLOTS = 3, SEASONS = ['봄', '여름', '가을', '겨울'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function rnd(s) { // mulberry32: 난수 상태도 저장되므로 새로고침해도 결과가 바뀌지 않음
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const between = (s, a, b) => a + rnd(s) * (b - a);
  const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
  // 받침에 따라 조사 선택: josa('칼국수', '을', '를')
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? (a === '으로' && c % 28 === 8 ? b : a) : b); };
  function shuffle(s, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function newGame(o) {
    const org = C.ORIGINS[o.origin] || C.ORIGINS.poet;
    const s = {
      v: 1, seed: (o.seed == null ? Math.floor(Math.random() * 2 ** 31) : o.seed) | 0,
      name: String(o.name || '').trim().slice(0, 10) || 'MC 무명', origin: o.origin, look: o.look || {},
      salt: Math.floor(Math.abs(o.seed == null ? Math.random() * 999 : o.seed) % 999), week: 1, slot: 0, stats: { lyrics: 12, flow: 12, voice: 12, stage: 8 },
      energy: 100, mental: 80, money: 60 + (org.money || 0), fans: 30, respect: 10 + (org.respect || 0), buzz: 0,
      tracks: [], releases: [], released: 0, nid: 1, chart: [], best: 0, wins: 0, items: [], home: 0, label: null, flags: {},
      seen: [], disses: [], queue: [], log: [], awards: [], trend: 'trap', battled: 0, burn: 0, place: 'home', year: { fans: 30, wins: 0 }, end: null, hist: [30],
    };
    for (const k in org.stats) s.stats[k] += org.stats[k];
    s.trend = pick(s, Object.keys(C.BEATS));
    for (let i = 0; i < 11; i++) spawnSong(s, between(s, 35, 78));
    rankChart(s);
    say(s, '반지하 원룸에 마이크 하나. 3년 안에 정상에 오르자.');
    return s;
  }

  function say(s, t) { s.log.unshift({ w: s.week, t }); if (s.log.length > 40) s.log.pop(); s.msg = t; }
  const date = (s) => ({ year: Math.floor((s.week - 1) / 16) + 1, season: Math.floor((s.week - 1) / 4) % 4, week: (s.week - 1) % 4 + 1 });

  // 효과 적용. 실제로 바뀐 양을 돌려줘서 화면에 표시합니다.
  function apply(s, e) {
    const d = {};
    const add = (k, v, lo, hi) => { const b = s[k]; s[k] = clamp(b + v, lo, hi); d[k] = (d[k] || 0) + s[k] - b; };
    for (const k in e) {
      const v = e[k];
      if (k in C.STATS) { const b = s.stats[k]; s.stats[k] = clamp(b + v, 0, 100); d[k] = s.stats[k] - b; }
      else if (k === 'respect') add(k, v > 0 ? v * (1 - s.respect / 112) * 0.75 : v, 0, 100); // 높을수록 올리기 어려움
      else if (k === 'energy' || k === 'mental' || k === 'buzz') add(k, v, 0, 100);
      else if (k === 'money') add('money', Math.round(v), -1e9, 1e9);
      else if (k === 'moneyF') add('money', Math.round(60 + Math.sqrt(s.fans) * v), -1e9, 1e9);
      else if (k === 'fans') add('fans', Math.round(v), 0, 1e9);
      else if (k === 'fansP') add('fans', Math.round(s.fans * v), 0, 1e9);
      else if (k === 'flag') s.flags[v] = 1;
      else if (k === 'label') s.label = v;
      else if (k === 'battle') s.queue.push(makeBattle(s, 'diss', C.RIVALS.find((r) => r.id === v)));
    }
    return d;
  }
  const cond = (s) => (s.energy < 25 ? 0.6 : s.energy < 50 ? 0.85 : 1) * (s.mental < 25 ? 0.6 : s.mental < 50 ? 0.9 : 1);
  const gain = (s, k, base) => Math.round(base * (1 - s.stats[k] / 135) * cond(s) * between(s, 0.85, 1.25) * 10) / 10;
  const has = (s, id) => s.items.includes(id);
  const share = (s) => 1 - (s.label ? C.LABELS[s.label].cut : 0);

  const venues = [[0, '홍대 놀이터'], [500, '지하 클럽'], [5000, '라이브홀'], [40000, '실내 체육관'], [300000, '올림픽 주경기장']];
  const venue = (s) => venues.filter((v) => s.fans >= v[0]).pop()[1];

  // 행동 목록: 체력 비용, 장소
  const ACTIONS = {
    write: { name: '가사 쓰기', desc: '가사 상승', cost: 12, place: 'home', run: (s) => { const e = { lyrics: gain(s, 'lyrics', 2.5), mental: -2 }; return [e, pick(s, ['지우고 또 지운 끝에 한 줄이 남았다.', '카페 영수증 뒷면이 가사로 가득 찼다.', '사전에서 “정상”과 라임이 맞는 단어를 찾았다. “비상.”'])]; } },
    flow: { name: '플로우 연습', desc: '플로우 상승', cost: 12, place: 'street', run: (s) => [{ flow: gain(s, 'flow', 2.5), mental: -2 }, pick(s, ['메트로놈과 싸워서 이겼다.', '걸음걸이까지 엇박이 됐다.', '숨 쉬는 자리를 찾았다. 이제 랩이 흐른다.'])] },
    voice: { name: '발성 훈련', desc: '발성 상승', cost: 12, place: 'booth', run: (s) => [{ voice: gain(s, 'voice', 2.5), mental: -2 }, pick(s, ['배에 힘이 들어가자 창문이 떨렸다.', '볼펜을 물고 두 시간. 발음이 칼 같다.', '목이 아니라 배로 소리를 낸다는 말, 이제 알겠다.'])] },
    lesson: { name: '유명 래퍼 레슨', desc: '40만원, 최저 능력치 크게 상승', cost: 14, money: 40, place: 'booth', run: (s) => { const k = Object.keys(s.stats).sort((a, b) => s.stats[a] - s.stats[b])[0]; return [{ [k]: gain(s, k, 5), money: -40 }, `가장 약한 ${C.STATS[k]}를 집중적으로 혼났다. 효과는 확실하다.`]; } },
    show: { name: '공연', desc: '팬·돈·무대 상승', cost: 24, place: 'stage', run: (s) => {
      const f = (0.5 + s.stats.stage / 70) * cond(s) * between(s, 0.8, 1.25);
      const pay = (6 + Math.sqrt(s.fans) * 0.55) * (0.6 + s.stats.stage / 110) * (has(s, 'manager') ? 1.4 : 1) * share(s);
      return [{ fans: 15 + (22 + Math.pow(s.fans, 0.82) * 0.1) * f, money: Math.max(3, pay), stage: gain(s, 'stage', 1.7), buzz: 3 }, `${venue(s)} 공연. ` + pick(s, ['앞줄 관객이 가사를 외워 왔다.', '마지막 곡에서 떼창이 터졌다.', '음향은 엉망이었지만 열기는 진짜였다.'])]; } },
    sns: { name: 'SNS 활동', desc: '화제성·팬 상승, 멘탈 감소', cost: 6, place: 'home', run: (s) => [{ buzz: between(s, 8, 15), fans: 12 + Math.pow(s.fans, 0.75) * 0.12, mental: -6 }, pick(s, ['작업실 브이로그에 댓글이 줄줄이 달렸다.', '15초짜리 벌스가 돌기 시작했다.', '라이브 방송에서 고양이가 랩보다 인기였다.'])] },
    crew: { name: '크루 모임', desc: '리스펙·멘탈 상승', cost: 8, place: 'street', run: (s) => [{ respect: 2.5, mental: 9, flow: 0.6, money: -2 }, pick(s, ['골목 사이퍼에서 새벽까지 랩했다.', '서로의 벌스를 가차 없이 까 주는 밤이었다.', '떡볶이를 걸고 프리스타일. 당신이 이겼다.'])] },
    job: { name: '편의점 알바', desc: '돈 +28만원 안팎', cost: 18, place: 'store', run: (s) => [{ money: between(s, 24, 33), mental: -5 }, pick(s, ['“봉투 드릴까요”에 라임을 붙이다 혼났다.', '새벽 손님이 당신의 노래를 듣고 있었다.', '폐기 삼각김밥으로 저녁을 해결했다.'])] },
    rest: { name: '휴식', desc: '체력·멘탈 회복', cost: 0, place: 'home', run: (s) => [{ energy: 40 + C.HOMES[s.home].rest + (has(s, 'pillow') ? 6 : 0), mental: 12 + (s.origin === 'choir' ? 4 : 0) }, pick(s, ['열두 시간을 잤다. 꿈에서도 박자를 탔다.', '한강에서 라면을 먹었다. 살 것 같다.', '아무것도 안 하는 것도 실력이다.'])] },
  };
  const costOf = (s, base) => Math.max(0, base - (base > 20 && has(s, 'manager') ? 5 : 0));
  const COST = { track: 20, release: 8, battle: 16 };

  // 지금 할 수 없는 이유. 할 수 있으면 null
  function blocked(s, id) {
    if (s.end) return '게임이 끝났습니다';
    if (s.queue.length) return '진행 중인 일이 있습니다';
    const a = ACTIONS[id], cost = costOf(s, a ? a.cost : COST[id]);
    if (s.energy < cost) return '체력 부족';
    if (a && a.money && s.money < a.money) return '돈 부족';
    if (id === 'battle' && s.battled === s.week) return '이번 주는 끝';
    if (id === 'release' && !unreleased(s).length) return '미발매 곡 없음';
    return null;
  }
  function spend(s, cost) { s.energy = clamp(s.energy - costOf(s, cost), 0, 100); s.slot++; }
  function act(s, id) {
    if (blocked(s, id)) return null;
    const a = ACTIONS[id];
    const [e, t] = a.run(s);
    const before = s.energy;
    spend(s, a.cost);
    const d = apply(s, e);
    if (s.energy !== before) d.energy = s.energy - before;
    s.place = a.place;
    say(s, t);
    afterSlot(s);
    return d;
  }

  // ---------- 곡 만들기 ----------
  const SOURCES = { free: { name: '무료 비트', price: 0, q: 0 }, buy: { name: '구매한 비트', price: 30, q: 4 }, pro: { name: '유명 프로듀서', price: 350, q: 10 } };
  const unreleased = (s) => s.tracks.filter((t) => !t.out);
  function barFor(s, topic) { // 같은 주제라도 만들 때마다 다음 구절이 나옴. 취소했다 열어도 같은 구절
    const n = s.tracks.filter((t) => t.topic === topic).length, all = C.TOPICS[topic].bars, b = all[n % all.length];
    const o = b.slice(1), r = (n * 7 + topic.charCodeAt(1) + s.nid + s.salt) % 3;
    return { line: b[0], opts: [o[r], o[(r + 1) % 3], o[(r + 2) % 3]] };
  }
  function makeTrack(s, o) {
    const src = SOURCES[o.source], beat = C.BEATS[o.beat], topic = C.TOPICS[o.topic];
    if (blocked(s, 'track') || !src || !beat || !topic || s.money < src.price) return null;
    const bar = barFor(s, o.topic), line = bar.opts[o.bar];
    if (!line) return null;
    const parts = [];
    let base = 8; for (const k in beat.w) base += s.stats[k] * beat.w[k] * 0.62;
    parts.push(['실력', base * cond(s)]);
    parts.push(['비트와 주제의 궁합', beat.best.includes(o.topic) ? 7 : beat.bad.includes(o.topic) ? -5 : 1]);
    parts.push(['가사 마무리', [-3, 3, 7][line[1]]]);
    if (src.q) parts.push([src.name, src.q]);
    const gear = (has(s, 'mic') ? 3 : 0) + (has(s, 'speaker') ? 3 : 0) + C.HOMES[s.home].q + (s.flags.producer ? 4 : 0);
    if (gear) parts.push(['장비와 동료', gear]);
    const last = s.tracks[s.tracks.length - 1];
    if (last && last.topic === o.topic && last.beat === o.beat) parts.push(['지난 곡과 똑같음', -6]);
    parts.push(['녹음 날의 운', between(s, -5, 6)]);
    const q = Math.round(clamp(parts.reduce((a, p) => a + p[1], 0), 1, 100));
    const used = s.tracks.map((t) => t.title), left = topic.titles.filter((t) => !used.includes(t));
    const title = left.length ? pick(s, left) : pick(s, topic.titles) + ' ' + (s.nid);
    const t = { id: s.nid++, title, topic: o.topic, beat: o.beat, q, week: s.week, line: [bar.line, line[0]], out: 0 };
    s.tracks.push(t);
    s.money -= src.price;
    spend(s, COST.track);
    s.stats.lyrics = clamp(s.stats.lyrics + 0.5, 0, 100); s.stats.voice = clamp(s.stats.voice + 0.5, 0, 100);
    s.place = 'booth';
    say(s, `새 곡 〈${title}〉 완성. 완성도 ${q}점.`);
    afterSlot(s);
    return { track: t, parts, grade: line[1], best: bar.opts.find((x) => x[1] === 2)[0] };
  }

  // ---------- 발매와 차트 ----------
  const KINDS = { single: { name: '싱글', n: 1, pts: 0, mul: 1, respect: 1 }, ep: { name: 'EP', n: 4, pts: 5, mul: 1.6, respect: 7 }, lp: { name: '정규 앨범', n: 8, pts: 10, mul: 2.4, respect: 16 } };
  const MV = 200;
  function release(s, kind, ids, mv) {
    const K = KINDS[kind], ts = [...new Set(ids)].map((i) => s.tracks.find((t) => t.id === i && !t.out)).filter(Boolean);
    if (!K || ts.length !== K.n || blocked(s, 'release') || (mv && s.money < MV)) return null;
    ts.sort((a, b) => b.q - a.q);
    const lead = ts[0], avg = ts.reduce((a, t) => a + t.q, 0) / ts.length;
    const trend = lead.beat === s.trend;
    const pts = lead.q * 0.45 + avg * 0.2 + Math.log10(s.fans + 10) * 9 + s.buzz * 0.15 + (trend ? 7 : 0) + (mv ? 9 : 0) + K.pts + (s.label ? C.LABELS[s.label].promo : 0) + between(s, -4, 4);
    ts.forEach((t) => { t.out = s.week; });
    if (mv) s.money -= MV;
    const r = { id: s.nid++, kind, title: lead.title, ids: ts.map((t) => t.id), q: Math.round(avg), week: s.week, peak: 0, fans: 0, money: 0 };
    s.releases.push(r); s.released++;
    s.chart.push({ id: r.id, me: 1, title: lead.title, artist: s.name, pts, q: lead.q, mul: K.mul, last: 0 });
    apply(s, { respect: (avg >= 45 ? K.respect : 0) + (lead.topic === 'society' ? 2 : 0), buzz: 10 });
    if (lead.topic === 'diss') apply(s, { buzz: 10, mental: -4 });
    spend(s, COST.release);
    rankChart(s);
    s.place = 'stage';
    const rk = rankOf(s, r.id);
    say(s, `${K.name} 〈${lead.title}〉 발매. ${rk <= 10 ? `차트 ${rk}위로 진입했다!` : '아직 차트 밖이다. 입소문을 기다려 보자.'}`);
    afterSlot(s);
    return { release: r, rank: rk, trend };
  }
  function spawnSong(s, pts, rival) {
    const rv = rival || (rnd(s) < 0.45 ? pick(s, C.RIVALS) : null);
    s.chart.push({ id: s.nid++, title: pick(s, C.CHART_TITLES), artist: rv ? rv.name : pick(s, C.CHART_NAMES), pts, q: between(s, 40, 80), last: 0 });
  }
  function rankChart(s) {
    s.chart.sort((a, b) => b.pts - a.pts);
    s.chart.forEach((c, i) => {
      if (!c.me) return;
      const r = s.releases.find((x) => x.id === c.id);
      if (!r.peak || i + 1 < r.peak) r.peak = i + 1;
      if (!s.best || i + 1 < s.best) s.best = i + 1;
    });
  }
  const rankOf = (s, id) => s.chart.findIndex((c) => c.id === id) + 1;
  function chartWeek(s) {
    let fans = 0, money = 0;
    s.chart.forEach((c, i) => {
      c.last = i + 1;
      if (c.me) {
        const g = Math.pow(10, c.pts / 30) * 0.8 * c.mul, m = Math.pow(10, c.pts / 33) * 0.09 * c.mul * share(s);
        fans += g; money += m;
        const r = s.releases.find((x) => x.id === c.id); r.fans += Math.round(g); r.money += Math.round(m);
      }
      c.pts *= 0.87 + c.q * 0.0008;
    });
    s.chart = s.chart.filter((c) => c.pts > 22);
    const top = 76 + s.week * 0.8;
    const n = 2 + (rnd(s) < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) spawnSong(s, between(s, top - 34, top));
    while (s.chart.filter((c) => !c.me).length < 11) spawnSong(s, between(s, 30, top - 25));
    rankChart(s);
    const first = s.chart[0];
    if (first && first.me) { s.wins++; s.year.wins++; apply(s, { buzz: 8, mental: 5 }); }
    return { fans: Math.round(fans), money: Math.round(money) };
  }

  // ---------- 배틀 ----------
  function makeBattle(s, mode, rival, level, stage) {
    const rv = rival || pick(s, C.RIVALS), lv = level || clamp(16 + s.week * 0.95 + between(s, -6, 8), 12, 78);
    const rounds = [];
    for (let i = 0; i < 3; i++) {
      if (!s.disses.length) s.disses = shuffle(s, C.DISSES.map((_, j) => j));
      const j = s.disses.pop(), b = C.DISSES[j];
      rounds.push({ line: b[0], note: b[1], opts: shuffle(s, b.slice(2)) });
    }
    return { t: 'battle', mode, rival: rv.id, lv: Math.round(lv), rounds, i: 0, score: 0, picks: [], stage: stage || 0, done: 0 };
  }
  function startBattle(s) {
    if (blocked(s, 'battle')) return null;
    spend(s, COST.battle); s.battled = s.week; s.place = 'street';
    s.queue.push(makeBattle(s, 'street'));
    return s.queue[0];
  }
  const skill = (s) => s.stats.lyrics * 0.4 + s.stats.flow * 0.35 + s.stats.voice * 0.25;
  function battlePick(s, k) {
    const b = s.queue[0]; if (!b || b.t !== 'battle' || b.done || !b.rounds[b.i] || !b.rounds[b.i].opts[k]) return null;
    const g = b.rounds[b.i].opts[k][1];
    const mine = [0, 9, 18][g] + skill(s) * 0.6 * cond(s) + between(s, 0, 8), his = 7 + b.lv * 0.6 + between(s, 0, 8);
    const d = Math.round(mine - his);
    b.score += d; b.picks.push({ k, g, d }); b.i++;
    if (b.i === 3) { b.done = 1; b.win = b.score > 0; }
    return { g, d };
  }
  function battleEnd(s) { // 결과 확인 버튼
    const b = s.queue[0]; if (!b || !b.done) return null;
    s.queue.shift();
    let d;
    const nm = C.RIVALS.find((r) => r.id === b.rival).name;
    if (b.mode === 'audition') {
      if (b.win && b.stage < 3) { s.queue.unshift(makeBattle(s, 'audition', C.RIVALS[(b.stage + s.nid) % 5], b.lv + 6, b.stage + 1)); d = apply(s, { buzz: 8 }); say(s, `〈랩 스타디움〉 ${['예선', '본선', '준결승'][b.stage]} 통과! 다음 상대가 기다린다.`); return d; }
      const depth = b.stage + (b.win ? 1 : 0);
      d = apply(s, [{ mental: -10, fans: 100 }, { fans: 700, buzz: 10 }, { fans: 2500, fansP: 0.1, buzz: 18 }, { fans: 7000, fansP: 0.2, buzz: 28, respect: 6 }, { fans: 20000, fansP: 0.35, buzz: 45, respect: 14, money: 1000 }][depth]);
      if (depth === 4) { s.flags.champ = 1; s.awards.push(`${date(s).year}년차 〈랩 스타디움〉 우승`); }
      say(s, depth === 4 ? '〈랩 스타디움〉 우승! 상금 1,000만원과 이름 석 자를 남겼다.' : `〈랩 스타디움〉 ${['예선', '본선', '준결승', '결승'][depth]} 탈락. ${nm}의 마지막 줄이 귀에 맴돈다.`);
    } else {
      const f = b.mode === 'cypher' ? 2.5 : 1;
      d = b.win ? apply(s, { respect: 4 * f, buzz: 8 * f, fans: (40 + s.fans * 0.03) * f, money: b.mode === 'cypher' ? 100 : 0, mental: 5, lyrics: 0.8 }) : apply(s, { respect: -2, mental: -9, buzz: 4, lyrics: 1.2 });
      if (b.win && b.mode === 'cypher') s.awards.push(`${date(s).year}년차 봄 사이퍼 우승`);
      say(s, b.win ? `${josa(nm, '을', '를')} 꺾었다. 골목이 뒤집어졌다.` : `${nm}에게 졌다. 집에 오는 길에 더 좋은 줄이 떠올랐다.`);
    }
    s.battles = (s.battles || 0) + 1;
    if (!s.queue.length) resume(s);
    return d;
  }

  // ---------- 페스티벌 ----------
  function festPick(s, m) {
    const f = s.queue[0]; if (!f || f.t !== 'fest' || f.i >= 3 || !(m in C.MOVES)) return null;
    const g = C.CROWDS[f.rounds[f.i]][1][m];
    const p = g * 14 + s.stats.stage * 0.35 * cond(s) + between(s, 0, 8);
    f.score += p; f.picks.push({ m, g }); f.i++;
    return { g, p };
  }
  function festEnd(s) {
    const f = s.queue[0]; if (!f || f.t !== 'fest' || f.i < 3) return null;
    s.queue.shift();
    const x = clamp(f.score / 150, 0.15, 1.15); // 만점에 가까울수록 1
    const d = apply(s, { fans: 100 + (300 + Math.pow(s.fans, 0.92) * 0.7) * x, money: (30 + Math.sqrt(s.fans) * 1.4) * share(s), buzz: 25 * x, stage: 3, respect: x > 0.7 ? 5 : 0, mental: x < 0.4 ? -8 : 8 });
    say(s, x > 0.8 ? '페스티벌이 끝나도 관객이 당신의 이름을 외쳤다.' : x > 0.45 ? '페스티벌에서 제 몫은 했다. 새 팬이 꽤 생겼다.' : '페스티벌 무대는 조용히 지나갔다. 다음엔 다를 거다.');
    if (!s.queue.length) resume(s);
    return d;
  }

  // ---------- 이벤트 ----------
  function eventPick(s, i) {
    const q = s.queue[0]; if (!q || q.t !== 'event' || q.res) return null;
    const o = C.EVENTS.find((e) => e.id === q.id).opts[i]; if (!o) return null;
    let text = o[1], eff = o[2];
    if (typeof text === 'object') { const r = rnd(s) < text.p ? text.ok : text.no; text = r[0]; eff = r[1]; }
    const d = apply(s, eff);
    q.res = { text, d }; say(s, text);
    return q.res;
  }
  function closeTop(s) { // 이벤트 결과·시상식 닫기
    const q = s.queue[0]; if (!q || (q.t === 'event' && !q.res) || q.t === 'battle' || q.t === 'fest') return;
    s.queue.shift();
    if (!s.queue.length) resume(s);
  }
  function rollEvent(s) {
    const ok = C.EVENTS.filter((e) => (!e.when || e.when(s)) && !(e.once && s.seen.includes(e.id)) && !s.seen.slice(-6).includes(e.id));
    const pr = ok.filter((e) => e.prio);
    if (!pr.length && rnd(s) > 0.5) return;
    const e = pr[0] || (ok.length && pick(s, ok));
    if (e) { s.seen.push(e.id); s.queue.push({ t: 'event', id: e.id }); }
  }

  // ---------- 주 진행 ----------
  function rivalFans(r, week) { return Math.round(r.f0 * Math.pow(r.f1 / r.f0, week / WEEKS)); }
  function ranking(s) {
    return [{ me: 1, name: s.name, fans: s.fans }, ...C.RIVALS.map((r) => ({ name: r.name, fans: rivalFans(r, s.week), color: r.color, desc: r.desc }))].sort((a, b) => b.fans - a.fans);
  }
  function afterSlot(s) { if (s.slot >= SLOTS && !s.queue.length) endWeek(s); }
  // 대기 중이던 일이 모두 끝나면 이어서 진행: 행동을 다 썼으면 주 마감, 마감 뒤였다면 다음 주
  function resume(s) { if (s.closing) nextWeek(s); else afterSlot(s); }
  function endWeek(s) {
    s.closing = 1;
    const c = chartWeek(s), h = C.HOMES[s.home];
    const churn = s.buzz < 12 ? Math.round(s.fans * 0.012) : 0;
    s.fans = Math.max(0, s.fans + c.fans - churn);
    s.money += c.money - h.rent;
    s.buzz = clamp(s.buzz * 0.78 + (has(s, 'chain') ? 3 : 0), 0, 100);
    s.energy = clamp(s.energy + 12, 0, 100);
    if (has(s, 'coach')) s.mental = clamp(s.mental + 4, 0, 100);
    if (s.money < 0) s.mental = clamp(s.mental - 6, 0, 100);
    s.report = { week: s.week, fans: c.fans - churn, music: c.money, rent: h.rent };
    s.hist.push(s.fans);
    if (s.mental <= 0) {
      if (s.burn++) return finish(s, 'burnout');
      s.queue.push({ t: 'burn' }); s.mental = 35; s.energy = 60; s.fans = Math.round(s.fans * 0.94);
      say(s, '멘탈이 무너졌다. 며칠 동안 아무도 만나지 않았다. 한 번 더 무너지면 돌아오기 어렵다.');
    }
    if (s.money < -300) return finish(s, 'broke');
    const d = date(s);
    if (d.week === 4) {
      if (d.season === 0) s.queue.push(makeBattle(s, 'cypher', null, 14 + d.year * 14));
      else if (d.season === 1) s.queue.push({ t: 'fest', rounds: shuffle(s, C.CROWDS.map((_, i) => i)).slice(0, 3), i: 0, score: 0, picks: [] });
      else if (d.season === 2) s.queue.push(makeBattle(s, 'audition', null, 12 + d.year * 12, 0));
      else s.queue.push(awardShow(s, d.year));
    } else rollEvent(s);
    if (!s.queue.length) nextWeek(s);
  }
  function awardShow(s, year) {
    const from = (year - 1) * 16, rs = s.releases.filter((r) => r.week > from), won = [];
    const top = Math.max(0, ...rs.map((r) => r.q)), album = Math.max(0, ...rs.filter((r) => r.kind !== 'single').map((r) => r.q));
    const res = [];
    const give = (name, ok, why) => { res.push([name, ok, why]); if (ok) { won.push(name); s.awards.push(`${year}년차 ${name}`); } };
    if (year === 1) give('올해의 신인', s.fans >= 4000, '팬 4,000명 이상');
    give('올해의 노래', s.year.wins > 0 || top >= 50 + year * 11, `차트 1위 또는 발매작 완성도 ${50 + year * 11} 이상`);
    give('올해의 앨범', album >= 40 + year * 10, `EP·정규 앨범 평균 완성도 ${40 + year * 10} 이상`);
    give('올해의 래퍼', ranking(s)[0].me === 1, '씬 순위 1위');
    apply(s, { respect: won.length * 6, fansP: won.length * 0.06, fans: won.length * 300, buzz: won.length * 12, mental: won.length ? 15 : -5 });
    s.year = { fans: s.fans, wins: 0 };
    s.place = 'stage';
    say(s, won.length ? `${year}년차 한국 랩 어워즈에서 ${won.length}관왕!` : `${year}년차 시상식은 박수만 치다 왔다.`);
    return { t: 'award', year, res };
  }
  function nextWeek(s) {
    if (s.end) return;
    s.closing = 0;
    if (s.week >= WEEKS) return finish(s);
    s.week++; s.slot = 0;
    if (date(s).week === 1) {
      const others = Object.keys(C.BEATS).filter((b) => b !== s.trend); s.trend = pick(s, others);
      const d = date(s);
      say(s, `${d.year}년차 ${SEASONS[d.season]}. 이번 시즌 유행은 ${C.BEATS[s.trend].name}.`);
    }
  }
  function finish(s, id) {
    s.closing = 0; s.queue = [];
    const st = Object.values(s.stats).reduce((a, b) => a + b, 0) / 4, first = ranking(s)[0].me === 1;
    s.end = id || (first && s.respect >= 70 && s.awards.length >= 4 ? 'legend' : first ? 'star' : s.respect >= 72 ? 'under' : s.money >= 6000 ? 'ceo' : s.flags.champ && s.fans >= 40000 ? 'champ' : s.fans >= 20000 ? 'pro' : st >= 52 ? 'teacher' : 'office');
    say(s, C.ENDINGS[s.end][1]);
  }

  function buy(s, id) { // 상점: 행동 칸을 쓰지 않음
    if (s.end || s.queue.length) return false;
    if (id === 'home') {
      const h = C.HOMES[s.home + 1]; if (!h || s.money < h.price) return false;
      s.money -= h.price; s.home++; s.place = 'home'; s.mental = clamp(s.mental + 15, 0, 100);
      say(s, `${josa(h.name, '으로', '로')} 이사했다. 창문 밖 풍경이 달라졌다.`); return true;
    }
    const it = C.ITEMS.find((x) => x.id === id); if (!it || has(s, id) || s.money < it.price) return false;
    s.money -= it.price; s.items.push(id); say(s, `${josa(it.name, '을', '를')} 들였다. ${it.desc}.`); return true;
  }

  return { WEEKS, SLOTS, SEASONS, ACTIONS, COST, SOURCES, KINDS, MV, newGame, date, act, blocked, costOf, venue, unreleased, barFor, makeTrack, release, rankOf, startBattle, battlePick, battleEnd, festPick, festEnd, eventPick, closeTop, ranking, buy, skill, cond };
});
