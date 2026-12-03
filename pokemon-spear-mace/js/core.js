'use strict';
// ===== 코어: 캔버스, 입력, 텍스트, 창, 위젯 =====
const W = 256, H = 192, SC = 3;
const cv = document.getElementById('game');
cv.width = W * SC; cv.height = H * SC;
const ctx = cv.getContext('2d');
function resetTf() { ctx.setTransform(SC, 0, 0, SC, 0, 0); ctx.imageSmoothingEnabled = false; }
resetTf();

const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('touch');
function fitCanvas() {
  const padH = isTouch ? 170 : 0;
  const aw = window.innerWidth - 8, ah = window.innerHeight - padH - 8;
  const s = Math.min(aw / W, ah / H);
  cv.style.width = Math.floor(W * s) + 'px';
  cv.style.height = Math.floor(H * s) + 'px';
}
window.addEventListener('resize', fitCanvas); fitCanvas();

// ----- 유틸 -----
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const chance = p => Math.random() < p;
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 받침 유무에 따라 조사 선택
function josa(word, a, b) {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return word + b;
  return word + (((c - 0xac00) % 28) ? a : b);
}
const ul = w => josa(w, '을', '를'), iga = w => josa(w, '이', '가'), eun = w => josa(w, '은', '는'), wa = w => josa(w, '과', '와'), ro = w => {
  const c = w.charCodeAt(w.length - 1); if (c < 0xac00 || c > 0xd7a3) return w + '로';
  const j = (c - 0xac00) % 28; return w + ((j && j !== 8) ? '으로' : '로');
};

// ----- 색 -----
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function shade(h, f) { const [r, g, b] = hex2rgb(h); return f < 0 ? rgb2hex(r * (1 + f), g * (1 + f), b * (1 + f)) : rgb2hex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f); }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }

// ----- 버전 테마 -----
const THEMES = {
  spear: { name: '스피어', ring: '#7aa0e0', ring2: '#c8dcf8', bring: '#6890c8', main: '#2f6fd6', dark: '#13306b', light: '#dbe9ff', accent: '#f0c94a', bg1: '#0b1d44', bg2: '#3f8ef0', text: '#14223f' },
  mace: { name: '메이스', ring: '#e08870', ring2: '#f8d0c0', bring: '#d07050', main: '#c43a2c', dark: '#5c1410', light: '#ffe2d8', accent: '#d99a3c', bg1: '#3a0d09', bg2: '#e0583f', text: '#3a1410' },
};
let THEME = THEMES.spear;

// ----- 입력 -----
const Input = {
  held: {}, pressed: {}, rep: {},
  keymap: { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    KeyZ: 'a', Space: 'a', Enter: 'a', KeyX: 'b', Escape: 'b', Backspace: 'b', KeyC: 'menu', KeyM: 'menu', KeyQ: 'menu' },
  down(k) { if (!this.held[k]) { this.pressed[k] = true; this.rep[k] = 0; } this.held[k] = true; },
  up(k) { this.held[k] = false; },
  frame(dt) {
    // 방향키 반복 입력(메뉴용)
    this.repeat = {};
    for (const k of ['up', 'down', 'left', 'right']) {
      if (this.pressed[k]) this.repeat[k] = true;
      else if (this.held[k]) { this.rep[k] += dt; if (this.rep[k] > 260) { this.repeat[k] = true; this.rep[k] = 260 - 70; } }
    }
  },
  clear() { this.pressed = {}; },
  p(k) { return !!this.pressed[k]; }, h(k) { return !!this.held[k]; }, r(k) { return !!(this.repeat && this.repeat[k]); },
};
const typing = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
window.addEventListener('keydown', e => {
  if (typing(e)) return;
  const k = Input.keymap[e.code]; if (!k) return; e.preventDefault(); Input.down(k);
});
window.addEventListener('keyup', e => { if (typing(e)) return; const k = Input.keymap[e.code]; if (k) Input.up(k); });
window.addEventListener('blur', () => { Input.held = {}; });
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); b.classList.add('on'); Input.down(k); Sfx.unlock(); };
  const off = e => { e.preventDefault(); b.classList.remove('on'); Input.up(k); };
  b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off, { passive: false });
  b.addEventListener('touchcancel', off, { passive: false });
  b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', off);
});

