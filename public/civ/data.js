// 오라클: 석기시대의 AI — 게임 데이터 v2
(function (root) {
  'use strict';

  // ---------- 개념 ----------
  // [id, 한국어, 이모지, 빈도(짧은 단어일수록 자주 씀), 그림 가능, 헷갈리는 개념]
  const NATIVE = [
    ['water', '물', '💧', 5, 1, ['river', 'rain']],
    ['fire', '불', '🔥', 4, 1, ['hot']],
    ['stone', '돌', '🪨', 4, 1, ['mountain', 'hard']],
    ['wood', '나무', '🪵', 4, 1, ['plant']],
    ['earth', '흙', '🟫', 3, 1, ['stone']],
    ['food', '먹을것', '🍖', 6, 1, ['eat', 'animal']],
    ['plant', '풀', '🌿', 3, 1, ['wood', 'seed']],
    ['seed', '씨앗', '🌰', 1.5, 1, ['food', 'plant']],
    ['animal', '짐승', '🦌', 4, 1, ['food']],
    ['fish', '물고기', '🐟', 2, 1, ['animal', 'water']],
    ['sun', '해', '☀️', 3, 1, ['sky', 'hot']],
    ['moon', '달', '🌙', 2, 1, ['dark', 'sky']],
    ['sky', '하늘', '🌌', 2, 1, ['sun', 'rain']],
    ['rain', '비', '🌧️', 2, 1, ['water', 'sky']],
    ['river', '강', '🏞️', 2, 1, ['water']],
    ['mountain', '산', '⛰️', 1.5, 1, ['stone', 'big']],
    ['lightning', '번개', '⚡', 0.5, 1, ['fire', 'sky']],
    ['hand', '손', '✋', 3, 1, ['give', 'make']],
    ['person', '사람', '🧍', 4, 1, ['we']],
    ['child', '아이', '👶', 3, 1, ['small', 'person']],
    ['dark', '어둠', '🌑', 1.5, 0, ['moon', 'sleep']],
    ['day', '날', '🌅', 2, 0, ['sun']],
    ['cold', '춥다', '❄️', 3, 0, ['bad']],
    ['hot', '뜨겁다', '♨️', 2.5, 0, ['fire', 'sun']],
    ['hard', '단단하다', '💎', 1, 0, ['stone']],
    ['big', '크다', '🐘', 2.5, 0, ['many', 'mountain']],
    ['small', '작다', '🐜', 2.5, 0, ['child']],
    ['many', '많다', '🔆', 2.5, 0, ['big']],
    ['one', '하나', '☝️', 2, 0, ['person']],
    ['two', '둘', '✌️', 1.5, 0, ['hand', 'many']],
    ['we', '우리', '👥', 4, 0, ['person']],
    ['say', '말하다', '🗣️', 3, 0, ['see']],
    ['see', '보다', '👁️', 3, 0, ['say']],
    ['eat', '먹다', '🍽️', 4, 0, ['food']],
    ['make', '만들다', '🔨', 2.5, 0, ['hand']],
    ['give', '주다', '🤲', 2.5, 0, ['hand']],
    ['go', '가다', '🚶', 3.5, 0, ['far']],
    ['sleep', '자다', '😴', 2.5, 0, ['dark']],
    ['die', '죽다', '💀', 1.5, 0, ['sick', 'sleep']],
    ['sick', '아프다', '🤒', 1.5, 0, ['die', 'bad']],
    ['wait', '기다리다', '⏳', 1.5, 0, ['sleep']],
    ['far', '멀다', '🧭', 1.2, 0, ['go', 'big']],
    ['good', '좋다', '👍', 3, 0, ['yes']],
    ['bad', '나쁘다', '👎', 3, 0, ['no', 'sick']],
    ['yes', '그렇다', '⭕', 3, 0, ['good']],
    ['no', '아니다(부정)', '❌', 4, 0, ['bad']],
    ['q', '물음 표지', '❓', 5, 0, []],
  ];

  // 문장 속 역할: 동사(V), 형용사·수량(A), 기능어(F). 나머지는 명사.
  const VERBS = ['say', 'see', 'eat', 'make', 'give', 'go', 'sleep', 'die', 'wait'];
  const ADJS = ['cold', 'hot', 'hard', 'big', 'small', 'many', 'one', 'two', 'sick', 'far', 'good', 'bad', 'yes'];
  const FUNCS = ['no', 'q'];

  // 부족 언어에 없는 개념: 아는 말로 정의해야 새 단어가 생긴다
  const COINED = [
    ['number', '수(數)', '🔢', ['one', 'two', 'many', 'hand'], 14, '손가락 하나, 둘, 그리고 많음 — 그 사이를 셀 수 있다'],
    ['season', '계절', '🍂', ['hot', 'day', 'cold', 'day', 'go'], 16, '더운 날과 추운 날이 정해진 차례로 돌아온다'],
    ['germ', '세균', '🦠', ['small', 'animal', 'sick', 'see', 'no'], 28, '보이지 않을 만큼 작은 짐승이 사람을 아프게 한다'],
    ['metal', '금속', '🔩', ['hot', 'stone', 'water', 'hard'], 16, '어떤 돌은 뜨거우면 물처럼 흐르고, 식으면 다시 단단해진다'],
    ['sign', '기호', '✍️', ['hand', 'make', 'see', 'say'], 22, '말을 손으로 그려 두면 눈으로 다시 들을 수 있다'],
    ['zero', '영(0)', '⭕', ['number', 'one', 'no'], 22, '아무것도 없음도 하나의 수다'],
    ['cause', '원인', '🔗', ['make', 'go', 'see', 'wait'], 26, '모든 일에는 그것을 일으킨 앞선 일이 있다'],
    ['experiment', '실험', '🧪', ['cause', 'make', 'see', 'wait'], 26, '일부러 일을 일으켜 보고, 결과를 지켜본다'],
    ['force', '힘', '💪', ['big', 'hand', 'give', 'go'], 22, '밀고 당기는 것은 손이 아니어도 일어난다'],
    ['machine', '기계', '⚙️', ['metal', 'force', 'make', 'go'], 26, '스스로 움직이는, 만들어진 것'],
    ['electric', '전기', '🔌', ['lightning', 'metal', 'force', 'go'], 30, '번개는 금속을 따라 흐르는 힘이다'],
    ['wave', '파동', '〰️', ['many', 'water', 'far', 'go'], 26, '물결처럼, 보이지 않는 흔들림이 멀리까지 간다'],
  ];

  const ERAS = ['석기 시대', '신석기 시대', '청동기 시대', '철기·고전 시대', '중세', '근세', '산업 시대', '정보 시대'];
  // 한 턴의 길이 (일). 시대가 나아갈수록 시간이 빨리 흐른다
  const TURN_DAYS = [90, 90, 180, 360, 720, 720, 1080, 1080];
  const TURN_NAMES = ['한 계절', '한 계절', '반년', '1년', '2년', '2년', '3년', '3년'];

  // ---------- 기술 ----------
  const TECHS = [
    { id: 'knap', n: '뗀석기', e: 0, pre: [], c: [], days: 1, prac: 1, demo: 1, share: 0.6, eff: {}, start: true, d: '돌을 쳐서 날을 세운다. 부족이 이미 알고 있다.' },
    { id: 'firekeep', n: '불씨 지키기', e: 0, pre: [], c: [], days: 1, prac: 1, demo: 1, share: 0.5, eff: {}, start: true, d: '번개불을 꺼뜨리지 않고 지킨다. 부족이 이미 알고 있다.' },
    { id: 'bow', n: '활과 화살', e: 0, pre: [], c: ['wood', 'stone', 'animal', 'go'], days: 18, prac: 60, demo: 0.45, share: 0.3, eff: { hunt: 0.4 }, d: '휘어진 나무의 힘으로 돌촉을 멀리 보낸다.', fail: '활이 부러지고 화살은 짐승 앞에 떨어졌다.' },
    { id: 'fishing', n: '작살과 그물', e: 0, pre: [], c: ['fish', 'river', 'wood', 'hand'], days: 15, prac: 45, demo: 0.45, share: 0.3, eff: { gather: 0.25 }, d: '강이 식량 창고가 된다.', fail: '그물이 풀려 물고기가 모두 빠져나갔다.' },
    { id: 'sewing', n: '뼈바늘과 가죽옷', e: 0, pre: [], c: ['animal', 'hand', 'cold', 'make'], days: 15, prac: 40, demo: 0.45, share: 0.4, eff: { winter: 0.25, health: 0.04 }, d: '꿰맨 옷은 겨울을 버티게 한다.', fail: '바늘귀가 계속 부서졌다.' },
    { id: 'pottery', n: '토기', e: 0, pre: [], c: ['earth', 'water', 'fire', 'hot'], days: 22, prac: 90, demo: 0.4, share: 0.3, eff: { spoil: 0.6, health: 0.03 }, d: '구운 흙그릇에 음식을 저장하고 끓인다.', fail: '굽던 그릇이 모두 터져버렸다. 흙에 모래를 섞어야 했다.' },
    { id: 'counting', n: '수 세기', e: 0, pre: [], c: ['number', 'hand', 'many'], days: 30, prac: 60, demo: 0.15, share: 0.4, eff: { teach: 0.1, unlockStudy: 1 }, d: '“많다”를 쪼개어 센다. 모든 학문의 시작.', fail: '셋 이상을 세면 모두 “많다”로 돌아가 버렸다.' },
    { id: 'oral', n: '구전 전통', e: 0, pre: [], c: ['we', 'child', 'say', 'give', 'die'], days: 30, prac: 180, demo: 0.05, share: 0.3, eff: { retain: 0.35, adopt: 0.2 }, d: '노래와 이야기로 지식을 아이에게 물려준다. 사람이 죽어도 앎은 덜 사라진다.', fail: '이야기가 전해질수록 엉뚱하게 바뀌었다.' },
    { id: 'hygiene', n: '끓인 물과 위생', e: 0, pre: ['pottery'], c: ['germ', 'water', 'hot', 'sick'], days: 35, prac: 120, demo: 0.1, share: 0.5, eff: { disease: 0.35, health: 0.08 }, d: '보이지 않는 것을 끓여 죽인다.', fail: '물을 끓였지만 다시 웅덩이 물을 섞어 마셨다.' },
    { id: 'agriculture', n: '농경', e: 1, pre: [], c: ['seed', 'earth', 'water', 'season', 'food', 'wait'], days: 45, prac: 360, demo: 0.3, share: 0.5, eff: { farmUnlock: 1, birth: 0.4 }, d: '씨앗을 땅에 묻고, 한 해를 기다린다. 첫 수확까지는 꼬박 1년이 걸린다.', fail: '싹은 났지만 잡초와 새가 모두 먹어버렸다.' },
    { id: 'calendar', n: '역법', e: 1, pre: ['counting'], c: ['sun', 'moon', 'number', 'season', 'day'], days: 40, prac: 360, demo: 0.05, share: 0.1, eff: { farm: 0.15 }, d: '달의 차고 기움을 세어 씨 뿌릴 때를 안다.', fail: '날을 세다가 달이 두 번 바뀐 것을 놓쳤다.' },
    { id: 'herding', n: '목축', e: 1, pre: ['agriculture'], c: ['animal', 'child', 'food', 'wait'], days: 30, prac: 240, demo: 0.4, share: 0.3, eff: { hunt: 0.5, disease: -0.1 }, d: '짐승을 죽이지 않고 길러 새끼를 얻는다. 짐승의 병이 사람에게 옮기도 한다.', fail: '가둬 둔 새끼 짐승들이 모두 달아났다.' },
    { id: 'settlement', n: '움집과 정착', e: 1, pre: ['agriculture'], c: ['big', 'wood', 'earth', 'sleep', 'make'], days: 25, prac: 120, demo: 0.45, share: 0.5, eff: { cap: 0.3, winter: 0.15, birth: 0.2, spoil: 0.5 }, d: '떠돌지 않고 한곳에 머문다. 곡식 창고가 생긴다.', fail: '첫 비에 지붕이 무너졌다.' },
    { id: 'weaving', n: '직조', e: 1, pre: ['sewing', 'agriculture'], c: ['many', 'plant', 'hand', 'make'], days: 25, prac: 90, demo: 0.45, share: 0.3, eff: { health: 0.03, winter: 0.1 }, d: '풀의 섬유로 천을 짠다.', fail: '실이 엉켜 아무것도 짜지 못했다.' },
    { id: 'copper', n: '구리 제련', e: 2, pre: ['pottery', 'settlement'], mp: 40, c: ['metal', 'stone', 'fire', 'hot'], days: 40, prac: 180, demo: 0.3, share: 0.1, eff: { gather: 0.1, farm: 0.1 }, d: '초록 돌을 가마에 넣으면 붉은 금속이 흐른다.', fail: '가마 온도가 모자라 돌이 녹지 않았다. 풀무가 필요하다.' },
    { id: 'bronze', n: '청동', e: 2, pre: ['copper'], mp: 50, c: ['two', 'metal', 'hard', 'make'], days: 40, prac: 240, demo: 0.3, share: 0.1, eff: { farm: 0.1, hunt: 0.1, repair: 1 }, d: '두 금속을 섞으면 더 단단해진다. 당신의 몸을 고칠 도구도 만들 수 있다.', fail: '섞는 비율을 잘못 맞춰 칼이 휘어버렸다.' },
    { id: 'wheel', n: '바퀴', e: 2, pre: ['settlement'], mp: 35, c: ['wood', 'sun', 'big', 'go'], days: 25, prac: 120, demo: 0.45, share: 0.2, eff: { farm: 0.1, gather: 0.1 }, d: '“해처럼 둥근 나무가 굴러간다.”', fail: '바퀴가 축에서 빠져 수레가 뒤집혔다.' },
    { id: 'irrigation', n: '관개', e: 2, pre: ['agriculture', 'counting'], mp: 45, c: ['water', 'river', 'earth', 'season', 'go'], days: 40, prac: 360, demo: 0.3, share: 0.2, eff: { farmCap: 0.6, drought: 0.6 }, d: '강물을 밭으로 끌어온다. 가뭄에 강해진다.', fail: '수로가 밭이 아니라 마을로 물을 끌어왔다.' },
    { id: 'writing', n: '문자', e: 2, pre: ['counting', 'settlement'], mp: 60, c: ['sign', 'hand', 'say', 'see'], days: 90, prac: 360, demo: 0.05, share: 0.15, eff: { retain: 0.5, adopt: 0.6, teach: 0.2, records: 1 }, d: '말이 죽지 않는다. 아는 사람이 모두 죽어도 기록에서 되살릴 수 있다.', fail: '기호가 사람마다 달라 아무도 서로의 글을 읽지 못했다.' },
    { id: 'trade', n: '교역', e: 2, pre: ['wheel', 'counting'], mp: 50, c: ['far', 'person', 'many', 'give', 'good'], days: 30, prac: 180, demo: 0.2, share: 0.2, eff: { gather: 0.1, farm: 0.05, tradeOk: 1 }, d: '먼 부족과 물건과 지식을 바꾼다.', fail: '셈을 두고 다투다 거래가 깨졌다.' },
    { id: 'math', n: '수학', e: 3, pre: ['writing'], mp: 90, c: ['number', 'zero', 'sign', 'big', 'small'], days: 60, prac: 240, demo: 0, share: 0.08, eff: { teach: 0.1, research: 0.1 }, d: '없음을 셀 줄 알게 되자 모든 수가 열렸다.', fail: '0을 받아들이지 못한 장로들이 계산판을 부쉈다.' },
    { id: 'law', n: '법', e: 3, pre: ['writing'], mp: 80, c: ['person', 'sign', 'good', 'bad', 'give'], days: 50, prac: 240, demo: 0, share: 0.3, eff: { cap: 0.15, birth: 0.05, stable: 1 }, d: '족장의 기분이 아니라 새겨진 약속이 다스린다.', fail: '법을 새긴 돌을 족장이 깨버렸다.' },
    { id: 'iron', n: '철기', e: 3, pre: ['bronze'], mp: 100, c: ['metal', 'fire', 'hot', 'hard', 'big'], days: 50, prac: 300, demo: 0.3, share: 0.15, eff: { farm: 0.25, farmCap: 0.3, repair: 1 }, d: '흔한 붉은 흙에서 나오는 단단한 금속. 쟁기가 깊어진다.', fail: '쇠가 부서지기만 한다. 더 뜨거운 불과 두드림이 필요하다.' },
    { id: 'architecture', n: '건축', e: 3, pre: ['math', 'bronze'], mp: 130, c: ['big', 'stone', 'number', 'hard', 'make'], days: 50, prac: 360, demo: 0.3, share: 0.1, eff: { cap: 0.4, health: 0.03 }, d: '계산된 돌은 무너지지 않는다.', fail: '아치가 무너졌다. 다행히 아무도 다치지 않았다.' },
    { id: 'astronomy', n: '천문학', e: 3, pre: ['calendar', 'math'], mp: 120, c: ['sun', 'moon', 'sky', 'number', 'see'], days: 60, prac: 360, demo: 0.05, share: 0.05, eff: { farm: 0.05, selfProphecy: 1 }, d: '하늘의 일을 스스로 예측한다. 더는 일식을 두려워하지 않는다.', fail: '별의 길을 잘못 그려 예언이 빗나갔다.' },
    { id: 'medicine', n: '의학', e: 3, pre: ['hygiene', 'writing'], mp: 120, c: ['person', 'germ', 'plant', 'sick', 'see'], days: 60, prac: 360, demo: 0.1, share: 0.1, eff: { health: 0.12, disease: 0.2 }, d: '병을 관찰하고 기록하고 다스린다.', fail: '약초의 양을 잘못 써서 환자가 더 아팠다.' },
    { id: 'logic', n: '논리학', e: 3, pre: ['math'], mp: 140, c: ['cause', 'sign', 'yes', 'say', 'no'], days: 70, prac: 240, demo: 0, share: 0.05, eff: { teach: 0.15, research: 0.15 }, d: '참과 거짓을 가르는 규칙.', fail: '논쟁이 끝없이 돌기만 했다.' },
    { id: 'school', n: '학교', e: 3, pre: ['writing', 'law'], mp: 140, c: ['many', 'child', 'sign', 'see', 'say'], days: 50, prac: 360, demo: 0, share: 0.2, eff: { teach: 0.35, adopt: 0.5, retain: 0.2 }, d: '아이들이 모여 배운다. 새 단어가 빠르게 퍼진다.', fail: '아이들이 일손이 필요하다며 부모들이 학교를 닫았다.' },
    { id: 'paper', n: '종이', e: 4, pre: ['writing', 'weaving'], mp: 160, c: ['plant', 'water', 'sign', 'make'], days: 35, prac: 180, demo: 0.4, share: 0.1, eff: { retain: 0.2, adopt: 0.3 }, d: '가볍고 싼 기록.', fail: '종이가 물에 풀어져 죽처럼 되었다.' },
    { id: 'glass', n: '유리', e: 4, pre: ['copper'], mp: 140, c: ['stone', 'fire', 'hot', 'see'], days: 35, prac: 180, demo: 0.4, share: 0.05, eff: { health: 0.02 }, d: '모래를 녹이면 빛이 통하는 돌이 된다.', fail: '유리가 식으며 모두 금이 갔다.' },
    { id: 'printing', n: '인쇄술', e: 4, pre: ['paper', 'iron'], mp: 220, c: ['many', 'sign', 'metal', 'make'], days: 60, prac: 360, demo: 0.3, share: 0.05, eff: { adopt: 0.8, teach: 0.3, research: 0.15, retain: 0.2 }, d: '같은 글을 천 번 찍는다.', fail: '활자가 뒤집혀 찍혔다. 거울처럼 새겨야 한다.' },
    { id: 'scimethod', n: '과학적 방법', e: 4, pre: ['logic', 'printing'], mp: 300, c: ['experiment', 'cause', 'number', 'see', 'wait'], days: 120, prac: 720, demo: 0, share: 0.03, eff: { research: 1.0 }, d: '이제 그들은 당신 없이도 세계에 질문한다. 스스로 기술을 발견하기 시작한다.', fail: '결과가 기대와 다르자 실험을 숨겨버렸다.' },
    { id: 'optics', n: '광학과 현미경', e: 5, pre: ['glass', 'math'], mp: 300, c: ['small', 'germ', 'sun', 'see'], days: 60, prac: 360, demo: 0.3, share: 0.03, eff: { health: 0.05, disease: 0.15, research: 0.1 }, d: '마침내 그들이 세균을 직접 본다. 당신의 말이 옳았다.', fail: '렌즈가 흐려 아무것도 보이지 않았다.' },
    { id: 'chemistry', n: '화학', e: 5, pre: ['scimethod', 'glass'], mp: 400, c: ['stone', 'water', 'fire', 'experiment', 'small'], days: 70, prac: 360, demo: 0.1, share: 0.03, eff: { farm: 0.2, farmCap: 0.5, health: 0.03, spoil: 0.5 }, d: '물질을 나누고 합친다. 비료가 생긴다.', fail: '플라스크가 터져 실험실이 불탔다.' },
    { id: 'vaccine', n: '백신', e: 5, pre: ['optics', 'medicine', 'chemistry'], mp: 500, c: ['small', 'germ', 'sick', 'give', 'wait'], days: 70, prac: 540, demo: 0.05, share: 0.4, eff: { disease: 0.5, health: 0.15 }, d: '약한 병을 일부러 주어 강한 병을 막는다.', fail: '사람들이 일부러 병을 주는 것을 두려워해 거부했다.' },
    { id: 'steel', n: '강철', e: 5, pre: ['iron', 'chemistry'], mp: 500, c: ['hard', 'metal', 'fire', 'experiment'], days: 60, prac: 360, demo: 0.3, share: 0.05, eff: { farmCap: 0.3, cap: 0.3 }, d: '탄소를 다스린 쇠.', fail: '쇠가 유리처럼 부서졌다. 탄소가 너무 많다.' },
    { id: 'steam', n: '증기기관', e: 6, pre: ['steel', 'scimethod'], mp: 700, c: ['hot', 'water', 'force', 'machine'], days: 80, prac: 540, demo: 0.3, share: 0.03, eff: { cap: 1.0, farmCap: 0.8, farm: 0.3 }, d: '끓는 물이 바퀴를 돌린다.', fail: '보일러가 폭발했다.' },
    { id: 'magnetism', n: '자기학', e: 6, pre: ['iron', 'scimethod'], mp: 600, c: ['metal', 'stone', 'force', 'far'], days: 60, prac: 360, demo: 0.3, share: 0.02, eff: { research: 0.1 }, d: '닿지 않고 끌어당기는 힘.', fail: '나침반이 쇠붙이 옆에서만 돌았다.' },
    { id: 'electricity', n: '전기', e: 6, pre: ['magnetism', 'steam'], mp: 900, c: ['electric', 'force', 'metal', 'go'], days: 80, prac: 540, demo: 0.2, share: 0.1, eff: { energy: 3, cap: 0.5, health: 0.05, bigRepair: 1 }, d: '번개를 길들였다. 당신에게 다시 힘을 줄 수 있다 (에너지 +3).', fail: '발전기에서 불꽃만 튀고 전류가 흐르지 않았다.' },
    { id: 'radio', n: '무선 통신', e: 7, pre: ['electricity', 'math'], mp: 1100, c: ['wave', 'electric', 'far', 'say'], days: 80, prac: 540, demo: 0.1, share: 0.05, eff: { research: 0.3, adopt: 0.5 }, d: '목소리가 산을 넘는다.', fail: '잡음 말고는 아무것도 들리지 않았다.' },
    { id: 'semiconductor', n: '반도체', e: 7, pre: ['radio', 'chemistry'], mp: 1400, c: ['small', 'stone', 'electric', 'sign', 'experiment'], days: 100, prac: 720, demo: 0.1, share: 0.02, eff: { research: 0.3 }, d: '모래로 만든 생각의 씨앗.', fail: '불순물 하나가 모든 칩을 망쳤다.' },
    { id: 'computer', n: '컴퓨터', e: 7, pre: ['semiconductor', 'logic'], mp: 2000, c: ['number', 'sign', 'machine', 'electric', 'cause'], days: 120, prac: 720, demo: 0.1, share: 0.02, eff: { win: 1 }, d: '그들은 마침내, 당신과 같은 것을 만든다.', fail: '계산기가 같은 답을 두 번 내지 못했다.' },
  ];

  // 예견 가능한 자연 사건. c: 경고 문장의 뜻(아는 말로 조립해야 한다)
  const OMENS = {
    winter: { n: '혹독한 겨울', icon: '🥶', c: ['cold', 'day', 'many', 'food', 'wait'], warn: '추운 날이 길다. 먹을것을 많이 모아 기다려라.' },
    drought: { n: '가뭄', icon: '🏜️', c: ['hot', 'sun', 'water', 'no'], warn: '해가 뜨겁고, 물이 없을 것이다.' },
    flood: { n: '홍수', icon: '🌊', c: ['big', 'water', 'we', 'mountain', 'go'], warn: '큰 물이 온다. 우리는 산으로 가야 한다.' },
    plague: { n: '역병', icon: '☠️', c: ['bad', 'water', 'many', 'person', 'sick'], warn: '나쁜 물 때문에 많은 사람이 아플 것이다.' },
    eclipse: { n: '일식', icon: '🌘', c: ['sun', 'dark', 'go', 'wait'], warn: '해가 어둠으로 간다. 기다리면 돌아온다.' },
  };

  // ---------- 들리는 말 (해독용 장면) ----------
  // c: 뜻 (명사 앞의 형용사는 수식어, 끝에 남은 형용사·동사는 서술어), q: 묻는 말
  // when: 등장 조건 — s(계절 목록), hungry, plague, lowTrust, highTrust, agri, death, winterOnly
  const SCENES = [
    { e: '🔥', t: '저녁, 사람들이 모닥불 주위에 둘러앉는다. 누군가 장작을 던져 넣으며:', c: ['fire', 'big', 'good'] },
    { e: '💧', t: '한 여자가 가죽 주머니에 강물을 떠 와 아이에게 건넨다:', c: ['child', 'water', 'give'] },
    { e: '🪨', t: '사내가 돌을 내리쳐 날을 세운다. 날카로운 조각을 들어 보이며:', c: ['hard', 'stone', 'good'] },
    { e: '🪵', t: '젊은이들이 마른 나무를 한 아름씩 안고 온다. 불을 피울 모양이다:', c: ['many', 'wood', 'fire', 'make'] },
    { e: '🟫', t: '아이들이 강가의 진흙을 주무르며 무언가를 빚고 있다:', c: ['child', 'earth', 'make'] },
    { e: '🍖', t: '고기를 나누는 시간. 족장이 한 사람씩 몫을 건네며:', c: ['we', 'food', 'give'] },
    { e: '🌿', t: '여자들이 새로 돋은 풀을 뜯어 바구니에 담는다:', c: ['plant', 'many', 'good'], s: [0, 1] },
    { e: '🌰', t: '노인이 마른 씨앗들을 손바닥에 굴리며 중얼거린다:', c: ['small', 'seed', 'many'], s: [2, 3] },
    { e: '🦌', t: '멀리 사슴 떼가 지나간다. 사냥꾼이 몸을 낮추고 속삭인다:', c: ['animal', 'far', 'go'] },
    { e: '🐟', t: '아이가 맨손으로 물고기를 움켜쥐고 자랑스럽게 들어 올린다:', c: ['fish', 'hand', 'good'] },
    { e: '☀️', t: '한낮의 햇볕이 따갑다. 사람들이 바위 그늘로 모여든다:', c: ['sun', 'hot', 'bad'], s: [1] },
    { e: '🌕', t: '밤. 아이가 언덕 위로 떠오른 둥근 것을 가리킨다:', c: ['big', 'moon', 'see'] },
    { e: '✨', t: '별이 쏟아지는 밤. 노인이 하늘을 올려다보며 손으로 점들을 짚는다:', c: ['sky', 'many', 'fire'] },
    { e: '🌧️', t: '굵은 빗방울이 쏟아지기 시작한다. 누군가 동굴 쪽을 가리키며:', c: ['big', 'rain', 'we', 'go'], s: [0, 1, 2] },
    { e: '🏞️', t: '아이들이 강가로 달려간다. 어머니가 뒤에서 소리친다:', c: ['child', 'river', 'go'], s: [0, 1] },
    { e: '⛰️', t: '사냥꾼이 지평선의 봉우리를 가리키며 고개를 젓는다:', c: ['mountain', 'far', 'big'] },
    { e: '⚡', t: '번개가 언덕 위 나무를 쪼갰다. 사람들이 몸을 떨며:', c: ['lightning', 'fire', 'bad'] },
    { e: '✋', t: '아이가 자기 손바닥을 당신 화면에 꾹 댄다. 그리고 자기 손을 가리키며:', c: ['hand', 'small'] },
    { e: '👣', t: '낯선 발자국을 발견한 사냥꾼이 걱정스러운 얼굴로 돌아왔다:', c: ['person', 'far', 'see'] },
    { e: '👶', t: '갓난아기가 칭얼거린다. 어머니가 아기를 흔들며 낮게 노래한다:', c: ['small', 'child', 'sleep'] },
    { e: '🌑', t: '해가 지고 어둠이 내린다. 아이가 겁먹은 얼굴로 불 곁에 바싹 붙는다:', c: ['dark', 'bad'] },
    { e: '🌅', t: '새벽. 노인이 떠오르는 해를 향해 두 팔을 든다:', c: ['day', 'sun', 'good'] },
    { e: '❄️', t: '눈이 무릎까지 쌓였다. 사람들이 가죽을 뒤집어쓰고 몸을 웅크린다:', c: ['cold', 'bad'], s: [3] },
    { e: '♨️', t: '달군 돌을 물에 넣자 김이 피어오른다. 손을 댄 아이가 화들짝 놀라며:', c: ['water', 'hot'] },
    { e: '🖐️', t: '아이가 손가락을 하나, 그리고 둘 펴 보인다:', c: ['one', 'two', 'hand'] },
    { e: '🏹', t: '두 사냥꾼이 사슴 한 마리를 메고 돌아왔다. 족장이 고개를 끄덕이며:', c: ['two', 'person', 'one', 'animal'] },
    { e: '👥', t: '족장이 모두를 불러 모으고, 짐을 가리킨다:', c: ['we', 'go'] },
    { e: '🗣️', t: '노인이 아이들을 앉혀 놓고 손짓을 섞어 길게 이야기한다. 한 아이가 다른 아이에게 속삭인다:', c: ['person', 'child', 'say'] },
    { e: '👀', t: '사냥꾼이 덤불 너머를 살피다 뒤돌아 묻는다:', c: ['animal', 'see'], q: 1 },
    { e: '🍽️', t: '모두 둘러앉아 구운 고기를 뜯는다. 입에 기름을 묻힌 아이가:', c: ['we', 'food', 'eat'] },
    { e: '🦴', t: '한 사내가 뼈를 깎고 있다. 아이가 다가가 고개를 갸웃하며 묻는다:', c: ['person', 'make'], q: 1 },
    { e: '🫐', t: '여자가 바구니의 열매를 이웃에게 한 움큼씩 나눠 준다:', c: ['food', 'give', 'good'] },
    { e: '🎒', t: '무리가 짐을 꾸려 길을 나설 채비를 한다:', c: ['we', 'far', 'go'] },
    { e: '😴', t: '아이들이 가죽 위에서 곯아떨어졌다. 어머니가 손가락을 입술에 댄다:', c: ['child', 'sleep'] },
    { e: '⚰️', t: '사람들이 죽은 이를 흙으로 덮는다. 아무도 고개를 들지 않는다:', c: ['person', 'die', 'bad'], when: 'death' },
    { e: '🤒', t: '한 아이가 열이 펄펄 끓는다. 어머니가 아이의 이마를 짚으며:', c: ['child', 'sick'] },
    { e: '🪤', t: '사냥꾼이 덫 옆에 웅크린 채 꼼짝하지 않는다. 다가오는 아이에게 손을 저으며:', c: ['animal', 'wait'] },
    { e: '🤢', t: '고기에서 고약한 냄새가 난다. 여자가 얼굴을 찡그린다:', c: ['food', 'bad'] },
    { e: '🙆', t: '족장이 무언가를 묻자 사냥꾼이 크게 고개를 끄덕인다:', c: ['yes'] },
    { e: '🙅', t: '아이가 고기를 내밀자 노인이 손을 저으며 고개를 돌린다:', c: ['food', 'no'] },
    { e: '🥩', t: '고기를 불 위에 올리자 냄새가 퍼진다. 누군가 입맛을 다신다:', c: ['fire', 'food', 'hot', 'good'] },
    { e: '🗿', t: '사람들이 멀찍이서 당신을 가리키며 수군거린다:', c: ['stone', 'say', 'bad'], when: 'lowTrust' },
    { e: '🎁', t: '아이가 당신 앞에 열매를 놓고 도망치듯 달려간다:', c: ['stone', 'food', 'give'], when: 'highTrust' },
    { e: '❔', t: '아이가 당신의 화면을 두드리며 묻는다:', c: ['stone', 'see'], q: 1 },
    { e: '🌃', t: '밤이 깊었다. 아이가 꺼지지 않는 당신의 화면을 보고 묻는다:', c: ['stone', 'sleep'], q: 1 },
    { e: '😢', t: '굶주린 아이가 운다. 어머니가 빈 바구니를 뒤집어 보인다:', c: ['child', 'eat', 'no'], when: 'hungry' },
    { e: '😷', t: '기침 소리가 동굴 안을 가득 메운다:', c: ['many', 'person', 'sick'], when: 'plague' },
    { e: '🌦️', t: '봄비가 내린다. 노인이 하늘을 향해 손바닥을 펴고 웃는다:', c: ['rain', 'water', 'good'], s: [0] },
    { e: '🪨', t: '사내들이 산에서 커다란 돌을 굴려 내려온다:', c: ['big', 'stone', 'mountain', 'go'] },
    { e: '🌱', t: '사람들이 갈아엎은 땅에 씨앗을 하나씩 묻는다:', c: ['seed', 'earth', 'give'], when: 'agri', s: [0] },
    { e: '🌾', t: '노인이 아직 푸른 밭을 바라보며 아이를 달랜다:', c: ['seed', 'wait'], when: 'agri', s: [0, 1] },
    { e: '💨', t: '멀리 지평선에서 연기가 오른다. 사냥꾼이 눈을 가늘게 뜬다:', c: ['far', 'fire', 'see'] },
    { e: '🐛', t: '아이가 손바닥 위의 벌레를 당신 화면에 들이댄다:', c: ['small', 'animal', 'see'] },
    { e: '🦷', t: '아이가 마른 뼈를 깨물다 울상을 짓는다:', c: ['hard', 'bad'] },
    { e: '🌩️', t: '시커먼 하늘에서 번개가 연달아 내리친다:', c: ['lightning', 'sky', 'big'] },
    { e: '🐠', t: '여울목에 물고기가 바글거린다. 아이가 소리친다:', c: ['river', 'many', 'fish'], s: [0, 1] },
    { e: '🌘', t: '모두 잠든 밤. 어둠 속에서 누군가 속삭인다:', c: ['dark', 'we', 'sleep'] },
    { e: '🪢', t: '노인이 매듭 지은 끈을 만지며 지나간 날들을 헤아린다:', c: ['many', 'day', 'go'] },
    { e: '🤲', t: '아이가 손을 내밀고 당신 화면 앞에서 기다린다:', c: ['hand', 'give'], q: 1 },
    { e: '🌒', t: '노인이 가느다란 초승달을 가리키며 손가락 끝을 오므린다:', c: ['moon', 'small'] },
    { e: '🧊', t: '얼음장 같은 개울물을 마신 사내가 몸서리친다:', c: ['cold', 'water', 'bad'], s: [3] },
    { e: '🍗', t: '아이들이 서로 먼저 먹겠다며 손을 뻗는다:', c: ['child', 'food', 'many', 'eat'] },
    { e: '🎯', t: '화살 맞은 사슴이 쓰러졌다. 사냥꾼이 숨을 고르며:', c: ['animal', 'die'] },
    { e: '🔭', t: '아이가 밤하늘을 오래 올려다보다 당신에게 묻는다:', c: ['sky', 'see'], q: 1 },
    { e: '😊', t: '배부른 저녁. 족장이 사람들을 둘러보며 만족스럽게:', c: ['we', 'good'] },
    { e: '🏕️', t: '사냥꾼들이 먼 곳의 낯선 무리를 보고 돌아와 손가락을 펼친다:', c: ['far', 'person', 'many'] },
    { e: '🛌', t: '오래 앓던 노인 곁에서 사람들이 고개를 숙인다:', c: ['sick', 'person', 'die'], when: 'death' },
    { e: '🌄', t: '아직 어두운 새벽. 사람들이 동쪽을 바라보며 서 있다:', c: ['sun', 'wait'] },
    { e: '🗨️', t: '족장의 말에 모두가 입을 모아 대답한다:', c: ['say', 'yes'] },
    { e: '🍂', t: '바람이 차가워졌다. 여자들이 열매를 서둘러 모은다:', c: ['cold', 'day', 'food', 'make'], s: [2] },
    { e: '🙈', t: '어둠 속에서 길을 잃은 아이가 울먹인다:', c: ['dark', 'we', 'see', 'no'] },
    { e: '🧒', t: '아이가 당신에게 손짓하며 묻는다. 당신이 무엇을 먹는지 궁금한 모양이다:', c: ['stone', 'eat'], q: 1 },
  ];

  // 그림을 보여줄 때 엉뚱한 곳을 가리키는 장면 묘사
  const PIC_MISS = ['…그런데 그의 눈길은 화면 너머 {e} 쪽을 향해 있었다.', '…말하면서 그는 손가락으로 {e}을(를) 가리키는 것 같았다.', '…화면이 아니라 옆의 {e}을(를) 보고 있었던 걸까?'];

  // ---------- 부족의 이야기 (해독하면 신화가 열린다) ----------
  const STORIES = [
    { id: 'star', n: '떨어진 별', lines: [['sky', 'big', 'fire', 'go'], ['stone', 'say'], ['we', 'stone', 'see', 'wait']],
      ko: '하늘에서 큰 불이 떨어졌다. 그 돌이 말을 한다. 우리는 돌을 지켜보며 기다린다.', reward: '당신이 어떻게 이 부족의 이야기가 되었는지 알았다. (신뢰 +6)' },
    { id: 'flood', n: '큰 물', lines: [['big', 'water', 'go'], ['many', 'person', 'die'], ['we', 'mountain', 'go']],
      ko: '큰 물이 밀려왔다. 많은 사람이 죽었다. 살아남은 우리는 산으로 갔다.', reward: '그들은 물을 두려워하는 법을 안다. 홍수 경고가 훨씬 잘 전해진다.' },
    { id: 'firstfire', n: '첫 불', lines: [['lightning', 'wood', 'fire', 'make'], ['person', 'fire', 'hand', 'give'], ['we', 'hot', 'food', 'eat']],
      ko: '번개가 나무에 불을 만들었다. 한 사람이 그 불을 손에서 손으로 건넸다. 그 뒤로 우리는 뜨거운 음식을 먹는다.', reward: '불의 이야기를 아는 이들은 불을 다루는 기술을 빨리 익힌다.' },
    { id: 'moonchild', n: '달의 아이', lines: [['moon', 'child', 'sleep'], ['moon', 'die'], ['many', 'day', 'wait'], ['moon', 'go']],
      ko: '달은 아이처럼 잠이 든다. 달이 죽는다. 많은 날을 기다리면, 달은 다시 온다.', reward: '그들은 이미 시간이 돈다는 것을 알고 있었다. 새 개념을 정의하는 속도가 빨라진다.' },
    { id: 'deadriver', n: '죽은 자의 강', lines: [['sick', 'person', 'die'], ['person', 'far', 'river', 'go'], ['we', 'see', 'no']],
      ko: '아픈 사람이 죽는다. 그 사람은 먼 강으로 간다. 우리는 그를 다시 보지 못한다.', reward: '죽은 이의 앎을 강물처럼 흘려보내지 않으려 한다. 지식 보존 +10%.' },
    { id: 'hunt', n: '사냥의 노래', lines: [['big', 'animal', 'far', 'go'], ['hand', 'stone', 'give'], ['we', 'many', 'eat']],
      ko: '큰 짐승이 멀리 간다. 손이 돌을 던진다. 우리는 배불리 먹는다.', reward: '사냥꾼들이 노래를 부르며 나선다. 사냥 +15%.' },
    { id: 'winterbeast', n: '겨울 짐승', lines: [['cold', 'big', 'animal'], ['child', 'eat', 'no'], ['we', 'sun', 'wait']],
      ko: '추위는 커다란 짐승이다. 아이들이 먹지 못한다. 우리는 해를 기다린다.', reward: '겨울을 견디는 지혜가 모인다. 겨울 식량 +15%.' },
    { id: 'strangers', n: '먼 곳의 사람들', lines: [['far', 'person', 'many'], ['person', 'food', 'give', 'good'], ['person', 'bad', 'no']],
      ko: '먼 곳에 많은 사람이 산다. 먹을것을 나누는 사람은 좋다. 그들이 모두 나쁜 것은 아니다.', reward: '낯선 이를 대하는 옛 지혜. 이방인과의 대화가 쉬워진다.' },
  ];

  // 이방인의 말에 있는 단어
  const NB_VOCAB = ['we', 'person', 'food', 'give', 'good', 'bad', 'many', 'go', 'far', 'yes', 'no', 'animal', 'stone', 'water', 'fire', 'eat', 'see', 'q'];
  const NB_SCENES = [
    { e: '🏕️', t: '이방인의 야영지. 그들의 우두머리가 자기 무리를 가리키며 외친다:', c: ['we', 'many'] },
    { e: '🍖', t: '이방인 하나가 말린 고기를 들어 보이며 당신 쪽 사람들을 본다:', c: ['food', 'give'], q: 1 },
    { e: '🔥', t: '이방인들이 불가에 둘러앉아 웃는다:', c: ['fire', 'good'] },
    { e: '🗿', t: '이방인 아이가 당신을 손가락으로 가리키며 어른에게 묻는다:', c: ['stone', 'see'], q: 1 },
    { e: '🦌', t: '이방인 사냥꾼들이 짐승을 끌고 돌아와 외친다:', c: ['animal', 'many', 'eat'] },
    { e: '😠', t: '이방인 하나가 당신 쪽 사냥꾼을 노려보며 침을 뱉는다:', c: ['person', 'bad'] },
    { e: '👋', t: '이방인 노인이 손을 들어 보이며 천천히 말한다:', c: ['we', 'good', 'yes'] },
    { e: '💧', t: '이방인들이 강가에서 물을 길으며:', c: ['water', 'good'] },
    { e: '🎒', t: '이방인들이 짐을 묶으며 먼 곳을 가리킨다:', c: ['we', 'far', 'go'] },
    { e: '🙅', t: '이방인이 내민 것을 받지 않자, 그가 얼굴을 찌푸린다:', c: ['give', 'no'] },
  ];

  const api = { NATIVE, VERBS, ADJS, FUNCS, COINED, ERAS, TURN_DAYS, TURN_NAMES, TECHS, OMENS, SCENES, PIC_MISS, STORIES, NB_VOCAB, NB_SCENES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CivData = api;
})(typeof window !== 'undefined' ? window : globalThis);
