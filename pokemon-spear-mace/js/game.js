'use strict';
// ===== 게임 상태 =====
let G = null;
function newState(version) {
  return { version, name: '레오', money: 3000, badges: 0, party: [], box: [], bag: { potion: 3 }, flags: {}, seen: {}, caught: {}, map: 'portino', x: 4, y: 6, dir: 'down', time: 0, visited: {}, lastCenter: { map: 'portino', x: 4, y: 6 }, opt: { shift: true } };
}
// ----- 세이브 슬롯 (버전마다 5칸) -----
const SLOTS = 5;
const SAVE_KEY = (v, n) => 'pokemon_spear_mace_' + v + '_' + n;
const OLD_KEY = v => 'pokemon_spear_mace_' + v;
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }
function migrateSaves(v) { const old = lsGet(OLD_KEY(v)); if (old && !lsGet(SAVE_KEY(v, 1))) { lsSet(SAVE_KEY(v, 1), old); lsDel(OLD_KEY(v)); } }
function saveGame() { return lsSet(SAVE_KEY(G.version, G.slot || 1), JSON.stringify(G)); }
function loadGame(v, n) { const s = lsGet(SAVE_KEY(v, n)); try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function hasSave(v, n) { return !!lsGet(SAVE_KEY(v, n)); }

// 관장을 트레이너로 등록
for (const id in GYMS) { const gy = GYMS[id]; TRAINERS['leader_' + id] = { name: '관장 ' + gy.leader, look: gy.look, over: gy.over, team: gy.team, intro: gy.intro, lose: gy.win, dimini: true, leader: true, money: 120 }; }
const TOWNS = ['portino', 'veneto', 'bologna', 'milano', 'torino', 'firenze', 'napoli', 'palermo', 'roma'];
const RIVAL_PICK = { basilling: 'mokapin', mokapin: 'sepino', sepino: 'basilling' };
function rivalLine() { const s1 = RIVAL_PICK[G.flags.starter] || 'mokapin'; const s2 = SPECIES[s1].evo[0], s3 = SPECIES[s2].evo[0]; return [s1, s2, s3]; }
function trainerTeam(tid) {
  const tr = TRAINERS[tid];
  if (tr.rival) {
    const [s1, s2, s3] = rivalLine();
    return [null, [[s1, 5]], [['pidgey_v', 18], ['gladio', 18], [s2, 20]], [['pidgeotto_v', 33], ['gladiato', 33], ['galvano', 34], [s2, 35]],
      [['pidgeot_v', 52], ['gladiatore', 52], ['galvano', 53], ['luparoma', 53], ['stambecco', 53], [s3, 55]]][tr.rival];
  }
  return tr.team;
}

// ===== 메인 루프 =====
const Game = { scene: null, last: 0, busy: 0 };
function loop(ts) {
  const dt = Math.min(50, ts - (Game.last || ts)); Game.last = ts;
  Input.frame(dt);
  const top = UI.top();
  if (top) top.update(dt);
  if (Game.scene && Game.scene.update) Game.scene.update(dt, !top);
  tickWaits(dt); Fade.update(dt); if (G && Game.scene instanceof Overworld) G.time += dt;
  resetTf(); rect(0, 0, W, H, '#000');
  if (Game.scene) Game.scene.draw();
  for (const w of UI.stack) w.draw();
  Fade.draw();
  Input.clear();
  requestAnimationFrame(loop);
}
async function runScript(fn) { Game.busy++; try { await fn(); } catch (e) { console.error(e); } finally { Game.busy--; } }

// ===== 타이틀 =====
// ===== 타이틀 일러스트 (한 장의 그림으로 그린다) =====
const TitleArtCache = {};
function titleArt(v) {
  if (TitleArtCache[v]) return TitleArtCache[v];
  const sp = v === 'spear';
  const [c, x] = mkCanvas(W, H);
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
  const px = (col, a, b) => R(col, a, b, 1, 1);
  const ell = (cx, cy, rx, ry, col) => { x.fillStyle = col; for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2))); if (hw > 0) x.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1); } };
  const poly = (pts, col) => {
    x.fillStyle = col; const ys = pts.map(p => p[1]); const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) { const yc = y + 0.5, xs = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) { const l = Math.round(xs[k]), r = Math.round(xs[k + 1]); if (r > l) x.fillRect(l, y, r - l, 1); } }
  };
  const mir = pts => pts.map(([a, b]) => [W - a, b]);
  // 하늘: 색 띠 + 경계 디더
  const sky = sp ? ['#071431', '#0b1d44', '#13306b', '#1f4f9a', '#3f8ef0', '#8ac0f0', '#f0d89a', '#ffe9b0'] : ['#1a0508', '#2e0a0c', '#4e1010', '#7a1c16', '#b0321f', '#d8582c', '#f08a3a', '#ffc070'];
  const bh = 128 / sky.length;
  for (let i = 0; i < sky.length; i++) { R(sky[i], 0, i * bh, W, bh + 1); if (i > 0) for (let y = 0; y < 3; y++) for (let xx = (y % 2); xx < W; xx += 2) px(sky[i - 1], xx, i * bh + y * 2 - 2); }
  // 별
  const rnd2 = seeded(sp ? 11 : 23);
  for (let i = 0; i < 46; i++) { const sx = rnd2() * W, sy = rnd2() * 50; px(rnd2() < 0.8 ? '#ffffff' : '#ffe8a0', sx, sy); }
  // 해(뒤에서 비추는 빛)
  const sunC = sp ? ['#fff6d0', '#ffe29a', '#f8c860', '#f0a848'] : ['#ffe0a0', '#ffb060', '#f87838', '#e04828'];
  for (let i = 3; i >= 0; i--) { const r = 26 + i * 9; x.globalAlpha = i ? 0.22 : 1; ell(176, 112, r, r, sunC[i]); }
  x.globalAlpha = 1;
  for (let i = 0; i < 16; i++) { const a = Math.PI + i / 15 * Math.PI; x.globalAlpha = 0.12; poly([[176, 112], [176 + Math.cos(a - 0.05) * 300, 112 + Math.sin(a - 0.05) * 300], [176 + Math.cos(a + 0.05) * 300, 112 + Math.sin(a + 0.05) * 300]], sunC[0]); }
  x.globalAlpha = 1;
  // 베수비오 화산 (왼쪽 먼 산)
  const mt = sp ? '#2a3f78' : '#3a1418', mt2 = sp ? '#36508e' : '#4e1c1c';
  poly([[0, 122], [18, 104], [40, 86], [56, 82], [70, 86], [96, 108], [118, 122]], mt);
  poly([[40, 86], [56, 82], [70, 86], [60, 98], [48, 96]], mt2);
  poly([[150, 122], [180, 106], [200, 100], [226, 108], [256, 102], [256, 122]], mt);
  if (sp) { for (const [a, b, r] of [[60, 74, 6], [66, 66, 7], [74, 58, 8], [84, 50, 7]]) ell(a, b, r, r - 2, '#4a5f98'); }
  else { for (const [a, b, r] of [[58, 72, 6], [62, 62, 8], [70, 52, 9], [80, 42, 9]]) ell(a, b, r, r - 2, '#5a2a26'); ell(56, 82, 7, 2, '#ff7a2a'); for (const [a, b] of [[50, 88], [48, 96], [62, 90], [66, 98]]) R('#ff6a1a', a, b, 1, 5); }
  // ---- 전설의 실루엣 (따로 그린 뒤 오른쪽에 배치) ----
  const mainX = x; const [Lc, Lx] = mkCanvas(W, 140); { const x = Lx;
  const poly = (pts, col) => { x.fillStyle = col; const ys = pts.map(p => p[1]); const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys)); for (let y = y0; y <= y1; y++) { const yc = y + 0.5, xs = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) { const l = Math.round(xs[k]), r = Math.round(xs[k + 1]); if (r > l) x.fillRect(l, y, r - l, 1); } } };
  const ell = (cx, cy, rx, ry, col) => { x.fillStyle = col; for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2))); if (hw > 0) x.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1); } };
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
  const sil = sp ? '#10244e' : '#2e0c0c', rim = sp ? '#7af0ff' : '#ffb04a', glow = sp ? '#c8fbff' : '#ffd23a';
  const shapes = [];
  if (sp) {
    const capeL = [[118, 58], [72, 38], [50, 70], [64, 66], [56, 104], [82, 84], [92, 118], [108, 78]];
    const capeL2 = [[120, 66], [94, 70], [84, 118], [100, 96], [106, 118], [114, 84]];
    shapes.push(capeL, mir(capeL), capeL2, mir(capeL2));
    shapes.push([[110, 50], [146, 50], [142, 82], [134, 100], [122, 100], [114, 82]]);
    shapes.push([[112, 50], [92, 38], [98, 56], [112, 62]], mir([[112, 50], [92, 38], [98, 56], [112, 62]]));
    shapes.push([[110, 58], [103, 88], [109, 90], [115, 62]]);
    shapes.push([[142, 56], [151, 60], [156, 74], [150, 77]]);
    shapes.push([[120, 34], [106, 22], [112, 38]], mir([[120, 34], [106, 22], [112, 38]]));
    shapes.push([[128, 8], [132, 26], [128, 30], [124, 26]]);
    shapes.push([[150, 0], [155, 0], [155, 118], [150, 118]]);
    shapes.push([[152.5, -6], [160, 10], [152.5, 26], [145, 10]]);
    shapes.push([[143, 26], [162, 26], [159, 31], [146, 31]]);
  } else {
    shapes.push([[108, 56], [148, 56], [178, 120], [78, 120]]);
    shapes.push([[110, 52], [146, 52], [143, 76], [136, 92], [120, 92], [113, 76]]);
    for (const bx of [92, 100, 108, 148, 156, 164]) shapes.push([[bx - 3, 50], [bx, 36], [bx + 3, 50]]);
    shapes.push([[150, 56], [168, 38], [175, 44], [158, 64]]);
    shapes.push([[172, 42], [176, 42], [186, 12], [182, 12]]);
    shapes.push([[118, 36], [103, 28], [99, 14], [109, 24], [121, 30]], mir([[118, 36], [103, 28], [99, 14], [109, 24], [121, 30]]));
    shapes.push([[116, 32], [118, 18], [123, 26], [128, 12], [133, 26], [138, 18], [140, 32]]);
    shapes.push([[124, 46], [132, 46], [133, 54], [123, 54]]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; shapes.push([[185 + Math.cos(a - 0.25) * 10, 10 + Math.sin(a - 0.25) * 10], [185 + Math.cos(a) * 17, 10 + Math.sin(a) * 17], [185 + Math.cos(a + 0.25) * 10, 10 + Math.sin(a + 0.25) * 10]]); }
  }
  const ells = sp ? [[128, 40, 10, 11]] : [[128, 40, 11, 11], [100, 56, 13, 8], [156, 56, 13, 8], [94, 78, 6, 16], [185, 10, 11, 11], [94, 96, 5, 4]];
  // 테두리 빛 → 실루엣
  for (const sh of shapes) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poly(sh.map(([a, b]) => [a + dx, b + dy]), rim);
  for (const [a, b, c, d] of ells) ell(a, b, c + 1, d + 1, rim);
  for (const sh of shapes) poly(sh, sil);
  for (const [a, b, c, d] of ells) ell(a, b, c, d, sil);
  if (!sp) { ell(100, 53, 9, 3, '#5a1c14'); ell(156, 53, 9, 3, '#5a1c14'); }
  // 눈과 코어
  if (sp) { R(glow, 121, 40, 5, 2); R(glow, 130, 40, 5, 2); poly([[128, 60], [134, 64], [134, 70], [128, 74], [122, 70], [122, 64]], rim); R('#ffffff', 127, 65, 2, 4); poly([[152.5, -2], [157, 10], [152.5, 22], [148, 10]], rim); R('#ffffff', 152, 4, 1, 12); }
  else { R(glow, 120, 41, 5, 2); R(glow, 131, 41, 5, 2); ell(128, 66, 5, 5, rim); ell(128, 66, 2, 2, '#ffffff'); ell(185, 10, 4, 4, '#ff8a3a'); poly([[118, 94], [138, 94], [154, 118], [102, 118]], shade(sil, 0.22)); }
  }
  mainX.drawImage(Lc, 48, 16);
  // ---- 콜로세움 (한 픽셀씩 쌓아 올린 정면) ----
  const st = sp ? ['#f2d8a0', '#d4b078', '#a8844e', '#6e5230', '#2a1a12'] : ['#f0b880', '#c8885a', '#9a6040', '#5e3422', '#200a08'];
  const top = xx => xx < 50 ? 102 + (50 - xx) * 1.3 : xx > 206 ? 102 + (xx - 206) * 1.3 : xx > 168 ? 102 + Math.min(16, (xx - 168) * 0.8) + ((xx * 7) % 3) : 102;
  for (let xx = 32; xx <= 224; xx++) {
    const t0 = Math.round(top(xx)); const edge = Math.min(xx - 32, 224 - xx);
    for (let y = t0; y < 166; y++) {
      let col = st[1];
      const tiers = [[102, 118, 'attic'], [118, 134, 'arch'], [134, 150, 'arch'], [150, 166, 'arch']];
      for (const [a, b, kind] of tiers) if (y >= a && y < b) {
        const u = ((xx - 34) % 14 + 14) % 14, ly = y - a;
        if (ly === 0) col = st[0]; else if (ly === 1 || ly === b - a - 1) col = st[2];
        else if (kind === 'attic') { col = st[1]; if (u >= 5 && u <= 8 && ly >= 6 && ly <= 10 && ((xx - 34) / 14 | 0) % 2 === 0) col = st[4]; }
        else {
          const inArch = u >= 3 && u <= 10 && ly >= 4 && (ly >= 7 || ((u - 6.5) ** 2 + (ly - 7) ** 2 <= 13));
          if (inArch) col = (y < 124 && xx > 170) ? sky[6] : (ly < 6 ? st[3] : st[4]);
          else if (u <= 1) col = st[0]; else if (u >= 11) col = st[2]; else col = st[1];
        }
      }
      if (y === t0) col = st[0];
      if (edge < 18 && col !== st[4] && col !== sky[6] && ((xx + y) % 2 || edge < 9)) col = shade(col, -0.18);
      px(col, xx, y);
    }
  }
  // 땅과 길
  const gr = sp ? ['#1a3a2a', '#24503a', '#2e6448'] : ['#2a120c', '#3a1a12', '#4a2418'];
  R(gr[0], 0, 164, W, 28); for (let y = 164; y < 192; y += 2) for (let xx = (y / 2) % 2; xx < W; xx += 6) px(gr[1], xx, y);
  poly([[112, 166], [144, 166], [170, 192], [86, 192]], sp ? '#c8a878' : '#8a5a3a'); for (let y = 168; y < 192; y += 4) R(sp ? '#a88858' : '#6a4028', 128 - (y - 150) * 0.85, y, (y - 150) * 1.7, 1);
  // 사이프러스
  const cy = sp ? ['#0e2a1e', '#1e4a34', '#3a7a50'] : ['#1a0a06', '#2e140c', '#5a2a18'];
  for (const [bx, h] of [[12, 74], [30, 58], [226, 62], [244, 80]]) { poly([[bx, 168 - h], [bx + 8, 168 - h * 0.55], [bx + 9, 160], [bx + 5, 170], [bx - 5, 170], [bx - 9, 160], [bx - 8, 168 - h * 0.55]], cy[0]); poly([[bx, 168 - h + 4], [bx + 3, 168 - h * 0.6], [bx + 2, 158], [bx - 1, 158]], cy[1]); R(cy[2], bx - 3, 168 - h * 0.7, 1, h * 0.4); }
  // 아래쪽 글씨 영역 어둡게
  for (let y = 140; y < 192; y++) { x.globalAlpha = Math.min(0.55, (y - 140) / 70); R('#000000', 0, y, W, 1); }
  x.globalAlpha = 1;
  TitleArtCache[v] = c; return c;
}
function logoText(s, cx, y, size, fill, light, dark) {
  setFont(size); const w = ctx.measureText(s).width; const X = Math.round(cx - w / 2); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = dark; for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 3; dy++) if (Math.abs(dx) + Math.abs(dy) <= 3) ctx.fillText(s, X + dx, y + dy);
  ctx.fillStyle = fill; ctx.fillText(s, X, y);
  ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, fontFor(size)[1] * 0.45); ctx.clip(); ctx.fillStyle = light; ctx.fillText(s, X, y); ctx.restore();
}
class Title {
  constructor() { this.v = 'spear'; this.t = 0; }
  update(dt, inp) {
    this.t += dt; if (!inp || this.locked) return;
    if (Input.p('left') || Input.p('right') || Input.p('up') || Input.p('down')) { this.v = this.v === 'spear' ? 'mace' : 'spear'; THEME = THEMES[this.v]; Sfx.play('sel'); }
    if (Input.p('a')) { Sfx.unlock(); Sfx.play('ok'); this.locked = true; runScript(() => startFromTitle(this.v).finally(() => { this.locked = false; })); }
  }
  draw() {
    const sp = this.v === 'spear', T = THEMES[this.v], t = this.t;
    ctx.drawImage(titleArt(this.v), 0, 0);
    // 흐르는 구름
    const cl = sp ? '#c8dcf8' : '#f8a070';
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i++) { const cx = ((i * 71 + t * 0.006 * (i % 2 + 1)) % 320) - 40, cy = 58 + i * 9; pell(cx, cy, 16, 3, cl); pell(cx + 9, cy - 2, 9, 3, cl); pell(cx - 8, cy - 1, 7, 2, cl); }
    ctx.globalAlpha = 1;
    // 빛나는 눈·창끝/철퇴
    const tw = (Math.sin(t / 220) + 1) / 2;
    ctx.globalAlpha = 0.35 + tw * 0.5;
    if (sp) { pell(200, 26, 3, 6, '#ffffff'); rect(199, 0, 3, 112, 'rgba(200,251,255,0.25)'); pell(176, 83, 3, 4, '#ffffff'); }
    else { pell(233, 26, 6, 6, '#ffe08a'); pell(176, 82, 3, 3, '#ffffff'); }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 10; i++) { const a = t / 900 + i * 0.63; const sx = (sp ? 200 : 233) + Math.cos(a) * (14 + i), sy = (sp ? 30 : 28) + Math.sin(a * 1.3) * (10 + i); if ((t / 120 + i) % 3 < 1.6) { rect(Math.round(sx), Math.round(sy), 1, 1, '#ffffff'); } }
    if (!sp) for (let i = 0; i < 14; i++) { const ex = 40 + ((i * 37) % 60), ey = 90 - ((t * 0.02 + i * 23) % 70); rect(Math.round(ex), Math.round(ey), 1, 1, i % 2 ? '#ff8a3a' : '#ffd23a'); }
    // 로고
    txt('포켓몬스터', 66, 10, '#ffffff', 10, 'center', '#202040');
    logoText(T.name, 66, 23, 22, T.accent, shade(T.accent, 0.45), sp ? '#0a1838' : '#3a0a06');
    rect(36, 50, 60, 11, sp ? '#13306b' : '#5c1410'); rect(36, 50, 60, 1, T.accent); rect(36, 60, 60, 1, T.accent);
    txt(sp ? 'SPEAR' : 'MACE', 66, 51, '#ffffff', 9, 'center', null);
    // 안내
    txt('◀ ' + (sp ? '스피어 · 창의 전설' : '메이스 · 철퇴의 전설') + ' ▶', 128, 158, '#ffffff', 9, 'center', '#000000');
    if ((t / 500 | 0) % 2) txt(isTouch ? 'A 버튼을 눌러 시작' : 'Z 또는 Enter를 눌러 시작', 128, 171, T.accent, 9, 'center', '#000000');
    txt(isTouch ? '결정 A · 취소 B · 달리기 X · 메뉴 C' : '이동 방향키 · 결정 Z · 취소/달리기 X · 메뉴 C', 128, 184, 'rgba(255,255,255,0.8)', 7, 'center', null);
    txt('팬 메이드', 252, 2, 'rgba(255,255,255,0.55)', 7, 'right', null);
  }
}
// 테스트용: 배지 8개 + 준결승 승리, 콜로세움 입구에서 시작 (안에 들어가면 회장 → 다이노미니)
function makeBossTestSave(v, n) {
  const prevG = G; G = newState(v);
  const g = G; g.slot = n; g.name = '테스터'; g.money = 50000; g.badges = 8; g.time = 20 * 3600000;
  Object.assign(g.flags, { starter: 'basilling', band: 1, tutorial: 1, rival2: 1, rival3: 1, cup_semi: 1 });
  for (const id in GYMS) g.flags['gym_' + id] = 1;
  for (const t of TOWNS) g.visited[t] = 1;
  g.party = [['basilisk', 60, true], ['galvano', 58], ['charizard_v', 59, true], ['gladiatore', 58, true], [verSp('luparoma'), 58], ['gelatone', 58]].map(([sp, lv, mini]) => makeMon(sp, lv, { mini: !!mini, shiny: false }));
  g.bag = { hyperpotion: 10, maxpotion: 5, revive: 5, fullheal: 5, ether: 3, ultraball: 20, pokeball: 10, rarecandy: 3 };
  for (const id of DEX.slice(0, 80)) g.seen[id] = 1;
  for (const m of g.party) g.caught[m.sp] = g.seen[m.sp] = 1;
  g.map = 'roma'; g.x = 14; g.y = 20; g.dir = 'up'; g.lastCenter = { map: 'roma', x: 5, y: 6 };
  G = prevG; return g;
}
// 슬롯 선택 화면
class SlotScreen {
  constructor(v) { this.v = v; this.i = 0; this.refresh(); }
  refresh() { migrateSaves(this.v); this.data = []; for (let n = 1; n <= SLOTS; n++) this.data.push(loadGame(this.v, n)); }
  update() {
    const o = this.i;
    if (Input.r('up')) this.i = (this.i + SLOTS - 1) % SLOTS; if (Input.r('down')) this.i = (this.i + 1) % SLOTS;
    if (o !== this.i) Sfx.play('sel');
    if (Input.p('a')) { Sfx.play('ok'); UI.close(this, this.i + 1); }
    if (Input.p('b')) { Sfx.play('sel'); UI.close(this, -1); }
  }
  draw() {
    bgPanel(THEME.bg2, THEME.bg1);
    txt('모험의 기록 · ' + THEMES[this.v].name, 128, 6, '#ffffff', 10, 'center', '#000000');
    for (let k = 0; k < SLOTS; k++) {
      const d = this.data[k], y = 22 + k * 32, sel = k === this.i;
      box(8, y, 240, 30); if (sel) { rect(12, y + 4, 2, 22, THEME.accent); cursor(16, y + 11); }
      txt(String(k + 1), 26, y + 9, THEME.main, 11);
      if (!d) { txt('— 비어 있음 · 새 게임 —', 136, y + 10, '#a0a0a8', 9, 'center'); continue; }
      const lead = d.party && d.party[0];
      if (lead && SPECIES[lead.sp]) ctx.drawImage(buildSprite(lead.sp, { shiny: lead.shiny }), 38, y - 2, 32, 32);
      txt(d.name || '???', 74, y + 4, '#404048', 10);
      txt((MAPS[d.map] ? MAPS[d.map].name : ''), 74, y + 17, '#707078', 7);
      const hrs = Math.floor((d.time || 0) / 3600000), mins = Math.floor((d.time || 0) / 60000) % 60;
      txt('배지 ' + Math.min(8, d.badges || 0) + (d.flags && d.flags.champion ? ' ★' : ''), 236, y + 4, '#404048', 9, 'right');
      txt('도감 ' + Object.keys(d.caught || {}).length + ' · ' + hrs + ':' + String(mins).padStart(2, '0'), 236, y + 17, '#707078', 7, 'right');
    }
    txt('A: 선택 · B: 돌아가기', 128, 184, 'rgba(255,255,255,0.8)', 7, 'center', null);
  }
}
async function startFromTitle(v) {
  THEME = THEMES[v];
  while (true) {
    const scr = new SlotScreen(v);
    const n = await UI.push(scr);
    if (n < 0) return;
    let mode = 'new';
    if (!hasSave(v, n)) {
      const keep = { update() { }, draw() { scr.draw(); } }; UI.stack.push(keep);
      const r = await menu(['새 게임', '테스트: 보스전 직전', '취소'], { x: 140, y: 30 + (n - 1) * 32 });
      UI.close(keep);
      if (r === 1) { lsSet(SAVE_KEY(v, n), JSON.stringify(makeBossTestSave(v, n))); Sfx.play('catch'); await say(n + '번 슬롯에 보스전 직전 테스트 데이터를 만들었다! 슬롯을 골라 이어서 하면 된다.'); continue; }
      if (r !== 0) continue;
    }
    if (hasSave(v, n)) {
      const keep = { update() { }, draw() { scr.draw(); } }; UI.stack.push(keep);
      const r = await menu(['이어서 하기', '이 슬롯에 새 게임', '슬롯 지우기', '취소'], { x: 150, y: 30 + (n - 1) * 32 });
      if (r === 0) mode = 'load';
      else if (r === 1) { if (!(await ask(n + '번 슬롯의 기록을 지우고 새 게임을 시작할까요?'))) { UI.close(keep); continue; } }
      else if (r === 2) { if (await ask(n + '번 슬롯의 기록을 정말 지울까요?')) { lsDel(SAVE_KEY(v, n)); Sfx.play('no'); } UI.close(keep); continue; }
      else { UI.close(keep); continue; }
      UI.close(keep);
    }
    if (mode === 'load') {
      G = loadGame(v, n); G.slot = n; G.opt = G.opt || { shift: true };
      G.party.concat(G.box).forEach(stripRecoil);
      UID = 1 + Math.max(0, ...G.party.concat(G.box).map(m => m.uid || 0));
      await fadeOut(300); Game.scene = new Overworld(); loadMap(G.map, G.x, G.y, G.dir); await fadeIn(300);
      return;
    }
    G = newState(v); G.slot = n;
    await fadeOut(300); Game.scene = new IntroScene(); await fadeIn(300);
    await introScript();
    return;
  }
}

