'use strict';
// 문명 게임 엔진 v3: 불변식, 저장/불러오기 결정성, 해독·문법·문장 조립 규칙
const assert = require('assert');
const E = require('../public/civ/engine.js');
const { run } = require('./civ.sim.js');

function check(S) {
  assert(Number.isFinite(S.food) && S.food >= 0, 'food');
  assert(Number.isInteger(S.pop) && S.pop >= 0, 'pop');
  assert(S.ap >= 0 && S.ap <= E.apCap(S), 'ap');
  assert(S.trust >= 0 && S.trust <= 100, 'trust');
  assert(S.people.length <= S.pop || S.pop === 0, 'people <= pop');
  for (const t of E.TECHS) assert(S.techs[t.id].others >= 0, 'others');
  for (const k in S.labor) assert(Number.isFinite(S.labor[k]), 'labor');
  for (const s of S.scenes) for (const t of s.toks) assert(t.w && S.heard[s.lang][t.w] > 0, 'scene token heard');
}
function playTurns(S, n, f) {
  for (let i = 0; i < n && !S.over; i++) {
    if (f) f(S);
    while (S.modal.length) E.resolveEvent(S, S.modal.length && E.eventView(S) ? E.eventView(S).choices.findIndex((c) => !c.disabled) : 0);
    E.endTurn(S);
    let g = 0;
    while (!S.inTurn && !S.over && g++ < 40) { E.advance(S); while (S.modal.length && !S.over) E.resolveEvent(S, E.eventView(S).choices.findIndex((c) => !c.disabled)); }
  }
}
const truthNote = (S, lang, n) => { let k = 0; for (const s of S.scenes) for (const t of s.toks) if (s.lang === lang && !S.notes[lang][t.w] && k < n) { E.setNote(S, lang, t.w, t.c); k++; } };

// 1) 봇으로 끝까지: 불변식, 승리까지 걸리는 턴
{
  const turns = [];
  for (const seed of [11, 12, 13]) {
    const S = run(seed, 400, false, 3);
    check(S);
    assert(S.over && S.over.win, `seed ${seed}: 봇이 이겨야 한다 (${S.turn}턴)`);
    turns.push(S.turn);
  }
  assert(turns.every((t) => t >= 60 && t <= 320), `승리까지 턴 수가 너무 짧거나 길다: ${turns}`);
}

// 2) JSON 저장 후 이어하기 == 그대로 진행 (결정성)
{
  const A = E.newGame(99);
  playTurns(A, 12, (S) => truthNote(S, 'home', 4));
  const B = JSON.parse(JSON.stringify(A));
  playTurns(A, 10, (S) => truthNote(S, 'home', 4));
  playTurns(B, 10, (S) => truthNote(S, 'home', 4));
  assert.strictEqual(JSON.stringify(A), JSON.stringify(B), '저장/불러오기 후 결과가 달라졌다');
  check(A);
}

// 3) 해독: 문장의 모든 단어가 맞아야 ✓, 하나라도 틀리면 '틀렸다', 확인은 해독된 문장에서만
{
  const S = E.newGame(5);
  const s = S.scenes.find((x) => x.toks.length >= 2);
  assert(s, '여러 단어 장면');
  const [a, b] = s.toks;
  E.setNote(S, 'home', a.w, a.c);
  assert.strictEqual(s.st === 'solved', s.toks.length === 1, '한 단어만 적으면 해독되지 않는다');
  const wrongC = E.NATIVE_IDS.find((c) => c !== b.c);
  for (const t of s.toks.slice(1)) E.setNote(S, 'home', t.w, t === b ? wrongC : t.c);
  assert.strictEqual(s.st, 'wrong');
  assert(!S.notes.home[a.w].ok || S.scenes.some((x) => x.st === 'solved' && x.toks.some((t) => t.w === a.w)), '틀린 문장의 단어는 확인되지 않는다');
  const r = E.setNote(S, 'home', b.w, b.c);
  assert.strictEqual(s.st, 'solved');
  assert(r.solved.includes(s.id));
  assert(S.notes.home[a.w].ok && S.notes.home[b.w].ok, '해독된 문장의 단어는 확인된다');
  // 다시 틀리게 바꾸면 확인이 풀린다
  E.setNote(S, 'home', b.w, wrongC);
  assert(!S.notes.home[b.w].ok);
}

// 4) 문장 렌더링: 어순·수식·부정·물음 규칙
{
  const S = E.newGame(7);
  const L = S.langs.home;
  const w = (c) => L.w[c];
  Object.assign(L, { order: 'SVO', mod: 'post', neg: 'pre', q: 'pre' });
  const toks = E.render(S, 'home', ['big', 'animal', 'child', 'see', 'no'], true).map((t) => t.c);
  assert.deepStrictEqual(toks, ['q', 'animal', 'big', 'no', 'see', 'child']);
  Object.assign(L, { order: 'OSV', mod: 'pre', neg: 'post', q: 'post' });
  assert.deepStrictEqual(E.render(S, 'home', ['big', 'animal', 'child', 'see', 'no'], true).map((t) => t.c), ['child', 'big', 'animal', 'see', 'no', 'q']);
  assert.deepStrictEqual(E.render(S, 'home', ['fire', 'big', 'good'], false).map((t) => t.c), ['fire', 'big', 'good'], '끝의 형용사는 서술어');
  assert(w('fire'));
}

