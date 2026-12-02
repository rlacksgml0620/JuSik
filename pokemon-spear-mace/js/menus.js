'use strict';
// ===== 공용 화면들 =====
function typeTag(t, x, y, w = 34) { rect(x, y, w, 10, TYPES[t].c); rect(x, y + 9, w, 1, shade(TYPES[t].c, -0.3)); txt(TYPES[t].n, x + w / 2, y + 1, '#fff', 7, 'center', 'rgba(0,0,0,0.35)'); }
function monIcon(m, x, y, size = 32) { y -= 3; const img = buildSprite(m.sp || m, { shiny: m.shiny }); ctx.drawImage(img, x, y, size, size); }
function bgPanel(c1, c2) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c1 || THEME.bg2); g.addColorStop(1, c2 || THEME.bg1); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }

// ---------- 파티 ----------
class PartyScreen {
  constructor(o) { this.o = o; this.i = o.battle ? Math.max(0, G.party.findIndex(m => m.hp > 0 && m !== o.battle.P.mon)) : 0; this.msg = o.msg || (o.mode === 'force' ? '다음 포켓몬을 골라 주세요.' : o.mode === 'item' ? '누구에게 사용할까요?' : '포켓몬을 골라 주세요.'); this.swap = -1; }
  update() {
    const n = G.party.length + 1; const old = this.i;
    if (Input.r('up')) this.i = (this.i + n - 1) % n; if (Input.r('down')) this.i = (this.i + 1) % n;
    if (old !== this.i) Sfx.play('sel');
    if (Input.p('b')) { if (this.swap >= 0) { this.swap = -1; return; } if (this.o.mode !== 'force') { Sfx.play('sel'); UI.close(this, -1); } return; }
    if (Input.p('a')) {
      Sfx.play('ok');
      if (this.i === G.party.length) { if (this.o.mode !== 'force') UI.close(this, -1); return; }
      if (this.swap >= 0) { const a = G.party[this.swap]; G.party[this.swap] = G.party[this.i]; G.party[this.i] = a; this.swap = -1; return; }
      this.choose(this.i);
    }
  }
  async choose(i) {
    const m = G.party[i], b = this.o.battle;
    this.busy = true;
    if (this.o.mode === 'item') { UI.close(this, i); return; }
    const opts = b ? ['교체한다', '강함을 본다', '그만둔다'] : ['강함을 본다', '순서 바꾸기', '그만둔다'];
    const r = await menu(opts, { x: 172, y: 100 });
    if (b) {
      if (r === 0) {
        if (m.hp <= 0) { await say(josa(monName(m), '은', '는') + ' 싸울 수 있는 상태가 아니다!'); return; }
        if (b.P.mon === m) { await say(josa(monName(m), '은', '는') + ' 이미 나와 있다!'); return; }
        UI.close(this, i); return;
      }
      if (r === 1) await UI.push(new SummaryScreen(i));
    } else {
      if (r === 0) await UI.push(new SummaryScreen(i));
      if (r === 1) this.swap = i;
    }
  }
  draw() {
    bgPanel('#3a5a8a', '#1a2a4a');
    G.party.forEach((m, k) => {
      const y = 4 + k * 23, sel = k === this.i;
      rect(4, y, 248, 21, sel ? THEME.accent : (this.swap === k ? '#8af0ff' : '#e8eef8')); rect(5, y + 1, 246, 19, m.hp > 0 ? (sel ? '#fff8d8' : '#f6f8fc') : '#e8c8c8');
      monIcon(m, 6, y - 4, 26);
      txt(monName(m), 36, y + 3, '#222', 8); txt('Lv' + m.lv, 112, y + 3, '#444', 7);
      if (m.mini && SPECIES[m.sp].gm) txt('✦', 104, y + 3, '#d8a020', 7, 'left', null);
      if (m.status) { rect(36, y + 13, 16, 6, STATUS_COL[m.status]); txt(STATUS_KO[m.status], 44, y + 12, '#fff', 5, 'center', null); }
      hpBar(150, y + 5, 70, m.hp / m.st[0]); txt(m.hp + '/' + m.st[0], 246, y + 11, '#333', 7, 'right');
      SPECIES[m.sp].types.forEach((t, j) => { rect(60 + j * 22, y + 13, 20, 6, TYPES[t].c); });
    });
    const y = 4 + G.party.length * 23; rect(170, y + 2, 82, 16, this.i === G.party.length ? THEME.accent : '#e8eef8'); txt('그만두기', 211, y + 5, '#222', 8, 'center');
    box(2, 160, 252, 30); txt(this.swap >= 0 ? '어느 포켓몬과 바꿀까요?' : this.msg, 12, 170, '#222', 9);
  }
}
function openParty(o) { return UI.push(new PartyScreen(o)); }

