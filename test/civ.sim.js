'use strict';
// 자동 플레이어로 문명 게임 v3를 끝까지 돌려 보고 진행 속도를 출력한다.
// 봇은 사람처럼 "턴마다 몇 개의 단어만 알아낸다" — 들은 장면에서 정답을 엿보되, 한 턴에 skill개까지만 적는다.
const E = require('../public/civ/engine.js');

function learn(S, lang, skill) {
  let budget = skill;
  const scenes = S.scenes.filter((s) => s.lang === lang && s.st !== 'solved').sort((a, b) => a.toks.length - b.toks.length);
  for (const s of scenes) {
    for (const t of s.toks) {
      if (budget <= 0) return;
      const n = S.notes[lang][t.w];
      if (n && n.c === t.c) continue;
      // 가끔 틀린 짐작을 적었다가 나중에 고친다
      const C = E.CONCEPT[t.c];
      if (!n && C.conf && C.conf.length && Math.random() < 0.15) E.setNote(S, lang, t.w, C.conf[0]);
      else E.setNote(S, lang, t.w, t.c);
      budget--;
    }
  }
}
function words(S, cs, q, lang) { return E.autoCompose(S, lang || 'home', cs, q).map((t) => t.w); }

function bot(S, skill) {
  let guard = 0;
  while (S.modal.length && guard++ < 10) {
    const v = E.eventView(S); if (!v) break;
    let i = v.choices.findIndex((c) => !c.disabled && c.say);
    if (i < 0) i = v.choices.findIndex((c) => !c.disabled);
    E.resolveEvent(S, Math.max(0, i));
  }
  if (S.over || !S.inTurn) return;
  learn(S, 'home', skill);
  if (S.langs.nb) learn(S, 'nb', Math.ceil(skill / 2));
  // 문법: 해독한 장면이 쌓이면 참값을 적어 본다(사람이 추론하는 것을 흉내)
  if (S.stats.solved >= 4) for (const f of ['order', 'mod', 'neg', 'q']) if (S.gram.home[f] !== S.langs.home[f]) { E.setGram(S, 'home', f, S.langs.home[f]); if (E.gramCheck(S, 'home', f).state !== 'ok') E.setGram(S, 'home', f, null); }
  if (S.langs.nb) for (const f of ['order', 'mod', 'neg']) if (S.gram.nb[f] !== S.langs.nb[f] && S.scenes.some((s) => s.lang === 'nb' && s.st === 'solved')) E.setGram(S, 'nb', f, S.langs.nb[f]);
  for (const o of E.visibleOmens(S)) if (!o.warned && o.day - S.day < E.turnDays(S) + 20) E.warn(S, o.id, words(S, E.OMENS[o.type].c));
  if (S.camp) {
    const intent = S.camp.mood < 50 ? 'peace' : 'trade';
    E.campSpeak(S, intent, words(S, E.CAMP_SAY[intent].cs, false, 'nb'));
  }
  const anyone = S.people.filter((p) => E.ageOf(S, p) >= 6).sort((a, b) => E.aptOf(S, b) - E.aptOf(S, a));
  for (const L of S.lessons.slice()) {
    if (!L.why) continue;
    const T = E.TECH[L.tid];
    // 막힌 학생에게 모르는 새 말을 직접 가르친다
    let fixed = false;
    for (const x of L.students) {
      const p = S.people.find((q) => q.id === x.pid);
      const miss = p && T.c.find((c) => !E.CONCEPT[c].native && S.coined[c] && !p.coined.includes(c));
      if (miss && S.ap >= 1) { E.teachWord(S, p.id, miss); fixed = true; }
    }
    if (!fixed && L.stall > 0) E.reexplain(S, L.id, words(S, T.c));
  }
  let guardL = 0;
  while (S.lessons.length < E.lessonCap(S) && S.trust >= 25 && S.ap >= 3 && guardL++ < 4) {
    const cands = E.TECHS.filter((t) => E.canTeach(S, t.id).ok && t.c.every((c) => !E.CONCEPT[c].native ? S.coined[c] : true))
      .sort((a, b) => (E.knownTech(S, a.id) - E.knownTech(S, b.id)) || a.e - b.e || a.days - b.days);
    if (!cands.length) break;
    const t = cands[0];
    const studs = E.teachable(S, t.id).sort((a, b) => E.aptOf(S, b) - E.aptOf(S, a)).slice(0, E.classCap(S)).map((p) => p.id);
    if (!E.startLesson(S, t.id, studs, words(S, t.c)).ok) break;
  }
  // 건물과 집
  if (S.ap >= 4 && S.projects.length < E.projCap(S)) {
    const v = E.buildView(S);
    if (v.next && v.next.chk.ok) E.startBuild(S, 'h', v.next.id, words(S, E.HOUSES[v.next.id].c));
    else { const b = v.list.find((x) => x.chk.ok && x.c.every((c) => E.CONCEPT[c].native || S.coined[c])); if (b) E.startBuild(S, 'b', b.id, words(S, b.c)); }
  }
  if (S.coin && S.coin.why && S.coin.stall > 0) E.reexplainCoin(S, words(S, E.CONCEPT[S.coin.cid].parts));
  if (!S.coin && S.trust >= 30 && anyone.length) {
    for (const c of E.COINED_IDS) if (E.canCoin(S, c).ok) { E.startCoin(S, c, anyone[0].id, words(S, E.CONCEPT[c].parts)); break; }
  }
  if (S.integrity < 75) E.repair(S);
  if (S.trust < 25 && S.ap >= 6) E.miracle(S);
  if (E.fx(S).research > 0.3 && S.ap >= 5) E.hint(S);
  const unk = E.PIC_IDS.find((c) => { const w = E.wordOf(S, 'home', c); const n = S.notes.home[w]; return !n || !n.ok; });
  if (unk && S.ap >= 5) E.showPicture(S, unk);
  while (S.ap >= 2) {
    if (false) {}
    else if (S.ap >= 1 && anyone.length) E.talk(S, anyone[Math.floor(Math.random() * anyone.length)].id);
    else E.observe(S);
  }
  const F = E.fx(S);
  if (F.farmUnlock) { S.target.farm = 0.6; S.target.gather = 0.1; S.target.hunt = 0.1; }
  if (F.unlockStudy) S.target.study = 0.08;
  E.endTurn(S);
}

