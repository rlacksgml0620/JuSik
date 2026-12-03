'use strict';
// ===== 비탈리아 도감 =====
// S(id, 이름, 타입, [H,A,B,C,D,S], 옵션)
// 옵션: evo:[다음, 레벨], sh: 도트 형태, dex: 설명, sig: 전용기, gm: 다이미니미 기술, ex: 버전 한정, leg: 1준전설 2전설 3환상/보스, rate: 포획률
const SPECIES = {}; const DEX = [];
function S(id, name, types, base, o = {}) {
  const sp = { id, name, types, base, ...o, no: DEX.length + 1 };
  sp.bst = base.reduce((a, b) => a + b, 0);
  sp.rate = o.rate || (o.leg ? 3 : Math.max(25, Math.round(255 - sp.bst * 0.38)));
  sp.exp = Math.round(sp.bst * (o.leg ? 0.6 : 0.42));
  SPECIES[id] = sp; DEX.push(id);
}
const C = (...c) => c;

// ---- 스타팅: 풀 / 불꽃 / 물 ----
S('basilling', '바질링', ['grass'], [45, 49, 50, 60, 55, 51], { evo: ['pestodon', 16], sh: { b: 'biped', c: C('#5cbf4a', '#e6f5b0', '#2f8a3a', '#f6e7a8'), e: 'cute', f: ['leaf_head', 'tail_leaf', 'belly'] }, dex: '머리에 바질 잎이 돋은 도마뱀 포켓몬. 기분이 좋으면 상큼한 향을 풍긴다.' });
S('pestodon', '페스토돈', ['grass'], [60, 64, 65, 80, 70, 63], { evo: ['basilisk', 36], sh: { b: 'biped', c: C('#46a845', '#e3f2a4', '#2a6f2f', '#f1d873'), e: 'sharp', f: ['leaf_head', 'tail_leaf', 'spikes', 'belly'], w: 1.1 }, dex: '잎사귀를 빻아 만든 녹색 소스를 볼에 모아 둔다. 상처에 바르면 금세 낫는다.' });
S('basilisk', '바질리스크', ['grass', 'dragon'], [80, 92, 80, 105, 83, 90], { sig: 'pestostorm', gm: 'gm_pesto', sh: { b: 'biped', c: C('#2f8f3e', '#d9f08a', '#d4a72c', '#7be36b'), e: 'sharp', f: ['crown', 'mane', 'spikes', 'tail_leaf'], w: 1.1 }, dex: '바질의 왕. 노려본 상대를 잎사귀 폭풍으로 감싸 꼼짝 못 하게 만든다고 전해진다.' });
S('mokapin', '모카핀', ['fire'], [44, 58, 48, 52, 45, 63], { evo: ['mokaccino', 16], sh: { b: 'object', o: 'moka', c: C('#c5c9d6', '#6b4630', '#ff8a2a', '#3a3a48'), e: 'cute', f: ['steam'] }, dex: '모카포트를 닮은 포켓몬. 배 속에서 늘 커피가 끓고 있어 만지면 따뜻하다.' });
S('mokaccino', '모카치노', ['fire'], [60, 78, 65, 65, 58, 80], { evo: ['espressimo', 36], sh: { b: 'biped', c: C('#9a6a44', '#f2dcc0', '#ff7b22', '#c4c8d6'), e: 'sharp', f: ['pot_head', 'steam', 'flame_feet', 'belly'] }, dex: '증기를 뿜어내며 재빠르게 달린다. 아침이면 근처 사람들의 잠을 깨운다.' });
S('espressimo', '에스프레시모', ['fire', 'steel'], [78, 115, 95, 80, 72, 90], { sig: 'espressoshot', gm: 'gm_espresso', sh: { b: 'biped', c: C('#6a4430', '#f0dcc0', '#ff6a1a', '#c4c8d6'), e: 'sharp', f: ['pot_head', 'steam', 'cape', 'flame_feet'] }, dex: '진하게 응축된 열기를 주먹에 담아 한 방에 쏟아낸다. 기사도를 중시하는 포켓몬.' });
S('sepino', '세피노', ['water'], [48, 45, 47, 62, 55, 53], { evo: ['neropia', 16], sh: { b: 'biped', c: C('#7d8fe0', '#eef0ff', '#20203a', '#f2a6c6'), e: 'cute', f: ['cheeks'] }, dex: '작은 갑오징어 포켓몬. 놀라면 먹물을 뿜는데, 먹물로 바닥에 그림을 그리는 버릇이 있다.' });
S('neropia', '네로피아', ['water'], [63, 60, 60, 85, 70, 72], { evo: ['sepiarone', 36], sh: { b: 'biped', c: C('#5a68c4', '#e6e8ff', '#1a1a2e', '#d84a5a'), e: 'calm', f: ['beret'], w: 1.1 }, dex: '먹물로 벽화를 그리는 화가 포켓몬. 작품을 칭찬받으면 몸 색이 반짝인다.' });
S('sepiarone', '세피아로네', ['water', 'dark'], [80, 75, 75, 115, 85, 95], { sig: 'inkblot', gm: 'gm_ink', sh: { b: 'biped', c: C('#3a3f8a', '#d8dcff', '#121220', '#c9a23a'), e: 'sharp', f: ['beret', 'cape'], w: 1.2 }, dex: '거장이라 불리는 포켓몬. 먹물로 그린 환영으로 상대를 혼란에 빠뜨린다.' });