// ---------- 강함 보기 ----------
class SummaryScreen {
  constructor(i) { this.i = i; this.page = 0; }
  update() {
    const n = G.party.length;
    if (Input.r('up')) { this.i = (this.i + n - 1) % n; Sfx.play('sel'); } if (Input.r('down')) { this.i = (this.i + 1) % n; Sfx.play('sel'); }
    if (Input.r('left') || Input.r('right')) { this.page = 1 - this.page; Sfx.play('sel'); }
    if (Input.p('a') || Input.p('b')) { Sfx.play('sel'); UI.close(this); }
  }
  draw() {
    const m = G.party[this.i], sp = SPECIES[m.sp];
    bgPanel(shade(TYPES[sp.types[0]].c, 0.2), shade(TYPES[sp.types[0]].c, -0.45));
    rect(0, 0, W, 16, 'rgba(0,0,0,0.35)'); txt(this.page ? '기술' : '포켓몬 정보', 8, 4, '#fff', 8); txt('◀ ▶', 248, 4, '#fff', 7, 'right');
    rect(6, 22, 92, 92, 'rgba(255,255,255,0.85)');
    ctx.drawImage(buildSprite(m.sp, { shiny: m.shiny }), 20, 34, 64, 64);
    if (m.shiny) txt('★', 90, 24, '#e8a020', 8, 'left', null);
    txt('No.' + String(sp.no).padStart(3, '0'), 8, 118, '#fff', 7); txt(monName(m), 8, 128, '#fff', 9);
    txt('Lv' + m.lv, 96, 128, '#fff', 8, 'right');
    sp.types.forEach((t, j) => typeTag(t, 8 + j * 38, 142));
    if (m.mini && sp.gm) { rect(8, 156, 90, 12, '#e8b83a'); txt('다이미니미 가능', 53, 158, '#3a2a0a', 7, 'center', null); }
    box(104, 20, 148, 168);
    if (!this.page) {
      const names = ['HP', '공격', '방어', '특수공격', '특수방어', '스피드'];
      names.forEach((n, k) => { txt(n, 114, 30 + k * 14, '#444', 8); txt(k === 0 ? m.hp + '/' + m.st[0] : String(m.st[k]), 240, 30 + k * 14, '#222', 8, 'right'); rect(114, 40 + k * 14, 126 * Math.min(1, sp.base[k] / 160), 1, TYPES[sp.types[0]].c); });
      txt('경험치 ' + m.exp, 114, 118, '#444', 7);
      txt('다음 레벨까지 ' + Math.max(0, expAt(m.lv + 1) - m.exp), 114, 128, '#444', 7);
      if (m.status) txt('상태: ' + STATUS_KO[m.status], 114, 140, STATUS_COL[m.status], 8);
      const lines = wrapText(sp.dex, 128, 7); lines.slice(0, 3).forEach((l, k) => txt(l, 114, 152 + k * 10, '#555', 7));
    } else {
      m.moves.forEach((mv, k) => {
        const M = MOVES[mv.id], y = 28 + k * 38;
        typeTag(M.type, 112, y, 30); txt(M.name, 148, y, '#222', 9);
        txt((M.cat === 'p' ? '물리' : M.cat === 's' ? '특수' : '변화') + '  위력 ' + (M.power || '-') + '  명중 ' + (M.acc || '-'), 112, y + 13, '#555', 7);
        txt('PP ' + mv.pp + '/' + M.pp, 244, y + 13, '#555', 7, 'right');
      });
      if (sp.gm) { const G2 = MOVES[sp.gm]; txt('다이미니미 기술: ' + G2.name, 112, 178, m.mini ? '#a87a10' : '#aaa', 7); }
    }
  }
}

