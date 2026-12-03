'use strict';
// 자동 플레이어로 문명 게임을 끝까지 돌려 보고 진행 속도를 출력한다
const E = require('../public/civ/engine.js');

function bot(S) {
  // 사건: 가능한 첫 선택지
  let guard = 0;
  while (S.modal.length && guard++ < 10) {
    const v = E.eventView(S); if (!v) break;
    let i = v.choices.findIndex((c) => !c.disabled && (!c.comp || c.comp > 50));
    if (i < 0) i = v.choices.findIndex((c) => !c.disabled);
    E.resolveEvent(S, Math.max(0, i));
  }
  if (S.over) return;
  for (const o of E.visibleOmens(S)) if (!o.warned && S.energy > 40) E.warn(S, o.id);
  const adults = S.people.filter((p) => E.ageOf(S, p) >= 14).sort((a, b) => E.aptOf(S, b) - E.aptOf(S, a));
  const anyone = S.people.slice().sort((a, b) => E.aptOf(S, b) - E.aptOf(S, a));
  if (!S.lesson && S.trust >= 25 && anyone.length) {
    const cands = E.TECHS.filter((t) => E.canTeach(S, t.id).ok).map((t) => {
      const eff = E.lessonEff(S, t.id, adults[0] || anyone[0]);
      return { t, min: Math.min(...eff) };
    }).filter((x) => x.min >= 0.3).sort((a, b) => a.t.e - b.t.e || b.min - a.min);
    if (cands.length) E.startLesson(S, cands[0].t.id, (adults[0] || anyone[0]).id);
  }
  if (!S.coin && S.trust >= 20 && anyone.length) {
    for (const c of E.COINED_IDS) if (E.canCoin(S, c).ok) { E.startCoin(S, c, anyone[0].id); break; }
  }
  if (S.energy > 30) {
    const pics = E.NATIVE_IDS.filter((c) => E.CONCEPT[c].pic && E.seenComp(S, c) < 0.7);
    if (pics.length) E.showPicture(S, pics[0]);
    else if (anyone.length) E.converse(S, anyone[0].id);
  }
  if (S.energy > 60 && E.fx(S).research > 0.3) E.hint(S);
  if (S.integrity < 70) E.repair(S);
  if (S.trust < 25 && S.energy > 70) E.miracle(S);
  const F = E.fx(S);
  if (F.farmUnlock) { S.target.farm = 0.6; S.target.gather = 0.1; S.target.hunt = 0.1; }
  if (F.unlockStudy) S.target.study = 0.08;
}

function run(seed, years, verbose) {
  const S = E.newGame(seed);
  S.utterGap = 30;
  let lastEra = -1;
  for (let d = 0; d < years * 360 && !S.over; d++) {
    bot(S);
    E.step(S);
    if (verbose && S.day % 3600 === 0) {
      console.log(`${E.dateStr(S.day)} 인구 ${S.pop} 식량 ${Math.round(S.food)} 신뢰 ${S.trust.toFixed(0)} 무결 ${S.integrity.toFixed(0)} 문법 ${S.grammar.toFixed(2)} 시대 ${E.ERAS[E.era(S)]} 단어 ${E.NATIVE_IDS.filter((c) => E.realComp(S, c) > 0.5).length}+${Object.keys(S.coined).length} 기술 ${E.TECHS.filter((t) => S.techs[t.id].st === 'est').length} ${S.lesson ? '수업:' + S.lesson.tid + ':' + S.lesson.prog.toFixed(2) + (S.lesson.why || '') : ''}`);
    }
    const e = E.era(S);
    if (verbose && e !== lastEra) { lastEra = e; console.log(`  >> ${E.ERAS[e]} @ ${E.dateStr(S.day)}`); }
  }
  return S;
}

if (require.main === module) {
  const seeds = process.argv[2] ? [Number(process.argv[2])] : [1, 2, 3, 4, 5, 6, 7, 8];
  for (const s of seeds) {
    const S = run(s, 600, seeds.length === 1);
    const est = E.TECHS.filter((t) => S.techs[t.id].st === 'est').length;
    console.log(`seed ${s}: ${S.over ? (S.over.win ? 'WIN' : 'LOSE:' + S.over.key) : 'timeout'} ${E.dateStr(S.day)} 인구 ${S.pop}(최대 ${S.stats.peakPop}) 기술 ${est}/${E.TECHS.length} 소실 ${S.stats.lost} 실패 ${S.stats.fails} 착각 ${S.stats.misheard} 시대 ${E.ERAS[E.era(S)]}`);
  }
}
module.exports = { run, bot };