// 5) 문장 평가: 정답 = 100%, 순서가 틀리면 감점, 엉뚱한 단어는 반응으로 드러난다
{
  const S = E.newGame(8);
  const cs = ['we', 'food', 'give'];
  const right = E.render(S, 'home', cs, false).map((t) => t.w);
  assert.strictEqual(E.evaluate(S, 'home', cs, false, right).u, 1);
  const rev = right.slice().reverse();
  const rr = E.evaluate(S, 'home', cs, false, rev);
  assert(rr.u < 1 && rr.orderBad, '순서가 틀리면 감점');
  const wrong = right.map((x) => (x === S.langs.home.w.give ? S.langs.home.w.fire : x));
  const rw = E.evaluate(S, 'home', cs, false, wrong);
  assert(rw.u < 0.8 && rw.wrong[0].c === 'fire' && rw.missing.includes('give'));
  assert(E.reaction(S, rw, '그').some((x) => x.includes('🔥')), '엉뚱한 단어에 대한 반응');
  // 노트가 비어 있으면 자동 조립은 아무것도 못 채운다
  assert(E.autoCompose(S, 'home', cs, false).every((t) => !t.w || S.notes.home[t.w]));
}

// 6) 문법 노트 검증: 참값이면 ok, 틀린 값이면 bad
{
  const S = E.newGame(9);
  for (let i = 0; i < 8; i++) E.observe(Object.assign(S, { ap: 9 }));
  truthNote(S, 'home', 999);
  const solved = S.scenes.filter((s) => s.st === 'solved').length;
  assert(solved > 5);
  E.setGram(S, 'home', 'order', S.langs.home.order);
  const ok = E.gramCheck(S, 'home', 'order');
  assert(ok.state === 'ok' || ok.state === 'none');
  const wrongOrder = ['SOV', 'SVO', 'VSO', 'OSV'].find((o) => o !== S.langs.home.order);
  E.setGram(S, 'home', 'order', wrongOrder);
  const bad = E.gramCheck(S, 'home', 'order');
  assert(bad.state === 'bad' || ok.state === 'none', '틀린 어순은 해독한 문장과 어긋나야 한다');
}

// 7) 수업: 노트 없이 설명하면 막히고, 맞게 설명하면 진행된다
{
  const S = E.newGame(21);
  S.trust = 60; S.ap = 9; S.modal = [];
  const p = S.people.find((x) => E.ageOf(S, x) >= 14);
  const r = E.startLesson(S, 'oral', p.id, []);
  assert(r.ok);
  const L = () => S.lessons[0];
  for (let d = 0; d < 60; d++) E.step(S);
  assert(L() && L().why && L().students[0].prog === 0, '아무 말도 못 하면 수업이 막힌다');
  S.ap = 9;
  E.reexplain(S, L().id, E.render(S, 'home', E.TECH.oral.c, false).map((t) => t.w));
  for (let d = 0; d < 30; d++) E.step(S);
  assert(!L() || L().students[0].prog > 0, '맞게 설명하면 수업이 진행된다');
  // 새 단어가 필요한 기술은 그 단어 없이 막힌다
  S.lessons = []; S.ap = 9;
  E.startLesson(S, 'counting', p.id, E.render(S, 'home', ['hand', 'many'], false).map((t) => t.w));
  for (let d = 0; d < 30; d++) E.step(S);
  assert(L() && /수/.test(L().why || ''), '수(數)라는 말이 없으면 막힌다');
}

