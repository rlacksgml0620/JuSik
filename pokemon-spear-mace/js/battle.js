'use strict';
// ===== 포켓몬 개체 =====
let UID = 1;
const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const STAT_KO = { atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드', acc: '명중률', eva: '회피율' };
const STATUS_KO = { brn: '화상', par: '마비', psn: '독', tox: '맹독', slp: '잠듦', frz: '얼음' };
const STATUS_COL = { brn: '#f08030', par: '#d8b020', psn: '#a040a0', tox: '#702070', slp: '#8a8a8a', frz: '#58b8d8' };
const expAt = lv => Math.floor(lv * lv * lv * 0.85);
function calcStats(m) {
  const sp = SPECIES[m.sp]; const b = m.inf ? INF_DINOMINI.base : sp.base;
  return b.map((B, i) => i === 0 ? Math.floor((2 * B + m.iv[i]) * m.lv / 100) + m.lv + 10 : Math.floor((2 * B + m.iv[i]) * m.lv / 100) + 5 + Math.floor(m.lv / 5));
}
function makeMon(spId, lv, o = {}) {
  const sp = SPECIES[spId];
  const m = { uid: UID++, sp: spId, lv, exp: expAt(lv), iv: STAT_KEYS.map(() => o.perfect ? 31 : rnd(0, 31)), status: null, moves: [], shiny: o.shiny !== undefined ? o.shiny : chance(1 / 400), mini: !!o.mini };
  if (sp.leg) m.iv = m.iv.map(v => Math.max(v, 20));
  const learned = sp.learn.filter(([l]) => l <= lv).map(x => x[1]);
  const uniq = [...new Set(learned)].slice(-4);
  m.moves = uniq.map(id => ({ id, pp: MOVES[id].pp }));
  if (o.moves) m.moves = o.moves.map(id => ({ id, pp: MOVES[id].pp }));
  m.st = calcStats(m); m.hp = m.st[0];
  return m;
}
const monName = m => m.nick || SPECIES[m.sp].name.replace(/\(.*\)/, '');
function recalc(m) { const old = m.st ? m.st[0] : 0; m.st = calcStats(m); m.hp = clamp(m.hp + (m.st[0] - old), 0, m.st[0]); }
function healMon(m) { m.st = calcStats(m); m.hp = m.st[0]; m.status = null; m.slp = 0; m.tox = 0; m.moves.forEach(x => x.pp = MOVES[x.id].pp); }

// ===== 배틀 =====
class Battler {
  constructor(mon, side) { this.mon = mon; this.side = side; this.reset(); }
  reset() { this.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0, eva: 0 }; this.conf = 0; this.flinch = false; this.protect = false; this.trap = 0; this.dimini = 0; this.charmed = false; this.lastProt = false; }
  get sp() { return SPECIES[this.mon.sp]; }
  get types() { return this.mon.inf ? INF_DINOMINI.types : this.sp.types; }
  stat(k) {
    const idx = STAT_KEYS.indexOf(k); let v = this.mon.st[idx];
    const s = this.stg[k]; v *= s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
    if (this.dimini && (k === 'atk' || k === 'spa' || k === 'spe')) v *= 1.5;
    if (k === 'spe' && this.mon.status === 'par') v *= 0.5;
    return Math.max(1, Math.floor(v));
  }
}