// ===== 인트로 =====
class IntroScene {
  constructor() { this.t = 0; this.show = 'prof'; }
  update(dt) { this.t += dt; }
  draw() {
    bgPanel(THEME.bg2, THEME.bg1);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.ellipse(128, 128, 60, 12, 0, 0, 7); ctx.fill();
    if (this.show === 'prof') ctx.drawImage(trainerBig('prof'), 104, 58, 48, 60);
    if (this.show === 'mon') ctx.drawImage(buildSprite('dinomini'), 96, 40, 64, 64);
    if (this.show === 'legend') ctx.drawImage(buildSprite(G.version === 'spear' ? 'lancea' : 'majesta'), 80, 24, 96, 96);
    if (this.show === 'player') ctx.drawImage(trainerBig('player'), 104, 58, 48, 60);
  }
}
async function introScript() {
  const sc = Game.scene;
  await sayAll(['안녕! 포켓몬스터의 세계에 온 걸 환영해!', '나는 베아트리체. 이 비탈리아 지방에서 포켓몬의 "다이미니" 현상을 연구하는 박사란다.']);
  sc.show = 'mon';
  await sayAll(['다이미니란, 포켓몬이 작게 응축되면서 숨겨진 힘을 폭발시키는 신비한 현상이야.', '작아진 포켓몬은 스피드와 공격, 특수공격이 1.5배가 된단다. 특별한 포켓몬은 "다이미니미"라는 고유한 모습이 되기도 하지.']);
  sc.show = 'legend';
  await sayAll([G.version === 'spear' ? '먼 옛날, 하늘을 꿰뚫는 창을 든 전설의 포켓몬이 이 땅을 지켰다고 해.' : '먼 옛날, 대지를 가르는 철퇴를 든 전설의 포켓몬이 이 땅을 지켰다고 해.', '그리고 지금, 콜로세움 리그의 챔피언 컵이 다시 열리려 하고 있어.']);
  sc.show = 'player';
  await say('그럼 너에 대해 알려 줄래? 이름이 뭐니?');
  const presets = ['직접 입력', '레오', '마르코', '소피아', '루치아'];
  const r = await menu(presets, { x: 160, y: 30, cancel: false });
  if (r === 0) G.name = await askName('');
  else G.name = presets[r];
  await sayAll([G.name + '! 멋진 이름이야.', '네 앞에는 포켓몬과 함께하는 꿈과 모험의 비탈리아가 기다리고 있어!', '자, 출발하자!']);
  await fadeOut(500);
  Game.scene = new Overworld(); loadMap('portino', 4, 6, 'down');
  await fadeIn(500);
  await openingScript();
}
async function openingScript() {
  const ow = Game.scene;
  await say('엄마: ' + G.name + ', 베아트리체 박사님이 연구소에서 기다리고 계셔! 로렌초도 벌써 갔단다.');
  const rival = ow.spawnNpc({ id: 'rival_tmp', x: 9, y: 1, look: 'rival', dir: 'down' });
  await walkNpc(rival, 'down', 5); await walkNpc(rival, 'left', 4); rival.dir = 'left'; G.dir = 'right';
  await sayAll(['로렌초: 야, ' + G.name + '! 늦었잖아!', '로렌초: 오늘은 박사님이 우리한테 포켓몬을 주시는 날이라고! 연구소로 빨리 와!', '로렌초: 나는 언젠가 콜로세움에서 챔피언 율리아를 쓰러뜨릴 거야. 너도 같이 가자!']);
  await walkNpc(rival, 'right', 4); await walkNpc(rival, 'down', 6); ow.removeNpc('rival_tmp');
  await say('(연구소는 마을 남동쪽에 있다.)');
}

