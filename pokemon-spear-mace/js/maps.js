'use strict';
// ===== 비탈리아 지방 지도 =====
const MapState = { gymColor: '#c8c0b0' };
const MAPS = {};

// 마을 자동 생성: 테두리 + 출구 + 길 + 건물
function town(cfg) {
  const { w, h } = cfg; const g = [];
  for (let y = 0; y < h; y++) { g.push([]); for (let x = 0; x < w; x++) g[y].push((x === 0 || y === 0 || x === w - 1 || y === h - 1) ? (cfg.border || 'T') : (cfg.ground || '.')); }
  const cx = cfg.cx || (w >> 1) - 1, cy = cfg.cy || (h >> 1);
  const P = cfg.path || '=';
  const line = (x0, y0, x1, y1) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) { if (g[y0][x] !== undefined) g[y0][x] = P; } for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) { if (g[y][x1] !== undefined) g[y][x1] = P; } };
  const warps = [];
  for (const e of cfg.exits || []) {
    let a, b;
    if (e.side === 'n') { a = [e.at, 0]; b = [e.at + 1, 0]; for (let y = 0; y <= cy; y++) { g[y][e.at] = P; g[y][e.at + 1] = P; } }
    if (e.side === 's') { a = [e.at, h - 1]; b = [e.at + 1, h - 1]; for (let y = cy; y < h; y++) { g[y][e.at] = P; g[y][e.at + 1] = P; } }
    if (e.side === 'w') { a = [0, e.at]; b = [0, e.at + 1]; for (let x = 0; x <= cx; x++) { g[e.at][x] = P; g[e.at + 1][x] = P; } }
    if (e.side === 'e') { a = [w - 1, e.at]; b = [w - 1, e.at + 1]; for (let x = cx; x < w; x++) { g[e.at][x] = P; g[e.at + 1][x] = P; } }
    warps.push({ x: a[0], y: a[1], to: e.to, tx: e.tx, ty: e.ty, req: e.req, msg: e.msg });
    warps.push({ x: b[0], y: b[1], to: e.to, tx: e.tx + (e.side === 'n' || e.side === 's' ? 1 : 0), ty: e.ty + (e.side === 'e' || e.side === 'w' ? 1 : 0), req: e.req, msg: e.msg });
  }
  for (let x = 2; x < w - 2; x++) g[cy][x] = P;
  for (const bd of cfg.b || []) { const B = BUILD[bd[0]]; if (B.door) { const dx = bd[1] + B.door[0], dy = bd[2] + B.door[1] + 1; line(dx, dy, dx, cy); } }
  for (const [x, y, c] of cfg.deco || []) g[y][x] = c;
  return { ...cfg, rows: g.map(r => r.join('')), warps: warps.concat(cfg.warps || []) };
}

function addMap(id, m) { m.id = id; m.rows = m.rows.map(r => r); MAPS[id] = m; }

// ---------- 포르티노 마을 ----------
addMap('portino', {
  name: '포르티노 마을', theme: 'grass', region: '해안가의 작은 마을',
  rows: [
    'TTTTTTTTT==TTTTTTTTT',
    'T........==.......*T',
    'T*.......==S.......T',
    'T........==........T',
    'T........==........T',
    'T........==........T',
    'T...==============.T',
    'T*.......==.......*T',
    'T........==........T',
    'T........==........T',
    'T..ff....==........T',
    'T........==........T',
    'T~~~.....==........T',
    'T~~~.....======....T',
    'T~~~sssssssssssss..T',
    '~~~~~~~~~~~~~~~~~~~~',
  ],
  b: [['house', 3, 3, { door: 'home' }], ['house', 12, 3, { door: 'say', text: '로렌초의 집이다. 문이 잠겨 있다.', roof: '#c8583a' }], ['lab', 12, 9, { door: 'lab' }]],
  warps: [{ x: 9, y: 0, to: 'route1', tx: 9, ty: 23 }, { x: 10, y: 0, to: 'route1', tx: 10, ty: 23 }],
  signs: { '11,2': '포르티노 마을\n― 파도 소리가 들리는 출발의 마을 ―' },
  npcs: [
    { id: 'p_girl', x: 6, y: 13, look: 'woman', dir: 'down', say: '저 바다 너머에서 가끔 반짝이는 작은 별이 보여. 다이미니 현상이랑 관계가 있을까?' },
  ],
});

// ---------- 1번 도로 ----------
addMap('route1', {
  name: '1번 도로', theme: 'grass', lv: [2, 5],
  rows: [
    'TTTTTTTTT==TTTTTTTTT',
    'T,,,.....==.....,,,T',
    'T,,,.....==.....,,,T',
    'T,,,..TT.==.TT..,,,T',
    'T.....TT.==.TT.....T',
    'T........==........T',
    'TTTTT....==....TTTTT',
    'T........==..,,,,,.T',
    'T.,,,,,..==..,,,,,.T',
    'T.,,,,,..==..,,,,,.T',
    'T.,,,,,..==........T',
    'T........==...TTTTTT',
    'T....*...==...T....T',
    'TTT......==...T.,,.T',
    'T,,,.....==...f.,,.T',
    'T,,,.....==.....,,.T',
    'T,,,....S==........T',
    'T........==.....*..T',
    'TTTTTT...==...TTTTTT',
    'T*.......==........T',
    'T...,,,,.==..,,,...T',
    'T...,,,,.==..,,,...T',
    'T........==........T',
    'T........==........T',
    'TTTTTTTTT==TTTTTTTTT',
  ],
  warps: [{ x: 9, y: 24, to: 'portino', tx: 9, ty: 1 }, { x: 10, y: 24, to: 'portino', tx: 10, ty: 1 }, { x: 9, y: 0, to: 'veneto', tx: 11, ty: 16 }, { x: 10, y: 0, to: 'veneto', tx: 12, ty: 16 }],
  signs: { '8,16': '1번 도로\n↑ 베네토 시티  ↓ 포르티노 마을' },
  enc: [['sorcino', 2, 4, 28], ['pidgey_v', 2, 4, 24], ['setino', 2, 4, 18], ['ranella', 3, 5, 14], ['lucciolo', 3, 5, 12], ['canarino', 3, 5, 10], ['limone', 4, 5, 5]],
  npcs: [
    { id: 'r1_t1', x: 5, y: 11, look: 'kid', dir: 'right', trainer: 'r1_kid', sight: 3 },
    { id: 'r1_t2', x: 13, y: 16, look: 'bugkid', dir: 'left', trainer: 'r1_bug', sight: 3 },
    { id: 'r1_i1', x: 17, y: 12, item: 'potion', n: 2 },
    { id: 'r1_i2', x: 1, y: 19, item: 'pokeball', n: 3 },
  ],
});

// ---------- 베네토 시티 (물 체육관) ----------
addMap('veneto', {
  name: '베네토 시티', theme: 'city', region: '운하의 도시',
  rows: [
    '~~~~~~~~~~~~~~~~~~~~~~~~',
    '~pppppppppppppppppppppp~',
    '~pppppppppppppppppppppp~',
    '~pppppppppppppppppppppp~',
    '~pppppppppppppppppppppp~',
    '~pppppppppppppppppppppp~',
    '~ppppppppppppppppppppppp',
    '~pppppppppFppppppppppppp',
    '~pppppppppppppppppppppp~',
    '~~~~b~~~~~~bb~~~~~~b~~~~',
    '~pppppppppppppppppppppp~',
    '~pppppppppppppppppppppp~',
    '~pppppppppppppppppppppp~',
    '~pppppppppppppppppppppp~',
    '~ppp*pppppppppppppp*ppp~',
    '~pppppppppppppppppppppp~',
    '~~~~~~~~~~~pp~~~~~~~~~~~',
    '~~~~~~~~~~~pp~~~~~~~~~~~',
  ],
  b: [['gym', 9, 1, { door: 'gym:veneto', color: '#4a8ae0' }], ['center', 2, 2, { door: 'center' }], ['shop', 17, 3, { door: 'shop' }],
    ['house', 2, 11, { door: 'say', text: '"곤돌라 택시가 생긴 뒤로 여행이 정말 편해졌어요. 한 번 가 본 마을이라면 메뉴에서 바로 갈 수 있답니다."' }], ['house', 16, 11, { door: 'say', text: '"관장 마리나는 물 타입의 달인이야. 1번 도로나 동쪽 캄파냐 들판에 사는 전기 타입 라넬라, 풀 타입 리모네를 데려가렴."', roof: '#b84a3a' }]],
  warps: [{ x: 11, y: 17, to: 'route1', tx: 9, ty: 1 }, { x: 12, y: 17, to: 'route1', tx: 10, ty: 1 }, { x: 23, y: 6, to: 'wildarea', tx: 1, ty: 6 }, { x: 23, y: 7, to: 'wildarea', tx: 1, ty: 7 }],
  npcs: [
    { id: 'v_gondolier', x: 13, y: 12, look: 'man', dir: 'down', say: '어서 오세요, 운하의 도시 베네토에! 이 도시에선 포켓몬도 곤돌라를 타고 다닌답니다.', over: { shirt: '#f2f2f2', hat: '#2a2a3a', style: 'cap' } },
    { id: 'v_fan', x: 6, y: 7, look: 'fan', dir: 'down', say: '우리는 팀 티포시! 콜로세움 리그를 열렬히 응원하는 서포터즈지!' },
  ],
});