class Battle {
  constructor(o) {
    this.o = o; this.party = G.party; this.foes = o.foes; this.fi = 0;
    this.pi = this.party.findIndex(m => m.hp > 0);
    this.P = new Battler(this.party[this.pi], 'p'); this.F = new Battler(this.foes[0], 'f');
    this.weather = o.weather ? { t: o.weather, n: 999 } : null;
    this.participants = new Set([this.P.mon.uid]);
    this.anim = { p: { x: 0, y: 0, vis: 1, sc: 1, flash: 0, slide: 0 }, f: { x: 0, y: 0, vis: 1, sc: 1, flash: 0, slide: 0 } };
    this.hpShow = { p: this.P.mon.hp, f: this.F.mon.hp };
    this.diminiUsed = false; this.foeDiminiUsed = false; this.wantDimini = false;
    this.turn = 0; this.t = 0; this.intro = 1; this.ball = null; this.sparkles = [];
    this.result = null; this.evolveQ = [];
    this.trainerImg = o.trainer ? (TRAINERS[o.trainer].look || 'man') : null;
    this.showTrainer = !!o.trainer; this.showPlayer = true;
    this.bg = o.bg || (MAPS[G.map] && MAPS[G.map].theme) || 'grass';
  }
  // ---------- 그리기 ----------
  update(dt) {
    this.t += dt;
    for (const k of ['p', 'f']) { const target = (k === 'p' ? this.P : this.F).mon.hp; const d = target - this.hpShow[k]; if (Math.abs(d) < 0.5) this.hpShow[k] = target; else this.hpShow[k] += Math.sign(d) * Math.max(0.5, Math.abs(d) * dt / 160); }
    for (const s of this.sparkles) s.life -= dt; this.sparkles = this.sparkles.filter(s => s.life > 0);
    if (this.intro > 0) this.intro = Math.max(0, this.intro - dt / 600);
  }
  draw() {
    const boss2 = this.o.boss === 2;
    // 배경: GBA 시절처럼 옅은 바탕 + 가로 줄무늬
    const BG = { grass: ['#f0f8e0', '#d8f0c0'], forest: ['#e0f0d0', '#c0e0a8'], snow: ['#f0f8ff', '#d8e8f8'], volcano: ['#f8e0d0', '#e8c0a8'], beach: ['#fff8e0', '#f0e0b0'], wheat: ['#f8f8e0', '#e8e8b8'], tomato: ['#fff0d8', '#f8d8b0'], city: ['#f8f8f0', '#e0e0d8'], ruins: ['#fff4e0', '#f0dcb8'], indoor: ['#f0e8d8', '#e0d0b8'] };
    let [b1, b2] = BG[this.bg] || BG.grass;
    if (this.o.boss) { b1 = boss2 ? '#180828' : '#281040'; b2 = boss2 ? '#30104a' : '#40205a'; }
    if (this.weather && this.weather.t === 'sun') { b1 = '#fff8d0'; b2 = '#f8e8a0'; }
    if (this.weather && this.weather.t === 'rain') { b1 = '#d8e0e8'; b2 = '#b8c8d8'; }
    rect(0, 0, W, 144, b1);
    for (let y = 2; y < 144; y += 4) rect(0, y, W, y > 80 ? 2 : 1, b2);
    if (this.o.boss) { for (let i = 0; i < 40; i++) { const x = (i * 97 + this.t * 0.01 * (i % 3 + 1)) % W, y = (i * 53) % 140; rect(Math.round(x), y, 1, 1, i % 4 ? '#ffffff' : '#ff8ae8'); } }
    if (this.weather && this.weather.t === 'rain') { for (let i = 0; i < 40; i++) { const x = Math.round((i * 37 + this.t * 0.2) % W), y = Math.round((i * 61 + this.t * 0.3) % 144); rect(x, y, 1, 4, '#90a8c8'); } }
    const PL = this.o.boss ? ['#6a3a8a', '#8a5aaa', '#4a2a6a'] : ({ snow: ['#c8d8e8', '#e8f0f8', '#98b0c8'], volcano: ['#a08070', '#c0a090', '#705848'], beach: ['#e0c888', '#f0e0a8', '#b89858'], indoor: ['#c8b090', '#e0c8a8', '#987858'], city: ['#c0b8a8', '#d8d0c0', '#908878'], ruins: ['#d0b888', '#e8d0a0', '#a08858'] }[this.bg] || ['#88c868', '#b0e088', '#589848']);
    const ent = this.intro;
    const plat = (cx, cy, rx, ry) => { pell(cx, cy + 1, rx + 1, ry + 1, PL[2]); pell(cx, cy, rx, ry, PL[0]); pell(cx - 4, cy - 2, rx - 10, ry - 4, PL[1]); for (let i = 0; i < 7; i++) rect(Math.round(cx - rx * 0.6 + i * rx * 0.2), Math.round(cy - 1 + (i % 3)), 3, 1, PL[2]); };
    plat(188 + ent * 120, 72, 50, 12);
    plat(66 - ent * 120, 140, 62, 14);
    if (this.o.boss === 2 && this.intro === 0) { const leg = G.version === 'spear' ? 'lancea' : 'majesta'; for (let r = 30; r > 0; r -= 6) pell(124, 64, r, r, G.version === 'spear' ? 'rgba(122,240,255,0.12)' : 'rgba(255,138,58,0.12)'); ctx.drawImage(buildSprite(leg), 92, Math.round(30 + Math.sin(this.t / 400) * 2), 64, 64); }
    // 상대
    if (this.showTrainer && this.trainerImg) { const img = trainerBig(this.trainerImg, TRAINERS[this.o.trainer].over); ctx.drawImage(img, Math.round(164 + ent * 120 + (this.trSlide || 0)), 14, 48, 60); }
    else this.drawMon(this.F, 'f', 156 + ent * 120, 12, 1);
    if (this.showPlayer && this.P.mon && this.anim.p.vis && this.playerOut) this.drawMon(this.P, 'p', 14 - ent * 120, 48, 1.5);
    else if (!this.playerOut) { const img = trainerBig('player'); ctx.drawImage(img, Math.round(30 - ent * 120 - (this.plSlide || 0)), 80, 48, 60); }
    if (this.ball) pball(this.ball.x, this.ball.y, this.ball.col || '#e83a3a');
    for (const s of this.sparkles) { ctx.globalAlpha = Math.min(1, s.life / 300); ctx.fillStyle = s.c; const k = 1 + (s.life % 200 < 100 ? 1 : 0); const X = Math.round(s.x), Y = Math.round(s.y); ctx.fillRect(X - k, Y, k * 2 + 1, 1); ctx.fillRect(X, Y - k, 1, k * 2 + 1); ctx.globalAlpha = 1; }
    if (!this.showTrainer && this.intro === 0) this.drawFoeBox();
    if (this.playerOut && this.intro === 0) this.drawPlayerBox();
    // 하단 패널(빈 상태)
    box(0, 144, 256, 48, 'battle');
    if (this.weather && this.intro === 0) txt(this.weather.t === 'sun' ? '쾌청' : '비', 4, 133, '#404048', 7);
  }
  drawMon(b, side, x, y, scale) {
    const a = this.anim[side]; if (!a.vis) return;
    const m = b.mon;
    const img = buildSprite(m.sp, { back: side === 'p', shiny: m.shiny, gmax: b.dimini && m.mini && SPECIES[m.sp].gm, inf: m.inf });
    let sc = scale * a.sc;
    if (b.dimini) sc *= m.inf ? 0.42 : 0.62;
    const w = 64 * sc, h = 64 * sc;
    const bx = x + 32 * scale - w / 2 + a.x, by = y + 64 * scale - h + a.y + a.slide;
    // 다이미니 오라
    if (b.dimini) {
      const cx = x + 32 * scale + a.x, cy = y + 64 * scale - h / 2 + a.y;
      const col = m.inf ? '#ff4ac8' : (m.mini && SPECIES[m.sp].gm ? '#ffd84a' : '#8af0ff');
      ctx.save(); ctx.globalAlpha = 0.35 + 0.15 * Math.sin(this.t / 150);
      ctx.strokeStyle = col; ctx.lineWidth = 1.2;
      const R = m.inf ? 38 : 26;
      for (let i = 0; i < (m.inf ? 4 : 2); i++) { ctx.beginPath(); ctx.ellipse(cx, cy, R + i * 7 + Math.sin(this.t / 200 + i) * 2, (R + i * 7) * 0.45, (this.t / 900 + i) % 6.28, 0, 7); ctx.stroke(); }
      ctx.restore();
      if (Math.random() < 0.15) this.sparkles.push({ x: cx + rnd(-24, 24), y: cy + rnd(-24, 20), c: col, life: 500 });
    }
    ctx.save();
    if (side === 'p') { ctx.beginPath(); ctx.rect(0, 0, W, 144); ctx.clip(); }
    else { ctx.beginPath(); ctx.rect(0, 0, W, y + 64 * scale + 4); ctx.clip(); }
    if (a.flash && Math.floor(a.flash / 70) % 2) { ctx.restore(); return; }
    ctx.drawImage(img, Math.round(bx), Math.round(by), w, h);
    if (a.tint) { ctx.globalAlpha = a.tint; ctx.globalCompositeOperation = 'source-atop'; ctx.restore(); }
    ctx.restore();
  }
  // GBA풍 상태 상자: 회색 외곽, 크림색 바탕, 꼬리처럼 뻗은 밑줄
  hpStrip(x, y, w, frac) { rrect(x, y, w + 18, 7, '#404850', 2); txt('HP', x + 3, y, '#f8b030', 7, 'left', null); hpBar(x + 15, y + 1, w, frac); }
  drawFoeBox() {
    const m = this.F.mon, x = 8, y = 10, w = 108, h = 31;
    rrect(x, y, w, h, '#404850', 3); rrect(x + 1, y + 1, w - 2, h - 2, '#f8f8e0', 2); rect(x + 2, y + h - 3, w - 4, 1, '#d8d8b8');
    rect(x + 6, y + h, w + 2, 2, '#404850'); for (let i = 0; i < 6; i++) rect(x + w - 3 + i, y + h - 6 + i, 2, 1, '#404850');
    txt(monName(m), x + 7, y + 3, '#404048', 10);
    txt('Lv' + m.lv, x + w - 6, y + 4, '#404048', 9, 'right');
    if (this.o.wild && G.caught[m.sp]) pball(x + w - 6, y - 1, '#e83a3a');
    if (m.status) this.statusTag(m.status, x + 6, y + 19);
    else if (this.F.dimini) txt(m.inf ? '∞MINI' : 'MINI', x + 6, y + 19, m.inf ? '#d02a9a' : '#1a8aa8', 7, 'left', null);
    this.hpStrip(x + 34, y + 18, 50, this.hpShow.f / m.st[0]);
  }
  drawPlayerBox() {
    const m = this.P.mon, x = 136, y = 94, w = 114, h = 44;
    rrect(x, y, w, h, '#404850', 3); rrect(x + 1, y + 1, w - 2, h - 2, '#f8f8e0', 2);
    rect(x - 10, y + h, w + 4, 2, '#404850'); for (let i = 0; i < 6; i++) rect(x + 1 - i, y + h - 6 + i, 2, 1, '#404850');
    txt(monName(m), x + 8, y + 3, '#404048', 10);
    txt('Lv' + m.lv, x + w - 6, y + 4, '#404048', 9, 'right');
    if (m.status) this.statusTag(m.status, x + 6, y + 18);
    else if (this.P.dimini) txt((m.mini && SPECIES[m.sp].gm ? 'MINIMI ' : 'MINI ') + (this.P.dimini > 90 ? '∞' : this.P.dimini), x + 6, y + 18, '#1a8aa8', 7, 'left', null);
    this.hpStrip(x + 40, y + 17, 54, this.hpShow.p / m.st[0]);
    txt(Math.ceil(this.hpShow.p) + '/ ' + m.st[0], x + w - 8, y + 25, '#404048', 9, 'right');
    const e0 = expAt(m.lv), e1 = expAt(m.lv + 1); const f = m.lv >= 100 ? 1 : clamp((m.exp - e0) / (e1 - e0), 0, 1);
    rrect(x + 14, y + 36, w - 20, 5, '#404850', 1); txt('EXP', x + 16, y + 35, '#f8b030', 7, 'left', null);
    rect(x + 32, y + 37, w - 40, 3, '#485868'); rect(x + 32, y + 37, Math.round((w - 40) * f), 1, '#88e8f8'); rect(x + 32, y + 38, Math.round((w - 40) * f), 2, '#40c8f8');
  }
  statusTag(s, x, y) { rrect(x, y, 22, 9, STATUS_COL[s], 2); txt(STATUS_KO[s], x + 11, y + 1, '#f8f8f8', 7, 'center', null); }