// ===== 스타팅 선택 =====
class StarterPick {
  constructor() { this.i = 0; this.ids = ['basilling', 'mokapin', 'sepino']; this.t = 0; }
  update(dt) { this.t += dt; const o = this.i; if (Input.r('left')) this.i = (this.i + 2) % 3; if (Input.r('right')) this.i = (this.i + 1) % 3; if (o !== this.i) Sfx.play('sel'); if (Input.p('a')) { Sfx.play('ok'); UI.close(this, this.i); } }
  draw() {
    bgPanel('#f6f2ea', '#d8cfc0');
    txt('함께 여행할 포켓몬을 골라 주세요', 128, 8, '#333', 9, 'center');
    this.ids.forEach((id, k) => {
      const x = 14 + k * 80, sel = k === this.i; const sp = SPECIES[id];
      rect(x, 26, 68, 100, sel ? THEME.accent : '#e8e2d6'); rect(x + 2, 28, 64, 96, '#fffdf8');
      ctx.drawImage(buildSprite(id), x + 2, 30 + (sel ? Math.sin(this.t / 150) * 2 : 0), 64, 64);
      txt(sp.name, x + 34, 98, '#222', 9, 'center'); typeTag(sp.types[0], x + 17, 111);
    });
    const sp = SPECIES[this.ids[this.i]]; box(2, 134, 252, 56); wrapText(sp.dex, 230, 8).slice(0, 3).forEach((l, k) => txt(l, 12, 142 + k * 13, '#222', 8));
  }
}
async function labScript() {
  if (!G.flags.starter) {
    await sayAll(['베아트리체 박사: 어서 오렴, ' + G.name + '!', '박사: 이 비탈리아 지방에서만 볼 수 있는 세 마리의 포켓몬이야. 마음에 드는 아이를 골라 보렴!']);
    let k;
    while (true) { k = await UI.push(new StarterPick()); const sp = SPECIES[['basilling', 'mokapin', 'sepino'][k]]; if (await ask(TYPES[sp.types[0]].n + ' 타입 포켓몬 ' + sp.name + '! 이 포켓몬으로 할래?')) break; }
    const id = ['basilling', 'mokapin', 'sepino'][k];
    const m = makeMon(id, 5, { shiny: false }); G.party.push(m); G.seen[id] = G.caught[id] = 1; G.flags.starter = id;
    Sfx.play('catch'); await say(josa(G.name, '은', '는') + ' ' + ul(SPECIES[id].name) + ' 받았다!');
    const rid = RIVAL_PICK[id]; G.seen[rid] = 1;
    await sayAll(['로렌초: 그럼 나는 이 ' + SPECIES[rid].name + '! 상성은 내가 유리하다고!', '로렌초: 좋아, 그럼 바로 첫 배틀이다!']);
    const res = await trainerBattle('rival1', { noLose: true });
    await sayAll(res === 'win' ? ['로렌초: 으아, 첫 배틀부터 지다니! 다음엔 안 질 거야!'] : ['로렌초: 하하, 내가 이겼다! 그래도 좋은 승부였어!']);
    healParty();
    await sayAll(['박사: 둘 다 훌륭했어! 포켓몬은 박사님이 회복시켜 줄게.', '박사: 이건 포켓몬 도감이야. 비탈리아에 사는 100종이 넘는 포켓몬을 기록해 보렴!', '박사: 그리고 몬스터볼 5개도 받아 두렴.']);
    G.bag.pokeball = (G.bag.pokeball || 0) + 5; Sfx.play('ok');
    await sayAll([josa(G.name, '은', '는') + ' 포켓몬 도감과 몬스터볼 5개를 받았다!', '박사: 북쪽 1번 도로를 지나면 운하의 도시 베네토 시티야. 거기서 챔피언 컵을 향한 체육관 챌린지가 시작된단다!', '박사: 아, 그리고 X 버튼을 누른 채 이동하면 달릴 수 있어. C 버튼으로 메뉴를 열 수 있단다!']);
    saveGame();
    return;
  }
  const c = Object.keys(G.caught).length;
  await say('베아트리체 박사: 도감은 잘 채우고 있니? 지금까지 ' + c + '종을 잡았구나!');
  if (G.flags.champion && !G.flags.soup) { G.flags.soup = 1; G.bag.minisoup = (G.bag.minisoup || 0) + 3; Sfx.play('catch'); await sayAll(['박사: 챔피언이 되었다며! 축하 선물로 이걸 줄게.', josa(G.name, '은', '는') + ' 미니미수프 3개를 받았다!', '박사: 특별한 포켓몬에게 먹이면 다이미니미할 수 있게 된단다. 바질리스크, 에스프레시모, 세피아로네도 말이지!']); }
  else if (c >= 60) await say('박사: 대단해! 이대로라면 도감 완성도 꿈이 아니야!');
}