// ----- 효과음(WebAudio 간단 칩튠) -----
const Sfx = {
  ac: null, on: true,
  unlock() { if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.on = false; } } if (this.ac && this.ac.state === 'suspended') this.ac.resume(); },
  tone(freq, dur, type = 'square', vol = 0.05, slide = 0, delay = 0) {
    if (!this.on || !this.ac) return;
    const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.ac.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  play(n) {
    switch (n) {
      case 'sel': this.tone(880, 0.05); break;
      case 'ok': this.tone(660, 0.05); this.tone(990, 0.07, 'square', 0.05, 0, 0.05); break;
      case 'no': this.tone(220, 0.1, 'square', 0.05); break;
      case 'hit': this.tone(180, 0.12, 'sawtooth', 0.07, -120); break;
      case 'super': this.tone(240, 0.08, 'sawtooth', 0.08, -100); this.tone(120, 0.15, 'sawtooth', 0.08, -80, 0.06); break;
      case 'weak': this.tone(300, 0.08, 'triangle', 0.06, -100); break;
      case 'faint': this.tone(500, 0.5, 'square', 0.05, -460); break;
      case 'heal': for (let i = 0; i < 4; i++) this.tone(520 + i * 130, 0.08, 'triangle', 0.06, 0, i * 0.08); break;
      case 'lvl': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.1, 'square', 0.05, 0, i * 0.09)); break;
      case 'mini': for (let i = 0; i < 8; i++) this.tone(1600 - i * 120, 0.06, 'square', 0.04, 0, i * 0.05); break;
      case 'ball': this.tone(400, 0.15, 'square', 0.04, 300); break;
      case 'shake': this.tone(200, 0.06, 'square', 0.04); break;
      case 'catch': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.12, 'square', 0.05, 0, i * 0.1)); break;
      case 'bump': this.tone(90, 0.06, 'square', 0.04); break;
      case 'door': this.tone(330, 0.08, 'triangle', 0.06, 200); break;
      case 'alert': this.tone(1200, 0.08, 'square', 0.05); this.tone(1500, 0.1, 'square', 0.05, 0, 0.08); break;
      case 'boss': [110, 104, 98, 92].forEach((f, i) => this.tone(f, 0.35, 'sawtooth', 0.08, 0, i * 0.3)); break;
    }
  },
};
window.addEventListener('keydown', () => Sfx.unlock(), { once: true });
window.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });

// ----- 텍스트 -----
// 한글 도트 폰트(Galmuri, OFL) — 크기마다 설계 크기에 맞춰 선명하게 그린다
const FONT_FALLBACK = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
function fontFor(size) {
  if (size >= 18) return ['22px "GalmuriB11",' + FONT_FALLBACK, 22];
  if (size >= 10) return ['11px "GalmuriB11",' + FONT_FALLBACK, 11];
  if (size >= 8) return ['9px "Galmuri9",' + FONT_FALLBACK, 9];
  return ['7px "Galmuri7",' + FONT_FALLBACK, 7];
}
function setFont(size = 8) { ctx.font = fontFor(size)[0]; }
function lum(hex) { if (!hex || hex[0] !== '#') return 0.5; const [r, g, b] = hex2rgb(hex); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; }
function txt(s, x, y, color = '#404048', size = 8, align = 'left', shadow) {
  s = String(s); setFont(size); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  let w = ctx.measureText(s).width;
  let X = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  X = Math.round(X); const Y = Math.round(y);
  if (shadow === undefined) shadow = lum(color) < 0.55 ? '#d0d0c8' : '#606878';
  if (shadow) {
    ctx.fillStyle = shadow;
    if (fontFor(size)[1] >= 11) { ctx.fillText(s, X + 1, Y); ctx.fillText(s, X, Y + 1); }
    ctx.fillText(s, X + 1, Y + 1);
  }
  ctx.fillStyle = color; ctx.fillText(s, X, Y);
}
function wrapText(s, maxW, size = 8) {
  setFont(size); const out = [];
  for (const para of String(s).split('\n')) {
    let line = '';
    const words = para.split(/(\s+)/);
    for (const wd of words) {
      const test = line + wd;
      if (ctx.measureText(test).width > maxW && line.trim()) {
        out.push(line.trimEnd()); line = wd.trimStart();
        while (ctx.measureText(line).width > maxW) {
          let i = line.length; while (i > 1 && ctx.measureText(line.slice(0, i)).width > maxW) i--;
          out.push(line.slice(0, i)); line = line.slice(i);
        }
      } else line = test;
    }
    out.push(line.trimEnd());
  }
  return out;
}

