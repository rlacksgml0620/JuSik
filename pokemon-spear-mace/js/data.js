'use strict';
// ===== 타입 =====
const TYPES = {
  normal: { n: '노말', c: '#a8a878' }, fire: { n: '불꽃', c: '#f08030' }, water: { n: '물', c: '#6890f0' },
  grass: { n: '풀', c: '#78c850' }, electric: { n: '전기', c: '#f8d030' }, ice: { n: '얼음', c: '#98d8d8' },
  fighting: { n: '격투', c: '#c03028' }, poison: { n: '독', c: '#a040a0' }, ground: { n: '땅', c: '#e0c068' },
  flying: { n: '비행', c: '#a890f0' }, psychic: { n: '에스퍼', c: '#f85888' }, bug: { n: '벌레', c: '#a8b820' },
  rock: { n: '바위', c: '#b8a038' }, ghost: { n: '고스트', c: '#705898' }, dragon: { n: '드래곤', c: '#7038f8' },
  dark: { n: '악', c: '#705848' }, steel: { n: '강철', c: '#b8b8d0' }, fairy: { n: '페어리', c: '#ee99ac' },
};
// 공격 타입 -> [효과굉장, 효과별로, 효과없음]
const CHART = {
  normal: [[], ['rock', 'steel'], ['ghost']],
  fire: [['grass', 'ice', 'bug', 'steel'], ['fire', 'water', 'rock', 'dragon'], []],
  water: [['fire', 'ground', 'rock'], ['water', 'grass', 'dragon'], []],
  grass: [['water', 'ground', 'rock'], ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'], []],
  electric: [['water', 'flying'], ['electric', 'grass', 'dragon'], ['ground']],
  ice: [['grass', 'ground', 'flying', 'dragon'], ['fire', 'water', 'ice', 'steel'], []],
  fighting: [['normal', 'ice', 'rock', 'dark', 'steel'], ['poison', 'flying', 'psychic', 'bug', 'fairy'], ['ghost']],
  poison: [['grass', 'fairy'], ['poison', 'ground', 'rock', 'ghost'], ['steel']],
  ground: [['fire', 'electric', 'poison', 'rock', 'steel'], ['grass', 'bug'], ['flying']],
  flying: [['grass', 'fighting', 'bug'], ['electric', 'rock', 'steel'], []],
  psychic: [['fighting', 'poison'], ['psychic', 'steel'], ['dark']],
  bug: [['grass', 'psychic', 'dark'], ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'], []],
  rock: [['fire', 'ice', 'flying', 'bug'], ['fighting', 'ground', 'steel'], []],
  ghost: [['psychic', 'ghost'], ['dark'], ['normal']],
  dragon: [['dragon'], ['steel'], ['fairy']],
  dark: [['psychic', 'ghost'], ['fighting', 'dark', 'fairy'], []],
  steel: [['ice', 'rock', 'fairy'], ['fire', 'water', 'electric', 'steel'], []],
  fairy: [['fighting', 'dragon', 'dark'], ['fire', 'poison', 'steel'], []],
};
function typeEff(atk, defTypes) {
  let m = 1; const c = CHART[atk];
  for (const d of defTypes) { if (c[0].includes(d)) m *= 2; else if (c[1].includes(d)) m *= 0.5; else if (c[2].includes(d)) m *= 0; }
  return m;
}

// ===== 기술 =====
// [id, 이름, 타입, 분류(p/s/x), 위력, 명중(0=필중), PP, 효과, 우선도]
// 효과: brn/par/psn/tox/slp/frz/conf/flinch:확률 | st:[대상(s/f),능력,단계,확률] | drain/recoil/heal | crit | sun/rain | trap | protect
const MOVE_LIST = [
  // 노말
  ['tackle', '몸통박치기', 'normal', 'p', 40, 100, 35], ['scratch', '할퀴기', 'normal', 'p', 40, 100, 35],
  ['quickattack', '전광석화', 'normal', 'p', 40, 100, 30, null, 1], ['headbutt', '박치기', 'normal', 'p', 70, 100, 15, { flinch: 30 }],
  ['bodyslam', '누르기', 'normal', 'p', 85, 100, 15, { par: 30 }], ['doubleedge', '이판사판태클', 'normal', 'p', 120, 100, 15, { recoil: 1 / 3 }],
  ['swift', '스피드스타', 'normal', 's', 60, 0, 20], ['hypervoice', '하이퍼보이스', 'normal', 's', 90, 100, 10],
  ['extremespeed', '신속', 'normal', 'p', 80, 100, 5, null, 2], ['growl', '울음소리', 'normal', 'x', 0, 100, 40, { st: ['f', 'atk', -1] }],
  ['tailwhip', '꼬리흔들기', 'normal', 'x', 0, 100, 30, { st: ['f', 'def', -1] }], ['swordsdance', '칼춤', 'normal', 'x', 0, 0, 20, { st: ['s', 'atk', 2] }],
  ['recover', 'HP회복', 'normal', 'x', 0, 0, 10, { heal: 0.5 }], ['protect', '방어', 'normal', 'x', 0, 0, 10, { protect: 1 }, 4],
  ['gigaimpact', '기가임팩트', 'normal', 'p', 150, 90, 5, { recoil: 0.25 }], ['yawn', '하품', 'normal', 'x', 0, 100, 10, { slp: 100 }],
  // 불꽃
  ['ember', '불꽃세례', 'fire', 's', 40, 100, 25, { brn: 10 }], ['firefang', '불꽃엄니', 'fire', 'p', 65, 95, 15, { brn: 10, flinch: 10 }],
  ['flamewheel', '화염자동차', 'fire', 'p', 60, 100, 25, { brn: 10 }], ['flamethrower', '화염방사', 'fire', 's', 90, 100, 15, { brn: 10 }],
  ['firepunch', '불꽃펀치', 'fire', 'p', 75, 100, 15, { brn: 10 }], ['fireblast', '불대문자', 'fire', 's', 110, 85, 5, { brn: 10 }],
  ['flareblitz', '플레어드라이브', 'fire', 'p', 120, 100, 15, { recoil: 1 / 3, brn: 10 }], ['willowisp', '도깨비불', 'fire', 'x', 0, 85, 15, { brn: 100 }],
  ['sunnyday', '쾌청', 'fire', 'x', 0, 0, 5, { sun: 1 }], ['heatwave', '열풍', 'fire', 's', 95, 90, 10, { brn: 10 }],
  // 물
  ['watergun', '물대포', 'water', 's', 40, 100, 25], ['aquajet', '아쿠아제트', 'water', 'p', 40, 100, 20, null, 1],
  ['bubblebeam', '거품광선', 'water', 's', 65, 100, 20, { st: ['f', 'spe', -1, 10] }], ['waterpulse', '물의파동', 'water', 's', 60, 100, 20, { conf: 20 }],
  ['waterfall', '폭포오르기', 'water', 'p', 80, 100, 15, { flinch: 20 }], ['surf', '파도타기', 'water', 's', 90, 100, 15],
  ['hydropump', '하이드로펌프', 'water', 's', 110, 80, 5], ['liquidation', '아쿠아브레이크', 'water', 'p', 85, 100, 10, { st: ['f', 'def', -1, 20] }],
  ['raindance', '비바라기', 'water', 'x', 0, 0, 5, { rain: 1 }], ['aquaring', '아쿠아링', 'water', 'x', 0, 0, 20, { heal: 0.35 }],
  // 풀
  ['vinewhip', '덩굴채찍', 'grass', 'p', 45, 100, 25], ['absorb', '흡수', 'grass', 's', 25, 100, 25, { drain: 0.5 }],
  ['megadrain', '메가드레인', 'grass', 's', 45, 100, 15, { drain: 0.5 }], ['razorleaf', '잎날가르기', 'grass', 'p', 55, 95, 25, { crit: 1 }],
  ['gigadrain', '기가드레인', 'grass', 's', 75, 100, 10, { drain: 0.5 }], ['leafblade', '리프블레이드', 'grass', 'p', 90, 100, 15, { crit: 1 }],
  ['energyball', '에너지볼', 'grass', 's', 90, 100, 10, { st: ['f', 'spd', -1, 10] }], ['leafstorm', '리프스톰', 'grass', 's', 130, 90, 5, { st: ['s', 'spa', -2] }],
  ['woodhammer', '우드해머', 'grass', 'p', 120, 100, 15, { recoil: 1 / 3 }], ['sleeppowder', '수면가루', 'grass', 'x', 0, 75, 15, { slp: 100 }],
  ['synthesis', '광합성', 'grass', 'x', 0, 0, 5, { heal: 0.5 }], ['seedbomb', '씨폭탄', 'grass', 'p', 80, 100, 15],
  // 전기
  ['thundershock', '전기쇼크', 'electric', 's', 40, 100, 30, { par: 10 }], ['spark', '스파크', 'electric', 'p', 65, 100, 20, { par: 30 }],
  ['thunderfang', '번개엄니', 'electric', 'p', 65, 95, 15, { par: 10, flinch: 10 }], ['thunderbolt', '10만볼트', 'electric', 's', 90, 100, 15, { par: 10 }],
  ['wildcharge', '와일드볼트', 'electric', 'p', 90, 100, 15, { recoil: 0.25 }], ['thunder', '번개', 'electric', 's', 110, 70, 10, { par: 30 }],
  ['thunderwave', '전기자석파', 'electric', 'x', 0, 90, 20, { par: 100 }], ['discharge', '방전', 'electric', 's', 80, 100, 15, { par: 30 }],
  // 얼음
  ['powdersnow', '눈싸라기', 'ice', 's', 40, 100, 25, { frz: 10 }], ['iceshard', '얼음뭉치', 'ice', 'p', 40, 100, 30, null, 1],
  ['icefang', '얼음엄니', 'ice', 'p', 65, 95, 15, { frz: 10, flinch: 10 }], ['icebeam', '냉동빔', 'ice', 's', 90, 100, 10, { frz: 10 }],
  ['iciclecrash', '고드름떨구기', 'ice', 'p', 85, 90, 10, { flinch: 30 }], ['blizzard', '눈보라', 'ice', 's', 110, 70, 5, { frz: 10 }],
  ['icepunch', '냉동펀치', 'ice', 'p', 75, 100, 15, { frz: 10 }], ['icywind', '얼어붙은바람', 'ice', 's', 55, 95, 15, { st: ['f', 'spe', -1] }],
  // 격투
  ['rocksmash', '바위깨기', 'fighting', 'p', 40, 100, 15, { st: ['f', 'def', -1, 50] }], ['machpunch', '마하펀치', 'fighting', 'p', 40, 100, 30, null, 1],
  ['brickbreak', '깨트리기', 'fighting', 'p', 75, 100, 15], ['aurasphere', '파동탄', 'fighting', 's', 80, 0, 20],
  ['closecombat', '인파이트', 'fighting', 'p', 120, 100, 5, { st: ['s', 'def', -1], st2: ['s', 'spd', -1] }], ['focusblast', '기합구슬', 'fighting', 's', 120, 70, 5, { st: ['f', 'spd', -1, 10] }],
  ['bulkup', '벌크업', 'fighting', 'x', 0, 0, 20, { st: ['s', 'atk', 1], st2: ['s', 'def', 1] }], ['drainpunch', '드레인펀치', 'fighting', 'p', 75, 100, 10, { drain: 0.5 }],
  ['vacuumwave', '진공파', 'fighting', 's', 40, 100, 30, null, 1],
  // 독
  ['poisonsting', '독침', 'poison', 'p', 15, 100, 35, { psn: 30 }], ['acid', '용해액', 'poison', 's', 40, 100, 30, { st: ['f', 'spd', -1, 10] }],
  ['poisonfang', '독엄니', 'poison', 'p', 50, 100, 15, { tox: 50 }], ['sludgebomb', '오물폭탄', 'poison', 's', 90, 100, 10, { psn: 30 }],
  ['poisonjab', '독찌르기', 'poison', 'p', 80, 100, 20, { psn: 30 }], ['gunkshot', '더스트슈트', 'poison', 'p', 120, 80, 5, { psn: 30 }],
  ['toxic', '맹독', 'poison', 'x', 0, 90, 10, { tox: 100 }], ['venoshock', '베놈쇼크', 'poison', 's', 65, 100, 10],
  // 땅
  ['mudslap', '진흙뿌리기', 'ground', 's', 20, 100, 10, { st: ['f', 'acc', -1] }], ['bulldoze', '땅고르기', 'ground', 'p', 60, 100, 20, { st: ['f', 'spe', -1] }],
  ['mudshot', '머드숏', 'ground', 's', 55, 95, 15, { st: ['f', 'spe', -1] }], ['earthpower', '대지의힘', 'ground', 's', 90, 100, 10, { st: ['f', 'spd', -1, 10] }],
  ['earthquake', '지진', 'ground', 'p', 100, 100, 10], ['sandattack', '모래뿌리기', 'ground', 'x', 0, 100, 15, { st: ['f', 'acc', -1] }],
  ['dig', '구멍파기', 'ground', 'p', 80, 100, 10],
  // 비행
  ['gust', '바람일으키기', 'flying', 's', 40, 100, 35], ['peck', '쪼기', 'flying', 'p', 35, 100, 35],
  ['wingattack', '날개치기', 'flying', 'p', 60, 100, 35], ['aerialace', '제비반환', 'flying', 'p', 60, 0, 20],
  ['airslash', '에어슬래시', 'flying', 's', 75, 95, 15, { flinch: 30 }], ['bravebird', '브레이브버드', 'flying', 'p', 120, 100, 15, { recoil: 1 / 3 }],
  ['hurricane', '폭풍', 'flying', 's', 110, 70, 10, { conf: 30 }], ['roost', '날개쉬기', 'flying', 'x', 0, 0, 5, { heal: 0.5 }],
  ['drillpeck', '회전부리', 'flying', 'p', 80, 100, 20],
  // 에스퍼
  ['confusion', '염동력', 'psychic', 's', 50, 100, 25, { conf: 10 }], ['psybeam', '환상빔', 'psychic', 's', 65, 100, 20, { conf: 10 }],
  ['zenheadbutt', '사념의박치기', 'psychic', 'p', 80, 90, 15, { flinch: 20 }], ['psychic', '사이코키네시스', 'psychic', 's', 90, 100, 10, { st: ['f', 'spd', -1, 10] }],
  ['psychocut', '사이코커터', 'psychic', 'p', 70, 100, 20, { crit: 1 }], ['calmmind', '명상', 'psychic', 'x', 0, 0, 20, { st: ['s', 'spa', 1], st2: ['s', 'spd', 1] }],
  ['hypnosis', '최면술', 'psychic', 'x', 0, 60, 20, { slp: 100 }], ['psyshock', '사이코쇼크', 'psychic', 's', 80, 100, 10],
  // 벌레
  ['bugbite', '벌레먹음', 'bug', 'p', 60, 100, 20], ['strugglebug', '벌레의저항', 'bug', 's', 50, 100, 20, { st: ['f', 'spa', -1] }],
  ['xscissor', '시저크로스', 'bug', 'p', 80, 100, 15], ['bugbuzz', '벌레의야단법석', 'bug', 's', 90, 100, 10, { st: ['f', 'spd', -1, 10] }],
  ['megahorn', '메가혼', 'bug', 'p', 120, 85, 10], ['stringshot', '실뿜기', 'bug', 'x', 0, 95, 40, { st: ['f', 'spe', -2] }],
  ['quiverdance', '나비춤', 'bug', 'x', 0, 0, 20, { st: ['s', 'spa', 1], st2: ['s', 'spd', 1], st3: ['s', 'spe', 1] }], ['leechlife', '흡혈', 'bug', 'p', 80, 100, 10, { drain: 0.5 }],
  ['silverwind', '은빛바람', 'bug', 's', 60, 100, 5],
  // 바위
  ['rockthrow', '돌떨구기', 'rock', 'p', 50, 90, 15], ['rocktomb', '암석봉인', 'rock', 'p', 60, 95, 15, { st: ['f', 'spe', -1] }],
  ['ancientpower', '원시의힘', 'rock', 's', 60, 100, 5], ['rockslide', '스톤샤워', 'rock', 'p', 75, 90, 10, { flinch: 30 }],
  ['powergem', '파워젬', 'rock', 's', 80, 100, 20], ['stoneedge', '스톤에지', 'rock', 'p', 100, 80, 5, { crit: 1 }],
  ['headsmash', '양날박치기', 'rock', 'p', 150, 80, 5, { recoil: 0.5 }],
  // 고스트
  ['lick', '핥기', 'ghost', 'p', 30, 100, 30, { par: 30 }], ['astonish', '놀래키기', 'ghost', 'p', 30, 100, 15, { flinch: 30 }],
  ['shadowsneak', '야습', 'ghost', 'p', 40, 100, 30, null, 1], ['hex', '병상첨병', 'ghost', 's', 65, 100, 10, { hex: 1 }],
  ['shadowclaw', '섀도크루', 'ghost', 'p', 70, 100, 15, { crit: 1 }], ['shadowball', '섀도볼', 'ghost', 's', 80, 100, 15, { st: ['f', 'spd', -1, 20] }],
  ['poltergeist', '폴터가이스트', 'ghost', 'p', 110, 90, 5], ['confuseray', '이상한빛', 'ghost', 'x', 0, 100, 10, { conf: 100 }],
  // 드래곤
  ['twister', '회오리', 'dragon', 's', 40, 100, 20, { flinch: 20 }], ['dragonbreath', '용의숨결', 'dragon', 's', 60, 100, 20, { par: 30 }],
  ['dragonclaw', '드래곤크루', 'dragon', 'p', 80, 100, 15], ['dragonpulse', '용의파동', 'dragon', 's', 85, 100, 10],
  ['outrage', '역린', 'dragon', 'p', 120, 100, 10, { st: ['s', 'atk', -1] }], ['dracometeor', '용성군', 'dragon', 's', 130, 90, 5, { st: ['s', 'spa', -2] }],
  ['dragondance', '용의춤', 'dragon', 'x', 0, 0, 20, { st: ['s', 'atk', 1], st2: ['s', 'spe', 1] }], ['dragonrush', '드래곤다이브', 'dragon', 'p', 100, 75, 10, { flinch: 20 }],
  // 악
  ['bite', '물기', 'dark', 'p', 60, 100, 25, { flinch: 30 }], ['snarl', '바크아웃', 'dark', 's', 55, 95, 15, { st: ['f', 'spa', -1] }],
  ['suckerpunch', '기습', 'dark', 'p', 70, 100, 5, null, 1], ['crunch', '깨물어부수기', 'dark', 'p', 80, 100, 15, { st: ['f', 'def', -1, 20] }],
  ['darkpulse', '악의파동', 'dark', 's', 80, 100, 15, { flinch: 20 }], ['nastyplot', '나쁜음모', 'dark', 'x', 0, 0, 20, { st: ['s', 'spa', 2] }],
  ['nightslash', '깜짝베기', 'dark', 'p', 70, 100, 15, { crit: 1 }], ['thief', '도둑질', 'dark', 'p', 60, 100, 25],
  // 강철
  ['metalclaw', '메탈크로우', 'steel', 'p', 50, 95, 35, { st: ['s', 'atk', 1, 10] }], ['bulletpunch', '불릿펀치', 'steel', 'p', 40, 100, 30, null, 1],
  ['flashcannon', '러스터캐논', 'steel', 's', 80, 100, 10, { st: ['f', 'spd', -1, 10] }], ['ironhead', '아이언헤드', 'steel', 'p', 80, 100, 15, { flinch: 30 }],
  ['irondefense', '철벽', 'steel', 'x', 0, 0, 15, { st: ['s', 'def', 2] }], ['meteormash', '코멧펀치', 'steel', 'p', 90, 90, 10, { st: ['s', 'atk', 1, 20] }],
  ['mirrorshot', '미러숏', 'steel', 's', 65, 85, 10, { st: ['f', 'acc', -1, 30] }], ['steelwing', '강철날개', 'steel', 'p', 70, 90, 25, { st: ['s', 'def', 1, 10] }],
  // 페어리
  ['fairywind', '요정의바람', 'fairy', 's', 40, 100, 30], ['disarmingvoice', '차밍보이스', 'fairy', 's', 40, 0, 15],
  ['drainingkiss', '드레인키스', 'fairy', 's', 50, 100, 10, { drain: 0.75 }], ['dazzlinggleam', '매지컬샤인', 'fairy', 's', 80, 100, 10],
  ['playrough', '치근거리기', 'fairy', 'p', 90, 90, 10, { st: ['f', 'atk', -1, 10] }], ['moonblast', '문포스', 'fairy', 's', 95, 100, 15, { st: ['f', 'spa', -1, 30] }],
  ['charm', '애교부리기', 'fairy', 'x', 0, 100, 20, { st: ['f', 'atk', -2] }], ['sweetkiss', '천사의키스', 'fairy', 'x', 0, 75, 10, { conf: 100 }],
  ['moonlight', '달의불빛', 'fairy', 'x', 0, 0, 5, { heal: 0.5 }],
  // ---- 전용 기술 ----
  ['spearofsky', '천공의창', 'steel', 'p', 120, 100, 5, { crit: 1 }],
  ['macequake', '대지의철퇴', 'ground', 'p', 120, 100, 5, { st: ['f', 'spe', -1] }],
  ['skyrend', '창공가르기', 'flying', 'p', 90, 100, 10, { crit: 1 }],
  ['champsmash', '챔피언스매시', 'fighting', 'p', 100, 100, 10, { st: ['f', 'def', -1, 50] }],
  ['diminicannon', '다이미니캐논', 'dragon', 's', 100, 100, 5, { vsmini: 1 }],
  ['infiniteray', '무한미니광선', 'dragon', 's', 150, 90, 5, { st: ['f', 'spd', -1, 50] }],
  ['quantumshrink', '양자축소', 'psychic', 's', 90, 100, 10, { st: ['f', 'atk', -1, 30], st2: ['f', 'spa', -1, 30] }],
  ['cheesewheel', '숙성치즈롤링', 'steel', 'p', 100, 95, 10, { st: ['s', 'def', 1, 50] }],
  ['extravirgin', '엑스트라버진', 'grass', 's', 95, 100, 10, { drain: 0.5 }],
  ['sanmarzano', '산마르차노버스트', 'fire', 's', 100, 100, 10, { brn: 30 }],
  ['aldente', '알덴테채찍', 'grass', 'p', 100, 100, 10, { trap: 1 }],
  ['blacktruffle', '블랙트러플', 'ghost', 's', 100, 100, 10, { conf: 30 }],
  ['inkblot', '먹물분사', 'water', 's', 80, 100, 15, { st: ['f', 'acc', -1, 40] }],
  ['espressoshot', '에스프레소샷', 'fire', 'p', 85, 100, 15, { st: ['s', 'spe', 1] }],
  ['pestostorm', '페스토스톰', 'grass', 's', 85, 100, 15, { drain: 0.5 }],
  ['pompeiiash', '폼페이의재', 'ghost', 's', 85, 100, 10, { brn: 30 }],
  ['gladius', '글라디우스', 'fighting', 'p', 90, 100, 10, { crit: 1 }],
  ['biscione', '비쇼네바이트', 'poison', 'p', 95, 100, 10, { tox: 30 }],
  ['tarantella', '타란텔라', 'bug', 'p', 85, 100, 10, { conf: 30 }],
  ['ariadivina', '아리아디비나', 'fairy', 's', 90, 100, 10, { slp: 10 }],
  ['vesuvius', '베수비오분화', 'fire', 's', 100, 90, 10, { brn: 30 }],
  ['fontana', '트레비의소원', 'water', 's', 80, 100, 10, { heal2: 0.25 }],
  ['gondolasong', '곤돌라의노래', 'ghost', 's', 85, 100, 10, { conf: 20 }],
  ['tilt', '기울어진탑', 'rock', 'p', 95, 90, 10, { flinch: 20 }],
  ['medusagaze', '메두사의시선', 'rock', 's', 85, 100, 10, { par: 30 }],
  ['pigeonraid', '산마르코습격', 'dark', 'p', 85, 100, 15, { flinch: 20 }],
  // ---- 다이미니미 기술 ----
  ['gm_pompeii', '미니미 폼페이', 'fire', 's', 130, 0, 3, { brn: 100, gmax: 1 }],
  ['gm_pesto', '미니미 바질가든', 'grass', 's', 130, 0, 3, { heal2: 0.33, gmax: 1 }],
  ['gm_espresso', '미니미 도피오', 'fire', 'p', 130, 0, 3, { st: ['s', 'spe', 2], gmax: 1 }],
  ['gm_ink', '미니미 네로잉크', 'water', 's', 130, 0, 3, { st: ['f', 'acc', -2], gmax: 1 }],
  ['gm_biscione', '미니미 비쇼네', 'dragon', 'p', 130, 0, 3, { tox: 100, gmax: 1 }],
  ['gm_colosseum', '미니미 콜로세움', 'fighting', 'p', 130, 0, 3, { st: ['f', 'def', -2], gmax: 1 }],
  ['gm_gondola', '미니미 곤돌라', 'water', 's', 130, 0, 3, { conf: 100, gmax: 1 }],
  ['gm_gnocchi', '미니미 뇨키산사태', 'normal', 'p', 130, 0, 3, { st: ['s', 'def', 2], gmax: 1 }],
  ['gm_gelato', '미니미 트리플콘', 'ice', 's', 130, 0, 3, { frz: 30, gmax: 1 }],
  ['gm_vinci', '미니미 르네상스', 'steel', 'p', 130, 0, 3, { st: ['s', 'atk', 1], st2: ['s', 'spa', 1], gmax: 1 }],
  ['divineforge', '신의단조', 'fire', 'p', 120, 100, 5, { st: ['s', 'def', 1] }],
  ['ashstorm', '화산재폭풍', 'ground', 's', 100, 95, 10, { st: ['f', 'acc', -1, 30] }],
  ['struggle', '발버둥', 'normal', 'p', 50, 0, 1, { recoil: 0.25 }],
];
const MOVES = {};
for (const m of MOVE_LIST) {
  MOVES[m[0]] = { id: m[0], name: m[1], type: m[2], cat: m[3], power: m[4], acc: m[5], pp: m[6], eff: m[7] || {}, prio: m[8] || 0 };
}

// ===== 도구 =====
const ITEMS = {
  pokeball: { name: '몬스터볼', price: 200, kind: 'ball', rate: 1, desc: '야생 포켓몬을 잡는 볼.' },
  greatball: { name: '슈퍼볼', price: 600, kind: 'ball', rate: 1.5, desc: '몬스터볼보다 잘 잡힌다.' },
  ultraball: { name: '하이퍼볼', price: 1200, kind: 'ball', rate: 2, desc: '성능이 좋은 볼.' },
  masterball: { name: '마스터볼', price: 0, kind: 'ball', rate: 255, desc: '반드시 잡을 수 있는 궁극의 볼.' },
  potion: { name: '상처약', price: 200, kind: 'heal', hp: 20, desc: 'HP를 20 회복한다.' },
  superpotion: { name: '좋은상처약', price: 700, kind: 'heal', hp: 60, desc: 'HP를 60 회복한다.' },
  hyperpotion: { name: '고급상처약', price: 1500, kind: 'heal', hp: 120, desc: 'HP를 120 회복한다.' },
  maxpotion: { name: '풀회복약', price: 2500, kind: 'heal', hp: 9999, cure: true, desc: 'HP와 상태이상을 모두 회복한다.' },
  revive: { name: '기력의조각', price: 2000, kind: 'revive', desc: '기절한 포켓몬을 HP 절반으로 회복.' },
  fullheal: { name: '만병통치약', price: 400, kind: 'cure', desc: '모든 상태이상을 회복한다.' },
  ether: { name: 'PP에이드', price: 1200, kind: 'pp', desc: '모든 기술의 PP를 10 회복.' },
  rarecandy: { name: '이상한사탕', price: 0, kind: 'candy', desc: '레벨이 1 오른다.' },
  minisoup: { name: '미니미수프', price: 0, kind: 'soup', desc: '특정 포켓몬이 다이미니미할 수 있게 된다.' },
  goldolive: { name: '황금올리브', price: 0, kind: 'key', desc: '은은하게 빛나는 올리브 열매.' },
};