// ===== 오버월드 =====
let RT = null; // 현재 지도 런타임
function loadMap(id, x, y, dir) {
  const m = MAPS[id]; G.map = id; G.x = x; G.y = y; if (dir) G.dir = dir;
  MapState.gymColor = m.gymColor || '#c8c0b0';
  const rows = m.rows; const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const tiles = rows.map(r => r.padEnd(w, r[r.length - 1]).split(''));
  const solid = tiles.map(r => r.map(c => SOLID.has(c)));
  const door = {};
  for (const b of m.b || []) {
    const B = BUILD[b[0]];
    for (let yy = b[2]; yy < b[2] + B.h; yy++) for (let xx = b[1]; xx < b[1] + B.w; xx++) if (solid[yy] && solid[yy][xx] !== undefined) solid[yy][xx] = true;
    if (B.door) door[(b[1] + B.door[0]) + ',' + (b[2] + B.door[1])] = b[3] || {};
  }
  const warps = {}; for (const wp of m.warps || []) warps[wp.x + ',' + wp.y] = wp;
  const npcs = (m.npcs || []).map(n => ({ ...n, ox: 0, oy: 0, frame: 0 }));
  RT = { id, m, w, h, tiles, solid, door, warps, npcs, t: 0 };
  if (TOWNS.includes(id)) G.visited[id] = 1;
  if (Game.scene instanceof Overworld) { Game.scene.px = x * 16; Game.scene.py = y * 16; Game.scene.popup = m.name !== Game.scene.lastName ? 2200 : 0; Game.scene.lastName = m.name; }
  if (m.onEnter && SCRIPTS[m.onEnter]) runScript(SCRIPTS[m.onEnter]);
}
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function npcVisible(n) { if (n.cond && !n.cond()) return false; if (n.item && G.flags['it_' + G.map + n.id]) return false; if (n.hidden) return false; return true; }
function npcAt(x, y) { return RT.npcs.find(n => npcVisible(n) && n.x === x && n.y === y); }
function blocked(x, y) { if (x < 0 || y < 0 || x >= RT.w || y >= RT.h) return true; if (RT.solid[y][x]) return true; if (npcAt(x, y)) return true; return false; }
async function walkNpc(n, dir, steps) { n.dir = dir; const [dx, dy] = DIRS[dir]; for (let s = 0; s < steps; s++) { for (let i = 1; i <= 8; i++) { n.ox = dx * i * 2; n.oy = dy * i * 2; n.frame = i < 4 ? 1 : 3; await wait(16); } n.x += dx; n.y += dy; n.ox = n.oy = 0; n.frame = 0; } }
async function walkPlayer(dir, steps) { const ow = Game.scene; G.dir = dir; const [dx, dy] = DIRS[dir]; for (let s = 0; s < steps; s++) { for (let i = 1; i <= 8; i++) { ow.px = G.x * 16 + dx * i * 2; ow.py = G.y * 16 + dy * i * 2; ow.frame = i < 4 ? 1 : 3; await wait(16); } G.x += dx; G.y += dy; ow.px = G.x * 16; ow.py = G.y * 16; ow.frame = 0; } }

class Overworld {
  constructor() { this.px = G.x * 16; this.py = G.y * 16; this.moving = null; this.frame = 0; this.t = 0; this.turnT = 0; this.popup = 0; this.lastName = ''; this.stepAlt = 0; }
  spawnNpc(n) { const o = { ox: 0, oy: 0, frame: 0, ...n }; RT.npcs.push(o); return o; }
  removeNpc(id) { RT.npcs = RT.npcs.filter(n => n.id !== id); }
  update(dt, inp) {
    this.t += dt; RT.t += dt; if (this.popup > 0) this.popup -= dt;
    // 배회 NPC
    for (const n of RT.npcs) if (n.wander && !n.walking && npcVisible(n) && !Game.busy) {
      n.wt = (n.wt || 0) + dt;
      if (n.wt > (n.wander.every || 700)) {
        n.wt = 0; const d = pick(['up', 'down', 'left', 'right']); const [dx, dy] = DIRS[d]; const nx = n.x + dx, ny = n.y + dy;
        const [x0, y0, x1, y1] = n.wander.box;
        if (nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1 && !blocked(nx, ny) && !(nx === G.x && ny === G.y)) { n.walking = true; walkNpc(n, d, 1).then(() => n.walking = false); }
      }
    }
    if (this.moving) {
      const mv = this.moving; mv.t += dt; const f = Math.min(1, mv.t / mv.dur);
      this.px = (mv.fx + (mv.tx - mv.fx) * f) * 16; this.py = (mv.fy + (mv.ty - mv.fy) * f) * 16;
      this.frame = f < 0.5 ? (this.stepAlt ? 1 : 3) : 0;
      if (f >= 1) { this.moving = null; G.x = mv.tx; G.y = mv.ty; this.frame = 0; this.stepAlt ^= 1; this.afterStep(); }
      return;
    }
    if (!inp || Game.busy) return;
    if (Input.p('menu')) { Sfx.play('ok'); runScript(mainMenu); return; }
    if (Input.p('a')) { this.interact(); return; }
    let d = null; for (const k of ['up', 'down', 'left', 'right']) if (Input.h(k)) d = k;
    if (!d) { this.turnT = 0; return; }
    if (d !== G.dir && Input.p(d)) { G.dir = d; this.turnT = 90; return; }
    G.dir = d;
    if (this.turnT > 0) { this.turnT -= dt; if (!Input.h(d)) return; if (this.turnT > 0) return; }
    const [dx, dy] = DIRS[d]; const nx = G.x + dx, ny = G.y + dy;
    const dk = nx + ',' + ny;
    if (RT.door[dk] && d === 'up') { runScript(() => doorAction(RT.door[dk], nx, ny)); return; }
    if (blocked(nx, ny)) { if (!this.bumpT || this.t - this.bumpT > 300) { Sfx.play('bump'); this.bumpT = this.t; } return; }
    const run = Input.h('b') || Input.h('run');
    this.moving = { fx: G.x, fy: G.y, tx: nx, ty: ny, t: 0, dur: run ? 110 : 200 };
  }
  afterStep() {
    const k = G.x + ',' + G.y; const wp = RT.warps[k];
    if (wp) { runScript(() => doWarp(wp)); return; }
    if (this.checkTrainers()) return;
    const tile = RT.tiles[G.y][G.x];
    if (tile === ',' && RT.m.enc && chance(G.flags.calm ? 0 : 0.1)) runScript(() => wildBattle());
  }
  checkTrainers() {
    for (const n of RT.npcs) {
      if (!n.trainer || G.flags['tr_' + n.trainer] || !npcVisible(n)) continue;
      const [dx, dy] = DIRS[n.dir]; let x = n.x, y = n.y;
      for (let s = 1; s <= (n.sight || 3); s++) {
        x += dx; y += dy;
        if (x === G.x && y === G.y) { runScript(() => trainerSpotted(n, s)); return true; }
        if (x < 0 || y < 0 || x >= RT.w || y >= RT.h || RT.solid[y][x] || npcAt(x, y)) break;
      }
    }
    return false;
  }
  interact() {
    const [dx, dy] = DIRS[G.dir]; const fx = G.x + dx, fy = G.y + dy;
    const n = npcAt(fx, fy);
    if (n) { runScript(() => talkTo(n)); return; }
    const dk = fx + ',' + fy; if (RT.door[dk]) { runScript(() => doorAction(RT.door[dk], fx, fy)); return; }
    if (fx < 0 || fy < 0 || fx >= RT.w || fy >= RT.h) return;
    const t = RT.tiles[fy][fx];
    if (t === 'S') { const s = RT.m.signs && RT.m.signs[fx + ',' + fy]; runScript(() => say(s || '표지판이 낡아서 읽을 수 없다.')); return; }
    if (t === 'O') { runScript(() => SCRIPTS.shakeOlive(fx, fy)); return; }
    if (t === 'R') { runScript(() => raidDen(fx, fy)); return; }
    if (t === 'A') { runScript(() => SCRIPTS.altar(fx, fy)); return; }
    if (t === 'F') { runScript(() => say('맑은 물이 솟아오르고 있다. 바닥에 동전이 반짝인다.')); return; }
    if (t === 'u') { runScript(() => say('위대한 트레이너의 동상이다. "포켓몬과 함께라면 작아져도 강해질 수 있다."')); return; }
    if (G.map === 'route3' && !RT.solid[fy][fx]) { runScript(() => SCRIPTS.sniff(fx, fy)); return; }
  }
  draw() {
    const mw = RT.w * 16, mh = RT.h * 16;
    let cx = this.px + 8 - W / 2, cy = this.py + 8 - 144 / 2 - 8;
    cx = mw <= W ? (mw - W) / 2 : clamp(cx, 0, mw - W); cy = mh <= H ? (mh - H) / 2 : clamp(cy, 0, mh - H);
    cx = Math.round(cx); cy = Math.round(cy);
    const theme = RT.m.theme, fr = Math.floor(RT.t / 500) % 2;
    const x0 = Math.floor(cx / 16), y0 = Math.floor(cy / 16);
    for (let y = y0; y <= y0 + 13; y++) for (let x = x0; x <= x0 + 17; x++) {
      if (y < 0 || x < 0 || y >= RT.h || x >= RT.w) continue;
      const c = RT.tiles[y][x];
      ctx.drawImage(tileImg(c, theme, (x * 7 + y * 13) % 4, (c === '~' || c === 'b' || c === 'L' || c === 'F') ? fr : 0), x * 16 - cx, y * 16 - cy);
      if (c === 'R' && denActive(x, y)) { const a = 0.5 + 0.3 * Math.sin(RT.t / 200); ctx.globalAlpha = a; const gr = ctx.createLinearGradient(0, y * 16 - cy - 40, 0, y * 16 - cy + 10); gr.addColorStop(0, 'rgba(255,120,220,0)'); gr.addColorStop(1, '#ff7ae0'); ctx.fillStyle = gr; ctx.fillRect(x * 16 - cx + 5, y * 16 - cy - 40, 6, 50); ctx.globalAlpha = 1; }
      if (c === ',' && x === G.x && y === G.y && !this.moving) { }
    }
    for (const b of RT.m.b || []) ctx.drawImage(buildingImg(b[0], b[3] || {}), b[1] * 16 - cx, b[2] * 16 - cy);
    // 캐릭터 + 나무 정렬 (나무는 윗칸을 덮어 깊이감을 준다)
    const ents = RT.npcs.filter(npcVisible).map(n => ({ y: n.y * 16 + n.oy, n })); ents.push({ y: this.py, p: true });
    for (let y = Math.max(0, y0); y <= Math.min(RT.h - 1, y0 + 13); y++) for (let x = Math.max(0, x0); x <= Math.min(RT.w - 1, x0 + 17); x++) { const ch = RT.tiles[y][x]; if (OBJ_TILES.has(ch)) ents.push({ y: y * 16 + 0.5, obj: ch, x, ty: y }); }
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) {
      if (e.obj) { ctx.drawImage(objImg(e.obj, theme), e.x * 16 - cx, e.ty * 16 - cy - 12); continue; }
      if (e.p) { ctx.drawImage(charImg('player', G.dir, this.frame), Math.round(this.px - cx), Math.round(this.py - cy - 4)); const t = RT.tiles[G.y][G.x]; if (t === ',' && !this.moving && theme !== 'tomato') ctx.drawImage(tileImg(',', theme, 0), 0, 10, 16, 6, Math.round(this.px - cx), Math.round(this.py - cy) + 10, 16, 6); continue; }
      const n = e.n, X = Math.round(n.x * 16 + n.ox - cx), Y = Math.round(n.y * 16 + n.oy - cy);
      if (n.item) { ctx.fillStyle = '#20202a'; ctx.beginPath(); ctx.arc(X + 8, Y + 9, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#e83a3a'; ctx.beginPath(); ctx.arc(X + 8, Y + 9, 4, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#f6f6f6'; ctx.beginPath(); ctx.arc(X + 8, Y + 9, 4, 0, Math.PI); ctx.fill(); rect(X + 4, Y + 8.6, 8, 0.8, '#20202a'); continue; }
      if (n.mon) { const bob = Math.sin(RT.t / 250 + n.x) * 1.5; const s = n.big ? 64 : 32; ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(X + 8, Y + 15, s / 3, 2.5, 0, 0, 7); ctx.fill(); ctx.drawImage(buildSprite(n.mon), X + 8 - s / 2, Y + 16 - s + bob, s, s); continue; }
      ctx.drawImage(charImg(n.look, n.dir, n.frame, n.over), X, Y - 4);
      if (n.bubble) { rect(X + 4, Y - 16, 9, 11, '#fff'); rect(X + 4, Y - 16, 9, 1, '#222'); txt('!', X + 8.5, Y - 15, '#e83a3a', 9, 'center', null); }
    }
    // 날씨
    if (RT.weather === 'sun') { ctx.globalAlpha = 0.13; rect(0, 0, W, H, '#ffe070'); ctx.globalAlpha = 1; }
    if (RT.weather === 'rain') { ctx.globalAlpha = 0.18; rect(0, 0, W, H, '#30408a'); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(200,220,255,0.7)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 50; i++) { const x = (i * 37 + RT.t * 0.25) % W, y = (i * 59 + RT.t * 0.35) % H; ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 6); } ctx.stroke(); }
    if (RT.weather === 'cloud') { ctx.globalAlpha = 0.12; rect(0, 0, W, H, '#5a6070'); ctx.globalAlpha = 1; }
    if (theme === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 30; i++) ctx.fillRect((i * 41 + RT.t * 0.02 + Math.sin(RT.t / 700 + i) * 6) % W, (i * 67 + RT.t * 0.04) % H, 1, 1); }
    if (this.popup > 0) { const a = Math.min(1, this.popup / 300); ctx.globalAlpha = a; box(4, 4, 112, 30); txt(RT.m.name, 12, 9, '#222', 9); if (RT.m.region) txt(RT.m.region, 12, 21, '#666', 7); ctx.globalAlpha = 1; }
  }
}

