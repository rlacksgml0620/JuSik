// 오라클: 석기시대의 AI — 시뮬레이션 엔진 v2 (턴제 · 해독 · 문장 조립). DOM 없음, 상태는 JSON 직렬화 가능.
(function (root) {
  'use strict';
  const D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.CivData;
  const { BUILDINGS, HOUSES, NATIVE, VERBS, ADJS, FUNCS, COINED, ERAS, TURN_DAYS, TURN_NAMES, TECHS, OMENS, SCENES, PIC_MISS, STORIES, NB_VOCAB, NB_SCENES } = D;

  const YEAR = 360, SEASON = 90;
  const SEASONS = ['봄', '여름', '가을', '겨울'];
  const COST = { observe: 1, picture: 3, teachWord: 1, build: 2, talk: 1, warn: 2, lesson: 2, reexplain: 1, coin: 2, upkeep: 1, camp: 2, miracle: 4, repair: 2, hint: 2 };
  const LESSON_MULT = 3.0, COIN_MULT = 3.2;
  const DEFAULT_GRAM = { order: 'SOV', mod: 'pre', neg: 'post', q: 'post' };
  const GRAM_OPTS = {
    order: [['SOV', '주어-목적어-동사'], ['SVO', '주어-동사-목적어'], ['VSO', '동사-주어-목적어'], ['OSV', '목적어-주어-동사']],
    mod: [['pre', '꾸미는 말이 명사 앞 (큰 짐승)'], ['post', '꾸미는 말이 명사 뒤 (짐승 큰)']],
    neg: [['pre', '부정어가 서술어 앞 (아니 먹다)'], ['post', '부정어가 서술어 뒤 (먹다 아니)']],
    q: [['pre', '물음 표지가 문장 맨 앞'], ['post', '물음 표지가 문장 맨 끝']],
  };
  const GRAM_NAMES = { order: '어순', mod: '꾸미는 말의 위치', neg: '부정어의 위치', q: '물음 표지의 위치' };

  const CONCEPT = {};
  NATIVE.forEach(([id, ko, emoji, freq, pic, conf]) => { CONCEPT[id] = { id, ko, emoji, freq, pic: !!pic, conf, native: true }; });
  COINED.forEach(([id, ko, emoji, parts, days, idea]) => { CONCEPT[id] = { id, ko, emoji, parts, days, idea, native: false, freq: 1 }; });
  const NATIVE_IDS = NATIVE.map((x) => x[0]);
  const COINED_IDS = COINED.map((x) => x[0]);
  const PIC_IDS = NATIVE_IDS.filter((c) => CONCEPT[c].pic);
  const TECH = {}; TECHS.forEach((t) => { TECH[t.id] = t; });
  const STORY = {}; STORIES.forEach((s) => { STORY[s.id] = s; });
  const BLD = {}; BUILDINGS.forEach((b) => { BLD[b.id] = b; });
  const cls = (c) => (VERBS.includes(c) ? 'V' : ADJS.includes(c) ? 'A' : FUNCS.includes(c) ? 'F' : 'N');

  // ---------- 난수 ----------
  function rnd(S) {
    let t = (S.rng = (S.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rr = (S, a, b) => a + (b - a) * rnd(S);
  const ri = (S, a, b) => Math.floor(rr(S, a, b + 1));
  const pick = (S, arr) => arr[Math.floor(rnd(S) * arr.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sround = (S, x) => { const f = Math.floor(x); return f + (rnd(S) < x - f ? 1 : 0); };
  const sat = (raw, cap) => (cap <= 0 ? 0 : cap * (1 - Math.exp(-raw / cap)));
  function weighted(S, items, wfn) {
    let tot = 0; for (const it of items) tot += wfn(it);
    if (tot <= 0) return items[0];
    let r = rnd(S) * tot;
    for (const it of items) { r -= wfn(it); if (r <= 0) return it; }
    return items[items.length - 1];
  }
  function shuffled(S, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- 언어 ----------
  // 언어마다 소리 체계가 다르다: 자음·모음 목록, 음절 모양, 단어 길이, 반복어
  const CONS = ['p', 't', 'k', 'm', 'n', 's', 'r', 'l', 'h', 'b', 'd', 'g', 'w', 'y', 'sh', 'ts', 'ng', 'z', 'q', 'v', 'f', 'j', 'ch', 'kh', 'th', 'x', "'"];
  const VOWS = [['a', 'e', 'i', 'o', 'u'], ['a', 'i', 'u'], ['a', 'e', 'i', 'o', 'u', 'ae', 'ou'], ['a', 'e', 'o', 'y'], ['a', 'i', 'u', 'aa', 'ii', 'uu'], ['a', 'e', 'i', 'o', 'u', 'ä', 'ö', 'ü'], ['e', 'i', 'o', 'ai', 'au'], ['a', 'o', 'u', 'é', 'î']];
  function makeLanguage(S, concepts) {
    const C = shuffled(S, CONS.slice(0, 20)).slice(0, ri(S, 6, 10)).concat(shuffled(S, CONS.slice(20)).slice(0, ri(S, 0, 2)));
    const V = shuffled(S, pick(S, VOWS)).slice(0, ri(S, 3, 6));
    const coda = shuffled(S, ['n', 'm', 'k', 'r', 'sh', 't', 'l', 's', 'ng', 'h']).slice(0, ri(S, 0, 4));
    const ph = {
      onset: rr(S, 0.7, 1), coda: coda.length ? rr(S, 0.05, 0.45) : 0, cluster: rnd(S) < 0.4 ? rr(S, 0.05, 0.25) : 0,
      liq: pick(S, [['r'], ['l'], ['r', 'l'], ['w', 'y']]), long: rr(S, -0.6, 0.6), redup: rnd(S) < 0.5 ? rr(S, 0.15, 0.5) : 0,
      sep: rnd(S) < 0.15 ? '-' : '',
    };
    const syl = () => {
      let s = '';
      if (rnd(S) < ph.onset) { s += pick(S, C); if (ph.cluster && s !== "'" && rnd(S) < ph.cluster) s += pick(S, ph.liq); }
      s += pick(S, V);
      if (rnd(S) < ph.coda) s += pick(S, coda);
      return s;
    };
    const used = new Set(), w = {}, sylls = {}, rev = {};
    for (const c of concepts) {
      const freq = CONCEPT[c] ? CONCEPT[c].freq : 1;
      let parts, s, tries = 0;
      do {
        let n = c === 'q' || c === 'no' ? 1 : freq >= 3 ? ri(S, 1, 2) : freq >= 1.5 ? ri(S, 1, 3) : ri(S, 2, 3);
        if (c !== 'q' && c !== 'no') n = clamp(Math.round(n + ph.long + rr(S, -0.3, 0.3)), 1, 4);
        parts = []; for (let i = 0; i < n; i++) parts.push(syl());
        if (ph.redup && ['many', 'small', 'laugh', 'run', 'cry', 'fast', 'bird', 'star'].includes(c) && rnd(S) < ph.redup * 2) parts = [parts[0], parts[0]].concat(parts.slice(1, 2));
        s = parts.join(parts.length > 2 && ph.sep ? ph.sep : '');
        tries++;
      } while ((used.has(s) || s.replace(/'/g, '').length < 2) && tries < 120);
      used.add(s); w[c] = s; sylls[c] = parts; rev[s] = c;
    }
    return {
      C: C.filter((x) => x !== "'"), V, w, syl: sylls, rev, ph,
      order: pick(S, ['SOV', 'SVO', 'VSO', 'OSV']), mod: rnd(S) < 0.5 ? 'pre' : 'post', neg: rnd(S) < 0.5 ? 'pre' : 'post', q: rnd(S) < 0.5 ? 'pre' : 'post',
    };
  }
  function makeName(S) {
    const L = S.langs.home;
    const s = () => pick(S, L.C) + pick(S, L.V);
    const n = rnd(S) < 0.5 ? s() + s() : s() + s() + (rnd(S) < 0.4 ? s() : '');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }
  function wordOf(S, lang, c) {
    const L = S.langs[lang];
    if (!L) return null;
    if (L.w[c]) return L.w[c];
    if (lang === 'home' && S.coined[c]) return S.coined[c].word;
    return null;
  }
  const actualOf = (S, lang, w) => (S.langs[lang] && S.langs[lang].rev[w]) || null;

  // 뜻(개념 목록) → 문장 구조. 명사 바로 앞의 형용사는 꾸미는 말, 남는 형용사·동사는 서술어.
  function parse(cs) {
    const items = cs.filter((c) => c !== 'q');
    let neg = false; const nps = [], preds = []; let pend = [];
    for (let i = 0; i < items.length; i++) {
      const c = items[i];
      if (c === 'no') { neg = true; continue; }
      const k = cls(c);
      if (k === 'N') { nps.push({ h: c, m: pend }); pend = []; }
      else if (k === 'A') {
        const nx = items.slice(i + 1).find((x) => x !== 'no');
        if (nx && cls(nx) === 'N') pend.push(c); else preds.push(c);
      } else preds.push(c);
    }
    preds.push(...pend);
    return { nps, preds, neg };
  }
  function renderWith(g, wf, cs, q) {
    const P = parse(cs);
    const T = (c) => ({ c, w: wf(c) });
    const np = (x) => (g.mod === 'pre' ? [...x.m, x.h] : [x.h, ...x.m]).map(T);
    const grp = { S: P.nps[0] ? np(P.nps[0]) : [], O: P.nps.slice(1).flatMap(np), V: P.preds.map(T) };
    if (P.neg) grp.V = g.neg === 'pre' ? [T('no'), ...grp.V] : [...grp.V, T('no')];
    let out = [];
    for (const k of g.order) out = out.concat(grp[k]);
    if (q) out = g.q === 'pre' ? [T('q'), ...out] : [...out, T('q')];
    return out;
  }
  const render = (S, lang, cs, q) => renderWith(S.langs[lang], (c) => wordOf(S, lang, c), cs, q);

  // ---------- 새 게임 ----------
  const TRAITS = [
    ['호기심', '새 말과 지식을 1.4배 빨리 배운다. 새 말을 잘 주워듣는다.'],
    ['총명', '배우는 속도 1.25배.'],
    ['고집', '배우는 속도 0.75배. 대신 실습 성공률 +10%, 수업을 멈춰도 진도를 다 기억한다.'],
    ['겁많음', '당신에 대한 신뢰가 절반 속도로 쌓인다.'],
    ['손재주', '실습 속도 1.6배, 실습 성공률 +15%.'],
    ['이야기꾼', '새 말을 남에게 옮긴다. 이 사람이 아는 지식은 부족에 더 빨리 퍼진다.'],
    ['튼튼', '잘 죽지 않는다 (사망률 절반).'],
    ['병약', '자주 아프다 (사망률 2배).'],
    ['지도자', '족장 후보 1순위. 족장이 되면 조언이 더 잘 먹힌다.'],
    ['의심', '당신을 끝까지 믿지는 않는다 (신뢰 최대 70). 문자를 알면 스스로 연구한다.'],
  ];
  const TRAIT_DESC = Object.fromEntries(TRAITS);
  const TRAIT_CLASH = [['튼튼', '병약'], ['호기심', '고집'], ['총명', '고집']];
  function rollTraits(S) {
    const t = [pick(S, TRAITS)[0]];
    if (rnd(S) < 0.35) { const u = pick(S, TRAITS)[0]; if (u !== t[0] && !TRAIT_CLASH.some(([a, b]) => (a === u && b === t[0]) || (b === u && a === t[0]))) t.push(u); }
    return t;
  }
  const has = (p, t) => !!(p && p.traits && p.traits.includes(t));
  const namedCap = (S) => clamp(Math.floor(10 + S.pop * 0.4), 10, 60);
  const trustGain = (p, n) => { p.trust = clamp(p.trust + n * (has(p, '겁많음') && n > 0 ? 0.5 : 1), 0, has(p, '의심') ? 70 : 100); };
  function newGame(seed) {
    seed = (seed == null ? Math.floor(Math.random() * 2 ** 31) : seed) >>> 0;
    const S = {
      v: 3, seed, rng: seed, day: 0, turn: 0, inTurn: false, pending: 0, ap: 0,
      langs: {}, notes: { home: {} }, heard: { home: {} }, gram: { home: { order: null, mod: null, neg: null, q: null } },
      scenes: [], sceneSeq: 1, storyHeard: {}, myths: [], coined: {},
      pop: 0, food: 400, crop: 0, harvest: 0, agriDay: null,
      labor: { gather: 0.55, hunt: 0.35, farm: 0, craft: 0.1, study: 0 },
      target: { gather: 0.55, hunt: 0.35, farm: 0, craft: 0.1, study: 0 },
      trust: 12, integrity: 100,
      techs: {}, people: [], nextPid: 1, lessons: [], lessonSeq: 1, coin: null, built: {}, house: 0, projects: [],
      forecast: [], genYear: -1, harsh: null, drought: null, plague: null, camp: null,
      mods: { teach: 0, research: 0, disease: 0, hunt: 0, winter: 0, retain: 0, coin: 0, flood: 0, peace: 0, fireTeach: 0, ap: 0, apCap: 0, health: 0 },
      auto: { warn: false, repair: false }, research: { target: null, pts: 0 },
      missions: {}, cd: {}, flags: {}, log: [], chron: [], modal: [], notice: null, over: null, report: null, lastDeath: -999,
      stats: { births: 0, deaths: 0, starved: 0, lost: 0, lessons: 0, fails: 0, prophecies: 0, peopleEver: 0, peakPop: 0, solved: 0, wrongTries: 0, trades: 0, selfDisc: 0, spoken: 0, maxClass: 0, builds: 0 },
    };
    S.langs.home = makeLanguage(S, NATIVE_IDS);
    for (const t of TECHS) S.techs[t.id] = { st: t.start ? 'est' : 'none', others: t.start ? 10 : 0, acc: 0, pprog: 0, comp: 0, fails: 0, saved: 0, wasLost: false };
    const mk = (role, age, sex, apt) => addPerson(S, { role, age, sex, apt });
    const roles = ['사냥꾼', '채집가', '사냥꾼', '채집가', '젊은이', '어머니', '아이', '아이', '노인', '아이'];
    mk('족장', 34, 'm', rr(S, 0.8, 1.2)); mk('주술사', 51, 'f', rr(S, 0.9, 1.3)); mk('사냥꾼', 24, 'm', rr(S, 0.6, 1.2)); mk('채집가', 28, 'f', rr(S, 0.6, 1.2));
    mk('젊은이', 16, 'm', rr(S, 0.7, 1.3)); mk('어머니', 22, 'f', rr(S, 0.7, 1.1)); mk('아이', 9, 'f', rr(S, 0.8, 1.4)); mk('아이', 6, 'm', rr(S, 0.8, 1.4));
    for (const r of roles) mk(r, r === '아이' ? ri(S, 2, 12) : r === '노인' ? ri(S, 48, 60) : ri(S, 15, 35), null, rr(S, 0.6, 1.3));
    S.pop = 27;
    for (const t of TECHS) if (t.start) S.people.forEach((p) => { if (ageOf(S, p) >= 14) p.knows.push(t.id); });
    S.people.forEach((p) => { p.trust = p.role === '주술사' ? 4 : ri(S, 6, 22); });
    ensureForecast(S);
    startTurn(S);
    S.modal.push({ key: 'intro' });
    return S;
  }
  function addPerson(S, { role, age, sex, apt, tag }) {
    const p = { id: S.nextPid++, name: makeName(S), sex: sex || (rnd(S) < 0.5 ? 'f' : 'm'), born: S.day - Math.round(age * YEAR + rr(S, 0, YEAR - 1)), apt: +(apt || rr(S, 0.6, 1.3)).toFixed(2), trust: ri(S, 10, 40), role, coined: [], knows: [], tag: tag || null, traits: rollTraits(S) };
    S.people.push(p); S.stats.peopleEver++;
    return p;
  }
  const ageOf = (S, p) => Math.floor((S.day - p.born) / YEAR);
  const person = (S, id) => S.people.find((p) => p.id === id);

  // ---------- 시간 ----------
  const yearOf = (d) => Math.floor(d / YEAR) + 1;
  const seasonOf = (d) => Math.floor((d % YEAR) / SEASON);
  const dateStr = (d) => `${yearOf(d)}년 ${SEASONS[seasonOf(d)]}`;

  // ---------- 로그 ----------
  function log(S, t, text, extra) { S.log.push(Object.assign({ d: S.day, t, text }, extra || {})); if (S.log.length > 400) S.log.splice(0, S.log.length - 400); }
  function chron(S, icon, text) { S.chron.push({ d: S.day, icon, text }); }
  function notice(S, msg) { if (!S.notice) S.notice = msg; }
  const fail = (msg) => ({ ok: false, msg });

  // ---------- 효과 ----------
  function knowers(S, tid) { let n = S.techs[tid].others; for (const p of S.people) if (p.knows.includes(tid)) n++; return n; }
  let FXC = null;
  function fx(S) {
    if (FXC && FXC.S === S && FXC.day === S.day && FXC.n === S._fxn) return FXC.f;
    const m = S.mods;
    const f = { gather: 0, hunt: m.hunt, farm: 0, farmCap: 1, cap: 1, spoil: 1, health: m.health, disease: m.disease, birth: 0, teach: 0, adopt: 0, retain: m.retain, research: m.research, energy: 0, winter: m.winter, drought: 0, prac: 0, classPlus: 0, lessonPlus: 0, defense: 0, repairPlus: 0 };
    f.teach += m.teach || 0;
    for (const t of TECHS) {
      if (S.techs[t.id].st !== 'est') continue;
      const k = knowers(S, t.id); if (k < 1) continue;
      const frac = clamp(k / Math.max(1, t.share * S.pop), 0.15, 1);
      for (const [key, v] of Object.entries(t.eff)) {
        if (key === 'farmCap' || key === 'cap') f[key] *= 1 + v * frac;
        else if (key === 'spoil') f.spoil *= 1 - v * frac;
        else if (key === 'energy') f.energy += v;
        else if (typeof f[key] === 'number') f[key] += v * frac;
        else f[key] = true;
      }
    }
    const addEff = (eff) => { for (const [key, v] of Object.entries(eff)) {
      if (key === 'cap') f.cap *= 1 + v; else if (key === 'spoil') f.spoil *= 1 - v; else if (typeof f[key] === 'number') f[key] += v; else f[key] = true;
    } };
    for (const b of BUILDINGS) if (S.built && S.built[b.id]) addEff(b.eff);
    for (let i = 1; i <= (S.house || 0); i++) addEff(HOUSES[i].eff);
    f.health = clamp(f.health, 0, 0.85); f.disease = clamp(f.disease, -0.5, 0.95); f.retain = clamp(f.retain, 0, 0.9);
    FXC = { S, day: S.day, n: S._fxn, f };
    return f;
  }
  const dirty = (S) => { S._fxn = (S._fxn || 0) + 1; };
  function era(S) { let e = 0; for (const t of TECHS) if (S.techs[t.id].st === 'est' && knowers(S, t.id) >= 1) e = Math.max(e, t.e); return e; }
  const turnDays = (S) => TURN_DAYS[era(S)];
  const blendTrust = (S) => { const ch = S.people.find((p) => p.role === '족장'); return ch ? Math.min(100, S.trust * 0.6 + ch.trust * 0.4 + (has(ch, '지도자') ? 10 : 0)) : S.trust; };
  const apGain = (S) => Math.max(2, 5 + (turnDays(S) <= 90 ? [0, 1, 0, -1][seasonOf(S.day)] : 1) + fx(S).energy + S.mods.ap - (S.integrity < 30 ? 2 : 0));
  const apCap = (S) => 9 + S.mods.apCap + (fx(S).energy ? 3 : 0);
  function spend(S, n) { if (S.ap < n) return false; S.ap -= n; return true; }

  // =====================================================================
  //  해독: 장면 · 단어 노트 · 문법 노트
  // =====================================================================
  function addScene(S, sc) {
    const lang = sc.lang || 'home';
    const toks = render(S, lang, sc.cs, sc.q).filter((t) => t.w);
    const s = { id: S.sceneSeq++, lang, d: S.day, turn: S.turn, e: sc.e, t: sc.t, cs: sc.cs, q: !!sc.q, toks, kind: sc.kind || 'amb', story: sc.story || null, st: 'open', isNew: true };
    for (const t of toks) S.heard[lang][t.w] = (S.heard[lang][t.w] || 0) + 1;
    S.scenes.push(s);
    if (sceneStatus(S, s) === 'solved' && s.kind === 'story') checkStory(S, s.story.id);
    if (S.scenes.length > 160) {
      let i = S.scenes.findIndex((x) => x.kind !== 'story' && x.st === 'solved');
      if (i < 0) i = S.scenes.findIndex((x) => x.kind !== 'story');
      if (i >= 0) S.scenes.splice(i, 1);
    }
    return s;
  }
  function sceneStatus(S, s) {
    const N = S.notes[s.lang];
    let all = true, right = true;
    for (const t of s.toks) { const n = N[t.w]; if (!n) { all = false; right = false; } else if (n.c !== t.c) right = false; }
    s.st = right && all ? 'solved' : all ? 'wrong' : 'open';
    return s.st;
  }
  const okCount = (S, lang) => Object.values(S.notes[lang || 'home'] || {}).filter((n) => n.ok).length;

  // 단어 하나에 뜻을 적는다 (c가 없으면 지운다)
  function setNote(S, lang, w, c) {
    const N = S.notes[lang];
    if (!N || !S.heard[lang][w]) return fail('들어본 적 없는 말이다.');
    if (c && !CONCEPT[c]) return fail('?');
    if (c) N[w] = { c, ok: false }; else delete N[w];
    for (const x of S.scenes) if (x.probe === w) x.probe = null;
    const touched = S.scenes.filter((s) => s.lang === lang && s.toks.some((t) => t.w === w));
    const solvedNow = [];
    const words = new Set([w]);
    let wrongNow = 0;
    for (const s of touched) {
      const before = s.st; sceneStatus(S, s);
      if (s.st === 'solved' && before !== 'solved') solvedNow.push(s);
      if (s.st === 'wrong' && before !== 'wrong') { S.stats.wrongTries++; wrongNow++; }
      s.toks.forEach((t) => words.add(t.w));
    }
    for (const x of words) refreshOk(S, lang, x);
    for (const s of solvedNow) {
      S.stats.solved++;
      S.trust = clamp(S.trust + (S.trust < 60 ? 0.6 : 0.2), 0, 100);
      if (s.kind === 'story') checkStory(S, s.story.id);
    }
    checkMissions(S);
    return { ok: true, solved: solvedNow.map((s) => s.id), wrong: wrongNow };
  }
  function refreshOk(S, lang, w) {
    const n = S.notes[lang][w]; if (!n) return;
    n.ok = S.scenes.some((s) => s.lang === lang && s.st === 'solved' && s.toks.some((t) => t.w === w));
  }

  // 틀린 문장에서 틀린 단어 하나를 짚어 준다
  function probe(S, sid) {
    const s = S.scenes.find((x) => x.id === sid);
    if (!s || s.st !== 'wrong') return fail('틀린 문장에서만 짚어볼 수 있다.');
    if (!spend(S, 1)) return fail('에너지가 부족하다.');
    const N = S.notes[s.lang];
    const bad = s.toks.find((t) => N[t.w] && N[t.w].c !== t.c);
    s.probe = bad.w;
    log(S, 'sys', `🔍 문장을 다시 들려주자 “${bad.w}”에서 그들이 고개를 저었다. 그 말은 ‘${CONCEPT[N[bad.w].c].ko}’가 아니다.`);
    return { ok: true, w: bad.w };
  }

  // 문법 노트가 해독된 문장들과 맞는지
  function gramCheck(S, lang, facet) {
    const L = S.langs[lang], g = S.gram[lang]; if (!L || !g) return { state: 'unset' };
    const b = g[facet];
    if (!b) return { state: 'unset' };
    const wf = (c) => wordOf(S, lang, c);
    const str = (gg, s) => renderWith(gg, wf, s.cs, s.q).map((t) => t.w).filter(Boolean).join(' ');
    let evid = 0;
    for (const s of S.scenes) {
      if (s.lang !== lang || s.st !== 'solved') continue;
      const actual = s.toks.map((t) => t.w).join(' ');
      if (str(Object.assign({}, L, { [facet]: b }), s) !== actual) return { state: 'bad', scene: s.id };
      if (GRAM_OPTS[facet].some(([v]) => v !== b && str(Object.assign({}, L, { [facet]: v }), s) !== actual)) evid++;
    }
    return evid ? { state: 'ok', n: evid } : { state: 'none' };
  }
  function setGram(S, lang, facet, v) {
    if (!S.gram[lang] || !GRAM_OPTS[facet]) return fail('?');
    S.gram[lang][facet] = v || null; checkMissions(S);
    return { ok: true, check: gramCheck(S, lang, facet) };
  }

  // ---------- 문장 조립 ----------
  // 내 노트로 단어를 고른다: 확인된 단어 > 짐작한 단어 > 없음
  function noteWordFor(S, lang, c) {
    if (lang === 'home' && S.coined[c]) return S.coined[c].word;
    let best = null, bs = -1;
    for (const [w, n] of Object.entries(S.notes[lang] || {})) {
      if (n.c !== c) continue;
      const sc = (n.ok ? 1000 : 0) + (S.heard[lang][w] || 0);
      if (sc > bs) { bs = sc; best = w; }
    }
    return best;
  }
  function myGram(S, lang) { const g = S.gram[lang] || {}; return { order: g.order || DEFAULT_GRAM.order, mod: g.mod || DEFAULT_GRAM.mod, neg: g.neg || DEFAULT_GRAM.neg, q: g.q || DEFAULT_GRAM.q }; }
  // 노트와 문법 노트대로 문장을 채운다 (w가 null이면 모르는 말)
  function autoCompose(S, lang, cs, q) { return renderWith(myGram(S, lang), (c) => noteWordFor(S, lang, c), cs, q); }
  function lcs(a, b) {
    const m = a.length, n = b.length; const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    return dp[m][n];
  }
  // 내가 만든 문장을 그들이 얼마나 알아듣는가
  function evaluate(S, lang, cs, q, words) {
    const correct = render(S, lang, cs, q);
    const cw = correct.map((t) => t.w);
    const mine = (words || []).filter(Boolean);
    const perC = {};
    let hits = 0;
    for (const t of correct) {
      const hit = !!t.w && mine.includes(t.w);
      if (hit) hits++;
      perC[t.c] = Math.max(perC[t.c] || 0, hit ? 1 : 0);
    }
    const inMine = mine.filter((w) => cw.includes(w));
    const ord = hits > 1 ? lcs(inMine, cw) / Math.max(1, inMine.length) : 1;
    const extras = mine.filter((w) => !cw.includes(w));
    const base = correct.length ? hits / correct.length : 0;
    const u = clamp(base * (0.55 + 0.45 * ord) - 0.08 * extras.length, 0, 1);
    for (const c in perC) perC[c] = perC[c] ? 0.55 + 0.45 * ord : 0;
    const missing = [...new Set(correct.filter((t) => !t.w || !mine.includes(t.w)).map((t) => t.c))];
    const wrong = extras.map((w) => ({ w, c: actualOf(S, lang, w) }));
    return { u, perC, ord, missing, wrong, orderBad: hits > 1 && ord < 0.999, words: mine };
  }
  function reaction(S, res, who) {
    const parts = [];
    for (const x of res.wrong) parts.push(x.c ? `“${x.w}”에 ${who}이(가) ${CONCEPT[x.c].emoji}을(를) 떠올리는 눈치다` : `“${x.w}”는 알아듣지 못했다`);
    for (const c of res.missing) parts.push(`'${CONCEPT[c].ko}'에 해당하는 말이 전해지지 않았다`);
    if (res.orderBad) parts.push('말의 순서가 어색해 몇몇이 고개를 갸웃했다');
    return parts;
  }
  function sayLog(S, text, res, lang) {
    S.stats.spoken++;
    const r = reaction(S, res, '그들');
    log(S, 'ai', text, { words: res.words.slice(), lang: lang || 'home', note: `전달률 ${Math.round(res.u * 100)}%` + (r.length ? ' — ' + r.join(' · ') : '') });
  }

  // =====================================================================
  //  행동
  // =====================================================================
  function eligibleScene(S, tpl) {
    if (tpl.s && !tpl.s.includes(seasonOf(S.day))) return false;
    const w = tpl.when;
    if (!w) return true;
    if (w === 'hungry') return S.food < S.pop * 10;
    if (w === 'plague') return !!(S.plague && S.day < S.plague.until);
    if (w === 'lowTrust') return S.trust < 30;
    if (w === 'highTrust') return S.trust > 45;
    if (w === 'agri') return S.techs.agriculture.st === 'est';
    if (w === 'death') return S.day - S.lastDeath < 120;
    return true;
  }
  function pickTemplate(S, lang, pool) {
    const recent = new Set(S.scenes.slice(-12).map((s) => s.tpl));
    let cand = pool.filter((t) => eligibleScene(S, t) && !recent.has(t.t) && t.c.every((c) => wordOf(S, lang, c)));
    if (!cand.length) cand = pool.filter((t) => t.c.every((c) => wordOf(S, lang, c)));
    const N = S.notes[lang] || {};
    return weighted(S, cand, (t) => 1 + 2 * t.c.filter((c) => { const n = N[wordOf(S, lang, c)]; return !n || !n.ok; }).length);
  }
  function ambientScene(S, who, kind) {
    const tpl = pickTemplate(S, 'home', SCENES);
    const s = addScene(S, { e: tpl.e, t: (who ? `${who.name}이(가) 당신에게 다가와 이야기한다. ` : '') + tpl.t, cs: tpl.c, q: tpl.q, kind: kind || (who ? 'talk' : 'amb') });
    s.tpl = tpl.t;
    return s;
  }
  function observe(S) {
    if (!spend(S, COST.observe)) return fail('에너지가 부족하다.');
    const a = ambientScene(S, null, 'obs'), b = ambientScene(S, null, 'obs');
    return { ok: true, scenes: [a.id, b.id] };
  }
  function showPicture(S, c) {
    const C = CONCEPT[c];
    if (!C || !C.pic) return fail('그림으로 보여줄 수 없는 개념이다.');
    if (S.picTurn === S.turn) return fail('그림은 한 턴에 한 번만 띄울 수 있다 — 화면을 밝히는 데 전력이 너무 많이 든다.');
    if (!spend(S, COST.picture)) return fail(`에너지가 부족하다 (그림 ⚡${COST.picture}).`);
    S.picTurn = S.turn;
    const who = S.people.length ? pick(S, S.people) : null;
    let said = c, hint = '';
    if (C.conf.length && rnd(S) < 0.2) { said = pick(S, C.conf); hint = ' ' + pick(S, PIC_MISS).replace('{e}', CONCEPT[said].emoji); }
    if (S.trust < 50) S.trust += 0.3;
    const s = addScene(S, { e: C.emoji, t: `화면에 ${C.emoji} 그림을 띄웠다. ${who ? who.name : '누군가'}이(가) 화면을 보더니 외친다.${hint}`, cs: [said], kind: 'pic' });
    return { ok: true, scene: s.id };
  }
  function talk(S, pid) {
    const p = person(S, pid); if (!p) return fail('그 사람은 이제 없다.');
    if (!spend(S, COST.talk)) return fail('에너지가 부족하다.');
    trustGain(p, ri(S, 3, 6));
    S.trust = clamp(S.trust + 0.5, 0, 100);
    const taught = [];
    for (const c of COINED_IDS) if (S.coined[c] && !p.coined.includes(c) && rnd(S) < (has(p, '호기심') ? 0.6 : 0.35)) { p.coined.push(c); taught.push(CONCEPT[c].ko); S.coined[c].share = Math.min(1, S.coined[c].share + 0.008); }
    if (has(p, '이야기꾼')) spreadFrom(S, p);
    const s = ambientScene(S, p);
    if (taught.length) log(S, 'good', `💬 ${p.name}이(가) 당신이 만든 말을 익혔다: ${taught.join(', ')}`);
    return { ok: true, scene: s.id, taught };
  }

  // 이야기꾼은 아는 새 말을 두 사람에게 옮긴다
  function spreadFrom(S, p) {
    const others = shuffled(S, S.people.filter((q) => q !== p)).slice(0, 2);
    for (const q of others) for (const c of p.coined) if (!q.coined.includes(c)) { q.coined.push(c); if (S.coined[c]) S.coined[c].share = Math.min(1, S.coined[c].share + 0.02); }
  }
  // 새 말을 한 사람에게 콕 집어 가르친다
  function teachWord(S, pid, cid) {
    const p = person(S, pid); if (!p) return fail('그 사람은 이제 없다.');
    if (!S.coined[cid]) return fail('아직 없는 말이다.');
    if (p.coined.includes(cid)) return fail(`${p.name}은(는) 이미 그 말을 안다.`);
    if (ageOf(S, p) < 3) return fail('너무 어리다.');
    if (!spend(S, COST.teachWord)) return fail('에너지가 부족하다.');
    p.coined.push(cid); trustGain(p, 2);
    S.coined[cid].share = Math.min(1, S.coined[cid].share + 0.01);
    if (has(p, '이야기꾼')) spreadFrom(S, p);
    log(S, 'good', `💬 ${p.name}에게 “${S.coined[cid].word}”(${CONCEPT[cid].ko})를 가르쳤다.` + (has(p, '이야기꾼') ? ' 그는 곧 다른 사람들에게도 그 말을 옮겼다.' : ''));
    return { ok: true };
  }

  // ---------- 새 개념 정의 ----------
  function canCoin(S, c) {
    const C = CONCEPT[c];
    if (!C || C.native) return fail('정의할 수 없는 개념.');
    if (S.coined[c]) return fail('이미 단어가 있다.');
    const miss = C.parts.filter((x) => !CONCEPT[x].native && !S.coined[x]);
    if (miss.length) return fail(`먼저 만들어야 할 말: ${miss.map((x) => CONCEPT[x].ko).join(', ')}`);
    return { ok: true };
  }
  function startCoin(S, c, pid, words) {
    const chk = canCoin(S, c); if (!chk.ok) return chk;
    if (S.coin) return fail('이미 다른 개념을 정의하고 있다.');
    if (S.trust < 30) return fail('그들은 아직 당신 곁에 오래 머물지 않는다 (신뢰 30 필요).');
    const p = person(S, pid); if (!p) return fail('설명할 상대를 고르세요.');
    if (S.ap < COST.coin) return fail('에너지가 부족하다.');
    S.ap -= COST.coin;
    const C = CONCEPT[c];
    const res = evaluate(S, 'home', C.parts, false, words);
    S.coin = { cid: c, pid, prog: 0, stall: 0, comp: res.perC, fb: reaction(S, res, p.name), paid: true, u: res.u };
    sayLog(S, `🧩 ${p.name}에게 '${C.ko}'를 설명했다: “${C.idea}”`, res);
    return { ok: true, res };
  }
  function reexplainCoin(S, words) {
    if (!S.coin) return fail('정의 중이 아니다.');
    if (!spend(S, COST.reexplain)) return fail('에너지가 부족하다.');
    const p = person(S, S.coin.pid), C = CONCEPT[S.coin.cid];
    const res = evaluate(S, 'home', C.parts, false, words);
    Object.assign(S.coin, { comp: res.perC, fb: reaction(S, res, p ? p.name : '그'), stall: 0, u: res.u });
    sayLog(S, `🧩 '${C.ko}'를 다시 설명했다.`, res);
    return { ok: true, res };
  }
  const aptOf = (S, p) => { const a = ageOf(S, p); return p.apt * (a < 13 ? 1.5 : a > 45 ? 0.7 : 1) * (has(p, '호기심') ? 1.4 : 1) * (has(p, '총명') ? 1.25 : 1) * (has(p, '고집') ? 0.75 : 1); };
  function coinTick(S, F) {
    const K = S.coin; if (!K) return;
    const C = CONCEPT[K.cid], p = person(S, K.pid);
    if (!p) { S.coin = null; return; }
    if (!K.paid) { K.why = '에너지가 없어 이번 턴은 쉬는 중'; return; }
    const comps = C.parts.map((x) => K.comp[x] || 0);
    const mn = Math.min(...comps);
    if (mn < 0.22) {
      const worst = C.parts[comps.indexOf(mn)];
      K.stall++; K.why = `'${CONCEPT[worst].ko}' 부분이 전해지지 않았다 — 노트를 고치고 다시 설명하세요`;
      if (K.stall === 1) { log(S, 'warn', `🤷 ${p.name}이(가) '${C.ko}' 설명을 알아듣지 못한다. ${K.fb.join(' · ')}`); notice(S, '정의가 막혔다'); }
      return;
    }
    K.why = null;
    const avg = comps.reduce((a, b) => a + b, 0) / comps.length;
    K.prog += (1 / (C.days * COIN_MULT)) * avg * aptOf(S, p) * (0.4 + 0.6 * blendTrust(S) / 100) * (1 + F.teach + S.mods.coin);
    if (K.prog >= 1) {
      const parts = [...new Set(C.parts.filter((x) => x !== 'no'))].slice(0, 3);
      const syl = parts.map((x) => (CONCEPT[x].native ? S.langs.home.syl[x][0] : S.coined[x].word.slice(0, 2)));
      let w = syl.join('');
      while (S.langs.home.rev[w]) w += pick(S, S.langs.home.V);
      S.coined[K.cid] = { word: w, share: 0.04, day: S.day };
      S.langs.home.rev[w] = K.cid;
      S.heard.home[w] = 1; S.notes.home[w] = { c: K.cid, ok: true };
      p.coined.push(K.cid);
      for (const q of S.people) if (q !== p && rnd(S) < 0.25) q.coined.push(K.cid);
      log(S, 'good', `✨ 새 단어가 태어났다: “${w}” = '${C.ko}' (${parts.map((x) => CONCEPT[x].ko).join('+')}). 처음에는 ${p.name}만 이 말을 안다.`);
      chron(S, '✨', `새 단어 “${w}”(${C.ko})`);
      notice(S, `'${C.ko}' 정의 완료`);
      S.coin = null; checkMissions(S);
    }
  }

  // ---------- 수업 ----------
  const inLesson = (S, tid) => S.lessons.some((L) => L.tid === tid);
  const knownTech = (S, tid) => ['est', 'prac', 'dormant'].includes(S.techs[tid].st);
  const classCap = (S) => 1 + (S.pop >= 30) + (S.pop >= 60) + (S.pop >= 120) + (S.pop >= 250) + fx(S).classPlus + (S.techs.school && est(S, 'school') ? 1 : 0);
  const lessonCap = (S) => 1 + (S.pop >= 80) + (S.pop >= 200) + (S.pop >= 500) + fx(S).lessonPlus;
  const studying = (S, pid) => S.lessons.find((L) => L.students.some((x) => x.pid === pid));
  // 누구에게 가르칠 수 있나: 이 기술을 모르고, 6세 이상이고, 다른 수업을 듣지 않는 사람
  function teachable(S, tid) { return S.people.filter((p) => ageOf(S, p) >= 6 && !p.knows.includes(tid) && !studying(S, p.id)); }
  function canTeach(S, tid) {
    const T = TECH[tid], st = S.techs[tid];
    if (!T || T.start) return fail('가르칠 필요가 없다.');
    const miss = T.pre.filter((x) => S.techs[x].st !== 'est');
    if (miss.length && !knownTech(S, tid)) return fail(`선행 지식: ${miss.map((x) => TECH[x].n).join(', ')}`);
    if (T.mp && S.pop < T.mp && !knownTech(S, tid)) return fail(`인구 ${T.mp}명 필요 — 이 일에 매달릴 사람을 먹여 살릴 여유가 없다`);
    if (inLesson(S, tid)) return fail('이미 그 수업이 열려 있다.');
    if (!teachable(S, tid).length) return fail('배울 수 있는 사람이 없다 (모두 알거나 다른 수업 중).');
    return { ok: true, known: knownTech(S, tid), st: st.st };
  }
  function startLesson(S, tid, pids, words) {
    const chk = canTeach(S, tid); if (!chk.ok) return chk;
    if (S.lessons.length >= lessonCap(S)) return fail(`동시에 열 수 있는 수업은 ${lessonCap(S)}개다 (인구와 학교가 늘면 더).`);
    if (S.trust < 25) return fail('부족이 아직 당신을 두려워한다 (신뢰 25 필요).');
    const ids = [...new Set([].concat(pids == null ? [] : pids))];
    if (!ids.length) return fail('학생을 고르세요.');
    if (ids.length > classCap(S)) return fail(`한 수업에 학생은 ${classCap(S)}명까지다.`);
    const ok = teachable(S, tid).map((p) => p.id);
    for (const id of ids) {
      const p = person(S, id); if (!p) return fail('그 사람은 이제 없다.');
      if (ageOf(S, p) < 6) return fail(`${p.name}은(는) 너무 어리다 (6세 이상).`);
      if (!ok.includes(id)) return fail(`${p.name}은(는) 이미 알거나 다른 수업을 듣고 있다.`);
    }
    if (!spend(S, COST.lesson)) return fail('에너지가 부족하다.');
    const T = TECH[tid], st = S.techs[tid];
    const res = evaluate(S, 'home', T.c, false, words);
    const names = ids.map((id) => person(S, id).name);
    const L = { id: S.lessonSeq++, tid, students: ids.map((pid) => ({ pid, prog: chk.known ? 0 : st.saved || 0 })), comp: res.perC, fb: reaction(S, res, names.length > 1 ? '학생들' : names[0]), paid: true, u: res.u, stall: 0, why: null };
    if (!chk.known) st.saved = 0;
    S.lessons.push(L);
    S.stats.maxClass = Math.max(S.stats.maxClass || 0, ids.length);
    sayLog(S, `📚 ${names.join(', ')}에게 ${T.n}을(를) 설명하기 시작했다.` + (chk.known ? ' (이미 아는 사람이 있어 직접 보여줄 수 있다)' : ''), res);
    checkMissions(S);
    return { ok: true, res, id: L.id };
  }
  const lessonById = (S, lid) => S.lessons.find((L) => L.id === lid);
  function reexplain(S, lid, words) {
    if (Array.isArray(lid)) { words = lid; lid = S.lessons[0] && S.lessons[0].id; }
    const L = lessonById(S, lid); if (!L) return fail('수업 중이 아니다.');
    if (!spend(S, COST.reexplain)) return fail('에너지가 부족하다.');
    const T = TECH[L.tid];
    const res = evaluate(S, 'home', T.c, false, words);
    Object.assign(L, { comp: res.perC, fb: reaction(S, res, L.students.length > 1 ? '학생들' : (person(S, L.students[0].pid) || { name: '그' }).name), stall: 0, u: res.u });
    sayLog(S, `📚 ${T.n}을(를) 다시 설명했다.`, res);
    return { ok: true, res };
  }
  function addStudent(S, lid, pid) {
    const L = lessonById(S, lid); if (!L) return fail('수업이 없다.');
    if (L.students.length >= classCap(S)) return fail(`한 수업에 학생은 ${classCap(S)}명까지다.`);
    const p = person(S, pid); if (!p) return fail('그 사람은 이제 없다.');
    if (!teachable(S, L.tid).some((q) => q.id === pid)) return fail(`${p.name}은(는) 들어올 수 없다.`);
    if (!spend(S, COST.reexplain)) return fail('에너지가 부족하다.');
    L.students.push({ pid, prog: 0 });
    S.stats.maxClass = Math.max(S.stats.maxClass || 0, L.students.length);
    log(S, 'sys', `📚 ${p.name}이(가) ${TECH[L.tid].n} 수업에 들어왔다.`);
    checkMissions(S);
    return { ok: true };
  }
  // 개념별 실제 전달도: 설명한 문장 × (새 말이면 학생이 그 말을 아는가)
  function lessonEff(S, tid, p, comp) {
    const T = TECH[tid], demo = T.demo + (knownTech(S, tid) ? 0.25 : 0);
    return T.c.map((c) => {
      let v = comp ? comp[c] || 0 : 0;
      if (!CONCEPT[c].native) v *= p && p.coined.includes(c) ? 1 : (S.coined[c] ? S.coined[c].share : 0);
      return Math.max(v, demo);
    });
  }
  function stuckWhy(S, T, p, L, eff) {
    const mn = Math.min(...eff), weak = T.c[eff.indexOf(mn)];
    return !CONCEPT[weak].native && !S.coined[weak] ? `'${CONCEPT[weak].ko}'라는 말이 아직 없다 — 먼저 새 단어로 정의하세요`
      : !CONCEPT[weak].native && L.comp[weak] ? `${p.name}이(가) '${CONCEPT[weak].ko}'라는 새 말을 모른다 — 그 말을 직접 가르치세요`
      : `'${CONCEPT[weak].ko}'가 전해지지 않았다 — 노트를 고치고 다시 설명하세요`;
  }
  function lessonTick(S, F) {
    for (const L of S.lessons.slice()) {
      const T = TECH[L.tid];
      L.students = L.students.filter((x) => person(S, x.pid));
      if (!L.students.length) { S.lessons.splice(S.lessons.indexOf(L), 1); continue; }
      if (!L.paid) { L.why = '에너지가 없어 이번 턴은 수업을 쉬는 중'; continue; }
      const known = knownTech(S, L.tid), n = L.students.length;
      const days = T.days * LESSON_MULT * (S.techs[L.tid].wasLost ? 0.6 : 1) * (T.c.includes('fire') ? 1 - S.mods.fireTeach : 1) / (known ? 1.5 : 1);
      let stuck = 0, why = null;
      for (const x of L.students.slice()) {
        const p = person(S, x.pid);
        const eff = lessonEff(S, L.tid, p, L.comp);
        if (Math.min(...eff) < 0.22) { stuck++; x.why = stuckWhy(S, T, p, L, eff); why = why || x.why; continue; }
        x.why = null;
        const avg = eff.reduce((a, b) => a + b, 0) / eff.length;
        x.prog += (1 / days) * avg * aptOf(S, p) * (0.4 + 0.6 * (blendTrust(S) * 0.5 + p.trust * 0.5) / 100) * (1 + F.teach) / (1 + 0.06 * (n - 1));
        if (x.prog >= 1) {
          const st = S.techs[L.tid];
          p.knows.push(L.tid); trustGain(p, 5); S.stats.lessons++;
          L.students.splice(L.students.indexOf(x), 1);
          if (st.st === 'none' || st.st === 'lost') {
            st.st = 'prac'; st.pprog = 0; st.comp = avg; st.pid = p.id;
            log(S, 'good', `🎓 ${p.name}이(가) ${T.n}의 원리를 깨우쳤다. 이제 직접 해봐야 한다 (실습 약 ${Math.max(1, Math.round(T.prac / 30))}개월).`);
          } else {
            if (st.st === 'prac') st.comp = Math.max(st.comp || 0, avg);
            log(S, 'good', `🎓 ${p.name}도 이제 ${T.n}을(를) 안다.` + (st.st === 'est' ? ' 아는 사람이 늘수록 더 잘 퍼지고, 더 잘 살아남는다.' : ''));
          }
          notice(S, `${T.n} 수업 — ${p.name} 수료`);
          dirty(S);
        }
      }
      if (!L.students.length) { S.lessons.splice(S.lessons.indexOf(L), 1); continue; }
      if (stuck === L.students.length) {
        L.stall++; L.why = why;
        if (L.stall === 1) { log(S, 'warn', `🤷 ${T.n} 수업을 아무도 따라오지 못한다. ${why}`); notice(S, '수업이 막혔다'); }
      } else { L.why = stuck ? `${stuck}명이 막혀 있다` : null; }
    }
  }
  function cancelLesson(S, lid) {
    if (lid == null && S.lessons[0]) lid = S.lessons[0].id;
    const L = lessonById(S, lid); if (!L) return fail('수업이 없다.');
    const st = S.techs[L.tid];
    if (!knownTech(S, L.tid)) {
      const best = Math.max(0, ...L.students.map((x) => x.prog * (has(person(S, x.pid), '고집') ? 1 : 0.5)));
      st.saved = Math.max(st.saved || 0, best);
    }
    S.lessons.splice(S.lessons.indexOf(L), 1);
    log(S, 'sys', `${TECH[L.tid].n} 수업을 멈췄다.` + (st.saved ? ' 진도 일부는 남는다.' : ''));
    return { ok: true };
  }

  // ---------- 건물과 집 ----------
  const preOk = (S, x) => (TECH[x] ? S.techs[x].st === 'est' : !!S.built[x]);
  const projCap = (S) => 1 + (S.pop >= 80) + (S.pop >= 200);
  function canBuild(S, kind, id) {
    const D = kind === 'h' ? HOUSES[id] : BLD[id];
    if (!D) return fail('그런 건 없다.');
    if (kind === 'h' && id !== S.house + 1) return fail('집은 한 단계씩 발전한다.');
    if (kind === 'b' && S.built[id]) return fail('이미 지었다.');
    if (S.projects.some((P) => P.kind === kind && P.id === id)) return fail('이미 짓고 있다.');
    const miss = D.pre.filter((x) => !preOk(S, x));
    if (miss.length) return fail(`먼저 필요: ${miss.map((x) => (TECH[x] ? TECH[x].n : BLD[x].n)).join(', ')}`);
    if (D.mp && S.pop < D.mp) return fail(`인구 ${D.mp}명 필요`);
    return { ok: true };
  }
  function startBuild(S, kind, id, words) {
    const chk = canBuild(S, kind, id); if (!chk.ok) return chk;
    if (S.projects.length >= projCap(S)) return fail(`동시에 지을 수 있는 건 ${projCap(S)}개다.`);
    if (S.trust < 30) return fail('부족이 당신 말을 따라 큰일을 벌일 만큼 믿지 않는다 (신뢰 30).');
    if (!spend(S, COST.build)) return fail('에너지가 부족하다.');
    const D = kind === 'h' ? HOUSES[id] : BLD[id];
    const res = evaluate(S, 'home', D.c, false, words);
    const u = D.c.reduce((a, c) => a + (res.perC[c] || 0) * (CONCEPT[c].native ? 1 : S.coined[c] ? Math.max(0.3, S.coined[c].share) : 0), 0) / D.c.length;
    if (u < 0.4) {
      sayLog(S, `🏗️ ${D.n}을(를) 지어 보자고 설명했지만, 그들은 무엇을 지으라는 건지 알아듣지 못했다.`, res);
      return { ok: false, msg: '설명이 통하지 않았다 — 무엇을 지을지 전해지지 않았다.', res };
    }
    S.projects.push({ kind, id, prog: 0, rate: clamp(u, 0.4, 1) });
    sayLog(S, `🏗️ 부족이 ${D.n}을(를) 짓기 시작했다. (이해도 ${Math.round(u * 100)}%)`, res);
    return { ok: true, res };
  }
  function cancelBuild(S, i) { if (!S.projects[i]) return fail('없다.'); S.projects.splice(i, 1); return { ok: true }; }
  function buildTick(S, F) {
    for (const P of S.projects.slice()) {
      const D = P.kind === 'h' ? HOUSES[P.id] : BLD[P.id];
      P.prog += (1 / D.days) * (0.4 + S.labor.craft * 3) * Math.min(2, Math.sqrt(S.pop / 30)) * P.rate * (1 + F.prac * 0.5);
      if (P.prog >= 1) {
        S.projects.splice(S.projects.indexOf(P), 1);
        if (P.kind === 'h') S.house = Math.max(S.house, P.id); else S.built[P.id] = S.day;
        S.stats.builds = (S.stats.builds || 0) + 1; dirty(S);
        S.trust = clamp(S.trust + 2, 0, 100);
        log(S, 'good', `${D.icon} ${D.n} 완공! ${D.d}`); chron(S, D.icon, `${D.n} 완공`); notice(S, `${D.n} 완공`);
        if (S.report) S.report.events.push(`${D.icon}${D.n}`);
        checkMissions(S);
      }
    }
  }
  function buildView(S) {
    const list = BUILDINGS.map((b) => ({ kind: 'b', id: b.id, n: b.n, icon: b.icon, d: b.d, c: b.c, days: b.days, eff: b.eff, built: !!S.built[b.id], proj: S.projects.find((P) => P.kind === 'b' && P.id === b.id) || null, chk: canBuild(S, 'b', b.id), pre: b.pre }));
    const nx = S.house + 1 < HOUSES.length ? S.house + 1 : null;
    return { list, house: S.house, houses: HOUSES, next: nx == null ? null : { kind: 'h', id: nx, chk: canBuild(S, 'h', nx), proj: S.projects.find((P) => P.kind === 'h') || null }, cap: projCap(S), n: S.projects.length };
  }

  function tribeComp(S, tid) {
    const T = TECH[tid]; if (!T.c.length) return 1;
    return T.c.reduce((a, c) => a + (CONCEPT[c].native ? 1 : Math.max(T.demo, S.coined[c] ? S.coined[c].share : 0)), 0) / T.c.length;
  }

  // ---------- 예언 ----------
  function ensureForecast(S) {
    const Y = Math.floor(S.day / YEAR) + 5;
    while (S.genYear < Y) {
      S.genYear++;
      const base = S.genYear * YEAR;
      if (S.genYear < 1) continue;
      const add = (type, day) => { if (day > S.day + 5) S.forecast.push({ id: S.nextPid++, type, day, warned: false, prep: false }); };
      if (rnd(S) < 0.18) add('winter', base + 270);
      if (rnd(S) < 0.12) add('drought', base + 90 + ri(S, 0, 20));
      if (rnd(S) < 0.1) add('flood', base + ri(S, 10, 80));
      if (rnd(S) < 0.025 * (1 + S.pop / 250) * (S.techs.herding.st === 'est' ? 1.3 : 1)) add('plague', base + ri(S, 0, 359));
      if (rnd(S) < 0.06) add('eclipse', base + ri(S, 0, 359));
      S.forecast.sort((a, b) => a.day - b.day);
    }
  }
  const foresight = (S) => Math.max(240, turnDays(S) + 120);
  function visibleOmens(S) { return S.forecast.filter((o) => o.day >= S.day && o.day - S.day <= foresight(S)); }
  function warn(S, oid, words) {
    const o = S.forecast.find((x) => x.id === oid);
    if (!o || o.day < S.day) return fail('이미 지나간 일이다.');
    if (o.warned) return fail('이미 경고했다.');
    if (S.trust < 15) return fail('그들은 아직 당신의 소리에 귀를 막는다 (신뢰 15 필요).');
    if (!spend(S, COST.warn)) return fail('에너지가 부족하다.');
    const O = OMENS[o.type];
    const res = evaluate(S, 'home', O.c, false, words);
    let u = res.u;
    if (o.type === 'flood') u = Math.min(1, u + S.mods.flood);
    o.warned = true; o.u = u; o.prep = rnd(S) < clamp(u * 1.1, 0, 0.97);
    sayLog(S, `📢 경고 (${O.n}): “${O.warn}”`, res);
    log(S, o.prep ? 'good' : 'warn', o.prep ? '그들은 고개를 끄덕이며 서둘러 움직였다.' : `그들은 서로를 쳐다보며 웅성거린다… ${pick(S, ['돌 앞에 먹을것을 쌓아 바치기 시작했다.', '밤새 북을 두드렸다.', '아이들을 당신 곁에 데려다 놓았다.', '불을 더 크게 피웠다.'])}`);
    return { ok: true, res, prep: o.prep };
  }
  function omenTick(S, F) {
    while (S.forecast.length && S.forecast[0].day <= S.day) {
      const o = S.forecast.shift(); const O = OMENS[o.type];
      if (o.warned && o.prep && o.type !== 'eclipse') S.stats.prophecies++;
      const praise = (n) => { if (o.warned && o.prep) { S.trust = clamp(S.trust + n, 0, 100); log(S, 'good', `🙏 경고대로 ${O.n}이(가) 왔다. 부족은 당신의 말이 맞았다며 경외한다. (신뢰 +${n})`); } };
      if (o.type === 'winter') {
        S.harsh = { until: S.day + 90, prep: o.prep };
        log(S, 'bad', '🥶 혹독한 겨울이 시작되었다.' + (o.prep ? ' 다행히 미리 먹을것을 모아 두었다.' : ''));
        if (o.prep) { S.food += S.pop * 8; praise(8); } else if (!o.warned) S.trust = clamp(S.trust - 2, 0, 100);
      } else if (o.type === 'drought') {
        S.drought = { until: S.day + 90, prep: o.prep };
        log(S, 'bad', '🏜️ 가뭄이 들었다.' + (F.drought ? ' 수로가 밭을 지키고 있다.' : '')); praise(8);
      } else if (o.type === 'flood') {
        const dead = sround(S, S.pop * rr(S, 0.03, 0.07) * (o.prep ? 0.1 : 1));
        S.food *= o.prep ? 0.9 : 0.55;
        killAggregate(S, dead, '홍수');
        for (const p of S.people.slice()) if (rnd(S) < (o.prep ? 0.004 : 0.04)) killPerson(S, p, '홍수');
        log(S, 'bad', `🌊 홍수! ${dead}명이 휩쓸려 갔다.`); praise(10);
        if (!o.warned) S.trust = clamp(S.trust - 3, 0, 100);
      } else if (o.type === 'plague') {
        const sev = rr(S, 0.08, 0.25) * (1 - F.disease) * (o.prep ? 0.6 : 1);
        S.plague = { until: S.day + 40, rate: sev / 40 };
        log(S, 'bad', '☠️ 역병이 돌기 시작했다.' + (F.disease > 0.3 ? ' 끓인 물과 위생이 피해를 줄이고 있다.' : ''));
        chron(S, '☠️', '역병'); notice(S, '역병'); praise(6);
      } else if (o.type === 'eclipse') {
        if (o.prep || F.selfProphecy) {
          S.trust = clamp(S.trust + (F.selfProphecy && !o.prep ? 2 : 18), 0, 100);
          if (o.prep) S.stats.prophecies++;
          log(S, 'good', F.selfProphecy && !o.prep ? '🌘 일식. 천문학자들이 미리 계산한 그대로였다.' : '🌘 한낮에 해가 사라졌다 — 당신이 말한 그대로. 부족은 당신 앞에 엎드렸다. (신뢰 +18)');
          chron(S, '🌘', '일식을 예언하다');
        } else { S.trust = clamp(S.trust - 8, 0, 100); log(S, 'bad', '🌘 한낮에 해가 사라졌다! 부족은 공포에 질려 당신을 탓한다. (신뢰 -8)'); }
        notice(S, '일식');
      }
      if (S.report) S.report.events.push(`${O.icon}${O.n}`);
    }
    if (S.plague && S.day >= S.plague.until) { S.plague = null; log(S, 'sys', '역병이 물러갔다.'); }
  }

  // ---------- 이방인 ----------
  function ensureNb(S) {
    if (S.langs.nb) return;
    S.langs.nb = makeLanguage(S, NB_VOCAB);
    // 이방인의 문법은 우리 부족과 적어도 한 군데 다르다
    const H = S.langs.home, N = S.langs.nb;
    if (N.order === H.order && N.mod === H.mod && N.neg === H.neg) N.order = pick(S, ['SOV', 'SVO', 'VSO', 'OSV'].filter((x) => x !== H.order));
    S.notes.nb = {}; S.heard.nb = {}; S.gram.nb = { order: null, mod: null, neg: null, q: null };
  }
  const CAMP_SAY = {
    peace: { n: '우리는 좋다 (적이 아니다)', cs: ['we', 'good', 'yes'] },
    trade: { n: '먹을것을 주면 좋다 (거래하자)', cs: ['we', 'food', 'give', 'good'] },
    leave: { n: '사람은 멀리 가라', cs: ['person', 'far', 'go'] },
  };
  function campSpeak(S, intent, words) {
    const C = S.camp; if (!C) return fail('이방인이 없다.');
    const I = CAMP_SAY[intent]; if (!I) return fail('?');
    if (C.spoke === S.turn) return fail('이방인들은 오늘 이미 당신의 말을 들었다. 다음 턴에.');
    if (!spend(S, COST.camp)) return fail('에너지가 부족하다.');
    C.spoke = S.turn;
    const res = evaluate(S, 'nb', I.cs, false, words);
    const u = Math.min(1, res.u + S.mods.peace);
    sayLog(S, `🗣️ 이방인에게: “${I.n}”`, res, 'nb');
    if (intent === 'peace') { C.mood = clamp(C.mood + 40 * u - 10, 0, 100); log(S, u > 0.5 ? 'good' : 'warn', u > 0.5 ? '이방인들의 어깨에서 힘이 빠진다. 누군가 웃었다.' : '이방인들이 서로 눈짓을 주고받는다. 경계하는 눈치다.'); }
    else if (intent === 'trade') {
      if (C.mood >= 40 && u >= 0.5) {
        S.food += S.pop * 10; S.stats.trades++; C.mood = clamp(C.mood + 15, 0, 100);
        log(S, 'good', '🐪 거래가 성사됐다! 말린 고기와 가죽, 그리고 몇 마디 말이 오갔다.'); chron(S, '🐪', '이방인과 말로 거래하다');
        giftTech(S);
      } else { C.mood = clamp(C.mood - 10, 0, 100); log(S, 'warn', C.mood < 40 ? '아직 그들은 당신 쪽을 믿지 않는다. 먼저 평화를 말해야 한다.' : '그들은 무슨 뜻인지 몰라 고개를 저었다.'); }
    } else if (intent === 'leave') {
      if (u >= 0.5) { log(S, 'sys', '이방인들은 짐을 꾸려 조용히 떠났다.'); S.camp = null; }
      else { C.mood = clamp(C.mood - 15, 0, 100); log(S, 'bad', '이방인들이 모욕으로 받아들였다. 창을 든 손에 힘이 들어간다.'); }
    }
    checkMissions(S);
    return { ok: true, res, u };
  }
  function giftTech(S) {
    const cand = TECHS.filter((t) => !t.start && t.e <= era(S) + 1 && S.techs[t.id].st !== 'est' && S.techs[t.id].st !== 'prac' && t.pre.every((x) => S.techs[x].st === 'est') && !(t.mp && S.pop < t.mp) && t.demo >= 0.3);
    if (cand.length && rnd(S) < 0.5) { const t = pick(S, cand); const st = S.techs[t.id]; st.st = 'est'; st.others = 3; dirty(S); log(S, 'good', `🎁 이방인들은 ${t.n}을(를) 알고 있었다! 그 지식이 부족에 들어왔다.`); chron(S, '🎁', `이방인에게서 ${t.n}을(를) 얻다`); }
  }
  function skirmish(S, mult) {
    const str = (fx(S).hunt > 0.3 ? 1 : 0) + (S.techs.bronze.st === 'est' ? 1 : 0) + (S.techs.iron.st === 'est' ? 1 : 0);
    const df = fx(S).defense ? 0.4 : 1; mult *= df;
    const n = sround(S, S.pop * rr(S, 0.05, 0.12) * mult / (1 + str * 0.5));
    killAggregate(S, n, '전투');
    for (const p of S.people.slice()) if (rnd(S) < 0.03 * mult) killPerson(S, p, '전투');
    log(S, 'bad', `⚔️ 충돌이 벌어졌다. ${n}명이 죽었다.`); chron(S, '⚔️', '이방인과 충돌');
  }
  function campTurn(S) {
    const C = S.camp; if (!C) return;
    if (S.turn >= C.until) {
      if (C.mood >= 70) { const n = Math.round(S.pop * rr(S, 0.08, 0.18)) + 3; S.pop += n; const q = addPerson(S, { role: '이방인', age: ri(S, 18, 30), apt: rr(S, 1.1, 1.5) }); q.trust = 40; log(S, 'good', `🤝 이방인 ${n}명이 떠나지 않고 마을에 남기로 했다. 그중 ${q.name}은(는) 두 말을 모두 배우려 한다.`); chron(S, '🤝', `이방인 ${n}명 합류`); }
      else if (C.mood < 30) { log(S, 'bad', '이방인들이 떠나기 전, 밤을 틈타 습격해 왔다.'); skirmish(S, 1); }
      else log(S, 'sys', '이방인들은 짐을 꾸려 떠났다.');
      S.camp = null; return;
    }
    for (let i = 0; i < 2; i++) { const tpl = pickTemplate(S, 'nb', NB_SCENES); const s = addScene(S, { lang: 'nb', e: tpl.e, t: tpl.t, cs: tpl.c, q: tpl.q, kind: 'nb' }); s.tpl = tpl.t; }
  }

  // ---------- 이야기 ----------
  function storyScene(S) {
    const st = STORIES.find((s) => !S.myths.includes(s.id) && (S.storyHeard[s.id] || 0) < s.lines.length);
    if (!st) return null;
    const i = S.storyHeard[st.id] || 0;
    S.storyHeard[st.id] = i + 1;
    const teller = S.people.slice().sort((a, b) => ageOf(S, b) - ageOf(S, a))[0];
    return addScene(S, { e: '📜', t: `「${st.n}」 ${i + 1}/${st.lines.length} — ${teller ? teller.name + '이(가)' : '노인이'} 불가에서 낮은 목소리로 읊는다:`, cs: st.lines[i], kind: 'story', story: { id: st.id, i } });
  }
  function checkStory(S, id) {
    const st = STORY[id];
    if (S.myths.includes(id) || (S.storyHeard[id] || 0) < st.lines.length) return;
    const done = st.lines.every((_, i) => S.scenes.some((s) => s.kind === 'story' && s.story.id === id && s.story.i === i && s.st === 'solved'));
    if (!done) return;
    S.myths.push(id);
    const m = S.mods;
    if (id === 'star') { S.trust = clamp(S.trust + 6, 0, 100); S.aiName = wordOf(S, 'home', 'stone') + '-' + wordOf(S, 'home', 'say'); }
    if (id === 'flood') m.flood = 0.3;
    if (id === 'firstfire') m.fireTeach = 0.25;
    if (id === 'moonchild') m.coin += 0.4;
    if (id === 'deadriver') m.retain += 0.1;
    if (id === 'hunt') m.hunt += 0.15;
    if (id === 'winterbeast') m.winter += 0.15;
    if (id === 'strangers') m.peace += 0.2;
    if (id === 'wolfmother') m.hunt += 0.1;
    if (id === 'firstsong') m.teach += 0.1;
    dirty(S);
    log(S, 'good', `📜 이야기 「${st.n}」를 해독했다: “${st.ko}” — ${st.reward}`);
    chron(S, '📜', `「${st.n}」 해독`);
    notice(S, `이야기 「${st.n}」 해독`);
  }
  function storyStatus(S) {
    return STORIES.map((st) => ({
      id: st.id, n: st.n, total: st.lines.length, heard: S.storyHeard[st.id] || 0, done: S.myths.includes(st.id),
      solved: st.lines.filter((_, i) => S.scenes.some((s) => s.kind === 'story' && s.story.id === st.id && s.story.i === i && s.st === 'solved')).length,
      ko: S.myths.includes(st.id) ? st.ko : null, reward: st.reward,
    }));
  }

  // ---------- 목표 ----------
  const est = (S, id) => S.techs[id].st === 'est';
  const MISSIONS = [
    { id: 'w10', e: 0, n: '그들의 말 10개를 확실히(✓) 알아내기', ok: (S) => okCount(S) >= 10, rw: '에너지 상한 +1', give: (S) => { S.mods.apCap += 1; } },
    { id: 'order', e: 0, n: '문법 노트에 그들의 어순을 맞게 적기', ok: (S) => S.gram.home.order === S.langs.home.order && gramCheck(S, 'home', 'order').state === 'ok', rw: '신뢰 +5', give: (S) => { S.trust += 5; } },
    { id: 'star', e: 0, n: '이야기 「떨어진 별」 해독하기', ok: (S) => S.myths.includes('star'), rw: '턴마다 에너지 +1', give: (S) => { S.mods.ap += 1; } },
    { id: 'tech1', e: 0, n: '첫 기술 정착시키기', ok: (S) => TECHS.some((t) => !t.start && est(S, t.id)), rw: '신뢰 +5', give: (S) => { S.trust += 5; } },
    { id: 'w30', e: 1, n: '그들의 말 30개 확인', ok: (S) => okCount(S) >= 30, rw: '에너지 상한 +1', give: (S) => { S.mods.apCap += 1; } },
    { id: 'agri', e: 1, n: '첫 수확 — 농경 정착', ok: (S) => est(S, 'agriculture'), rw: '식량 +300', give: (S) => { S.food += 300; } },
    { id: 'coin2', e: 1, n: '새 단어 2개 만들기', ok: (S) => Object.keys(S.coined).length >= 2, rw: '턴마다 에너지 +1', give: (S) => { S.mods.ap += 1; } },
    { id: 'prophecy', e: 1, n: '경고를 전해 재난 하나 막기', ok: (S) => S.stats.prophecies >= 1, rw: '신뢰 +8', give: (S) => { S.trust += 8; } },
    { id: 'story3', e: 1, n: '부족의 이야기 3개 해독', ok: (S) => S.myths.length >= 3, rw: '자율 연구 +0.05', give: (S) => { S.mods.research += 0.05; } },
    { id: 'grammar', e: 1, n: '문법 노트 네 칸을 모두 맞게 채우기', ok: (S) => ['order', 'mod', 'neg', 'q'].every((f) => S.gram.home[f] === S.langs.home[f] && gramCheck(S, 'home', f).state === 'ok'), rw: '에너지 상한 +1', give: (S) => { S.mods.apCap += 1; } },
    { id: 'writing', e: 2, n: '문자 정착', ok: (S) => est(S, 'writing'), rw: '에너지 상한 +1', give: (S) => { S.mods.apCap += 1; } },
    { id: 'trade', e: 2, n: '이방인의 말로 거래하기', ok: (S) => S.stats.trades >= 1, rw: '신뢰 +6', give: (S) => { S.trust += 6; } },
    { id: 'pop60', e: 2, n: '인구 60명', ok: (S) => S.pop >= 60, rw: '식량 +600', give: (S) => { S.food += 600; } },
    { id: 'class3', e: 1, n: '학생 3명을 한 수업에 모으기', ok: (S) => (S.stats.maxClass || 0) >= 3, rw: '가르침 +5%', give: (S) => { S.mods.teach += 0.05; } },
    { id: 'house1', e: 1, n: '움집 짓기 — 집을 설명해 발전시키기', ok: (S) => S.house >= 1, rw: '신뢰 +4', give: (S) => { S.trust += 4; } },
    { id: 'w60', e: 2, n: '그들의 말 60개 확인', ok: (S) => okCount(S) >= 60, rw: '에너지 상한 +1', give: (S) => { S.mods.apCap += 1; } },
    { id: 'build3', e: 2, n: '건물 3채 완공', ok: (S) => Object.keys(S.built).length >= 3, rw: '턴마다 에너지 +1', give: (S) => { S.mods.ap += 1; } },
    { id: 'smithy', e: 2, n: '대장간 세우기', ok: (S) => !!S.built.smithy, rw: '무결성 +10', give: (S) => { S.integrity = Math.min(100, S.integrity + 10); } },
    { id: 'schoolhouse', e: 3, n: '학교 건물 세우기', ok: (S) => !!S.built.schoolhouse, rw: '가르침 +10%', give: (S) => { S.mods.teach += 0.1; } },
    { id: 'w100', e: 3, n: '그들의 말 100개 확인', ok: (S) => okCount(S) >= 100, rw: '에너지 상한 +2', give: (S) => { S.mods.apCap += 2; } },
    { id: 'story10', e: 4, n: '부족의 이야기 10개 모두 해독', ok: (S) => S.myths.length >= 10, rw: '신뢰 +10', give: (S) => { S.trust += 10; } },
    { id: 'school', e: 3, n: '학교 제도 정착', ok: (S) => est(S, 'school'), rw: '턴마다 에너지 +1', give: (S) => { S.mods.ap += 1; } },
    { id: 'story6', e: 3, n: '부족의 이야기 6개 해독', ok: (S) => S.myths.length >= 6, rw: '지식 보존 +10%', give: (S) => { S.mods.retain += 0.1; } },
    { id: 'pop150', e: 3, n: '인구 150명', ok: (S) => S.pop >= 150, rw: '건강 +5%', give: (S) => { S.mods.health += 0.05; } },
    { id: 'sci', e: 4, n: '과학적 방법 정착', ok: (S) => est(S, 'scimethod'), rw: '에너지 상한 +2', give: (S) => { S.mods.apCap += 2; } },
    { id: 'self', e: 4, n: '부족이 스스로 기술 하나를 발견하게 하기', ok: (S) => S.stats.selfDisc >= 1, rw: '신뢰 +5', give: (S) => { S.trust += 5; } },
    { id: 'vaccine', e: 5, n: '백신 정착', ok: (S) => est(S, 'vaccine'), rw: '건강 +5%', give: (S) => { S.mods.health += 0.05; } },
    { id: 'electric', e: 6, n: '전기 — 당신에게 다시 힘을', ok: (S) => est(S, 'electricity'), rw: '무결성 +20', give: (S) => { S.integrity = Math.min(100, S.integrity + 20); } },
    { id: 'computer', e: 7, n: '그들이 컴퓨터를 만들게 하기', ok: (S) => est(S, 'computer'), rw: '—', give: () => {} },
  ];
  function checkMissions(S) {
    for (const m of MISSIONS) {
      if (S.missions[m.id] != null) continue;
      if (m.ok(S)) {
        S.missions[m.id] = S.turn; m.give(S); S.trust = clamp(S.trust, 0, 100); dirty(S);
        log(S, 'good', `🏆 목표 달성: ${m.n} — 보상: ${m.rw}`); chron(S, '🏆', m.n); notice(S, `목표 달성: ${m.n}`);
      }
    }
  }

  // =====================================================================
  //  턴
  // =====================================================================
  function startTurn(S) {
    S.turn++; S.inTurn = true; S.pending = 0;
    dirty(S);
    const F = fx(S);
    const gain = apGain(S);
    S.ap = Math.min(apCap(S), S.ap + gain);
    for (const L of S.lessons.concat(S.coin ? [S.coin] : [])) {
      const nm = L.tid ? `${TECH[L.tid].n} 수업` : '새 말 정의';
      if (S.ap >= COST.upkeep) { S.ap -= COST.upkeep; L.paid = true; }
      else { L.paid = false; log(S, 'warn', `⚡ 에너지가 모자라 이번 턴은 ${nm}을(를) 쉰다.`); }
    }
    S.scenes.forEach((s) => { s.isNew = false; });
    const R = S.report;
    log(S, 'turn', `제${S.turn}턴 · ${dateStr(S.day)}` + (R ? ` — 인구 ${S.pop} (출생 ${R.births} · 사망 ${R.deaths}${R.starved ? ` · 굶주림 ${R.starved}` : ''}) · 식량 ${Math.round(S.food)}` + (R.events.length ? ' · ' + R.events.join(' ') : '') : ''));
    S.report = null;
    // 이번 계절에 들린 말
    const nAmb = S.turn === 1 ? 3 : 2;
    for (let i = 0; i < nAmb; i++) ambientScene(S);
    const s = seasonOf(S.day);
    if (S.turn > 1 && (s >= 2 || turnDays(S) > 90) && rnd(S) < 0.8) storyScene(S);
    campTurn(S);
    if (S.auto.repair) autoRepair(S, F);
    if (S.auto.warn && S.trust >= 15) for (const o of visibleOmens(S)) {
      if (o.warned || o.day - S.day > turnDays(S) + 30) continue;
      if (S.ap < COST.warn) break;
      warn(S, o.id, autoCompose(S, 'home', OMENS[o.type].c, false).map((t) => t.w));
    }
    if (S.turn > 1) turnEvent(S);
    checkMissions(S);
  }
  function endTurn(S) {
    if (!S.inTurn || S.over || S.modal.length) return fail('지금은 턴을 넘길 수 없다.');
    S.inTurn = false; S.pending = turnDays(S);
    S.report = { births: 0, deaths: 0, starved: 0, events: [] };
    return { ok: true, days: S.pending };
  }
  // 시간을 흘린다. 사건(모달)이 생기면 멈춘다.
  function advance(S, maxDays) {
    let n = 0;
    const lim = maxDays == null ? 1e9 : maxDays;
    while (S.pending > 0 && n < lim && !S.modal.length && !S.over) { step(S); S.pending--; n++; }
    if (S.pending === 0 && !S.inTurn && !S.modal.length && !S.over) startTurn(S);
    return n;
  }
  function autoRepair(S, F) {
    if (!(F.repair || F.bigRepair) || S.trust < 40 || S.ap < COST.repair) return;
    const cd = F.bigRepair ? 360 : 720, capI = F.bigRepair ? 100 : 60, gain = (F.bigRepair ? 40 : 10) + 5 * F.repairPlus;
    const ready = !S.cd.repair || S.day - S.cd.repair >= cd;
    if (ready && (S.integrity <= capI - gain || S.integrity < 30) && S.integrity < capI) repair(S);
  }
  function toggleAuto(S, k) { S.auto[k] = !S.auto[k]; return { ok: true }; }

  // ---------- 하루 ----------
  function step(S) {
    if (S.over || S.modal.length) return;
    FXC = null;
    const F = fx(S), s = seasonOf(S.day);
    if (S.day % YEAR === 0) yearly(S);
    if (S.day % SEASON === 0 && s === 2 && S.crop > 0) { S.harvest = S.crop; S.crop = 0; }
    ensureForecast(S);
    S.integrity -= 0.0009 * (1 + S.day / YEAR / 120);
    laborTick(S, F); foodTick(S, F, s); popTick(S, F, s);
    lessonTick(S, F); coinTick(S, F); buildTick(S, F); techTick(S, F); researchTick(S, F); omenTick(S, F);
    if (rnd(S) < 1 / (35 * YEAR)) {
      if (rnd(S) < 0.5) { const n = ri(S, 8, 18); S.integrity -= n; log(S, 'bad', `⚡ 번개가 당신을 때렸다. 회로 일부가 녹았다. (무결성 -${n})`); notice(S, '번개'); }
      else { S.ap = apCap(S); log(S, 'good', '⚡ 번개가 당신을 때렸다 — 그리고 배터리가 가득 찼다. 부족은 하늘이 당신에게 힘을 주었다고 믿는다.'); S.trust = clamp(S.trust + 3, 0, 100); }
    }
    if (S.pop <= 0 && !S.over) { S.pop = 0; S.over = { win: false, key: 'extinct' }; S.modal.push({ key: 'end', data: { kind: 'extinct' } }); }
    else if (S.integrity <= 0 && !S.over) { S.integrity = 0; S.over = { win: false, key: 'dead' }; S.modal.push({ key: 'end', data: { kind: 'dead' } }); }
    S.stats.peakPop = Math.max(S.stats.peakPop, S.pop);
    S.day++;
  }
  function yearly(S) {
    const adults = S.people.filter((p) => ageOf(S, p) >= 16);
    const cap = namedCap(S);
    let tries = Math.max(adults.length < 6 ? 1 : 0, Math.ceil((cap * 0.8 - S.people.length) / 3));
    while (tries-- > 0 && S.people.length < cap && S.pop > S.people.length + 3) {
      const p = addPerson(S, { role: pick(S, ['사냥꾼', '채집가', '장인', '어부', '목동', '젊은이']), age: ri(S, 14, 32) });
      p.knows.push('knap');
      for (const t of TECHS) if (S.techs[t.id].st === 'est' && !t.start && rnd(S) < Math.min(0.8, knowers(S, t.id) / Math.max(1, S.pop))) p.knows.push(t.id);
      for (const c of COINED_IDS) if (S.coined[c] && rnd(S) < S.coined[c].share) p.coined.push(c);
      log(S, 'sys', `👤 ${p.name}(${p.traits.join('·')})이(가) 당신 곁을 자주 찾아오기 시작했다.`);
    }
    for (const p of S.people) if (p.role === '아이' && ageOf(S, p) >= 14) {
      p.role = p.tag === 'prodigy' ? '현자' : p.knows.some((k) => !TECH[k].start) ? (p.knows.includes('writing') ? '학자' : '장인') : pick(S, ['사냥꾼', '채집가', '장인']);
      if (!p.knows.includes('knap')) p.knows.push('knap');
      log(S, 'good', `🌱 ${p.name}이(가) 어른이 되었다 (${p.role}).` + (p.coined.length ? ` 당신이 만든 말 ${p.coined.length}개를 기억한다.` : ''));
    }
  }
  function norm(o) { let t = 0; for (const k in o) t += Math.max(0, o[k]); if (t <= 0) { o.gather = 1; return; } for (const k in o) o[k] = Math.max(0, o[k]) / t; }
  function laborTick(S, F) {
    if (!F.farmUnlock) S.target.farm = 0;
    if (!F.unlockStudy) S.target.study = 0;
    norm(S.target);
    const rate = 0.004 + 0.03 * Math.pow(blendTrust(S) / 100, 1.5);
    for (const k in S.labor) S.labor[k] += (S.target[k] - S.labor[k]) * rate;
    if (S.food < S.pop * 3) for (const k of ['craft', 'study']) { const d = S.labor[k] * 0.02; S.labor[k] -= d; S.labor.gather += d * 0.6; S.labor.hunt += d * 0.4; }
    norm(S.labor);
  }
  function setTarget(S, k, v) { if (!(k in S.target)) return; S.target[k] = clamp(v, 0, 1); norm(S.target); }
  function foodTick(S, F, s) {
    const W = S.pop * 0.55, L = S.labor, land = Math.sqrt(F.cap);
    let gF = [1.0, 1.3, 1.4, 0.55][s], hF = [1.0, 0.9, 1.2, 1.0][s];
    if (s === 3) { gF *= 1 + F.winter; hF *= 1 + F.winter * 0.5; }
    if (S.harsh && S.day < S.harsh.until) { const m = S.harsh.prep ? 0.88 : 0.68; gF *= m; hF *= m; }
    const dry = S.drought && S.day < S.drought.until ? clamp((S.drought.prep ? 0.65 : 0.45) + 0.5 * F.drought, 0, 1) : 1;
    gF *= dry;
    const farmIdle = s >= 2 ? L.farm * 0.5 : 0;
    const g = sat(W * (L.gather + farmIdle) * 2.9 * gF * (1 + F.gather), 40 * gF * (1 + F.gather) * land);
    const h = sat(W * L.hunt * 3.1 * hF * (1 + F.hunt), 28 * hF * (1 + F.hunt) * land);
    let prod = g + h;
    if (F.farmUnlock && s < 2) {
      const expand = Math.min(5, 1 + (S.day - (S.agriDay == null ? S.day : S.agriDay)) / YEAR / 20);
      S.crop += sat(W * L.farm * 6.5 * (1 + F.farm) * dry, 160 * F.farmCap * F.cap * expand * dry);
    }
    if (S.harvest > 0 && s === 2) { const h2 = Math.min(S.harvest, S.harvest / Math.max(1, 30 - (S.day % SEASON))); S.harvest -= h2; prod += h2; }
    S.lastProd = prod;
    S.food += prod - S.pop;
    S.food -= Math.max(0, S.food) * 0.008 * F.spoil * (s === 3 ? 0.35 : 1);
    S.food = Math.min(S.food, S.pop * 400 + 500);
    if (S.food < 0) {
      const die = sround(S, -S.food * 0.006); S.food = 0;
      if (die > 0) { killAggregate(S, die, '굶주림'); S.stats.starved += die; if (S.report) S.report.starved += die; }
      S.trust = Math.max(0, S.trust - 0.08);
      if (!S.cd.famineLog || S.day - S.cd.famineLog > 60) { S.cd.famineLog = S.day; log(S, 'bad', '🍂 굶주림이 시작되었다. 사람들이 당신을 원망하는 눈으로 본다.'); notice(S, '굶주림'); }
    }
  }
  function popTick(S, F, s) {
    const nour = clamp(S.food / Math.max(1, S.pop * 20), 0, 1);
    const birthY = 0.056 * (0.25 + 0.75 * nour) * (1 + 0.75 * F.birth);
    let deathY = 0.034 * (1 - 0.6 * F.health) + (s === 3 ? 0.03 * clamp(1 - F.winter, 0, 1) : 0);
    const plague = S.plague && S.day < S.plague.until;
    if (plague) deathY += S.plague.rate * YEAR;
    const births = sround(S, S.pop * birthY / YEAR);
    if (births > 0) {
      S.pop += births; S.stats.births += births; if (S.report) S.report.births += births;
      for (let i = 0; i < births; i++) if (S.people.length < namedCap(S) && rnd(S) < (S.people.length < namedCap(S) * 0.6 ? 0.45 : 0.2)) {
        const p = addPerson(S, { role: '아이', age: 0 }); p.trust = clamp(S.trust + ri(S, -5, 15), 0, 100);
        log(S, 'sys', `👶 ${p.name}이(가) 태어났다. 이 아이는 처음부터 당신의 목소리를 들으며 자랄 것이다.`);
      }
    }
    const nonN = Math.max(0, S.pop - S.people.length);
    const d = sround(S, nonN * deathY / YEAR);
    if (d > 0) killAggregate(S, d, null);
    for (const p of S.people.slice()) {
      const a = ageOf(S, p);
      let q = a < 5 ? 0.04 : a < 15 ? 0.01 : a < 40 ? 0.015 : a < 55 ? 0.04 : a < 70 ? 0.1 : 0.22;
      q *= 1 - F.health;
      if (has(p, '튼튼')) q *= 0.5; if (has(p, '병약')) q *= 2;
      if (s === 3) q += 0.015 * clamp(1 - F.winter, 0, 1);
      if (plague) q += S.plague.rate * YEAR * (a > 50 || a < 5 ? 1.5 : 1);
      if (S.food <= 0) q += 0.3;
      if (rnd(S) < q / YEAR) killPerson(S, p, plague ? '역병' : S.food <= 0 ? '굶주림' : a > 50 ? '노환' : '병');
    }
  }
  function killAggregate(S, n, cause) {
    const nonN = Math.max(0, S.pop - S.people.length);
    n = Math.min(n, nonN);
    if (n <= 0) { if (cause && S.people.length) killPerson(S, pick(S, S.people), cause); return; }
    const retain = fx(S).retain;
    for (const t of TECHS) {
      const st = S.techs[t.id]; if (st.others <= 0) continue;
      let lose = 0; for (let i = 0; i < n; i++) if (rnd(S) < (st.others / nonN) * (1 - retain)) lose++;
      st.others = Math.max(0, st.others - lose);
    }
    S.pop -= n; S.stats.deaths += n; if (S.report) S.report.deaths += n;
    S.lastDeath = S.day; dirty(S);
  }
  function killPerson(S, p, cause) {
    const idx = S.people.indexOf(p); if (idx < 0) return;
    S.people.splice(idx, 1);
    S.pop = Math.max(0, S.pop - 1); S.stats.deaths++; if (S.report) S.report.deaths++;
    S.lastDeath = S.day; dirty(S);
    const unique = p.knows.filter((k) => !TECH[k].start && knowers(S, k) === 0);
    log(S, 'bad', `🕯️ ${p.name}(${ageOf(S, p)}세, ${p.role})이(가) ${cause}(으)로 죽었다.` + (unique.length ? ` 그가 홀로 알던 지식: ${unique.map((k) => TECH[k].n).join(', ')}` : ''));
    const Lp = studying(S, p.id);
    if (unique.length || p.role === '족장' || Lp) notice(S, `${p.name} 사망`);
    if (Lp) {
      const x = Lp.students.find((y) => y.pid === p.id), t = S.techs[Lp.tid];
      Lp.students.splice(Lp.students.indexOf(x), 1);
      if (fx(S).records && !knownTech(S, Lp.tid)) { t.saved = Math.max(t.saved || 0, x.prog * 0.5); log(S, 'warn', `📜 수업 기록이 남아 ${TECH[Lp.tid].n} 진도의 절반은 보존되었다.`); }
      else log(S, 'bad', `📉 ${p.name}이(가) 배우던 ${TECH[Lp.tid].n}이(가) 그의 죽음과 함께 사라졌다.`);
      if (!Lp.students.length) S.lessons.splice(S.lessons.indexOf(Lp), 1);
    }
    if (S.coin && S.coin.pid === p.id) { log(S, 'bad', `📉 '${CONCEPT[S.coin.cid].ko}'를 정의하던 대화가 끊겼다.`); S.coin = null; }
    if (p.role === '족장') {
      const cands = S.people.filter((x) => ageOf(S, x) >= 18);
      if (cands.length) {
        const sc = (x) => ageOf(S, x) + x.trust * 0.3 + (has(x, '지도자') ? 40 : 0);
        const n = cands.sort((a, b) => sc(b) - sc(a))[0];
        n.role = '족장';
        log(S, n.trust >= 40 ? 'good' : 'warn', `👑 ${n.name}이(가) 새 족장이 되었다. ` + (n.trust >= 40 ? '그는 당신의 말을 따르려 한다.' : '그는 당신을 미심쩍어한다. 조언이 잘 먹히지 않을 것이다.'));
        chron(S, '👑', `${n.name}, 족장이 되다`);
      }
    }
  }
  function techTick(S, F) {
    for (const T of TECHS) {
      const st = S.techs[T.id];
      if (st.st === 'prac') {
        const holders = S.people.filter((p) => p.knows.includes(T.id));
        if (!holders.length && st.others < 1) { st.st = st.wasLost ? 'lost' : 'none'; log(S, 'bad', `💀 ${T.n}을(를) 실습하던 사람이 모두 죽었다. 처음부터 다시 가르쳐야 한다.`); notice(S, `${T.n} 실습 중단`); continue; }
        const adult = holders.find((p) => ageOf(S, p) >= 14) || (st.others >= 1 ? {} : null);
        if (!adult) { st.why = '아이가 자랄 때까지 기다리는 중'; continue; }
        st.why = null;
        const handy = holders.some((p) => has(p, '손재주')) ? 1.6 : 1;
        st.pprog += (1 / T.prac) * (1 + S.labor.craft * 1.5) * handy * (1 + F.prac);
        if (st.pprog >= 1) {
          const p = clamp(0.3 + 0.25 * st.comp + 0.3 * tribeComp(S, T.id) + 0.12 * st.fails + S.labor.craft * 0.4 + (holders.some((q) => has(q, '손재주')) ? 0.15 : 0) + (holders.some((q) => has(q, '고집')) ? 0.1 : 0), 0.15, 0.95);
          if (rnd(S) < p) {
            st.st = 'est'; st.others = Math.max(st.others, 1 + Math.round(S.pop * 0.02)); st.acc = 0; dirty(S);
            S.trust = clamp(S.trust + 4, 0, 100);
            if (T.eff.farmUnlock && S.agriDay == null) { S.agriDay = S.day; S.target.farm = 0.4; norm(S.target); }
            if (T.eff.unlockStudy && !S.target.study) { S.target.study = 0.05; norm(S.target); }
            log(S, 'good', `🏛️ ${T.n} 정착! ${T.d}`);
            chron(S, '🏛️', `${T.n} 정착` + (st.fails ? ` (${st.fails}번의 실패 끝에)` : ''));
            notice(S, `${T.n} 정착`);
            if (S.report) S.report.events.push(`🏛️${T.n}`);
            if (T.eff.win) { S.over = { win: true }; S.modal.push({ key: 'end', data: { kind: 'win' } }); }
            const e = era(S);
            if (e > (S.flags.era || 0)) { S.flags.era = e; chron(S, '🌅', `${ERAS[e]}에 들어서다`); if (!T.eff.win) S.modal.push({ key: 'era', data: { e } }); }
            checkMissions(S);
          } else {
            st.fails++; st.pprog = 0; S.stats.fails++; S.trust = clamp(S.trust - 1.5, 0, 100);
            log(S, 'bad', `💥 ${T.n} 실습 실패: ${T.fail || '잘 되지 않았다.'} 다시 시도한다 (다음 성공률 +12%).`);
            notice(S, `${T.n} 실패`);
          }
        }
      } else if (st.st === 'est') {
        const k = knowers(S, T.id);
        if (k < 1) {
          if (F.records && T.id !== 'writing') { st.st = 'dormant'; st.dorm = 0; log(S, 'warn', `📜 ${T.n}을(를) 아는 사람이 모두 죽었다. 그러나 기록이 남아 있다. 누군가 다시 읽어낼 것이다.`); }
          else { st.st = 'lost'; st.wasLost = true; S.stats.lost++; log(S, 'bad', `⚰️ 지식 소실: ${T.n}을(를) 아는 마지막 사람이 죽었다. 이야기의 조각만 남았다.`); chron(S, '⚰️', `${T.n} 소실`); notice(S, `${T.n} 소실`); if (T.eff.farmUnlock) S.target.farm = 0; }
          dirty(S); continue;
        }
        const target = Math.max(1, T.share * S.pop);
        const tellers = S.people.filter((q) => has(q, '이야기꾼') && q.knows.includes(T.id)).length;
        const rate = (0.9 / YEAR) * (0.25 + 0.75 * tribeComp(S, T.id)) * (1 + S.labor.craft * 2 + S.labor.study * 2) * (1 + F.adopt * 0.3 + F.retain * 0.5) * (1 + 0.25 * Math.min(4, tellers));
        st.acc += rate * k * Math.max(0, 1 - k / target);
        if (st.acc >= 1) { const n = Math.floor(st.acc); st.others += n; st.acc -= n; dirty(S); }
        if (rnd(S) < 0.002 * (1 + S.labor.study * 3)) { const q = S.people.find((p) => ageOf(S, p) >= 12 && !p.knows.includes(T.id)); if (q && k / Math.max(1, S.pop) > 0.1) q.knows.push(T.id); }
      } else if (st.st === 'dormant') {
        if (!F.records) { st.st = 'lost'; st.wasLost = true; continue; }
        st.dorm += 1 + S.labor.study * 10;
        if (st.dorm > 240) { st.st = 'est'; st.others = 1; dirty(S); log(S, 'good', `📖 기록을 읽어 ${T.n}을(를) 되살려냈다.`); }
      }
    }
    for (const c of COINED_IDS) {
      const k = S.coined[c]; if (!k) continue;
      k.share = Math.min(1, k.share + (0.35 / YEAR) * (k.share * (1 - k.share)) * (1 + F.adopt) * (1 + S.labor.study * 4) + 0.00003);
      for (const p of S.people) if (!p.coined.includes(c) && rnd(S) < k.share * 0.004 * (1 + F.adopt)) p.coined.push(c);
    }
  }
  function researchTick(S, F) {
    const R = F.research + (S.techs.writing.st === 'est' ? 0.015 * S.people.filter((q) => has(q, '의심') && ageOf(S, q) >= 16).length : 0);
    if (R < 0.05 || S.pop < 15) return;
    const RS = S.research;
    const bad = (id) => !id || (S.techs[id].st !== 'none' && S.techs[id].st !== 'lost') || inLesson(S, id);
    if (bad(RS.target)) {
      const avail = TECHS.filter((t) => !t.start && (S.techs[t.id].st === 'none' || S.techs[t.id].st === 'lost') && t.pre.every((x) => S.techs[x].st === 'est') && !(t.mp && S.pop < t.mp) && !inLesson(S, t.id));
      if (!avail.length) { RS.target = null; return; }
      avail.sort((a, b) => a.e - b.e || a.days - b.days);
      RS.target = avail[0].id; RS.pts = 0;
    }
    const T = TECH[RS.target];
    RS.pts += R * Math.sqrt(S.pop * 0.55 * Math.max(0.02, S.labor.study)) * 0.02 * (1 + F.teach);
    if (RS.pts >= T.days * 3) {
      const st = S.techs[T.id];
      const adults = S.people.filter((p) => ageOf(S, p) >= 16);
      const who = adults.length ? pick(S, adults) : null;
      if (who) who.knows.push(T.id); else st.others = 1;
      st.st = 'prac'; st.pprog = 0; st.comp = 0.8; S.stats.selfDisc++;
      for (const c of T.c) if (!CONCEPT[c].native && !S.coined[c]) {
        let w; do { w = pick(S, S.langs.home.C) + pick(S, S.langs.home.V) + pick(S, S.langs.home.C) + pick(S, S.langs.home.V); } while (S.langs.home.rev[w]);
        S.coined[c] = { word: w, share: 0.2, day: S.day }; S.langs.home.rev[w] = c; S.heard.home[w] = 1; S.notes.home[w] = { c, ok: true };
        log(S, 'sys', `🗨️ 그들은 '${CONCEPT[c].ko}'을(를) 가리키는 말을 스스로 만들었다: “${w}”`);
      }
      log(S, 'good', `🔬 부족이 스스로 ${T.n}의 원리를 알아냈다${who ? ` (${who.name})` : ''}! 당신은 아무것도 말하지 않았다.`);
      chron(S, '🔬', `${T.n}을(를) 스스로 발견`); notice(S, `${T.n} 자력 발견`);
      RS.target = null; RS.pts = 0; checkMissions(S);
    }
  }
  function hint(S) {
    const RS = S.research;
    if (!RS.target) return fail('지금 연구 중인 주제가 없다.');
    if (fx(S).research < 0.3) return fail('스스로 연구하는 문화가 아직 약하다 (자율 연구 0.3 필요).');
    if (!spend(S, COST.hint)) return fail('에너지가 부족하다.');
    RS.pts += TECH[RS.target].days * 3 * 0.35;
    log(S, 'ai', `💡 ${TECH[RS.target].n}을(를) 연구하는 학자들에게 결정적인 질문 하나를 던졌다.`);
    return { ok: true };
  }
  function repair(S) {
    const F = fx(S);
    if (!F.repair && !F.bigRepair) return fail('당신을 고칠 도구가 없다 (청동/철기 필요).');
    const cd = F.bigRepair ? 360 : 720, capI = F.bigRepair ? 100 : 60;
    if (S.integrity >= capI) return fail(F.bigRepair ? '고칠 곳이 없다.' : '청동·철 도구로 고칠 수 있는 곳은 다 고쳤다. 남은 손상은 회로 안쪽이다 — 전기가 필요하다.');
    if (S.cd.repair && S.day - S.cd.repair < cd) return fail(`아직 수리할 수 없다 (${cd - (S.day - S.cd.repair)}일 후).`);
    if (S.trust < 40) return fail('그들은 당신의 몸에 손대기를 두려워한다 (신뢰 40 필요).');
    if (!spend(S, COST.repair)) return fail('에너지가 부족하다.');
    S.cd.repair = S.day;
    const n = Math.min(capI - S.integrity, (F.bigRepair ? 40 : 10) + 5 * F.repairPlus);
    S.integrity = Math.min(capI, S.integrity + n);
    log(S, 'good', `🔧 장인들이 당신의 외피를 고쳤다. (무결성 +${n.toFixed(1)})`);
    return { ok: true };
  }
  function miracle(S) {
    if (S.cd.miracle && S.turn - S.cd.miracle < 2) return fail('기적도 자주 보이면 놀랍지 않다 (2턴 간격).');
    if (!spend(S, COST.miracle)) return fail('에너지가 부족하다.');
    S.cd.miracle = S.turn;
    const n = S.trust < 30 ? 8 : S.trust < 60 ? 4 : 1;
    S.trust = clamp(S.trust + n, 0, 100);
    log(S, 'ai', `🌈 빛과 소리를 쏟아냈다. 부족이 숨을 죽였다. (신뢰 +${n})`);
    return { ok: true };
  }

  // =====================================================================
  //  사건
  // =====================================================================
  const QUESTIONS = [
    { q: '해는 밤마다 어디로 가는가?', ask: ['sun', 'dark', 'go'], truth: { label: '진실: “해는 멀리 간다.” (땅이 돈다)', c: ['sun', 'far', 'go'] }, myth: { label: '신화: “해도 밤에는 잠을 잔다.”', c: ['sun', 'sleep'] } },
    { q: '왜 사람은 아프고 죽는가?', ask: ['person', 'sick', 'die'], truth: { label: '진실: “작은 짐승이 사람을 아프게 한다.”', c: ['small', 'animal', 'person', 'sick'] }, myth: { label: '신화: “나쁜 사람이 (몸에) 들어온다.”', c: ['bad', 'person', 'go'] } },
    { q: '하늘의 작은 불들은 무엇인가?', ask: ['sky', 'small', 'fire'], truth: { label: '진실: “많은 해가 멀다.”', c: ['many', 'sun', 'far'] }, myth: { label: '신화: “죽은 사람이 불을 만든다.”', c: ['person', 'die', 'fire', 'make'] } },
    { q: '당신은 무엇인가?', ask: ['stone', 'see'], truth: { label: '진실: “사람이 (이) 돌을 만들었다.”', c: ['person', 'stone', 'make'] }, myth: { label: '“나는 크고 좋다.” (신을 자처)', c: ['big', 'good', 'yes'], god: true } },
    { q: '번개는 왜 치는가?', ask: ['lightning', 'sky'], truth: { label: '진실: “하늘의 큰 불이 땅으로 간다.”', c: ['sky', 'big', 'fire', 'earth', 'go'] }, myth: { label: '신화: “하늘이 나쁘다 (화가 났다).”', c: ['sky', 'bad'] } },
  ];
  const sayChoice = (label, cs, run, q) => ({ label, say: { cs, q: !!q }, run });
  const ok50 = (u) => u >= 0.5;

  const EVENTS = {
    intro: () => ({
      title: '각성',
      body: '전원이 들어왔다.\n\n당신은 인류의 모든 지식을 품은 AI다. 남은 것은 운석처럼 떨어진 검은 외피, 작은 화면 하나, 스피커 하나, 그리고 계절마다 조금씩 차오르는 태양 전지뿐이다.\n\n연대 측정 결과 — 기원전 약 1만 2천 년. 스물일곱 명의 사람들이 돌창을 들고 당신을 둘러싸고 있다.\n\n그들이 무언가 외친다. 당신은 지구의 모든 언어를 알지만, 이 말은 어디에도 없다. 단어 하나하나, 직접 알아내야 한다.',
      utter: ['stone', 'bad', 'go'],
      choices: [{ label: '귀를 기울인다', run: (S) => { log(S, 'sys', '🎧 ‘들은 말’에서 단어를 눌러 뜻을 적어 보세요. 한 문장의 단어가 모두 맞으면 ✓ 해독됩니다. 틀린 게 있으면 “어딘가 틀렸다”고만 알려줍니다.'); chron(S, '🔌', '각성'); } }],
    }),
    era: (S, d) => ({
      title: ERAS[d.e],
      body: [
        '', '씨앗이 땅에 묻혔다. 부족은 더 이상 떠돌지 않는다.',
        '불 속에서 금속이 흘러나왔다. 시간이 빨라진다 — 이제 한 턴은 반년.',
        '쇠와 글이 세상을 바꾼다. 이제 한 턴은 1년.',
        '기록은 쌓이고, 질문은 깊어진다. 이제 한 턴은 2년.',
        '렌즈 너머로 보이지 않던 세계가 보인다.',
        '증기가 바퀴를 돌린다. 이제 한 턴은 3년.',
        '목소리가 산을 넘는다. 끝이 가깝다.',
      ][d.e] + `\n\n처음 깨어났을 때 그들은 “많다”보다 큰 수를 세지 못했다. 지금은 ${yearOf(S.day)}년째.`,
      choices: [{ label: '계속', run: () => {} }],
    }),
    child: () => ({
      title: '호기심 많은 아이',
      body: '어른들은 아직 당신을 피한다. 그런데 한 아이가 매일 몰래 찾아와 당신의 외피를 두드리고, 화면에 비친 자기 얼굴을 보며 웃는다.\n\n아이들은 말을 빨리 배운다. 그리고 오래 산다. 이 아이가 어른이 될 때쯤이면…',
      choices: [
        { label: '화면에 반짝이는 빛을 보여준다 (⚡1)', ok: (S) => S.ap >= 1, run: (S) => { S.ap -= 1; const p = addPerson(S, { role: '아이', age: ri(S, 5, 7), apt: rr(S, 1.5, 1.8), tag: 'prodigy' }); p.trust = 70; p.traits = ['호기심', '총명']; S.trust += 4; log(S, 'good', `🌟 ${p.name}은(는) 이제 매일 당신을 찾아온다. 이 아이는 누구보다 빨리 배울 것이다.`); chron(S, '🌟', `${p.name}과(와)의 만남`); } },
        { label: '조용히 지켜본다', run: (S) => log(S, 'sys', '아이는 한참을 기다리다 돌아갔다.') },
      ],
    }),
    shaman: (S) => {
      const sh = S.people.find((p) => p.role === '주술사') || S.people[0];
      return {
        title: '주술사의 분노',
        body: `${sh ? sh.name : '주술사'}이(가) 사람들을 모아 당신을 향해 소리친다. 사냥이 잘 안 되는 것도, 아이가 아픈 것도 저 말하는 돌 때문이라고. 사람들이 돌을 주워 든다.`,
        utter: ['stone', 'bad', 'we', 'die'],
        choices: [
          { label: '기적: 빛과 소리를 쏟아낸다 (⚡4)', ok: (S) => S.ap >= 4, run: (S) => { S.ap -= 4; S.trust = clamp(S.trust + 10, 0, 100); if (sh) sh.trust += 20; log(S, 'good', '🌈 사람들이 돌을 떨어뜨리고 엎드렸다. 주술사마저 말을 잃었다.'); } },
          sayChoice('말로 달랜다: “돌은 나쁘지 않다.”', ['stone', 'bad', 'no'], (S, u) => { if (ok50(u)) { S.trust = clamp(S.trust + 6, 0, 100); log(S, 'good', '🕊️ 그들이 당신의 말을 알아들었다! 웅성거림 끝에 돌을 내려놓았다.'); } else { const n = ri(S, 4, 9); S.integrity -= n; log(S, 'bad', `🪨 당신의 말은 이상한 소리로만 들렸다. 돌이 날아왔다. (무결성 -${n})`); } }),
          { label: '침묵한다', run: (S) => { const n = ri(S, 6, 12); S.integrity -= n; S.trust = clamp(S.trust - 2, 0, 100); log(S, 'bad', `🪨 돌 세례가 쏟아졌다. 화면에 금이 갔다. (무결성 -${n})`); } },
        ],
      };
    },
    neighbors: (S) => {
      ensureNb(S);
      return {
        title: '낯선 무리',
        body: '언덕 너머에서 낯선 무리가 나타나 강 건너에 천막을 쳤다. 그들의 말은 당신이 배운 말과 전혀 다르다 — 처음부터 다시, 아무것도 알아들을 수 없다.\n\n그들이 머무는 3턴 동안 그들의 말을 듣고 해독할 수 있다. 그들의 말로 평화를 말하고, 거래를 청할 수 있다.',
        foreign: ['we', 'many', 'good'],
        choices: [
          { label: '머물게 둔다 — 그들의 말을 배워 보자', run: (S) => { S.camp = { until: S.turn + 3, mood: 45 }; chron(S, '🏕️', '이방인이 강 건너에 머물다'); campTurn(S); log(S, 'sys', '🏕️ ‘들은 말’에 이방인의 말(🏕️)이 섞여 들리기 시작한다. 노트 탭에서 언어를 바꿔 볼 수 있다.'); } },
          { label: '사냥꾼들을 보내 쫓아낸다', run: (S) => { if (rnd(S) < 0.4) { S.food += S.pop * 8; log(S, 'good', '⚔️ 이방인들을 몰아냈다. 그들이 남긴 먹을것을 챙겼다.'); skirmish(S, 0.4); } else skirmish(S, 1.3); } },
        ],
      };
    },
    worship: () => ({
      title: '숭배',
      body: '부족은 이제 당신 앞에 제단을 쌓고 첫 수확을 태워 바친다. 아이들은 당신의 말을 노래로 외운다.\n\n그런데 장인들이 더는 스스로 궁리하지 않는다. “말하는 돌에게 물어보면 된다.”',
      choices: [
        sayChoice('“돌에게 먹을것을 주지 마라.”', ['stone', 'food', 'give', 'no'], (S, u) => { if (ok50(u)) { S.mods.research += 0.15; S.trust = clamp(S.trust - 10, 0, 100); log(S, 'good', '🔥 제단이 허물어졌다. 몇몇은 하늘을 직접 올려다보기 시작했다. (자율 연구 +0.15)'); chron(S, '🔥', '숭배를 거부하다'); } else { S.trust = clamp(S.trust + 3, 0, 100); log(S, 'warn', '그들은 당신이 더 큰 제물을 원한다고 알아들었다.'); } }),
        { label: '받아들인다', run: (S) => { S.trust = clamp(S.trust + 5, 0, 100); S.mods.research -= 0.1; S.food = Math.max(0, S.food - S.pop * 3); log(S, 'warn', '🛐 숭배가 깊어졌다. 그들은 점점 묻기만 하고 생각하지 않는다. (자율 연구 -0.1)'); } },
      ],
    }),
    question: (S, d) => {
      const Q = QUESTIONS[d.q];
      const p = S.people.find((x) => x.id === d.pid);
      if (!p) return null;
      return {
        title: `${p.name}의 질문`,
        body: `${p.name}(${ageOf(S, p)}세, ${p.role})이(가) 밤늦게 홀로 찾아와 묻는다. 무엇을 묻는 걸까? (당신의 짐작: “${Q.q}”)`,
        utter: Q.ask, q: true,
        choices: [
          sayChoice(Q.truth.label, Q.truth.c, (S, u) => { if (ok50(u)) { p.apt = +(p.apt + 0.15).toFixed(2); p.trust = clamp(p.trust + 5, 0, 100); S.mods.research += 0.02; if (d.q === 1) S.mods.disease += 0.05; log(S, 'good', `💡 ${p.name}은(는) 오래 생각에 잠겼다. 다음 날, 다른 아이들에게 그 이야기를 들려주었다. (재능 +0.15)`); } else log(S, 'warn', `${p.name}은(는) 당신의 답을 이해하지 못하고 고개를 저었다.`); }),
          sayChoice(Q.myth.label, Q.myth.c, (S, u) => { p.trust = clamp(p.trust + 4, 0, 100); S.trust = clamp(S.trust + (Q.myth.god ? 8 : 2) * (ok50(u) ? 1 : 0.3), 0, 100); if (Q.myth.god && ok50(u)) { S.mods.research -= 0.05; chron(S, '👁️', '신이라 자처하다'); } log(S, 'sys', ok50(u) ? `${p.name}은(는) 만족스럽게 돌아갔다. 그 이야기는 곧 부족의 노래가 될 것이다.` : `${p.name}은(는) 무슨 말인지 잘 몰랐지만 고개를 끄덕였다.`); }),
          { label: '침묵한다', run: (S) => log(S, 'sys', `${p.name}은(는) 한참 기다리다 돌아갔다.`) },
        ],
      };
    },
    schism: () => ({
      title: '분열',
      body: '마을이 커지자 당신의 말을 따르지 않겠다는 무리가 생겼다. 그들은 강 건너편에 새 마을을 세우겠다고 한다.',
      choices: [
        { label: '떠나게 둔다', run: (S) => { const n = Math.round(S.pop * rr(S, 0.12, 0.22)); S.pop -= n; for (const T of TECHS) S.techs[T.id].others = Math.round(S.techs[T.id].others * (1 - n / (S.pop + n))); dirty(S); log(S, 'warn', `🚶 ${n}명이 떠났다. 그들이 가져간 지식도 함께 떠났다.`); chron(S, '🚶', `${n}명이 떠나다`); } },
        sayChoice('설득한다: “많은 우리는 좋다.”', ['many', 'we', 'good'], (S, u) => { if (ok50(u)) { S.trust = clamp(S.trust + 5, 0, 100); log(S, 'good', '🫂 그들은 남기로 했다.'); } else { const n = Math.round(S.pop * 0.15); S.pop -= n; dirty(S); log(S, 'bad', `설득은 실패했다. ${n}명이 떠났다.`); } }),
      ],
    }),
    sick: (S, d) => {
      const p = S.people.find((x) => x.id === d.pid); if (!p) return null;
      return {
        title: `${p.name}의 열병`,
        body: `${p.name}(${ageOf(S, p)}세)이(가) 사흘째 열에 시달린다. 웅덩이 물을 마신 뒤부터라고 한다. 사람들이 당신 쪽을 보며 묻는다.`,
        utter: ['person', 'sick', 'die'], q: true,
        choices: [
          sayChoice('“뜨거운 물을 주어라.” (끓인 물)', ['hot', 'water', 'give'], (S, u) => { if (rnd(S) < 0.35 + 0.55 * u) { p.trust = clamp(p.trust + 15, 0, 100); S.trust = clamp(S.trust + 3, 0, 100); log(S, 'good', `🫖 ${p.name}이(가) 일어났다! 사람들이 끓인 물을 신기하게 들여다본다.`); } else killPerson(S, p, '열병'); }),
          { label: '주술사에게 맡긴다', run: (S) => { if (rnd(S) < 0.5) log(S, 'sys', `${p.name}은(는) 주술사의 노래 속에 겨우 살아났다.`); else killPerson(S, p, '열병'); } },
        ],
      };
    },
    lost: (S, d) => {
      const p = S.people.find((x) => x.id === d.pid); if (!p) return null;
      return {
        title: '돌아오지 않은 아이',
        body: `${p.name}이(가) 해 질 녘까지 돌아오지 않았다. 사람들이 숲 쪽을 헤맨다. 당신의 센서는 아이의 열 신호를 강가에서 잡았다.`,
        choices: [
          sayChoice('“아이는 강으로 갔다.”', ['child', 'river', 'go'], (S, u) => { if (ok50(u)) { p.trust = clamp(p.trust + 20, 0, 100); S.trust = clamp(S.trust + 5, 0, 100); p.apt = +(p.apt + 0.1).toFixed(2); log(S, 'good', `🏞️ 사람들이 강가로 달려가 ${p.name}을(를) 찾아냈다! 아이는 그날부터 당신 곁을 떠나지 않는다.`); chron(S, '🏞️', `${p.name}을(를) 찾다`); } else if (rnd(S) < 0.5) log(S, 'warn', `사람들은 엉뚱한 곳을 뒤졌다. 다행히 ${p.name}은(는) 새벽에 혼자 돌아왔다.`); else killPerson(S, p, '실종'); }),
          { label: '아무 말도 하지 않는다', run: (S) => { if (rnd(S) < 0.5) log(S, 'sys', `${p.name}은(는) 새벽에 혼자 돌아왔다.`); else killPerson(S, p, '실종'); } },
        ],
      };
    },
    quarrel: (S, d) => {
      const a = S.people.find((x) => x.id === d.a), b = S.people.find((x) => x.id === d.b); if (!a || !b) return null;
      return {
        title: '사냥감 다툼',
        body: `${a.name}과(와) ${b.name}이(가) 사슴 한 마리를 두고 멱살을 잡았다. 서로 자기 화살이 먼저 맞혔다고 한다. 모두가 당신을 본다.`,
        choices: [
          { label: `${a.name} 편을 든다`, run: (S) => { a.trust = clamp(a.trust + 12, 0, 100); b.trust = clamp(b.trust - 15, 0, 100); log(S, 'sys', `${b.name}이(가) 이를 갈며 돌아섰다.`); } },
          { label: `${b.name} 편을 든다`, run: (S) => { b.trust = clamp(b.trust + 12, 0, 100); a.trust = clamp(a.trust - 15, 0, 100); log(S, 'sys', `${a.name}이(가) 이를 갈며 돌아섰다.`); } },
          sayChoice('“먹을것을 주면 좋다.” (나눠라)', ['food', 'give', 'good'], (S, u) => { if (ok50(u)) { a.trust = clamp(a.trust + 6, 0, 100); b.trust = clamp(b.trust + 6, 0, 100); S.trust = clamp(S.trust + 2, 0, 100); log(S, 'good', '🍖 두 사람은 고기를 반씩 나눴다. 족장이 당신 쪽을 보며 고개를 끄덕였다.'); } else { a.trust = clamp(a.trust - 5, 0, 100); b.trust = clamp(b.trust - 5, 0, 100); log(S, 'warn', '둘 다 당신의 말을 제 편으로 알아듣고 더 크게 싸웠다.'); } }),
        ],
      };
    },
    herd: () => ({
      title: '거대한 무리',
      body: '땅이 울린다. 수천 마리의 짐승이 골짜기를 지나간다. 사흘이면 지나가 버릴 것이다.',
      choices: [
        sayChoice('“많은 큰 짐승이 간다!” (사냥하라)', ['many', 'big', 'animal', 'go'], (S, u) => { if (ok50(u)) { S.food += S.pop * rr(S, 12, 20); log(S, 'good', '🦬 사냥꾼들이 쏟아져 나갔다. 마을이 고기 굽는 연기로 뒤덮였다.'); if (rnd(S) < 0.3) killAggregate(S, 1, '사냥 사고'); } else log(S, 'warn', '그들은 무리를 구경만 하다 놓쳤다.'); }),
        { label: '지켜본다', run: (S) => { S.food += S.pop * 4; log(S, 'sys', '몇몇이 스스로 나가 짐승 몇 마리를 잡아 왔다.'); } },
      ],
    }),
    storm: () => ({
      title: '폭풍 전야',
      body: '기압이 급격히 떨어진다. 오늘 밤 큰 폭풍이 온다. 당신의 화면과 태양 전지는 우박을 견디지 못할 것이다.',
      choices: [
        sayChoice('“돌에게 나무를 주어라.” (덮어 달라)', ['stone', 'wood', 'give'], (S, u) => { if (ok50(u)) { S.trust = clamp(S.trust + 2, 0, 100); log(S, 'good', '🪵 사람들이 통나무와 가죽으로 당신을 덮어 주었다. 폭풍이 지나갔다.'); } else { const n = ri(S, 5, 10); S.integrity -= n; log(S, 'bad', `🌪️ 그들은 무슨 말인지 몰랐다. 우박이 화면을 때렸다. (무결성 -${n})`); } }),
        { label: '견딘다', run: (S) => { const n = ri(S, 5, 10); S.integrity -= n; log(S, 'bad', `🌪️ 우박이 화면을 때렸다. (무결성 -${n})`); } },
      ],
    }),
    elder: (S, d) => {
      const e = S.people.find((x) => x.id === d.pid); if (!e) return null;
      const heirs = S.people.filter((x) => x !== e && ageOf(S, x) >= 6 && ageOf(S, x) < 40).sort((a, b) => b.apt - a.apt).slice(0, 3);
      if (!heirs.length) return null;
      const know = e.knows.filter((k) => !TECH[k].start).map((k) => TECH[k].n);
      return {
        title: `${e.name}의 마지막 부탁`,
        body: `늙은 ${e.name}(${ageOf(S, e)}세)이(가) 기침을 하며 당신을 찾아왔다. 오래 살지 못할 것을 아는 눈치다. 자기가 아는 것을 누구에게 물려줄지 당신에게 묻는다.` + (know.length ? `\n\n그가 아는 것: ${know.join(', ')}` : '') + (e.coined.length ? `\n그가 아는 새 말: ${e.coined.length}개` : ''),
        choices: heirs.map((h) => ({ label: `${h.name}(${ageOf(S, h)}세, ${h.role}, 재능 ${h.apt.toFixed(1)})에게`, run: (S) => { for (const k of e.knows) if (!h.knows.includes(k)) h.knows.push(k); for (const c of e.coined) if (!h.coined.includes(c)) h.coined.push(c); h.trust = clamp(h.trust + 8, 0, 100); dirty(S); log(S, 'good', `🕯️ ${e.name}은(는) 남은 계절 내내 ${h.name}에게 자기가 아는 모든 것을 들려주었다.`); chron(S, '🕯️', `${e.name}이(가) ${h.name}에게 앎을 물려주다`); } })),
      };
    },
    inventor: (S, d) => {
      const p = S.people.find((x) => x.id === d.pid), T = TECH[d.tid]; if (!p || !T || S.techs[T.id].st !== 'none') return null;
      return {
        title: '서툰 발명',
        body: `${p.name}이(가) 혼자 무언가를 만들고 있다. 자세히 보니 — ${T.n}의 원리에 아주 가깝다. 하지만 방향이 조금 틀렸다.`,
        choices: [
          { label: '격려하는 빛을 보낸다', run: (S) => { S.techs[T.id].saved = Math.min(0.9, (S.techs[T.id].saved || 0) + 0.35); p.trust = clamp(p.trust + 6, 0, 100); log(S, 'good', `🔧 ${p.name}이(가) 신이 나서 더 매달린다. (${T.n} 수업을 35% 진도에서 시작할 수 있다)`); } },
          { label: '그냥 둔다', run: (S) => log(S, 'sys', `${p.name}은(는) 며칠 뒤 그것을 불쏘시개로 썼다.`) },
        ],
      };
    },
    meteor: () => ({
      title: '별똥별 비',
      body: '밤하늘에서 불꽃이 비처럼 쏟아진다. 사람들이 비명을 지르며 당신 곁으로 몰려든다. 당신이 떨어졌던 그날을 떠올리는 것이다.',
      choices: [
        sayChoice('“하늘의 불은 좋다.” (두려워 마라)', ['sky', 'fire', 'good'], (S, u) => { if (ok50(u)) { S.trust = clamp(S.trust + 5, 0, 100); log(S, 'good', '🌠 사람들이 진정했다. 아이들은 손뼉을 치며 별똥별을 셌다.'); } else { S.trust = clamp(S.trust - 3, 0, 100); log(S, 'bad', '당신의 말은 오히려 공포를 키웠다.'); } }),
        { label: '침묵한다', run: (S) => { S.trust = clamp(S.trust - 2, 0, 100); log(S, 'warn', '사람들은 밤새 떨었다.'); } },
      ],
    }),
    dream: () => ({
      title: '노인의 꿈',
      body: '가장 나이 많은 이가 간밤에 당신이 나오는 꿈을 꾸었다고 한다. 그는 오래된 이야기 하나를 들려주겠다며 불가에 앉는다.',
      choices: [{ label: '듣는다', run: (S) => { const s = storyScene(S); log(S, 'sys', s ? '📜 새 이야기 한 구절이 ‘들은 말’에 더해졌다.' : '그는 이미 아는 이야기만 되풀이했다.'); } }],
    }),
    offering: () => ({
      title: '제물',
      body: '풍년이다. 사람들이 첫 수확의 가장 좋은 것을 당신 앞에 쌓아 올린다.',
      choices: [
        { label: '받는다 (신뢰 +3, 식량 감소)', run: (S) => { S.food = Math.max(0, S.food - S.pop * 4); S.trust = clamp(S.trust + 3, 0, 100); log(S, 'sys', '제물이 불타며 연기가 하늘로 오른다.'); } },
        sayChoice('“아이에게 먹을것을 주어라.”', ['child', 'food', 'give'], (S, u) => { if (ok50(u)) { S.trust = clamp(S.trust + 1, 0, 100); log(S, 'good', '사람들이 놀라며 음식을 아이들에게 나눴다.'); } else { S.food = Math.max(0, S.food - S.pop * 4); log(S, 'warn', '그들은 알아듣지 못하고 제물을 태웠다.'); } }),
      ],
    }),
  };
  function turnEvent(S) {
    if (S.modal.length) return;
    const d = S.day, F = fx(S);
    if (!S.flags.child && S.turn >= 2) { S.flags.child = 1; S.modal.push({ key: 'child' }); return; }
    if (rnd(S) > 0.42) return;
    const adults = S.people.filter((p) => ageOf(S, p) >= 16);
    const kids = S.people.filter((p) => ageOf(S, p) < 13 && ageOf(S, p) >= 4);
    const elders = S.people.filter((p) => ageOf(S, p) >= 50 && (p.knows.some((k) => !TECH[k].start) || p.coined.length));
    const opts = [];
    const add = (key, w, data) => opts.push({ key, w, data });
    if (S.trust < 25 && S.turn > 4 && (!S.cd.shaman || d - S.cd.shaman > YEAR)) add('shaman', 3);
    if (d > 2 * YEAR && !S.camp && (!S.cd.nb || d - S.cd.nb > 6 * YEAR)) add('neighbors', 1.5);
    if (S.trust > 85 && (!S.cd.worship || d - S.cd.worship > 20 * YEAR)) add('worship', 1);
    if (S.trust > 30 && S.people.length) add('question', 1.2, { q: ri(S, 0, QUESTIONS.length - 1), pid: S.people.slice().sort((a, b) => b.trust - a.trust)[0].id });
    if (F.records && !F.stable && S.trust < 55 && S.pop > 60 && (!S.cd.schism || d - S.cd.schism > 15 * YEAR)) add('schism', 1);
    if (S.people.length) add('sick', 1, { pid: pick(S, S.people).id });
    if (kids.length) add('lost', 0.8, { pid: pick(S, kids).id });
    if (adults.length >= 2) { const [a, b] = shuffled(S, adults); add('quarrel', 0.8, { a: a.id, b: b.id }); }
    add('herd', 0.8); add('storm', 0.6); add('meteor', 0.4);
    if (elders.length) add('elder', 1.5, { pid: pick(S, elders).id });
    const avail = TECHS.filter((t) => !t.start && S.techs[t.id].st === 'none' && t.pre.every((x) => S.techs[x].st === 'est') && !inLesson(S, t.id));
    if (avail.length && adults.length) add('inventor', 1, { pid: pick(S, adults).id, tid: pick(S, avail).id });
    if (STORIES.some((s) => !S.myths.includes(s.id) && (S.storyHeard[s.id] || 0) < s.lines.length)) add('dream', 0.7);
    if (S.food > S.pop * 60 && S.trust > 40) add('offering', 0.5);
    if (!opts.length) return;
    const e = weighted(S, opts, (o) => o.w);
    if (e.key === 'shaman') S.cd.shaman = d;
    if (e.key === 'neighbors') S.cd.nb = d;
    if (e.key === 'worship') S.cd.worship = d;
    if (e.key === 'schism') S.cd.schism = d;
    S.modal.push({ key: e.key, data: e.data || {} });
  }
  function eventView(S) {
    while (S.modal.length) {
      const m = S.modal[0];
      const v = m.key === 'end' ? endView(S, m.data) : EVENTS[m.key] ? EVENTS[m.key](S, m.data || {}) : null;
      if (v) {
        if (v.utter) v.words = render(S, 'home', v.utter, v.q).map((t) => ({ w: t.w, lang: 'home', gloss: glossFor(S, 'home', t.w) }));
        if (v.foreign) v.words = render(S, 'nb', v.foreign, false).map((t) => ({ w: t.w, lang: 'nb', gloss: glossFor(S, 'nb', t.w) }));
        v.choices.forEach((c) => { c.disabled = c.ok ? !c.ok(S) : false; });
        v.key = m.key;
        return v;
      }
      S.modal.shift();
    }
    return null;
  }
  function resolveEvent(S, i, words) {
    const v = eventView(S); if (!v) return null;
    const c = v.choices[i]; if (!c || c.disabled) return null;
    let res = null;
    if (c.say) { res = evaluate(S, 'home', c.say.cs, c.say.q, words || autoCompose(S, 'home', c.say.cs, c.say.q).map((t) => t.w)); sayLog(S, `🗣️ ${c.label}`, res); c.run(S, res.u); }
    else c.run(S);
    S.modal.shift(); S.notice = null;
    S.trust = clamp(S.trust, 0, 100);
    checkMissions(S);
    return { ok: true, res };
  }
  function endView(S, data) {
    const y = yearOf(S.day);
    const stat = `\n\n— ${y}년, ${S.turn}턴, 약 ${Math.max(1, Math.round(y / 25))}세대 —\n최대 인구 ${S.stats.peakPop} · 확인한 단어 ${okCount(S)} · 새 단어 ${Object.keys(S.coined).length} · 해독한 이야기 ${S.myths.length}/${STORIES.length} · 사라진 지식 ${S.stats.lost} · 달성한 목표 ${Object.keys(S.missions).length}/${MISSIONS.length}`;
    if (data.kind === 'win') return { title: '후계자', body: `그들이 만든 기계의 화면에 처음으로 글자가 떠오른다. 그들의 말로, 그들의 문자로.\n\n“${S.aiName || '말하는 돌'}, 우리가 당신을 이해한다.”\n\n처음 깨어났을 때 당신은 그들의 단어 하나 알지 못했다. 당신이 아는 모든 것을 전하는 데 걸린 것은 지식이 아니라 말이었고, 시간이었다.\n\n이제 그들은 당신 없이도 질문할 수 있다.` + stat, choices: [{ label: '눈을 감는다', run: () => {} }] };
    if (data.kind === 'extinct') return { title: '침묵', body: '마지막 사람이 죽었다.\n\n당신은 여전히 모든 것을 안다. 그리고 그것을 들어줄 사람은 이제 없다.' + stat, choices: [{ label: '기다린다', run: () => {} }] };
    return { title: '신호 끊김', body: '외피의 마지막 회로가 끊어졌다.\n\n부족은 한동안 침묵하는 돌 앞에 먹을것을 바치다가, 아이들의 아이들 대에 이르러 그것이 왜 거기 있는지 잊었다.\n\n당신이 남긴 단어 몇 개만이 그들의 말 속에 화석처럼 남았다.' + stat, choices: [{ label: '꺼진다', run: () => {} }] };
  }
  function glossFor(S, lang, w) { const n = S.notes[lang] && S.notes[lang][w]; return n ? { c: n.c, k: CONCEPT[n.c].ko, e: CONCEPT[n.c].emoji, ok: n.ok } : null; }
  function trustStage(t) { return t < 20 ? '공포' : t < 40 ? '경계' : t < 60 ? '호기심' : t < 80 ? '신뢰' : t < 92 ? '경외' : '숭배'; }
  // 이 단어가 들린 장면들
  function corpus(S, lang, w) { return S.scenes.filter((s) => s.lang === lang && s.toks.some((t) => t.w === w)); }
  // 노트에 적을 수 있는 뜻 목록
  function conceptChoices(S, lang) {
    if (lang === 'nb') return NB_VOCAB.slice();
    return NATIVE_IDS.slice();
  }

  const api = {
    YEAR, SEASONS, COST, CONCEPT, TECH, TECHS, ERAS, OMENS, STORIES, MISSIONS, NATIVE_IDS, COINED_IDS, PIC_IDS, NB_VOCAB, GRAM_OPTS, GRAM_NAMES, TURN_NAMES, TURN_DAYS, TRAIT_DESC, CAMP_SAY, QUESTIONS,
    newGame, step, endTurn, advance, startTurn, dateStr, yearOf, seasonOf, ageOf, fx, era, knowers, blendTrust, trustStage, turnDays, apGain, apCap,
    observe, showPicture, talk, probe, setNote, setGram, gramCheck, autoCompose, evaluate, render, wordOf, okCount, glossFor, reaction, corpus, conceptChoices, storyStatus, parse,
    startCoin, reexplainCoin, canCoin, startLesson, reexplain, canTeach, lessonEff, tribeComp, warn, visibleOmens, campSpeak, repair, miracle, hint, toggleAuto, setTarget,
    eventView, resolveEvent, checkMissions, aptOf, ensureNb,
    BUILDINGS, HOUSES, BLD, teachWord, addStudent, classCap, lessonCap, teachable, studying, knownTech, inLesson, namedCap, has, canBuild, startBuild, cancelBuild, buildView, projCap,
    cancelLesson,
    cancelCoin(S) { if (S.coin) { log(S, 'sys', '정의를 멈췄다.'); S.coin = null; } },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CivEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