// ---------- 캄파냐 와일드 에리어 ----------
addMap('wildarea', {
  name: '캄파냐 들판', theme: 'grass', lv: [6, 14], region: '와일드 에리어',
  rows: [
    'TTTTTTTTTTTTTTT==TTTTTTTTTTTTTTT',
    'T,,,,,,.......,==,.......,,,,,,T',
    'T,,,,,,...R...,==,.....R.,,,,,,T',
    'T,,,,,,.......,==,.......,,,,,,T',
    'T..........TT..==..TT..........T',
    'T..........TT..==..TT..........T',
    '==============================.T',
    '==.............==.............,T',
    'T.,,,,,,,.....,==,....,,,,,,,,,T',
    'T.,,,,,,,..R..,==,....,,,,,,,,,T',
    'T.,,,,,,,.....,==,....,,,,,,,,,T',
    'T........TTTT..==..TTTT........T',
    'T~~~~.........====.............T',
    'T~~~~~...,,,,.....,,,,...OOOOOOT',
    'T~~~~~...,,,,.....,,,,...O....OT',
    'T~~~~....,,,,.R...,,,,...O.**.OT',
    'T.........................*A*..T',
    'T,,,,.....TT........,,,..O.**.OT',
    'T,,,,.....TT........,,,..O....OT',
    'T,,,,..S.............,,..OO..OOT',
    'T...........,,,,,,.........,,,.T',
    'T...........,,,,,,.........,,,.T',
    'T..............................T',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ],
  warps: [{ x: 0, y: 6, to: 'veneto', tx: 22, ty: 6 }, { x: 0, y: 7, to: 'veneto', tx: 22, ty: 7 },
    { x: 15, y: 0, to: 'bologna', tx: 10, ty: 14, req: 1, msg: '"이 앞은 볼로니아 시티야. 베네토 체육관의 배지가 없으면 지나갈 수 없어!"' },
    { x: 16, y: 0, to: 'bologna', tx: 11, ty: 14, req: 1, msg: '"이 앞은 볼로니아 시티야. 베네토 체육관의 배지가 없으면 지나갈 수 없어!"' }],
  signs: { '7,19': '캄파냐 들판\n빛나는 굴에서는 다이미니한 포켓몬이 나타난다!\n남동쪽: 올리브 숲' },
  enc: [['pidgey_v', 6, 10, 18], ['vespino', 6, 10, 14], ['cinghino', 7, 11, 14], ['lupino', 7, 11, 10], ['cerbino', 7, 11, 10], ['castanino', 7, 12, 10], ['faunino', 8, 12, 10], ['ranella', 8, 12, 10], ['tessera', 8, 13, 8], ['gladio', 9, 13, 8], ['charmander_v', 8, 12, 4], ['maschera', 10, 14, 5], ['gnocchi', 10, 14, 4]],
  npcs: [
    { id: 'w_t1', x: 8, y: 7, look: 'hiker', dir: 'down', trainer: 'w_hiker', sight: 4 },
    { id: 'w_t2', x: 22, y: 10, look: 'woman', dir: 'left', trainer: 'w_lady', sight: 4 },
    { id: 'w_t3', x: 18, y: 20, look: 'kid', dir: 'up', trainer: 'w_kid', sight: 3 },
    { id: 'w_old', x: 24, y: 16, look: 'old', dir: 'right', say: '이 올리브 숲에는 "황금 올리브"를 맺는 나무가 딱 한 그루 있다네. 나무를 하나하나 흔들어 보게. 찾으면 숲 가운데 제단에 바치는 걸세…' },
    { id: 'w_gate', x: 17, y: 1, look: 'man', dir: 'down', say: '북쪽은 볼로니아 시티야. 체육관 배지가 있어야 지나갈 수 있지.', cond: () => G.badges < 1 },
    { id: 'w_i1', x: 30, y: 22, item: 'superpotion', n: 1 }, { id: 'w_i2', x: 1, y: 20, item: 'greatball', n: 3 }, { id: 'w_i3', x: 29, y: 1, item: 'revive', n: 1 },
  ],
  onEnter: 'oliveGrove',
});

// ---------- 볼로니아 시티 (풀 체육관) ----------
addMap('bologna', town({
  name: '볼로니아 시티', theme: 'city', region: '붉은 지붕과 미식의 도시', w: 22, h: 16, cy: 6,
  exits: [{ side: 's', at: 10, to: 'wildarea', tx: 15, ty: 1 }, { side: 'n', at: 10, to: 'route2', tx: 13, ty: 24 }],
  b: [['center', 2, 1, { door: 'center' }], ['shop', 15, 1, { door: 'shop' }], ['gym', 13, 8, { door: 'gym:bologna', color: '#4aa84a' }], ['house', 3, 9, { door: 'say', text: '"볼로니아는 생면 파스타의 고향이지. 북쪽 밀밭에선 가끔 밀 이삭이 저절로 술렁인다던데…"', roof: '#b8442a' }]],
  deco: [[1, 13, '*'], [20, 13, '*'], [8, 3, 'u'], [8, 11, '*']],
  npcs: [{ id: 'b_chef', x: 7, y: 7, look: 'chef', dir: 'down', say: '우리 식당 라구 소스는 여섯 시간을 끓인다네! 포켓몬도 줄을 선다니까.' }],
}));