// ---- 벌레 ----
S('setino', '세티노', ['bug'], [40, 35, 35, 25, 25, 40], { evo: ['bozzolo', 7], sh: { b: 'larva', c: C('#f4efe0', '#d8c9a8', '#7aa45a', '#000'), e: 'cute' }, dex: '뽕잎을 먹고 자라는 누에 포켓몬. 입에서 뽑는 실은 최고급 비단이 된다.' });
S('bozzolo', '보졸로', ['bug'], [50, 25, 55, 25, 55, 15], { evo: ['setafalena', 12], sh: { b: 'object', o: 'cocoon', c: C('#f6f0dc', '#d9cfae', '#a69b7d', '#000'), e: 'sleepy' }, dex: '비단 고치 속에서 꼼짝 않고 진화를 기다린다. 고치는 의외로 단단하다.' });
S('setafalena', '세타팔레나', ['bug', 'psychic'], [70, 45, 55, 90, 80, 85], { sig: 'silverwind', sh: { b: 'insect', c: C('#f2f0f8', '#c9c2e8', '#9a86d8', '#e8d070'), e: 'cute', f: ['wings_moth', 'antennae_f'] }, dex: '날갯짓할 때마다 은빛 비늘가루가 흩날린다. 코모 호숫가에 많이 산다.' });
S('lucciolo', '루치올로', ['bug'], [40, 40, 40, 45, 40, 55], { evo: ['lucciola', 22], sh: { b: 'insect', c: C('#3e4a3a', '#d8e070', '#fff27a', '#000'), e: 'cute', f: ['glow_tail', 'antennae'], s: 0.55 }, dex: '여름밤 들판을 빛으로 수놓는 반딧불이 포켓몬.' });
S('lucciola', '루치올라', ['bug', 'electric'], [65, 55, 60, 95, 75, 95], { sh: { b: 'insect', c: C('#2f3a46', '#ecf06a', '#fff27a', '#9fe0ff'), e: 'sharp', f: ['glow_tail', 'wings_bug', 'antennae'] }, dex: '꼬리의 빛을 전기로 바꿔 쏜다. 무리가 모이면 마을 전체가 밝아진다.' });
S('vespino', '베스피노', ['bug'], [45, 55, 40, 30, 35, 65], { evo: ['vesparo', 28], sh: { b: 'insect', c: C('#f2c230', '#2a2a2a', '#e8f4ff', '#c33'), e: 'sharp', f: ['stripes', 'wings_bug', 'antennae'], s: 0.6 }, dex: '골목길을 붕붕 날아다닌다. 날개 소리가 오토바이 엔진 소리와 닮았다.' });
S('vesparo', '베스파로', ['bug', 'steel'], [70, 105, 90, 50, 65, 100], { sh: { b: 'insect', c: C('#e8b51c', '#2a2a2a', '#dce8f4', '#a8b0c0'), e: 'sharp', f: ['stripes', 'wings_bug', 'stinger', 'antennae'] }, dex: '강철 갑옷을 두른 말벌 포켓몬. 좁은 골목도 엄청난 속도로 빠져나간다.' });
S('tarantella', '타란텔라', ['bug', 'fighting'], [75, 100, 70, 50, 70, 105], { sig: 'tarantella', sh: { b: 'spider', c: C('#6a3d2a', '#e05a3a', '#f2d070', '#000'), e: 'sharp', f: ['skirt'] }, dex: '쉬지 않고 빙글빙글 춤을 춘다. 그 춤에 휘말리면 정신이 아찔해진다.' });

// ---- 노말 / 땅 ----
S('sorcino', '소르치노', ['normal'], [40, 55, 35, 35, 35, 70], { evo: ['sorcione', 20], sh: { b: 'quad', c: C('#a8a2a0', '#f0d8d0', '#e88a9a', '#000'), e: 'cute', f: ['ears_round', 'tail_thin', 'whiskers'], s: 0.55 }, dex: '도시의 지하 수로에 사는 쥐 포켓몬. 치즈 냄새를 맡으면 어디든 나타난다.' });
S('sorcione', '소르치오네', ['normal', 'dark'], [70, 90, 60, 50, 60, 97], { sh: { b: 'biped', c: C('#7c7472', '#e6c8c0', '#2a2a36', '#d84a4a'), e: 'sharp', f: ['ears_round', 'tail_thin', 'mask', 'scarf'] }, dex: '가면으로 눈을 가린 쥐 포켓몬. 주방에서 음식을 훔치는 솜씨가 일품이다.' });
S('lupino', '루피노', ['dark'], [45, 62, 40, 40, 40, 62], { evo: ['luparoma', 30], ex: 'spear', sh: { b: 'quad', c: C('#8a6a4a', '#e8d6b8', '#3a2a1e', '#000'), e: 'cute', f: ['ears_pointy', 'tail_fluffy'], s: 0.6 }, dex: '혼자서는 겁이 많지만 무리와 함께라면 용감해지는 늑대 포켓몬.' });
S('luparoma', '루파로마', ['dark', 'normal'], [90, 110, 80, 60, 80, 95], { ex: 'spear', sh: { b: 'quad', c: C('#9a7448', '#f0dcb4', '#5a3a20', '#c9a23a'), e: 'sharp', f: ['ears_pointy', 'tail_fluffy', 'mane'], w: 1.2 }, dex: '도시를 세운 쌍둥이를 길렀다는 전설의 늑대. 새끼 포켓몬을 보면 지켜 준다.' });
S('canarino', '카나리노', ['normal', 'flying'], [40, 40, 35, 50, 40, 60], { evo: ['primadonna', 32], sh: { b: 'bird', c: C('#f6d63a', '#fff4b0', '#f08a2a', '#000'), e: 'cute', s: 0.55 }, dex: '하루 종일 노래하는 작은 새 포켓몬. 음정이 정확해 극장에서 사랑받는다.' });
S('primadonna', '프리마돈나', ['normal', 'fairy'], [80, 60, 70, 110, 95, 90], { sig: 'ariadivina', sh: { b: 'bird', c: C('#f2b63a', '#fff0c8', '#d84a7a', '#ffffff'), e: 'calm', f: ['tail_fan', 'tiara'] }, dex: '오페라 극장의 주인공. 고음 한 번에 유리창이 흔들린다.' });
S('gnocchi', '뇨키', ['normal'], [60, 80, 95, 30, 70, 40], { gm: 'gm_gnocchi', sh: { b: 'object', o: 'gnocchi', c: C('#f2dca0', '#d8b870', '#b88a40', '#000'), e: 'cute' }, dex: '작은 감자 반죽들이 모여 사는 포켓몬. 흩어져도 금세 다시 뭉친다.' });
S('cinghino', '친기노', ['ground'], [50, 60, 50, 30, 40, 45], { evo: ['cinghiale', 30], sh: { b: 'quad', c: C('#a8784a', '#e6c89a', '#6a4a2a', '#000'), e: 'cute', f: ['ears_pointy', 'stripes_back', 'snout'], s: 0.58 }, dex: '등에 줄무늬가 있는 아기 멧돼지 포켓몬. 송로버섯 냄새를 잘 맡는다.' });
S('cinghiale', '친기알레', ['ground', 'dark'], [100, 110, 90, 50, 65, 70], { sh: { b: 'quad', c: C('#5a3e2c', '#a88058', '#f6f0e0', '#000'), e: 'angry', f: ['ears_pointy', 'mane', 'tusks', 'snout'], w: 1.25 }, dex: '숲의 폭군. 무엇이든 들이받아 쓰러뜨리지만 새끼에게는 다정하다.' });