  // ---------- 연출 ----------
  async lunge(side) { const a = this.anim[side]; const dx = side === 'p' ? 8 : -8; for (let i = 0; i < 6; i++) { a.x = dx * Math.sin(i / 5 * Math.PI); await wait(16); } a.x = 0; }
  async blink(side) { const a = this.anim[side]; a.flash = 420; while (a.flash > 0) { await wait(16); a.flash -= 16; } a.flash = 0; }
  async shake(side) { const a = this.anim[side]; for (let i = 0; i < 8; i++) { a.x = (i % 2 ? 3 : -3); await wait(30); } a.x = 0; }
  async faintAnim(side) { const a = this.anim[side]; Sfx.play('faint'); for (let i = 0; i < 20; i++) { a.slide += 4; await wait(16); } a.vis = 0; a.slide = 0; }
  async hpWait() { for (let i = 0; i < 120; i++) { if (Math.abs(this.hpShow.p - this.P.mon.hp) < 0.5 && Math.abs(this.hpShow.f - this.F.mon.hp) < 0.5) break; await wait(16); } }
  async appear(side) { const a = this.anim[side]; a.vis = 1; a.sc = 0.1; for (let i = 0; i < 10; i++) { a.sc = 0.1 + i * 0.1; await wait(16); } a.sc = 1; }
  async shrinkFx(b) {
    const side = b.side, a = this.anim[side]; Sfx.play('mini');
    for (let i = 0; i < 24; i++) { a.flash = i % 4 < 2 ? 100 : 0; const cx = side === 'p' ? 62 : 188, cy = side === 'p' ? 110 : 44; this.sparkles.push({ x: cx + rnd(-30, 30), y: cy + rnd(-30, 30), c: pick(['#8af0ff', '#ff8ae8', '#ffffff', '#ffd84a']), life: 600 }); await wait(30); }
    a.flash = 0;
  }
  msg(t, o) { return say(t, o); }