// ---------- 2번 도로: 에밀리아 평원 ----------
addMap('route2', {
  name: '에밀리아 평원', theme: 'wheat', lv: [14, 21], region: '밀밭과 치즈의 언덕',
  rows: [
    'TTTTTTTTTTTTT==TTTTTTTTTTTTT',
    'T......**....==.....**.....T',
    'T..k.k.k.....==....k.k.k...T',
    'T............==............T',
    'T..f.f.f.f...==...f.f.f.f..T',
    'T............==............T',
    'T....Y....Y..==..Y....Y....T',
    'T............==............T',
    'TTTTTTT......==......TTTTTTT',
    'T............==............T',
    'T.,,,,,,,,,,..==..,,,,,,,,,T',
    'T.,,,,,,,,,,..==..,,,,,,,,,T',
    'T.,,,,,,,,,,..==..,,,,,,,,,T',
    'T.,,,,,,,,,,......,,,,,,,,,T',
    'T.,,,,,,,,,,......,,,,,,,,,T',
    'T.,,,,,,,,,,..==..,,,,,,,,,T',
    'T.,,,,,,,,,,..==..,,,,,,,,,T',
    'T.............==...........T',
    'T..TT.....S...==.......TT..T',
    'T..TT.........==.......TT..T',
    'T.,,,,,.......==....,,,,,..T',
    'T.,,,,,.......==....,,,,,..T',
    'T.............==...........T',
    'T....*........==......*....T',
    'T.............==...........T',
    'TTTTTTTTTTTTT==TTTTTTTTTTTTT',
  ],
  warps: [{ x: 13, y: 25, to: 'bologna', tx: 10, ty: 1 }, { x: 14, y: 25, to: 'bologna', tx: 11, ty: 1 },
    { x: 13, y: 0, to: 'milano', tx: 11, ty: 16, req: 2, msg: '"밀라노바 시티로 가려면 볼로니아 체육관 배지가 필요해!"' }, { x: 14, y: 0, to: 'milano', tx: 12, ty: 16, req: 2, msg: '"밀라노바 시티로 가려면 볼로니아 체육관 배지가 필요해!"' }],
  signs: { '10,18': '에밀리아 평원\n북쪽: 파르마 언덕 (치즈 숙성고)\n남쪽: 황금 밀밭' },
  enc: [['sorcino', 14, 18, 14], ['canarino', 14, 18, 12], ['gnocchi', 15, 19, 10], ['cinghino', 15, 19, 10], ['pinocchino', 15, 20, 10], ['ekans_v', 15, 20, 10], ['exeggcute_v', 16, 20, 10], ['gladio', 16, 20, 8], ['tirami', 16, 21, 8], ['faunino', 16, 21, 8]],
  npcs: [
    { id: 'r2_t1', x: 6, y: 17, look: 'chef', dir: 'right', trainer: 'r2_chef', sight: 4 },
    { id: 'r2_t2', x: 20, y: 9, look: 'woman', dir: 'left', trainer: 'r2_farmer', sight: 4, over: { shirt: '#a8c860', hat: '#e8c84a' } },
    { id: 'r2_t3', x: 9, y: 5, look: 'fan', dir: 'right', trainer: 'r2_fan', sight: 4 },
    { id: 'r2_old', x: 16, y: 13, look: 'old', dir: 'left', say: '이 밀밭에서는 포켓몬과 겨룰수록 밀 이삭이 술렁이지. 열 번쯤 겨루면… 밀밭의 주인이 나타난다는 전설이 있다네.' },
    { id: 'r2_cheese', x: 4, y: 3, look: 'man', dir: 'down', say: '파르마 언덕의 숙성고에서 커다란 치즈 바퀴가 굴러 나갔어! 지금도 언덕 위를 데굴데굴 굴러다니고 있다고!', over: { shirt: '#f2f2f2' } },
    { id: 'r2_i1', x: 26, y: 1, item: 'hyperpotion', n: 1 }, { id: 'r2_i2', x: 1, y: 24, item: 'ultraball', n: 2 },
  ],
  onEnter: 'route2Enter',
});

// ---------- 밀라노바 시티 (강철 체육관) ----------
addMap('milano', town({
  name: '밀라노바 시티', theme: 'city', ground: 'p', region: '패션과 산업의 도시', w: 24, h: 18, cy: 7,
  exits: [{ side: 's', at: 11, to: 'route2', tx: 13, ty: 1 }, { side: 'w', at: 8, to: 'route3', tx: 26, ty: 9, req: 3, msg: '"피에몬테 숲은 위험해. 밀라노바 체육관 배지를 따면 보내 줄게."' }],
  b: [['gym', 9, 1, { door: 'gym:milano', color: '#9aa0b8' }], ['center', 2, 2, { door: 'center' }], ['shop', 18, 2, { door: 'shop' }], ['house', 3, 11, { door: 'say', text: '"이 도시의 문장에는 사람을 삼키는 뱀이 그려져 있어. 비쇼네라는 포켓몬이 모델이래."' }], ['house', 16, 11, { door: 'say', text: '"아우구스토 회장님은 비탈리아의 에너지 문제를 해결하겠다고 하셨어. 다이미니 에너지라던가…"', roof: '#9a5a3a' }]],
  deco: [[8, 4, 'u'], [15, 4, 'u'], [1, 15, '*'], [22, 15, '*'], [7, 13, 'F']],
  npcs: [{ id: 'm_fan', x: 14, y: 9, look: 'fan', dir: 'left', trainer: 'm_fan', sight: 3 }, { id: 'm_woman', x: 19, y: 8, look: 'woman', dir: 'down', say: '밀라노바 체육관 관장 스테파노는 강철 타입 디자이너야. 불꽃이나 땅 타입이 잘 통할걸?', over: { shirt: '#2a2a2a', hair: '#e8e0d0' } }],
}));

// ---------- 3번 도로: 피에몬테 숲 ----------
addMap('route3', {
  name: '피에몬테 숲', theme: 'forest', lv: [21, 28], region: '송로버섯의 숲',
  rows: [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'T,,,,TTT,,,,,,TT,,,,,,TTT,,T',
    'T,,,,TTT,,..,,TT,,..,,TTT,,T',
    'T....TT.......TT.......TT..T',
    'T.........,,,,.....,,,,....T',
    'TT..TT....,,,,..TT.,,,,..TTT',
    'TT..TT....,,,,..TT.,,,,..TTT',
    'T.......TT..........TT.....T',
    'T.,,,,..TT..TTTT....TT.....T',
    '==========..T..T...........=',
    '==========..T..T...........=',
    'T.,,,,......TTTT....,,,,,..T',
    'T.,,,,..............,,,,,..T',
    'TTT....TTT....S.....,,,,,..T',
    'T......TTT...........TTT...T',
    'T.,,,,,......,,,,,...TTT...T',
    'T.,,,,,..TT..,,,,,.........T',
    'T.,,,,,..TT..,,,,,....,,,,.T',
    'T........................,,T',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ],
  warps: [{ x: 27, y: 9, to: 'milano', tx: 1, ty: 8 }, { x: 27, y: 10, to: 'milano', tx: 1, ty: 9 }, { x: 0, y: 9, to: 'torino', tx: 20, ty: 7 }, { x: 0, y: 10, to: 'torino', tx: 20, ty: 8 }],
  signs: { '14,13': '피에몬테 숲\n"그윽한 향을 따라가라" ― 숲 한가운데서 A 버튼으로 냄새를 맡아 보자.' },
  enc: [['cipressino', 21, 25, 14], ['lupino', 21, 25, 10], ['cerbino', 21, 25, 10], ['civettina', 22, 26, 12], ['pinocchino', 21, 25, 10], ['maschera', 22, 26, 10], ['bozzolo', 21, 24, 8], ['setafalena', 23, 27, 6], ['tarantella', 23, 27, 8], ['aquilino', 22, 26, 8], ['cinghiale', 24, 28, 4], ['belladonna', 25, 28, 3]],
  npcs: [
    { id: 'r3_t1', x: 18, y: 4, look: 'hiker', dir: 'down', trainer: 'r3_hunter', sight: 4, over: { shirt: '#5a7a3a' } },
    { id: 'r3_t2', x: 6, y: 12, look: 'woman', dir: 'right', trainer: 'r3_witch', sight: 4, over: { shirt: '#4a3a6a', hair: '#2a2a2a' } },
    { id: 'r3_t3', x: 22, y: 16, look: 'bugkid', dir: 'up', trainer: 'r3_bug', sight: 4 },
    { id: 'r3_dog', x: 17, y: 9, look: 'old', dir: 'down', say: '송로버섯 사냥꾼일세. 이 숲 어딘가 땅속에 전설의 검은 송로버섯이 숨어 있지. 땅에서 A 버튼으로 냄새를 맡으면 가까운지 먼지 알 수 있다네.' },
    { id: 'r3_i1', x: 1, y: 3, item: 'maxpotion', n: 1 }, { id: 'r3_i2', x: 26, y: 18, item: 'ultraball', n: 3 },
  ],
  onEnter: 'truffleForest',
});

// ---------- 토리네 시티 (얼음 체육관) ----------
addMap('torino', town({
  name: '토리네 시티', theme: 'snow', region: '알프스 기슭의 도시', w: 22, h: 16, cy: 7,
  exits: [{ side: 'e', at: 7, to: 'route3', tx: 1, ty: 9 }, { side: 's', at: 10, to: 'route4', tx: 13, ty: 1, req: 4, msg: '"아펜니노 설산은 눈보라가 심해. 토리네 체육관 배지가 있어야 보내 줄 수 있어."' }],
  b: [['gym', 2, 1, { door: 'gym:torino', color: '#7ad0e8' }], ['center', 12, 1, { door: 'center' }], ['shop', 17, 1, { door: 'shop' }], ['house', 3, 10, { door: 'say', text: '"알프스의 정상엔 스탐베코라는 포켓몬이 산다지. 뿔이 얼음으로 덮여 있대."', roof: '#7a5a4a' }], ['house', 15, 10, { door: 'say', text: '"따뜻한 초콜릿 음료 한 잔 할래? 아, 포켓몬 트레이너구나. 힘내!"' }]],
  deco: [[9, 3, 'Y'], [1, 14, 'Y'], [20, 14, 'Y'], [9, 12, 'u']],
  npcs: [{ id: 't_kid', x: 12, y: 9, look: 'kid', dir: 'down', say: '네베 관장님의 얼음 포켓몬은 엄청 단단해. 불꽃이나 격투, 강철로 녹여 버려!', over: { shirt: '#3a8ae8' } }],
}));