// ---- 불꽃 ----
S('pizzarino', '피자리노', ['fire', 'normal'], [50, 55, 50, 60, 50, 50], { evo: ['margherito', 30], sh: { b: 'object', o: 'pizza', c: C('#f4c860', '#e84a30', '#fff6d8', '#4a9a3a'), e: 'cute' }, dex: '갓 구운 빵 냄새가 나는 포켓몬. 열이 오르면 치즈가 녹아내린다.' });
S('margherito', '마르게리토', ['fire', 'normal'], [85, 90, 85, 95, 80, 75], { sh: { b: 'object', o: 'oven', c: C('#c8643a', '#f2e2c8', '#ff8a20', '#7a3a1e'), e: 'sharp' }, dex: '돌가마 몸속에서 400도의 불꽃이 타오른다. 장인들이 소중히 모신다.' });
S('vesuvino', '베수비노', ['ground', 'fire'], [50, 60, 55, 40, 45, 40], { evo: ['vesuvione', 33], sh: { b: 'quad', c: C('#6a5048', '#f08a3a', '#ffd04a', '#000'), e: 'sleepy', f: ['claws', 'snout'], s: 0.6 }, dex: '화산 근처 따뜻한 흙을 파며 사는 두더지 포켓몬.' });
S('vesuvione', '베수비오네', ['ground', 'fire'], [90, 105, 100, 90, 70, 55], { sig: 'vesuvius', sh: { b: 'quad', c: C('#4e3a36', '#e8602a', '#ffcf3a', '#7a6a64'), e: 'angry', f: ['volcano_back', 'claws', 'snout'], w: 1.25 }, dex: '등의 분화구가 백 년에 한 번 크게 분화한다고 한다.' });
S('chimera', '키메라', ['fire', 'poison'], [85, 100, 80, 100, 80, 90], { ex: 'mace', sh: { b: 'quad', c: C('#c88a3a', '#f2d48a', '#8a4ab0', '#5a8a3a'), e: 'angry', f: ['mane', 'tail_snake', 'horns2'], w: 1.15 }, dex: '사자의 몸, 염소의 뿔, 뱀의 꼬리를 가졌다. 고대 청동상의 모델이 되었다.' });
S('cerbino', '체르비노', ['dark', 'fire'], [50, 65, 45, 55, 45, 60], { evo: ['cerbero', 40], ex: 'mace', sh: { b: 'quad', c: C('#3a2e36', '#e8602a', '#ffb43a', '#000'), e: 'cute', f: ['ears_pointy', 'collar'], s: 0.6 }, dex: '세 갈래 꼬리를 흔드는 강아지 포켓몬. 지옥문을 지키는 개의 후예라고 한다.' });
S('cerbero', '체르베로', ['dark', 'fire'], [90, 115, 80, 90, 75, 100], { ex: 'mace', sh: { b: 'quad', c: C('#2a2028', '#e8502a', '#ffb43a', '#000'), e: 'angry', f: ['heads3', 'ears_pointy', 'collar', 'tail_flame'], w: 1.3 }, dex: '세 개의 머리가 교대로 잠들기 때문에 결코 틈을 보이지 않는다.' });
S('polifemo', '폴리페모', ['rock', 'fire'], [110, 120, 100, 70, 70, 40], { sh: { b: 'humanoid', face: 'skin', c: C('#8a7a6a', '#f0a040', '#ffdf4a', '#5a4a3a'), e: 'cyclops', f: ['club'], w: 1.3 }, dex: '시칠리아의 화산에 사는 외눈 거인 포켓몬. 바위를 던져 배를 쫓아낸다.' });
S('muranino', '무라니노', ['fire', 'psychic'], [45, 40, 40, 65, 55, 60], { evo: ['vetrofenice', 38], sh: { b: 'bird', c: C('#7ad0e8', '#d8f6ff', '#ff8a3a', '#000'), e: 'cute', f: ['glass'], s: 0.55 }, dex: '유리로 된 몸을 가진 새 포켓몬. 불꽃을 삼켜 몸을 단단하게 굳힌다.' });
S('vetrofenice', '베트로피니체', ['fire', 'psychic'], [80, 60, 70, 115, 100, 100], { sh: { b: 'bird', c: C('#4ab8e0', '#e6fbff', '#ff6a2a', '#ffd84a'), e: 'calm', f: ['glass', 'tail_fan', 'crest'] }, dex: '불사조처럼 몇 번이고 녹았다가 다시 빚어진다. 빛을 받으면 일곱 빛깔로 빛난다.' });

// ---- 물 ----
S('polpo', '폴포', ['water'], [50, 65, 45, 45, 45, 50], { evo: ['polpone', 28], sh: { b: 'ceph', o: 'octo', c: C('#e86a6a', '#ffd6c8', '#9a2a3a', '#000'), e: 'cute', s: 0.6 }, dex: '바위틈에 숨어 사는 문어 포켓몬. 다리 여덟 개로 무엇이든 붙잡는다.' });
S('polpone', '폴포네', ['water', 'fighting'], [90, 110, 80, 60, 75, 75], { sh: { b: 'ceph', o: 'octo', c: C('#c8443e', '#ffc8b8', '#7a1a28', '#f6f6f6'), e: 'angry', f: ['headband'], w: 1.25 }, dex: '여덟 개의 다리로 연속 펀치를 날린다. 어부들과 팔씨름을 즐긴다.' });
S('pesceto', '페셰토', ['water'], [45, 60, 45, 35, 40, 70], { evo: ['spadaro', 34], sh: { b: 'fish', c: C('#5a86c8', '#e0ecf8', '#2a4a8a', '#000'), e: 'cute', f: ['bill'], s: 0.6 }, dex: '뾰족한 주둥이로 물살을 가르는 새끼 황새치 포켓몬.' });
S('spadaro', '스파다로', ['water', 'steel'], [75, 115, 80, 60, 70, 105], { sh: { b: 'fish', c: C('#3a5a9a', '#d8e4f4', '#c8ccd8', '#000'), e: 'sharp', f: ['bill', 'fins', 'sail'], w: 1.2 }, dex: '강철처럼 단단한 칼 주둥이로 배의 바닥도 뚫는다. 지중해 최고의 검객.' });
S('trevino', '트레비노', ['water', 'fairy'], [50, 35, 50, 60, 60, 45], { evo: ['trevi', 35], sh: { b: 'blob', c: C('#8ad0f0', '#eaf8ff', '#e8c04a', '#000'), e: 'cute', f: ['coin', 'droplet'], s: 0.55 }, dex: '분수에 던져진 동전에 깃든 소원이 모여 태어났다고 한다.' });
S('trevi', '트레비', ['water', 'fairy'], [85, 55, 85, 105, 110, 60], { sig: 'fontana', sh: { b: 'object', o: 'fountain', c: C('#e6e2d8', '#6ac0f0', '#e8c04a', '#b8b0a0'), e: 'calm' }, dex: '이 포켓몬에게 등을 돌리고 동전을 던지면 다시 이곳에 돌아온다는 전설이 있다.' });
S('aquadotto', '아쿠아둑토', ['water', 'rock'], [100, 95, 120, 65, 80, 35], { sh: { b: 'object', o: 'arch', c: C('#d8b890', '#6ab0e8', '#a88a60', '#000'), e: 'sleepy' }, dex: '고대의 수로가 포켓몬이 되었다. 몸속의 물은 언제나 맑고 차갑다.' });
S('partenope', '파르테노페', ['water', 'psychic'], [80, 55, 70, 115, 100, 95], { sh: { b: 'mermaid', c: C('#5ac8c0', '#f6dcc8', '#e8607a', '#3a6ad0'), e: 'calm', f: ['long_hair'] }, dex: '나폴리 앞바다에 사는 세이렌 포켓몬. 노랫소리를 들은 뱃사람은 넋을 잃는다.' });
S('scilla', '스킬라', ['water', 'dark'], [90, 115, 85, 85, 80, 85], { ex: 'spear', sh: { b: 'serpent', c: C('#2a6a7a', '#a8e0d8', '#e8e8e8', '#000'), e: 'angry', f: ['fins', 'fangs'], w: 1.1 }, dex: '해협의 바위에 숨어 지나가는 배를 노린다. 카리디와는 앙숙이다.' });
S('cariddi', '카리디', ['water', 'ground'], [110, 85, 90, 115, 90, 50], { ex: 'mace', sh: { b: 'object', o: 'whirlpool', c: C('#2a5aa0', '#8ad0f0', '#e8e8f8', '#000'), e: 'angry' }, dex: '하루 세 번 바닷물을 삼켰다 토해 내며 거대한 소용돌이를 만든다.' });