  // ---------- 메인 루프 ----------
  async run() {
    const o = this.o;
    this.playerOut = false;
    await wait(650);
    if (o.wild) {
      const m = this.F.mon; G.seen[m.sp] = 1;
      if (o.boss === 1) { Sfx.play('boss'); await this.msg('다이노미니가 모습을 드러냈다!'); }
      else if (o.boss === 2) { await this.msg('무한다이미니 다이노미니가 끝없이 작아지며 힘을 응축하고 있다!'); }
      else if (o.raid) await this.msg('다이미니한 야생 ' + iga(monName(m)) + ' 나타났다!');
      else await this.msg('앗! 야생 ' + iga(monName(m)) + ' 튀어나왔다!');
      if (SPECIES[m.sp].leg === 1 || SPECIES[m.sp].leg === 2) await this.msg('전설의 기운이 느껴진다… ' + iga(monName(m)) + ' 덤벼든다!');
    } else {
      const tr = TRAINERS[o.trainer]; await this.msg(josa(tr.name, '이', '가') + ' 승부를 걸어왔다!');
      for (let i = 0; i < 15; i++) { this.trSlide = i * 8; await wait(16); }
      this.showTrainer = false; this.trSlide = 0; G.seen[this.F.mon.sp] = 1;
      await this.msg(josa(tr.name, '은', '는') + ' ' + ul(monName(this.F.mon)) + ' 내보냈다!'); await this.appear('f');
      await this.foeAutoDimini();
    }
    for (let i = 0; i < 15; i++) { this.plSlide = i * 8; await wait(16); }
    this.playerOut = true; this.plSlide = 0;
    Sfx.play('ball'); await this.msg('가랏! ' + monName(this.P.mon) + '!', { auto: 500 }); await this.appear('p');
    await this.startGimmicks();
    if (this.o.tutorial) await sayAll(['박사: 좋아! 먼저 "싸운다"로 공격해서 체력을 조금 깎아 보렴.', '박사: 그다음 "가방"에서 몬스터볼을 골라 던지면 돼!']);
    while (!this.result) {
      this.turn++;
      const act = await this.chooseAction();
      if (this.result) break;
      if (!act) continue;
      await this.doTurn(act);
      if (this.result) break;
      await this.endTurn();
    }
    return this.result;
  }
  async startGimmicks() {
    const g = this.o.gimmick;
    if (g === 'oil') { this.P.stg.acc = -1; await this.msg('올레오라가 황금빛 기름막을 펼쳤다! ' + monName(this.P.mon) + '의 명중률이 떨어졌다!'); }
    if (g === 'sun') { this.weather = { t: 'sun', n: 999 }; await this.msg('포모도라가 태양을 불러냈다! 햇살이 강해졌다!'); }
    if (g === 'aldente') { await this.msg('파스타로네의 면발이 전장을 휘감았다! 도망치거나 교체할 수 없다!'); }
    if (g === 'aging') await this.msg('파르마돈에게서 진한 숙성 향이 퍼진다… 시간이 지날수록 단단해질 것 같다!');
    if (g === 'aroma') await this.msg('타르투포의 그윽한 향기가 퍼진다… 정신이 아득해진다!');
    if (g === 'eruption') { this.weather = { t: 'sun', n: 999 }; await this.msg('베수비오가 분화했다! 하늘이 붉게 타오르고 햇살이 강해졌다!'); }
    if (this.o.boss === 2) { await this.msg(G.version === 'spear' ? '하늘을 가르며 란체아가 나타났다!' : '대지를 울리며 마제스타가 나타났다!'); await this.msg('전설의 힘이 공명한다! 다이미니를 사용할 수 있다!'); }
    if (this.o.raid) { this.F.dimini = 99; }
    if (this.o.boss === 2) { this.F.dimini = 99; this.diminiUsed = true; await this.shrinkFx(this.P); this.P.dimini = 99; await this.msg('전설의 힘으로 ' + josa(monName(this.P.mon), '이', '가') + ' 다이미니했다! 이 배틀 동안 계속 유지된다!'); }
  }
  canDimini() { return G.flags.band && this.o.canDimini && !this.diminiUsed && !this.P.dimini; }
  async foeAutoDimini() {
    const tr = this.o.trainer && TRAINERS[this.o.trainer];
    if (!tr || !this.o.canDimini || this.foeDiminiUsed) return;
    const isAce = this.fi === this.foes.length - 1;
    if (isAce) {
      this.foeDiminiUsed = true;
      await this.msg(josa(tr.name.split(' ').pop(), '이', '가') + ' 다이미니 밴드에 힘을 모은다!');
      await this.shrinkFx(this.F); this.F.dimini = 3;
      await this.msg(this.F.mon.mini && SPECIES[this.F.mon.sp].gm ? monName(this.F.mon) + '의 다이미니미!' : monName(this.F.mon) + '의 다이미니!');
    }
  }
  // ---- 행동 선택 ----
  async chooseAction() {
    while (true) {
      const r = await UI.push(new ActionMenu(this));
      if (r === 0) {
        const mv = await UI.push(new MoveMenu(this));
        if (mv < 0) continue;
        if (mv === 'struggle') return { k: 'move', id: 'struggle' };
        return { k: 'move', i: mv, dimini: this.wantDimini };
      }
      if (r === 1) { const it = await openBag(this); if (it) return it; continue; }
      if (r === 2) {
        if (this.trapped()) { await this.msg(this.o.gimmick === 'aldente' ? '면발에 휘감겨 교체할 수 없다!' : '도망칠 수 없다!'); continue; }
        const idx = await openParty({ battle: this, mode: 'switch' });
        if (idx >= 0) return { k: 'switch', idx };
        continue;
      }
      if (r === 3) {
        if (this.o.tutorial) { await this.msg('박사: 도망치지 말고 한번 잡아 보자!'); continue; }
        if (!this.o.wild || this.o.boss || this.o.raid) { await this.msg(this.o.wild ? '도망칠 수 없다!' : '트레이너와의 승부에서는 도망칠 수 없다!'); continue; }
        if (this.trapped()) { await this.msg('면발에 휘감겨 도망칠 수 없다!'); continue; }
        await this.msg('무사히 도망쳤다!'); this.result = 'run'; return null;
      }
    }
  }
  trapped() { return this.o.gimmick === 'aldente' || this.P.trap > 0; }
  foeChoose() {
    const b = this.F, tgt = this.P; const usable = b.mon.moves.filter(m => m.pp > 0);
    // 상대는 반동기를 쓰지 않는다 (다른 기술이 없을 때만 예외)
    const noRecoil = usable.filter(m => !MOVES[m.id].eff.recoil); const mv = noRecoil.length ? noRecoil : usable;
    if (!mv.length) return 'struggle';
    if (this.o.wild && !this.o.boss && !SPECIES[b.mon.sp].leg) return b.mon.moves.indexOf(pick(mv));
    let best = null, bs = -1;
    for (const m of mv) {
      const M = this.moveFor(b, m.id); let s;
      if (M.cat === 'x') { s = 25 + rnd(0, 20); if (M.eff.heal && b.mon.hp > b.mon.st[0] * 0.6) s = 0; if ((M.eff.slp || M.eff.par || M.eff.brn || M.eff.tox) && tgt.mon.status) s = 0; if (M.eff.st && M.eff.st[0] === 's' && b.stg[M.eff.st[1]] >= 2) s = 0; if (M.eff.conf && tgt.conf) s = 0; }
      else { s = M.power * typeEff(M.type, tgt.types) * (b.types.includes(M.type) ? 1.5 : 1) * ((M.acc || 100) / 100) * (M.cat === 'p' ? b.stat('atk') / tgt.stat('def') : b.stat('spa') / tgt.stat('spd')); s *= 0.85 + Math.random() * 0.3; }
      if (s > bs) { bs = s; best = m; }
    }
    return b.mon.moves.indexOf(best);
  }
  moveFor(b, id) {
    const M = MOVES[id];
    // 다이미니미: 같은 타입 기술이 전용 기술로 바뀐다
    if (b.dimini && b.mon.mini && b.sp.gm && M.cat !== 'x') { const G2 = MOVES[b.sp.gm]; if (G2.type === M.type || (b.sp.types.includes(M.type) && M.power >= 60)) return G2; }
    return M;
  }
  // ---- 턴 진행 ----
  async doTurn(act) {
    const acts = [];
    if (act.k === 'move') {
      if (act.dimini && this.canDimini()) {
        this.diminiUsed = true; this.wantDimini = false;
        await this.msg(monName(this.P.mon) + '! 다이미니 밴드의 힘을 받아라!');
        await this.shrinkFx(this.P); this.P.dimini = this.o.boss === 2 ? 99 : 3;
        await this.msg(this.P.mon.mini && this.P.sp.gm ? monName(this.P.mon) + '의 다이미니미! 작지만 엄청난 힘이 응축되었다!' : monName(this.P.mon) + '의 다이미니! 몸이 작아지며 힘이 응축되었다!');
      }
      acts.push({ b: this.P, t: this.F, id: act.id || this.P.mon.moves[act.i].id, slot: act.i });
    } else if (act.k === 'switch') {
      await this.switchTo(act.idx, true);
    } else if (act.k === 'item') {
      // 이미 처리됨
    } else if (act.k === 'ball') {
      await this.throwBall(act.item); if (this.result) return;
    }
    const fm = this.foeChoose();
    acts.push({ b: this.F, t: this.P, id: fm === 'struggle' ? 'struggle' : this.F.mon.moves[fm].id, slot: fm });
    if (acts.length === 2) {
      const pr = a => this.moveFor(a.b, a.id).prio;
      const [a0, a1] = acts;
      if (pr(a1) > pr(a0) || (pr(a1) === pr(a0) && (a1.b.stat('spe') > a0.b.stat('spe') || (a1.b.stat('spe') === a0.b.stat('spe') && chance(0.5))))) acts.reverse();
    }
    this.P.flinch = this.F.flinch = false; this.P.protect = this.F.protect = false;
    let first = true;
    for (const a of acts) {
      if (a.b.mon.hp <= 0 || a.t.mon !== (a.b === this.P ? this.F.mon : this.P.mon)) continue;
      await this.useMove(a.b, a.t, a.id, a.slot, first);
      first = false;
      if (await this.checkFaints()) return;
    }
  }
  async useMove(b, t, id, slot, first) {
    const name = (b.side === 'f' ? (this.o.wild ? '야생 ' : '상대 ') : '') + monName(b.mon);
    // 행동 불가 판정
    if (b.mon.status === 'slp') { b.mon.slp--; if (b.mon.slp <= 0) { b.mon.status = null; await this.msg(josa(name, '은', '는') + ' 잠에서 깼다!'); } else { await this.msg(josa(name, '은', '는') + ' 쿨쿨 잠들어 있다.'); return; } }
    if (b.mon.status === 'frz') { if (chance(0.2)) { b.mon.status = null; await this.msg(josa(name, '의', '의') + ' 얼음이 녹았다!'); } else { await this.msg(josa(name, '은', '는') + ' 얼어붙어 움직일 수 없다!'); return; } }
    if (b.flinch) { await this.msg(josa(name, '은', '는') + ' 풀이 죽어 움직일 수 없었다!'); return; }
    if (b.side === 'p' && this.o.gimmick === 'aroma' && chance(0.25)) { await this.msg(josa(name, '은', '는') + ' 트러플 향기에 홀려 움직일 수 없다!'); return; }
    if (b.conf > 0) {
      b.conf--; if (b.conf === 0) await this.msg(josa(name, '의', '의') + ' 혼란이 풀렸다!');
      else { await this.msg(josa(name, '은', '는') + ' 혼란에 빠져 있다!'); if (chance(0.33)) { const d = Math.max(1, Math.floor((Math.floor(2 * b.mon.lv / 5 + 2) * 40 * b.stat('atk') / b.stat('def') / 50 + 2) * 0.9)); await this.msg('영문도 모른 채 자신을 공격했다!'); Sfx.play('hit'); await this.blink(b.side); b.mon.hp = Math.max(0, b.mon.hp - d); await this.hpWait(); return; } }
    }
    if (b.mon.status === 'par' && chance(0.25)) { await this.msg(josa(name, '은', '는') + ' 몸이 저려서 움직일 수 없다!'); return; }
    let M = this.moveFor(b, id);
    if (slot !== undefined && slot >= 0 && b.mon.moves[slot] && id !== 'struggle') b.mon.moves[slot].pp = Math.max(0, b.mon.moves[slot].pp - 1);
    await this.msg(josa(name, '의', '의') + ' ' + M.name + '!', { auto: 450 });
    const e = M.eff;
    // 자기 대상 / 필드
    if (e.protect) { if (b.lastProt && chance(0.5)) { b.lastProt = false; await this.msg('그러나 실패했다!'); return; } b.protect = true; b.lastProt = true; await this.msg(josa(name, '은', '는') + ' 방어 태세에 들어갔다!'); return; }
    b.lastProt = false;
    if (e.sun || e.rain) { this.weather = { t: e.sun ? 'sun' : 'rain', n: 5 }; await this.msg(e.sun ? '햇살이 강해졌다!' : '비가 내리기 시작했다!'); return; }
    if (M.cat === 'x' && !e.st && !e.heal && !e.st2 && (e.brn || e.par || e.psn || e.tox || e.slp || e.frz || e.conf)) {
      if (t.protect) { await this.msg(josa(monName(t.mon), '은', '는') + ' 공격으로부터 몸을 지켰다!'); return; }
      if (!this.hits(b, t, M)) { await this.msg('그러나 ' + josa(monName(t.mon), '에게는', '에게는') + ' 맞지 않았다!'); return; }
      const ok = await this.applySecondary(b, t, M, true); if (!ok) await this.msg('그러나 아무 일도 일어나지 않았다!'); return;
    }
    if (M.cat === 'x') {
      if (e.heal) { if (b.mon.hp >= b.mon.st[0]) { await this.msg('그러나 HP가 가득 차 있다!'); return; } b.mon.hp = Math.min(b.mon.st[0], b.mon.hp + Math.floor(b.mon.st[0] * e.heal)); Sfx.play('heal'); await this.hpWait(); await this.msg(josa(name, '의', '의') + ' HP가 회복되었다!'); return; }
      if (e.st && e.st[0] === 'f' && t.protect) { await this.msg(josa(monName(t.mon), '은', '는') + ' 공격으로부터 몸을 지켰다!'); return; }
      if (e.st && e.st[0] === 'f' && !this.hits(b, t, M)) { await this.msg('그러나 빗나갔다!'); return; }
      for (const k of ['st', 'st2', 'st3']) if (e[k]) await this.statChange(e[k][0] === 's' ? b : t, e[k][1], e[k][2]);
      return;
    }
    // 공격 기술
    if (t.protect) { await this.msg(josa(monName(t.mon), '은', '는') + ' 공격으로부터 몸을 지켰다!'); return; }
    if (!this.hits(b, t, M)) { await this.msg('그러나 ' + josa(monName(t.mon), '에게는', '에게는') + ' 맞지 않았다!'); return; }
    const eff = typeEff(M.type, t.types);
    if (eff === 0) { await this.msg(josa(monName(t.mon), '에게는', '에게는') + ' 효과가 없는 것 같다…'); return; }
    await this.lunge(b.side);
    const crit = chance(e.crit ? 1 / 8 : 1 / 24);
    let dmg = this.damage(b, t, M, crit, eff);
    // 무한다이미니: 전설의 힘 없이는 피해가 줄어든다
    if (t.mon.inf && !b.dimini) dmg = Math.floor(dmg * 0.5);
    dmg = Math.max(1, Math.min(dmg, t.mon.hp));
    Sfx.play(eff > 1 ? 'super' : eff < 1 ? 'weak' : 'hit');
    await this.blink(t.side);
    t.mon.hp -= dmg; await this.hpWait();
    if (crit) await this.msg('급소에 맞았다!', { auto: 600 });
    if (eff > 1) await this.msg('효과가 굉장했다!', { auto: 650 }); else if (eff < 1) await this.msg('효과가 별로인 듯하다…', { auto: 650 });
    if (e.drain && b.mon.hp > 0) { const h = Math.max(1, Math.floor(dmg * e.drain)); b.mon.hp = Math.min(b.mon.st[0], b.mon.hp + h); await this.hpWait(); await this.msg(monName(t.mon) + '에게서 체력을 흡수했다!'); }
    if (e.heal2 && b.mon.hp > 0) { b.mon.hp = Math.min(b.mon.st[0], b.mon.hp + Math.floor(b.mon.st[0] * e.heal2)); await this.hpWait(); await this.msg(josa(name, '의', '의') + ' 체력이 회복되었다!'); }
    if (e.recoil && b.mon.hp > 0) { b.mon.hp = Math.max(0, b.mon.hp - Math.max(1, Math.floor(dmg * e.recoil))); await this.hpWait(); await this.msg(josa(name, '은', '는') + ' 반동으로 데미지를 입었다!'); }
    if (t.mon.hp > 0) {
      await this.applySecondary(b, t, M, false);
      if (e.flinch && first && chance(e.flinch / 100)) t.flinch = true;
      if (e.trap && !t.trap) { t.trap = rnd(4, 5); await this.msg(josa(monName(t.mon), '은', '는') + ' 면발에 휘감겼다!'); }
    }
    for (const k of ['st', 'st2', 'st3']) { const s = e[k]; if (!s) continue; const tgt = s[0] === 's' ? b : t; if (tgt.mon.hp <= 0) continue; if (s[3] === undefined || chance(s[3] / 100)) await this.statChange(tgt, s[1], s[2]); }
  }
  hits(b, t, M) {
    if (!M.acc) return true;
    const s = clamp(b.stg.acc - t.stg.eva, -6, 6); const mul = s >= 0 ? (3 + s) / 3 : 3 / (3 - s);
    return Math.random() * 100 < M.acc * mul;
  }
  damage(b, t, M, crit, eff) {
    const phys = M.cat === 'p';
    let A = b.stat(phys ? 'atk' : 'spa'), D = t.stat(phys ? 'def' : 'spd');
    if (crit) { A = Math.max(A, b.mon.st[phys ? 1 : 3] * (b.dimini && true ? 1.5 : 1)); D = Math.min(D, t.mon.st[phys ? 2 : 4]); }
    let pw = M.power;
    if (M.eff.hex && t.mon.status) pw *= 2;
    if (M.eff.vsmini && t.dimini) pw *= 2;
    let d = Math.floor(Math.floor(Math.floor(2 * b.mon.lv / 5 + 2) * pw * A / D) / 50) + 2;
    if (this.weather) { if (this.weather.t === 'sun') { if (M.type === 'fire') d *= 1.5; if (M.type === 'water') d *= 0.5; } else if (this.weather.t === 'rain') { if (M.type === 'water') d *= 1.5; if (M.type === 'fire') d *= 0.5; } }
    if (crit) d *= 1.5;
    d *= 0.85 + Math.random() * 0.15;
    if (b.types.includes(M.type)) d *= 1.5;
    d *= eff;
    if (phys && b.mon.status === 'brn') d *= 0.5;
    return Math.max(1, Math.floor(d));
  }
  async applySecondary(b, t, M, isStatus) {
    const e = M.eff; let did = false;
    const tn = monName(t.mon);
    const tryS = async (s, key) => {
      if (!e[key]) return; if (!isStatus && !chance(e[key] / 100)) return;
      if (t.mon.status) { if (isStatus) await this.msg(josa(tn, '은', '는') + ' 이미 상태 이상이다!'); return; }
      const ty = t.types;
      if ((s === 'brn' && ty.includes('fire')) || (s === 'par' && ty.includes('electric')) || ((s === 'psn' || s === 'tox') && (ty.includes('poison') || ty.includes('steel'))) || (s === 'frz' && ty.includes('ice'))) { if (isStatus) await this.msg(josa(tn, '에게는', '에게는') + ' 효과가 없는 것 같다…'); return; }
      if (t.mon.inf) return;
      t.mon.status = s; if (s === 'slp') t.mon.slp = rnd(1, 3); if (s === 'tox') t.mon.tox = 1;
      did = true;
      const txtS = { brn: '화상을 입었다!', par: '마비되어 기술이 나오기 어려워졌다!', psn: '독에 걸렸다!', tox: '맹독에 걸렸다!', slp: '잠들어 버렸다!', frz: '얼어붙었다!' }[s];
      await this.msg(josa(tn, '은', '는') + ' ' + txtS);
    };
    for (const s of ['brn', 'par', 'psn', 'tox', 'slp', 'frz']) await tryS(s, s);
    if (e.conf && (isStatus || chance(e.conf / 100)) && !t.conf && t.mon.hp > 0 && !t.mon.inf) { t.conf = rnd(2, 5); did = true; await this.msg(josa(tn, '은', '는') + ' 혼란에 빠졌다!'); }
    return did;
  }
  async statChange(b, k, n) {
    const nm = monName(b.mon); const cur = b.stg[k];
    if ((n > 0 && cur >= 6) || (n < 0 && cur <= -6)) { await this.msg(josa(nm, '의', '의') + ' ' + STAT_KO[k] + '은(는) 더 이상 변하지 않는다!'); return; }
    b.stg[k] = clamp(cur + n, -6, 6);
    Sfx.play(n > 0 ? 'ok' : 'weak');
    const deg = Math.abs(n) >= 2 ? (n > 0 ? '크게 올랐다!' : '크게 떨어졌다!') : (n > 0 ? '올랐다!' : '떨어졌다!');
    await this.msg(josa(nm, '의', '의') + ' ' + iga(STAT_KO[k]) + ' ' + deg);
  }
  async endTurn() {
    // 날씨
    if (this.weather && this.weather.n < 900) { this.weather.n--; if (this.weather.n <= 0) { await this.msg(this.weather.t === 'sun' ? '햇살이 원래대로 돌아왔다.' : '비가 그쳤다.'); this.weather = null; } }
    for (const b of [this.P, this.F]) {
      if (b.mon.hp <= 0) continue; const nm = monName(b.mon);
      if (b.mon.status === 'brn') { b.mon.hp = Math.max(0, b.mon.hp - Math.max(1, Math.floor(b.mon.st[0] / 16))); await this.hpWait(); await this.msg(josa(nm, '은', '는') + ' 화상 데미지를 입었다!', { auto: 700 }); }
      if (b.mon.status === 'psn') { b.mon.hp = Math.max(0, b.mon.hp - Math.max(1, Math.floor(b.mon.st[0] / 8))); await this.hpWait(); await this.msg(josa(nm, '은', '는') + ' 독 데미지를 입었다!', { auto: 700 }); }
      if (b.mon.status === 'tox') { b.mon.hp = Math.max(0, b.mon.hp - Math.max(1, Math.floor(b.mon.st[0] * b.mon.tox / 16))); b.mon.tox = Math.min(15, b.mon.tox + 1); await this.hpWait(); await this.msg(josa(nm, '은', '는') + ' 맹독 데미지를 입었다!', { auto: 700 }); }
      if (b.trap > 0 && b.mon.hp > 0) { b.trap--; b.mon.hp = Math.max(0, b.mon.hp - Math.max(1, Math.floor(b.mon.st[0] / 8))); await this.hpWait(); await this.msg(josa(nm, '은', '는') + ' 면발에 조여져 데미지를 입었다!', { auto: 700 }); }
      if (b.dimini && b.dimini < 90) { b.dimini--; if (b.dimini <= 0) { await this.shake(b.side); await this.msg(josa(nm, '의', '의') + ' 다이미니가 풀리며 원래 크기로 돌아왔다!'); } }
    }
    const g = this.o.gimmick;
    if (this.P.mon.hp > 0 && g === 'aldente') { this.P.mon.hp = Math.max(0, this.P.mon.hp - Math.max(1, Math.floor(this.P.mon.st[0] / 16))); await this.hpWait(); await this.msg('알덴테 면발이 ' + ul(monName(this.P.mon)) + ' 조이고 있다!', { auto: 700 }); }
    if (this.F.mon.hp > 0 && g === 'aging') { let up = false; for (const k of ['def', 'spd']) if (this.F.stg[k] < 6) { this.F.stg[k]++; up = true; } if (up) await this.msg('숙성이 진행되었다! 파르마돈의 방어와 특수방어가 올랐다!', { auto: 900 }); }
    if (this.F.mon.hp > 0 && g === 'oil' && this.F.mon.hp < this.F.mon.st[0]) { this.F.mon.hp = Math.min(this.F.mon.st[0], this.F.mon.hp + Math.floor(this.F.mon.st[0] / 16)); await this.hpWait(); await this.msg('올레오라는 황금 기름으로 체력을 회복했다!', { auto: 800 }); }
    if (g === 'eruption' && this.P.mon.hp > 0 && !this.P.types.includes('fire')) { this.P.mon.hp = Math.max(0, this.P.mon.hp - Math.max(1, Math.floor(this.P.mon.st[0] / 16))); await this.hpWait(); await this.msg('화산탄이 ' + josa(monName(this.P.mon), '에게', '에게') + ' 쏟아진다!', { auto: 700 }); }
    if (this.o.boss === 2 && this.F.mon.hp > 0) {
      const leg = G.version === 'spear' ? ['란체아', '천공의 창'] : ['마제스타', '대지의 철퇴'];
      await this.msg(josa(leg[0], '의', '의') + ' ' + leg[1] + '!', { auto: 700 }); Sfx.play('super'); await this.blink('f');
      this.F.mon.hp = Math.max(0, this.F.mon.hp - Math.floor(this.F.mon.st[0] / 8)); await this.hpWait();
    }
    await this.checkFaints();
  }
  // ---- 기절 처리 ----
  async checkFaints() {
    if (this.F.mon.hp <= 0 && !this.F.dead) {
      this.F.dead = true;
      await this.faintAnim('f');
      await this.msg((this.o.wild ? '야생 ' : '상대 ') + josa(monName(this.F.mon), '은', '는') + ' 쓰러졌다!');
      await this.giveExp(this.F.mon);
      if (this.o.wild) {
        if (this.o.raid) { await this.raidCatch(); return true; }
        this.result = 'win'; return true;
      }
      if (this.fi < this.foes.length - 1) {
        this.fi++; const tr = TRAINERS[this.o.trainer];
        this.F = new Battler(this.foes[this.fi], 'f'); this.hpShow.f = this.F.mon.hp; this.anim.f = { x: 0, y: 0, vis: 0, sc: 1, flash: 0, slide: 0 };
        G.seen[this.F.mon.sp] = 1;
        await this.msg(josa(tr.name, '은', '는') + ' ' + ul(monName(this.F.mon)) + ' 내보내려 한다!');
        if (this.P.mon.hp > 0 && G.opt.shift && this.party.filter(m => m.hp > 0).length > 1) { if (await ask('포켓몬을 교체하겠습니까?')) { const idx = await openParty({ battle: this, mode: 'switch' }); if (idx >= 0) await this.switchTo(idx, false); } }
        Sfx.play('ball'); await this.appear('f'); await this.foeAutoDimini();
        if (this.P.mon.hp > 0) return false;
      } else {
        const tr = TRAINERS[this.o.trainer];
        this.result = 'win'; this.showTrainer = true; this.anim.f.vis = 1;
        await this.msg(wa(tr.name) + '의 승부에서 이겼다!');
        if (tr.lose) await this.msg('"' + tr.lose + '"');
        const money = (this.foes[this.foes.length - 1].lv) * (tr.money || (this.o.leader ? 120 : 45));
        G.money += money; await this.msg(money + '원을 받았다!');
        return true;
      }
    }
    if (this.P.mon.hp <= 0 && !this.P.dead) {
      this.P.dead = true; this.P.dimini = 0;
      await this.faintAnim('p');
      await this.msg(josa(monName(this.P.mon), '은', '는') + ' 쓰러졌다!');
      if (!this.party.some(m => m.hp > 0)) { this.result = 'lose'; await this.msg('싸울 수 있는 포켓몬이 없다…'); await this.msg('눈앞이 캄캄해졌다!'); return true; }
      let idx = -1; while (idx < 0) idx = await openParty({ battle: this, mode: 'force' });
      await this.switchTo(idx, false);
    }
    return this.result != null;
  }
  async switchTo(idx, voluntary) {
    if (voluntary && this.P.mon.hp > 0) { await this.msg(monName(this.P.mon) + ', 돌아와!', { auto: 500 }); const a = this.anim.p; for (let i = 0; i < 8; i++) { a.sc = 1 - i * 0.12; await wait(16); } }
    const keepDimini = this.o.boss === 2 && this.P.dimini;
    this.pi = idx; this.P = new Battler(this.party[idx], 'p'); this.hpShow.p = this.P.mon.hp; this.anim.p = { x: 0, y: 0, vis: 1, sc: 1, flash: 0, slide: 0 };
    if (this.o.boss === 2) this.P.dimini = 99;
    this.participants.add(this.P.mon.uid);
    Sfx.play('ball'); await this.msg('가랏! ' + monName(this.P.mon) + '!', { auto: 500 }); await this.appear('p');
  }
  // ---- 경험치 ----
  async giveExp(foe) {
    if (this.o.boss === 1) return;
    const sp = SPECIES[foe.sp]; const base = sp.exp * (foe.inf ? 3 : 1);
    const gain = Math.max(1, Math.floor(base * foe.lv / 7 * (this.o.trainer ? 1.5 : 1) * 0.85));
    for (const m of this.party) {
      if (m.hp <= 0 || m.lv >= 100) continue;
      const part = this.participants.has(m.uid); const g = part ? gain : Math.floor(gain / 2);
      if (part) await this.msg(josa(monName(m), '은', '는') + ' ' + g + ' 경험치를 얻었다!', { auto: 800 });
      m.exp += g;
      while (m.lv < 100 && m.exp >= expAt(m.lv + 1)) {
        m.lv++; recalc(m); Sfx.play('lvl');
        await this.msg(josa(monName(m), '의', '의') + ' 레벨이 ' + m.lv + '(으)로 올랐다!'.replace('(으)로', m.lv % 10 === 0 || [3,6].includes(m.lv % 10) ? '으로' : '로'));
        await learnNewMoves(m, this);
        const sp2 = SPECIES[m.sp]; if (sp2.evo && m.lv >= sp2.evo[1] && !this.evolveQ.includes(m)) this.evolveQ.push(m);
      }
    }
    this.participants = new Set([this.P.mon.uid]);
  }
  // ---- 볼 ----
  async throwBall(itemId) {
    const it = ITEMS[itemId]; G.bag[itemId]--; if (G.bag[itemId] <= 0) delete G.bag[itemId];
    await this.msg(josa(G.name, '은', '는') + ' ' + ul(it.name) + ' 던졌다!', { auto: 500 });
    const ok = await this.ballAnim(itemId, () => {
      if (this.o.boss === 1) return -1;
      const m = this.F.mon, sp = SPECIES[m.sp];
      if (itemId === 'masterball' || this.o.tutorial) return 4;
      let a = ((3 * m.st[0] - 2 * m.hp) * sp.rate * it.rate) / (3 * m.st[0]);
      if (m.status === 'slp' || m.status === 'frz') a *= 2.5; else if (m.status) a *= 1.5;
      if (this.o.raid) a *= 2;
      const p = Math.min(1, a / 255); const shakeP = Math.pow(p, 0.25);
      let s = 0; while (s < 4 && Math.random() < shakeP) s++; return s;
    });
    if (ok === -1) { await this.msg('다이노미니가 볼을 튕겨 냈다! 잡을 수 없다!'); return; }
    if (ok >= 4) { await this.caught(itemId); return; }
    await this.msg(['안 돼! 포켓몬이 볼에서 나와 버렸다!', '아앗! 잡았다고 생각했는데!', '아깝다! 조금만 더!', '으윽! 거의 잡았는데!'][ok]);
  }
  async ballAnim(itemId, rollFn) {
    const col = { pokeball: '#e83a3a', greatball: '#3a7ae0', ultraball: '#2a2a2a', masterball: '#8a3ac8' }[itemId];
    Sfx.play('ball');
    const sx = 50, sy = 120, ex = 188, ey = 40;
    for (let i = 0; i <= 30; i++) { const t = i / 30; this.ball = { x: sx + (ex - sx) * t, y: sy + (ey - sy) * t - Math.sin(t * Math.PI) * 50, col }; await wait(16); }
    this.anim.f.vis = 0; this.ball.y = ey; await wait(200);
    for (let i = 0; i < 10; i++) { this.ball.y = ey + i * 2.8; await wait(16); }
    const s = rollFn();
    if (s < 0) { this.anim.f.vis = 1; this.ball = null; return -1; }
    for (let k = 0; k < Math.min(3, s); k++) { await wait(350); Sfx.play('shake'); for (let i = 0; i < 8; i++) { this.ball.x = ex + Math.sin(i / 7 * Math.PI * 2) * 3; await wait(20); } this.ball.x = ex; }
    await wait(400);
    if (s >= 4) { Sfx.play('catch'); for (let i = 0; i < 8; i++) this.sparkles.push({ x: ex + rnd(-12, 12), y: ey + 28 + rnd(-10, 6), c: '#ffe36a', life: 700 }); await wait(500); return 4; }
    this.ball = null; this.anim.f.vis = 1; await this.appear('f'); return s;
  }
  async caught(itemId) {
    const m = this.F.mon; m.status = null; this.ball = null;
    await this.msg('신난다! ' + ul(monName(m)) + ' 잡았다!');
    G.caught[m.sp] = 1; G.seen[m.sp] = 1;
    if (this.F.dimini && this.o.raid) { /* 레이드 포켓몬은 원래 크기로 */ }
    if (m.inf) { m.inf = false; m.lv = 70; recalc(m); healMon(m); }
    await addMonToParty(m, this);
    this.result = 'caught';
  }
  async raidCatch() {
    const m = this.F.mon; m.hp = Math.max(1, Math.floor(m.st[0] * 0.3)); this.F.dimini = 0;
    this.anim.f.vis = 1; this.anim.f.slide = 0; await this.appear('f');
    await this.msg(josa(monName(m), '의', '의') + ' 다이미니가 풀렸다! 지금이 잡을 기회다!');
    const balls = Object.keys(G.bag).filter(k => ITEMS[k].kind === 'ball' && G.bag[k] > 0);
    if (!balls.length) { await this.msg('그런데 볼이 하나도 없다…'); this.result = 'win'; return; }
    const r = await menu(balls.map(k => ITEMS[k].name + ' ×' + G.bag[k]).concat(['포기한다']), { x: 140, y: 60 });
    if (r < 0 || r >= balls.length) { await this.msg(josa(monName(m), '은', '는') + ' 어딘가로 사라졌다…'); this.result = 'win'; return; }
    await this.throwBall(balls[r]);
    if (!this.result) { await this.msg(josa(monName(m), '은', '는') + ' 빛과 함께 사라졌다…'); this.result = 'win'; }
  }
}

