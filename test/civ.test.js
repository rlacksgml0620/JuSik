'use strict';
// 문명 게임 엔진: 불변식, 저장/불러오기 결정성, 핵심 규칙
const assert = require('assert');
const E = require('../public/civ/engine.js');
const { bot } = require('./civ.sim.js');

function check(S) {
  assert(Number.isFinite(S.food) && S.food >= 0, 'food');
  assert(Number.isInteger(S.pop) && S.pop >= 0, 'pop');
  assert(S.energy >= 0 && S.energy <= E.ENERGY_MAX + 1e-9, 'energy');
  assert(S.trust >= 0 && S.trust <= 100, 'trust');
  assert(S.people.length <= S.pop || S.pop === 0, 'people <= pop');
  for (const t of E.TECHS) assert(S.techs[t.id].others >= 0, 'others');
  const lv = 0; for (const k in S.labor) assert(Number.isFinite(S.labor[k]), 'labor');
}

// 1) 여러 시드로 80년 — 불변식 유지
for (const seed of [11, 12, 13]) {
  const S = E.newGame(seed);
  for (let d = 0; d < 360 * 80 && !S.over; d++) { bot(S); E.step(S); if (d % 97 === 0) check(S); }
  check(S);
}

// 2) JSON 저장 후 이어하기 == 그대로 진행 (결정성)
{
  const A = E.newGame(99);
  for (let d = 0; d < 360 * 15; d++) { bot(A); E.step(A); }
  const B = JSON.parse(JSON.stringify(A));
  for (let d = 0; d < 360 * 10; d++) { bot(A); E.step(A); bot(B); E.step(B); }
  assert.strictEqual(JSON.stringify(A), JSON.stringify(B), '저장/불러오기 후 결과가 달라졌다');
}

// 3) 말이 안 통하면 수업이 진행되지 않는다
{
  const S = E.newGame(5);
  S.modal = []; S.trust = 60; S.energy = 100;
  const p = S.people.find((x) => E.ageOf(S, x) >= 16);
  const r = E.startLesson(S, 'counting', p.id);
  assert(r.ok, r.msg);
  for (let d = 0; d < 120; d++) { S.energy = 100; E.step(S); }
  assert(S.lesson && S.lesson.prog === 0, '“수” 개념 없이 수 세기 수업이 진행되면 안 된다');
}

// 4) 인구 조건
{
  const S = E.newGame(6);
  for (const t of E.TECHS) if (t.id !== 'writing') S.techs[t.id].st = 'est';
  S.pop = 50;
  assert(!E.canTeach(S, 'writing').ok, '인구 100 미만에서는 문자를 가르칠 수 없다');
  S.pop = 150;
  assert(E.canTeach(S, 'writing').ok);
}

// 5) 착각: 그림을 보여줬을 때 틀린 단어를 믿을 수 있고, 듣다 보면 바로잡힌다
{
  let found = false;
  for (let seed = 0; seed < 60 && !found; seed++) {
    const S = E.newGame(seed); S.modal = [];
    let wrong = false;
    for (let i = 0; i < 2; i++) { S.energy = 100; S.lex.water.pic = null; E.showPicture(S, 'water'); if (S.lex.water.g && S.lex.water.g !== E.word(S, 'water')) wrong = true; }
    if (wrong) {
      found = true;
      for (let d = 0; d < 360 * 4; d++) { S.modal = []; E.step(S); }
      assert.strictEqual(S.lex.water.g, E.word(S, 'water'), '착각은 결국 바로잡혀야 한다');
    }
  }
  assert(found, '착각이 한 번도 일어나지 않았다');
}

// 6) 자동 경고 / 자동 수리
{
  const S = E.newGame(21); S.modal = []; S.trust = 60;
  E.toggleAuto(S, 'warn'); E.toggleAuto(S, 'repair');
  S.forecast = [{ id: 9991, type: 'flood', day: S.day + 100, warned: false, prep: false }];
  S.genYear = 99;
  S.energy = 100; E.step(S);
  assert(S.forecast.find((o) => o.id === 9991).warned, '120일 안의 일은 자동으로 경고해야 한다');
  S.techs.bronze.st = 'est'; S.techs.bronze.others = 5; S.integrity = 45; S.energy = 100; S.modal = [];
  E.step(S);
  assert(S.integrity > 50, '청동이 있으면 자동으로 고쳐야 한다');
  const before = S.integrity; S.integrity = 45; S.energy = 100; E.step(S);
  assert(S.integrity < 46, '재사용 대기 중에는 고치지 않는다');
}

console.log('civ tests ok');