// ---------- 가방 ----------
class BagScreen {
  constructor(o) { this.o = o; this.i = o.battle ? Math.max(0, G.party.findIndex(m => m.hp > 0 && m !== o.battle.P.mon)) : 0; this.scroll = 0; this.refresh(); }
  refresh() { this.items = Object.keys(G.bag).filter(k => G.bag[k] > 0 && (!this.o.battle || ['ball', 'heal', 'revive', 'cure', 'pp'].includes(ITEMS[k].kind))); }
  update() {
    const n = this.items.length + 1, old = this.i;
    if (Input.r('up')) this.i = (this.i + n - 1) % n; if (Input.r('down')) this.i = (this.i + 1) % n;
    if (old !== this.i) Sfx.play('sel');
    if (this.i < this.scroll) this.scroll = this.i; if (this.i >= this.scroll + 9) this.scroll = this.i - 8;
    if (Input.p('b') || (Input.p('a') && this.i === this.items.length)) { Sfx.play('sel'); UI.close(this, null); return; }
    if (Input.p('a')) { Sfx.play('ok'); UI.close(this, this.items[this.i]); }
  }
  draw() {
    bgPanel('#c89a5a', '#6a4a2a');
    rect(4, 4, 92, 132, 'rgba(255,255,255,0.15)'); txt('가방', 50, 10, '#fff', 10, 'center');
    ctx.fillStyle = '#8a5a2a'; ctx.fillRect(28, 36, 44, 46); ctx.fillStyle = '#a8743a'; ctx.fillRect(30, 38, 40, 42); ctx.fillStyle = THEME.main; ctx.fillRect(30, 50, 40, 6);
    txt(G.money.toLocaleString() + '원', 50, 92, '#fff', 8, 'center');
    box(100, 4, 152, 138);
    const list = this.items.concat(['__close']);
    for (let r = 0; r < 9; r++) {
      const k = this.scroll + r; const it = list[k]; if (!it) break; const y = 11 + r * 14;
      if (it === '__close') txt('닫기', 116, y, '#222', 8); else { txt(ITEMS[it].name, 116, y, '#222', 8); txt('×' + G.bag[it], 244, y, '#444', 8, 'right'); }
      if (k === this.i) cursor(106, y + 2);
    }
    box(2, 146, 252, 44);
    const cur = this.items[this.i]; if (cur) wrapText(ITEMS[cur].desc, 230, 8).forEach((l, k) => txt(l, 12, 154 + k * 13, '#222', 8));
  }
}
async function openBag(battle) {
  while (true) {
    const it = await UI.push(new BagScreen({ battle }));
    if (!it) return null;
    const I = ITEMS[it];
    if (I.kind === 'ball') {
      if (!battle) { await say('지금은 사용할 수 없다.'); continue; }
      if (!battle.o.wild) { await say('남의 포켓몬을 뺏으면 도둑이야!'); continue; }
      if (battle.o.raid) { await say('다이미니한 포켓몬은 볼을 튕겨 낸다! 먼저 쓰러뜨려야 한다.'); continue; }
      if (G.party.length >= 6 && G.box.length >= 300) { await say('더 이상 포켓몬을 가질 수 없다!'); continue; }
      return { k: 'ball', item: it };
    }
    if (I.kind === 'key') { await say(I.desc); continue; }
    const idx = await openParty({ battle, mode: 'item', msg: ul(I.name) + ' 누구에게 쓸까요?' });
    if (idx < 0) continue;
    const ok = await useItemOn(it, G.party[idx], battle);
    if (ok && battle) return { k: 'item' };
  }
}
async function useItemOn(it, m, battle) {
  const I = ITEMS[it]; const nm = monName(m); let ok = false;
  if (I.kind === 'heal') { if (m.hp <= 0) await say(josa(nm, '은', '는') + ' 기절해 있다!'); else if (m.hp >= m.st[0] && !(I.cure && m.status)) await say('효과가 없을 것 같다.'); else { const h = Math.min(I.hp, m.st[0] - m.hp); m.hp += h; if (I.cure) m.status = null; Sfx.play('heal'); await say(josa(nm, '의', '의') + ' HP가 ' + h + ' 회복되었다!'); ok = true; } }
  else if (I.kind === 'revive') { if (m.hp > 0) await say('효과가 없을 것 같다.'); else { m.hp = Math.floor(m.st[0] / 2); Sfx.play('heal'); await say(josa(nm, '은', '는') + ' 기운을 되찾았다!'); ok = true; } }
  else if (I.kind === 'cure') { if (!m.status) await say('효과가 없을 것 같다.'); else { m.status = null; Sfx.play('heal'); await say(josa(nm, '은', '는') + ' 건강해졌다!'); ok = true; } }
  else if (I.kind === 'pp') { m.moves.forEach(x => x.pp = Math.min(MOVES[x.id].pp, x.pp + 10)); Sfx.play('heal'); await say(josa(nm, '의', '의') + ' PP가 회복되었다!'); ok = true; }
  else if (I.kind === 'candy') { if (m.lv >= 100) await say('효과가 없을 것 같다.'); else { m.lv++; m.exp = Math.max(m.exp, expAt(m.lv)); recalc(m); Sfx.play('lvl'); await say(josa(nm, '의', '의') + ' 레벨이 올랐다! (Lv.' + m.lv + ')'); await learnNewMoves(m); const sp = SPECIES[m.sp]; if (sp.evo && m.lv >= sp.evo[1]) await evolve(m); ok = true; } }
  else if (I.kind === 'soup') { const sp = SPECIES[m.sp]; if (!sp.gm) await say(josa(nm, '은', '는') + ' 다이미니미할 수 없는 포켓몬이다.'); else if (m.mini) await say('이미 다이미니미할 수 있다!'); else { m.mini = true; Sfx.play('mini'); await say(josa(nm, '은', '는') + ' 미니미수프를 맛있게 먹었다! 이제 다이미니미할 수 있다!'); ok = true; } }
  if (ok && I.kind !== 'key') { G.bag[it]--; if (G.bag[it] <= 0) delete G.bag[it]; if (battle && battle.P.mon === m) battle.hpShow.p = m.hp; }
  return ok;
}