// ----- 창 그리기 -----
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
// 안티앨리어싱 없는 도트 타원
function pell(cx, cy, rx, ry, c) {
  ctx.fillStyle = c; cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2))); if (hw > 0) ctx.fillRect(cx - hw, cy + y, hw * 2, 1); }
}
function pball(x, y, col) { pell(x, y, 4, 4, '#303038'); pell(x, y, 3, 3, '#f8f8f8'); ctx.fillStyle = col; for (let yy = -3; yy < 0; yy++) { const hw = Math.round(3 * Math.sqrt(1 - ((yy + 0.5) / 3.5) ** 2)); ctx.fillRect(Math.round(x) - hw, Math.round(y) + yy, hw * 2, 1); } rect(Math.round(x) - 3, Math.round(y), 6, 1, '#303038'); rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, '#f8f8f8'); rect(Math.round(x) - 2, Math.round(y) - 3, 1, 1, shade(col, 0.5)); }
// 모서리를 깎은 도트 사각형
function rrect(x, y, w, h, c, r = 2) {
  ctx.fillStyle = c;
  for (let i = 0; i < r; i++) { const cut = r - i - (i === r - 1 ? 0 : 0); ctx.fillRect(x + cut, y + i, w - cut * 2, 1); ctx.fillRect(x + cut, y + h - 1 - i, w - cut * 2, 1); }
  ctx.fillRect(x, y + r, w, h - r * 2);
}
// GBA 시절 말풍선처럼: 회색 외곽 + 색 테두리 + 흰 바탕
function box(x, y, w, h, style = 'normal') {
  const t = THEME;
  if (style === 'battle') { rrect(x, y, w, h, '#303840', 3); rrect(x + 1, y + 1, w - 2, h - 2, t.bring, 2); rrect(x + 3, y + 3, w - 6, h - 6, '#283850', 1); rect(x + 4, y + 4, w - 8, 1, '#3a4a68'); return; }
  if (style === 'dark') { rrect(x, y, w, h, '#202838', 2); rrect(x + 1, y + 1, w - 2, h - 2, '#38485e', 2); return; }
  rrect(x, y, w, h, '#585868', 3);
  rrect(x + 1, y + 1, w - 2, h - 2, t.ring, 2);
  rrect(x + 3, y + 3, w - 6, h - 6, t.ring2, 1);
  rrect(x + 4, y + 4, w - 8, h - 8, '#f8f8f8', 1);
}
function cursor(x, y) {
  x = Math.round(x); y = Math.round(y);
  for (let i = 0; i < 4; i++) { rect(x, y + i, i + 1, 1, '#404048'); rect(x, y + 6 - i, i + 1, 1, '#404048'); }
  rect(x, y + 3, 4, 1, '#404048'); rect(x + 1, y + 7, 3, 1, '#c8c8c0');
}

// ----- 위젯 시스템 -----
const UI = {
  stack: [],
  push(w) { return new Promise(res => { w._res = res; this.stack.push(w); }); },
  close(w, v) { const i = this.stack.indexOf(w); if (i >= 0) this.stack.splice(i, 1); if (w._res) w._res(v); },
  top() { return this.stack[this.stack.length - 1]; },
};