// ===== 이동/문 =====
async function doWarp(wp) {
  if (wp.needStarter && !G.flags.starter) { await say('베아트리체 박사: 잠깐! 포켓몬 없이 풀숲에 들어가면 위험해! 연구소로 오렴!'); await stepBack(); return; }
  if (wp.req && G.badges < wp.req) { await say(wp.msg || '배지가 더 필요하다.'); await stepBack(); return; }
  let to = wp.to, tx = wp.tx, ty = wp.ty, dir = G.dir;
  if (wp.back) { const r = G.gymReturn || { map: to, x: 5, y: 5 }; to = r.map; tx = r.x; ty = r.y; dir = 'down'; }
  Sfx.play('door'); await fadeOut(180); loadMap(to, tx, ty, dir); await fadeIn(180);
}
async function stepBack() { const [dx, dy] = DIRS[G.dir]; const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[G.dir]; await walkPlayer(back, 1); G.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[back]; }
async function doorAction(d, x, y) {
  const kind = d.door || 'say';
  if (kind === 'say') { await say(d.text || '문이 잠겨 있다.'); return; }
  if (kind === 'home') { await say('엄마: 어서 오렴! 푹 쉬고 가렴.'); await fadeOut(250); healParty(); Sfx.play('heal'); await fadeIn(250); G.lastCenter = { map: G.map, x, y: y + 1 }; await say('포켓몬들이 기운을 되찾았다!'); return; }
  if (kind === 'center') { await centerScript(x, y); return; }
  if (kind === 'shop') { await shop(); return; }
  if (kind === 'lab') { await labScript(); return; }
  if (kind.startsWith('gym:')) { const id = kind.slice(4); G.gymReturn = { map: G.map, x, y: y + 1 }; Sfx.play('door'); await fadeOut(200); loadMap('gym_' + id, 6, 10, 'up'); await fadeIn(200); if (!G.flags['gym_' + id]) await say(GYMS[id].name + '에 온 것을 환영한다! 관장 ' + iga(GYMS[id].leader) + ' 안쪽에서 기다리고 있다.'); return; }
  if (kind === 'colosseum') { Sfx.play('door'); await fadeOut(250); loadMap('colosseum_in', 8, 9, 'up'); await fadeIn(250); return; }
}
function healParty() { G.party.forEach(healMon); }
async function centerScript(x, y) {
  G.lastCenter = { map: G.map, x, y: y + 1 };
  await say('어서 오세요! 포켓몬센터입니다.');
  const r = await menu(['포켓몬 회복', 'PC 사용', '그만두기'], { x: 150, y: 40 });
  if (r === 0) { await say('포켓몬을 맡아 드릴게요!'); await fadeOut(200); healParty(); Sfx.play('heal'); await wait(500); await fadeIn(200); await say('포켓몬들이 모두 건강해졌어요! 또 오세요!'); saveGame(); }
  if (r === 1) await usePC();
}

// ===== 대화 =====
async function talkTo(n) {
  const face = { up: 'down', down: 'up', left: 'right', right: 'left' }[G.dir];
  if (!n.mon && !n.item) n.dir = face;
  if (n.item) { const it = n.item, k = n.n || 1; G.flags['it_' + G.map + n.id] = 1; G.bag[it] = (G.bag[it] || 0) + k; Sfx.play('catch'); await say(josa(G.name, '은', '는') + ' ' + (k > 1 ? ITEMS[it].name + ' ' + k + '개를' : ul(ITEMS[it].name)) + ' 손에 넣었다!'); return; }
  if (n.gymLeader) { await gymLeader(n.gymLeader, n); return; }
  if (n.script) { await n.script(n); return; }
  if (n.trainer) {
    if (G.flags['tr_' + n.trainer]) { await say(TRAINERS[n.trainer].lose || '좋은 승부였어!'); return; }
    await trainerSpotted(n, 1, true); return;
  }
  if (n.say) await say(typeof n.say === 'function' ? n.say() : n.say);
}
async function trainerSpotted(n, dist, talked) {
  if (!talked) {
    Sfx.play('alert'); n.bubble = true; await wait(600); n.bubble = false;
    if (dist > 1) await walkNpc(n, n.dir, dist - 1);
    G.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[n.dir];
  }
  const tr = TRAINERS[n.trainer];
  await say(tr.name + ': ' + (tr.intro || '승부다!'));
  const res = await trainerBattle(n.trainer);
  if (res === 'win') G.flags['tr_' + n.trainer] = 1;
}
async function trainerBattle(tid, o = {}) {
  const tr = TRAINERS[tid];
  const team = trainerTeam(tid);
  const foes = team.map(([sp, lv], i) => makeMon(verSp(sp), lv, { shiny: false, mini: (tr.gmaxAce || tr.rival === 4) && i === team.length - 1 }));
  return startBattle({ trainer: tid, foes, canDimini: !!tr.dimini, leader: !!tr.leader, noLose: o.noLose, bg: o.bg });
}

// ===== 배틀 시작/종료 =====
async function startBattle(o) {
  Game.busy++;
  try {
    Sfx.play(o.boss ? 'boss' : 'alert');
    for (let i = 0; i < 2; i++) { await fadeOut(70, '#fff'); await fadeIn(70, '#fff'); }
    await fadeOut(250);
    const prev = Game.scene; const b = new Battle(o); Game.scene = b;
    await fadeIn(200);
    let res; try { res = await b.run(); } catch (e) { console.error('battle error', e); res = 'run'; UI.stack.length = 0; }
    await fadeOut(300);
    Game.scene = prev;
    for (const m of G.party) { if (m.hp > m.st[0]) m.hp = m.st[0]; }
    if (res === 'lose' && !o.noLose) { await whiteOut(); return res; }
    if (res === 'lose' && o.noLose) healParty();
    await fadeIn(250);
    for (const m of b.evolveQ) if (m.hp >= 0 && G.party.includes(m)) { await fadeOut(150); await fadeIn(150); await evolve(m); }
    return res;
  } finally { Game.busy--; if (Fade.target === 1 && !(Game.scene instanceof Battle)) fadeIn(200); }
}
async function whiteOut() {
  const lost = Math.floor(G.money / 4); G.money -= lost;
  healParty(); const c = G.lastCenter || { map: 'portino', x: 4, y: 6 };
  loadMap(c.map, c.x, c.y, 'down'); await fadeIn(400);
  await say(josa(G.name, '은', '는') + ' 눈앞이 캄캄해졌다…'); if (lost) await say(lost + '원을 잃어버렸다…'); await say('가까운 회복 장소로 서둘러 돌아왔다. 포켓몬들이 다시 기운을 되찾았다.');
}
function pickEnc(list) {
  const L = list.filter(([sp]) => !SPECIES[sp].ex || SPECIES[sp].ex === G.version);
  const tot = L.reduce((a, e) => a + e[3], 0); let r = Math.random() * tot;
  for (const e of L) { r -= e[3]; if (r <= 0) return e; } return L[0];
}
async function wildBattle() {
  const e = pickEnc(RT.m.enc); const m = makeMon(e[0], rnd(e[1], e[2]));
  const res = await startBattle({ wild: true, foes: [m] });
  if (G.map === 'route2' && res !== 'lose') { G.flags.wheat = (G.flags.wheat || 0) + 1; if (!G.flags.c_pastarone && G.flags.wheat < 10 && G.flags.wheat % 3 === 0) await say('밀 이삭이 바람도 없이 술렁인다… (' + G.flags.wheat + '/10)'); if (G.flags.wheat === 10 && !G.flags.c_pastarone) { await say('밀밭 한가운데서 황금빛이 일렁인다…!'); SCRIPTS.spawnPasta(); } }
}