// ---------- 상점 ----------
async function shop() {
  const list = ['pokeball', 'potion', 'fullheal'];
  if (G.badges >= 1) list.push('greatball', 'superpotion');
  if (G.badges >= 3) list.push('revive', 'hyperpotion');
  if (G.badges >= 5) list.push('ultraball', 'ether');
  if (G.badges >= 6) list.push('maxpotion');
  await say('어서 오세요! 무엇을 찾으세요?');
  while (true) {
    const r = await menu(list.map(k => ITEMS[k].name + '  ' + ITEMS[k].price + '원').concat(['그만두기']), { x: 104, y: 4, under: () => { box(4, 4, 96, 24); txt(G.money.toLocaleString() + '원', 52, 11, '#222', 8, 'center'); } });
    if (r < 0 || r === list.length) break;
    const it = list[r], price = ITEMS[it].price;
    const max = Math.min(99, Math.floor(G.money / price));
    if (max <= 0) { await say('돈이 모자라요!'); continue; }
    const q = await UI.push(new QtyBox(max, price));
    if (q <= 0) continue;
    G.money -= q * price; G.bag[it] = (G.bag[it] || 0) + q; Sfx.play('ok');
    await say(ITEMS[it].name + ' ' + q + '개를 샀다!');
    if (it === 'pokeball' && q >= 10) { G.bag.pokeball++; await say('덤으로 몬스터볼 1개를 더 드릴게요!'); }
  }
  await say('또 오세요!');
}
class QtyBox {
  constructor(max, price) { this.n = 1; this.max = max; this.price = price; }
  update() { if (Input.r('up')) this.n = this.n % this.max + 1; if (Input.r('down')) this.n = (this.n + this.max - 2) % this.max + 1; if (Input.r('right')) this.n = Math.min(this.max, this.n + 10); if (Input.r('left')) this.n = Math.max(1, this.n - 10); if (Input.p('a')) { Sfx.play('ok'); UI.close(this, this.n); } if (Input.p('b')) UI.close(this, 0); }
  draw() { box(140, 100, 112, 40); txt('× ' + this.n, 150, 108, '#222', 10); txt((this.n * this.price).toLocaleString() + '원', 244, 124, '#222', 8, 'right'); txt('▲▼', 232, 108, THEME.main, 8); }
}