// ---- 풀 ----
S('limone', '리모네', ['grass'], [45, 40, 45, 60, 50, 55], { evo: ['limoncella', 25], sh: { b: 'blob', c: C('#f6e03a', '#fff8b0', '#4aa83a', '#000'), e: 'cute', f: ['leaf_head', 'lemon'], s: 0.55 }, dex: '아말피 해안의 레몬 나무에서 태어났다. 몸에서 새콤한 향이 난다.' });
S('limoncella', '리몬첼라', ['grass', 'fairy'], [75, 60, 70, 100, 90, 95], { sh: { b: 'humanoid', face: 'skin', c: C('#f6e03a', '#fff8d0', '#4aa83a', '#7ad0f0'), e: 'calm', f: ['wings_bug', 'leaf_head', 'dress'], s: 0.85 }, dex: '레몬 향이 나는 바람을 일으켜 지친 포켓몬에게 활력을 준다.' });
S('castanino', '카스타니노', ['grass'], [50, 60, 70, 30, 40, 30], { evo: ['castagnone', 32], sh: { b: 'blob', c: C('#7a4a2a', '#c8a070', '#5a8a3a', '#000'), e: 'cute', f: ['spiky'], s: 0.55 }, dex: '가시 껍질 속에 숨어 데굴데굴 굴러다니는 밤송이 포켓몬.' });
S('castagnone', '카스타뇨네', ['grass', 'rock'], [90, 105, 125, 50, 70, 40], { sh: { b: 'quad', c: C('#6a4024', '#d8b080', '#4a7a2a', '#000'), e: 'sharp', f: ['spiky', 'snout'], w: 1.2 }, dex: '등의 가시는 바위처럼 단단하다. 가을이면 가시 사이로 밤알이 맺힌다.' });
S('cipressino', '치프레티노', ['grass', 'ghost'], [45, 50, 55, 55, 55, 40], { evo: ['cipresso', 35], sh: { b: 'object', o: 'cypress', c: C('#2a5a3a', '#4a8a5a', '#9a7ad8', '#000'), e: 'glow', s: 0.6 }, dex: '언덕 위 사이프러스 길에 서 있다. 밤이 되면 혼자서 걸어 다닌다.' });
S('cipresso', '치프레소', ['grass', 'ghost'], [80, 90, 90, 95, 95, 50], { sh: { b: 'object', o: 'cypress', c: C('#1e4a30', '#3a7a4a', '#b08ae8', '#000'), e: 'glow', f: ['wisps'] }, dex: '오래된 묘지를 지키는 나무 포켓몬. 길 잃은 영혼을 하늘로 안내한다.' });
S('faunino', '파우니노', ['grass', 'fairy'], [50, 55, 45, 55, 50, 60], { evo: ['fauno', 34], sh: { b: 'biped', c: C('#c8a07a', '#f6e6d0', '#6aa84a', '#000'), e: 'cute', f: ['horns2', 'ears_pointy', 'leaf_head'], s: 0.6 }, dex: '숲속에서 뛰노는 아기 염소 포켓몬. 풀피리를 불며 친구를 부른다.' });
S('fauno', '파우노', ['grass', 'fairy'], [80, 85, 70, 100, 85, 100], { sh: { b: 'humanoid', face: 'skin', c: C('#b08a64', '#f2dcc0', '#5a9a3a', '#e8c04a'), e: 'calm', f: ['horns2', 'ears_pointy', 'pipes', 'fur_legs'] }, dex: '숲의 수호자. 피리 소리로 꽃을 피우고 길 잃은 이를 숲 밖으로 안내한다.' });
S('pinocchino', '피노키노', ['grass', 'dark'], [50, 60, 55, 40, 45, 55], { evo: ['pinocchione', 30], sh: { b: 'humanoid', face: 'skin', c: C('#d8a868', '#f6d8a8', '#d84a3a', '#2a6ac0'), e: 'cute', f: ['nose_long', 'hat_cone'], s: 0.6 }, dex: '나무로 만든 인형 포켓몬. 거짓말을 하면 코가 쑥쑥 자란다.' });
S('pinocchione', '피노키오네', ['grass', 'dark'], [80, 100, 85, 60, 75, 95], { sh: { b: 'humanoid', face: 'skin', c: C('#c08a4a', '#f0c890', '#c83a2a', '#2a4a9a'), e: 'sharp', f: ['nose_long', 'hat_cone', 'strings'] }, dex: '거짓말로 길게 자란 코를 창처럼 휘두른다. 진짜 포켓몬이 되기를 꿈꾼다.' });
S('belladonna', '벨라돈나', ['grass', 'poison'], [70, 55, 65, 105, 95, 85], { sh: { b: 'humanoid', face: 'skin', c: C('#6a3a8a', '#f2d8e8', '#3a7a3a', '#1a1a1a'), e: 'calm', f: ['flower', 'dress', 'long_hair'] }, dex: '아름다운 귀부인이라는 이름을 가졌다. 열매의 독은 눈동자를 크게 만든다.' });

// ---- 전기 / 강철 ----
S('ranella', '라넬라', ['electric'], [45, 45, 40, 60, 45, 65], { evo: ['galvano', 30], sh: { b: 'frog', c: C('#8ac84a', '#f6f0a0', '#f6d02a', '#000'), e: 'cute', s: 0.6 }, dex: '다리를 움찔거리며 전기를 만든다. 오래전 과학자가 이 포켓몬에게서 전지를 착안했다.' });
S('galvano', '갈바노', ['electric', 'water'], [85, 70, 70, 110, 80, 95], { sh: { b: 'frog', c: C('#3a9a8a', '#e8f6c0', '#f6d02a', '#000'), e: 'sharp', f: ['bolts', 'cheeks'], w: 1.2 }, dex: '등의 볼타 기관에 전기를 저장해 두었다가 한꺼번에 방전한다.' });
S('tempestino', '템페스티노', ['electric', 'flying'], [45, 40, 40, 65, 50, 75], { evo: ['tempesta', 38], sh: { b: 'cloud', c: C('#b8c0d0', '#eef2f8', '#f6e02a', '#000'), e: 'cute', s: 0.55 }, dex: '알프스 봉우리에 걸린 작은 먹구름 포켓몬. 화가 나면 찌릿한 비를 뿌린다.' });
S('tempesta', '템페스타', ['electric', 'flying'], [80, 70, 70, 115, 80, 110], { sh: { b: 'cloud', c: C('#5a6278', '#a8b0c4', '#ffe83a', '#000'), e: 'angry', f: ['bolts'], w: 1.3 }, dex: '거대한 뇌운을 몰고 다닌다. 지나간 자리엔 번개 자국이 남는다.' });
S('ornito', '오르니토', ['steel', 'flying'], [45, 55, 55, 45, 45, 60], { evo: ['leonardo', 36], ex: 'spear', sh: { b: 'bird', c: C('#c89a5a', '#f2e2c0', '#8a6a4a', '#000'), e: 'cute', f: ['gears'], s: 0.55 }, dex: '나무와 천으로 된 날개를 퍼덕인다. 천재 발명가의 스케치에서 태어났다.' });
S('leonardo', '레오나르도', ['steel', 'flying'], [80, 100, 95, 85, 80, 95], { gm: 'gm_vinci', ex: 'spear', sh: { b: 'bird', c: C('#b8884a', '#f2e6c8', '#6a5a4a', '#c8ccd8'), e: 'sharp', f: ['gears', 'tail_fan'], w: 1.3 }, dex: '하늘을 나는 기계의 완성형. 날개를 펼치면 박쥐처럼 넓게 뻗는다.' });
S('galileo', '갈릴레오', ['psychic', 'steel'], [80, 60, 100, 115, 100, 55], { ex: 'mace', sh: { b: 'object', o: 'telescope', c: C('#c8a04a', '#5a3a2a', '#9ad0ff', '#000'), e: 'calm' }, dex: '눈 대신 망원경으로 별을 본다. "그래도 지구는 돈다"고 중얼거린다.' });

