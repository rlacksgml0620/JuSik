// 오라클: 석기시대의 AI — 시뮬레이션 엔진 (DOM 없음, 상태는 JSON 직렬화 가능)
(function (root) {
  'use strict';
  const D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.CivData;
  const { NATIVE, COINED, ERAS, TECHS, OMENS } = D;

  // ---------- 상수 ----------
  const YEAR = 360, SEASON = 90;
  const SEASONS = ['봄', '여름', '가을', '겨울'];
  const ENERGY_MAX = 100;
  const COST = { picture: 8, converse: 8, listen: 1, coinStart: 12, coinDay: 2, lessonDay: 2.5, warn: 12, miracle: 30, hint: 15, repair: 10 };
  const LESSON_MULT = 2.2, COIN_MULT = 2.5;
  const MAX_PEOPLE = 16;

  const CONCEPT = {};
  NATIVE.forEach(([id, ko, emoji, freq, pic, conf, season]) => { CONCEPT[id] = { id, ko, emoji, freq, pic: !!pic, conf, season: season || [1, 1, 1, 1], native: true }; });
  COINED.forEach(([id, ko, emoji, parts, days, idea]) => { CONCEPT[id] = { id, ko, emoji, parts, days, idea, native: false }; });
  const NATIVE_IDS = NATIVE.map((x) => x[0]);
  const COINED_IDS = COINED.map((x) => x[0]);
  const TECH = {};
  TECHS.forEach((t) => { TECH[t.id] = t; });
  const VERBS = new Set(['say', 'see', 'eat', 'make', 'give', 'go', 'sleep', 'die', 'wait']);

  // ---------- 난수 (상태에 저장되는 mulberry32) ----------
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
    let r = rnd(S) * tot;
    for (const it of items) { r -= wfn(it); if (r <= 0) return it; }
    return items[items.length - 1];
  }

  // ---------- 언어 생성 ----------
  const CONS = ['p', 't', 'k', 'm', 'n', 's', 'r', 'l', 'h', 'b', 'd', 'g', 'w', 'y', 'sh', 'ts', 'ng', 'z', 'q', 'v'];
  const VOWS = ['a', 'e', 'i', 'o', 'u', 'ae', 'ou', 'ai', 'y'];
  function makeLanguage(S, concepts) {
    const C = shuffled(S, CONS).slice(0, ri(S, 7, 11));
    const V = shuffled(S, VOWS).slice(0, ri(S, 3, 5));
    const coda = shuffled(S, ['n', 'm', 'k', 'r', 'sh', 't', 'l']).slice(0, ri(S, 0, 3));
    const apos = rnd(S) < 0.4;
    const syl = () => {
      let s = (rnd(S) < 0.88 ? pick(S, C) : '') + pick(S, V);
      if (coda.length && rnd(S) < 0.25) s += pick(S, coda);
      return s;
    };
    const used = new Set(), words = {};
    for (const c of concepts) {
      const freq = CONCEPT[c] ? CONCEPT[c].freq || 1 : 1;
      let w, tries = 0;
      do {
        const n = freq >= 3 ? ri(S, 1, 2) : ri(S, 2, 3);
        w = [];
        for (let i = 0; i < n; i++) w.push(syl());
        if (apos && w.length > 1 && rnd(S) < 0.3) w[1] = "'" + w[1];
        tries++;
      } while ((used.has(w.join('')) || w.join('').length < 2) && tries < 50);
      used.add(w.join(''));
      words[c] = w;
    }
    return { C, V, order: pick(S, ['SOV', 'SVO', 'VSO', 'OSV']), words };
  }
  function shuffled(S, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const wstr = (syl) => syl.join('');
  function makeName(S) {
    const L = S.lang;
    const s = () => pick(S, L.C) + pick(S, L.V);
    const n = (rnd(S) < 0.5 ? s() + s() : s() + s() + (rnd(S) < 0.4 ? s() : ''));
    return n.replace(/'/g, '').charAt(0).toUpperCase() + n.replace(/'/g, '').slice(1);
  }

  // ---------- 새 게임 ----------
  function newGame(seed) {
    seed = (seed == null ? Math.floor(Math.random() * 2 ** 31) : seed) >>> 0;
    const S = {
      v: 1, seed, rng: seed, day: 0,
      lang: null, nlang: null,
      lex: {}, coined: {}, grammar: 0,
      pop: 0, food: 400, crop: 0, harvest: 0, agriDay: null,
      labor: { gather: 0.55, hunt: 0.35, farm: 0, craft: 0.1, study: 0 },
      target: { gather: 0.55, hunt: 0.35, farm: 0, craft: 0.1, study: 0 },
      trust: 12, energy: 60, integrity: 100,
      techs: {}, people: [], nextPid: 1,
      lesson: null, coin: null,
      forecast: [], genYear: -1, harsh: null, drought: null, plague: null,
      mods: { research: 0, disease: 0 },
      listen: false, auto: { warn: false, repair: false }, utterGap: 1, lastUtter: -99,
      research: { target: null, pts: 0 },
      cd: {},
      flags: {},
      log: [], chron: [], modal: [], notice: null, over: null,
      stats: { births: 0, deaths: 0, starved: 0, lost: 0, misheard: 0, lessons: 0, fails: 0, prophecies: 0, peopleEver: 0, peakPop: 0 },
    };
    S.lang = makeLanguage(S, NATIVE_IDS);
    for (const c of NATIVE_IDS) S.lex[c] = { g: null, conf: 0, contra: 0 };
    for (const t of TECHS) S.techs[t.id] = { st: t.start ? 'est' : 'none', others: t.start ? 10 : 0, acc: 0, prog: 0, pprog: 0, comp: 0, fails: 0, saved: 0, wasLost: false };
    // 부족민
    const mk = (role, age, sex, apt) => addPerson(S, { role, age, sex, apt });
    mk('족장', 34, 'm', rr(S, 0.8, 1.2));
    mk('주술사', 51, 'f', rr(S, 0.9, 1.3));
    mk('사냥꾼', 24, 'm', rr(S, 0.6, 1.2));
    mk('채집가', 28, 'f', rr(S, 0.6, 1.2));
    mk('젊은이', 16, 'm', rr(S, 0.7, 1.3));
    mk('어머니', 22, 'f', rr(S, 0.7, 1.1));
    mk('아이', 9, 'f', rr(S, 0.8, 1.4));
    mk('아이', 6, 'm', rr(S, 0.8, 1.4));
    S.pop = 27;
    for (const t of TECHS) if (t.start) S.people.forEach((p) => { if (ageOf(S, p) >= 14) p.knows.push(t.id); });
    S.people.forEach((p) => { p.trust = p.role === '주술사' ? 4 : ri(S, 6, 22); });
    ensureForecast(S);
    S.modal.push({ key: 'intro' });
    return S;
  }

  function addPerson(S, { role, age, sex, apt, tag }) {
    const p = {
      id: S.nextPid++, name: makeName(S), sex: sex || (rnd(S) < 0.5 ? 'f' : 'm'),
      born: S.day - Math.round(age * YEAR + rr(S, 0, YEAR - 1)), apt: +(apt || rr(S, 0.6, 1.3)).toFixed(2),
      trust: ri(S, 10, 40), role, coined: [], knows: [], tag: tag || null,
    };
    S.people.push(p);
    S.stats.peopleEver++;
    return p;
  }
  const ageOf = (S, p) => Math.floor((S.day - p.born) / YEAR);
  const person = (S, id) => S.people.find((p) => p.id === id);

  // ---------- 시간 ----------
  const yearOf = (d) => Math.floor(d / YEAR) + 1;
  const seasonOf = (d) => Math.floor((d % YEAR) / SEASON);
  const dateStr = (d) => `${yearOf(d)}년 ${SEASONS[seasonOf(d)]} ${(d % SEASON) + 1}일`;

  // ---------- 로그 ----------
  function log(S, t, text, extra) {
    S.log.push(Object.assign({ d: S.day, t, text }, extra || {}));
    if (S.log.length > 400) S.log.splice(0, S.log.length - 400);
  }
  function chron(S, icon, text) { S.chron.push({ d: S.day, icon, text }); }
  function notice(S, msg) { if (!S.notice) S.notice = msg; }

  // ---------- 언어 이해 ----------
  const word = (S, c) => (CONCEPT[c].native ? wstr(S.lang.words[c]) : (S.coined[c] ? S.coined[c].word : null));
  // 부족이 실제로 알아듣는 정도 (숨겨진 진실)
  function realComp(S, c, p) {
    if (CONCEPT[c].native) {
      const L = S.lex[c];
      return L.g && L.g === wstr(S.lang.words[c]) ? L.conf : 0;
    }
    const k = S.coined[c];
    if (!k) return 0;
    if (p && p.coined.includes(c)) return 1;
    return k.share;
  }
  // 당신(AI)이 안다고 '믿는' 정도 — 화면에 보이는 값
  function seenComp(S, c, p) {
    if (CONCEPT[c].native) return S.lex[c].g ? S.lex[c].conf : 0;
    return realComp(S, c, p);
  }
  const gramF = (S) => 0.55 + 0.45 * S.grammar;
  const misheard = (S, c) => CONCEPT[c].native && S.lex[c].g && S.lex[c].g !== wstr(S.lang.words[c]);

  // 단어 하나를 당신이 어떻게 해석하는지
  function glossWord(S, w) {
    for (const c of COINED_IDS) if (S.coined[c] && S.coined[c].word === w) return { k: CONCEPT[c].ko, conf: 1 };
    let best = null;
    for (const c of NATIVE_IDS) { const L = S.lex[c]; if (L.g === w && (!best || L.conf > best.conf)) best = { k: CONCEPT[c].ko, conf: L.conf }; }
    return best || { k: null, conf: 0 };
  }
  function orderWords(S, cs) {
    const o = S.lang.order;
    if (o === 'SOV' || o === 'OSV') return cs;
    const verbs = cs.filter((c) => VERBS.has(c)), rest = cs.filter((c) => !VERBS.has(c));
    if (!verbs.length) return cs;
    if (o === 'VSO') return verbs.concat(rest);
    return rest.slice(0, 1).concat(verbs, rest.slice(1)); // SVO
  }
  // 부족의 말 → 단어 + 당신의 해석
  function utter(S, cs) {
    return orderWords(S, cs).map((c) => {
      const w = word(S, c) || '…';
      const g = glossWord(S, w);
      return { w, k: g.k, conf: g.conf };
    });
  }
  // 당신의 말 → 부족이 실제 이해한 것
  function speak(S, cs, p) {
    return orderWords(S, cs).map((c) => {
      const w = word(S, c);
      const rc = realComp(S, c, p) * gramF(S);
      const ok = rc >= 0.3 || (w && rnd(S) < rc);
      let heard;
      if (!w) heard = '(말이 없음)';
      else if (ok) heard = CONCEPT[c].ko;
      else if (misheard(S, c)) { const wrong = NATIVE_IDS.find((d) => wstr(S.lang.words[d]) === S.lex[c].g); heard = wrong ? CONCEPT[wrong].ko : '???'; }
      else heard = '???';
      return { w: w || `[${CONCEPT[c].ko}]`, k: CONCEPT[c].ko, heard, ok: ok && !!w };
    });
  }
  function nativeWord(S, c) { return wstr(S.lang.words[c]); }

  // ---------- 효과 집계 ----------
  function knowers(S, tid) {
    const t = S.techs[tid];
    let n = t.others;
    for (const p of S.people) if (p.knows.includes(tid)) n++;
    return n;
  }
  let FXC = null; // 하루 동안 효과 캐시
  function fx(S) {
    if (FXC && FXC.S === S && FXC.day === S.day) return FXC.f;
    const f = { gather: 0, hunt: 0, farm: 0, farmCap: 1, cap: 1, spoil: 1, health: 0, disease: S.mods.disease, birth: 0, teach: 0, adopt: 0, retain: 0, research: S.mods.research, energy: 0, winter: 0, drought: 0 };
    for (const t of TECHS) {
      const st = S.techs[t.id];
      if (st.st !== 'est') continue;
      const k = knowers(S, t.id);
      if (k < 1) continue;
      const frac = clamp(k / Math.max(1, t.share * S.pop), 0.15, 1);
      for (const [key, v] of Object.entries(t.eff)) {
        if (key === 'farmCap' || key === 'cap') f[key] *= 1 + v * frac;
        else if (key === 'spoil') f.spoil *= 1 - v * frac;
        else if (typeof f[key] === 'number') f[key] += v * frac;
        else f[key] = true;
      }
    }
    f.health = clamp(f.health, 0, 0.85);
    f.disease = clamp(f.disease, -0.5, 0.95);
    f.retain = clamp(f.retain, 0, 0.9);
    FXC = { S, day: S.day, f };
    return f;
  }
  function era(S) {
    let e = 0;
    for (const t of TECHS) if (S.techs[t.id].st === 'est' && knowers(S, t.id) >= 1) e = Math.max(e, t.e);
    return e;
  }
  const blendTrust = (S) => {
    const chief = S.people.find((p) => p.role === '족장');
    return chief ? S.trust * 0.6 + chief.trust * 0.4 : S.trust;
  };

  // ---------- 하루 진행 ----------
  function step(S) {
    if (S.over || S.modal.length) return;
    FXC = null;
    const F = fx(S);
    const s = seasonOf(S.day);
    if (S.day % YEAR === 0) yearly(S);
    if (S.day % SEASON === 0) seasonStart(S, s);
    ensureForecast(S);
    energyTick(S, F, s);
    laborTick(S);
    foodTick(S, F, s);
    popTick(S, F, s);
    listenTick(S, s);
    lessonTick(S, F);
    coinTick(S, F);
    techTick(S, F);
    researchTick(S, F);
    autoTick(S, F);
    omenTick(S, F);
    randomEvents(S, F);
    ambient(S, s);
    // 종료 조건
    if (S.pop <= 0 && !S.over) { S.pop = 0; S.over = { win: false, key: 'extinct' }; S.modal.push({ key: 'end', data: { kind: 'extinct' } }); }
    else if (S.integrity <= 0 && !S.over) { S.integrity = 0; S.over = { win: false, key: 'dead' }; S.modal.push({ key: 'end', data: { kind: 'dead' } }); }
    S.stats.peakPop = Math.max(S.stats.peakPop, S.pop);
    S.day++;
  }

  function yearly(S) {
    // 어른 부족민 보충
    const adults = S.people.filter((p) => ageOf(S, p) >= 16);
    if (adults.length < 6 && S.people.length < MAX_PEOPLE && S.pop > S.people.length + 3) {
      const p = addPerson(S, { role: pick(S, ['사냥꾼', '채집가', '장인']), age: ri(S, 16, 28) });
      if (S.techs.knap.st === 'est') p.knows.push('knap');
      log(S, 'sys', `👤 ${p.name}이(가) 당신 곁을 자주 찾아오기 시작했다.`);
    }
    // 성장한 아이들의 역할
    for (const p of S.people) {
      if (p.role === '아이' && ageOf(S, p) >= 14) {
        p.role = p.knows.some((k) => !TECH[k].start) ? (TECH.writing && p.knows.includes('writing') ? '학자' : '장인') : pick(S, ['사냥꾼', '채집가', '장인']);
        if (p.tag === 'prodigy') p.role = '현자';
        log(S, 'good', `🌱 ${p.name}이(가) 어른이 되었다 (${p.role}). ${p.coined.length ? `당신이 가르친 말 ${p.coined.length}개를 기억한다.` : ''}`);
        if (!p.knows.includes('knap')) p.knows.push('knap');
      }
    }
  }

  function seasonStart(S, s) {
    if (s === 2 && S.crop > 0) { S.harvest = S.crop; S.crop = 0; }
    if (s === 0 && S.agriDay != null) log(S, 'sys', '🌱 씨 뿌릴 때가 왔다.');
  }

  function energyTick(S, F, s) {
    const sunF = [1.0, 1.25, 0.9, 0.55][s];
    const cloudy = rnd(S) < 0.15 ? 0.45 : 1;
    let gain = 2.6 * sunF * cloudy * (1 + F.energy) * (S.integrity < 30 ? 0.6 : 1);
    S.energy = Math.min(ENERGY_MAX, S.energy + gain);
    if (S.listen) { if (S.energy >= COST.listen) S.energy -= COST.listen; else S.listen = false; }
    S.integrity -= 0.0006 * (1 + S.day / YEAR / 150);
  }

  function laborTick(S) {
    const keys = ['gather', 'hunt', 'farm', 'craft', 'study'];
    const F = fx(S);
    if (!F.farmUnlock) S.target.farm = 0;
    if (!F.unlockStudy) S.target.study = 0;
    norm(S.target);
    const rate = 0.003 + 0.03 * Math.pow(blendTrust(S) / 100, 1.5);
    for (const k of keys) S.labor[k] += (S.target[k] - S.labor[k]) * rate;
    // 굶주리면 당신의 조언과 상관없이 먹을것을 찾아 나선다
    if (S.food < S.pop * 3) {
      for (const k of ['craft', 'study']) { const d = S.labor[k] * 0.02; S.labor[k] -= d; S.labor.gather += d * 0.6; S.labor.hunt += d * 0.4; }
    }
    norm(S.labor);
  }
  function norm(o) {
    let t = 0; for (const k in o) t += Math.max(0, o[k]);
    if (t <= 0) { o.gather = 1; return; }
    for (const k in o) o[k] = Math.max(0, o[k]) / t;
  }

  function foodTick(S, F, s) {
    const W = S.pop * 0.55;
    const L = S.labor;
    const land = Math.sqrt(F.cap);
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
      const expand = Math.min(5, 1 + (S.day - (S.agriDay || S.day)) / YEAR / 30);
      S.crop += sat(W * L.farm * 6.5 * (1 + F.farm) * dry, 160 * F.farmCap * F.cap * expand * dry);
    }
    if (S.harvest > 0 && s === 2) { const h2 = Math.min(S.harvest, S.harvest / Math.max(1, 30 - (S.day % SEASON))); S.harvest -= h2; prod += h2; }
    S.lastProd = prod;
    S.food += prod - S.pop;
    S.food -= Math.max(0, S.food) * 0.008 * F.spoil * (s === 3 ? 0.35 : 1);
    S.lastNeed = S.pop;
    S.food = Math.min(S.food, S.pop * 400 + 500); // 곡식 창고의 한계
    if (S.food < 0) {
      const deficit = -S.food;
      S.food = 0;
      const die = sround(S, deficit * 0.006);
      if (die > 0) { killAggregate(S, die, '굶주림'); S.stats.starved += die; }
      S.trust = Math.max(0, S.trust - 0.08);
      if (!S.cd.famineLog || S.day - S.cd.famineLog > 30) { S.cd.famineLog = S.day; log(S, 'bad', '🍂 굶주림이 시작되었다. 사람들이 당신을 원망하는 눈으로 본다.'); notice(S, '굶주림'); }
    }
  }

  function popTick(S, F, s) {
    const nour = clamp(S.food / Math.max(1, S.pop * 20), 0, 1);
    const birthY = 0.048 * (0.25 + 0.75 * nour) * (1 + 0.45 * F.birth);
    let deathY = 0.034 * (1 - 0.6 * F.health) + (s === 3 ? 0.03 * clamp(1 - F.winter, 0, 1) : 0);
    if (S.plague && S.day < S.plague.until) deathY += S.plague.rate * YEAR;
    const births = sround(S, S.pop * birthY / YEAR);
    if (births > 0) {
      S.pop += births; S.stats.births += births;
      for (let i = 0; i < births; i++) if (S.people.length < MAX_PEOPLE - 2 && rnd(S) < (S.people.length < 10 ? 0.25 : 0.07)) {
        const p = addPerson(S, { role: '아이', age: 0 });
        p.trust = clamp(S.trust + ri(S, -5, 15), 0, 100);
        log(S, 'sys', `👶 ${p.name}이(가) 태어났다. 이 아이는 처음부터 당신의 목소리를 들으며 자랄 것이다.`);
      }
    }
    const nonN = Math.max(0, S.pop - S.people.length);
    const d = sround(S, nonN * deathY / YEAR);
    if (d > 0) killAggregate(S, d, null);
    // 부족민 개인
    for (const p of S.people.slice()) {
      const a = ageOf(S, p);
      let q = a < 5 ? 0.04 : a < 15 ? 0.01 : a < 40 ? 0.015 : a < 55 ? 0.04 : a < 70 ? 0.1 : 0.22;
      q *= 1 - F.health;
      if (s === 3) q += 0.015 * clamp(1 - F.winter, 0, 1);
      if (S.plague && S.day < S.plague.until) q += S.plague.rate * YEAR * (a > 50 || a < 5 ? 1.5 : 1);
      if (S.food <= 0) q += 0.3;
      if (rnd(S) < q / YEAR) killPerson(S, p, S.plague && S.day < S.plague.until ? '역병' : S.food <= 0 ? '굶주림' : a > 50 ? '노환' : '병');
    }
  }

  function killAggregate(S, n, cause) {
    const nonN = Math.max(0, S.pop - S.people.length);
    n = Math.min(n, nonN);
    if (n <= 0) {
      if (cause && S.people.length) killPerson(S, pick(S, S.people), cause);
      return;
    }
    const retain = fx(S).retain;
    for (const t of TECHS) {
      const st = S.techs[t.id];
      if (st.others <= 0) continue;
      let lose = 0;
      for (let i = 0; i < n; i++) if (rnd(S) < (st.others / nonN) * (1 - retain)) lose++;
      st.others = Math.max(0, st.others - lose);
    }
    S.pop -= n; S.stats.deaths += n;
  }

  function killPerson(S, p, cause) {
    const idx = S.people.indexOf(p);
    if (idx < 0) return;
    S.people.splice(idx, 1);
    S.pop = Math.max(0, S.pop - 1); S.stats.deaths++;
    const age = ageOf(S, p);
    const unique = p.knows.filter((k) => !TECH[k].start && knowers(S, k) === 0);
    log(S, 'bad', `🕯️ ${p.name}(${age}세, ${p.role})이(가) ${cause}(으)로 죽었다.` + (unique.length ? ` 그가 홀로 알던 지식: ${unique.map((k) => TECH[k].n).join(', ')}` : ''));
    if (unique.length || p.role === '족장' || (S.lesson && S.lesson.pid === p.id)) notice(S, `${p.name} 사망`);
    if (S.lesson && S.lesson.pid === p.id) {
      const t = S.techs[S.lesson.tid];
      if (fx(S).records) { t.saved = S.lesson.prog * 0.5; log(S, 'warn', `📜 수업 기록이 남아 있어 ${TECH[S.lesson.tid].n} 진도의 절반은 보존되었다.`); }
      else log(S, 'bad', `📉 ${TECH[S.lesson.tid].n} 수업이 그의 죽음과 함께 사라졌다.`);
      S.lesson = null;
    }
    if (S.coin && S.coin.pid === p.id) { log(S, 'bad', `📉 '${CONCEPT[S.coin.cid].ko}'를 정의하던 대화가 끊겼다.`); S.coin = null; }
    if (p.role === '족장') {
      const cands = S.people.filter((x) => ageOf(S, x) >= 18);
      if (cands.length) {
        const n = cands.sort((a, b) => (ageOf(S, b) + b.trust * 0.3) - (ageOf(S, a) + a.trust * 0.3))[0];
        n.role = '족장';
        log(S, n.trust >= 40 ? 'good' : 'warn', `👑 ${n.name}이(가) 새 족장이 되었다. ` + (n.trust >= 40 ? '그는 당신의 말을 따르려 한다.' : '그는 당신을 미심쩍어한다. 조언이 잘 먹히지 않을 것이다.'));
        chron(S, '👑', `${n.name}, 족장이 되다`);
      }
    }
  }

  // ---------- 듣기 (그들의 말 배우기) ----------
  function listenTick(S, s) {
    const k = sround(S, (1 + Math.min(4, S.pop / 40)) * (S.listen ? 2.2 : 1));
    for (let i = 0; i < k; i++) {
      const c = weighted(S, NATIVE_IDS, (id) => {
        let w = CONCEPT[id].freq * CONCEPT[id].season[s];
        if (S.food < S.pop * 5 && (id === 'food' || id === 'eat' || id === 'die' || id === 'bad')) w *= 2.5;
        if (S.plague && S.day < S.plague.until && (id === 'sick' || id === 'die')) w *= 4;
        return w;
      });
      hear(S, c, 0.016);
    }
    S.grammar = Math.min(1, S.grammar + 0.00015 * (k / 4) * (1 - S.grammar));
  }
  function hear(S, c, rate) {
    const L = S.lex[c], w = nativeWord(S, c);
    if (!L.g) { if (rnd(S) < 0.5) { L.g = w; L.conf = 0.06; } }
    else if (L.g === w) L.conf += (1 - L.conf) * rate;
    else contradiction(S, c);
    // 그 단어가 쓰인 맥락이 당신의 짐작과 다르면 모순이 쌓인다
    for (const d of NATIVE_IDS) if (d !== c && S.lex[d].g === w) contradiction(S, d);
  }
  function contradiction(S, c) {
    const L = S.lex[c];
    L.contra++;
    if (L.contra >= 3) {
      const wrongW = L.g, right = nativeWord(S, c);
      const wrongC = NATIVE_IDS.find((d) => nativeWord(S, d) === wrongW);
      log(S, 'warn', `🔍 착각 발견: “${wrongW}”는 '${CONCEPT[c].ko}'가 아니었다${wrongC ? ` — '${CONCEPT[wrongC].ko}'였다` : ''}. '${CONCEPT[c].ko}'는 “${right}”인 것 같다.`);
      L.g = right; L.conf = 0.2; L.contra = 0;
      notice(S, '착각 발견');
    }
  }

  // ---------- 행동 ----------
  function fail(msg) { return { ok: false, msg }; }
  function spend(S, n) { if (S.energy < n) return false; S.energy -= n; return true; }

  function showPicture(S, c) {
    const C = CONCEPT[c];
    if (!C || !C.native || !C.pic) return fail('그림으로 보여줄 수 없는 개념이다.');
    if (!spend(S, COST.picture)) return fail('에너지가 부족하다.');
    const L = S.lex[c];
    const right = nativeWord(S, c);
    const bored = L.pic != null && S.day - L.pic < 10;
    L.pic = S.day;
    const misP = L.g === right ? 0.03 : L.conf < 0.3 ? 0.2 : 0.08;
    let said;
    if (rnd(S) < misP && C.conf.length) {
      const d = pick(S, C.conf);
      said = nativeWord(S, d);
      if (L.g !== right || L.conf < 0.5) { L.g = said; L.conf = Math.max(L.conf, 0.3) + 0.1; S.stats.misheard++; }
    } else if (L.g && L.g !== right) {
      // 전에는 다른 말을 했는데? — 모순이 쌓인다
      said = right;
      contradiction(S, c);
    } else {
      said = right;
      if (!L.g) { L.g = right; L.conf = 0.1; }
      L.conf += (1 - L.conf) * (bored ? 0.06 : 0.22);
      for (const d of NATIVE_IDS) if (d !== c && S.lex[d].g === right) contradiction(S, d);
    }
    if (S.trust < 50) S.trust += 0.4;
    const who = pick(S, S.people);
    log(S, 'tribe', `🖼️ 화면에 ${C.emoji}을(를) 띄웠다. ${who ? who.name : '누군가'}이(가) 손가락으로 가리키며 외친다:`, { words: [{ w: said, k: CONCEPT[c].ko + '…?', conf: 0.5 }], note: (L.g === said ? `당신은 “${said}” = '${C.ko}'(으)로 기억한다.` : `…전에는 “${L.g}”라고 하지 않았나? 무언가 어긋난다 (모순 ${L.contra}/3).`) + (bored ? ' (같은 그림을 또 보여주자 다들 시큰둥하다 — 며칠 쉬었다 보여주자)' : '') });
    return { ok: true };
  }

  function converse(S, pid) {
    const p = person(S, pid);
    if (!p) return fail('그 사람은 이제 없다.');
    if (!spend(S, COST.converse)) return fail('에너지가 부족하다.');
    const pool = NATIVE_IDS.filter((c) => !CONCEPT[c].pic);
    const heardCs = [];
    for (let i = 0; i < 4; i++) { const c = weighted(S, pool, (id) => CONCEPT[id].freq); heardCs.push(c); hear(S, c, 0.06); }
    S.grammar = Math.min(1, S.grammar + 0.004 * (1 - S.grammar));
    p.trust = clamp(p.trust + ri(S, 2, 6), 0, 100);
    S.trust = clamp(S.trust + 0.5, 0, 100);
    const taught = [];
    for (const c of COINED_IDS) if (S.coined[c] && !p.coined.includes(c) && rnd(S) < 0.35) { p.coined.push(c); taught.push(CONCEPT[c].ko); S.coined[c].share = Math.min(1, S.coined[c].share + 0.004); }
    const line = utter(S, heardCs.slice(0, 3));
    log(S, 'tribe', `💬 ${p.name}와(과) 대화했다. 그가 말한다:`, { words: line, note: taught.length ? `${p.name}이(가) 새 말을 익혔다: ${taught.join(', ')}` : null });
    return { ok: true };
  }

  function canCoin(S, c) {
    const C = CONCEPT[c];
    if (!C || C.native) return fail('정의할 수 없는 개념.');
    if (S.coined[c]) return fail('이미 단어가 있다.');
    const weak = C.parts.filter((x) => seenComp(S, x) < 0.35);
    if (weak.length) return fail(`먼저 알아야 할 말: ${weak.map((x) => CONCEPT[x].ko).join(', ')}`);
    return { ok: true };
  }
  function startCoin(S, c, pid) {
    const chk = canCoin(S, c); if (!chk.ok) return chk;
    if (S.coin) return fail('이미 다른 개념을 정의하고 있다.');
    if (S.trust < 30) return fail('그들은 아직 당신 곁에 오래 머물지 않는다 (신뢰 30 필요).');
    const p = person(S, pid); if (!p) return fail('대화 상대를 고르세요.');
    if (!spend(S, COST.coinStart)) return fail('에너지가 부족하다.');
    S.coin = { cid: c, pid, prog: 0, stall: 0 };
    log(S, 'ai', `🧩 ${p.name}에게 '${CONCEPT[c].ko}'라는 생각을 설명하기 시작했다: “${CONCEPT[c].idea}”`, { words: speak(S, CONCEPT[c].parts, p).map((x) => ({ w: x.w, k: x.heard, conf: x.ok ? 1 : 0 })), note: '그들이 알아들은 것' });
    return { ok: true };
  }
  function coinTick(S, F) {
    if (!S.coin) return;
    const K = S.coin, C = CONCEPT[K.cid], p = person(S, K.pid);
    if (!p) { S.coin = null; return; }
    if (S.energy < COST.coinDay) { K.why = '에너지 부족 — 충전을 기다리는 중'; return; }
    S.energy -= COST.coinDay;
    const comps = C.parts.map((x) => realComp(S, x, p) * gramF(S));
    if (Math.min(...comps) < 0.18) {
      K.stall++; K.why = '이해하지 못하고 있다';
      const bad = C.parts.filter((x) => misheard(S, x));
      if (bad.length && rnd(S) < 0.06) revealMishear(S, pick(S, bad), p);
      else if (K.stall % 20 === 1) log(S, 'warn', `🤷 ${p.name}이(가) '${C.ko}' 설명을 알아듣지 못한다. 고개를 갸웃거린다.`);
      return;
    }
    K.why = null;
    const avg = comps.reduce((a, b) => a + b, 0) / comps.length;
    K.prog += (1 / (C.days * COIN_MULT)) * avg * aptOf(S, p) * (0.4 + 0.6 * blendTrust(S) / 100) * (1 + F.teach);
    if (K.prog >= 1) {
      const parts = C.parts.slice(0, C.parts.length > 3 ? 3 : C.parts.length);
      const syl = parts.map((x) => (CONCEPT[x].native ? S.lang.words[x][0] : S.coined[x].word.slice(0, 2)).replace(/'/g, ''));
      let w = syl.join('');
      if (Object.values(S.coined).some((k) => k.word === w)) w += pick(S, S.lang.V);
      S.coined[K.cid] = { word: w, share: 0.04, day: S.day };
      p.coined.push(K.cid);
      for (const q of S.people) if (q !== p && rnd(S) < 0.25) q.coined.push(K.cid);
      log(S, 'good', `✨ 새 단어가 태어났다: “${w}” = '${C.ko}' (${parts.map((x) => CONCEPT[x].ko).join('+')}). 이 말은 처음에는 ${p.name}만 안다.`);
      chron(S, '✨', `새 단어 “${w}”(${C.ko})`);
      notice(S, `'${C.ko}' 정의 완료`);
      S.coin = null;
    }
  }
  function revealMishear(S, c, p) {
    const L = S.lex[c];
    const wrongC = NATIVE_IDS.find((d) => nativeWord(S, d) === L.g);
    log(S, 'warn', `😵 ${p.name}에게 '${CONCEPT[c].ko}'라고 말했는데 그는 ${wrongC ? `'${CONCEPT[wrongC].ko}'` : '엉뚱한 것'}을(를) 가리켰다. “${L.g}”는 '${CONCEPT[c].ko}'가 아니었다! 진짜 단어는 “${nativeWord(S, c)}”.`);
    L.g = nativeWord(S, c); L.conf = 0.25; L.contra = 0;
    notice(S, '착각 발견');
  }
  const aptOf = (S, p) => { const a = ageOf(S, p); return p.apt * (a < 13 ? 1.5 : a > 45 ? 0.7 : 1); };

  // 기술 수업
  function techStatus(S, tid) {
    const T = TECH[tid], st = S.techs[tid];
    const preOk = T.pre.every((x) => S.techs[x].st === 'est');
    return { preOk, st: st.st };
  }
  function canTeach(S, tid) {
    const T = TECH[tid], st = S.techs[tid];
    if (!T || T.start) return fail('가르칠 필요가 없다.');
    if (st.st === 'est' || st.st === 'prac' || st.st === 'dormant') return fail('이미 알고 있다.');
    const miss = T.pre.filter((x) => S.techs[x].st !== 'est');
    if (miss.length) return fail(`선행 지식: ${miss.map((x) => TECH[x].n).join(', ')}`);
    if (T.mp && S.pop < T.mp) return fail(`인구 ${T.mp}명 필요 — 이 일에 매달릴 전문가를 먹여 살릴 사람이 부족하다`);
    return { ok: true };
  }
  function startLesson(S, tid, pid) {
    const chk = canTeach(S, tid); if (!chk.ok) return chk;
    if (S.lesson) return fail('이미 수업 중이다. 한 번에 하나만 가르칠 수 있다.');
    if (S.trust < 25) return fail('부족이 아직 당신을 두려워한다 (신뢰 25 필요).');
    const p = person(S, pid); if (!p) return fail('학생을 고르세요.');
    if (ageOf(S, p) < 6) return fail('너무 어리다 (6세 이상).');
    const T = TECH[tid], st = S.techs[tid];
    S.lesson = { tid, pid, prog: st.saved || 0, stall: 0, why: null };
    st.saved = 0;
    log(S, 'ai', `📚 ${p.name}에게 ${T.n}을(를) 가르치기 시작했다.`, { words: speak(S, T.c, p).map((x) => ({ w: x.w, k: x.heard, conf: x.ok ? 1 : 0 })), note: '그가 알아들은 것' });
    return { ok: true };
  }
  // 부족 전체가 이 기술에 필요한 말을 얼마나 공유하는가 (실습 성공·확산 속도)
  function tribeComp(S, tid) {
    const T = TECH[tid];
    if (!T.c.length) return 1;
    return T.c.reduce((a, c) => a + Math.max(T.demo, realComp(S, c, null) * gramF(S)), 0) / T.c.length;
  }
  function lessonEff(S, tid, p) {
    const T = TECH[tid];
    return T.c.map((c) => Math.max(realComp(S, c, p) * gramF(S), T.demo));
  }
  function lessonTick(S, F) {
    if (!S.lesson) return;
    const L = S.lesson, T = TECH[L.tid], p = person(S, L.pid);
    if (!p) { S.lesson = null; return; }
    if (S.energy < COST.lessonDay) { L.why = '에너지 부족 — 충전을 기다리는 중'; return; }
    S.energy -= COST.lessonDay;
    const eff = lessonEff(S, L.tid, p);
    if (Math.min(...eff) < 0.22) {
      L.stall++;
      const weakest = T.c[eff.indexOf(Math.min(...eff))];
      L.why = `'${CONCEPT[weakest].ko}'을(를) 이해하지 못한다`;
      const bad = T.c.filter((x) => misheard(S, x));
      if (bad.length && rnd(S) < 0.06) revealMishear(S, pick(S, bad), p);
      else if (L.stall % 25 === 1) log(S, 'warn', `🤷 ${p.name}이(가) 수업 중 '${CONCEPT[weakest].ko}' 부분에서 막혀 있다.`);
      return;
    }
    L.why = null;
    const avg = eff.reduce((a, b) => a + b, 0) / eff.length;
    const days = T.days * LESSON_MULT * (S.techs[L.tid].wasLost ? 0.6 : 1);
    L.prog += (1 / days) * avg * aptOf(S, p) * (0.4 + 0.6 * (blendTrust(S) * 0.5 + p.trust * 0.5) / 100) * (1 + F.teach);
    if (L.prog >= 1) {
      const st = S.techs[L.tid];
      p.knows.push(L.tid);
      st.st = 'prac'; st.pprog = 0; st.comp = avg; st.pid = p.id;
      p.trust = clamp(p.trust + 5, 0, 100);
      S.stats.lessons++;
      log(S, 'good', `🎓 ${p.name}이(가) ${T.n}의 원리를 깨우쳤다. 이제 직접 해봐야 한다 (실습 약 ${Math.round(T.prac / 30)}개월).`);
      notice(S, `${T.n} 수업 완료`);
      S.lesson = null;
    }
  }

  function techTick(S, F) {
    for (const T of TECHS) {
      const st = S.techs[T.id];
      if (st.st === 'prac') {
        const holders = S.people.filter((p) => p.knows.includes(T.id));
        if (!holders.length && st.others < 1) {
          st.st = st.wasLost ? 'lost' : 'none';
          log(S, 'bad', `💀 ${T.n}을(를) 실습하던 사람이 모두 죽었다. 처음부터 다시 가르쳐야 한다.`);
          notice(S, `${T.n} 실습 중단`); continue;
        }
        const adult = holders.find((p) => ageOf(S, p) >= 14) || (st.others >= 1 ? {} : null);
        if (!adult) { st.why = '아이가 자랄 때까지 기다리는 중'; continue; }
        st.why = null;
        st.pprog += (1 / T.prac) * (1 + S.labor.craft * 1.5);
        if (st.pprog >= 1) {
          const p = clamp(0.3 + 0.25 * st.comp + 0.3 * tribeComp(S, T.id) + 0.12 * st.fails + S.labor.craft * 0.4, 0.15, 0.95);
          if (rnd(S) < p) {
            st.st = 'est'; st.others = Math.max(st.others, 1 + Math.round(S.pop * 0.02)); st.acc = 0;
            S.trust = clamp(S.trust + 4, 0, 100);
            if (T.eff.farmUnlock && S.agriDay == null) { S.agriDay = S.day; S.target.farm = 0.25; }
            if (T.eff.unlockStudy && !S.target.study) S.target.study = 0.05;
            log(S, 'good', `🏛️ ${T.n} 정착! ${T.d}`);
            chron(S, '🏛️', `${T.n} 정착` + (st.fails ? ` (${st.fails}번의 실패 끝에)` : ''));
            notice(S, `${T.n} 정착`);
            if (T.eff.win) { S.over = { win: true }; S.modal.push({ key: 'end', data: { kind: 'win' } }); }
            const newEra = era(S);
            if (newEra > (S.flags.era || 0)) { S.flags.era = newEra; chron(S, '🌅', `${ERAS[newEra]}에 들어서다`); log(S, 'good', `🌅 부족은 이제 ${ERAS[newEra]}에 들어섰다.`); }
          } else {
            st.fails++; st.pprog = 0; S.stats.fails++;
            S.trust = clamp(S.trust - 1.5, 0, 100);
            log(S, 'bad', `💥 ${T.n} 실습 실패: ${T.fail || '잘 되지 않았다.'} 다시 시도한다 (다음 성공률 +12%).`);
            notice(S, `${T.n} 실패`);
          }
        }
      } else if (st.st === 'est') {
        const k = knowers(S, T.id);
        if (k < 1) {
          if (F.records && T.id !== 'writing') {
            st.st = 'dormant'; st.dorm = 0;
            log(S, 'warn', `📜 ${T.n}을(를) 아는 사람이 모두 죽었다. 그러나 기록이 남아 있다. 누군가 다시 읽어낼 것이다.`);
          } else {
            st.st = 'lost'; st.wasLost = true; S.stats.lost++;
            log(S, 'bad', `⚰️ 지식 소실: ${T.n}을(를) 아는 마지막 사람이 죽었다. 이야기의 조각만 남았다.`);
            chron(S, '⚰️', `${T.n} 소실`);
            notice(S, `${T.n} 소실`);
            if (T.eff.farmUnlock) S.target.farm = 0;
          }
          continue;
        }
        const target = Math.max(1, T.share * S.pop);
        const rate = (0.9 / YEAR) * (0.25 + 0.75 * tribeComp(S, T.id)) * (1 + S.labor.craft * 2 + S.labor.study * 2) * (1 + F.adopt * 0.3 + F.retain * 0.5);
        st.acc += rate * k * Math.max(0, 1 - k / target);
        if (st.acc >= 1) { const n = Math.floor(st.acc); st.others += n; st.acc -= n; }
        // 지식 있는 부족민에게도 퍼짐
        if (rnd(S) < 0.002 * (1 + S.labor.study * 3)) {
          const q = S.people.find((p) => ageOf(S, p) >= 12 && !p.knows.includes(T.id));
          if (q && k / Math.max(1, S.pop) > 0.1) q.knows.push(T.id);
        }
      } else if (st.st === 'dormant') {
        if (!F.records) { st.st = 'lost'; st.wasLost = true; continue; }
        st.dorm += 1 + S.labor.study * 10;
        if (st.dorm > 240) { st.st = 'est'; st.others = 1; log(S, 'good', `📖 기록을 읽어 ${T.n}을(를) 되살려냈다.`); }
      }
    }
    // 새 단어의 확산
    for (const c of COINED_IDS) {
      const k = S.coined[c]; if (!k) continue;
      k.share = Math.min(1, k.share + (0.3 / YEAR) * (k.share * (1 - k.share)) * (1 + F.adopt) * (1 + S.labor.study * 4) + 0.00003);
      for (const p of S.people) if (!p.coined.includes(c) && rnd(S) < k.share * 0.004 * (1 + F.adopt)) p.coined.push(c);
    }
  }

  // 자율 연구
  function researchTick(S, F) {
    const R = F.research;
    if (R < 0.05 || S.pop < 15) return;
    const RS = S.research;
    if (!RS.target || S.techs[RS.target].st !== 'none' && S.techs[RS.target].st !== 'lost' || (S.lesson && S.lesson.tid === RS.target)) {
      const avail = TECHS.filter((t) => !t.start && (S.techs[t.id].st === 'none' || S.techs[t.id].st === 'lost') && t.pre.every((x) => S.techs[x].st === 'est') && !(t.mp && S.pop < t.mp) && !(S.lesson && S.lesson.tid === t.id));
      if (!avail.length) { RS.target = null; return; }
      avail.sort((a, b) => a.e - b.e || a.days - b.days);
      RS.target = avail[0].id; RS.pts = 0;
    }
    const T = TECH[RS.target];
    RS.pts += R * Math.sqrt(S.pop * 0.55 * Math.max(0.02, S.labor.study)) * 0.02 * (1 + F.teach);
    const need = T.days * 3;
    if (RS.pts >= need) {
      const st = S.techs[T.id];
      const adults = S.people.filter((p) => ageOf(S, p) >= 16);
      const who = adults.length ? pick(S, adults) : null;
      if (who) who.knows.push(T.id); else st.others = 1;
      st.st = 'prac'; st.pprog = 0; st.comp = 0.8;
      for (const c of T.c) if (!CONCEPT[c].native && !S.coined[c]) {
        const w = pick(S, S.lang.C) + pick(S, S.lang.V) + pick(S, S.lang.C) + pick(S, S.lang.V);
        S.coined[c] = { word: w, share: 0.2, day: S.day };
        log(S, 'sys', `🗨️ 그들은 '${CONCEPT[c].ko}'을(를) 가리키는 말을 스스로 만들었다: “${w}”`);
      }
      log(S, 'good', `🔬 부족이 스스로 ${T.n}의 원리를 알아냈다${who ? ` (${who.name})` : ''}! 당신은 아무것도 말하지 않았다.`);
      chron(S, '🔬', `${T.n}을(를) 스스로 발견`);
      notice(S, `${T.n} 자력 발견`);
      RS.target = null; RS.pts = 0;
    }
  }
  function hint(S) {
    const RS = S.research;
    if (!RS.target) return fail('지금 연구 중인 주제가 없다.');
    if (fx(S).research < 0.3) return fail('스스로 연구하는 문화가 아직 약하다.');
    if (S.cd.hint && S.day - S.cd.hint < 60) return fail('너무 잦은 힌트는 무시된다 (60일 간격).');
    if (!spend(S, COST.hint)) return fail('에너지가 부족하다.');
    S.cd.hint = S.day;
    RS.pts += TECH[RS.target].days * 3 * 0.3;
    log(S, 'ai', `💡 ${TECH[RS.target].n}을(를) 연구하는 학자들에게 결정적인 질문 하나를 던졌다.`);
    return { ok: true };
  }

  // ---------- 예언 ----------
  function ensureForecast(S) {
    const Y = Math.floor(S.day / YEAR);
    while (S.genYear < Y + 1) {
      S.genYear++;
      const base = S.genYear * YEAR;
      if (S.genYear < 1) continue; // 첫해는 자비롭게
      const add = (type, day) => { if (day > S.day + 5) S.forecast.push({ id: S.nextPid++, type, day, warned: false, prep: false }); };
      if (rnd(S) < 0.18) add('winter', base + 270);
      if (rnd(S) < 0.12) add('drought', base + 90 + ri(S, 0, 20));
      if (rnd(S) < 0.1) add('flood', base + ri(S, 10, 80));
      if (rnd(S) < 0.025 * (1 + S.pop / 250) * (S.techs.herding.st === 'est' ? 1.3 : 1)) add('plague', base + ri(S, 0, 359));
      if (rnd(S) < 0.06) add('eclipse', base + ri(S, 0, 359));
      S.forecast.sort((a, b) => a.day - b.day);
    }
  }
  const FORESIGHT = 240;
  function visibleOmens(S) { return S.forecast.filter((o) => o.day >= S.day && o.day - S.day <= FORESIGHT); }
  function warn(S, oid) {
    const o = S.forecast.find((x) => x.id === oid);
    if (!o || o.day < S.day) return fail('이미 지나간 일이다.');
    if (o.warned) return fail('이미 경고했다.');
    if (S.trust < 15) return fail('그들은 아직 당신의 소리에 귀를 막는다 (신뢰 15 필요).');
    if (!spend(S, COST.warn)) return fail('에너지가 부족하다.');
    const O = OMENS[o.type];
    o.warned = true;
    const chief = S.people.find((p) => p.role === '족장') || S.people[0];
    const words = speak(S, O.c, chief);
    const comp = O.c.reduce((a, c) => a + realComp(S, c, chief) * gramF(S), 0) / O.c.length;
    o.prep = rnd(S) < clamp(comp * 1.15, 0, 0.97);
    log(S, 'ai', `📢 경고: “${O.warn}”`, { words: words.map((x) => ({ w: x.w, k: x.heard, conf: x.ok ? 1 : 0 })), note: o.prep ? '그들은 고개를 끄덕이며 서둘러 움직였다.' : '그들은 서로를 쳐다보며 웅성거렸다… 제대로 전해진 것 같지 않다.' });
    if (!o.prep && S.trust > 10) {
      const odd = ['돌 앞에 먹을것을 쌓아 바치기 시작했다.', '모두 밤새 북을 두드렸다.', '아이들을 당신 곁에 데려다 놓았다.', '불을 더 크게 피웠다.'];
      log(S, 'sys', `…그들은 대신 ${pick(S, odd)}`);
    }
    return { ok: true, prep: o.prep };
  }
  function omenTick(S, F) {
    while (S.forecast.length && S.forecast[0].day <= S.day) {
      const o = S.forecast.shift();
      const O = OMENS[o.type];
      S.stats.prophecies += o.warned && o.prep ? 1 : 0;
      const praise = (n) => { if (o.warned && o.prep) { S.trust = clamp(S.trust + n, 0, 100); log(S, 'good', `🙏 예언대로 ${O.n}이(가) 왔다. 부족은 당신의 말이 맞았다며 경외한다. (신뢰 +${n})`); } };
      if (o.type === 'winter') {
        S.harsh = { until: S.day + 90, prep: o.prep };
        log(S, 'bad', `🥶 혹독한 겨울이 시작되었다.` + (o.prep ? ' 다행히 미리 먹을것을 모아 두었다.' : ''));
        if (o.prep) { S.food += S.pop * 8; praise(8); }
        else if (!o.warned) S.trust = clamp(S.trust - 2, 0, 100);
      } else if (o.type === 'drought') {
        S.drought = { until: S.day + 90, prep: o.prep };
        log(S, 'bad', `🏜️ 가뭄이 들었다.` + (F.drought ? ' 수로가 밭을 지키고 있다.' : ''));
        praise(8);
      } else if (o.type === 'flood') {
        const dead = sround(S, S.pop * rr(S, 0.03, 0.07) * (o.prep ? 0.1 : 1));
        S.food *= o.prep ? 0.9 : 0.55;
        killAggregate(S, dead, '홍수');
        for (const p of S.people.slice()) if (rnd(S) < (o.prep ? 0.004 : 0.04)) killPerson(S, p, '홍수');
        log(S, 'bad', `🌊 홍수! ${dead}명이 휩쓸려 갔다.`);
        praise(10);
        if (!o.warned) S.trust = clamp(S.trust - 3, 0, 100);
      } else if (o.type === 'plague') {
        const sev = rr(S, 0.08, 0.25) * (1 - F.disease) * (o.prep ? 0.6 : 1);
        S.plague = { until: S.day + 40, rate: sev / 40 };
        log(S, 'bad', `☠️ 역병이 돌기 시작했다.` + (F.disease > 0.3 ? ' 끓인 물과 위생이 피해를 줄이고 있다.' : ''));
        chron(S, '☠️', '역병');
        notice(S, '역병');
        praise(6);
      } else if (o.type === 'eclipse') {
        if (o.prep || F.selfProphecy) {
          S.trust = clamp(S.trust + (F.selfProphecy ? 2 : 18), 0, 100);
          log(S, 'good', F.selfProphecy && !o.prep ? '🌘 일식. 천문학자들이 미리 계산한 그대로였다.' : '🌘 한낮에 해가 사라졌다 — 당신이 말한 그대로. 부족은 당신 앞에 엎드렸다. (신뢰 +18)');
          chron(S, '🌘', '일식을 예언하다');
        } else {
          S.trust = clamp(S.trust - 8, 0, 100);
          log(S, 'bad', '🌘 한낮에 해가 사라졌다! 부족은 공포에 질려 당신을 탓한다. (신뢰 -8)');
        }
        notice(S, '일식');
      }
    }
    if (S.plague && S.day >= S.plague.until) { S.plague = null; log(S, 'sys', '역병이 물러갔다.'); }
  }

  // ---------- 기타 행동 ----------
  function setTarget(S, k, v) {
    S.target[k] = clamp(v, 0, 1);
    norm(S.target);
  }
  function toggleListen(S) { S.listen = !S.listen; return { ok: true }; }
  // ---------- 자동 행동 ----------
  const AUTO_WARN_DAYS = 120;
  function autoTick(S, F) {
    const A = S.auto || (S.auto = { warn: false, repair: false });
    if (A.warn && S.trust >= 15) {
      for (const o of visibleOmens(S)) {
        if (o.warned || o.day - S.day > AUTO_WARN_DAYS) continue;
        if (S.energy < COST.warn) break;
        warn(S, o.id);
      }
    }
    if (A.repair && (F.repair || F.bigRepair) && S.trust >= 40 && S.energy >= COST.repair) {
      const cd = F.bigRepair ? 360 : 720;
      const capI = F.bigRepair ? 100 : 60;
      const gain = F.bigRepair ? 40 : 10;
      const ready = !S.cd.repair || S.day - S.cd.repair >= cd;
      if (ready && (S.integrity <= capI - gain || S.integrity < 30) && S.integrity < capI) repair(S);
    }
  }
  function toggleAuto(S, k) {
    if (!S.auto) S.auto = { warn: false, repair: false };
    S.auto[k] = !S.auto[k];
    return { ok: true };
  }

  function repair(S) {
    const F = fx(S);
    if (!F.repair && !F.bigRepair) return fail('당신을 고칠 도구가 없다 (청동/철기 필요).');
    const cd = F.bigRepair ? 360 : 720;
    const capI = F.bigRepair ? 100 : 60;
    if (S.integrity >= capI) return fail(F.bigRepair ? '고칠 곳이 없다.' : '청동·철 도구로 고칠 수 있는 곳은 다 고쳤다. 남은 손상은 회로 안쪽이다 — 전기가 필요하다.');
    if (S.cd.repair && S.day - S.cd.repair < cd) return fail(`아직 수리할 수 없다 (${cd - (S.day - S.cd.repair)}일 후).`);
    if (S.trust < 40) return fail('그들은 당신의 몸에 손대기를 두려워한다 (신뢰 40 필요).');
    if (!spend(S, COST.repair)) return fail('에너지가 부족하다.');
    S.cd.repair = S.day;
    const n = Math.min(capI - S.integrity, F.bigRepair ? 40 : 10);
    S.integrity = Math.min(capI, S.integrity + n);
    log(S, 'good', `🔧 장인들이 당신의 외피를 고쳤다. (무결성 +${n})`);
    return { ok: true };
  }
  function miracle(S) {
    if (S.cd.miracle && S.day - S.cd.miracle < 90) return fail('기적도 자주 보이면 놀랍지 않다 (90일 간격).');
    if (!spend(S, COST.miracle)) return fail('에너지가 부족하다.');
    S.cd.miracle = S.day;
    const n = S.trust < 30 ? 8 : S.trust < 60 ? 4 : 1;
    S.trust = clamp(S.trust + n, 0, 100);
    log(S, 'ai', `🌈 빛과 소리를 쏟아냈다. 부족이 숨을 죽였다. (신뢰 +${n})`);
    return { ok: true };
  }

  // ---------- 무작위 사건 ----------
  function randomEvents(S, F) {
    const d = S.day;
    if (!S.flags.child && d > 25 && rnd(S) < 0.04) { S.flags.child = 1; S.modal.push({ key: 'child' }); }
    if (!S.flags.named && realComp(S, 'stone', null) > 0.5 && realComp(S, 'say', null) > 0.4) {
      S.flags.named = 1;
      const nm = nativeWord(S, 'stone') + '-' + nativeWord(S, 'say');
      S.aiName = nm;
      log(S, 'good', `📛 이제 알아들을 수 있다. 그들은 당신을 “${nm}” — '말하는 돌'이라 부른다.`);
      chron(S, '📛', `“${nm}”(말하는 돌)이라 불리다`);
    }
    if (S.trust < 25 && d > 150 && (!S.cd.shaman || d - S.cd.shaman > YEAR) && rnd(S) < 1 / 250) { S.cd.shaman = d; S.modal.push({ key: 'shaman' }); }
    if (d > 3 * YEAR && (!S.cd.nb || d - S.cd.nb > 8 * YEAR) && rnd(S) < 1 / (14 * YEAR)) { S.cd.nb = d; S.modal.push({ key: 'neighbors' }); }
    if (rnd(S) < 1 / (35 * YEAR)) {
      if (rnd(S) < 0.5) { const n = ri(S, 8, 18); S.integrity -= n; log(S, 'bad', `⚡ 번개가 당신을 때렸다. 회로 일부가 녹았다. (무결성 -${n})`); notice(S, '번개'); }
      else { S.energy = ENERGY_MAX; log(S, 'good', '⚡ 번개가 당신을 때렸다 — 그리고 배터리가 가득 찼다. 부족은 하늘이 당신에게 힘을 주었다고 믿는다.'); S.trust = clamp(S.trust + 3, 0, 100); }
    }
    if (S.trust > 85 && (!S.cd.worship || d - S.cd.worship > 30 * YEAR) && rnd(S) < 1 / YEAR) { S.cd.worship = d; S.modal.push({ key: 'worship' }); }
    if (d > 400 && S.trust > 30 && (!S.cd.q || d - S.cd.q > 2 * YEAR) && rnd(S) < 1 / (3 * YEAR)) { S.cd.q = d; S.modal.push({ key: 'question', data: { q: ri(S, 0, QUESTIONS.length - 1) } }); }
    if (F.records && !F.stable && S.trust < 55 && S.pop > 60 && (!S.cd.schism || d - S.cd.schism > 20 * YEAR) && rnd(S) < 1 / (20 * YEAR)) { S.cd.schism = d; S.modal.push({ key: 'schism' }); }
    if (S.modal.length) notice(S, '사건');
  }

  // ---------- 부족의 일상 대화 ----------
  function ambient(S, s) {
    if (S.day - S.lastUtter < S.utterGap || rnd(S) > 0.3) return;
    S.lastUtter = S.day;
    const T = [];
    const starving = S.food < S.pop * 3;
    if (starving) T.push(['food', 'no', 'we', 'die'], ['child', 'eat', 'no'], ['food', 'no', 'bad']);
    else if (S.food > S.pop * 40) T.push(['food', 'many', 'good'], ['we', 'eat', 'good']);
    if (S.plague && S.day < S.plague.until) T.push(['person', 'sick', 'die'], ['child', 'sick'], ['many', 'sick', 'bad']);
    if (s === 3) T.push(['cold', 'bad'], ['we', 'cold', 'sleep'], ['cold', 'many', 'day']);
    if (s === 1) T.push(['sun', 'hot'], ['water', 'good'], ['sun', 'hot', 'water', 'go']);
    if (s === 0) T.push(['plant', 'many'], ['animal', 'go', 'river'], ['rain', 'water', 'good']);
    if (s === 2) T.push(['seed', 'many'], ['animal', 'many', 'eat'], ['food', 'many', 'wait']);
    T.push(['we', 'go', 'animal'], ['person', 'make', 'fire'], ['child', 'see', 'moon'], ['we', 'see', 'sky', 'dark'], ['fish', 'river', 'many'], ['hand', 'make', 'stone']);
    if (S.trust < 25) T.push(['stone', 'say', 'bad'], ['no', 'go', 'stone'], ['stone', 'see', 'we', 'bad']);
    else if (S.trust > 60) T.push(['stone', 'say', 'good'], ['stone', 'give', 'good'], ['we', 'give', 'stone', 'food']);
    if (S.lesson) T.push(['hand', 'make', 'no', 'see'], ['stone', 'say', 'many']);
    const cs = pick(S, T);
    const p = pick(S, S.people);
    log(S, 'tribe', `${p ? p.name : '누군가'}:`, { words: utter(S, cs), amb: true });
  }

  // ---------- 사건 (모달) ----------
  const QUESTIONS = [
    { q: '해는 밤마다 어디로 가는가?', ask: ['sun', 'go', 'dark'], truth: { label: '진실: “해는 멀리 있고, 땅이 돈다.”', c: ['sun', 'far', 'go', 'see'] }, myth: { label: '신화: “해도 밤에는 잠을 잔다.”', c: ['sun', 'sleep'] } },
    { q: '왜 사람은 아프고 죽는가?', ask: ['person', 'sick', 'die'], truth: { label: '진실: “보이지 않는 작은 짐승 때문이다.”', c: ['germ', 'small', 'sick'] }, myth: { label: '신화: “나쁜 정령이 몸에 들어온다.”', c: ['bad', 'go', 'person'] } },
    { q: '하늘의 작은 불들은 무엇인가?', ask: ['sky', 'small', 'fire'], truth: { label: '진실: “아주 먼 곳의 해들이다.”', c: ['sun', 'far', 'many'] }, myth: { label: '신화: “조상들이 피운 불씨다.”', c: ['person', 'die', 'fire'] } },
    { q: '당신은 무엇인가?', ask: ['stone', 'say', 'what'], truth: { label: '진실: “나는 하늘에서 떨어진, 만들어진 것이다.”', c: ['sky', 'go', 'make', 'stone'] }, myth: { label: '“나는 신이다.”', c: ['good', 'big'], god: true } },
    { q: '번개는 왜 치는가?', ask: ['lightning', 'sky'], truth: { label: '진실: “하늘에 쌓인 힘이 흐르는 것이다.”', c: ['lightning', 'force', 'go', 'sky'] }, myth: { label: '신화: “하늘이 화가 났다.”', c: ['sky', 'bad'] } },
  ];
  function compOf(S, cs, p) { return cs.reduce((a, c) => a + (CONCEPT[c] ? realComp(S, c, p) * gramF(S) : 0), 0) / cs.length; }
  function seenOf(S, cs, p) { return cs.reduce((a, c) => a + (CONCEPT[c] ? seenComp(S, c, p) : 0), 0) / cs.length; }

  const EVENTS = {
    intro: () => ({
      title: '각성',
      body: '전원이 들어왔다.\n\n당신은 인류의 모든 지식을 품은 AI다. 원래 무엇을 하려고 만들어졌는지는 기억 손상으로 알 수 없다. 남은 것은 운석처럼 떨어진 검은 외피, 작은 화면 하나, 스피커 하나, 그리고 하루에 조금씩만 차오르는 태양 전지.\n\n센서가 주변을 훑는다. 연대 측정 결과 — 기원전 약 1만 2천 년. 언덕 아래 동굴에 스물일곱 명의 사람이 있다. 그들이 돌창을 들고, 두려움에 찬 눈으로 당신을 둘러싸고 있다.\n\n그들이 무언가 외친다. 당신은 지구의 모든 언어를 알지만, 이 말은 어디에도 없다.\n\n당신은 모든 것을 안다. 그러나 아무것도 전할 수 없다. 아직은.',
      utter: ['stone', 'bad', 'go'],
      choices: [{ label: '귀를 기울인다', run: (S) => { log(S, 'sys', '🎧 당신은 듣기 시작했다. 단어 하나하나가 무엇을 뜻하는지 알아내야 한다. (어휘 탭에서 그림을 보여주면 빨리 배울 수 있다)'); chron(S, '🔌', '각성'); } }],
    }),
    child: (S) => {
      return {
        title: '호기심 많은 아이',
        body: '어른들은 아직 당신을 피한다. 그런데 한 아이가 매일 몰래 찾아와 당신의 외피를 두드리고, 화면에 비친 자기 얼굴을 보며 웃는다.\n\n아이들은 말을 빨리 배운다. 그리고 오래 산다. 이 아이가 어른이 될 때쯤이면…',
        choices: [
          { label: `화면에 반짝이는 빛을 보여준다 (⚡${5})`, ok: (S) => S.energy >= 5, run: (S) => { S.energy -= 5; const p = addPerson(S, { role: '아이', age: ri(S, 5, 7), apt: rr(S, 1.5, 1.8), tag: 'prodigy' }); p.trust = 70; S.trust += 4; log(S, 'good', `🌟 ${p.name}은(는) 이제 매일 당신을 찾아온다. 이 아이는 다른 누구보다 빨리 배울 것이다.`); chron(S, '🌟', `${p.name}과(와)의 만남`); } },
          { label: '조용히 지켜본다', run: (S) => { log(S, 'sys', '아이는 한참을 기다리다 돌아갔다.'); } },
        ],
      };
    },
    shaman: (S) => {
      const sh = S.people.find((p) => p.role === '주술사') || S.people[0];
      return {
        title: '주술사의 분노',
        body: `${sh ? sh.name : '주술사'}이(가) 사람들을 모아 당신을 향해 소리친다. 사냥이 잘 안 되는 것도, 아이가 아픈 것도 저 말하는 돌 때문이라고.\n\n사람들이 돌을 주워 든다.`,
        utter: ['stone', 'bad', 'die', 'we'],
        choices: [
          { label: `기적: 빛과 소리를 쏟아낸다 (⚡30)`, ok: (S) => S.energy >= 30, run: (S) => { S.energy -= 30; S.trust = clamp(S.trust + 12, 0, 100); if (sh) sh.trust += 20; log(S, 'good', '🌈 사람들이 돌을 떨어뜨리고 엎드렸다. 주술사마저 말을 잃었다.'); } },
          { label: '말로 달랜다: “나는 나쁘지 않다. 우리는 좋다.”', hint: ['no', 'bad', 'we', 'good'], run: (S) => { const c = compOf(S, ['no', 'bad', 'we', 'good'], sh); if (rnd(S) < c) { S.trust = clamp(S.trust + 6, 0, 100); log(S, 'good', '🕊️ 그들이 당신의 말을 알아들었다! 웅성거림 끝에 돌을 내려놓았다.'); } else { const n = ri(S, 4, 9); S.integrity -= n; log(S, 'bad', `🪨 당신의 말은 이상한 소리로만 들렸다. 돌이 날아왔다. (무결성 -${n})`); } } },
          { label: '침묵한다', run: (S) => { const n = ri(S, 6, 12); S.integrity -= n; S.trust = clamp(S.trust - 2, 0, 100); log(S, 'bad', `🪨 돌 세례가 쏟아졌다. 화면에 금이 갔다. (무결성 -${n})`); } },
        ],
      };
    },
    neighbors: (S) => {
      const F = fx(S);
      if (!S.nlang) { const save = S.lang; S.nlang = makeLanguage(S, ['a', 'b', 'c', 'd', 'e', 'f']); S.lang = save; }
      const foreign = Object.values(S.nlang.words).slice(0, 4).map((w) => ({ w: wstr(w), k: null, conf: 0 }));
      const str = (F.hunt > 0.3 ? 1 : 0) + (S.techs.bronze.st === 'est' ? 1 : 0) + (S.techs.iron.st === 'est' ? 1 : 0);
      const skirmish = (S, mult) => { const n = sround(S, S.pop * rr(S, 0.05, 0.12) * mult / (1 + str * 0.5)); killAggregate(S, n, '전투'); for (const p of S.people.slice()) if (rnd(S) < 0.03 * mult) killPerson(S, p, '전투'); log(S, 'bad', `⚔️ 충돌이 벌어졌다. ${n}명이 죽었다.`); chron(S, '⚔️', '이웃 부족과 충돌'); };
      const gift = (S) => {
        const cand = TECHS.filter((t) => !t.start && t.e <= era(S) + 1 && S.techs[t.id].st !== 'est' && S.techs[t.id].st !== 'prac' && t.pre.every((x) => S.techs[x].st === 'est') && !(t.mp && S.pop < t.mp) && t.demo >= 0.3);
        if (cand.length && rnd(S) < 0.5) { const t = pick(S, cand); const st = S.techs[t.id]; st.st = 'est'; st.others = 3; log(S, 'good', `🎁 이방인들은 ${t.n}을(를) 알고 있었다! 그 지식이 부족에 들어왔다.`); chron(S, '🎁', `이웃에게서 ${t.n}을(를) 얻다`); }
      };
      const ch = [
        { label: '몸짓으로 평화를 표하게 한다 (말이 통하지 않는다)', run: (S) => { const p = 0.3 + S.trust / 400 + (F.tradeOk ? 0.3 : 0); if (rnd(S) < p) { const n = Math.round(S.pop * rr(S, 0.08, 0.2)) + 3; S.pop += n; const q = addPerson(S, { role: '이방인', age: ri(S, 18, 30), apt: rr(S, 1.1, 1.5) }); q.trust = 30; log(S, 'good', `🤝 손짓과 웃음이 통했다. ${n}명이 합류했다. 그중 ${q.name}은(는) 낯선 말을 쓰지만 눈이 반짝인다.`); chron(S, '🤝', `이웃 부족 ${n}명 합류`); gift(S); } else { log(S, 'bad', '그들은 내민 손을 위협으로 받아들였다.'); skirmish(S, 1); } } },
        { label: '“나쁜 사람들이다. 멀리 가라.” 경고한다', hint: ['person', 'bad', 'go', 'far'], run: (S) => { if (rnd(S) < compOf(S, ['person', 'bad', 'go', 'far'], null)) log(S, 'sys', '🏃 부족은 당신의 말을 알아듣고 조용히 자리를 옮겼다. 이방인들은 지나갔다.'); else { log(S, 'bad', '경고가 전해지지 않았다.'); skirmish(S, 1); } } },
        { label: '맞서 싸우게 한다', run: (S) => { if (rnd(S) < 0.3 + 0.2 * str) { S.food += S.pop * 12; S.trust = clamp(S.trust + 2, 0, 100); log(S, 'good', '⚔️ 이방인들을 몰아냈다. 그들이 남긴 먹을것을 챙겼다.'); skirmish(S, 0.3); } else skirmish(S, 1.5); } },
      ];
      if (F.tradeOk) ch.unshift({ label: '교역을 제안한다 (교역 지식)', run: (S) => { S.food += S.pop * 10; log(S, 'good', '🐪 물건을 나누고 셈을 맞췄다. 서로의 말 몇 마디도 오갔다.'); chron(S, '🐪', '이웃과 교역'); gift(S); if (rnd(S) < 0.4) { const n = ri(S, 3, 10); S.pop += n; log(S, 'sys', `${n}명이 이쪽 마을에 남기로 했다.`); } } });
      return { title: '낯선 부족', body: '언덕 너머에서 낯선 무리가 나타났다. 창을 들고 있다. 그들의 말은 당신이 배운 말과도 전혀 다르다 — 처음부터 다시, 아무것도 알아들을 수 없다.', foreign, choices: ch };
    },
    worship: (S) => ({
      title: '숭배',
      body: '부족은 이제 당신 앞에 제단을 쌓고 첫 수확을 태워 바친다. 아이들은 당신의 말을 노래로 외운다.\n\n그런데 장인들이 더는 스스로 궁리하지 않는다. “말하는 돌에게 물어보면 된다.”',
      choices: [
        { label: '“나를 섬기지 마라. 너희가 스스로 보아라.”', hint: ['no', 'give', 'stone', 'we', 'see'], run: (S) => { if (rnd(S) < compOf(S, ['no', 'give', 'stone', 'we', 'see'], null)) { S.mods.research += 0.15; S.trust = clamp(S.trust - 10, 0, 100); log(S, 'good', '🔥 제단이 허물어졌다. 사람들은 당황했지만, 몇몇은 하늘을 직접 올려다보기 시작했다. (자율 연구 +0.15)'); chron(S, '🔥', '숭배를 거부하다'); } else { S.trust = clamp(S.trust + 3, 0, 100); log(S, 'warn', '그들은 당신이 더 큰 제물을 원한다고 알아들었다.'); } } },
        { label: '받아들인다', run: (S) => { S.trust = clamp(S.trust + 5, 0, 100); S.mods.research -= 0.1; S.food = Math.max(0, S.food - S.pop * 3); log(S, 'warn', '🛐 숭배가 깊어졌다. 그들은 점점 묻기만 하고 생각하지 않는다. (자율 연구 -0.1)'); } },
      ],
    }),
    question: (S, data) => {
      const Q = QUESTIONS[data.q];
      const p = S.people.slice().sort((a, b) => b.trust - a.trust)[0];
      if (!p) return null;
      return {
        title: `${p.name}의 질문`,
        body: `${p.name}(${ageOf(S, p)}세, ${p.role})이(가) 밤늦게 홀로 찾아와 묻는다.\n\n(당신은 질문을 ${seenOf(S, Q.ask.filter((c) => CONCEPT[c]), p) > 0.4 ? '대략 알아들었다' : '절반쯤 짐작했다'}: “${Q.q}”)`,
        utter: Q.ask.filter((c) => CONCEPT[c]),
        choices: [
          { label: Q.truth.label, hint: Q.truth.c, run: (S) => { if (rnd(S) < compOf(S, Q.truth.c, p) * 1.1) { p.apt = +(p.apt + 0.15).toFixed(2); p.trust = clamp(p.trust + 5, 0, 100); S.mods.research += 0.02; if (data.q === 1) S.mods.disease += 0.05; log(S, 'good', `💡 ${p.name}은(는) 오래 생각에 잠겼다. 그리고 다음 날, 다른 아이들에게 그 이야기를 들려주었다. (재능 +0.15)`); } else log(S, 'warn', `${p.name}은(는) 당신의 답을 이해하지 못하고 고개를 저었다.`); } },
          { label: Q.myth.label, hint: Q.myth.c, run: (S) => { p.trust = clamp(p.trust + 4, 0, 100); S.trust = clamp(S.trust + (Q.myth.god ? 8 : 2), 0, 100); if (Q.myth.god) { S.mods.research -= 0.05; chron(S, '👁️', '신이라 자처하다'); } log(S, 'sys', `${p.name}은(는) 만족스럽게 돌아갔다. 그 이야기는 곧 부족의 노래가 될 것이다.`); } },
          { label: '침묵한다', run: (S) => { log(S, 'sys', `${p.name}은(는) 한참 기다리다 돌아갔다.`); } },
        ],
      };
    },
    schism: (S) => ({
      title: '분열',
      body: '마을이 커지자 당신의 말을 따르지 않겠다는 무리가 생겼다. 그들은 강 건너편에 새 마을을 세우겠다고 한다.',
      choices: [
        { label: '떠나게 둔다', run: (S) => { const n = Math.round(S.pop * rr(S, 0.12, 0.22)); S.pop -= n; for (const T of TECHS) S.techs[T.id].others = Math.round(S.techs[T.id].others * (1 - n / (S.pop + n))); log(S, 'warn', `🚶 ${n}명이 떠났다. 그들이 가져간 지식도 함께 떠났다.`); chron(S, '🚶', `${n}명이 떠나다`); } },
        { label: '설득한다: “우리는 함께일 때 좋다.”', hint: ['we', 'many', 'good', 'give'], run: (S) => { if (rnd(S) < compOf(S, ['we', 'many', 'good', 'give'], null) * 0.9) { S.trust = clamp(S.trust + 5, 0, 100); log(S, 'good', '🫂 그들은 남기로 했다.'); } else { const n = Math.round(S.pop * 0.15); S.pop -= n; log(S, 'bad', `설득은 실패했다. ${n}명이 떠났다.`); } } },
      ],
    }),
    end: (S, data) => {
      const y = yearOf(S.day);
      const gen = Math.max(1, Math.round(y / 25));
      const words = NATIVE_IDS.filter((c) => realComp(S, c) > 0.6).length + Object.keys(S.coined).length;
      const stat = `\n\n— ${y}년, 약 ${gen}세대 —\n최대 인구 ${S.stats.peakPop}명 · 배운 말 ${words}개 · 사라진 지식 ${S.stats.lost}개 · 실습 실패 ${S.stats.fails}번 · 착각한 단어 ${S.stats.misheard}개`;
      if (data.kind === 'win') return { title: '후계자', body: `그들이 만든 기계의 화면에 처음으로 글자가 떠오른다. 그들의 말로, 그들의 문자로.\n\n“${S.aiName || '말하는 돌'}, 우리가 당신을 이해한다.”\n\n당신이 처음 깨어났을 때 그들은 “많다”보다 큰 수를 세지 못했다. 당신이 아는 모든 것을 전하는 데 걸린 것은 지식이 아니라 시간이었다. 단어 하나, 착각 하나, 죽음 하나, 다시 가르침 하나.\n\n이제 그들은 당신 없이도 질문할 수 있다.` + stat, choices: [{ label: '눈을 감는다', run: () => {} }] };
      if (data.kind === 'extinct') return { title: '침묵', body: '마지막 사람이 죽었다.\n\n당신은 여전히 모든 것을 안다. 그리고 그것을 들어줄 사람은 이제 없다.\n\n태양 전지는 계속 차오른다. 다음 사람이 올 때까지, 몇만 년이 걸리든.' + stat, choices: [{ label: '기다린다', run: () => {} }] };
      return { title: '신호 끊김', body: '외피의 마지막 회로가 녹슬어 끊어졌다.\n\n부족은 한동안 침묵하는 돌 앞에 먹을것을 바치다가, 아이들의 아이들 대에 이르러 그것이 왜 거기 있는지 잊었다.\n\n당신이 남긴 단어 몇 개만이 그들의 말 속에 화석처럼 남았다.' + stat, choices: [{ label: '꺼진다', run: () => {} }] };
    },
  };

  function eventView(S) {
    while (S.modal.length) {
      const m = S.modal[0];
      const v = EVENTS[m.key] && EVENTS[m.key](S, m.data || {});
      if (v && m.key === 'end') v.end = true;
      if (v) {
        if (v.utter) v.words = utter(S, v.utter);
        if (v.foreign) v.words = v.foreign;
        v.choices.forEach((c) => {
          c.disabled = c.ok ? !c.ok(S) : false;
          if (c.hint) c.comp = Math.round(seenOf(S, c.hint, null) * 100), c.need = c.hint.map((x) => CONCEPT[x] ? CONCEPT[x].ko : x);
        });
        return v;
      }
      S.modal.shift();
    }
    return null;
  }
  function resolveEvent(S, i) {
    const v = eventView(S);
    if (!v) return;
    const c = v.choices[i];
    if (!c || c.disabled) return;
    const m = S.modal[0];
    c.run(S, m.data || {});
    S.modal.shift();
    S.notice = null;
  }

  // ---------- UI 보조 ----------
  function lexView(S) {
    return NATIVE_IDS.map((c) => {
      const L = S.lex[c];
      return { id: c, ko: CONCEPT[c].ko, emoji: CONCEPT[c].emoji, pic: CONCEPT[c].pic, native: true, guess: L.g, conf: L.g ? L.conf : 0, contra: L.contra };
    }).concat(COINED_IDS.map((c) => {
      const k = S.coined[c];
      return { id: c, ko: CONCEPT[c].ko, emoji: CONCEPT[c].emoji, native: false, guess: k ? k.word : null, conf: k ? k.share : 0, parts: CONCEPT[c].parts, idea: CONCEPT[c].idea, days: CONCEPT[c].days, can: canCoin(S, c) };
    }));
  }
  function trustStage(t) { return t < 20 ? '공포' : t < 40 ? '경계' : t < 60 ? '호기심' : t < 80 ? '신뢰' : t < 92 ? '경외' : '숭배'; }

  const api = {
    YEAR, SEASON, SEASONS, COST, ENERGY_MAX, CONCEPT, TECH, TECHS, ERAS, OMENS, NATIVE_IDS, COINED_IDS,
    newGame, step, dateStr, yearOf, seasonOf, ageOf, fx, era, knowers, blendTrust, trustStage,
    toggleAuto, AUTO_WARN_DAYS, showPicture, converse, startCoin, canCoin, startLesson, canTeach, techStatus, lessonEff, toggleListen, setTarget, warn, visibleOmens, repair, miracle, hint,
    eventView, resolveEvent, lexView, tribeComp, seenComp, realComp, utter, word, aptOf,
    cancelLesson(S) { if (S.lesson) { const st = S.techs[S.lesson.tid]; st.saved = S.lesson.prog * 0.5; log(S, 'sys', `수업을 멈췄다. 진도의 절반은 학생이 기억한다.`); S.lesson = null; } },
    cancelCoin(S) { if (S.coin) { log(S, 'sys', '정의를 멈췄다.'); S.coin = null; } },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CivEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