// ---------- 4번 도로: 아펜니노 설산 ----------
addMap('route4', {
  name: '아펜니노 설산', theme: 'snow', lv: [27, 33], region: '눈 덮인 산길',
  rows: [
    '^^^^^^^^^^^^^==^^^^^^^^^^^^^',
    '^,,,,.......^==^.......,,,,^',
    '^,,,,.......^==^.......,,,,^',
    '^......^^...........^^.....^',
    '^......^^...........^^.....^',
    '^..,,,,,,,..^^^^^..,,,,,,..^',
    '^..,,,,,,,..^...^..,,,,,,..^',
    '^..,,,,,,,..^.u.^..,,,,,,..^',
    '^...........^...^..........^',
    '^^^^^^.....................^',
    '^........,,,,,,,.....^^^^^^^',
    '^..^^....,,,,,,,...........^',
    '^..^^....,,,,,,,.....,,,,..^',
    '^...........S........,,,,..^',
    '^,,,,,,...^^^^^......,,,,..^',
    '^,,,,,,...^^^^^............^',
    '^............==............^',
    '^^^^^^^^^^^^^==^^^^^^^^^^^^^',
  ],
  warps: [{ x: 13, y: 0, to: 'torino', tx: 10, ty: 14 }, { x: 14, y: 0, to: 'torino', tx: 11, ty: 14 }, { x: 13, y: 17, to: 'firenze', tx: 10, ty: 1 }, { x: 14, y: 17, to: 'firenze', tx: 11, ty: 1 }],
  signs: { '12,13': '아펜니노 설산\n↓ 피오렌차 시티' },
  enc: [['gelatino', 27, 31, 16], ['stambecchino', 27, 31, 14], ['tempestino', 28, 32, 14], ['civettina', 27, 31, 10], ['aquilino', 28, 32, 10], ['davidino', 28, 32, 10], ['onix_v', 29, 33, 8], ['bora', 31, 33, 3]],
  npcs: [
    { id: 'r4_t1', x: 5, y: 8, look: 'hiker', dir: 'right', trainer: 'r4_hiker', sight: 5 },
    { id: 'r4_t2', x: 23, y: 9, look: 'woman', dir: 'down', trainer: 'r4_skier', sight: 4, over: { shirt: '#e8302a', hat: '#f2f2f2' } },
    { id: 'r4_t3', x: 18, y: 15, look: 'man', dir: 'left', trainer: 'r4_climber', sight: 4, over: { shirt: '#3a5a8a' } },
    { id: 'r4_i1', x: 14, y: 6, item: 'rarecandy', n: 1 }, { id: 'r4_i2', x: 1, y: 8, item: 'maxpotion', n: 1 },
  ],
});

// ---------- 피오렌차 시티 (페어리 체육관) ----------
addMap('firenze', town({
  name: '피오렌차 시티', theme: 'city', ground: 'p', region: '르네상스 예술의 도시', w: 24, h: 16, cy: 7,
  exits: [{ side: 'n', at: 10, to: 'route4', tx: 13, ty: 16 }, { side: 's', at: 10, to: 'route5', tx: 13, ty: 1, req: 5, msg: '"토스카나 언덕으로 가려면 피오렌차 체육관 배지가 필요해요."' }],
  b: [['gym', 15, 1, { door: 'gym:firenze', color: '#ee99ac' }], ['center', 2, 1, { door: 'center' }], ['shop', 2, 10, { door: 'shop' }], ['house', 17, 10, { door: 'say', text: '"이 도시 성당의 벽화 속 인물이 밤마다 바뀐다는 소문 들었어? 아프레스코라는 포켓몬 짓이래."', roof: '#c86a3a' }]],
  deco: [[8, 3, 'u'], [13, 3, 'u'], [8, 11, 'F'], [14, 12, '*'], [21, 13, '*']],
  npcs: [{ id: 'f_painter', x: 6, y: 5, look: 'man', dir: 'down', say: '나는 화가 지망생이야. 언젠가 네로피아 같은 포켓몬과 함께 벽화를 그리고 싶어!', over: { shirt: '#c84a3a', hat: '#3a3a6a', style: 'cap' } }],
}));

// ---------- 5번 도로: 토스카나 언덕 ----------
addMap('route5', {
  name: '토스카나 언덕', theme: 'grass', lv: [32, 37], region: '사이프러스와 포도밭',
  rows: [
    'YYYYYYYYYYYYY==YYYYYYYYYYYYY',
    'Y.....VVVVV..==..VVVVV.....Y',
    'Y.,,,.......................Y'.slice(0, 27) + 'Y',
    'Y.,,,..VVVVV..==..VVVVV....Y',
    'Y.,,,.........==...........Y',
    'Y......Y...Y..==..Y...Y....Y',
    'Y..,,,,,,.....==.....,,,,,.Y',
    'Y..,,,,,,.....==.....,,,,,.Y',
    'Y..,,,,,,.....==.....,,,,,.Y',
    'Y.............==...........Y',
    'YYYY.....u....==....cc.....Y',
    'Y.......................S..Y',
    'Y.,,,,,,.....,,,,,,........Y',
    'Y.,,,,,,.....,,,,,,..,,,,,.Y',
    'Y.,,,,,,.....,,,,,,..,,,,,.Y',
    'Y.............==.....,,,,,.Y',
    'Y....*........==...........Y',
    'YYYYYYYYYYYYY==YYYYYYYYYYYYY',
  ],
  warps: [{ x: 13, y: 0, to: 'firenze', tx: 10, ty: 14 }, { x: 14, y: 0, to: 'firenze', tx: 11, ty: 14 }, { x: 13, y: 17, to: 'napoli', tx: 11, ty: 1, req: 5 }, { x: 14, y: 17, to: 'napoli', tx: 12, ty: 1, req: 5 }],
  signs: { '24,11': '토스카나 언덕\n동쪽의 기울어진 탑 근처에서 이상한 포켓몬이 목격된다.' },
  enc: [['cipressino', 32, 35, 12], ['faunino', 32, 35, 10], ['limone', 32, 35, 10], ['tessera', 32, 36, 10], ['onix_v', 33, 37, 10], ['muranino', 33, 37, 10], ['tirami', 32, 36, 10], ['ekans_v', 32, 36, 10], ['canarino', 32, 35, 8], ['affresco', 35, 37, 4]],
  npcs: [
    { id: 'r5_t1', x: 9, y: 4, look: 'woman', dir: 'down', trainer: 'r5_sommelier', sight: 4, over: { shirt: '#6a2a4a' } },
    { id: 'r5_t2', x: 19, y: 9, look: 'man', dir: 'left', trainer: 'r5_artist', sight: 4, over: { shirt: '#3a6ab0', hat: '#c83a2a', style: 'cap' } },
    { id: 'r5_t3', x: 4, y: 15, look: 'kid', dir: 'right', trainer: 'r5_kid', sight: 4 },
    { id: 'r5_i1', x: 26, y: 16, item: 'revive', n: 2 }, { id: 'r5_i2', x: 1, y: 1, item: 'ether', n: 1 },
  ],
});