// ===== 다이미니 레이드 =====
const RAID_POOL = [
  ['gnocchi', 'gladio', 'charmander_v', 'biscionino', 'gelatino', 'tessera', 'pinocchino'],
  ['gnocchi', 'gladiato', 'charmeleon_v', 'biscionino', 'gelatino', 'ornito', 'pidgeotto_v', 'basilling', 'mokapin', 'sepino'],
  ['gnocchi', 'gladiatore', 'charizard_v', 'biscione', 'gelatone', 'leonardo', 'pidgeot_v', 'lapras_v', 'pestodon', 'mokaccino', 'neropia'],
  ['gnocchi', 'gladiatore', 'charizard_v', 'granbiscione', 'gelatone', 'leonardo', 'lapras_v', 'basilisk', 'espressimo', 'sepiarone', 'luparoma', 'cerbero'],
];
function denKey(x, y) { return 'den_' + G.map + '_' + x + '_' + y; }
function denActive(x, y) { return G.flags[denKey(x, y)] !== G.badges; }
async function raidDen(x, y) {
  if (!G.flags.band) { await say('굴에서 신비한 빛이 새어 나온다… 다이미니 밴드가 있으면 무언가 할 수 있을 것 같다.'); return; }
  if (!denActive(x, y)) { await say('굴은 조용하다. 새로운 배지를 얻으면 다시 빛날지도 모른다.'); return; }
  const tier = Math.min(3, Math.floor(G.badges / 2.5));
  const pool = RAID_POOL[tier].filter(s => !SPECIES[s].ex || SPECIES[s].ex === G.version);
  const sp = pool[Math.floor(seeded(hashStr(denKey(x, y)) + G.badges)() * pool.length)];
  const mini = !!SPECIES[sp].gm && G.badges >= 3 && seeded(hashStr(denKey(x, y)) * 3 + G.badges)() < 0.6;
  await say('굴 속에서 강렬한 빛이 쏟아진다! ' + (mini ? '황금빛으로 빛나는 ' : '') + '다이미니한 포켓몬의 기척이 느껴진다!');
  if (!(await ask('다이미니 레이드에 도전할까요?'))) return;
  const lv = clamp(10 + G.badges * 7, 12, 70);
  const m = makeMon(sp, lv, { mini, shiny: chance(1 / 100) });
  const res = await startBattle({ wild: true, raid: true, foes: [m], canDimini: true });
  if (res !== 'lose') G.flags[denKey(x, y)] = G.badges;
}

// ===== 체육관 =====
async function gymLeader(id, n) {
  const gy = GYMS[id];
  if (G.flags['gym_' + id]) { await say('관장 ' + gy.leader + ': ' + gy.badge + '를 가진 너라면 다음 체육관에서도 잘 해낼 거야!'); return; }
  const need = gy.n - 1; if (G.badges < need) { await say('관장 ' + gy.leader + ': 먼저 다른 체육관의 배지를 모아 오렴!'); return; }
  await say('관장 ' + gy.leader + ' (' + gy.title + '): ' + gy.intro);
  const res = await trainerBattle('leader_' + id);
  if (res !== 'win') return;
  G.flags['gym_' + id] = 1; G.badges++; Sfx.play('catch');
  await say(josa(G.name, '은', '는') + ' 관장 ' + gy.leader + '에게서 ' + ul(gy.badge) + ' 받았다!');
  if (G.badges === 8) await say('관장 ' + gy.leader + ': 여덟 개의 배지가 모였구나! 콜로세움의 챔피언 컵에 출전할 수 있어!');
  else await say('관장 ' + gy.leader + ': 다음 도시로 가는 길이 열렸어. 다이미니 레이드 굴도 다시 빛나고 있을 거야!');
  G.bag.rarecandy = (G.bag.rarecandy || 0) + 1; await say('보너스로 이상한사탕을 받았다!');
  saveGame();
}

// ===== 메인 메뉴 =====
async function mainMenu() {
  while (true) {
    const items = ['포켓몬 도감', '포켓몬', '가방', '트레이너 카드'];
    if (G.flags.band) items.push('곤돌라 택시');
    items.push('리포트 저장', '닫기');
    const r = await menu(items, { x: 172, start: mainMenu.last || 0 }); mainMenu.last = Math.max(0, r);
    const k = items[r];
    if (r < 0 || k === '닫기') return;
    if (k === '포켓몬 도감') await UI.push(new DexScreen());
    if (k === '포켓몬') await openParty({ mode: 'field' });
    if (k === '가방') await openBag(null);
    if (k === '트레이너 카드') await UI.push(new CardScreen());
    if (k === '곤돌라 택시') { if (await taxi()) return; }
    if (k === '리포트 저장') { if (await ask('지금까지의 모험을 리포트에 기록할까요?')) { const ok = saveGame(); Sfx.play(ok ? 'catch' : 'no'); await say(ok ? josa(G.name, '은', '는') + ' ' + (G.slot || 1) + '번 슬롯의 리포트에 확실히 기록했다!' : '저장에 실패했다… (브라우저 저장소를 사용할 수 없음)'); } }
  }
}
async function taxi() {
  if (G.map.startsWith('gym_') || G.map === 'colosseum_in' || G.map === 'shrine') { await say('여기서는 곤돌라 택시를 부를 수 없다.'); return false; }
  const list = TOWNS.filter(t => G.visited[t]);
  const r = await menu(list.map(t => MAPS[t].name).concat(['그만두기']), { x: 130, y: 4 });
  if (r < 0 || r >= list.length) return false;
  const id = list[r], m = MAPS[id]; let x, y;
  const c = (m.b || []).find(b => b[0] === 'center'); if (c) { x = c[1] + 2; y = c[2] + 4; } else { x = 4; y = 6; }
  Sfx.play('door'); await fadeOut(300); loadMap(id, x, y, 'down'); await fadeIn(300);
  await say('곤돌라 택시를 타고 ' + ro(m.name) + ' 이동했다!');
  return true;
}