// ---- 얼음 ----
S('gelatino', '젤라티노', ['ice'], [40, 45, 45, 55, 50, 45], { evo: ['gelatone', 35], sh: { b: 'object', o: 'cone', c: C('#ffc8d8', '#d8a060', '#8ad8a0', '#000'), e: 'cute', s: 0.6 }, dex: '한 스쿱의 젤라토 포켓몬. 더운 날에는 녹지 않으려고 그늘을 찾아다닌다.' });
S('gelatone', '젤라토네', ['ice', 'fairy'], [80, 75, 80, 110, 95, 70], { gm: 'gm_gelato', sh: { b: 'object', o: 'cone3', c: C('#ffc0d4', '#d8a060', '#9ae0b0', '#fff2c0'), e: 'cute' }, dex: '세 가지 맛 머리가 각자 다른 기분을 가진다. 딸기 맛이 리더다.' });
S('stambecchino', '스탐베키노', ['rock', 'ice'], [50, 65, 60, 30, 40, 55], { evo: ['stambecco', 32], sh: { b: 'quad', c: C('#c8b8a0', '#f6f0e6', '#7a6a5a', '#000'), e: 'cute', f: ['horns2', 'ears_pointy'], s: 0.6 }, dex: '깎아지른 절벽도 폴짝폴짝 뛰어오르는 아기 산양 포켓몬.' });
S('stambecco', '스탐베코', ['rock', 'ice'], [85, 115, 95, 50, 70, 90], { sh: { b: 'quad', c: C('#9a8a78', '#f2ece2', '#d8e8f6', '#000'), e: 'sharp', f: ['horns_big', 'beard', 'ears_pointy'], w: 1.15 }, dex: '얼음으로 덮인 거대한 뿔로 눈사태도 막아 낸다. 돌로미티의 왕.' });
S('bora', '보라', ['ice', 'flying'], [80, 70, 70, 100, 85, 110], { sh: { b: 'bird', c: C('#a8d8f0', '#f2fbff', '#4a8ad0', '#000'), e: 'sharp', f: ['crest', 'tail_long_b'] }, dex: '겨울 항구 도시를 휘감는 북동풍의 화신. 날개짓 한 번에 바다가 언다.' });

// ---- 격투 / 바위 ----
S('gladio', '글라디오', ['fighting'], [50, 70, 50, 30, 40, 50], { evo: ['gladiato', 20], sh: { b: 'biped', c: C('#c8885a', '#f2d8b8', '#b8bcc8', '#c83a2a'), e: 'sharp', f: ['helmet'], s: 0.6 }, dex: '나무 검을 들고 하루 종일 연습하는 포켓몬. 콜로세움 무대를 꿈꾼다.' });
S('gladiato', '글라디아토', ['fighting'], [70, 95, 75, 45, 60, 65], { evo: ['gladiatore', 40], sh: { b: 'humanoid', c: C('#b87648', '#f0d0a8', '#b8bcc8', '#c83a2a'), e: 'sharp', f: ['helmet', 'shield'] }, dex: '방패로 공격을 흘려 내고 반격하는 전법을 쓴다.' });
S('gladiatore', '글라디아토르', ['fighting', 'steel'], [90, 130, 110, 60, 85, 75], { sig: 'gladius', gm: 'gm_colosseum', sh: { b: 'humanoid', c: C('#a8683e', '#f0cca0', '#c8ccd8', '#c8302a'), e: 'angry', f: ['helmet', 'shield', 'sword', 'cape'], w: 1.15 }, dex: '콜로세움의 영웅. 관중의 함성을 들을수록 힘이 솟는다.' });
S('davidino', '다비디노', ['rock', 'fighting'], [55, 70, 70, 35, 45, 40], { evo: ['davide', 35], sh: { b: 'humanoid', face: 'skin', c: C('#e6e2da', '#ffffff', '#b8b0a8', '#000'), e: 'calm', f: ['curls'], s: 0.6 }, dex: '대리석 덩어리에서 깨어난 포켓몬. 조각가가 다듬어 주길 기다리고 있다.' });
S('davide', '다비데', ['rock', 'fighting'], [95, 125, 110, 50, 80, 60], { sh: { b: 'humanoid', face: 'skin', c: C('#ece8e0', '#ffffff', '#bcb4aa', '#8a6a4a'), e: 'calm', f: ['curls', 'sling'], w: 1.1 }, dex: '완벽한 균형을 가진 몸. 작은 돌 하나로 거인을 쓰러뜨렸다고 한다.' });
S('tessera', '테세라', ['rock', 'fairy'], [45, 50, 65, 45, 55, 45], { evo: ['mosaico', 30], sh: { b: 'biped', c: C('#4a8ad0', '#f2e6c8', '#e8b83a', '#d84a4a'), e: 'cute', f: ['tiles', 'tail_thin'], s: 0.6 }, dex: '몸이 작은 타일 조각으로 이루어진 도마뱀 포켓몬. 빠진 조각을 찾아 다닌다.' });
S('mosaico', '모자이코', ['rock', 'fairy'], [80, 90, 110, 90, 100, 70], { sh: { b: 'quad', c: C('#2a6ac0', '#f2e6c8', '#e8b83a', '#d84a4a'), e: 'sharp', f: ['tiles', 'spikes', 'tail_long'], w: 1.2 }, dex: '천 년 된 성당 바닥에서 태어났다. 등의 무늬는 하나의 이야기를 그린다.' });