// ---------- 나폴리스 시티 (불꽃 체육관) ----------
addMap('napoli', town({
  name: '나폴리스 시티', theme: 'beach', region: '화산과 피자의 항구 도시', w: 24, h: 16, cy: 7,
  exits: [{ side: 'n', at: 11, to: 'route5', tx: 13, ty: 16 }, { side: 's', at: 11, to: 'route6', tx: 13, ty: 1, req: 6, msg: '"베수비오 화산 길은 위험해! 나폴리스 체육관 배지를 따 와!"' }],
  b: [['gym', 16, 1, { door: 'gym:napoli', color: '#f08030' }], ['center', 2, 1, { door: 'center' }], ['shop', 8, 2, { door: 'shop' }], ['house', 3, 10, { door: 'say', text: '"진짜 나폴리 피자는 장작 화덕에서 90초 만에 굽는 거야. 마르게리토 포켓몬이 있으면 딱이지!"', roof: '#d8743a' }], ['house', 17, 10, { door: 'say', text: '"바다의 세이렌 파르테노페의 노래를 들어 본 적 있어? 화산 해안길에 가끔 나타난대."' }]],
  deco: [[1, 14, '*'], [22, 14, '*'], [10, 12, 'F']],
  npcs: [{ id: 'n_chef', x: 13, y: 9, look: 'chef', dir: 'down', say: '피자 먹고 가! …아, 지금은 체육관 도전 중이야? 관장 비토리오는 우리 가게 단골이지.' }],
}));

// ---------- 6번 도로: 베수비오 화산 ----------
addMap('route6', {
  name: '베수비오 화산길', theme: 'volcano', lv: [37, 42], region: '불타는 산과 해안',
  rows: [
    '#############==#############',
    '#,,,,,......#==#.....,,,,,,#',
    '#,,,,,......#==#.....,,,,,,#',
    '#....LLL...........LLL.....#',
    '#....LLL...........LLL.....#',
    '#.........,,,,,,,,.........#',
    '#..###....,,,,,,,,....###..#',
    '#..###....,,,,,,,,....###..#',
    '#.............S.............',
    '#,,,,....LLLLL.....,,,,,,..#',
    '#,,,,....LLLLL.....,,,,,,..#',
    '#..........................#',
    '#sssssssssssss==sssssssssss#',
    '~~~~~~~~~~~~~bb~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~bb~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~bb~~~~~~~~~~~~~',
    '#sssssssssssss==sssssssssss#',
    '#############==#############',
  ],
  warps: [{ x: 13, y: 0, to: 'napoli', tx: 11, ty: 14 }, { x: 14, y: 0, to: 'napoli', tx: 12, ty: 14 }, { x: 13, y: 17, to: 'palermo', tx: 11, ty: 1 }, { x: 14, y: 17, to: 'palermo', tx: 12, ty: 1 },
    { x: 27, y: 8, to: 'vesuvio1', tx: 1, ty: 8, req: 9, msg: '뜨거운 연기가 앞을 가로막고 있다… (챔피언이 된 뒤에 갈 수 있다)' }],
  signs: { '14,8': '베수비오 화산길\n↓ 메시나 대교를 건너 팔레르나 시티' },
  enc: [['vesuvino', 37, 41, 14], ['pizzarino', 37, 41, 12], ['muranino', 37, 41, 10], ['charmeleon_v', 38, 42, 8], ['chimera', 39, 42, 6], ['lucciola', 38, 42, 10], ['trevino', 37, 41, 10], ['polpo', 37, 41, 10], ['pesceto', 37, 41, 10], ['partenope', 40, 42, 3], ['scirocco', 40, 42, 3]],
  npcs: [
    { id: 'r6_t1', x: 8, y: 5, look: 'hiker', dir: 'right', trainer: 'r6_volc', sight: 4 },
    { id: 'r6_t2', x: 20, y: 8, look: 'swimmer', dir: 'left', trainer: 'r6_swim', sight: 4 },
    { id: 'r6_t3', x: 3, y: 11, look: 'fan', dir: 'right', trainer: 'r6_fan', sight: 5 },
    { id: 'r6_i1', x: 26, y: 1, item: 'rarecandy', n: 1 }, { id: 'r6_i2', x: 1, y: 11, item: 'maxpotion', n: 2 },
  ],
});

// ---------- [엔딩 후] 베수비오 산기슭 ----------
addMap('vesuvio1', {
  name: '베수비오 산기슭', theme: 'volcano', lv: [58, 65], region: '잠에서 깨어나는 화산',
  rows: [
    '#########aa###############',
    '#,,,,....aa.....LLLL..,,,#',
    '#,,,,....aa.....LLLL..,,,#',
    '#........aa...........,,,#',
    '#..LLL...aaaaaaa.........#',
    '#..LLL.........a....###..#',
    '#..............a....###..#',
    '#,,,,,,........a.........#',
    'aaaaaaaaaaaaaaaa..,,,,,..#',
    'aaaaaaaaaaaaaaaa..,,,,,..#',
    '#,,,,,,..........,,,,,...#',
    '#..###.....LLLL..........#',
    '#..###.....LLLL....,,,,..#',
    '#..................,,,,..#',
    '##########################',
  ],
  warps: [{ x: 0, y: 8, to: 'route6', tx: 26, ty: 8 }, { x: 0, y: 9, to: 'route6', tx: 26, ty: 8 }, { x: 9, y: 0, to: 'crater', tx: 9, ty: 13 }, { x: 10, y: 0, to: 'crater', tx: 10, ty: 13 }],
  enc: [['vesuvione', 58, 63, 14], ['margherito', 58, 63, 12], ['charizard_v', 60, 64, 8], ['chimera', 60, 64, 8], ['cerbero', 60, 64, 8], ['vetrofenice', 60, 64, 10], ['polifemo', 60, 65, 10], ['scirocco', 60, 65, 8], ['tempesta', 60, 64, 8], ['luparoma', 60, 64, 6]],
  npcs: [
    { id: 'v1_t1', x: 13, y: 4, look: 'fan', dir: 'down', trainer: 'ash1', sight: 4, over: { shirt: '#3a2a2a', scarf: '#ff6a1a', hair: '#c83a1a' } },
    { id: 'v1_t2', x: 18, y: 9, look: 'fan', dir: 'left', trainer: 'ash2', sight: 5, over: { shirt: '#3a2a2a', scarf: '#ff6a1a', hair: '#2a2a2a' } },
    { id: 'v1_t3', x: 6, y: 13, look: 'hiker', dir: 'right', trainer: 'ash3', sight: 5 },
    { id: 'v1_i1', x: 24, y: 1, item: 'maxpotion', n: 2 }, { id: 'v1_i2', x: 1, y: 13, item: 'ultraball', n: 5 }, { id: 'v1_i3', x: 24, y: 13, item: 'rarecandy', n: 2 },
  ],
});
// ---------- [엔딩 후] 베수비오 분화구 ----------
addMap('crater', {
  name: '베수비오 분화구', theme: 'volcano', lv: [62, 68], region: '신의 대장간',
  rows: [
    '####################',
    '#LLLLLLLLLLLLLLLLLL#',
    '#LLLLLLLLLLLLLLLLLL#',
    '#LLLLLaaaaaaaLLLLLL#',
    '#LLLLaaaaaaaaaLLLLL#',
    '#LLLLaaaaAaaaaLLLLL#',
    '#LLLLaaaaaaaaaLLLLL#',
    '#LLLLLaaaaaaaLLLLLL#',
    '#LLLLLLLLaaLLLLLLLL#',
    '#LLLLLLLLaaLLLLLLLL#',
    '#LLLLLLLLaaLLLLLLLL#',
    '#aaaaaaaaaaaaaaaaaa#',
    '#aaa,,,aaaaaa,,,aaa#',
    '#aaaaaaaaaaaaaaaaaa#',
    '#########aa#########',
  ],
  warps: [{ x: 9, y: 14, to: 'vesuvio1', tx: 9, ty: 1 }, { x: 10, y: 14, to: 'vesuvio1', tx: 10, ty: 1 }],
  enc: [['vesuvione', 62, 66, 10], ['polifemo', 62, 66, 10], ['charizard_v', 63, 67, 8], ['vetrofenice', 63, 67, 8], ['margherito', 62, 66, 8]],
  npcs: [],
  onEnter: 'craterEnter',
});