// ---------- PC ----------
async function usePC() {
  await say(josa(G.name, '은', '는') + ' PC를 켰다!');
  while (true) {
    const r = await menu(['포켓몬 맡기기', '포켓몬 꺼내기', '그만두기'], { x: 140, y: 40 });
    if (r === 0) {
      if (G.party.length <= 1) { await say('파티에 포켓몬이 한 마리뿐이라 맡길 수 없다!'); continue; }
      const i = await openParty({ mode: 'item', msg: '어느 포켓몬을 맡길까요?' }); if (i < 0) continue;
      const m = G.party.splice(i, 1)[0]; healMon(m); G.box.push(m); await say(ul(monName(m)) + ' 박스에 맡겼다.');
    } else if (r === 1) {
      if (!G.box.length) { await say('박스에 포켓몬이 없다.'); continue; }
      if (G.party.length >= 6) { await say('파티가 가득 찼다!'); continue; }
      const k = await UI.push(new BoxList());
      if (k < 0) continue;
      const m = G.box.splice(k, 1)[0]; G.party.push(m); await say(ul(monName(m)) + ' 데리고 왔다.');
    } else break;
  }
}
class BoxList {
  constructor() { this.i = 0; this.scroll = 0; }
  update() {
    const n = G.box.length; const old = this.i;
    if (Input.r('up')) this.i = (this.i + n - 1) % n; if (Input.r('down')) this.i = (this.i + 1) % n;
    if (Input.r('left')) this.i = Math.max(0, this.i - 8); if (Input.r('right')) this.i = Math.min(n - 1, this.i + 8);
    if (old !== this.i) Sfx.play('sel');
    if (this.i < this.scroll) this.scroll = this.i; if (this.i >= this.scroll + 8) this.scroll = this.i - 7;
    if (Input.p('a')) { Sfx.play('ok'); UI.close(this, this.i); } if (Input.p('b')) UI.close(this, -1);
  }
  draw() {
    bgPanel('#4a7a5a', '#1a3a2a'); txt('PC 박스  (' + G.box.length + ')', 8, 6, '#fff', 9);
    for (let r = 0; r < 8; r++) { const k = this.scroll + r; const m = G.box[k]; if (!m) break; const y = 22 + r * 20; rect(6, y, 140, 18, k === this.i ? THEME.accent : '#e8f0e8'); monIcon(m, 8, y - 4, 22); txt(monName(m), 34, y + 5, '#222', 8); txt('Lv' + m.lv, 140, y + 5, '#444', 7, 'right'); }
    const m = G.box[this.i]; if (m) { rect(156, 22, 92, 92, 'rgba(255,255,255,0.85)'); ctx.drawImage(buildSprite(m.sp, { shiny: m.shiny }), 170, 36, 64, 64); SPECIES[m.sp].types.forEach((t, j) => typeTag(t, 160 + j * 40, 120)); }
  }
}