// ===== 행동 메뉴 =====
class ActionMenu {
  constructor(b) { this.b = b; this.i = b.lastAct || 0; }
  update() {
    const i = this.i;
    if (Input.r('left') && i % 2) this.i--; if (Input.r('right') && !(i % 2)) this.i++;
    if (Input.r('up') && i > 1) this.i -= 2; if (Input.r('down') && i < 2) this.i += 2;
    if (this.i !== i) Sfx.play('sel');
    if (Input.p('a')) { Sfx.play('ok'); this.b.lastAct = this.i; UI.close(this, this.i); }
  }
  draw() {
    box(0, 144, 256, 48, 'battle');
    txt(josa(monName(this.b.P.mon), '은', '는'), 11, 151, '#f8f8f8', 11); txt('무엇을 할까?', 11, 167, '#f8f8f8', 11);
    box(130, 144, 126, 48);
    ['싸운다', '가방', '포켓몬', '도망간다'].forEach((s, k) => { const x = 146 + (k % 2) * 54, y = 152 + Math.floor(k / 2) * 16; txt(s, x, y, '#404048', 11); if (k === this.i) cursor(x - 8, y + 2); });
  }
}
class MoveMenu {
  constructor(b) { this.b = b; this.i = 0; this.mv = b.P.mon.moves; }
  update() {
    const n = this.mv.length, i = this.i;
    if (Input.r('left') && i % 2) this.i--; if (Input.r('right') && !(i % 2) && i + 1 < n) this.i++;
    if (Input.r('up') && i > 1) this.i -= 2; if (Input.r('down') && i + 2 < n) this.i += 2;
    if (this.i !== i) Sfx.play('sel');
    if (Input.p('menu') && this.b.canDimini()) { this.b.wantDimini = !this.b.wantDimini; Sfx.play(this.b.wantDimini ? 'mini' : 'sel'); }
    if (Input.p('b')) { Sfx.play('sel'); UI.close(this, -1); return; }
    if (Input.p('a')) {
      if (this.mv.every(m => m.pp <= 0)) { UI.close(this, 'struggle'); return; }
      if (this.mv[this.i].pp <= 0) { Sfx.play('no'); return; }
      Sfx.play('ok'); UI.close(this, this.i);
    }
  }
  draw() {
    const P = this.b.P, gm = this.b.wantDimini || P.dimini;
    box(0, 144, 172, 48); box(172, 144, 84, 48);
    this.mv.forEach((m, k) => {
      const M = gm && P.mon.mini && SPECIES[P.mon.sp].gm ? this.b.moveFor({ dimini: 1, mon: P.mon, sp: SPECIES[P.mon.sp] }, m.id) : MOVES[m.id];
      const x = 16 + (k % 2) * 78, y = 153 + Math.floor(k / 2) * 16;
      txt(M.name, x, y, m.pp ? '#404048' : '#a0a0a0', 9); if (k === this.i) cursor(x - 8, y + 1);
    });
    for (let k = this.mv.length; k < 4; k++) txt('-', 16 + (k % 2) * 78, 153 + Math.floor(k / 2) * 16, '#a0a0a0', 9);
    const m = this.mv[this.i]; const M = MOVES[m.id];
    txt('PP', 181, 152, '#404048', 9); txt(m.pp + '/' + M.pp, 246, 152, m.pp <= M.pp / 4 ? '#e05040' : '#404048', 9, 'right');
    txt('타입/', 181, 168, '#404048', 9); txt(TYPES[M.type].n, 246, 168, '#404048', 9, 'right');
    if (this.b.canDimini()) {
      const on = this.b.wantDimini; box(0, 124, 132, 20);
      txt('C키' + ': 다이미니 ' + (on ? 'ON' : 'OFF'), 9, 130, on ? '#1a8aa8' : '#707078', 9);
      if (on && (Date.now() / 200 | 0) % 2) { rect(122, 132, 3, 3, '#8af0ff'); }
    }
  }
}
// ===== 기술 배우기 / 진화 =====
async function learnNewMoves(m, battle) {
  const sp = SPECIES[m.sp];
  for (const [lv, id] of sp.learn) {
    if (lv !== m.lv || m.moves.some(x => x.id === id)) continue;
    await learnMove(m, id);
  }
}
async function learnMove(m, id) {
  const M = MOVES[id];
  if (m.moves.length < 4) { m.moves.push({ id, pp: M.pp }); Sfx.play('lvl'); await say(josa(monName(m), '은', '는') + ' ' + ul(M.name) + ' 배웠다!'); return true; }
  await say(josa(monName(m), '은', '는') + ' ' + ul(M.name) + ' 배우고 싶다… 하지만 기술을 4개 알고 있다.');
  if (!(await ask('다른 기술을 잊게 하겠습니까?'))) { await say(josa(monName(m), '은', '는') + ' ' + ul(M.name) + ' 배우지 않았다.'); return false; }
  const r = await menu(m.moves.map(x => MOVES[x.id].name + ' (' + TYPES[MOVES[x.id].type].n + ')').concat([M.name + ' (새 기술)']), { x: 120, y: 30 });
  if (r < 0 || r === 4) { await say(josa(monName(m), '은', '는') + ' ' + ul(M.name) + ' 배우지 않았다.'); return false; }
  const old = MOVES[m.moves[r].id].name; m.moves[r] = { id, pp: M.pp };
  await say('하나, 둘의… 짠! ' + josa(monName(m), '은', '는') + ' ' + ul(old) + ' 깨끗이 잊었다!'); await say('그리고 ' + ul(M.name) + ' 배웠다!');
  return true;
}
const SilCache = new Map();
function silhouette(img, col) {
  const k = img; if (SilCache.has(k)) return SilCache.get(k);
  const [c, x] = mkCanvas(img.width, img.height); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, img.width, img.height);
  SilCache.set(k, c); return c;
}
class EvoScene {
  constructor(m, to) { this.m = m; this.to = to; this.t = 0; this.done = false; this.cancel = false; }
  update(dt) { this.t += dt; if (Input.p('b') && this.t < 3200) this.cancel = true; }
  draw() {
    rect(0, 0, W, H, '#101420');
    const ph = Math.min(1, this.t / 3200); const sw = Math.sin(this.t / Math.max(40, 260 - ph * 220)) > 0;
    const showNew = this.done ? !this.cancel : sw && ph > 0.15;
    const img = buildSprite(showNew ? this.to : this.m.sp, { shiny: this.m.shiny });
    const flash = ph > 0.15 && ph < 1 && !this.done;
    ctx.drawImage(flash ? silhouette(img, '#ffffff') : img, 80, 24, 96, 96);
    if (flash) { ctx.globalAlpha = 0.15 + 0.15 * sw; rect(0, 0, W, 144, '#ffffff'); ctx.globalAlpha = 1; }
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + this.t / 500; const r = 50 - (this.t / 40) % 50; rect(128 + Math.cos(a) * r, 72 + Math.sin(a) * r, 2, 2, '#ffe8a0'); }
  }
}
async function evolve(m) {
  const sp = SPECIES[m.sp]; if (!sp.evo) return;
  const to = sp.evo[0];
  const scene = new EvoScene(m, to); const prev = Game.scene; Game.scene = scene;
  await say('어라…? ' + iga(monName(m)) + ' 모습이…!');
  await wait(3300);
  if (scene.cancel) { scene.done = true; await say('어라…? ' + josa(monName(m), '의', '의') + ' 변화가 멈췄다!'); Game.scene = prev; return; }
  scene.done = true; Sfx.play('catch');
  const oldName = monName(m); m.sp = to; recalc(m); G.seen[to] = G.caught[to] = 1;
  await say('축하합니다! ' + josa(oldName, '은', '는') + ' ' + ro(SPECIES[to].name) + ' 진화했다!');
  for (const [lv, id] of SPECIES[to].learn) if (lv === m.lv && !m.moves.some(x => x.id === id)) await learnMove(m, id);
  Game.scene = prev;
}
async function addMonToParty(m) {
  if (G.party.length < 6) { G.party.push(m); return; }
  G.box.push(m); await say(josa(monName(m), '은', '는') + ' PC 박스로 전송되었다!');
}