// ---------- 팔레르나 시티 (바위 체육관) ----------
addMap('palermo', town({
  name: '팔레르나 시티', theme: 'beach', region: '지중해 섬의 도시', w: 24, h: 16, cy: 7,
  exits: [{ side: 'n', at: 11, to: 'route6', tx: 13, ty: 16 }, { side: 'e', at: 7, to: 'route7', tx: 1, ty: 8, req: 7, msg: '"로마니아로 가는 해안길은 팔레르나 체육관 배지가 있어야 통과할 수 있어."' }],
  b: [['gym', 2, 1, { door: 'gym:palermo', color: '#b8a038' }], ['center', 15, 1, { door: 'center' }], ['shop', 15, 10, { door: 'shop' }], ['house', 3, 10, { door: 'say', text: '"시칠리아의 그라니타는 최고야! 젤라티노한테 한 숟갈 나눠 줬더니 좋아하더라."', roof: '#d88a3a' }]],
  deco: [[10, 3, 'u'], [10, 12, 'F'], [21, 13, '*']],
  npcs: [{ id: 'pa_old', x: 8, y: 9, look: 'old', dir: 'down', say: '에트나 화산엔 외눈 거인 폴리페모가 산다네. 관장 로사리아의 파트너지.' }],
}));

// ---------- 7번 도로: 토마토 해안 ----------
addMap('route7', {
  name: '토마토 해안길', theme: 'tomato', lv: [42, 47], region: '태양이 내리쬐는 밭',
  rows: [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'T,,,,,,....,,,,,,....,,,,,,..T',
    'T,,,,,,....,,,,,,....,,,,,,..T',
    'T......................,,,...T',
    'T...ff.ff.ff.ff.ff.ff.ff......T'.slice(0, 29) + 'T',
    'T............................T',
    'T,,,,,,,,,......,,,,,,,,,,,..T',
    'T,,,,,,,,,......,,,,,,,,,,,..T',
    '==============================',
    '==============================',
    'T,,,,,,,,,......,,,,,,,,,,,..T',
    'T,,,,,,,,,..S...,,,,,,,,,,,..T',
    'T............................T',
    'Tssssssssssssssssssssssssssss~',
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  ],
  warps: [{ x: 0, y: 8, to: 'palermo', tx: 22, ty: 7 }, { x: 0, y: 9, to: 'palermo', tx: 22, ty: 8 }, { x: 29, y: 8, to: 'roma', tx: 1, ty: 8 }, { x: 29, y: 9, to: 'roma', tx: 1, ty: 9 }],
  signs: { '12,11': '토마토 해안길\n"황금 사과는 태양이 가장 뜨거운 날 모습을 드러낸다"' },
  enc: [['exeggcute_v', 42, 45, 14], ['polpone', 42, 46, 10], ['spadaro', 43, 46, 8], ['scilla', 43, 47, 6], ['cariddi', 43, 47, 6], ['aquadotto', 43, 47, 8], ['pidgeotto_v', 42, 46, 12], ['tempesta', 43, 47, 6], ['exeggutor_v', 44, 47, 6], ['lapras_v', 45, 47, 3], ['biscionino', 42, 45, 4]],
  npcs: [
    { id: 'r7_t1', x: 7, y: 5, look: 'woman', dir: 'down', trainer: 'r7_farmer', sight: 4, over: { shirt: '#e8402a', hat: '#e8c84a' } },
    { id: 'r7_t2', x: 18, y: 12, look: 'swimmer', dir: 'up', trainer: 'r7_swim', sight: 4 },
    { id: 'r7_t3', x: 24, y: 3, look: 'man', dir: 'left', trainer: 'r7_ace', sight: 5, over: { shirt: '#2a2a3a', hat: '#e8c04a', style: 'cap' } },
    { id: 'r7_i1', x: 28, y: 1, item: 'ultraball', n: 5 }, { id: 'r7_i2', x: 1, y: 12, item: 'revive', n: 2 },
  ],
  onEnter: 'tomatoCoast',
});

// ---------- 로마니아 시티 (드래곤 체육관 + 콜로세움) ----------
addMap('roma', town({
  name: '로마니아 시티', theme: 'ruins', region: '영원의 도시', w: 30, h: 22, cy: 9, cx: 14,
  exits: [{ side: 'w', at: 8, to: 'route7', tx: 28, ty: 8 }, { side: 'n', at: 14, to: 'shrine', tx: 7, ty: 12, req: 9, msg: '"이 앞은 고대 신전이다. 챔피언이 된 자만이 들어갈 수 있다."' }],
  b: [['colosseum', 9, 12, { door: 'colosseum' }], ['gym', 21, 2, { door: 'gym:roma', color: '#7038f8' }], ['center', 3, 2, { door: 'center' }], ['shop', 9, 3, { door: 'shop' }], ['house', 23, 14, { door: 'say', text: '"콜로세움 지하에는 히포게움이라는 오래된 통로가 있대. 회장님이 거기서 무슨 연구를 하신다던데…"', roof: '#c8643a' }]],
  deco: [[2, 13, 'c'], [2, 16, 'c'], [6, 13, 'r'], [5, 18, 'c'], [26, 9, 'u'], [3, 11, '*'], [27, 20, '*'], [24, 11, 'c']],
  npcs: [{ id: 'ro_fan', x: 18, y: 10, look: 'fan', dir: 'down', say: '드디어 로마니아다! 콜로세움에서 챔피언 컵이 열려! 여덟 개의 배지를 모은 트레이너만 출전할 수 있지!' },
    { id: 'ro_gate', x: 15, y: 1, look: 'gladiator', dir: 'down', say: '이 앞은 고대 신전이다. 챔피언만이 들어갈 수 있다.', cond: () => !G.flags.champion }],
}));

// ---------- 고대 신전 (엔딩 후) ----------
addMap('shrine', {
  name: '고대 신전', theme: 'ruins', region: '전설이 잠든 곳',
  rows: [
    'TTTTTTTTTTTTTTT',
    'Tc.c.c...c.c.cT',
    'T.............T',
    'Tc...._A_....cT',
    'T....._._.....T',
    'Tc...._._....cT',
    'T....._._.....T',
    'Tc...._._....cT',
    'T....._._.....T',
    'T......=......T',
    'T*.....=.....*T',
    'T......=......T',
    'T......=......T',
    'TTTTTTT==TTTTTT',
  ],
  warps: [{ x: 7, y: 13, to: 'roma', tx: 14, ty: 1 }, { x: 8, y: 13, to: 'roma', tx: 15, ty: 1 }],
  npcs: [],
  onEnter: 'shrineEnter',
});

// ---------- 콜로세움 경기장 ----------
addMap('colosseum_in', {
  name: '콜로세움', theme: 'indoor', region: '챔피언 컵 경기장',
  rows: [
    '##################',
    '#ssssssssssssssss#',
    '#ssssssssssssssss#',
    '#ssssssssssssssss#',
    '#ssssssssssssssss#',
    '#ssssssssssssssss#',
    '#ssssssssssssssss#',
    '#sssssss__sssssss#',
    '#sssssss__sssssss#',
    '#sssssss__sssssss#',
    '########__########',
  ],
  warps: [{ x: 8, y: 10, to: 'roma', tx: 14, ty: 20 }, { x: 9, y: 10, to: 'roma', tx: 15, ty: 20 }],
  npcs: [],
  onEnter: 'colosseumEnter',
});