// ===== 스크립트 =====
function legendLv() { return clamp(20 + G.badges * 5, 25, 60); }
async function legendBattle(sp, gimmick, flag) {
  const m = makeMon(sp, legendLv(), { shiny: false });
  const res = await startBattle({ wild: true, foes: [m], gimmick });
  if (res === 'caught') { G.flags['c_' + sp] = 1; saveGame(); return true; }
  if (res === 'win') await say(josa(SPECIES[sp].name, '은', '는') + ' 쓰러졌지만, 빛에 휩싸여 어딘가로 사라졌다…');
  if (res === 'run') await say(josa(SPECIES[sp].name, '은', '는') + ' 어딘가로 모습을 감췄다…');
  return false;
}
const SCRIPTS = {
  async venetoEnter() {
    if (G.flags.band) return;
    const ow = Game.scene;
    const ch = ow.spawnNpc({ id: 'chairman_tmp', x: 12, y: 8, look: 'chairman', dir: 'down' });
    await walkNpc(ch, 'down', 6); ch.dir = 'down';
    await sayAll(['???: 오오, 자네가 베아트리체 박사가 말하던 신인 트레이너로군!', '아우구스토: 나는 콜로세움 리그의 회장, 아우구스토일세.', '아우구스토: 비탈리아에서는 포켓몬이 작아지며 힘을 응축하는 "다이미니"를 배틀에 쓰지. 체육관과 레이드 굴 같은 특별한 장소에서만 가능하다네.', '아우구스토: 자, 이걸 받게. 리그가 인정하는 챌린저의 증표, 다이미니 밴드일세!']);
    G.flags.band = 1; Sfx.play('mini');
    await sayAll([josa(G.name, '은', '는') + ' 다이미니 밴드를 받았다!', '(체육관 관장, 레이드, 특별한 배틀에서 기술 선택 중 C키(터치: C 버튼)를 누르면 다이미니할 수 있다. 3턴 동안 스피드·공격·특수공격이 1.5배!)', '아우구스토: 곤돌라 택시도 마음껏 이용하게. 한 번 가 본 마을이라면 메뉴에서 바로 갈 수 있지.', '아우구스토: 동쪽 캄파냐 들판에는 다이미니한 포켓몬이 사는 빛나는 굴이 있다네. 그럼, 챔피언 컵에서 보세!']);
    await walkNpc(ch, 'up', 6); ow.removeNpc('chairman_tmp'); saveGame();
  },
  async oliveGrove() {
    if (G.flags.goldTree === undefined || G.flags.goldTree === null) { const ol = []; RT.tiles.forEach((r, y) => r.forEach((c, x) => { if (c === 'O') ol.push(x + ',' + y); })); G.flags.goldTree = pick(ol); }
  },
  async shakeOlive(x, y) {
    await say('올리브나무를 흔들어 보았다…');
    if (!G.flags.c_oleora && !G.bag.goldolive && G.flags.goldTree === x + ',' + y) { Sfx.play('catch'); G.bag.goldolive = 1; await say('반짝! 황금빛으로 빛나는 올리브 열매가 떨어졌다!'); await say(josa(G.name, '은', '는') + ' 황금올리브를 손에 넣었다!'); return; }
    await say(pick(['평범한 올리브 열매가 몇 개 떨어졌다.', '잎사귀만 바스락거린다.', '아무 일도 일어나지 않았다.']));
  },
  async altar(x, y) {
    if (G.map === 'shrine') { await say('고대의 제단이다. 창과 철퇴를 든 두 영웅의 그림이 새겨져 있다.'); return; }
    if (G.flags.c_oleora) { await say('제단에서 은은한 올리브 향이 난다.'); return; }
    if (!G.bag.goldolive) { await say('고대의 제단이다. 무언가를 바치는 자리 같다… "황금의 열매를 바쳐라"'); return; }
    if (!(await ask('황금올리브를 제단에 바칠까요?'))) return;
    delete G.bag.goldolive; G.flags.goldTree = null; SCRIPTS.oliveGrove();
    await say('제단이 황금빛으로 물들었다…! 올리브나무들이 일제히 흔들린다!');
    const ow = Game.scene; const n = ow.spawnNpc({ id: 'oleora', x, y: y - 2, mon: 'oleora' });
    Sfx.play('boss'); await say('올레오라: 오오레에엘―!');
    await legendBattle('oleora', 'oil'); ow.removeNpc('oleora');
  },
  async route2Enter() {
    if (!G.flags.c_parmadon) Game.scene.spawnNpc({ id: 'parmadon', x: 14, y: 4, mon: 'parmadon', big: 26, wander: { every: 420, box: [1, 1, 26, 7] }, script: async (n) => { await say('커다란 치즈 바퀴가 데굴데굴 구르다 멈춰 섰다! 진한 숙성 향이 난다…'); Sfx.play('boss'); await say('파르마돈: 파르르르마―!'); const ok = await legendBattle('parmadon', 'aging'); Game.scene.removeNpc('parmadon'); } });
    if ((G.flags.wheat || 0) >= 10 && !G.flags.c_pastarone) SCRIPTS.spawnPasta();
    if (!G.flags.rival2 && G.flags.starter) {
      G.flags.rival2 = 1; const ow = Game.scene; const r = ow.spawnNpc({ id: 'rival2', x: 13, y: 19, look: 'rival', dir: 'down' });
      await walkNpc(r, 'down', Math.max(0, G.y - 20)); r.dir = 'down';
      await sayAll(['로렌초: 여어, ' + G.name + '! 배지는 몇 개 모았어? 난 벌써 볼로니아 배지도 땄지!', '로렌초: 내 포켓몬이 얼마나 강해졌는지 보여 줄게!']);
      const res = await trainerBattle('rival2', { noLose: true });
      await say(res === 'win' ? '로렌초: 크윽… 너 정말 강해졌구나. 콜로세움에서 결판을 내자!' : '로렌초: 이번엔 내가 이겼다! 더 강해져서 와!');
      await walkNpc(r, 'up', 3); ow.removeNpc('rival2');
    }
  },
  spawnPasta() { if (!RT || G.map !== 'route2' || RT.npcs.some(n => n.id === 'pastarone')) return; Game.scene.spawnNpc({ id: 'pastarone', x: 13, y: 13, mon: 'pastarone', big: 30, script: async () => { await say('밀 이삭이 모여 거대한 형상을 이룬다…!'); Sfx.play('boss'); await say('파스타로네: 알―덴―테―!'); const ok = await legendBattle('pastarone', 'aldente'); Game.scene.removeNpc('pastarone'); if (!ok) G.flags.wheat = 0; } }); },
  async truffleForest() {
    if (G.flags.c_tartufo) return;
    const cand = []; RT.tiles.forEach((r, y) => r.forEach((c, x) => { if ((c === '.' || c === ',') && y > 1 && y < RT.h - 2 && x > 1 && x < RT.w - 2) cand.push([x, y]); }));
    RT.truffle = pick(cand);
  },
  async sniff(x, y) {
    if (G.flags.c_tartufo || !RT.truffle) { await say('흙냄새가 난다.'); return; }
    const d = Math.abs(RT.truffle[0] - x) + Math.abs(RT.truffle[1] - y);
    await say('킁킁… 땅의 냄새를 맡아 보았다.');
    if (d === 0) { Sfx.play('boss'); await say('땅속에서 엄청나게 그윽한 향이 솟구친다! 무언가가 튀어나왔다!'); await say('타르투포: 투우우포…'); const ok = await legendBattle('tartufo', 'aroma'); if (!ok) SCRIPTS.truffleForest(); return; }
    await say(d <= 2 ? '향이 코를 찌른다! 바로 이 근처다!' : d <= 5 ? '향이 꽤 강해졌다…' : d <= 10 ? '희미하게 그윽한 향이 난다.' : '아무 냄새도 느껴지지 않는다.');
  },
  async tomatoCoast() {
    RT.weather = pick(['sun', 'sun', 'cloud', 'rain', 'cloud']);
    await say(RT.weather === 'sun' ? '태양이 쨍쨍 내리쬔다!' : RT.weather === 'rain' ? '비가 내리고 있다.' : '하늘이 흐리다.', { auto: 900 });
    if (RT.weather === 'sun' && !G.flags.c_pomodora) Game.scene.spawnNpc({ id: 'pomodora', x: 14, y: 3, mon: 'pomodora', big: 28, script: async () => { await say('햇볕을 받아 새빨갛게 익은 거대한 열매가 이쪽을 노려본다!'); Sfx.play('boss'); await say('포모도라: 포모오오도로!'); await legendBattle('pomodora', 'sun'); Game.scene.removeNpc('pomodora'); } });
  },
  async route5Enter() {
    if (G.flags.rival3 || !G.flags.starter) return; G.flags.rival3 = 1;
    const ow = Game.scene; const r = ow.spawnNpc({ id: 'rival3', x: 13, y: 9, look: 'rival', dir: 'up' });
    await walkNpc(r, 'up', Math.max(0, 9 - G.y - 1));
    await sayAll(['로렌초: 찾았다, ' + G.name + '! 기울어진 탑 구경하고 있었어?', '로렌초: 요즘 하늘에서 작은 별이 자꾸 떨어진대. 회장님은 신경 쓰지 말라고 하시지만…', '로렌초: 뭐, 일단 배틀이다!']);
    const res = await trainerBattle('rival3', { noLose: true });
    await say(res === 'win' ? '로렌초: 역시 넌 내 최고의 라이벌이야! 로마니아에서 기다릴게!' : '로렌초: 좋았어! 그래도 넌 금방 따라올 거야.');
    await walkNpc(r, 'down', 4); ow.removeNpc('rival3');
  },
  async shrineEnter() {
    const leg = G.version === 'spear' ? 'lancea' : 'majesta';
    if (G.flags['c_' + leg]) return;
    Game.scene.spawnNpc({ id: 'legend', x: 7, y: 5, mon: leg, big: 40, script: async () => {
      await say(iga(SPECIES[leg].name) + ' 조용히 이쪽을 바라보고 있다…');
      await say('함께 싸워 준 그 전설의 포켓몬이다. 너의 힘을 시험하려는 것 같다! (쓰러뜨리거나 잡으면 시험 통과)');
      Sfx.play('boss');
      const m = makeMon(leg, 70, { shiny: false, moves: leg === 'lancea' ? ['spearofsky', 'skyrend', 'closecombat', 'swordsdance'] : ['macequake', 'champsmash', 'ironhead', 'bulkup'] });
      const res = await startBattle({ wild: true, foes: [m], canDimini: true });
      if (res === 'caught') { G.flags['c_' + leg] = 1; Game.scene.removeNpc('legend'); saveGame(); }
      else if (res === 'win') {
        // 쓰러뜨리면 시험 통과: 힘을 인정받아 확정으로 동료가 된다
        const nm = SPECIES[leg].name;
        await sayAll([josa(nm, '은', '는') + ' 천천히 몸을 일으켰다…', josa(nm, '은', '는') + ' ' + G.name + '의 힘을 인정한 것 같다!', '시험을 통과했다! ' + josa(nm, '이', '가') + ' 함께 가고 싶어 한다.']);
        const mon = makeMon(leg, 70, { shiny: false, moves: m.moves.map(x => x.id) }); healMon(mon);
        Sfx.play('catch'); G.caught[leg] = G.seen[leg] = 1;
        await say(josa(nm, '이', '가') + ' 동료가 되었다!');
        await addMonToParty(mon);
        G.flags['c_' + leg] = 1; Game.scene.removeNpc('legend'); saveGame();
      }
      else if (res === 'run') await say(josa(SPECIES[leg].name, '은', '는') + ' 다시 제단 앞으로 돌아갔다. 다시 도전할 수 있을 것 같다.');
    } });
  },
  async colosseumEnter() { await colosseumScript(); },
};
MAPS.veneto.onEnter = 'venetoEnter';
MAPS.route5.onEnter = 'route5Enter';
MAPS.napoli.onEnter = 'napoliEnter';
MAPS.route1.onEnter = 'route1Enter';
// 1번 도로: 포획 튜토리얼 (첫 야생 포켓몬은 라넬라로 고정)
SCRIPTS.route1Enter = async function () {
  if (!G.flags.starter || G.flags.tutorial) return;
  const ow = Game.scene;
  await walkPlayer('up', 2);
  const pr = ow.spawnNpc({ id: 'prof_tut', x: G.x, y: G.y - 6, look: 'prof', dir: 'down' });
  G.dir = 'up'; Sfx.play('alert'); await walkNpc(pr, 'down', 5);
  await sayAll(['베아트리체 박사: ' + G.name + '! 잠깐만, 하나 깜빡했구나!', '박사: 풀숲에서는 야생 포켓몬이 튀어나온단다. 포켓몬을 잡는 방법을 보여 줄게.', '박사: 마침 저기 풀숲이 흔들리네… 쉿!']);
  if ((G.bag.pokeball || 0) < 1) G.bag.pokeball = 5;
  while (!G.flags.tutorial) {
    const m = makeMon('ranella', 3, { shiny: false, moves: ['growl', 'tackle'] });
    const res = await startBattle({ wild: true, foes: [m], tutorial: true, noLose: true });
    if (res === 'caught') { G.flags.tutorial = 1; break; }
    await say(res === 'lose' ? '박사: 괜찮아, 포켓몬은 회복시켜 줄게. 다시 해 보자!' : '박사: 앗, 쓰러뜨려 버렸구나! 체력은 조금만 깎는 게 요령이야. 마침 한 마리 더 있네!');
    healParty(); if ((G.bag.pokeball || 0) < 1) G.bag.pokeball = 5;
  }
  await sayAll(['박사: 훌륭해! 라넬라는 전기 타입이라 베네토 체육관의 물 타입 포켓몬에게 아주 강하단다.', '박사: 포켓몬은 6마리까지 데리고 다닐 수 있어. 여러 타입을 모아 보렴!', '박사: 그럼 힘내라, ' + G.name + '!']);
  ow.removeNpc('prof_tut'); saveGame();
};
// ===== 엔딩 후 이야기: 베수비오 편 =====
Object.assign(SCRIPTS, {
  async napoliEnter() {
    if (!G.flags.champion || G.flags.ves_start) return;
    G.flags.ves_start = 1;
    const ow = Game.scene; const v = ow.spawnNpc({ id: 'vitt', x: G.x, y: G.y + 3, look: 'leader', over: GYMS.napoli.over, dir: 'up' });
    await walkNpc(v, 'up', 2);
    Sfx.play('boss');
    await sayAll(['비토리오: 오오, 챔피언! 마침 잘 왔어!', '비토리오: 요즘 베수비오가 심상치 않아. 밤마다 산꼭대기에서 쇠를 두드리는 소리가 들린다고!', '비토리오: 게다가 "재의 결사"라는 수상한 놈들이 화산으로 올라갔다는 소문이야. 우두머리는 화산학자 플리니우스래.', '비토리오: 베수비오 화산길 동쪽, 연기에 막혀 있던 길이 열렸어. 부탁한다, 챔피언!']);
    await walkNpc(v, 'down', 2); ow.removeNpc('vitt');
    await say('(베수비오 화산길 동쪽 끝에서 베수비오 산기슭으로 갈 수 있다.)');
  },
  async craterEnter() {
    const ow = Game.scene;
    RT.weather = 'sun';
    if (!G.flags.pliny) {
      ow.spawnNpc({ id: 'pliny', x: 9, y: 9, look: 'chairman', over: TRAINERS.pliny.over, dir: 'down', script: async (n) => {
        await sayAll(['플리니우스: 왔군, 챔피언. 이 분화구 한가운데에 신의 대장간이 잠들어 있네.', '플리니우스: 전설의 창과 철퇴를 벼려 낸 대장장이 신, 불카누스. 그 망치가 다시 움직이면 비탈리아는 새로운 무기를 얻게 되지.', '플리니우스: …물론, 화산이 터지겠지만 말일세. 2천 년 전처럼!']);
        const res = await trainerBattle('pliny', { bg: 'volcano' });
        if (res !== 'win') return;
        G.flags.pliny = 1;
        await sayAll(['플리니우스: …졌군. 그런데 이 진동은? 내가 깨운 것이 아니야…!', '쿠구구구구구―!!', '분화구의 용암이 갈라지며 거대한 그림자가 솟아올랐다!']);
        ow.removeNpc('pliny'); Sfx.play('boss'); await fadeOut(150, '#ff6a1a'); await fadeIn(400, '#ff6a1a');
        SCRIPTS.spawnVulcanus();
        await sayAll(['플리니우스: 불카누스…! 대장간의 신이 스스로 깨어났어!', '플리니우스: 신은 강한 자를 시험한다고 했지. 챔피언, 자네가 상대해 주게!']);
        saveGame();
      } });
    } else SCRIPTS.spawnVulcanus();
  },
  spawnVulcanus() {
    if (G.flags.c_vulcanus || RT.npcs.some(n => n.id === 'vulcanus')) return;
    Game.scene.spawnNpc({ id: 'vulcanus', x: 9, y: 6, mon: 'vulcanus', big: 44, script: async () => {
      await say('용암보다 뜨거운 눈동자가 이쪽을 내려다본다… 망치를 든 거인이 천천히 일어선다!');
      Sfx.play('boss'); await say('불카누스: 그오오오오―!!');
      const m = makeMon('vulcanus', 75, { shiny: false, moves: ['divineforge', 'ashstorm', 'ironhead', 'earthquake'] });
      const res = await startBattle({ wild: true, foes: [m], gimmick: 'eruption', canDimini: true, bg: 'volcano' });
      if (res === 'caught') {
        G.flags.c_vulcanus = 1; Game.scene.removeNpc('vulcanus');
        await sayAll(['분화구의 용암이 서서히 식어 간다…', '플리니우스: 신이 자네를 주인으로 인정했군. 화산도 다시 잠들 걸세.', '플리니우스: 나는 선조의 기록을 다시 읽어 봐야겠어. 화산은 깨우는 것이 아니라, 지켜보는 것이었나 보군.', '― 베수비오 편 완결 ―']);
        saveGame();
      } else if (res !== 'lose') { await say('불카누스는 용암 속으로 가라앉았다… 다시 찾아오면 만날 수 있을 것 같다.'); Game.scene.removeNpc('vulcanus'); }
    } });
  },
});
// 출발 전에 포켓몬 없이 마을 밖으로 나가지 못하게
MAPS.portino.warps.forEach(w => { w.req = 0; w.needStarter = true; });

