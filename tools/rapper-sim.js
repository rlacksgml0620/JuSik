'use strict';
// 래퍼 게임 밸런스 확인: 전략별로 자동 플레이해 엔딩 분포를 출력합니다.
// 사용법: node tools/rapper-sim.js [판 수]
const E = require('../rapper/engine.js'), C = require('../rapper/content.js');
const has = (s, id) => s.items.includes(id);

function resolve(s, acc, r) { // acc: 라임 고르기 정답률
  const good = (grades) => { const best = grades.indexOf(Math.max(...grades)); return r() < acc ? best : Math.floor(r() * grades.length); };
  let guard = 0;
  while (s.queue.length) {
    if (++guard > 200) throw new Error('대기열이 끝나지 않음');
    const q = s.queue[0];
    if (q.t === 'battle') { if (q.done) E.battleEnd(s); else E.battlePick(s, good(q.rounds[q.i].opts.map((o) => o[1]))); }
    else if (q.t === 'fest') { if (q.i >= 3) E.festEnd(s); else { const ks = Object.keys(C.MOVES), c = C.CROWDS[q.rounds[q.i]][1]; E.festPick(s, ks[good(ks.map((k) => c[k]))]); } }
    else if (q.t === 'event' && !q.res) E.eventPick(s, Math.floor(r() * 2));
    else E.closeTop(s);
  }
}
function step(s, strat, r) {
  const can = (a) => !E.blocked(s, a);
  if (strat === 'random') {
    const k = Object.keys(E.ACTIONS).filter(can); const x = r();
    if (x < 0.12 && can('track')) return track(s, r, 0.33, false);
    if (x < 0.2 && can('release')) return void E.release(s, 'single', [E.unreleased(s)[0].id], false);
    return void E.act(s, k[Math.floor(r() * k.length)]);
  }
  const smart = strat === 'smart';
  if (smart) {
    for (const i of ['mic', 'pillow', 'speaker', 'manager', 'coach', 'chain']) { const it = C.ITEMS.find((x) => x.id === i); if (!has(s, i) && s.money > it.price + 60) E.buy(s, i); }
    if (s.home < 3 && s.money > C.HOMES[s.home + 1].price * 1.4) E.buy(s, 'home');
  }
  if (s.energy < 30 || s.mental < 30) return void E.act(s, 'rest');
  if (s.money < 15) return void E.act(s, can('job') ? 'job' : 'rest');
  const un = E.unreleased(s);
  const kind = smart && un.length >= 8 ? 'lp' : un.length >= 4 ? 'ep' : null;
  if (kind && can('release') && (kind === 'lp' || s.week % 16 < 10)) return void E.release(s, kind, un.slice(0, E.KINDS[kind].n).map((t) => t.id), s.money > 300);
  if (un.length && r() < 0.12 && can('release')) return void E.release(s, 'single', [un[un.length - 1].id], s.money > 400);
  if (r() < (s.week > 5 ? 0.34 : 0.12) && can('track')) return track(s, r, smart ? 0.9 : 0.6, smart);
  const low = Object.keys(s.stats).sort((a, b) => s.stats[a] - s.stats[b])[0];
  if (smart && s.money > 250 && can('lesson')) return void E.act(s, 'lesson');
  if (r() < 0.3 && can('show')) return void E.act(s, 'show');
  if (r() < 0.1) return void E.act(s, 'sns');
  if (r() < 0.12) return void E.act(s, 'crew');
  if (r() < 0.12 && can('battle')) return void E.startBattle(s);
  const a = { lyrics: 'write', flow: 'flow', voice: 'voice', stage: 'show' }[low];
  E.act(s, can(a) ? a : 'rest');
}
function track(s, r, acc, smart) {
  const beats = Object.keys(C.BEATS), beat = smart && r() < 0.6 ? s.trend : beats[Math.floor(r() * 5)];
  const topic = smart ? C.BEATS[beat].best[Math.floor(r() * 2)] : Object.keys(C.TOPICS)[Math.floor(r() * 6)];
  const o = E.barFor(s, topic).opts, best = o.findIndex((x) => x[1] === 2);
  E.makeTrack(s, { beat, topic, source: smart && s.money > 900 ? 'pro' : s.money > 120 ? 'buy' : 'free', bar: r() < acc ? best : Math.floor(r() * 3) });
}
function play(strat, seed) {
  const s = E.newGame({ name: 'T', origin: Object.keys(C.ORIGINS)[seed % 4], seed });
  let x = seed * 9973 + 1; const r = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  let guard = 0;
  while (!s.end) {
    if (++guard > 5000) throw new Error('게임이 끝나지 않음 seed=' + seed);
    step(s, strat, r); resolve(s, strat === 'smart' ? 0.9 : strat === 'casual' ? 0.65 : 0.33, r);
    for (const k of ['money', 'fans', 'energy', 'mental', 'buzz', 'respect']) if (!Number.isFinite(s[k])) throw new Error(k + ' 값 이상');
  }
  return s;
}
module.exports = { play };
if (require.main === module) {
  const N = +process.argv[2] || 300, med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  for (const st of ['random', 'casual', 'smart']) {
    const g = Array.from({ length: N }, (_, i) => play(st, i + 1)), e = {};
    g.forEach((s) => { e[s.end] = (e[s.end] || 0) + 1; });
    console.log(st, '| 팬', med(g.map((s) => s.fans)), '| 돈', med(g.map((s) => s.money)), '| 리스펙', med(g.map((s) => Math.round(s.respect))), '| 능력치', med(g.map((s) => Math.round(E.skill(s)))), '| 1위 주', med(g.map((s) => s.wins)), '| 완성도 최고', med(g.map((s) => Math.max(0, ...s.tracks.map((t) => t.q)))),
      '| 연차별 팬', [16, 32].map((w) => med(g.map((s) => s.hist[w] || 0))).join('/'), '\n   ', JSON.stringify(e));
  }
}