// ---- 드래곤(600족) / 기타 ----
S('biscionino', '비쇼니노', ['dragon', 'poison'], [52, 70, 50, 45, 50, 48], { evo: ['biscione', 30], sh: { b: 'serpent', c: C('#3a8a5a', '#d8f0c0', '#2a5ab0', '#000'), e: 'cute', s: 0.6 }, dex: '밀라노의 문장에 새겨진 뱀의 새끼. 무엇이든 한입에 삼키려 한다.' });
S('biscione', '비쇼네', ['dragon', 'poison'], [72, 95, 75, 65, 70, 70], { evo: ['granbiscione', 55], sh: { b: 'serpent', c: C('#2a7a4a', '#c8e8b0', '#2a4ab0', '#000'), e: 'sharp', f: ['fins', 'fangs'], w: 1.1 }, dex: '푸른 비늘이 왕관처럼 머리를 감싼다. 성벽을 휘감고 잠든다.' });
S('granbiscione', '그란비쇼네', ['dragon', 'poison'], [95, 130, 95, 100, 85, 95], { sig: 'biscione', gm: 'gm_biscione', sh: { b: 'serpent', c: C('#1e6a42', '#c0e8a0', '#2a3ab0', '#e8c04a'), e: 'angry', f: ['crown', 'fins', 'fangs', 'wings'], w: 1.25 }, dex: '도시를 수호하는 거대한 뱀의 용. 이 포켓몬을 문장에 새긴 가문은 번영한다.' });
S('scirocco', '시로코', ['ground', 'flying'], [80, 95, 80, 85, 70, 105], { sh: { b: 'cloud', o: 'sand', c: C('#e8c070', '#fff0c8', '#c8783a', '#000'), e: 'sharp', f: ['wisps'] }, dex: '바다 건너 사막에서 불어오는 열풍의 화신. 붉은 모래비를 뿌린다.' });
S('aquilino', '아퀼리노', ['flying'], [45, 55, 40, 35, 40, 60], { evo: ['aquila', 36], sh: { b: 'bird', c: C('#8a5a3a', '#f2e6d0', '#f2c040', '#000'), e: 'sharp', s: 0.6 }, dex: '높은 곳에서 먹이를 노리는 새끼 독수리 포켓몬. 깃발 위에 앉는 것을 좋아한다.' });
S('aquila', '아퀼라', ['flying', 'steel'], [85, 115, 90, 60, 75, 100], { sh: { b: 'bird', c: C('#6a4228', '#f2e8d8', '#e8b83a', '#c8ccd8'), e: 'angry', f: ['crest', 'armor', 'tail_fan'], w: 1.3 }, dex: '고대 군단의 깃발을 이끌던 독수리. 황금 날개는 승리의 상징이다.' });
S('civettina', '치베티나', ['dark', 'flying'], [50, 50, 45, 55, 55, 45], { evo: ['minerva', 32], sh: { b: 'bird', o: 'owl', c: C('#8a7a5a', '#f2e8c8', '#e8c03a', '#000'), e: 'owl', s: 0.55 }, dex: '밤에 활동하는 작은 올빼미 포켓몬. 지혜의 여신의 심부름꾼이라고 한다.' });
S('minerva', '미네르바', ['psychic', 'flying'], [85, 60, 80, 110, 100, 80], { sh: { b: 'bird', o: 'owl', c: C('#7a6a8a', '#f2ecf8', '#e8c03a', '#c8ccd8'), e: 'owl', f: ['helmet'] }, dex: '모든 것을 꿰뚫어 보는 지혜의 올빼미. 학자들의 수호신으로 모셔진다.' });
S('affresco', '아프레스코', ['ghost', 'fairy'], [70, 55, 75, 105, 100, 85], { sh: { b: 'object', o: 'frame', c: C('#c8a04a', '#f2e0c0', '#6a8ad0', '#000'), e: 'glow' }, dex: '성당 벽화에서 빠져나온 포켓몬. 그림 속 인물이 밤마다 바뀐다.' });
S('maschera', '마스케라', ['ghost'], [45, 55, 45, 55, 45, 60], { evo: ['carnevale', 32], sh: { b: 'object', o: 'mask', c: C('#f2f0f0', '#e8c04a', '#8a3ab0', '#000'), e: 'glow', s: 0.6 }, dex: '카니발 축제가 끝난 뒤 버려진 가면에 영혼이 깃들었다.' });
S('carnevale', '카르네발레', ['ghost', 'dark'], [80, 95, 75, 95, 80, 100], { sh: { b: 'humanoid', c: C('#e83a5a', '#2a2a3a', '#e8c04a', '#f2f0f0'), e: 'glow', f: ['diamonds', 'jester', 'mask', 'cape'] }, dex: '축제의 밤에만 나타나 사람들 사이에 섞여 춤춘다. 가면 아래 얼굴은 아무도 모른다.' });
S('tirami', '티라미', ['fairy'], [50, 45, 55, 55, 50, 40], { evo: ['tiramisu', 33], sh: { b: 'object', o: 'cake', c: C('#f2e6c8', '#6a4028', '#a86a3a', '#000'), e: 'cute', s: 0.6 }, dex: '"나를 끌어올려 줘"라는 이름의 디저트 포켓몬. 먹으면 기운이 난다.' });
S('tiramisu', '티라미수', ['fairy', 'dark'], [85, 80, 85, 100, 95, 70], { sh: { b: 'object', o: 'cake', c: C('#f6ecd0', '#5a3420', '#3a2010', '#000'), e: 'sharp', f: ['cocoa'] }, dex: '에스프레소에 적신 층이 겹겹이 쌓여 있다. 밤새 잠들지 못하게 만든다.' });