// 메시지 상자
class TextBox {
  constructor(text, opt = {}) {
    this.lines = wrapText(text, 228, 11);
    this.page = 0; this.chars = 0; this.opt = opt; this.t = 0;
  }
  pageLines() { return this.lines.slice(this.page * 2, this.page * 2 + 2); }
  update(dt) {
    const total = this.pageLines().join('').length;
    const speed = Input.h('a') || Input.h('b') ? 0.25 : 0.06;
    if (this.chars < total) { this.chars = Math.min(total, this.chars + dt * speed * (this.opt.fast ? 2 : 1)); if (Input.p('a')) this.chars = total; return; }
    this.t += dt;
    if (this.opt.auto && this.t > this.opt.auto) return this.next();
    if (Input.p('a') || Input.p('b')) { Sfx.play('sel'); this.next(); }
  }
  next() {
    if ((this.page + 1) * 2 < this.lines.length) { this.page++; this.chars = 0; this.t = 0; }
    else UI.close(this);
  }
  draw() {
    const inBattle = typeof Battle !== 'undefined' && Game.scene instanceof Battle;
    if (inBattle) box(0, 144, 256, 48, 'battle'); else box(2, 142, 252, 48);
    let n = Math.floor(this.chars);
    this.pageLines().forEach((l, i) => {
      const s = l.slice(0, Math.max(0, n)); n -= l.length;
      txt(s, inBattle ? 11 : 12, (inBattle ? 151 : 150) + i * 16, inBattle ? '#f8f8f8' : '#404048', 11);
    });
    if (this.chars >= this.pageLines().join('').length && !this.opt.auto && (Date.now() / 300 | 0) % 2) {
      const c = inBattle ? '#f8f8f8' : '#e05040';
      for (let i = 0; i < 4; i++) rect(239 + i, 178 + i, 7 - i * 2, 1, c);
    }
  }
}
function say(text, opt) { return UI.push(new TextBox(text, opt)); }
async function sayAll(arr) { for (const t of arr) await say(t); }

// 선택 메뉴
class Menu {
  constructor(items, opt = {}) {
    this.items = items; this.i = opt.start || 0; this.opt = opt;
    setFont(10);
    const mw = Math.max(...items.map(s => ctx.measureText(typeof s === 'string' ? s : s.label).width));
    this.w = opt.w || Math.ceil(mw) + 30;
    this.rowH = 16;
    this.maxRows = opt.rows || Math.min(items.length, 8);
    this.h = this.maxRows * this.rowH + 12;
    this.x = opt.x !== undefined ? Math.max(2, Math.min(opt.x, W - this.w - 2)) : W - this.w - 4;
    this.y = opt.y !== undefined ? Math.min(opt.y, 140 - this.h) : (opt.above ? 140 - this.h : 4);
    this.scroll = 0;
  }
  label(it) { return typeof it === 'string' ? it : it.label; }
  update() {
    const n = this.items.length;
    if (Input.r('up')) { this.i = (this.i + n - 1) % n; Sfx.play('sel'); }
    if (Input.r('down')) { this.i = (this.i + 1) % n; Sfx.play('sel'); }
    if (this.i < this.scroll) this.scroll = this.i;
    if (this.i >= this.scroll + this.maxRows) this.scroll = this.i - this.maxRows + 1;
    if (Input.p('a')) {
      const it = this.items[this.i];
      if (it && it.disabled) { Sfx.play('no'); return; }
      Sfx.play('ok'); UI.close(this, this.i);
    } else if (Input.p('b') && this.opt.cancel !== false) { Sfx.play('sel'); UI.close(this, -1); }
  }
  draw() {
    if (this.opt.under) this.opt.under();
    box(this.x, this.y, this.w, this.h);
    for (let r = 0; r < this.maxRows; r++) {
      const k = r + this.scroll; const it = this.items[k]; if (it === undefined) break;
      const y = this.y + 7 + r * this.rowH;
      txt(this.label(it), this.x + 16, y, it.disabled ? '#a0a0a0' : '#404048', 10);
      if (k === this.i) cursor(this.x + 8, y + 2);
    }
    if (this.scroll > 0) txt('▲', this.x + this.w - 12, this.y + 3, THEME.main, 7);
    if (this.scroll + this.maxRows < this.items.length) txt('▼', this.x + this.w - 12, this.y + this.h - 10, THEME.main, 7);
  }
}
function menu(items, opt) { return UI.push(new Menu(items, opt)); }
async function ask(text, yes = '예', no = '아니오') {
  const tb = new TextBox(text); tb.chars = 1e9;
  const keep = { update() { }, draw() { tb.draw(); } };
  await say(text);
  UI.stack.push(keep);
  const r = await menu([yes, no], { x: 196, y: 96, above: false });
  UI.close(keep);
  return r === 0;
}