// ===== 체육관 =====
const GYMS = {
  veneto: { n: 1, name: '베네토 체육관', type: 'water', color: '#4a8ae0', leader: '마리나', title: '물결을 다스리는 곤돌리에', look: 'leader', over: { shirt: '#4a8ae0', hair: '#2a3a6a', style: 'long' }, badge: '물결 배지', town: 'veneto',
    team: [['pesceto', 12], ['trevino', 13], ['polpo', 14]], ace: 2, intro: '나는 마리나! 운하의 물살처럼 부드럽고 강하게! 다이미니 밴드를 받았다면 제대로 보여 줘!', win: '물결이 잔잔해졌네… 멋진 배틀이었어! 이 물결 배지를 받아 줘.',
    trainers: [['g1_a', '수영선수 지아', 'swimmer', [['pesceto', 10], ['polpo', 10]]], ['g1_b', '곤돌리에 루카', 'man', [['trevino', 11], ['sepino', 11]]]] },
  bologna: { n: 2, name: '볼로니아 체육관', type: 'grass', color: '#4aa84a', leader: '파올로', title: '미식가 정원사', look: 'leader', over: { shirt: '#4aa84a', hair: '#6a4a2a', style: 'chef' }, badge: '바질 배지', town: 'bologna',
    team: [['limone', 18], ['castanino', 19], ['pinocchino', 19], ['faunino', 20]], ace: 3, intro: '잘 익은 토마토처럼 붉은 열정! 아니, 나는 풀 타입이지. 파올로, 간다!', win: '알덴테처럼 딱 좋은 승부였다! 바질 배지를 가져가게.',
    trainers: [['g2_a', '정원사 엘레나', 'woman', [['limone', 16], ['castanino', 17]]], ['g2_b', '요리사 마르코', 'chef', [['faunino', 17], ['exeggcute_v', 17]]]] },
  milano: { n: 3, name: '밀라노바 체육관', type: 'steel', color: '#9aa0b8', leader: '스테파노', title: '강철의 패션 디자이너', look: 'leader', over: { shirt: '#2a2a2a', hair: '#e8e0d0', style: 'short' }, badge: '실크 배지', town: 'milano',
    team: [['ornito', 25], ['vesparo', 26], ['gnocchi', 25], ['spadaro', 27]], ace: 3, intro: '스타일은 강철처럼 단단해야 하는 법. 너의 배틀 패션, 평가해 주지.', win: '브라보! 런웨이의 주인공은 너였어. 실크 배지를 받아.',
    trainers: [['g3_a', '모델 소피아', 'woman', [['vespino', 23], ['ornito', 23]]], ['g3_b', '공장장 브루노', 'hiker', [['gnocchi', 24], ['vesparo', 24]]]] },
  torino: { n: 4, name: '토리네 체육관', type: 'ice', color: '#7ad0e8', leader: '네베', title: '알프스의 얼음 조각가', look: 'leader', over: { shirt: '#9ad8f0', hair: '#f2f6fa', style: 'long' }, badge: '빙하 배지', town: 'torino',
    team: [['gelatino', 30], ['stambecchino', 30], ['bora', 31], ['stambecco', 32]], ace: 3, intro: '알프스의 바람은 차갑지만 정직해. 얼어붙지 않게 조심해!', win: '네 열정에 얼음이 녹아 버렸어. 빙하 배지야.',
    trainers: [['g4_a', '스키어 줄리아', 'woman', [['gelatino', 28], ['tempestino', 28]]], ['g4_b', '등산가 피에로', 'hiker', [['stambecchino', 29], ['davidino', 29]]]] },
  firenze: { n: 5, name: '피오렌차 체육관', type: 'fairy', color: '#ee99ac', leader: '보티첼라', title: '르네상스의 화가', look: 'leader', over: { shirt: '#ee99ac', hair: '#e8c04a', style: 'long' }, badge: '비너스 배지', town: 'firenze',
    team: [['tessera', 34], ['trevi', 35], ['limoncella', 35], ['primadonna', 36]], ace: 3, intro: '배틀도 하나의 예술이야. 너의 캔버스에 어떤 그림을 그릴지 보여 줘!', win: '걸작이야! 이 순간을 그림으로 남기고 싶어. 비너스 배지를 줄게.',
    trainers: [['g5_a', '조각가 미켈레', 'man', [['davidino', 32], ['tessera', 32]]], ['g5_b', '성악가 체칠리아', 'woman', [['canarino', 33], ['tirami', 33]]]] },
  napoli: { n: 6, name: '나폴리스 체육관', type: 'fire', color: '#f08030', leader: '비토리오', title: '화덕의 장인', look: 'leader', over: { shirt: '#f08030', hair: '#2a2a2a', style: 'chef' }, badge: '화덕 배지', town: 'napoli',
    team: [['pizzarino', 38], ['vesuvione', 39], ['vetrofenice', 39], ['margherito', 40]], ace: 3, intro: '400도의 화덕처럼 뜨겁게! 나폴리 사나이의 배틀을 맛봐라!', win: '바삭하게 구워졌구만! 하하! 화덕 배지를 가져가!',
    trainers: [['g6_a', '피자 장인 지노', 'chef', [['pizzarino', 36], ['vesuvino', 36]]], ['g6_b', '유리공예가 니나', 'woman', [['muranino', 37], ['charmeleon_v', 37]]]] },
  palermo: { n: 7, name: '팔레르나 체육관', type: 'rock', color: '#b8a038', leader: '로사리아', title: '에트나의 수호자', look: 'leader', over: { shirt: '#b8a038', hair: '#5a2a1a', style: 'long' }, badge: '에트나 배지', town: 'palermo',
    team: [['davide', 42], ['aquadotto', 43], ['onix_v', 43], ['mosaico', 43], ['polifemo', 44]], ace: 4, intro: '섬의 바위는 수천 년을 버텨 왔지. 네가 그 바위를 부술 수 있을까?', win: '화산도 언젠가는 잠잠해지는 법이지. 에트나 배지다.',
    trainers: [['g7_a', '광부 살보', 'hiker', [['davidino', 40], ['onix_v', 40]]], ['g7_b', '고고학자 엔조', 'man', [['aquadotto', 41], ['tessera', 41]]]] },
  roma: { n: 8, name: '로마니아 체육관', type: 'dragon', color: '#7038f8', leader: '레오나', title: '로마의 용기사', look: 'leader', over: { shirt: '#7038f8', hair: '#e8302a', style: 'spiky' }, badge: '드래곤 배지', town: 'roma',
    team: [['biscione', 47], ['chimera', 48], ['vetrofenice', 48], ['basilisk', 49], ['granbiscione', 50]], ace: 4, intro: '마지막 배지를 원한다면 용의 시련을 넘어라! 레오나, 출진!', win: '…훌륭하다. 너라면 콜로세움에서도 통할 거다. 드래곤 배지를 받아라!',
    trainers: [['g8_a', '용 조련사 다리오', 'man', [['biscionino', 45], ['biscione', 46]]], ['g8_b', '근위병 아우렐리아', 'gladiator', [['gladiatore', 46], ['aquila', 46]]]] },
};
function gymMap(id) {
  const gy = GYMS[id];
  const m = {
    id: 'gym_' + id, name: gy.name, theme: 'indoor', gym: id, gymColor: gy.color,
    rows: [
      'xxxxxxxxxxxxx',
      'xGGGGGGGGGGGx',
      'xGGGGG_GGGGGx',
      'xGuGGG_GGGuGx',
      'xGGGGG_GGGGGx',
      'xGGGGG_GGGGGx',
      'xGuGGG_GGGuGx',
      'xGGGGG_GGGGGx',
      'xGGGGG_GGGGGx',
      'xGuGGG_GGGuGx',
      'xGGGGG_GGGGGx',
      'xxxxxx_xxxxxx',
    ],
    warps: [{ x: 6, y: 11, to: gy.town, back: true }],
    npcs: [
      { id: 'gl_' + id, x: 6, y: 2, look: gy.look, over: gy.over, dir: 'down', gymLeader: id },
      { id: gy.trainers[0][0], x: 9, y: 8, look: gy.trainers[0][2], dir: 'left', trainer: gy.trainers[0][0], sight: 4 },
      { id: gy.trainers[1][0], x: 3, y: 5, look: gy.trainers[1][2], dir: 'right', trainer: gy.trainers[1][0], sight: 4 },
    ],
  };
  return m;
}
for (const id in GYMS) MAPS['gym_' + id] = gymMap(id);