function run(seed, maxTurns, verbose, skill) {
  skill = skill || Number(process.env.SKILL || 4);
  const S = E.newGame(seed);
  let lastEra = -1;
  while (S.turn < maxTurns && !S.over) {
    bot(S, skill);
    let g = 0;
    while (!S.inTurn && !S.over && g++ < 50) { E.advance(S); if (S.modal.length) bot(S, skill); }
    if (S.over) break;
    const e = E.era(S);
    if (verbose && (S.turn % 10 === 0 || e !== lastEra)) {
      if (e !== lastEra) console.log(`  >> ${E.ERAS[e]} @ ${S.turn}턴 ${E.dateStr(S.day)}`);
      lastEra = e;
      console.log(`T${S.turn} ${E.dateStr(S.day)} 인구 ${S.pop} 식량 ${Math.round(S.food)} 신뢰 ${S.trust.toFixed(0)} 무결 ${S.integrity.toFixed(0)} ⚡${S.ap} 단어✓ ${E.okCount(S)} 새말 ${Object.keys(S.coined).length} 기술 ${E.TECHS.filter((t) => S.techs[t.id].st === 'est').length} 신화 ${S.myths.length} 목표 ${Object.keys(S.missions).length} 명 ${S.people.length} 수업 ${S.lessons.map((L) => L.tid + 'x' + L.students.length).join(',')} 건물 ${Object.keys(S.built).length} 집 ${S.house}`);
    }
  }
  return S;
}

if (require.main === module) {
  const seeds = process.argv[2] ? [Number(process.argv[2])] : [1, 2, 3, 4, 5, 6, 7, 8];
  for (const s of seeds) {
    const S = run(s, 400, seeds.length === 1);
    const est = E.TECHS.filter((t) => S.techs[t.id].st === 'est').length;
    console.log(`seed ${s}: ${S.over ? (S.over.win ? 'WIN' : 'LOSE:' + S.over.key) : 'timeout'} ${S.turn}턴 ${E.dateStr(S.day)} 인구 ${S.pop}(최대 ${S.stats.peakPop}) 기술 ${est}/${E.TECHS.length} 소실 ${S.stats.lost} 단어✓ ${E.okCount(S)} 신화 ${S.myths.length} 목표 ${Object.keys(S.missions).length}/${E.MISSIONS.length} 시대 ${E.ERAS[E.era(S)]}`);
  }
}
module.exports = { run, bot };
