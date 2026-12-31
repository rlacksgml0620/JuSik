'use strict';
// 래퍼 시뮬레이션: 규칙 단위 테스트 + 전체 자동 플레이
const assert = require('assert');
const E = require('../rapper/engine.js'), C = require('../rapper/content.js');
const { play } = require('../tools/rapper-sim.js');

// 문구 데이터: 고를 줄은 항상 점수 2·1·0이 하나씩
for (const t of Object.values(C.TOPICS)) for (const b of t.bars) assert.deepStrictEqual(b.slice(1).map((o) => o[1]).sort(), [0, 1, 2], b[0]);
for (const d of C.DISSES) assert.deepStrictEqual(d.slice(2).map((o) => o[1]).sort(), [0, 1, 2], d[0]);
for (const c of C.CROWDS) assert.ok(Object.keys(C.MOVES).every((m) => m in c[1]) && Object.values(c[1]).includes(2));

const fresh = () => E.newGame({ name: 'T', origin: 'poet', seed: 7 });
let s = fresh();
assert.strictEqual(s.stats.lyrics, 22, '출신 보너스');
assert.strictEqual(E.act(s, 'lesson') !== null, true, '돈이 있으면 레슨 가능');
assert.strictEqual(E.blocked(s, 'lesson'), '돈 부족');
assert.strictEqual(E.blocked(s, 'release'), '미발매 곡 없음');

// 행동 세 번이면 다음 주 (이벤트가 있으면 닫은 뒤)
s = fresh();
for (let i = 0; i < 3; i++) E.act(s, 'rest');
while (s.queue.length) { E.eventPick(s, 0); E.closeTop(s); }
assert.strictEqual(s.week, 2); assert.strictEqual(s.slot, 0);

// 곡: 좋은 줄이 나쁜 줄보다 정확히 10점 높음, 발매한 곡은 다시 못 냄
const make = (g) => { const x = fresh(); const k = E.barFor(x, 'rise').opts.findIndex((o) => o[1] === g); return [x, E.makeTrack(x, { beat: 'boombap', topic: 'rise', source: 'free', bar: k })]; };
assert.strictEqual(make(2)[1].track.q - make(0)[1].track.q, 10);
const [x, r] = make(2);
assert.strictEqual(E.release(x, 'ep', [r.track.id], false), null, 'EP는 4곡 필요');
assert.strictEqual(E.release(x, 'single', [r.track.id], true), null, '돈 없이 뮤직비디오 불가');
assert.ok(E.release(x, 'single', [r.track.id], false));
assert.strictEqual(E.unreleased(x).length, 0);

// 저장했다 불러와도 결과가 같음
const a = fresh(), b = JSON.parse(JSON.stringify(a));
E.act(a, 'show'); E.act(b, 'show');
assert.deepStrictEqual(a, b);

// 배틀 중에는 다른 행동 불가
s = fresh(); E.startBattle(s);
assert.strictEqual(E.act(s, 'rest'), null);
for (let i = 0; i < 3; i++) E.battlePick(s, 0);
assert.ok(E.battleEnd(s)); assert.strictEqual(E.blocked(s, 'battle'), '이번 주는 끝');

// 전체 플레이: 항상 엔딩에 도달하고, 잘할수록 팬이 많음
const avg = {};
for (const st of ['random', 'casual', 'smart']) {
  let sum = 0;
  for (let i = 1; i <= 60; i++) { const g = play(st, i); assert.ok(C.ENDINGS[g.end], g.end); assert.ok(g.week <= E.WEEKS); sum += Math.log10(g.fans + 1); }
  avg[st] = sum / 60;
}
assert.ok(avg.random < avg.casual && avg.casual < avg.smart, JSON.stringify(avg));
console.log('rapper.test.js 통과');