// ===== 트레이너 =====
const TRAINERS = {
  r1_kid: { name: '반바지 꼬마 민호', team: [['sorcino', 4], ['pidgey_v', 4]], intro: '눈이 마주쳤으니 배틀이야!', lose: '으앙, 졌다!' },
  r1_bug: { name: '곤충채집 소년 다니', team: [['setino', 4], ['lucciolo', 5]], intro: '내 벌레 포켓몬 좀 봐 봐!', lose: '벌레는 약하지 않아… 내가 약했을 뿐이야.' },
  w_hiker: { name: '등산가 토니', team: [['cinghino', 10], ['tessera', 11]], intro: '와일드 에리어는 넓지! 몸 풀기 한 판 어때?', lose: '허허, 다리가 풀리는구만.' },
  w_lady: { name: '아가씨 키아라', team: [['faunino', 11], ['limone', 11], ['canarino', 12]], intro: '피크닉 중이었는데… 배틀도 좋아!', lose: '샌드위치나 먹으러 가야겠다.' },
  w_kid: { name: '꼬마 트레이너 지지', team: [['ranella', 12], ['gladio', 12]], intro: '나도 언젠가 콜로세움에 설 거야!', lose: '더 연습해야겠어!' },
  r2_chef: { name: '요리사 안토니오', team: [['pizzarino', 17], ['gnocchi', 18]], intro: '배틀 전에 식전주 한 잔… 아니, 배틀부터!', lose: '맛있게 졌다!' },
  r2_farmer: { name: '농부 로시', team: [['exeggcute_v', 18], ['cinghino', 18], ['canarino', 19]], intro: '밀밭을 지키는 것도 내 일이지!', lose: '수확은 다음에…' },
  r2_fan: { name: '팀 티포시 단원', look: 'fan', team: [['sorcione', 19], ['lupino', 19]], intro: '팀 티포시가 응원하는 건 회장님의 챔피언 컵뿐! 도전자는 방해할 거다!', lose: '응원가를 다시 연습해야겠군…' },
  m_fan: { name: '팀 티포시 단원', team: [['sorcione', 22], ['vespino', 22]], intro: '체육관에 들어가려면 우리를 이겨야지! …아, 이건 규칙이 아니지만!', lose: '오오… 대단한 실력이다!' },
  r3_hunter: { name: '송로버섯 사냥꾼 지오', team: [['cinghino', 24], ['cinghiale', 26]], intro: '내 멧돼지 포켓몬의 코는 최고라고!', lose: '킁킁… 패배의 냄새가 난다.' },
  r3_witch: { name: '오컬트 마니아 스트레가', team: [['maschera', 25], ['cipressino', 25], ['civettina', 26]], intro: '숲의 영혼들이 너를 부르고 있어…', lose: '영혼들이 너를 인정했어.' },
  r3_bug: { name: '곤충 박사 엔리코', team: [['setafalena', 26], ['tarantella', 27]], intro: '타란텔라 춤을 춰 보자고!', lose: '춤이 멈췄다…' },
  r4_hiker: { name: '등산가 마테오', team: [['davidino', 29], ['stambecchino', 30], ['onix_v', 30]], intro: '산은 정직하지. 나의 포켓몬도!', lose: '정상은 멀구나…' },
  r4_skier: { name: '스키어 비앙카', team: [['gelatino', 30], ['tempestino', 31]], intro: '설원을 가르는 속도를 보여 줄게!', lose: '눈 속으로 엎어졌어!' },
  r4_climber: { name: '등반가 알도', team: [['aquilino', 31], ['civettina', 31], ['stambecco', 32]], intro: '알프스의 정상에서 단련한 실력이다!', lose: '추락… 아니, 패배다.' },
  r5_sommelier: { name: '소믈리에 로사나', team: [['tirami', 34], ['faunino', 34], ['belladonna', 35]], intro: '이 배틀은 어떤 향이 날까?', lose: '훌륭한 빈티지였어.' },
  r5_artist: { name: '화가 지오토', team: [['neropia', 35], ['affresco', 35]], intro: '내 그림 같은 배틀을 보여 주지!', lose: '물감이 번졌네…' },
  r5_kid: { name: '탑 구경꾼 피아', team: [['onix_v', 34], ['muranino', 35]], intro: '저기 기울어진 탑 봤어? 롱스톤이야!', lose: '탑처럼 쓰러졌다!' },
  r6_volc: { name: '화산학자 엘리오', team: [['vesuvino', 39], ['vesuvione', 40]], intro: '베수비오가 언제 분화할지는 아무도 몰라!', lose: '분화 실패…' },
  r6_swim: { name: '수영선수 마르타', team: [['polpo', 39], ['trevino', 39], ['spadaro', 40]], intro: '메시나 해협을 헤엄쳐 건넌 적도 있어!', lose: '물이 너무 뜨거워…' },
  r6_fan: { name: '팀 티포시 대장 지노', team: [['sorcione', 40], ['cerbero', 41], ['luparoma', 41]], intro: '우리가 그렇게 막았는데도 여기까지 왔구나! 그렇다면 정정당당하게 붙자!', lose: '…인정한다! 콜로세움에서 응원할게, 진심으로!' },
  r7_farmer: { name: '토마토 농부 베니토', team: [['exeggcute_v', 44], ['exeggutor_v', 45]], intro: '햇볕 좋은 날엔 황금 사과가 나타난다지!', lose: '토마토처럼 빨개졌다…' },
  r7_swim: { name: '다이버 파비오', team: [['polpone', 44], ['scilla', 45]], intro: '해협의 괴물과 친구가 됐어!', lose: '괴물보다 네가 더 무섭다!' },
  r7_ace: { name: '에이스 트레이너 빅토르', team: [['gladiatore', 45], ['aquila', 45], ['galvano', 46]], intro: '챔피언 컵 출전권을 걸고 붙자!', lose: '대단해. 결승에서 보자.' },
  // 라이벌 (팀은 스타팅에 따라 결정)
  rival1: { name: '라이벌 로렌초', look: 'rival', rival: 1 }, rival2: { name: '라이벌 로렌초', look: 'rival', rival: 2 }, rival3: { name: '라이벌 로렌초', look: 'rival', rival: 3 }, rival4: { name: '라이벌 로렌초', look: 'rival', rival: 4, dimini: true },
  chairman: { name: '회장 아우구스토', look: 'chairman', team: [['galileo', 55], ['leonardo', 55], ['aquila', 56], ['margherito', 56]], dimini: true, intro: '비탈리아의 천 년 미래를 위해서라면, 나는 악당이 되어도 상관없다!', lose: '…그래도, 다이노미니는 이미 깨어났다!' },
  ash1: { name: '재의 결사 단원', team: [['vesuvione', 62], ['cerbero', 62]], intro: '플리니우스 님의 연구를 방해하지 마라! 화산은 곧 눈을 뜬다!', lose: '재가 되어 흩어졌다…' },
  ash2: { name: '재의 결사 단원', team: [['chimera', 63], ['margherito', 63], ['scirocco', 63]], intro: '분화구까지 가겠다고? 어림없지!', lose: '불씨가 꺼졌다…' },
  ash3: { name: '화산학자 엘리오', team: [['vesuvione', 63], ['polifemo', 64]], intro: '자네도 화산의 진동을 느끼고 왔나? 한 판 겨뤄 보세!', lose: '꼭대기의 플리니우스 박사를 막아 주게!' },
  pliny: { name: '재의 결사 수장 플리니우스', look: 'chairman', over: { shirt: '#3a2a2a', tie: '#ff6a1a', hair: '#e8e8e8' }, team: [['vesuvione', 66], ['polifemo', 66], ['chimera', 67], ['vetrofenice', 67], ['margherito', 68], ['charizard_v', 70]], dimini: true, gmaxAce: true, intro: '이천 년 전 이 산은 도시 하나를 삼켰지. 그날의 기록을 남긴 것이 나의 선조다. 이번에는 내가 신의 대장간을 연다!', lose: '…신을 깨우는 열쇠는, 처음부터 자네였던가.' },
  champion: { name: '챔피언 율리아', look: 'champ', team: [['luparoma', 58], ['aquila', 59], ['gelatone', 59], ['partenope', 60], ['gladiatore', 61], ['charizard_v', 62]], dimini: true, gmaxAce: true, intro: '비탈리아를 구한 영웅이 내 앞에 서다니… 그래도 봐주지 않아. 챔피언 율리아, 전력으로 간다!', lose: '…졌어. 오늘부터 네가 비탈리아의 챔피언이야!' },
};
for (const gid in GYMS) for (const [tid, name, look, team] of GYMS[gid].trainers) TRAINERS[tid] = { name, look, team, intro: '관장님께 가기 전에 나를 넘어야지!', lose: '관장님은 나보다 훨씬 강해!' };
// 버전 한정 포켓몬 대체
const VERSION_SWAP = { lupino: 'cerbino', luparoma: 'cerbero', ornito: 'muranino', leonardo: 'vetrofenice', scilla: 'cariddi', cerbino: 'lupino', cerbero: 'luparoma', chimera: 'luparoma', galileo: 'minerva', cariddi: 'scilla' };
function verSp(id) { const s = SPECIES[id]; if (s && s.ex && s.ex !== G.version && !s.leg) return VERSION_SWAP[id] || id; return id; }