// 7b) 여러 학생, 학생 상한, 이미 아는 기술을 모르는 사람에게 다시 가르치기, 단어 직접 가르치기
{
  const S = E.newGame(22);
  S.trust = 60; S.ap = 9; S.modal = [];
  const kids = S.people.filter((x) => E.ageOf(S, x) >= 6).map((x) => x.id);
  S.pop = 27;
  const cap = E.classCap(S);
  assert(cap >= 1 && cap <= 2);
  assert(!E.startLesson(S, 'oral', kids.slice(0, cap + 1), []).ok, '학생 상한을 넘으면 안 된다');
  S.pop = 130;
  assert(E.classCap(S) >= 4, '인구가 늘면 학생을 더 받는다');
  const words = E.render(S, 'home', E.TECH.oral.c, false).map((t) => t.w);
  assert(E.startLesson(S, 'oral', kids.slice(0, 3), words).ok);
  assert.strictEqual(S.lessons[0].students.length, 3);
  // 다른 사람이 이미 아는 기술도 모르는 사람에게 가르칠 수 있다
  const S2 = E.newGame(23); S2.trust = 60; S2.ap = 9; S2.modal = [];
  S2.techs.oral.st = 'est'; S2.techs.oral.others = 3;
  const a = S2.people.find((x) => E.ageOf(S2, x) >= 14);
  a.knows.push('oral');
  assert(E.canTeach(S2, 'oral').ok && E.canTeach(S2, 'oral').known, '정착한 기술도 다시 가르칠 수 있다');
  const kid = S2.people.find((x) => E.ageOf(S2, x) >= 6 && !x.knows.includes('oral'));
  E.startLesson(S2, 'oral', kid.id, E.render(S2, 'home', E.TECH.oral.c, false).map((t) => t.w));
  for (let d = 0; d < 2000 && S2.lessons.length; d++) E.step(S2);
  assert(kid.knows.includes('oral') || !S2.people.includes(kid), '학생이 결국 배운다');
  assert(!E.teachable(S2, 'oral').some((x) => x.id === a.id), '이미 아는 사람은 학생이 될 수 없다');
  // 새 말을 한 사람에게 가르친다
  S2.coined.number = { word: 'zz', share: 0.1, day: 0 }; S2.ap = 9;
  const q = S2.people.find((x) => E.ageOf(S2, x) >= 6);
  assert(E.teachWord(S2, q.id, 'number').ok && q.coined.includes('number'));
  assert(!E.teachWord(S2, q.id, 'number').ok);
}

// 7c) 건물과 집: 설명이 통해야 짓기 시작하고, 시간이 지나면 완공된다
{
  const S = E.newGame(24);
  S.trust = 60; S.ap = 9; S.modal = [];
  assert(!E.startBuild(S, 'h', 1, []).ok, '정착 기술 없이는 움집을 지을 수 없다');
  S.techs.settlement.st = 'est'; S.techs.settlement.others = 5;
  const bad = E.startBuild(S, 'h', 1, []);
  assert(!bad.ok && S.projects.length === 0, '아무 말도 안 하면 짓지 않는다');
  S.ap = 9;
  const ok = E.startBuild(S, 'h', 1, E.render(S, 'home', E.HOUSES[1].c, false).map((t) => t.w));
  assert(ok.ok && S.projects.length === 1);
  for (let d = 0; d < 1500 && S.projects.length; d++) E.step(S);
  assert.strictEqual(S.house, 1, '움집 완공');
  assert(E.fx(S).winter > 0, '집 효과가 적용된다');
  // 그림은 한 턴에 한 번
  S.ap = 9;
  assert(E.showPicture(S, 'water').ok);
  assert(!E.showPicture(S, 'fire').ok, '그림은 턴당 한 번');
}

// 7d) 언어는 매 게임 다르다
{
  const a = E.newGame(101).langs.home, b = E.newGame(202).langs.home;
  const same = E.NATIVE_IDS.filter((c) => a.w[c] === b.w[c]).length;
  assert(same < 5, '단어가 게임마다 다르다');
  const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => E.newGame(s).langs.home.order));
  assert(orders.size >= 2, '어순이 게임마다 다르다');
  assert(E.newGame(5).people.length >= 15, '이름 있는 부족민이 많다');
  assert(E.namedCap({ pop: 30 }) >= 20, '인구 30이면 이름 있는 사람이 20명 넘게');
}

// 8) 인구 조건: 문자는 인구가 적으면 가르칠 수 없다
{
  const S = E.newGame(31);
  for (const id of ['counting', 'pottery', 'agriculture', 'settlement', 'calendar']) S.techs[id].st = 'est';
  S.pop = 30;
  assert(!E.canTeach(S, 'writing').ok);
  S.pop = 150;
  assert(E.canTeach(S, 'writing').ok || /선행/.test(E.canTeach(S, 'writing').msg));
}

// 9) 이야기: 모든 구절을 듣고 해독하면 신화가 열린다
{
  const S = E.newGame(41);
  const st = E.STORIES[0];
  let guard = 0;
  while ((S.storyHeard[st.id] || 0) < st.lines.length && guard++ < 200) {
    S.modal = [{ key: 'dream' }]; E.resolveEvent(S, 0);
  }
  truthNote(S, 'home', 999);
  assert(S.myths.includes(st.id), '이야기를 모두 해독하면 신화가 열린다');
}

// 10) 자동 경고 / 자동 수리
{
  const S = E.newGame(51);
  S.trust = 60; S.modal = []; S.auto.warn = true;
  S.forecast = [{ id: 9001, type: 'winter', day: S.day + 60, warned: false, prep: false }];
  playTurns(S, 1);
  assert(S.forecast.length === 0 || S.forecast[0].warned || S.log.some((e) => /경고/.test(e.text)), '자동 경고');
  const T = E.newGame(52);
  T.trust = 60; T.modal = []; T.auto.repair = true;
  for (const id of ['pottery', 'settlement', 'agriculture', 'copper', 'bronze']) { T.techs[id].st = 'est'; T.techs[id].others = 5; }
  T.integrity = 40; T.ap = 9;
  playTurns(T, 1);
  assert(T.integrity > 40, '자동 수리');
}

console.log('civ tests ok');