// ---- 비탈리아의 모습 (리전폼) ----
S('charmander_v', '파이리(비탈리아)', ['ghost', 'fire'], [39, 52, 43, 60, 50, 65], { evo: ['charmeleon_v', 16], reg: 1, sh: { b: 'biped', c: C('#8a8a96', '#d8d4cc', '#9a7aff', '#ff8a4a'), e: 'cute', f: ['tail_flame_g', 'belly'], s: 0.58 }, dex: '화산재에 뒤덮인 고대 도시에서 살아남은 모습. 꼬리 끝에서 보랏빛 혼불이 탄다.' });
S('charmeleon_v', '리자드(비탈리아)', ['ghost', 'fire'], [58, 64, 58, 80, 65, 80], { evo: ['charizard_v', 36], reg: 1, sh: { b: 'biped', c: C('#6a6a78', '#cfc8bc', '#9a7aff', '#ff7a3a'), e: 'sharp', f: ['tail_flame_g', 'horn1', 'belly', 'ash'] }, dex: '재를 뒤집어쓴 몸으로 폐허를 떠돈다. 혼불의 열기는 뼈까지 태운다.' });
S('charizard_v', '리자몽(비탈리아)', ['ghost', 'fire'], [78, 84, 78, 109, 85, 100], { sig: 'pompeiiash', gm: 'gm_pompeii', reg: 1, sh: { b: 'biped', c: C('#55525e', '#c8c0b2', '#a07aff', '#ff6a2a'), e: 'sharp', f: ['wings', 'tail_flame_g', 'horns2', 'belly', 'ash'], w: 1.2 }, dex: '화산이 도시를 삼킨 날의 기억을 간직한 리자몽. 날갯짓에 뜨거운 재가 흩날린다.' });
S('pidgey_v', '구구(비탈리아)', ['flying', 'dark'], [40, 45, 40, 35, 35, 56], { evo: ['pidgeotto_v', 18], reg: 1, sh: { b: 'bird', c: C('#8a8aa0', '#e8e6f0', '#6ad0a0', '#000'), e: 'sharp', f: ['neck_shine'], s: 0.55 }, dex: '광장의 관광객에게서 먹을 것을 낚아채는 뻔뻔한 비둘기의 모습.' });
S('pidgeotto_v', '피죤(비탈리아)', ['flying', 'dark'], [63, 60, 55, 50, 50, 71], { evo: ['pidgeot_v', 36], reg: 1, sh: { b: 'bird', c: C('#6a6a86', '#dcdae8', '#5ad0a0', '#000'), e: 'sharp', f: ['neck_shine', 'crest'] }, dex: '무리를 지휘해 광장을 점령한다. 목의 깃털이 무지갯빛으로 빛난다.' });
S('pidgeot_v', '피죤투(비탈리아)', ['flying', 'dark'], [83, 90, 75, 70, 70, 101], { sig: 'pigeonraid', reg: 1, sh: { b: 'bird', c: C('#4e4e6a', '#d8d6e6', '#4ad0b0', '#e8603a'), e: 'angry', f: ['neck_shine', 'crest', 'tail_fan'], w: 1.25 }, dex: '광장의 지배자. 수천 마리의 비둘기 포켓몬이 이 포켓몬의 신호를 따른다.' });
S('onix_v', '롱스톤(비탈리아)', ['rock', 'psychic'], [35, 45, 160, 30, 45, 70], { sig: 'tilt', reg: 1, sh: { b: 'object', o: 'tower', c: C('#ece6d8', '#c8beaa', '#9a8a78', '#000'), e: 'calm' }, dex: '탑처럼 몸을 세운 채 기울어져 있다. 초능력으로 쓰러지지 않고 버틴다.' });
S('ekans_v', '아보(비탈리아)', ['poison', 'rock'], [35, 60, 44, 40, 54, 55], { evo: ['arbok_v', 22], reg: 1, sh: { b: 'serpent', c: C('#7a8a5a', '#e6e0c0', '#c8b880', '#000'), e: 'glow', s: 0.6 }, dex: '눈을 마주치면 몸이 돌처럼 굳는다는 전설이 있는 모습.' });
S('arbok_v', '아보크(비탈리아)', ['rock', 'poison'], [60, 95, 69, 65, 79, 80], { sig: 'medusagaze', reg: 1, sh: { b: 'serpent', o: 'hood', c: C('#5a6a3a', '#ddd6b0', '#c8b880', '#000'), e: 'glow', f: ['medusa'], w: 1.15 }, dex: '목덜미의 무늬가 뱀 머리카락을 가진 여인의 얼굴처럼 보인다.' });
S('lapras_v', '라프라스(비탈리아)', ['water', 'ghost'], [130, 85, 80, 85, 95, 60], { sig: 'gondolasong', gm: 'gm_gondola', reg: 1, sh: { b: 'object', o: 'gondola', c: C('#2a2a3a', '#7a6aa8', '#e8c04a', '#c8d8f0'), e: 'calm' }, dex: '운하의 안개 속을 노래하며 떠다닌다. 등에 태운 이를 꿈속의 섬으로 데려간다.' });
S('exeggcute_v', '아라리(비탈리아)', ['grass', 'poison'], [60, 40, 80, 60, 45, 40], { evo: ['exeggutor_v', 30], reg: 1, sh: { b: 'object', o: 'eggs', c: C('#e8402a', '#ff8a6a', '#3a8a2a', '#000'), e: 'cute' }, dex: '토마토를 닮은 모습. 옛사람들은 이 포켓몬에 독이 있다고 믿었다.' });
S('exeggutor_v', '나시(비탈리아)', ['grass', 'poison'], [95, 95, 85, 125, 75, 55], { reg: 1, sh: { b: 'tree', c: C('#8a6a3a', '#e8402a', '#3a8a2a', '#000'), e: 'cute' }, dex: '뜨거운 햇볕을 받고 자라 열매가 새빨갛게 익은 나시. 남부의 밭을 지킨다.' });

// ---- 준전설: 만찬의 다섯 수호자 ----
S('parmadon', '파르마돈', ['normal', 'steel'], [100, 95, 140, 60, 130, 55], { leg: 1, sig: 'cheesewheel', sh: { b: 'object', o: 'wheel', c: C('#f2c860', '#fff0b0', '#b88a30', '#000'), e: 'sharp' }, dex: '[만찬의 수호자] 2년을 숙성한 치즈 바퀴의 화신. 시간이 흐를수록 단단해진다.' });
S('oleora', '올레오라', ['grass', 'water'], [95, 60, 90, 125, 120, 90], { leg: 1, sig: 'extravirgin', sh: { b: 'humanoid', face: 'skin', c: C('#8aa83a', '#f6e88a', '#e8c82a', '#5a7a2a'), e: 'calm', f: ['olive_crown', 'dress', 'droplet'] }, dex: '[만찬의 수호자] 천 년 된 올리브나무의 정령. 황금빛 기름 한 방울이 대지를 살찌운다.' });
S('pomodora', '포모도라', ['fire', 'grass'], [85, 110, 85, 120, 85, 95], { leg: 1, sig: 'sanmarzano', sh: { b: 'blob', o: 'tomato', c: C('#e8302a', '#ff8a6a', '#3a9a2a', '#ffd84a'), e: 'angry', f: ['sepal_crown', 'sun_ring'], s: 1.05 }, dex: '[만찬의 수호자] 태양을 듬뿍 받은 황금 사과. 햇볕이 쨍쨍한 날에만 모습을 드러낸다.' });
S('pastarone', '파스타로네', ['grass', 'fighting'], [110, 130, 100, 60, 90, 90], { leg: 1, sig: 'aldente', sh: { b: 'humanoid', c: C('#f2d070', '#fff4c8', '#c8a040', '#7aa83a'), e: 'sharp', f: ['noodles', 'wheat_crown'], w: 1.25 }, dex: '[만찬의 수호자] 황금 밀밭의 화신. 탄력 있는 면발 팔로 상대를 휘감는다.' });
S('tartufo', '타르투포', ['ground', 'ghost'], [90, 115, 110, 85, 100, 80], { leg: 1, sig: 'blacktruffle', sh: { b: 'blob', o: 'truffle', c: C('#3a2a26', '#6a5248', '#e8e0d0', '#9a7ad8'), e: 'glow', f: ['wisps'], s: 1.05 }, dex: '[만찬의 수호자] 숲 깊은 땅속에 숨어 있다. 그윽한 향을 맡은 자는 홀린 듯 따라간다.' });