// ===== 챔피언 컵 & 다이노미니 =====
async function colosseumScript() {
  const ow = Game.scene;
  G.lastCenter = { map: 'roma', x: 5, y: 6 };
  if (G.flags.champion) {
    await say('안내원: 챔피언 ' + G.name + '님, 어서 오세요! 오늘도 관중석이 가득 찼답니다.');
    if (await ask('전 챔피언 율리아와 다시 겨뤄 보시겠습니까?')) { const res = await trainerBattle('champion'); if (res === 'win') await say('율리아: 역시 넌 진짜 챔피언이야!'); }
    await exitColosseum(); return;
  }
  if (G.badges < 8) { await say('안내원: 챔피언 컵에는 여덟 개의 배지를 모은 트레이너만 출전할 수 있습니다.'); await exitColosseum(); return; }
  await sayAll(['안내원: 챔피언 컵에 오신 것을 환영합니다! 콜로세움의 함성이 들리시나요?', '와아아아―! 관중석에서 엄청난 함성이 쏟아진다!']);
  if (!(await ask('준비가 되셨나요? (한 번 시작하면 끝까지 연속으로 진행됩니다)'))) { await exitColosseum(); return; }
  healParty();
  if (!G.flags.cup_semi) {
    const r = ow.spawnNpc({ id: 'rival4', x: 8, y: 2, look: 'rival', dir: 'down' });
    await walkNpc(r, 'down', 5);
    await sayAll(['로렌초: 결국 여기까지 왔구나, ' + G.name + '.', '로렌초: 포르티노에서 함께 출발했던 그날부터, 난 이 순간만 기다려 왔어.', '로렌초: 준결승이지만 나에겐 결승이야. 전력으로 간다! 다이미니!']);
    const res = await trainerBattle('rival4', { bg: 'ruins' });
    if (res !== 'win') { G.map === 'colosseum_in' && ow.removeNpc('rival4'); return; }
    G.flags.cup_semi = 1; await say('로렌초: …최고의 배틀이었어. 결승에서 율리아를 꼭 이겨!'); await walkNpc(r, 'up', 5); ow.removeNpc('rival4'); healParty(); saveGame();
  }
  if (!G.flags.cup_boss) {
    Sfx.play('boss');
    await sayAll(['그때, 콜로세움의 땅이 크게 흔들렸다!', '하늘이 보랏빛으로 물들고, 작은 별들이 소용돌이친다…!']);
    const c = ow.spawnNpc({ id: 'chair', x: 8, y: 2, look: 'chairman', dir: 'down' });
    await walkNpc(c, 'down', 5);
    await sayAll(['아우구스토: 미안하네, ' + G.name + '. 결승은 조금 미뤄야겠군.', '아우구스토: 비탈리아의 에너지는 천 년 뒤면 바닥난다. 나는 지하 히포게움에서 2만 년 전 운석의 포켓몬, 다이노미니를 깨웠지.', '아우구스토: 그 무한한 응축 에너지만 있으면 비탈리아는 영원히 번영할 걸세!', '아우구스토: 그러니… 방해하지 말아 주게!']);
    let res = await trainerBattle('chairman', { bg: 'ruins' });
    if (res !== 'win') { ow.removeNpc('chair'); return; }
    await sayAll(['아우구스토: 크윽… 하지만 이미 늦었네!', '쿠구구구구…! 콜로세움 한가운데에 작은 빛의 점이 떠오른다!']);
    healParty();
    const d1 = makeMon('dinomini', 60, { shiny: false, moves: ['diminicannon', 'dragonpulse', 'psychic', 'flamethrower'] });
    res = await startBattle({ wild: true, boss: 1, foes: [d1], canDimini: true, bg: 'ruins' });
    if (res === 'lose') { ow.removeNpc('chair'); return; }
    await sayAll(['다이노미니가 쓰러졌다…?', '아니다! 다이노미니가 끝없이, 끝없이 작아지며 주변의 에너지를 빨아들인다!', '다이노미니의 무한다이미니!!']);
    Sfx.play('mini'); await fadeOut(200, '#ff4ac8'); await fadeIn(400, '#ff4ac8');
    await sayAll(['너무 작아서 공격이 거의 닿지 않는다…! 이대로는 이길 수 없다!', G.version === 'spear' ? '그 순간, 하늘에서 한 줄기 푸른 빛이 창처럼 내리꽂혔다!' : '그 순간, 대지를 울리는 붉은 충격파가 철퇴처럼 내리쳤다!', (G.version === 'spear' ? '란체아' : '마제스타') + '의 빛이 파티의 포켓몬들을 감싼다… 체력이 모두 회복되었다!']);
    healParty();
    const d2 = makeMon('dinomini', 70, { shiny: false, moves: ['infiniteray', 'diminicannon', 'quantumshrink', 'dragonpulse'] }); d2.inf = true; recalc(d2); d2.hp = d2.st[0];
    res = await startBattle({ wild: true, boss: 2, foes: [d2], canDimini: true, bg: 'ruins' });
    if (res === 'lose') { ow.removeNpc('chair'); return; }
    await sayAll(['무한다이미니가 풀리고, 다이노미니가 힘없이 떠 있다…', '지금이다! 몬스터볼을 던졌다!']);
    Sfx.play('catch');
    const dm = makeMon('dinomini', 70, { shiny: false }); dm.moves = ['diminicannon', 'quantumshrink', 'dragonpulse', 'psychic'].map(id => ({ id, pp: MOVES[id].pp }));
    G.caught.dinomini = G.seen.dinomini = 1; await addMonToParty(dm);
    await sayAll(['신난다! 다이노미니를 잡았다!', '아우구스토: …내가 틀렸군. 미래는 한 사람이 정하는 것이 아니었어.', '아우구스토: 자네와 전설의 포켓몬 덕분에 비탈리아는 구원받았네. 고맙네.']);
    G.flags.cup_boss = 1; G.seen[G.version === 'spear' ? 'lancea' : 'majesta'] = 1;
    await say((G.version === 'spear' ? '란체아' : '마제스타') + '는 북쪽 하늘로 사라졌다… 로마니아 북쪽의 고대 신전 쪽이다.');
    await walkNpc(c, 'up', 5); ow.removeNpc('chair'); healParty(); saveGame();
  }
  // 결승
  const ch = ow.spawnNpc({ id: 'champ', x: 8, y: 2, look: 'champ', dir: 'down' });
  await walkNpc(ch, 'down', 5);
  await sayAll(['율리아: 콜로세움을, 아니, 비탈리아를 구해 줘서 고마워.', '율리아: 하지만 이건 이거고, 승부는 승부야. 관중들도 기다리고 있잖아?', '와아아아아―!! 결승전이 시작된다!']);
  const res = await trainerBattle('champion', { bg: 'ruins' });
  if (res !== 'win') { ow.removeNpc('champ'); return; }
  G.flags.champion = 1; G.badges = Math.max(G.badges, 9);
  await sayAll(['율리아: 새로운 챔피언의 탄생이야!', '콜로세움이 무너질 듯한 함성이 울려 퍼진다!']);
  ow.removeNpc('champ'); healParty(); saveGame();
  await hallOfFame();
  await fadeOut(400); loadMap('roma', 14, 20, 'down'); Game.scene = Game.scene instanceof Overworld ? Game.scene : new Overworld(); await fadeIn(400);
  await sayAll(['(챔피언이 되었다! 로마니아 북쪽의 고대 신전에 들어갈 수 있게 되었다.)', '(포르티노 연구소의 박사님도 선물을 준비해 두었다고 한다.)']);
}
async function exitColosseum() { await fadeOut(200); loadMap('roma', 14, 20, 'down'); await fadeIn(200); }
class HallScene {
  constructor() { this.t = 0; }
  update(dt) { this.t += dt; if (this.t > 2500 && (Input.p('a') || Input.p('b'))) UI.close(this); }
  draw() {
    bgPanel(THEME.bg2, '#000');
    txt('명예의 전당', 128, 10, THEME.accent, 14, 'center', 'rgba(0,0,0,0.6)');
    txt('챔피언 ' + G.name, 128, 30, '#fff', 9, 'center');
    G.party.forEach((m, k) => { const x = 8 + (k % 3) * 82, y = 46 + Math.floor(k / 3) * 66; const show = this.t > k * 400; if (!show) return; ctx.drawImage(buildSprite(m.sp, { shiny: m.shiny }), x + 3, y - 10, 64, 64); txt(monName(m) + ' Lv' + m.lv, x + 35, y + 52, '#fff', 7, 'center'); });
    if (this.t > 2500) txt('축하합니다! 포켓몬스터 ' + THEMES[G.version].name + ' 클리어!', 128, 178, '#fff', 8, 'center');
  }
}
async function hallOfFame() { Sfx.play('lvl'); await UI.push(new HallScene()); }

// ===== 시작 =====
try { ['11px GalmuriB11', '9px Galmuri9', '7px Galmuri7'].forEach(f => document.fonts.load(f, '가A')); } catch (e) { }
Game.scene = new Title();
THEME = THEMES.spear;
requestAnimationFrame(loop);
