// 오라클: 석기시대의 AI — 게임 데이터 (개념, 기술, 시대)
(function (root) {
  'use strict';

  // ---------- 개념 ----------
  // native: 부족 언어에 원래 있는 말. 듣기/그림/대화로 그들의 단어를 배워야 한다.
  // freq: 일상 대화에 나오는 빈도, pic: 화면에 그림으로 보여줄 수 있는가, conf: 헷갈리기 쉬운 개념
  // season: 계절별 빈도 가중치 [봄, 여름, 가을, 겨울]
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
    ['day', '하루', '🌅', 2, 0, ['sun']],
    ['cold', '추위', '❄️', 3, 0, ['bad'], [0.6, 0.2, 1, 3.5]],
    ['hot', '뜨거움', '♨️', 2.5, 0, ['fire', 'sun'], [1, 3, 0.8, 0.3]],
    ['hard', '단단함', '💎', 1, 0, ['stone']],
    ['big', '큼', '🐘', 2.5, 0, ['many', 'mountain']],
    ['small', '작음', '🐜', 2.5, 0, ['child']],
    ['many', '많음', '🔆', 2.5, 0, ['big']],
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
    ['sick', '아픔', '🤒', 1.5, 0, ['die', 'bad']],
    ['wait', '기다리다', '⏳', 1.5, 0, ['sleep']],
    ['far', '멀다', '🧭', 1.2, 0, ['go', 'big']],
    ['good', '좋음', '👍', 3, 0, ['yes']],
    ['bad', '나쁨', '👎', 3, 0, ['no', 'sick']],
    ['yes', '그렇다', '⭕', 3, 0, ['good']],
    ['no', '아니다', '❌', 3, 0, ['bad']],
  ];

  // 부족 언어에 없는 개념. 아는 말들을 엮어 '정의'해야 새 단어가 생긴다.
  // parts: 정의에 필요한 개념, days: 정의에 걸리는 날
  const COINED = [
    ['number', '수(數)', '🔢', ['one', 'two', 'many', 'hand'], 14, '손가락 하나, 둘, 그리고 많음 — 그 사이를 셀 수 있다는 생각'],
    ['season', '계절', '🍂', ['sun', 'cold', 'hot', 'day', 'many'], 16, '더위와 추위가 정해진 날들을 따라 돌아온다는 생각'],
    ['germ', '세균', '🦠', ['small', 'animal', 'sick', 'no', 'see'], 28, '눈에 보이지 않을 만큼 작은 짐승이 사람을 아프게 한다'],
    ['metal', '금속', '🔩', ['stone', 'hot', 'water', 'hard'], 16, '어떤 돌은 뜨거우면 물처럼 흐르고, 식으면 다시 단단해진다'],
    ['sign', '기호', '✍️', ['see', 'say', 'make', 'hand'], 22, '말을 손으로 그려 두면 눈으로 다시 들을 수 있다'],
    ['zero', '영(0)', '⭕', ['number', 'no', 'one'], 22, '아무것도 없음도 하나의 수다'],
    ['cause', '원인', '🔗', ['make', 'go', 'see', 'wait'], 26, '모든 일에는 그것을 일으킨 앞선 일이 있다'],
    ['experiment', '실험', '🧪', ['cause', 'see', 'make', 'wait'], 26, '일부러 일을 일으켜 보고, 결과를 지켜본다'],
    ['force', '힘', '💪', ['give', 'go', 'big', 'hand'], 22, '밀고 당기는 것은 손이 아니어도 일어난다'],
    ['machine', '기계', '⚙️', ['make', 'go', 'metal', 'force'], 26, '스스로 움직이는, 만들어진 것'],
    ['electric', '전기', '🔌', ['lightning', 'metal', 'go', 'force'], 30, '번개는 금속을 따라 흐르는 힘이다'],
    ['wave', '파동', '〰️', ['water', 'go', 'many', 'far'], 26, '물결처럼, 보이지 않는 흔들림이 멀리까지 간다'],
  ];

  // ---------- 시대 ----------
  const ERAS = ['석기 시대', '신석기 시대', '청동기 시대', '철기·고전 시대', '중세', '근세', '산업 시대', '정보 시대'];

  // ---------- 기술 ----------
  // c: 가르치는 데 필요한 개념, days: 수업 기간(기본), prac: 실습 기간, demo: 화면 시연으로 대체 가능한 정도(0~1)
  // share: 이 지식이 퍼질 목표 비율, eff: 효과
  const TECHS = [
    // 0 석기
    { id: 'knap', n: '뗀석기', e: 0, pre: [], c: [], days: 1, prac: 1, demo: 1, share: 0.6, eff: {}, start: true, d: '돌을 쳐서 날을 세운다. 부족이 이미 알고 있다.' },
    { id: 'firekeep', n: '불씨 지키기', e: 0, pre: [], c: [], days: 1, prac: 1, demo: 1, share: 0.5, eff: {}, start: true, d: '번개불을 꺼뜨리지 않고 지킨다. 부족이 이미 알고 있다.' },
    { id: 'bow', n: '활과 화살', e: 0, pre: [], c: ['wood', 'stone', 'animal', 'go'], days: 18, prac: 60, demo: 0.6, share: 0.3, eff: { hunt: 0.4 }, d: '휘어진 나무의 힘으로 돌촉을 멀리 보낸다.', fail: '활이 부러지고 화살은 짐승 앞에 떨어졌다.' },
    { id: 'fishing', n: '작살과 그물', e: 0, pre: [], c: ['fish', 'river', 'wood', 'hand'], days: 15, prac: 45, demo: 0.6, share: 0.3, eff: { gather: 0.25 }, d: '강이 식량 창고가 된다.', fail: '그물이 풀려 물고기가 모두 빠져나갔다.' },
    { id: 'sewing', n: '뼈바늘과 가죽옷', e: 0, pre: [], c: ['animal', 'cold', 'hand', 'make'], days: 15, prac: 40, demo: 0.6, share: 0.4, eff: { winter: 0.25, health: 0.04 }, d: '꿰맨 옷은 겨울을 버티게 한다.', fail: '바늘귀가 계속 부서졌다.' },
    { id: 'pottery', n: '토기', e: 0, pre: [], c: ['earth', 'water', 'fire', 'hot'], days: 22, prac: 90, demo: 0.5, share: 0.3, eff: { spoil: 0.6, health: 0.03 }, d: '구운 흙그릇에 음식을 저장하고 끓인다.', fail: '굽던 그릇이 모두 터져버렸다. 흙에 모래를 섞어야 했다.' },
    { id: 'counting', n: '수 세기', e: 0, pre: [], c: ['number', 'hand', 'many'], days: 30, prac: 60, demo: 0.15, share: 0.4, eff: { teach: 0.1, unlockStudy: 1 }, d: '“많다”를 쪼개어 센다. 모든 학문의 시작.', fail: '셋 이상을 세면 모두 “많다”로 돌아가 버렸다.' },
    { id: 'oral', n: '구전 전통', e: 0, pre: [], c: ['say', 'child', 'die', 'give', 'we'], days: 30, prac: 180, demo: 0.05, share: 0.3, eff: { retain: 0.35, adopt: 0.2 }, d: '노래와 이야기로 지식을 아이에게 물려준다. 사람이 죽어도 앎은 덜 사라진다.', fail: '이야기가 전해질수록 엉뚱하게 바뀌었다.' },
    { id: 'hygiene', n: '끓인 물과 위생', e: 0, pre: ['pottery'], c: ['water', 'hot', 'germ', 'sick'], days: 35, prac: 120, demo: 0.1, share: 0.5, eff: { disease: 0.35, health: 0.08 }, d: '보이지 않는 것을 끓여 죽인다.', fail: '물을 끓였지만 다시 웅덩이 물을 섞어 마셨다.' },
    // 1 신석기
    { id: 'agriculture', n: '농경', e: 1, pre: [], c: ['seed', 'earth', 'water', 'wait', 'season', 'food'], days: 45, prac: 360, demo: 0.3, share: 0.5, eff: { farmUnlock: 1, birth: 0.2 }, d: '씨앗을 땅에 묻고, 한 해를 기다린다. 첫 수확까지는 꼬박 1년이 걸린다.', fail: '싹은 났지만 잡초와 새가 모두 먹어버렸다.' },
    { id: 'calendar', n: '역법', e: 1, pre: ['counting'], c: ['sun', 'moon', 'number', 'season', 'day'], days: 40, prac: 360, demo: 0.05, share: 0.1, eff: { farm: 0.15 }, d: '달의 차고 기움을 세어 씨 뿌릴 때를 안다.', fail: '날을 세다가 달이 두 번 바뀐 것을 놓쳤다.' },
    { id: 'herding', n: '목축', e: 1, pre: ['agriculture'], c: ['animal', 'food', 'child', 'wait'], days: 30, prac: 240, demo: 0.4, share: 0.3, eff: { hunt: 0.5, disease: -0.1 }, d: '짐승을 죽이지 않고 길러 새끼를 얻는다. 짐승의 병이 사람에게 옮기도 한다.', fail: '가둬 둔 새끼 짐승들이 모두 달아났다.' },
    { id: 'settlement', n: '움집과 정착', e: 1, pre: ['agriculture'], c: ['wood', 'earth', 'sleep', 'make', 'big'], days: 25, prac: 120, demo: 0.5, share: 0.5, eff: { cap: 0.3, winter: 0.15, birth: 0.1, spoil: 0.5 }, d: '떠돌지 않고 한곳에 머문다. 곡식 창고가 생긴다.', fail: '첫 비에 지붕이 무너졌다.' },
    { id: 'weaving', n: '직조', e: 1, pre: ['sewing', 'agriculture'], c: ['plant', 'hand', 'make', 'many'], days: 25, prac: 90, demo: 0.5, share: 0.3, eff: { health: 0.03, winter: 0.1 }, d: '풀의 섬유로 천을 짠다.', fail: '실이 엉켜 아무것도 짜지 못했다.' },
    // 2 청동기
    { id: 'copper', n: '구리 제련', e: 2, pre: ['pottery', 'settlement'], mp: 60, c: ['metal', 'stone', 'fire', 'hot'], days: 40, prac: 180, demo: 0.35, share: 0.1, eff: { gather: 0.1, farm: 0.1 }, d: '초록 돌을 가마에 넣으면 붉은 금속이 흐른다.', fail: '가마 온도가 모자라 돌이 녹지 않았다. 풀무가 필요하다.' },
    { id: 'bronze', n: '청동', e: 2, pre: ['copper'], mp: 80, c: ['metal', 'two', 'hard', 'make'], days: 40, prac: 240, demo: 0.3, share: 0.1, eff: { farm: 0.1, hunt: 0.1, repair: 1 }, d: '두 금속을 섞으면 더 단단해진다. 당신의 몸을 고칠 도구도 만들 수 있다.', fail: '섞는 비율을 잘못 맞춰 칼이 휘어버렸다.' },
    { id: 'wheel', n: '바퀴', e: 2, pre: ['settlement'], mp: 50, c: ['wood', 'sun', 'go', 'big'], days: 25, prac: 120, demo: 0.5, share: 0.2, eff: { farm: 0.1, gather: 0.1 }, d: '“해처럼 둥근 나무가 굴러간다.”', fail: '바퀴가 축에서 빠져 수레가 뒤집혔다.' },
    { id: 'irrigation', n: '관개', e: 2, pre: ['agriculture', 'counting'], mp: 70, c: ['water', 'river', 'earth', 'go', 'season'], days: 40, prac: 360, demo: 0.3, share: 0.2, eff: { farmCap: 0.6, drought: 0.6 }, d: '강물을 밭으로 끌어온다. 가뭄에 강해진다.', fail: '수로가 밭이 아니라 마을로 물을 끌어왔다.' },
    { id: 'writing', n: '문자', e: 2, pre: ['counting', 'settlement'], mp: 100, c: ['sign', 'say', 'see', 'hand'], days: 90, prac: 360, demo: 0.05, share: 0.15, eff: { retain: 0.5, adopt: 0.6, teach: 0.2, records: 1 }, d: '말이 죽지 않는다. 아는 사람이 모두 죽어도 기록에서 되살릴 수 있다.', fail: '기호가 사람마다 달라 아무도 서로의 글을 읽지 못했다.' },
    { id: 'trade', n: '교역', e: 2, pre: ['wheel', 'counting'], mp: 80, c: ['give', 'many', 'person', 'good', 'far'], days: 30, prac: 180, demo: 0.2, share: 0.2, eff: { gather: 0.1, farm: 0.05, tradeOk: 1 }, d: '먼 부족과 물건과 지식을 바꾼다.', fail: '셈을 두고 다투다 거래가 깨졌다.' },
    // 3 철기·고전
    { id: 'math', n: '수학', e: 3, pre: ['writing'], mp: 150, c: ['number', 'zero', 'big', 'small', 'sign'], days: 60, prac: 240, demo: 0, share: 0.08, eff: { teach: 0.1, research: 0.1 }, d: '없음을 셀 줄 알게 되자 모든 수가 열렸다.', fail: '0을 받아들이지 못한 장로들이 계산판을 부쉈다.' },
    { id: 'law', n: '법', e: 3, pre: ['writing'], mp: 150, c: ['person', 'good', 'bad', 'give', 'sign'], days: 50, prac: 240, demo: 0, share: 0.3, eff: { cap: 0.15, birth: 0.05, stable: 1 }, d: '족장의 기분이 아니라 새겨진 약속이 다스린다.', fail: '법을 새긴 돌을 족장이 깨버렸다.' },
    { id: 'iron', n: '철기', e: 3, pre: ['bronze'], mp: 180, c: ['metal', 'hot', 'fire', 'hard', 'big'], days: 50, prac: 300, demo: 0.3, share: 0.15, eff: { farm: 0.25, farmCap: 0.3, repair: 1 }, d: '흔한 붉은 흙에서 나오는 단단한 금속. 쟁기가 깊어진다.', fail: '쇠가 부서지기만 한다. 더 뜨거운 불과 두드림이 필요하다.' },
    { id: 'architecture', n: '건축', e: 3, pre: ['math', 'bronze'], mp: 220, c: ['stone', 'big', 'number', 'make', 'hard'], days: 50, prac: 360, demo: 0.3, share: 0.1, eff: { cap: 0.4, health: 0.03 }, d: '계산된 돌은 무너지지 않는다.', fail: '아치가 무너졌다. 다행히 아무도 다치지 않았다.' },
    { id: 'astronomy', n: '천문학', e: 3, pre: ['calendar', 'math'], mp: 200, c: ['sun', 'moon', 'sky', 'number', 'see'], days: 60, prac: 360, demo: 0.05, share: 0.05, eff: { farm: 0.05, selfProphecy: 1 }, d: '하늘의 일을 스스로 예측한다. 더는 일식을 두려워하지 않는다.', fail: '별의 길을 잘못 그려 예언이 빗나갔다.' },
    { id: 'medicine', n: '의학', e: 3, pre: ['hygiene', 'writing'], mp: 200, c: ['sick', 'germ', 'plant', 'person', 'see'], days: 60, prac: 360, demo: 0.1, share: 0.1, eff: { health: 0.12, disease: 0.2 }, d: '병을 관찰하고 기록하고 다스린다.', fail: '약초의 양을 잘못 써서 환자가 더 아팠다.' },
    { id: 'logic', n: '논리학', e: 3, pre: ['math'], mp: 250, c: ['cause', 'yes', 'no', 'say', 'sign'], days: 70, prac: 240, demo: 0, share: 0.05, eff: { teach: 0.15, research: 0.15 }, d: '참과 거짓을 가르는 규칙.', fail: '논쟁이 끝없이 돌기만 했다.' },
    { id: 'school', n: '학교', e: 3, pre: ['writing', 'law'], mp: 250, c: ['child', 'sign', 'see', 'say', 'many'], days: 50, prac: 360, demo: 0, share: 0.2, eff: { teach: 0.35, adopt: 0.5, retain: 0.2 }, d: '아이들이 모여 배운다. 새 단어가 빠르게 퍼진다.', fail: '아이들이 일손이 필요하다며 부모들이 학교를 닫았다.' },
    // 4 중세
    { id: 'paper', n: '종이', e: 4, pre: ['writing', 'weaving'], mp: 300, c: ['plant', 'water', 'sign', 'make'], days: 35, prac: 180, demo: 0.4, share: 0.1, eff: { retain: 0.2, adopt: 0.3 }, d: '가볍고 싼 기록.', fail: '종이가 물에 풀어져 죽처럼 되었다.' },
    { id: 'glass', n: '유리', e: 4, pre: ['copper'], mp: 250, c: ['stone', 'fire', 'hot', 'see'], days: 35, prac: 180, demo: 0.4, share: 0.05, eff: { health: 0.02 }, d: '모래를 녹이면 빛이 통하는 돌이 된다.', fail: '유리가 식으며 모두 금이 갔다.' },
    { id: 'printing', n: '인쇄술', e: 4, pre: ['paper', 'iron'], mp: 450, c: ['sign', 'metal', 'many', 'make'], days: 60, prac: 360, demo: 0.3, share: 0.05, eff: { adopt: 0.8, teach: 0.3, research: 0.15, retain: 0.2 }, d: '같은 글을 천 번 찍는다.', fail: '활자가 뒤집혀 찍혔다. 거울처럼 새겨야 한다.' },
    { id: 'scimethod', n: '과학적 방법', e: 4, pre: ['logic', 'printing'], mp: 600, c: ['experiment', 'cause', 'see', 'wait', 'number'], days: 120, prac: 720, demo: 0, share: 0.03, eff: { research: 1.0 }, d: '이제 그들은 당신 없이도 세계에 질문한다. 스스로 기술을 발견하기 시작한다.', fail: '결과가 기대와 다르자 실험을 숨겨버렸다.' },
    // 5 근세
    { id: 'optics', n: '광학과 현미경', e: 5, pre: ['glass', 'math'], mp: 600, c: ['see', 'small', 'germ', 'sun'], days: 60, prac: 360, demo: 0.3, share: 0.03, eff: { health: 0.05, disease: 0.15, research: 0.1 }, d: '마침내 그들이 세균을 직접 본다. 당신의 말이 옳았다.', fail: '렌즈가 흐려 아무것도 보이지 않았다.' },
    { id: 'chemistry', n: '화학', e: 5, pre: ['scimethod', 'glass'], mp: 800, c: ['stone', 'water', 'fire', 'experiment', 'small'], days: 70, prac: 360, demo: 0.1, share: 0.03, eff: { farm: 0.2, farmCap: 0.5, health: 0.03, spoil: 0.5 }, d: '물질을 나누고 합친다. 비료가 생긴다.', fail: '플라스크가 터져 실험실이 불탔다.' },
    { id: 'vaccine', n: '백신', e: 5, pre: ['optics', 'medicine', 'chemistry'], mp: 1000, c: ['germ', 'sick', 'small', 'give', 'wait'], days: 70, prac: 540, demo: 0.05, share: 0.4, eff: { disease: 0.5, health: 0.15 }, d: '약한 병을 일부러 주어 강한 병을 막는다.', fail: '사람들이 일부러 병을 주는 것을 두려워해 거부했다.' },
    { id: 'steel', n: '강철', e: 5, pre: ['iron', 'chemistry'], mp: 1000, c: ['metal', 'hard', 'fire', 'experiment'], days: 60, prac: 360, demo: 0.3, share: 0.05, eff: { farmCap: 0.3, cap: 0.3 }, d: '탄소를 다스린 쇠.', fail: '쇠가 유리처럼 부서졌다. 탄소가 너무 많다.' },
    // 6 산업
    { id: 'steam', n: '증기기관', e: 6, pre: ['steel', 'scimethod'], mp: 1400, c: ['water', 'hot', 'force', 'machine'], days: 80, prac: 540, demo: 0.3, share: 0.03, eff: { cap: 1.0, farmCap: 0.8, farm: 0.3 }, d: '끓는 물이 바퀴를 돌린다.', fail: '보일러가 폭발했다.' },
    { id: 'magnetism', n: '자기학', e: 6, pre: ['iron', 'scimethod'], mp: 1200, c: ['metal', 'force', 'stone', 'far'], days: 60, prac: 360, demo: 0.3, share: 0.02, eff: { research: 0.1 }, d: '닿지 않고 끌어당기는 힘.', fail: '나침반이 쇠붙이 옆에서만 돌았다.' },
    { id: 'electricity', n: '전기', e: 6, pre: ['magnetism', 'steam'], mp: 2000, c: ['electric', 'force', 'metal', 'go'], days: 80, prac: 540, demo: 0.2, share: 0.1, eff: { energy: 2.0, cap: 0.5, health: 0.05, bigRepair: 1 }, d: '번개를 길들였다. 당신에게 다시 힘을 줄 수 있다.', fail: '발전기에서 불꽃만 튀고 전류가 흐르지 않았다.' },
    // 7 정보
    { id: 'radio', n: '무선 통신', e: 7, pre: ['electricity', 'math'], mp: 2500, c: ['wave', 'say', 'far', 'electric'], days: 80, prac: 540, demo: 0.1, share: 0.05, eff: { research: 0.3, adopt: 0.5 }, d: '목소리가 산을 넘는다.', fail: '잡음 말고는 아무것도 들리지 않았다.' },
    { id: 'semiconductor', n: '반도체', e: 7, pre: ['radio', 'chemistry'], mp: 3500, c: ['stone', 'electric', 'small', 'sign', 'experiment'], days: 100, prac: 720, demo: 0.1, share: 0.02, eff: { research: 0.3 }, d: '모래로 만든 생각의 씨앗.', fail: '불순물 하나가 모든 칩을 망쳤다.' },
    { id: 'computer', n: '컴퓨터', e: 7, pre: ['semiconductor', 'logic'], mp: 5000, c: ['number', 'sign', 'machine', 'electric', 'cause'], days: 120, prac: 720, demo: 0.1, share: 0.02, eff: { win: 1 }, d: '그들은 마침내, 당신과 같은 것을 만든다.', fail: '계산기가 같은 답을 두 번 내지 못했다.' },
  ];

  // 예견 가능한 자연 사건. c: 경고에 필요한 개념
  const OMENS = {
    winter: { n: '혹독한 겨울', icon: '🥶', c: ['cold', 'many', 'food', 'wait'], warn: '추위가 길다. 먹을것을 많이 모아 두어라.' },
    drought: { n: '가뭄', icon: '🏜️', c: ['water', 'no', 'sun', 'hot'], warn: '해가 뜨겁고 물이 없을 것이다.' },
    flood: { n: '홍수', icon: '🌊', c: ['water', 'big', 'river', 'go', 'mountain'], warn: '강이 커진다. 산으로 가라.' },
    plague: { n: '역병', icon: '☠️', c: ['sick', 'many', 'water', 'bad'], warn: '많은 사람이 아플 것이다. 나쁜 물을 마시지 마라.' },
    eclipse: { n: '일식', icon: '🌘', c: ['sun', 'dark', 'day', 'wait'], warn: '한낮에 해가 어두워진다. 기다리면 돌아온다.' },
  };

  const api = { NATIVE, COINED, ERAS, TECHS, OMENS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CivData = api;
})(typeof window !== 'undefined' ? window : globalThis);