// ---- 전설 ----
S('lancea', '란체아', ['steel', 'flying'], [92, 150, 95, 80, 95, 158], { leg: 2, sig: 'spearofsky', ex: 'spear', sh: { b: 'legend', o: 'lancea' }, dex: '[스피어의 전설] 하늘을 꿰뚫는 창의 화신. 고대 왕국이 위기에 빠졌을 때 빛의 창으로 어둠을 갈랐다.' });
S('majesta', '마제스타', ['fighting', 'ground'], [105, 140, 130, 70, 130, 95], { leg: 2, sig: 'macequake', ex: 'mace', sh: { b: 'legend', o: 'majesta' }, dex: '[메이스의 전설] 대지를 가르는 철퇴의 화신. 그 일격은 산을 평지로 만든다고 전해진다.' });
S('dinomini', '다이노미니', ['dragon', 'psychic'], [110, 85, 95, 145, 95, 160], { leg: 3, sig: 'diminicannon', sh: { b: 'legend', o: 'dinomini' }, dex: '2만 년 전 비탈리아에 떨어진 운석에서 태어났다. 주위의 모든 것을 작게 응축시키는 힘을 가졌다.' });

// ---- 초전설 (엔딩 후: 베수비오 편) ----
S('vulcanus', '불카누스', ['fire', 'steel'], [100, 150, 120, 120, 90, 100], { leg: 2, sig: 'divineforge', sh: { b: 'legend', o: 'vulcanus' }, dex: '[초전설] 베수비오 화산 깊은 곳의 대장간에 사는 신. 란체아의 창과 마제스타의 철퇴를 이 포켓몬이 벼려 냈다고 전해진다.' });

// 진화 이전 단계 계산
for (const id of DEX) { const s = SPECIES[id]; if (s.evo) SPECIES[s.evo[0]].pre = id; }
for (const id of DEX) { let s = SPECIES[id], st = 1; while (s.pre) { st++; s = SPECIES[s.pre]; } SPECIES[id].stage = st; const n = (() => { let k = SPECIES[id], c = 0; while (k.evo) { c++; k = SPECIES[k.evo[0]]; } return c; })(); SPECIES[id].left = n; }

// 무한다이미니 폼 (보스 전용)
const INF_DINOMINI = { name: '다이노미니', types: ['dragon', 'psychic'], base: [255, 100, 150, 140, 150, 140] };

// ===== 기술 습득표 자동 생성 =====
const POOL = {}; // 타입별 기술 목록 (전용기 제외)
const SIGS = new Set(DEX.map(i => SPECIES[i].sig).filter(Boolean));
for (const m of Object.values(MOVES)) {
  if (m.eff.gmax || m.eff.recoil || SIGS.has(m.id) || ['struggle', 'infiniteray', 'quantumshrink', 'diminicannon', 'spearofsky', 'macequake', 'skyrend', 'champsmash'].includes(m.id)) continue;
  (POOL[m.type] = POOL[m.type] || []).push(m);
}
const STATUS_BY_TYPE = { normal: 'growl', fire: 'willowisp', water: 'aquaring', grass: 'sleeppowder', electric: 'thunderwave', ice: 'icywind', fighting: 'bulkup', poison: 'toxic', ground: 'sandattack', flying: 'roost', psychic: 'calmmind', bug: 'stringshot', rock: 'rocktomb', ghost: 'confuseray', dragon: 'dragondance', dark: 'nastyplot', steel: 'irondefense', fairy: 'charm' };
const COVER = { normal: 'dark', fire: 'ground', water: 'ice', grass: 'poison', electric: 'steel', ice: 'water', fighting: 'rock', poison: 'dark', ground: 'rock', flying: 'normal', psychic: 'fairy', bug: 'flying', rock: 'ground', ghost: 'dark', dragon: 'fire', dark: 'fighting', steel: 'rock', fairy: 'psychic' };
function buildLearnset(sp) {
  const b = sp.base, phys = b[1] >= b[3] + 8, spec = b[3] >= b[1] + 8;
  const okCat = m => m.cat === 'x' || (phys ? m.cat === 'p' : spec ? m.cat === 's' : true);
  const byPow = (t, lo, hi) => (POOL[t] || []).filter(m => m.cat !== 'x' && m.power >= lo && m.power <= hi && okCat(m)).sort((a, b) => a.power - b.power);
  const rng = seeded(hashStr(sp.id));
  const pickOne = arr => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
  const [t1, t2] = sp.types;
  const list = [];
  const add = (lv, m) => { if (m && !list.some(x => x[1] === m.id)) list.push([lv, m.id]); };
  add(1, MOVES[phys || !spec ? (rng() < 0.5 ? 'tackle' : 'scratch') : 'tackle']);
  add(1, MOVES[rng() < 0.5 ? 'growl' : 'tailwhip']);
  add(4, pickOne(byPow(t1, 15, 45)) || pickOne(byPow('normal', 30, 45)));
  add(8, MOVES[STATUS_BY_TYPE[t1]]);
  add(11, pickOne(byPow(t2 || t1, 15, 50)) || pickOne(byPow('normal', 40, 60)));
  add(15, pickOne(byPow(t1, 50, 70)));
  add(19, pickOne(byPow('normal', 55, 75)) || MOVES.headbutt);
  add(23, pickOne(byPow(t2 || COVER[t1], 50, 75)));
  add(27, pickOne(byPow(t1, 65, 85)));
  add(32, MOVES[STATUS_BY_TYPE[t2 || t1]]);
  add(36, pickOne(byPow(COVER[t2 || t1], 60, 90)));
  add(40, pickOne(byPow(t2 || t1, 75, 95)));
  add(45, pickOne(byPow(t1, 85, 100)));
  add(52, pickOne(byPow(t1, 100, 140)));
  add(58, pickOne(byPow(t2 || 'normal', 95, 150)));
  if (sp.sig) add(sp.leg ? 1 : 42, MOVES[sp.sig]);
  if (sp.leg === 3) add(1, MOVES.quantumshrink);
  if (sp.id === 'vulcanus') add(1, MOVES.ashstorm);
  return list.sort((a, b) => a[0] - b[0]);
}
for (const id of DEX) SPECIES[id].learn = buildLearnset(SPECIES[id]);
// 진화형은 이전 단계 기술도 공유
for (const id of DEX) {
  const sp = SPECIES[id]; let p = sp.pre;
  while (p) { for (const [lv, m] of SPECIES[p].learn) if (!sp.learn.some(x => x[1] === m) && lv <= 20) sp.learn.push([lv, m]); p = SPECIES[p].pre; }
  sp.learn.sort((a, b) => a[0] - b[0]);
}

// 반동기(이판사판태클 등)는 쓰지 않는다: 예전 세이브의 포켓몬은 같은 타입의 다른 기술로 바꾼다
function stripRecoil(mon) {
  const sp = SPECIES[mon.sp]; if (!sp) return;
  mon.moves.forEach((mv, i) => {
    const M = MOVES[mv.id]; if (!M || !M.eff.recoil) return;
    const known = new Set(mon.moves.map(x => x.id));
    const fromLearn = sp.learn.filter(([lv, id]) => lv <= mon.lv && !known.has(id) && !MOVES[id].eff.recoil).map(x => MOVES[x[1]]);
    const fromPool = (POOL[M.type] || []).filter(x => !known.has(x.id) && x.cat === M.cat && x.power <= M.power);
    const cand = fromLearn.concat(fromPool).sort((a, b) => ((b.type === M.type) - (a.type === M.type)) || (b.power - a.power));
    const rep = cand[0] || MOVES.tackle;
    mon.moves[i] = { id: rep.id, pp: rep.pp };
  });
}