// ----- 화면 전환(페이드) -----
const Fade = { a: 0, target: 0, speed: 0.004, res: null, color: '#000',
  to(t, ms = 250, color = '#000') { if (this.res) { const r = this.res; this.res = null; r(); } this.color = color; this.target = t; this.speed = 1 / ms; if (this.a === t) return Promise.resolve(); return new Promise(r => { this.res = r; setTimeout(() => { if (this.res === r) { this.a = this.target; this.res = null; r(); } }, ms + 200); }); },
  update(dt) { if (this.a !== this.target) { const d = this.speed * dt; if (Math.abs(this.target - this.a) <= d) { this.a = this.target; const r = this.res; this.res = null; r && r(); } else this.a += Math.sign(this.target - this.a) * d; } },
  draw() { if (this.a > 0) { ctx.globalAlpha = this.a; rect(0, 0, W, H, this.color); ctx.globalAlpha = 1; } },
};
const fadeOut = (ms, c) => Fade.to(1, ms, c), fadeIn = (ms, c) => Fade.to(0, ms, c);

// 프레임 기반 대기
const Waits = [];
function wait(ms) { return new Promise(r => Waits.push({ t: ms, r })); }
function tickWaits(dt) { for (let i = Waits.length - 1; i >= 0; i--) { Waits[i].t -= dt; if (Waits[i].t <= 0) { const r = Waits[i].r; Waits.splice(i, 1); r(); } } }

// HP 막대
function hpBar(x, y, w, frac) {
  x = Math.round(x); y = Math.round(y);
  rect(x, y, w + 2, 5, '#384048'); rect(x + 1, y + 1, w, 3, '#485868');
  const [c1, c2] = frac > 0.5 ? ['#70f8a8', '#58d080'] : frac > 0.2 ? ['#f8e038', '#c8a808'] : ['#f85838', '#a84048'];
  const fw = Math.max(frac > 0 ? 1 : 0, Math.round(w * clamp(frac, 0, 1)));
  rect(x + 1, y + 1, fw, 1, c1); rect(x + 1, y + 2, fw, 2, c2);
}

// ----- 이름 입력 (게임 화면 위에 실제 입력칸을 띄운다: 한글·모바일 키보드 지원) -----
class NameEntry {
  constructor(def = '', max = 6) {
    this.max = max; this.val = def; this.t = 0;
    const r = cv.getBoundingClientRect(), k = r.width / W;
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:fixed;left:${r.left + 28 * k}px;top:${r.top + 62 * k}px;width:${200 * k}px;display:flex;gap:${4 * k}px;z-index:10`;
    const inp = document.createElement('input');
    inp.type = 'text'; inp.value = def; inp.maxLength = max * 2; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('aria-label', '이름');
    inp.style.cssText = `flex:1;min-width:0;font:700 ${Math.round(13 * k)}px GalmuriB11,sans-serif;padding:${3 * k}px ${5 * k}px;border:${2 * k}px solid ${THEME.main};border-radius:${4 * k}px;background:#fbfbf8;color:#303040;outline:none`;
    const ok = document.createElement('button');
    ok.textContent = '확인';
    ok.style.cssText = `font:700 ${Math.round(11 * k)}px GalmuriB11,sans-serif;padding:0 ${8 * k}px;border:0;border-radius:${4 * k}px;background:${THEME.main};color:#fff`;
    wrap.append(inp, ok); document.body.appendChild(wrap);
    this.wrap = wrap; this.inp = inp;
    const submit = () => { const v = [...inp.value.trim()].slice(0, this.max).join(''); if (!v) { inp.focus(); Sfx.play('no'); return; } this.done(v); };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } });
    inp.addEventListener('input', () => { const a = [...inp.value]; if (a.length > this.max + 1) inp.value = a.slice(0, this.max + 1).join(''); this.val = inp.value; });
    ok.addEventListener('click', submit); ok.addEventListener('touchend', e => { e.preventDefault(); submit(); });
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  }
  done(v) { Sfx.play('ok'); this.wrap.remove(); UI.close(this, v); }
  update(dt) { this.t += dt; }
  draw() {
    box(16, 34, 224, 74);
    txt('이름을 입력해 주세요', 128, 42, '#404048', 10, 'center');
    txt('최대 ' + this.max + '글자 · Enter 또는 확인', 128, 90, '#808088', 7, 'center');
  }
}
function askName(def) { return UI.push(new NameEntry(def)); }