// ---------- 도감 ----------
class DexScreen {
  constructor() { this.i = 0; this.scroll = 0; this.detail = false; }
  update() {
    const n = DEX.length; const old = this.i;
    if (this.detail) { if (Input.p('a') || Input.p('b')) this.detail = false; if (Input.r('up')) this.i = (this.i + n - 1) % n; if (Input.r('down')) this.i = (this.i + 1) % n; return; }
    if (Input.r('up')) this.i = (this.i + n - 1) % n; if (Input.r('down')) this.i = (this.i + 1) % n;
    if (Input.r('left')) this.i = Math.max(0, this.i - 10); if (Input.r('right')) this.i = Math.min(n - 1, this.i + 10);
    if (old !== this.i) Sfx.play('sel');
    if (this.i < this.scroll) this.scroll = this.i; if (this.i >= this.scroll + 10) this.scroll = this.i - 9;
    if (Input.p('a') && G.seen[DEX[this.i]]) { Sfx.play('ok'); this.detail = true; }
    if (Input.p('b')) { Sfx.play('sel'); UI.close(this); }
  }
  draw() {
    bgPanel('#e84a3a', '#6a1410');
    const id = DEX[this.i], sp = SPECIES[id], seen = G.seen[id], caught = G.caught[id];
    if (this.detail) {
      rect(0, 0, W, H, '#f6f2ea'); rect(0, 0, W, 18, '#e84a3a'); txt('No.' + String(sp.no).padStart(3, '0') + '  ' + sp.name, 8, 4, '#fff', 9);
      rect(8, 24, 100, 100, '#fff'); ctx.drawImage(buildSprite(id), 10, 26, 96, 96);
      sp.types.forEach((t, j) => typeTag(t, 120 + j * 40, 28));
      const names = ['HP', '공', '방', '특공', '특방', '스피드'];
      if (caught) names.forEach((n, k) => { txt(n, 120, 46 + k * 12, '#555', 7); rect(148, 48 + k * 12, Math.min(96, sp.base[k] * 0.6), 6, TYPES[sp.types[0]].c); txt(String(sp.base[k]), 248, 46 + k * 12, '#333', 7, 'right'); });
      else txt('잡으면 자세한 정보가 기록된다.', 120, 50, '#888', 7);
      if (sp.ex) txt((sp.ex === 'spear' ? '스피어' : '메이스') + ' 버전에서 만날 수 있다', 8, 128, '#a85a2a', 7);
      if (sp.gm) txt('다이미니미 모습이 확인된 포켓몬', 130, 128, '#a87a10', 7);
      box(4, 138, 248, 52); wrapText(caught ? sp.dex : '???', 228, 8).slice(0, 3).forEach((l, k) => txt(l, 14, 146 + k * 13, '#222', 8));
      return;
    }
    const sc = Object.keys(G.seen).length, cc = Object.keys(G.caught).length;
    txt('비탈리아 도감', 8, 5, '#fff', 9); txt('발견 ' + sc + '  포획 ' + cc + ' / ' + DEX.length, 248, 6, '#fff', 7, 'right');
    rect(130, 22, 120, 120, '#f6f2ea'); if (seen) ctx.drawImage(buildSprite(id), 142, 34, 96, 96); else { ctx.globalAlpha = 0.25; ctx.drawImage(silhouette(buildSprite(id), '#000'), 142, 34, 96, 96); ctx.globalAlpha = 1; }
    for (let r = 0; r < 10; r++) {
      const k = this.scroll + r; const sid = DEX[k]; if (!sid) break; const y = 22 + r * 15;
      rect(6, y, 120, 14, k === this.i ? THEME.accent : '#f6f2ea');
      txt(String(k + 1).padStart(3, '0'), 10, y + 3, '#666', 7);
      txt(G.seen[sid] ? SPECIES[sid].name : '- - -', 30, y + 3, '#222', 8);
      if (G.caught[sid]) { ctx.fillStyle = '#e83a3a'; ctx.beginPath(); ctx.arc(120, y + 7, 3, 0, 7); ctx.fill(); }
    }
    txt('A: 자세히  ◀▶: 10칸 이동  B: 닫기', 128, 180, '#fff', 7, 'center');
  }
}

// ---------- 트레이너 카드 ----------
class CardScreen {
  update() { if (Input.p('a') || Input.p('b')) UI.close(this); }
  draw() {
    bgPanel(); box(12, 14, 232, 164);
    txt('트레이너 카드', 128, 22, THEME.dark, 10, 'center');
    ctx.drawImage(trainerBig('player'), 176, 40, 48, 60);
    const lines = [['이름', G.name], ['버전', THEMES[G.version].name], ['소지금', G.money.toLocaleString() + '원'], ['도감', Object.keys(G.caught).length + '마리 포획'], ['플레이 시간', Math.floor(G.time / 3600000) + '시간 ' + String(Math.floor(G.time / 60000) % 60).padStart(2, '0') + '분']];
    lines.forEach(([a, b], k) => { txt(a, 26, 42 + k * 16, '#666', 8); txt(b, 96, 42 + k * 16, '#222', 8); });
    txt('배지', 26, 130, '#666', 8);
    const order = Object.values(GYMS).sort((a, b) => a.n - b.n);
    order.forEach((gy, k) => { const x = 30 + k * 26, y = 146; const got = G.flags['gym_' + Object.keys(GYMS).find(id => GYMS[id] === gy)]; ctx.fillStyle = got ? gy.color : '#d8d8d8'; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 9, y); ctx.fill(); if (got) { ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, y - 4, 2, 2); } });
    if (G.flags.champion) txt('★ 비탈리아 챔피언 ★', 128, 162, THEME.accent, 9, 'center');
  }
}
