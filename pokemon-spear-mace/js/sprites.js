'use strict';
// ===== 포켓몬 도트 생성기 =====
// 64x64 격자에 도형을 칠하고, 음영·외곽선을 자동으로 넣는다.
const SN = 64;
class Grid {
  constructor() { this.c = new Uint16Array(SN * SN); this.part = new Uint16Array(SN * SN); this.pid = 1; this.pal = [null]; this.idx = {}; this.base = [null]; }
  col(hex, baseHex) { const k = hex; if (this.idx[k] === undefined) { this.idx[k] = this.pal.length; this.pal.push(hex); this.base.push(baseHex || hex); } return this.idx[k]; }
  tones(hex) { return [this.col(hex, hex), this.col(shade(hex, -0.26), hex), this.col(shade(hex, 0.32), hex)]; }
  np() { this.pid++; }
  put(x, y, ci) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= SN || y >= SN) return; const i = y * SN + x; this.c[i] = ci; this.part[i] = this.pid; }
  get(x, y) { if (x < 0 || y < 0 || x >= SN || y >= SN) return 0; return this.c[y * SN + x]; }
  erase(x, y) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= SN || y >= SN) return; this.c[y * SN + x] = 0; }
}
// 변환이 적용되는 펜
class Pen {
  constructor(g, s, w, flip) { this.g = g; this.s = s; this.w = w; this.flip = flip; }
  X(x) { let v = 32 + (x - 32) * this.s * this.w; return this.flip ? 63 - v : v; }
  Y(y) { return 60 - (60 - y) * this.s; }
  ell(cx, cy, rx, ry, hex, o = {}) {
    if (!hex) return; const g = this.g; if (!o.same) g.np();
    const T = o.flat ? [g.col(hex, hex), g.col(hex, hex), g.col(hex, hex)] : g.tones(hex);
    const X = this.X(cx), Y = this.Y(cy), RX = Math.max(0.6, rx * this.s * this.w), RY = Math.max(0.6, ry * this.s);
    for (let y = Math.floor(Y - RY); y <= Math.ceil(Y + RY); y++) for (let x = Math.floor(X - RX); x <= Math.ceil(X + RX); x++) {
      const nx = (x + 0.5 - X) / RX, ny = (y + 0.5 - Y) / RY; const d = nx * nx + ny * ny;
      if (d > 1) continue;
      if (o.hole && ((x + 0.5 - X) / (RX * o.hole)) ** 2 + ((y + 0.5 - Y) / (RY * o.hole)) ** 2 < 1) continue;
      let t = 0; const lx = this.flip ? -nx : nx;
      if (lx * 0.45 + ny * 0.9 > 0.5) t = 1;
      else if (((lx + 0.32) ** 2) / 0.09 + ((ny + 0.45) ** 2) / 0.05 < 1) t = 2;
      g.put(x, y, T[t]);
    }
  }
  poly(pts, hex, o = {}) {
    if (!hex) return; const g = this.g; if (!o.same) g.np();
    const T = o.flat ? [g.col(hex), g.col(hex), g.col(hex)] : g.tones(hex);
    const P = pts.map(([x, y]) => [this.X(x), this.Y(y)]);
    const ys = P.map(p => p[1]); const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) {
        const ty = (yc - y0) / Math.max(1, y1 - y0); g.put(x, y, T[ty > 0.68 ? 1 : ty < 0.18 && !o.noLight ? 2 : 0]);
      }
    }
  }
  line(x0, y0, x1, y1, hex, th = 1.5, o = {}) {
    if (!hex) return; const g = this.g; if (!o.same) g.np();
    const T = g.tones(hex); const X0 = this.X(x0), Y0 = this.Y(y0), X1 = this.X(x1), Y1 = this.Y(y1);
    const n = Math.max(1, Math.ceil(Math.hypot(X1 - X0, Y1 - Y0) * 2)); const r = Math.max(0.5, th * this.s);
    for (let i = 0; i <= n; i++) { const t = i / n, cx = X0 + (X1 - X0) * t, cy = Y0 + (Y1 - Y0) * t;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) g.put(x, y, T[(y + 0.5 - cy) > r * 0.3 ? 1 : 0]);
      } }
  }
  rect(x, y, w, h, hex, o = {}) { this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], hex, o); }
  dot(x, y, hex, sz = 1) { const g = this.g, ci = g.col(hex); const X = this.X(x), Y = this.Y(y); const r = Math.max(1, Math.round(sz * this.s));
    for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) g.put(X + i - (r >> 1), Y + j - (r >> 1), ci); }
  px(x, y, hex) { this.g.put(x, y, this.g.col(hex)); } // 변환 없는 직접 픽셀
}

// 외곽선: 다른 부품이 겹친 경계는 진한 색, 바깥은 외곽선
function contourPass(g) {
  const out = new Uint16Array(g.c);
  for (let y = 0; y < SN; y++) for (let x = 0; x < SN; x++) {
    const i = y * SN + x, c = g.c[i]; if (!c) continue;
    const p = g.part[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= SN || ny >= SN) continue;
      const j = ny * SN + nx; if (g.c[j] && g.part[j] > p && g.base[g.c[j]] !== g.base[c]) { out[i] = g.col(shade(g.base[c], -0.55), g.base[c]); break; }
    }
  }
  g.c = out;
}
function outlinePass(g, oc) {
  const out = new Uint16Array(g.c);
  for (let y = 0; y < SN; y++) for (let x = 0; x < SN; x++) {
    const i = y * SN + x; if (g.c[i]) continue;
    if (g.get(x + 1, y) || g.get(x - 1, y) || g.get(x, y + 1) || g.get(x, y - 1)) out[i] = g.col(oc);
  }
  g.c = out;
}
function gridToCanvas(g) {
  const c = document.createElement('canvas'); c.width = SN; c.height = SN;
  const x = c.getContext('2d'), im = x.createImageData(SN, SN);
  const rgb = g.pal.map(h => h ? hex2rgb(h) : null);
  for (let i = 0; i < SN * SN; i++) { const ci = g.c[i]; if (!ci) continue; const [r, gg, b] = rgb[ci]; im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}
function hueShift(hex, deg) {
  let [r, g, b] = hex2rgb(hex).map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  h = (h + deg + 360) % 360; const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return rgb2hex(f(0) * 255, f(8) * 255, f(4) * 255);
}

// ----- 눈 -----
function drawEyes(P, A, style, C, side) {
  if (!A.eyes) return;
  for (const [ex, ey, sz0] of A.eyes) {
    const sz = (sz0 || 2.6);
    const k = P.s; const X = P.X(ex), Y = P.Y(ey), r = Math.max(1, sz * k);
    const g = P.g; const put = (x, y, h) => g.put(X + x, Y + y, g.col(h));
    const dark = '#1c1a2a', wht = '#ffffff';
    const R = Math.max(1, Math.round(r));
    if (style === 'cute' || style === 'owl' || style === 'cyclops') {
      const rr = style === 'cyclops' ? R + 1 : R;
      for (let y = -rr - 1; y <= rr + 1; y++) for (let x = -rr; x <= rr; x++) if ((x / (rr * 0.8 + 0.2)) ** 2 + (y / (rr + 0.6)) ** 2 <= 1) put(x, y, style === 'owl' ? '#f8e05a' : dark);
      if (style === 'owl') { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 0; x++) put(x, y, dark); }
      put(-Math.max(0, rr - 1) * 0.5 - 0.5, -rr * 0.5, wht); if (rr >= 2) put(-rr * 0.5 + 0.5, -rr * 0.5, wht);
      if (style === 'cyclops') { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) put(x, y, '#ffd84a'); put(0, 0, dark); }
    } else if (style === 'sharp' || style === 'angry') {
      for (let y = -R + 1; y <= R - 1; y++) for (let x = -R; x <= R; x++) if ((x / (R + 0.3)) ** 2 + (y / Math.max(1, R - 0.6)) ** 2 <= 1) put(x, y, wht);
      const inward = side ? -1 : (ex < 32 ? 1 : -1);
      for (let y = -R + 1; y <= R - 1; y++) for (let x = 0; x <= Math.max(1, R - 1); x++) put(x * inward + (inward > 0 ? 0 : 0), y, dark);
      for (let x = -R; x <= R; x++) put(x, -R + (style === 'angry' ? (x * inward > 0 ? 1 : 0) : 0), dark);
      if (style === 'angry') for (let x = -R; x <= R; x++) put(x, -R - 1 - Math.round((x * inward + R) / (2 * R + 1) * 1.5) + 1, shade(C[0], -0.6));
    } else if (style === 'calm') {
      for (let x = -R; x <= R; x++) put(x, Math.abs(x) === R ? 0 : -1, dark);
      for (let x = -R + 1; x <= R - 1; x++) put(x, 0, dark);
    } else if (style === 'sleepy') {
      for (let x = -R; x <= R; x++) put(x, 0, dark);
    } else if (style === 'glow') {
      const gc = C[2] || '#ff4ac8';
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if ((x / (R + 0.4)) ** 2 + (y / (R + 0.2)) ** 2 <= 1) put(x, y, gc);
      put(0, 0, '#ffffff'); if (R > 1) put(-1, 0, '#ffffff');
    }
  }
}

// ----- 몸통 템플릿 ----- (모두 64 격자 기준, 바닥 y=60)
const BODY = {
  biped(P, C, A, F) {
    A.head = { x: 32, y: 26, r: 12 }; A.body = { x: 32, y: 45, rx: 11, ry: 12 }; A.tail = { x: 41, y: 50, d: 1 }; A.hands = [[20, 44], [44, 44]]; A.front = true;
    A.eyes = [[27, 26, 2.6], [37, 26, 2.6]]; A.mouth = [32, 32];
    F('back');
    P.ell(25, 57, 5, 3.5, C[0]); P.ell(39, 57, 5, 3.5, C[0], { same: true });
    P.ell(32, 45, 11, 12, C[0]);
    if (F.has('belly')) P.ell(32, 48, 7, 8, C[1]);
    P.ell(20, 43, 3.5, 5, C[0]); P.ell(44, 43, 3.5, 5, C[0]);
    F('body');
    P.ell(32, 26, 12, 11, C[0]);
    F('head');
  },
  humanoid(P, C, A, F) {
    A.head = { x: 32, y: 17, r: 8 }; A.body = { x: 32, y: 37, rx: 9, ry: 11 }; A.tail = { x: 40, y: 46, d: 1 }; A.hands = [[20, 47], [44, 47]]; A.front = true;
    A.eyes = [[29, 17, 1.8], [35, 17, 1.8]]; A.mouth = [32, 21];
    F('back');
    P.ell(27, 52, 3.5, 8.5, F.has('fur_legs') ? C[0] : C[1]); P.ell(37, 52, 3.5, 8.5, F.has('fur_legs') ? C[0] : C[1], { same: true });
    P.ell(27, 59, 4, 2, shade(C[1], -0.3)); P.ell(37, 59, 4, 2, shade(C[1], -0.3), { same: true });
    P.ell(32, 37, 9, 11, C[0]);
    F('body');
    P.ell(21, 38, 3.2, 9, C[0]); P.ell(43, 38, 3.2, 9, C[0]);
    P.ell(20, 47, 2.6, 2.4, C[1]); P.ell(44, 47, 2.6, 2.4, C[1]);
    P.ell(32, 17, 8, 8, C[1]);
    F('head');
  },
  blob(P, C, A, F) {
    A.head = { x: 32, y: 30, r: 15 }; A.body = { x: 32, y: 43, rx: 16, ry: 15 }; A.tail = { x: 46, y: 50, d: 1 }; A.hands = [[16, 44], [48, 44]]; A.front = true;
    A.eyes = [[26, 38, 2.6], [38, 38, 2.6]]; A.mouth = [32, 46];
    F('back');
    P.ell(24, 58, 4.5, 2.5, shade(C[0], -0.2)); P.ell(40, 58, 4.5, 2.5, shade(C[0], -0.2), { same: true });
    P.ell(32, 43, 16, 15, C[0]);
    F('body'); F('head');
  },
  quad(P, C, A, F) {
    A.head = { x: 17, y: 31, r: 9 }; A.body = { x: 36, y: 42, rx: 15, ry: 9 }; A.tail = { x: 50, y: 38, d: 1 }; A.hands = [[24, 54], [45, 54]]; A.side = true;
    A.eyes = [[13, 30, 2.2], [20, 30, 2.2]]; A.mouth = [12, 36];
    F('back');
    const dk = shade(C[0], -0.18);
    P.ell(30, 53, 3, 6.5, dk); P.ell(47, 53, 3, 6.5, dk, { same: true });
    P.ell(36, 42, 15, 9, C[0]);
    if (F.has('belly')) P.ell(34, 47, 10, 3.5, C[1]);
    P.ell(25, 54, 3.4, 6.5, C[0]); P.ell(42, 54, 3.4, 6.5, C[0], { same: true });
    F('body');
    P.ell(18, 31, 9.5, 8.5, C[0]);
    if (F.has('snout')) P.ell(10, 35, 4.5, 3.2, C[1]);
    F('head');
  },
  bird(P, C, A, F) {
    if (A.o === 'owl') {
      A.head = { x: 32, y: 26, r: 13 }; A.body = { x: 32, y: 44, rx: 13, ry: 13 }; A.tail = { x: 32, y: 56, d: 0 }; A.hands = [[18, 44], [46, 44]]; A.front = true;
      A.eyes = [[26, 27, 3.6], [38, 27, 3.6]];
      F('back');
      P.poly([[22, 14], [25, 6], [28, 16]], C[0]); P.poly([[42, 14], [39, 6], [36, 16]], C[0], { same: true });
      P.ell(32, 44, 13, 13, C[0]); P.ell(32, 47, 8, 9, C[1]);
      P.ell(18, 43, 5, 10, shade(C[0], -0.15)); P.ell(46, 43, 5, 10, shade(C[0], -0.15));
      F('body');
      P.ell(32, 26, 13, 11, C[0]);
      P.ell(26, 27, 5.5, 5.5, C[1]); P.ell(38, 27, 5.5, 5.5, C[1]);
      P.poly([[30, 31], [34, 31], [32, 36]], C[2]);
      P.ell(27, 58, 3, 2, C[2]); P.ell(37, 58, 3, 2, C[2], { same: true });
      F('head'); return;
    }
    A.head = { x: 25, y: 26, r: 9 }; A.body = { x: 34, y: 43, rx: 12, ry: 11 }; A.tail = { x: 46, y: 50, d: 1 }; A.hands = [[30, 46], [40, 44]]; A.side = true;
    A.eyes = [[22, 25, 2.2], [28, 25, 2]];
    F('back');
    P.poly([[42, 46], [58, 50], [57, 56], [44, 53]], shade(C[0], -0.1));
    P.line(30, 52, 30, 58, C[2], 1); P.line(37, 52, 37, 58, C[2], 1, { same: true });
    P.ell(34, 43, 12, 11, C[0]);
    P.ell(31, 47, 7.5, 7, C[1]);
    F('body');
    P.poly([[32, 34], [48, 33], [55, 44], [42, 50], [34, 46]], shade(C[0], -0.12));
    P.ell(25, 26, 9, 8, C[0]);
    P.poly([[17, 26], [10, 29], [17, 31]], C[2]);
    F('head');
  },
  serpent(P, C, A, F) {
    A.head = { x: 26, y: 19, r: 9 }; A.body = { x: 32, y: 48, rx: 16, ry: 9 }; A.tail = { x: 48, y: 52, d: 1 }; A.hands = [[18, 46], [46, 46]]; A.front = true;
    A.eyes = [[22, 18, 2.2], [30, 18, 2.2]]; A.mouth = [26, 24];
    F('back');
    if (A.o === 'hood') P.ell(26, 25, 15, 13, C[1]);
    P.ell(32, 55, 18, 5.5, C[0]);
    P.ell(33, 48, 15, 5, C[0]);
    P.ell(34, 41, 11, 4.5, C[0]);
    P.ell(31, 35, 5.5, 6, C[0], { same: true }); P.ell(28, 29, 5, 6, C[0], { same: true });
    if (F.has('belly') || true) { P.ell(30, 33, 2.8, 6, C[1], { same: false }); }
    F('body');
    P.ell(26, 19, 9, 7.5, C[0]);
    F('head');
  },
  fish(P, C, A, F) {
    A.head = { x: 20, y: 38, r: 8 }; A.body = { x: 32, y: 40, rx: 18, ry: 10 }; A.tail = { x: 50, y: 40, d: 1 }; A.side = true;
    A.eyes = [[20, 36, 2.4]];
    F('back');
    P.poly([[46, 40], [60, 28], [57, 40], [60, 52]], shade(C[0], -0.1));
    P.poly([[26, 32], [36, 20], [42, 32]], C[2]);
    P.ell(32, 40, 18, 10, C[0]);
    P.ell(31, 45, 14, 4.5, C[1]);
    P.poly([[30, 44], [36, 50], [38, 44]], C[2]);
    F('body'); F('head');
  },
  ceph(P, C, A, F) {
    const octo = A.o === 'octo';
    A.head = { x: 32, y: 24, r: 13 }; A.body = { x: 32, y: 30, rx: 13, ry: 13 }; A.tail = { x: 32, y: 50, d: 0 }; A.front = true;
    A.eyes = octo ? [[27, 30, 2.6], [37, 30, 2.6]] : [[27, 33, 2.6], [37, 33, 2.6]];
    F('back');
    const xs = octo ? [16, 21, 26, 30, 34, 38, 43, 48] : [22, 27, 32, 37, 42];
    xs.forEach((x, i) => { const ex = x + (x - 32) * 0.35, curl = (i % 2 ? 1 : -1) * 3; P.line(x * 0.6 + 12.8, 38, ex, 54, C[0], 2.4, { same: i > 0 }); P.line(ex, 54, ex + curl, 58, C[0], 2, { same: true }); });
    if (octo) xs.forEach((x, i) => { const ex = x + (x - 32) * 0.35; P.dot(ex, 52, C[1], 1.2); });
    if (!octo) { P.ell(18, 30, 4, 11, C[1]); P.ell(46, 30, 4, 11, C[1], { same: true }); }
    P.ell(32, octo ? 26 : 28, octo ? 15 : 13, octo ? 15 : 14, C[0]);
    if (!octo) { P.ell(32, 21, 6, 4, C[1]); }
    F('body'); F('head');
  },
  larva(P, C, A, F) {
    A.head = { x: 16, y: 44, r: 9 }; A.body = { x: 36, y: 50, rx: 16, ry: 7 }; A.side = true; A.eyes = [[13, 43, 2.4], [20, 43, 2.2]];
    F('back');
    [[50, 52, 5], [43, 51, 6], [35, 50, 7], [27, 49, 7.5]].forEach(([x, y, r], i) => { P.ell(x, y, r, r - 0.5, C[0]); P.dot(x, y + r - 1, C[1], 1.5); });
    P.ell(17, 45, 9, 9, C[0]);
    P.ell(14, 49, 4, 2.5, C[1]);
    F('body'); F('head');
  },
  insect(P, C, A, F) {
    A.head = { x: 32, y: 24, r: 8 }; A.body = { x: 32, y: 44, rx: 8, ry: 10 }; A.tail = { x: 32, y: 54, d: 0 }; A.front = true;
    A.eyes = [[28, 24, 2.4], [36, 24, 2.4]];
    F('back');
    for (const [a, b] of [[[26, 36], [17, 44]], [[26, 40], [18, 52]], [[27, 44], [22, 58]]]) { P.line(a[0], a[1], b[0], b[1], shade(C[1], -0.3), 1); P.line(64 - a[0], a[1], 64 - b[0], b[1], shade(C[1], -0.3), 1, { same: true }); }
    P.ell(32, 49, 7, 9, C[0]);
    P.ell(32, 36, 7.5, 6.5, C[1]);
    F('body');
    P.ell(32, 24, 8, 7, C[0]);
    F('head');
  },
  spider(P, C, A, F) {
    A.head = { x: 32, y: 32, r: 8 }; A.body = { x: 32, y: 44, rx: 12, ry: 9 }; A.front = true; A.eyes = [[28, 32, 2], [36, 32, 2], [25, 28, 1], [39, 28, 1]];
    F('back');
    [[14, 30, 6, 46], [10, 40, 4, 54], [12, 50, 8, 58], [18, 54, 14, 60]].forEach(([kx, ky, fx, fy], i) => {
      P.line(28, 42, kx, ky, C[0], 1.6, { same: i > 0 }); P.line(kx, ky, fx, fy, C[0], 1.3, { same: true });
      P.line(36, 42, 64 - kx, ky, C[0], 1.6, { same: true }); P.line(64 - kx, ky, 64 - fx, fy, C[0], 1.3, { same: true });
    });
    P.ell(32, 46, 12, 9, C[0]);
    F('body');
    P.ell(32, 32, 8.5, 7, C[0]);
    F('head');
  },
  frog(P, C, A, F) {
    A.head = { x: 32, y: 38, r: 14 }; A.body = { x: 32, y: 46, rx: 15, ry: 11 }; A.front = true;
    A.eyes = [[24, 32, 2.6], [40, 32, 2.6]];
    F('back');
    P.ell(18, 54, 8, 4.5, C[0]); P.ell(46, 54, 8, 4.5, C[0], { same: true });
    P.ell(32, 46, 15, 11, C[0]);
    P.ell(32, 50, 9, 6, C[1]);
    P.ell(24, 32, 5.5, 5.5, C[0]); P.ell(40, 32, 5.5, 5.5, C[0], { same: true });
    P.ell(25, 58, 3.5, 2, C[0]); P.ell(39, 58, 3.5, 2, C[0], { same: true });
    F('body'); F('head');
  },
  cloud(P, C, A, F) {
    A.head = { x: 32, y: 30, r: 14 }; A.body = { x: 32, y: 38, rx: 18, ry: 10 }; A.front = true; A.eyes = [[27, 36, 2.4], [37, 36, 2.4]]; A.mouth = [32, 42];
    F('back');
    if (A.o === 'sand') { P.poly([[22, 44], [42, 44], [34, 60], [30, 60]], C[1]); P.line(26, 50, 38, 52, C[2], 1); }
    P.ell(22, 38, 10, 8, C[0]); P.ell(42, 38, 10, 8, C[0], { same: true }); P.ell(32, 32, 12, 11, C[0], { same: true }); P.ell(32, 42, 14, 6, C[0], { same: true });
    P.ell(28, 28, 5, 3, C[1]);
    F('body'); F('head');
  },
  mermaid(P, C, A, F) {
    A.head = { x: 30, y: 17, r: 8 }; A.body = { x: 30, y: 32, rx: 7, ry: 8 }; A.front = true; A.eyes = [[27, 17, 1.8], [33, 17, 1.8]]; A.hands = [[20, 36], [40, 36]];
    F('back');
    P.poly([[24, 38], [36, 38], [46, 52], [40, 56], [30, 46]], C[0]);
    P.poly([[40, 54], [52, 48], [50, 60], [42, 58]], C[2]);
    P.ell(30, 31, 7, 8, C[1]);
    P.ell(22, 32, 2.5, 6, C[1]); P.ell(38, 32, 2.5, 6, C[1], { same: true });
    P.ell(30, 28, 6, 3, C[3]);
    F('body');
    P.ell(30, 17, 7.5, 8, C[1]);
    F('head');
  },
  tree(P, C, A, F) {
    A.head = { x: 32, y: 18, r: 10 }; A.body = { x: 32, y: 44, rx: 6, ry: 14 }; A.front = true;
    A.eyes = [];
    F('back');
    for (const [x1, y1] of [[10, 14], [54, 14], [14, 4], [50, 4], [32, 0]]) P.poly([[32, 16], [x1, y1], [(x1 + 32) / 2 + 3, (y1 + 16) / 2 + 3]], C[2]);
    P.rect(27, 28, 10, 30, C[0]);
    P.ell(24, 58, 5, 2.5, C[0]); P.ell(40, 58, 5, 2.5, C[0], { same: true });
    for (const [x, y] of [[22, 20], [42, 20], [32, 12]]) { P.ell(x, y, 7.5, 7, C[1]); P.poly([[x - 4, y - 6], [x, y - 9], [x + 4, y - 6], [x, y - 4]], C[2]); A.eyes.push([x - 3, y, 1.6], [x + 3, y, 1.6]); }
    F('body'); F('head');
  },
  object(P, C, A, F) { (OBJ[A.o] || OBJ.blobby)(P, C, A, F); },
  legend(P, C, A, F) { LEGEND[A.o](P, C, A, F); },
};

// ----- 물건형 -----
const OBJ = {
  moka(P, C, A, F) {
    A.head = { x: 32, y: 22, r: 8 }; A.body = { x: 32, y: 46, rx: 11, ry: 10 }; A.front = true; A.eyes = [[27, 46, 2.4], [37, 46, 2.4]]; A.mouth = [32, 52];
    F('back');
    P.line(44, 30, 50, 34, C[3], 1.6); P.line(50, 34, 46, 44, C[3], 1.6, { same: true });
    P.poly([[22, 38], [42, 38], [44, 56], [20, 56]], C[0]);
    P.rect(24, 34, 16, 4, shade(C[0], -0.2));
    P.poly([[24, 20], [40, 20], [42, 34], [22, 34]], C[0]);
    P.poly([[24, 22], [14, 18], [16, 22]], C[0]);
    P.ell(32, 19, 9, 3, shade(C[0], 0.1)); P.ell(32, 15, 2, 2, C[3]);
    P.ell(25, 58, 3.5, 2.2, C[2]); P.ell(39, 58, 3.5, 2.2, C[2], { same: true });
    F('body'); F('head');
  },
  cocoon(P, C, A, F) {
    A.head = { x: 32, y: 24, r: 10 }; A.body = { x: 32, y: 40, rx: 12, ry: 18 }; A.front = true; A.eyes = [[28, 30, 2.4], [36, 30, 2.4]];
    F('back'); P.line(32, 4, 32, 22, '#e8e2d0', 0.8);
    P.ell(32, 40, 12, 18, C[0]);
    for (let i = 0; i < 5; i++) P.line(21, 30 + i * 6, 43, 26 + i * 6, C[1], 0.6, { same: i > 0 });
    F('body'); F('head');
  },
  gnocchi(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 30, r: 7 }; A.body = { x: 32, y: 48, rx: 18, ry: 10 }; A.eyes = [];
    F('back');
    for (const [x, y] of [[20, 52], [32, 53], [44, 52], [26, 42], [38, 42], [32, 31]]) {
      P.ell(x, y, 7, 6, C[0]); for (let k = -2; k <= 2; k += 2) P.line(x + k - 1, y - 3, x + k + 1, y + 3, C[1], 0.5, { same: true });
      A.eyes.push([x - 2.5, y, 1.1], [x + 2.5, y, 1.1]);
    }
    F('body'); F('head');
  },
  pizza(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 24, r: 10 }; A.body = { x: 32, y: 38, rx: 14, ry: 14 }; A.eyes = [[27, 34, 2.4], [37, 34, 2.4]]; A.mouth = [32, 41];
    F('back');
    P.ell(26, 58, 3, 2, C[0]); P.ell(38, 58, 3, 2, C[0], { same: true });
    P.poly([[14, 22], [50, 22], [32, 56]], C[2]);
    P.poly([[16, 24], [48, 24], [44, 32], [20, 32]], C[1], { noLight: true });
    P.rect(13, 18, 38, 6, C[0]);
    P.ell(24, 28, 3, 2.5, '#c8302a'); P.ell(39, 30, 3, 2.5, '#c8302a'); P.ell(32, 46, 2.5, 2, '#c8302a');
    P.ell(42, 22, 3, 1.6, C[3]);
    F('body'); F('head');
  },
  oven(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 26, r: 14 }; A.body = { x: 32, y: 42, rx: 20, ry: 16 }; A.eyes = [[25, 32, 2.6], [39, 32, 2.6]];
    F('back');
    P.rect(38, 10, 6, 14, shade(C[0], -0.15)); P.ell(41, 8, 4, 2, '#9a9aa0');
    P.ell(32, 42, 21, 18, C[0]); P.rect(10, 50, 44, 10, C[0], { same: true });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) P.dot(15 + k * 10 + (r % 2) * 5, 30 + r * 7, shade(C[0], -0.3), 1);
    P.ell(32, 50, 10, 8, '#2a1410'); P.rect(22, 50, 20, 8, '#2a1410', { same: true });
    P.ell(32, 54, 7, 4, C[2]); P.ell(32, 55, 4, 2.5, '#ffe36a', { same: true });
    P.rect(22, 57, 20, 2, C[1]);
    F('body'); F('head');
  },
  fountain(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 22, r: 8 }; A.body = { x: 32, y: 46, rx: 22, ry: 10 }; A.eyes = [[28, 36, 2], [36, 36, 2]];
    F('back');
    P.line(32, 10, 18, 30, C[1], 1.2); P.line(32, 10, 46, 30, C[1], 1.2, { same: true });
    P.ell(32, 52, 23, 8, C[0]); P.ell(32, 50, 19, 5, C[1]);
    P.rect(28, 28, 8, 22, C[0]);
    P.ell(32, 26, 11, 4, C[0]); P.ell(32, 25, 8, 2.2, C[1]);
    P.ell(32, 14, 3, 5, shade(C[1], 0.4));
    P.dot(22, 50, C[2], 1.5); P.dot(40, 51, C[2], 1.5); P.dot(30, 52, C[2], 1.5);
    F('body'); F('head');
  },
  arch(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 20, r: 10 }; A.body = { x: 32, y: 40, rx: 22, ry: 18 }; A.eyes = [[24, 27, 2.2], [40, 27, 2.2]];
    F('back');
    P.rect(8, 22, 48, 12, C[0]);
    P.rect(8, 18, 48, 5, C[1]);
    P.rect(10, 34, 7, 26, C[0]); P.rect(28.5, 34, 7, 26, C[0], { same: true }); P.rect(47, 34, 7, 26, C[0], { same: true });
    P.ell(22.5, 36, 6, 4, C[0], { same: true }); P.ell(41.5, 36, 6, 4, C[0], { same: true });
    P.rect(6, 56, 52, 4, shade(C[0], -0.2));
    for (let i = 0; i < 6; i++) P.dot(10 + i * 9, 21, shade(C[1], 0.4), 1);
    F('body'); F('head');
  },
  whirlpool(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 30, r: 12 }; A.body = { x: 32, y: 46, rx: 22, ry: 12 }; A.eyes = [[25, 30, 2.6], [39, 30, 2.6]];
    F('back');
    P.ell(32, 48, 24, 12, C[0]); P.ell(32, 49, 17, 8, C[1]); P.ell(32, 50, 10, 4.5, '#10203a');
    P.line(12, 44, 22, 40, C[2], 0.8); P.line(44, 56, 52, 50, C[2], 0.8);
    P.ell(32, 31, 13, 9, C[0]);
    P.poly([[26, 50], [29, 46], [32, 50], [35, 46], [38, 50]], '#ffffff', { flat: true });
    F('body'); F('head');
  },
  cypress(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 14, r: 8 }; A.body = { x: 32, y: 34, rx: 10, ry: 26 }; A.eyes = [[28, 30, 2.2], [36, 30, 2.2]];
    F('back');
    P.rect(29, 50, 6, 10, '#6a4a2a');
    P.poly([[32, 4], [42, 26], [43, 42], [38, 52], [26, 52], [21, 42], [22, 26]], C[0]);
    for (let i = 0; i < 6; i++) P.line(28 + (i % 2) * 6, 12 + i * 6, 30 + (i % 2) * 6, 16 + i * 6, C[1], 0.8, { same: i > 0 });
    F('body'); F('head');
  },
  telescope(P, C, A, F) {
    A.front = true; A.head = { x: 42, y: 18, r: 8 }; A.body = { x: 32, y: 40, rx: 12, ry: 12 }; A.eyes = [[46, 16, 4]];
    F('back');
    P.line(30, 36, 18, 60, C[1], 1.4); P.line(30, 36, 42, 60, C[1], 1.4, { same: true }); P.line(30, 36, 30, 60, C[1], 1.4, { same: true });
    P.line(14, 42, 44, 20, C[0], 4.5);
    P.line(24, 35, 30, 31, shade(C[0], -0.3), 4.6);
    P.ell(46, 17, 6, 6, shade(C[0], -0.2));
    F('body'); F('head');
  },
  cone(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 24, r: 12 }; A.body = { x: 32, y: 40, rx: 10, ry: 18 }; A.eyes = [[27, 30, 2.4], [37, 30, 2.4]]; A.mouth = [32, 36];
    F('back');
    P.poly([[21, 38], [43, 38], [32, 60]], C[1]);
    for (let i = 0; i < 4; i++) { P.line(23 + i * 5, 39, 31 + i * 2, 56, shade(C[1], -0.25), 0.5, { same: true }); }
    P.ell(32, 30, 13, 11, C[0]); P.ell(25, 39, 3, 3, C[0], { same: true }); P.ell(38, 40, 2.5, 3.5, C[0], { same: true });
    P.dot(30, 21, C[2], 1.4); P.dot(36, 24, '#7a4a2a', 1.4);
    F('body'); F('head');
  },
  cone3(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 14, r: 10 }; A.body = { x: 32, y: 44, rx: 10, ry: 18 }; A.eyes = [];
    F('back');
    P.poly([[22, 40], [42, 40], [32, 62]], C[1]);
    for (let i = 0; i < 4; i++) P.line(24 + i * 5, 41, 31 + i * 2, 58, shade(C[1], -0.25), 0.5, { same: true });
    for (const [x, y, c] of [[22, 34, C[2]], [42, 34, C[3]], [32, 20, C[0]]]) { P.ell(x, y, 10, 9, c); A.eyes.push([x - 3.5, y + 1, 1.8], [x + 3.5, y + 1, 1.8]); }
    P.dot(32, 11, '#e8303a', 2.5);
    F('body'); F('head');
  },
  frame(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 22, r: 10 }; A.body = { x: 32, y: 34, rx: 16, ry: 22 }; A.eyes = [[28, 26, 2.2], [36, 26, 2.2]];
    F('back');
    P.rect(12, 8, 40, 50, C[0]); P.rect(16, 12, 32, 42, C[1]);
    P.ell(32, 26, 9, 9, '#f2c8a8'); P.ell(32, 20, 11, 7, '#5a3a2a', { hole: 0 }); P.ell(32, 26, 7, 8, '#f2c8a8', { same: true });
    P.ell(32, 48, 12, 8, C[2]);
    P.ell(32, 16, 9, 2, '#ffe36a', { flat: true, hole: 0.7 });
    F('body'); F('head');
  },
  mask(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 30, r: 16 }; A.body = { x: 32, y: 36, rx: 18, ry: 11 }; A.eyes = [[24, 34, 2.6], [40, 34, 2.6]]; A.mouth = [32, 42];
    F('back');
    P.line(44, 30, 54, 6, C[2], 2.2); P.line(46, 30, 58, 12, C[2], 1.6, { same: true });
    P.line(16, 38, 10, 56, C[1], 0.8); P.line(48, 38, 54, 56, C[1], 0.8);
    P.poly([[12, 30], [20, 24], [32, 26], [44, 24], [52, 30], [48, 40], [40, 46], [32, 44], [24, 46], [16, 40]], C[0]);
    P.ell(24, 34, 6, 3.5, '#1a1020'); P.ell(40, 34, 6, 3.5, '#1a1020', { same: true });
    P.line(14, 30, 24, 26, C[1], 0.8); P.line(50, 30, 40, 26, C[1], 0.8);
    F('body'); F('head');
  },
  cake(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 26, r: 12 }; A.body = { x: 32, y: 44, rx: 16, ry: 14 }; A.eyes = [[26, 42, 2.4], [38, 42, 2.4]]; A.mouth = [32, 48];
    F('back');
    P.rect(14, 30, 36, 28, C[0]);
    P.rect(14, 37, 36, 4, C[1], { same: true }); P.rect(14, 47, 36, 4, C[1], { same: true });
    P.poly([[14, 30], [50, 30], [44, 24], [20, 24]], C[2]);
    P.ell(24, 59, 3, 1.5, C[1]); P.ell(40, 59, 3, 1.5, C[1], { same: true });
    F('body'); F('head');
  },
  tower(P, C, A, F) {
    A.front = true; A.head = { x: 38, y: 8, r: 8 }; A.body = { x: 34, y: 34, rx: 10, ry: 26 }; A.eyes = [[33, 16, 2], [40, 16, 2]];
    F('back');
    for (let i = 0; i < 7; i++) { const y = 54 - i * 7, x = 22 + i * 1.6; P.rect(x, y, 20, 7, i % 2 ? C[0] : C[1]); for (let k = 0; k < 4; k++) P.dot(x + 3 + k * 5, y + 3, shade(C[2], -0.2), 1.5); }
    P.ell(43, 6, 6, 4, C[1]);
    P.rect(20, 58, 24, 3, C[2]);
    F('body'); F('head');
  },
  gondola(P, C, A, F) {
    A.side = true; A.head = { x: 14, y: 16, r: 7 }; A.body = { x: 34, y: 48, rx: 24, ry: 6 }; A.eyes = [[12, 15, 2.2]];
    F('back');
    P.rect(32, 32, 14, 12, C[1]); P.ell(39, 32, 7, 4, C[1], { same: true });
    P.line(52, 46, 56, 18, '#8a6a4a', 0.9);
    P.poly([[4, 40], [12, 48], [52, 48], [62, 38], [58, 52], [44, 56], [16, 56], [8, 50]], C[0]);
    P.line(10, 46, 16, 30, C[1], 3.5); P.line(16, 30, 15, 20, C[1], 3.2, { same: true });
    P.ell(14, 17, 7, 6, C[1]);
    P.poly([[4, 40], [0, 34], [3, 33], [7, 40]], C[3]);
    P.line(14, 50, 50, 50, C[2], 0.6);
    F('body'); F('head');
  },
  eggs(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 30, r: 9 }; A.body = { x: 32, y: 46, rx: 18, ry: 10 }; A.eyes = [];
    F('back');
    for (const [x, y] of [[21, 50], [43, 50], [32, 36]]) { P.ell(x, y, 10, 8.5, C[0]); P.poly([[x - 5, y - 8], [x, y - 6], [x + 5, y - 8], [x + 2, y - 5], [x, y - 11], [x - 2, y - 5]], C[2]); A.eyes.push([x - 3.5, y, 1.8], [x + 3.5, y, 1.8]); }
    F('body'); F('head');
  },
  wheel(P, C, A, F) {
    A.front = true; A.head = { x: 32, y: 18, r: 14 }; A.body = { x: 32, y: 38, rx: 22, ry: 20 }; A.eyes = [[24, 36, 3], [40, 36, 3]]; A.mouth = [32, 46];
    F('back');
    P.ell(32, 38, 24, 22, C[2]); P.ell(32, 38, 20, 18, C[0]);
    for (const [x, y, r] of [[20, 26, 3], [44, 28, 2.5], [18, 46, 2.5], [44, 50, 3.5], [32, 22, 2], [30, 54, 2]]) P.ell(x, y, r, r * 0.9, shade(C[0], -0.22), { same: true });
    P.rect(10, 56, 8, 4, C[2]); P.rect(46, 56, 8, 4, C[2]);
    P.poly([[22, 14], [26, 8], [32, 13], [38, 8], [42, 14]], '#e8c04a');
    F('body'); F('head');
  },
  blobby(P, C, A, F) { BODY.blob(P, C, A, F); },
};
// 블롭 변형
BODY.blob_tomato = null;

// ----- 전설 -----
const LEGEND = {
  lancea(P, C, A, F) {
    const sil = '#dfe4ef', blu = '#2f6fd6', gld = '#f0c94a', glw = '#7af0ff', dk = '#24345e';
    A.front = true; A.head = { x: 32, y: 12, r: 6 }; A.eyes = [[29.5, 12, 1.4], [34.5, 12, 1.4]]; A.eyeStyle = 'glow'; A.eyeCol = glw;
    // 등 뒤의 날개 칼날 (지가르데 퍼펙트폼처럼 갈라진 망토)
    P.poly([[30, 20], [8, 6], [12, 22], [4, 30], [20, 32]], blu); P.poly([[34, 20], [56, 6], [52, 22], [60, 30], [44, 32]], blu, { same: true });
    P.poly([[28, 28], [10, 44], [16, 46], [8, 58], [26, 44]], shade(blu, -0.2)); P.poly([[36, 28], [54, 44], [48, 46], [56, 58], [38, 44]], shade(blu, -0.2), { same: true });
    // 다리
    P.poly([[27, 38], [31, 38], [30, 60], [25, 60]], sil); P.poly([[33, 38], [37, 38], [39, 60], [34, 60]], sil, { same: true });
    P.poly([[24, 58], [31, 58], [31, 61], [22, 61]], dk); P.poly([[33, 58], [40, 58], [42, 61], [33, 61]], dk, { same: true });
    // 몸통
    P.poly([[24, 20], [40, 20], [37, 40], [27, 40]], sil);
    P.poly([[26, 34], [38, 34], [36, 42], [28, 42]], blu);
    P.ell(32, 28, 3.2, 3.6, glw, { flat: true }); P.dot(32, 28, '#ffffff', 1.5);
    // 팔
    P.poly([[24, 21], [20, 22], [18, 36], [21, 37]], sil); P.poly([[40, 21], [44, 22], [46, 36], [43, 37]], sil, { same: true });
    // 창
    P.line(46, 2, 46, 62, gld, 0.9);
    P.poly([[46, -3], [49.5, 8], [46, 11], [42.5, 8]], glw);
    P.poly([[42, 12], [50, 12], [46, 15]], gld);
    P.ell(45, 36, 2.4, 2.4, sil);
    // 머리와 볏
    P.poly([[32, 0], [35, 8], [32, 10], [29, 8]], gld);
    P.ell(32, 13, 6, 6.5, sil);
    P.poly([[26, 11], [32, 6], [38, 11], [36, 15], [28, 15]], blu, { same: false });
  },
  majesta(P, C, A, F) {
    const brz = '#c8743a', crm = '#a8282a', gld = '#e8b84a', glw = '#ff8a3a', dk = '#3a1412';
    A.front = true; A.head = { x: 32, y: 14, r: 7 }; A.eyes = [[29, 15, 1.6], [35, 15, 1.6]]; A.eyeStyle = 'glow'; A.eyeCol = glw;
    // 망토
    P.poly([[20, 20], [44, 20], [56, 58], [8, 58]], crm);
    P.poly([[14, 50], [50, 50], [56, 58], [8, 58]], shade(crm, -0.25), { same: true });
    // 다리
    P.poly([[24, 40], [31, 40], [30, 60], [22, 60]], brz); P.poly([[33, 40], [40, 40], [42, 60], [34, 60]], brz, { same: true });
    P.rect(20, 57, 11, 4, dk); P.rect(33, 57, 11, 4, dk, { same: true });
    // 몸통(두꺼운 갑옷)
    P.ell(32, 32, 12, 11, brz);
    P.rect(23, 36, 18, 6, shade(brz, -0.15));
    P.ell(32, 31, 3.5, 3.5, glw, { flat: true }); P.dot(32, 31, '#ffffff', 1.5);
    // 어깨 갑옷
    P.ell(18, 24, 7, 5.5, gld); P.ell(46, 24, 7, 5.5, gld, { same: true });
    for (const x of [13, 18, 23]) P.poly([[x - 2, 20], [x, 15], [x + 2, 20]], gld, { same: true });
    for (const x of [41, 46, 51]) P.poly([[x - 2, 20], [x, 15], [x + 2, 20]], gld, { same: true });
    // 팔
    P.ell(16, 34, 4, 8, brz); P.ell(48, 34, 4, 8, brz, { same: true });
    // 철퇴
    P.line(50, 40, 52, 60, '#6a4a2a', 1.2);
    P.ell(54, 50, 6.5, 6.5, '#8a8a96');
    for (const [dx, dy] of [[0, -8], [7, -2], [-6, -4], [5, 6], [-2, 7]]) P.poly([[54 + dx * 0.6 - 1.5, 50 + dy * 0.6], [54 + dx, 50 + dy], [54 + dx * 0.6 + 1.5, 50 + dy * 0.6]], '#b8b8c8', { same: true });
    P.ell(48, 42, 3, 3, brz);
    // 머리(왕관 투구)
    P.ell(32, 15, 7, 7, brz);
    P.poly([[24, 12], [26, 4], [29, 9], [32, 2], [35, 9], [38, 4], [40, 12]], gld);
    P.rect(25, 13, 14, 2, dk);
  },
  vulcanus(P, C, A, F) {
    const rock = '#3e3436', rock2 = '#5a4a48', lava = '#ff6a1a', mag = '#ffd23a', iron = '#8a8a98';
    A.front = true; A.head = { x: 32, y: 14, r: 7 }; A.eyes = [[29, 15, 1.6], [35, 15, 1.6]]; A.eyeStyle = 'glow'; A.eyeCol = mag;
    // 등 뒤 연기와 불꽃
    P.ell(18, 8, 6, 5, '#6a6066', { flat: true }); P.ell(46, 6, 7, 5, '#6a6066', { flat: true });
    // 다리
    P.poly([[22, 40], [30, 40], [29, 60], [19, 60]], rock); P.poly([[34, 40], [42, 40], [45, 60], [35, 60]], rock, { same: true });
    P.line(24, 46, 26, 56, lava, 0.6); P.line(40, 46, 39, 56, lava, 0.6);
    // 몸통
    P.ell(32, 32, 13, 12, rock);
    P.poly([[26, 24], [32, 30], [38, 24], [36, 40], [28, 40]], rock2);
    P.ell(32, 31, 4, 4, lava, { flat: true }); P.ell(32, 31, 2, 2, mag, { flat: true });
    P.line(22, 28, 27, 36, lava, 0.6); P.line(42, 28, 37, 36, lava, 0.6);
    // 화산 어깨
    for (const sx of [17, 47]) { P.poly([[sx - 8, 28], [sx - 3, 16], [sx + 3, 16], [sx + 8, 28]], rock2); P.ell(sx, 16, 3, 1.5, lava, { flat: true }); P.ell(sx, 12, 2, 3, mag, { flat: true }); }
    // 팔과 망치
    P.ell(14, 36, 4, 8, rock); P.ell(50, 36, 4, 8, rock, { same: true });
    P.line(52, 44, 56, 16, '#6a4a2a', 1.3);
    P.rect(48, 8, 16, 9, iron); P.rect(48, 15, 16, 2, '#5a5a68', { same: true }); P.rect(53, 9, 6, 2, lava, { flat: true });
    // 머리 (뿔 투구)
    P.poly([[25, 12], [20, 2], [28, 9]], rock2); P.poly([[39, 12], [44, 2], [36, 9]], rock2, { same: true });
    P.ell(32, 15, 7.5, 7, rock);
    P.rect(25, 18, 14, 2, iron);
  },
  dinomini(P, C, A, F) {
    const body = '#3a2668', core = '#ff4ac8', ring = '#8af0ff', bone = '#e8e0f8';
    A.front = true; A.head = { x: 32, y: 14, r: 7 }; A.eyes = [[28.5, 15, 1.6], [35.5, 15, 1.6]]; A.eyeStyle = 'glow'; A.eyeCol = core;
    P.ell(32, 34, 26, 8, ring, { flat: true, hole: 0.84 });
    P.poly([[32, 22], [10, 10], [16, 24], [6, 30], [24, 30]], shade(body, 0.15)); P.poly([[32, 22], [54, 10], [48, 24], [58, 30], [40, 30]], shade(body, 0.15), { same: true });
    P.line(32, 40, 40, 52, body, 2.6); P.line(40, 52, 30, 58, body, 2.2, { same: true }); P.line(30, 58, 22, 54, body, 1.6, { same: true });
    P.ell(32, 32, 9, 11, body);
    for (let i = 0; i < 4; i++) P.rect(27, 25 + i * 4, 10, 1.3, bone, { same: true });
    P.poly([[32, 26], [37, 32], [32, 39], [27, 32]], core);
    P.dot(32, 31, '#ffffff', 2);
    P.ell(32, 15, 7.5, 6.5, bone);
    P.poly([[26, 12], [22, 2], [29, 9]], body); P.poly([[38, 12], [42, 2], [35, 9]], body, { same: true });
    P.poly([[28, 19], [36, 19], [32, 23]], body);
    for (const [x, y] of [[8, 46], [56, 46], [14, 56], [50, 58]]) P.poly([[x, y - 3], [x + 2, y], [x, y + 3], [x - 2, y]], ring);
  },
};

// ----- 특징(부품) -----
// 각 특징은 [레이어, 그리기] (레이어: back=몸 뒤, body=몸 위, head=머리 위)
const FEAT = {
  belly: ['none', () => { }],
  leaf_head: ['head', (P, C, A) => { const h = A.head; P.line(h.x, h.y - h.r + 1, h.x + 1, h.y - h.r - 4, '#4a7a2a', 0.8); P.poly([[h.x + 1, h.y - h.r - 3], [h.x + 9, h.y - h.r - 9], [h.x + 5, h.y - h.r - 1]], C[2] === '#2f8a3a' || C[2].startsWith('#4') || C[2].startsWith('#3') ? C[2] : '#4aa83a'); P.poly([[h.x, h.y - h.r - 3], [h.x - 7, h.y - h.r - 7], [h.x - 3, h.y - h.r]], shade(C[2] || '#4aa83a', 0.2), { same: true }); }],
  tail_leaf: ['back', (P, C, A) => { const t = A.tail; P.line(t.x, t.y, t.x + 10, t.y - 6, C[0], 2.2); P.poly([[t.x + 8, t.y - 6], [t.x + 18, t.y - 18], [t.x + 14, t.y - 4]], C[2]); }],
  tail_flame: ['back', (P, C, A) => { const t = A.tail; P.line(t.x, t.y, t.x + 9, t.y - 8, C[0], 2.2); P.ell(t.x + 11, t.y - 12, 4, 6, '#ff8a2a'); P.ell(t.x + 11, t.y - 11, 2, 3, '#ffe36a', { same: true }); }],
  tail_flame_g: ['back', (P, C, A) => { const t = A.tail; P.line(t.x, t.y, t.x + 10, t.y - 8, C[0], 2.4); P.poly([[t.x + 7, t.y - 8], [t.x + 12, t.y - 22], [t.x + 17, t.y - 8], [t.x + 12, t.y - 5]], C[2]); P.ell(t.x + 12, t.y - 10, 2.2, 3.5, '#e8dcff', { same: true }); }],
  tail_long: ['back', (P, C, A) => { const t = A.tail; P.line(t.x, t.y, t.x + 10, t.y - 3, C[0], 2.4); P.line(t.x + 10, t.y - 3, t.x + 16, t.y - 10, C[0], 1.6, { same: true }); }],
  tail_long_b: ['back', (P, C, A) => { const t = A.tail; P.line(t.x, t.y, t.x + 14, t.y + 4, C[1], 1.5); P.line(t.x + 2, t.y - 2, t.x + 16, t.y - 4, C[2], 1.2); }],
  tail_thin: ['back', (P, C, A) => { const t = A.tail; P.line(t.x, t.y, t.x + 12, t.y - 2, C[2], 0.8); P.line(t.x + 12, t.y - 2, t.x + 15, t.y - 10, C[2], 0.8, { same: true }); }],
  tail_fluffy: ['back', (P, C, A) => { const t = A.tail; P.ell(t.x + 6, t.y - 6, 6, 9, C[0]); P.ell(t.x + 8, t.y - 12, 3, 4, C[1], { same: true }); }],
  tail_fan: ['back', (P, C, A) => { const t = A.tail; for (let i = -2; i <= 2; i++) P.ell(t.x + 8 + i * 3, t.y - 4 + Math.abs(i) * 2, 3, 9, i % 2 ? C[2] : C[0], { same: i > -2 }); }],
  tail_snake: ['back', (P, C, A) => { const t = A.tail; P.line(t.x, t.y, t.x + 8, t.y - 10, C[3], 1.8); P.line(t.x + 8, t.y - 10, t.x + 4, t.y - 18, C[3], 1.8, { same: true }); P.ell(t.x + 5, t.y - 20, 3, 2.5, C[3], { same: true }); }],
  wings: ['back', (P, C, A) => { const b = A.body; const y = b.y - b.ry; P.poly([[b.x - 4, y + 4], [b.x - 26, y - 16], [b.x - 22, y + 2], [b.x - 28, y + 8], [b.x - 8, y + 10]], C[2]); P.poly([[b.x + 4, y + 4], [b.x + 26, y - 16], [b.x + 22, y + 2], [b.x + 28, y + 8], [b.x + 8, y + 10]], C[2], { same: true }); }],
  wings_bug: ['back', (P, C, A) => { const b = A.body; const y = b.y - b.ry; P.ell(b.x - 12, y - 2, 11, 6, shade(C[2], 0.4)); P.ell(b.x + 12, y - 2, 11, 6, shade(C[2], 0.4), { same: true }); P.ell(b.x - 10, y + 6, 8, 4, shade(C[2], 0.25)); P.ell(b.x + 10, y + 6, 8, 4, shade(C[2], 0.25), { same: true }); }],
  wings_moth: ['back', (P, C, A) => { const b = A.body; P.ell(b.x - 15, b.y - 14, 14, 11, C[1]); P.ell(b.x + 15, b.y - 14, 14, 11, C[1], { same: true }); P.ell(b.x - 11, b.y + 2, 9, 8, C[1]); P.ell(b.x + 11, b.y + 2, 9, 8, C[1], { same: true });
    P.ell(b.x - 16, b.y - 15, 4, 4, C[2]); P.ell(b.x + 16, b.y - 15, 4, 4, C[2], { same: true }); P.dot(b.x - 16, b.y - 15, C[3], 2); P.dot(b.x + 16, b.y - 15, C[3], 2); }],
  antennae: ['back', (P, C, A) => { const h = A.head; P.line(h.x - 3, h.y - h.r + 2, h.x - 7, h.y - h.r - 7, shade(C[0], -0.4), 0.6); P.line(h.x + 3, h.y - h.r + 2, h.x + 7, h.y - h.r - 7, shade(C[0], -0.4), 0.6); P.dot(h.x - 7, h.y - h.r - 7, C[2], 2); P.dot(h.x + 7, h.y - h.r - 7, C[2], 2); }],
  antennae_f: ['back', (P, C, A) => { const h = A.head; for (const s of [-1, 1]) { P.line(h.x + s * 2, h.y - h.r + 2, h.x + s * 9, h.y - h.r - 8, C[2], 0.6); P.ell(h.x + s * 9, h.y - h.r - 8, 2, 3, C[2]); } }],
  glow_tail: ['body', (P, C, A) => { const b = A.body; P.ell(b.x, b.y + 6, 6, 5, C[2], { flat: true }); P.dot(b.x, b.y + 6, '#ffffff', 2); }],
  stripes: ['body', (P, C, A) => { const b = A.body; for (let i = 0; i < 3; i++) P.ell(b.x, b.y + 1 + i * 4, b.rx - 1 - i, 1, C[1], { same: i > 0 }); }],
  stripes_back: ['body', (P, C, A) => { const b = A.body; for (let i = 0; i < 3; i++) P.line(b.x - 8 + i * 6, b.y - b.ry + 1, b.x - 10 + i * 6, b.y - 1, C[1], 0.8, { same: i > 0 }); }],
  stinger: ['back', (P, C, A) => { const b = A.body; P.poly([[b.x - 3, b.y + b.ry - 2], [b.x, b.y + b.ry + 8], [b.x + 3, b.y + b.ry - 2]], '#2a2a2a'); }],
  skirt: ['body', (P, C, A) => { const b = A.body; for (let i = -3; i <= 3; i++) P.ell(b.x + i * 4, b.y + 4, 3, 5, i % 2 ? C[1] : C[2], { same: i > -3 }); }],
  ears_round: ['back', (P, C, A) => { const h = A.head; const off = A.side ? [-3, 6] : [-h.r * 0.7, h.r * 0.7]; for (const o of off) { P.ell(h.x + o, h.y - h.r + 1, 5, 5, C[0], { same: o !== off[0] }); P.ell(h.x + o, h.y - h.r + 1, 3, 3, C[2] || C[1]); } }],
  ears_pointy: ['back', (P, C, A) => { const h = A.head; const off = A.side ? [-1, 7] : [-h.r * 0.6, h.r * 0.6]; for (const o of off) P.poly([[h.x + o - 4, h.y - h.r + 4], [h.x + o + (A.side ? 1 : o > 0 ? 3 : -3), h.y - h.r - 8], [h.x + o + 4, h.y - h.r + 4]], C[0], { same: o !== off[0] }); }],
  whiskers: ['head', (P, C, A) => { const h = A.head; P.line(h.x - 10, h.y + 4, h.x - 16, h.y + 2, '#3a3a3a', 0.4); P.line(h.x - 10, h.y + 5, h.x - 16, h.y + 7, '#3a3a3a', 0.4); P.dot(h.x - 9, h.y + 3, C[2], 2); }],
  snout: ['none', () => { }],
  mask: ['head', (P, C, A) => { const h = A.head; P.rect(h.x - h.r, h.y - 3, h.r * 2, 5, C[2]); }],
  scarf: ['body', (P, C, A) => { const b = A.body; P.ell(b.x, b.y - b.ry + 2, b.rx - 1, 3, C[3]); P.poly([[b.x + 3, b.y - b.ry + 3], [b.x + 9, b.y - b.ry + 12], [b.x + 5, b.y - b.ry + 12]], C[3], { same: true }); }],
  mane: ['back', (P, C, A) => { const h = A.head; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; P.ell(h.x + Math.cos(a) * h.r * 0.95, h.y + Math.sin(a) * h.r * 0.9, h.r * 0.5, h.r * 0.5, C[1], { same: i > 0 }); } }],
  crown: ['head', (P, C, A) => { const h = A.head, y = h.y - h.r + 1; P.poly([[h.x - 6, y + 2], [h.x - 6, y - 5], [h.x - 3, y - 1], [h.x, y - 7], [h.x + 3, y - 1], [h.x + 6, y - 5], [h.x + 6, y + 2]], '#f0c94a'); P.dot(h.x, y - 1, '#e8303a', 1.5); }],
  tiara: ['head', (P, C, A) => { const h = A.head, y = h.y - h.r + 1; P.poly([[h.x - 5, y + 1], [h.x, y - 5], [h.x + 5, y + 1]], '#f0d870'); P.dot(h.x, y - 1, C[2], 1.6); }],
  spikes: ['back', (P, C, A) => { const b = A.body; const n = 4; for (let i = 0; i < n; i++) { const x = b.x - b.rx * 0.6 + i * (b.rx * 1.2 / (n - 1)), y = b.y - b.ry + 1; P.poly([[x - 3, y + 3], [x + (A.side ? 2 : 0), y - 7], [x + 3, y + 3]], C[2], { same: i > 0 }); } }],
  horn1: ['back', (P, C, A) => { const h = A.head; P.poly([[h.x - 2, h.y - h.r + 3], [h.x + 1, h.y - h.r - 8], [h.x + 3, h.y - h.r + 3]], shade(C[1], -0.05)); }],
  horns2: ['back', (P, C, A) => { const h = A.head; const off = A.side ? [-1, 6] : [-h.r * 0.5, h.r * 0.5]; for (const o of off) P.poly([[h.x + o - 2.5, h.y - h.r + 4], [h.x + o + (A.side ? 3 : o > 0 ? 5 : -5), h.y - h.r - 7], [h.x + o + 2.5, h.y - h.r + 3]], shade(C[1], -0.15), { same: o !== off[0] }); }],
  horns_big: ['back', (P, C, A) => { const h = A.head; P.line(h.x, h.y - h.r + 2, h.x + 10, h.y - h.r - 10, C[2], 2.4); P.line(h.x + 10, h.y - h.r - 10, h.x + 22, h.y - h.r - 4, C[2], 1.8, { same: true }); P.line(h.x + 6, h.y - h.r + 2, h.x + 16, h.y - h.r - 8, shade(C[2], -0.2), 2); }],
  beard: ['head', (P, C, A) => { const h = A.head; P.poly([[h.x - 7, h.y + 5], [h.x - 3, h.y + 5], [h.x - 5, h.y + 13]], C[1]); }],
  tusks: ['head', (P, C, A) => { const h = A.head; P.poly([[h.x - 9, h.y + 5], [h.x - 14, h.y - 2], [h.x - 7, h.y + 3]], C[2]); }],
  claws: ['body', (P, C, A) => { for (const [x, y] of A.hands || []) { for (let k = -1; k <= 1; k++) P.line(x + k * 1.5, y + 4, x + k * 1.5 - 1, y + 7, '#f2eee0', 0.5, { same: k > -1 }); } }],
  volcano_back: ['back', (P, C, A) => { const b = A.body; P.poly([[b.x - 12, b.y - 4], [b.x - 4, b.y - 20], [b.x + 6, b.y - 20], [b.x + 14, b.y - 4]], C[3]); P.ell(b.x + 1, b.y - 20, 5, 2, C[1]); P.ell(b.x + 1, b.y - 24, 3, 4, C[2], { flat: true }); }],
  collar: ['body', (P, C, A) => { const h = A.head; P.ell(h.x + 4, h.y + h.r - 1, 7, 2.5, '#c8302a'); P.dot(h.x + 3, h.y + h.r + 1, '#f0c94a', 1.8); }],
  heads3: ['head', (P, C, A) => { const h = A.head; for (const [dx, dy] of [[8, -8], [10, 5]]) { P.ell(h.x + dx, h.y + dy, h.r * 0.85, h.r * 0.75, C[0]); P.poly([[h.x + dx - 2, h.y + dy - h.r * 0.6], [h.x + dx + 1, h.y + dy - h.r - 5], [h.x + dx + 3, h.y + dy - h.r * 0.5]], C[0], { same: true }); A.extraEyes = (A.extraEyes || []).concat([[h.x + dx - 3, h.y + dy - 1, 1.8], [h.x + dx + 3, h.y + dy - 1, 1.8]]); } }],
  club: ['head', (P, C, A) => { const [x, y] = A.hands[1]; P.line(x, y + 2, x + 6, y - 22, '#7a5a3a', 2.4); P.ell(x + 6, y - 22, 4, 5, '#7a5a3a', { same: true }); }],
  glass: ['body', (P, C, A) => { const b = A.body; P.dot(b.x - 4, b.y - 4, '#ffffff', 2); P.line(b.x - 2, b.y - 7, b.x + 4, b.y - 9, '#ffffff', 0.5); }],
  crest: ['back', (P, C, A) => { const h = A.head; for (let i = 0; i < 3; i++) P.poly([[h.x - 2 + i * 3, h.y - h.r + 3], [h.x + 2 + i * 5, h.y - h.r - 9 + i * 2], [h.x + 4 + i * 3, h.y - h.r + 3]], C[2], { same: i > 0 }); }],
  headband: ['head', (P, C, A) => { const h = A.head; P.rect(h.x - h.r, h.y - 4, h.r * 2, 3.5, C[3]); P.poly([[h.x + h.r - 2, h.y - 3], [h.x + h.r + 7, h.y - 8], [h.x + h.r + 6, h.y]], C[3], { same: true }); }],
  bill: ['head', (P, C, A) => { const h = A.head; P.poly([[h.x - 4, h.y - 2], [h.x - 20, h.y], [h.x - 4, h.y + 2]], C[2]); }],
  fins: ['back', (P, C, A) => { const b = A.body; P.poly([[b.x - 6, b.y], [b.x - 18, b.y - 6], [b.x - 14, b.y + 4]], C[2]); P.poly([[b.x + 6, b.y], [b.x + 18, b.y - 6], [b.x + 14, b.y + 4]], C[2], { same: true }); }],
  sail: ['back', (P, C, A) => { const b = A.body; P.poly([[b.x - 10, b.y - 8], [b.x - 4, b.y - 26], [b.x + 12, b.y - 22], [b.x + 12, b.y - 8]], shade(C[0], 0.15)); }],
  coin: ['head', (P, C, A) => { const h = A.head; P.ell(h.x, h.y - h.r - 4, 5, 5, C[2]); P.dot(h.x, h.y - h.r - 4, shade(C[2], -0.3), 2); }],
  droplet: ['body', (P, C, A) => { const b = A.body; P.poly([[b.x + 10, b.y - 6], [b.x + 13, b.y], [b.x + 7, b.y]], '#bfe8ff'); }],
  long_hair: ['back', (P, C, A) => { const h = A.head; P.poly([[h.x - h.r - 1, h.y - 3], [h.x, h.y - h.r - 3], [h.x + h.r + 1, h.y - 3], [h.x + h.r + 3, h.y + 18], [h.x - h.r - 3, h.y + 18]], C[3]); }],
  fangs: ['head', (P, C, A) => { const h = A.head; P.poly([[h.x - 3, h.y + 4], [h.x - 2, h.y + 8], [h.x - 1, h.y + 4]], '#ffffff'); P.poly([[h.x + 1, h.y + 4], [h.x + 2, h.y + 8], [h.x + 3, h.y + 4]], '#ffffff', { same: true }); }],
  lemon: ['body', (P, C, A) => { const b = A.body; P.ell(b.x - b.rx + 1, b.y, 3, 2, C[0]); P.ell(b.x + b.rx - 1, b.y, 3, 2, C[0], { same: true }); }],
  dress: ['body', (P, C, A) => { const b = A.body; P.poly([[b.x - 6, b.y - 2], [b.x + 6, b.y - 2], [b.x + 14, b.y + 20], [b.x - 14, b.y + 20]], C[0]); P.poly([[b.x - 14, b.y + 18], [b.x + 14, b.y + 18], [b.x + 14, b.y + 20], [b.x - 14, b.y + 20]], C[2], { same: true }); }],
  spiky: ['back', (P, C, A) => { const b = A.body; for (let i = 0; i < 14; i++) { const a = Math.PI + i / 13 * Math.PI; const x = b.x + Math.cos(a) * b.rx, y = b.y + Math.sin(a) * b.ry; P.poly([[x - 2, y + 1], [x + Math.cos(a) * 7, y + Math.sin(a) * 7], [x + 2, y + 1]], C[2], { same: i > 0 }); } }],
  wisps: ['back', (P, C, A) => { const b = A.body; for (const [dx, dy] of [[-18, -10], [17, -6], [-14, 12]]) { P.ell(b.x + dx, b.y + dy, 3, 3.5, C[2], { flat: true }); P.dot(b.x + dx, b.y + dy, '#ffffff', 1); } }],
  pipes: ['head', (P, C, A) => { const [x, y] = A.hands[0]; for (let i = 0; i < 4; i++) P.rect(x - 4 + i * 2.2, y - 8, 1.8, 6 + i * 2, C[3], { same: i > 0 }); }],
  fur_legs: ['none', () => { }],
  nose_long: ['head', (P, C, A) => { const h = A.head; P.line(h.x, h.y + 2, h.x - 13, h.y + 1, C[0], 1); }],
  hat_cone: ['head', (P, C, A) => { const h = A.head; P.poly([[h.x - h.r, h.y - h.r + 4], [h.x + h.r, h.y - h.r + 4], [h.x + 3, h.y - h.r - 10]], C[2]); P.rect(h.x - h.r - 1, h.y - h.r + 3, h.r * 2 + 2, 2, C[3]); }],
  strings: ['back', (P, C, A) => { for (const [x, y] of A.hands) P.line(x, y, x, 0, '#e8e8e8', 0.3); }],
  flower: ['head', (P, C, A) => { const h = A.head; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; P.ell(h.x + 6 + Math.cos(a) * 3, h.y - h.r + Math.sin(a) * 3, 2.5, 2.5, '#a86ad8', { same: i > 0 }); } P.dot(h.x + 6, h.y - h.r, '#f0d040', 2); }],
  bolts: ['body', (P, C, A) => { const b = A.body; for (const s of [-1, 1]) P.poly([[b.x + s * 6, b.y + b.ry - 2], [b.x + s * 10, b.y + b.ry + 4], [b.x + s * 7, b.y + b.ry + 4], [b.x + s * 11, b.y + b.ry + 12], [b.x + s * 4, b.y + b.ry + 3], [b.x + s * 7, b.y + b.ry + 3]], C[2], { flat: true }); }],
  gears: ['body', (P, C, A) => { const b = A.body; P.ell(b.x + 2, b.y, 4, 4, '#a8a8b0', { hole: 0.4 }); P.line(b.x - 10, b.y - 8, b.x + 14, b.y - 14, C[2], 0.5); }],
  helmet: ['head', (P, C, A) => { const h = A.head; P.ell(h.x, h.y - h.r * 0.25, h.r + 1.5, h.r * 0.8, C[2] && A.o !== 'owl' ? C[2] : '#c8ccd8', { hole: 0 }); P.rect(h.x - h.r - 1, h.y - 1, h.r * 2 + 2, 2, shade(C[2] || '#c8ccd8', -0.2)); P.ell(h.x, h.y - h.r - 3, 3, 5, C[3] || '#c8302a'); }],
  shield: ['head', (P, C, A) => { const [x, y] = A.hands[0]; P.ell(x - 2, y - 6, 7, 9, C[3]); P.ell(x - 2, y - 6, 2.5, 3, '#f0c94a'); }],
  sword: ['head', (P, C, A) => { const [x, y] = A.hands[1]; P.line(x + 1, y, x + 5, y - 22, '#e8eef8', 1.1); P.line(x - 3, y - 1, x + 5, y + 1, '#c8a040', 0.8); }],
  cape: ['back', (P, C, A) => { const b = A.body; P.poly([[b.x - b.rx + 1, b.y - b.ry + 2], [b.x + b.rx - 1, b.y - b.ry + 2], [b.x + b.rx + 8, 60], [b.x - b.rx - 8, 60]], C[3]); }],
  curls: ['head', (P, C, A) => { const h = A.head; for (let i = 0; i < 6; i++) P.ell(h.x - h.r + 1 + i * (h.r * 2 - 2) / 5, h.y - h.r + 2 + (i % 2), 2.6, 2.6, shade(C[0], -0.08), { same: i > 0 }); }],
  sling: ['body', (P, C, A) => { const b = A.body; P.line(b.x - 8, b.y - 10, b.x + 9, b.y + 6, '#8a6a4a', 0.5); }],
  tiles: ['body', (P, C, A) => { const b = A.body; const cols = [C[2], C[3], C[1]]; for (let i = 0; i < 7; i++) P.rect(b.x - b.rx * 0.7 + (i % 4) * 4.5, b.y - 4 + Math.floor(i / 4) * 5, 3.5, 3.5, cols[i % 3], { flat: true }); }],
  armor: ['body', (P, C, A) => { const b = A.body; P.ell(b.x - 2, b.y + 2, 7, 6, C[3]); P.rect(b.x - 6, b.y - 2, 8, 1.5, '#e8b83a'); }],
  diamonds: ['body', (P, C, A) => { const b = A.body; for (let i = 0; i < 4; i++) { const x = b.x - 5 + (i % 2) * 8, y = b.y - 5 + Math.floor(i / 2) * 9; P.poly([[x, y - 4], [x + 4, y], [x, y + 4], [x - 4, y]], i % 3 ? C[1] : C[2], { flat: true }); } }],
  jester: ['head', (P, C, A) => { const h = A.head; P.poly([[h.x - h.r, h.y - 2], [h.x - 14, h.y - h.r - 6], [h.x, h.y - h.r - 2], [h.x + 14, h.y - h.r - 6], [h.x + h.r, h.y - 2]], C[0]); P.dot(h.x - 14, h.y - h.r - 6, C[2], 2.5); P.dot(h.x + 14, h.y - h.r - 6, C[2], 2.5); }],
  cocoa: ['body', (P, C, A) => { for (let i = 0; i < 12; i++) P.dot(16 + (i * 7) % 33, 25 + (i * 3) % 5, '#3a2010', 1); }],
  ash: ['body', (P, C, A) => { const b = A.body; for (let i = 0; i < 6; i++) P.dot(b.x - 8 + (i * 5) % 16, b.y - 8 + (i * 7) % 14, '#3a3a44', 1.2); }],
  neck_shine: ['body', (P, C, A) => { const h = A.head; P.ell(h.x + 4, h.y + h.r - 1, 6, 3, C[2]); }],
  medusa: ['back', (P, C, A) => { const h = A.head; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.95 + i * 0.18); const x = h.x + Math.cos(a) * 12, y = h.y + 6 + Math.sin(a) * 12; P.line(h.x + Math.cos(a) * 6, h.y + 6 + Math.sin(a) * 6, x, y, C[0], 1.4, { same: i > 0 }); P.dot(x, y, C[2], 2); } }],
  olive_crown: ['head', (P, C, A) => { const h = A.head; for (let i = 0; i < 7; i++) { const a = Math.PI * (1.05 + i * 0.15); P.ell(h.x + Math.cos(a) * h.r, h.y + Math.sin(a) * h.r, 2.6, 1.4, C[3], { same: i > 0 }); } P.dot(h.x - 4, h.y - h.r, '#3a4a1a', 2); P.dot(h.x + 5, h.y - h.r + 1, '#3a4a1a', 2); }],
  sepal_crown: ['head', (P, C, A) => { const h = A.head, y = 26; for (let i = -2; i <= 2; i++) P.poly([[h.x + i * 4 - 2, y + 2], [h.x + i * 7, y - 9 + Math.abs(i) * 2], [h.x + i * 4 + 2, y + 2]], C[2], { same: i > -2 }); P.rect(h.x - 1, y - 14, 2.5, 6, C[2]); }],
  sun_ring: ['back', (P, C, A) => { const b = A.body; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.poly([[b.x + Math.cos(a) * 18, b.y + Math.sin(a) * 18 - 2], [b.x + Math.cos(a + 0.12) * 24, b.y + Math.sin(a + 0.12) * 24 - 2], [b.x + Math.cos(a + 0.26) * 18, b.y + Math.sin(a + 0.26) * 18 - 2]], C[3], { same: i > 0, flat: true }); } }],
  noodles: ['back', (P, C, A) => { for (const [x, y] of A.hands) { const s = x < 32 ? -1 : 1; P.line(x, y, x + s * 6, y + 6, C[0], 1, { same: false }); P.line(x + s * 6, y + 6, x + s * 2, y + 12, C[0], 1, { same: true }); P.line(x + s * 2, y + 12, x + s * 9, y + 14, C[0], 1, { same: true }); } }],
  wheat_crown: ['head', (P, C, A) => { const h = A.head; for (let i = -2; i <= 2; i++) { P.line(h.x + i * 3, h.y - h.r + 2, h.x + i * 5, h.y - h.r - 8, C[2], 0.5); P.ell(h.x + i * 5, h.y - h.r - 9, 1.6, 3, C[0], { same: true }); } }],
  pot_head: ['head', (P, C, A) => { const h = A.head; P.poly([[h.x - h.r + 1, h.y - 3], [h.x + h.r - 1, h.y - 3], [h.x + h.r - 3, h.y - h.r - 3], [h.x - h.r + 3, h.y - h.r - 3]], C[0]); P.ell(h.x, h.y - h.r - 3, h.r - 3, 2, shade(C[0], 0.15), { same: true }); P.ell(h.x, h.y - h.r - 6, 2, 2, C[3] || '#333'); P.poly([[h.x - h.r + 2, h.y - 6], [h.x - h.r - 5, h.y - 9], [h.x - h.r - 3, h.y - 5]], C[0]); }],
  steam: ['head', (P, C, A) => { const h = A.head; for (const [dx, dy, r] of [[3, -h.r - 9, 3], [7, -h.r - 14, 2.4], [2, -h.r - 18, 2]]) P.ell(h.x + dx, h.y + dy, r, r, '#f2f2f6', { flat: true }); }],
  flame_feet: ['back', (P, C, A) => { for (const x of [25, 39]) P.ell(x, 57, 5, 4, C[2], { flat: true }); }],
  cheeks: ['none', () => { }],
  beret: ['head', (P, C, A) => { const h = A.head; P.ell(h.x - 2, h.y - h.r + 1, h.r * 0.85, 4, C[3]); P.dot(h.x - 2, h.y - h.r - 3, shade(C[3], -0.2), 2); }],
};

// ----- 조립 -----
const SpriteCache = {};
function buildSprite(spId, opt = {}) {
  const sp = SPECIES[spId] || { id: spId, sh: opt.sh, stage: 3, left: 0 };
  const sh = opt.sh || sp.sh;
  const key = spId + (opt.back ? ':b' : ':f') + (opt.shiny ? ':s' : '') + (opt.gmax ? ':g' : '') + (opt.inf ? ':i' : '');
  if (SpriteCache[key]) return SpriteCache[key];
  let C = (sh.c || ['#888', '#ccc', '#444', '#000']).slice();
  if (opt.shiny) C = C.map((c, i) => i < 3 ? hueShift(c, 150) : c);
  if (opt.gmax) C = C.map((c, i) => i < 3 ? mix(hueShift(c, 30), '#ffffff', 0.15) : c);
  let s = sh.s || 1;
  if (!sh.s && !sp.leg) {
    const tot = sp.stage + sp.left;
    s = tot === 1 ? 0.92 : tot === 2 ? (sp.stage === 1 ? 0.66 : 0.95) : [0.62, 0.8, 1][sp.stage - 1];
  }
  if (sp.leg === 1) s = sh.s || 1;
  const g = new Grid();
  const flipSide = opt.back && (sh.b === 'quad' || sh.b === 'bird' && sh.o !== 'owl' || sh.b === 'fish' || sh.b === 'larva' || sh.o === 'gondola');
  const P = new Pen(g, s, sh.w ? Math.min(sh.w, 1.25) : 1, flipSide);
  const A = { o: sh.o };
  const feats = (sh.f || []);
  const F = layer => { for (const f of feats) { const d = FEAT[f]; if (d && d[0] === layer) d[1](P, C, A); } };
  F.has = f => feats.includes(f);
  // 'blob' 변형(토마토·트러플)
  if (sh.b === 'blob' && sh.o === 'tomato') {
    BODY.blob(P, C, A, l => { F(l); if (l === 'body') { P.ell(32, 40, 18, 15, C[0]); P.ell(25, 36, 4, 3, shade(C[0], 0.35), { same: true }); A.eyes = [[25, 42, 2.8], [39, 42, 2.8]]; A.mouth = [32, 50]; } });
  } else if (sh.b === 'blob' && sh.o === 'truffle') {
    BODY.blob(P, C, A, l => { F(l); if (l === 'body') { for (const [x, y, r] of [[22, 36, 9], [40, 34, 10], [32, 46, 13], [24, 50, 8], [42, 50, 8]]) P.ell(x, y, r, r * 0.9, C[0], { same: true }); for (let i = 0; i < 18; i++) P.dot(18 + (i * 11) % 28, 30 + (i * 7) % 24, C[1], 1.5); A.eyes = [[26, 40, 2.6], [38, 40, 2.6]]; } });
  } else BODY[sh.b](P, C, A, F);
  contourPass(g);
  outlinePass(g, shade(mix(C[0], '#1a1626', 0.6), -0.4));
  if (!opt.back) {
    const es = A.eyeStyle || sh.e || 'cute';
    if (A.eyeCol) C[2] = A.eyeCol;
    drawEyes(P, A, es, C, A.side);
    if (A.extraEyes) drawEyes(P, { eyes: A.extraEyes }, es, C, true);
    if (A.mouth && !['calm', 'glow'].includes(es) && sh.b !== 'legend') { const [mx, my] = A.mouth; P.px(Math.round(P.X(mx)), Math.round(P.Y(my)), shade(C[0], -0.6)); if (es === 'cute') { P.px(Math.round(P.X(mx)) - 1, Math.round(P.Y(my)) - 1, shade(C[0], -0.6)); P.px(Math.round(P.X(mx)) + 1, Math.round(P.Y(my)) - 1, shade(C[0], -0.6)); } }
    if (feats.includes('cheeks') && A.eyes && A.eyes.length >= 2) for (const [ex, ey] of A.eyes.slice(0, 2)) { const X = Math.round(P.X(ex + (ex < 32 ? -3 : 3))), Y = Math.round(P.Y(ey + 4)); P.px(X, Y, '#ff8aa8'); P.px(X + 1, Y, '#ff8aa8'); }
  }
  const cvs = gridToCanvas(g);
  SpriteCache[key] = cvs; return cvs;
}

// ===== 월드 타일 =====
const TS = 16;
const TileCache = {};
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
// ---- 도트 타일 (GBA 시절 필드 느낌의 팔레트) ----
const THEME_COL = {
  grass: { G: '#88d070', g: '#68b858', h: '#a8e890', L: '#90d878', M: '#50a848', D: '#307830' },
  city: { G: '#88d070', g: '#68b858', h: '#a8e890', L: '#90d878', M: '#50a848', D: '#307830' },
  forest: { G: '#70b860', g: '#58a050', h: '#90d078', L: '#78c068', M: '#409040', D: '#206828' },
  ruins: { G: '#a0d078', g: '#88b860', h: '#b8e090', L: '#98d070', M: '#68a848', D: '#487830' },
  snow: { G: '#f0f8ff', g: '#c8d8f0', h: '#ffffff', L: '#e0f0ff', M: '#a8c8e8', D: '#7898c0' },
  volcano: { G: '#a89890', g: '#887870', h: '#c0b0a8', L: '#a09080', M: '#706058', D: '#504038' },
  beach: { G: '#f0e0a8', g: '#d8c088', h: '#f8f0c8', L: '#88d070', M: '#50a848', D: '#307830' },
  wheat: { G: '#a8d878', g: '#88c060', h: '#c0e898', L: '#f8e078', M: '#e0b840', D: '#a88020' },
  tomato: { G: '#98d870', g: '#78c058', h: '#b0e890', L: '#78c060', M: '#409838', D: '#286828' },
  indoor: { G: '#e0d8c8', g: '#c8c0b0', h: '#f0e8d8', L: '#c0b8a8', M: '#a09888', D: '#807868' },
};
function speckle(x, seed, cols, n) { const r = seeded(seed); for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, 1); } }
function pmap(x, rows, pal, ox = 0, oy = 0) {
  for (let y = 0; y < rows.length; y++) { const r = rows[y]; for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) { x.fillStyle = c; x.fillRect(ox + i, oy + y, 1, 1); } } }
}
const TM = {
  grass: ['GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGgGGGG', 'GGGhGGGGGGgGgGGG', 'GGgGgGGGGGGGGGGG', 'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGGGGhG',
    'GGGGGGGgGGGGGgGg', 'GGGGGGgGgGGGGGGG', 'GGGGGGGGGGGGGGGG', 'GhGGGGGGGGGGGGGG', 'gGgGGGGGGGGGGGGG', 'GGGGGGGGGGGGgGGG', 'GGGGGGGGGGGgGgGG', 'GGGGGGGGGGGGGGGG'],
  tall: ['GLhGGLhGGLhGGLhG', 'LMLGLMLGLMLGLMLG', 'MMMLMMMLMMMLMMML', 'MDMMMDMMMDMMMDMM', 'DMDMDMDMDMDMDMDM', 'MDDMMDDMMDDMMDDM', 'DDDDDDDDDDDDDDDD', 'gDDgDDDggDDgDDDg', 'GLhGGLhGGLhGGLhG', 'LMLGLMLGLMLGLMLG', 'MMMLMMMLMMMLMMML', 'MDMMMDMMMDMMMDMM', 'DMDMDMDMDMDMDMDM', 'MDDMMDDMMDDMMDDM', 'DDDDDDDDDDDDDDDD', 'DDDggDDgDDDggDDg'],
  wheat: ['LGLGLGLGLGLGLGLG', 'LMLMLMLMLMLMLMLM', 'MLMLMLMLMLMLMLML', 'LMLMLMLMLMLMLMLM', 'MDMDMDMDMDMDMDMD', 'DgDgDgDgDgDgDgDg', 'gGgGgGgGgGgGgGgG', 'GGGGGGGGGGGGGGGG',
    'GLGLGLGLGLGLGLGL', 'MLMLMLMLMLMLMLML', 'LMLMLMLMLMLMLMLM', 'MLMLMLMLMLMLMLML', 'DMDMDMDMDMDMDMDM', 'gDgDgDgDgDgDgDgD', 'GgGgGgGgGgGgGgGg', 'GGGGGGGGGGGGGGGG'],
  sand: ['SSSSSSSSSSSSSSSS', 'SSSSSSsSSSSSSSSS', 'SSsSSSSSSSSSSsSS', 'SSSSSSSSSSSSSSSS', 'SSSSSSSSSSlSSSSS', 'SSSSSlSSSSSSSSSS', 'SSSSSSSSSSSSSSsS', 'SsSSSSSSSSSSSSSS',
    'SSSSSSSSSsSSSSSS', 'SSSSSSSSSSSSSSSS', 'SSSSsSSSSSSSSSSS', 'SSSSSSSSSSSSlSSS', 'SSSSSSSSSSSSSSSS', 'SSlSSSSSSSSSSSSS', 'SSSSSSSSSSsSSSSS', 'SSSSSSSSSSSSSSSS'],
  water: ['WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWW', 'WWwwwWWWWWWWWWWW', 'WWWWWWWWWWWWWWWW', 'WWWWWWWWWwwwWWWW', 'WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWww',
    'wWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWW', 'WWWWWwwwWWWWWWWW', 'WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWwwW', 'WWWWWWWWWWWWWWWW', 'WWwWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWW'],
  flower: ['GGGGGGGGGGGGGGGG', 'GGGRGGGGGGGGGGGG', 'GGRYRGGGGGGGWGGG', 'GGGRGGGGGGGWYWGG', 'GGGgGGGGGGGGWGGG', 'GGGGGGGGGGGGgGGG', 'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG', 'GGGGGGWGGGGGGGGG', 'GGGGGWYWGGGGGRGG', 'GGGGGGWGGGGGRYRG', 'GGGGGGgGGGGGGRGG', 'GGGGGGGGGGGGGgGG', 'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGGGGGGG'],
  cliff: ['KKKKKKKKKKKKKKKK', 'kkkkkkkkkkkkkkkk', 'kKkkkkKkkkkkkKkk', 'kkkkkkkkkkkkkkkk', 'ddddkddddddkdddd', 'kkkkkkkkkkkkkkkk', 'kkkKkkkkkkKkkkkk', 'kkkkkkkkkkkkkkkk',
    'ddkddddddkdddddd', 'kkkkkkkkkkkkkkkk', 'kKkkkkkkKkkkkkKk', 'kkkkkkkkkkkkkkkk', 'dddddkdddddddkdd', 'kkkkkkkkkkkkkkkk', 'dddddddddddddddd', 'DDDDDDDDDDDDDDDD'],
  fence: ['................', '................', '................', '.BBB........BBB.', '.bbb........bbb.', 'BBBBBBBBBBBBBBBB', 'bbbbbbbbbbbbbbbb', '.bbb........bbb.',
    '.bbb........bbb.', 'BBBBBBBBBBBBBBBB', 'bbbbbbbbbbbbbbbb', '.bbb........bbb.', '.bbb........bbb.', '.ddd........ddd.', '................', '................'],
  sign: ['................', '..oooooooooooo..', '.oBBBBBBBBBBBBo.', '.oBbbbbbbbbbbBo.', '.oBBBBBBBBBBBBo.', '.oBbbbbbbbbbbBo.', '.oBBBBBBBBBBBBo.', '.obbbbbbbbbbbbo.',
    '..oooooBBooooo..', '.......Bb.......', '.......Bb.......', '.......Bb.......', '.......Bb.......', '......dddd......', '................', '................'],
};
const TP = { R: '#f05048', Y: '#f8e058', W: '#ffffff', S: '#e8d8a0', s: '#d0b880', l: '#f8ecc0', w: '#a0d0f8', K: '#d8b888', k: '#b89060', d: '#906838', D: '#684828', B: '#c89058', b: '#906030', o: '#583818' };
// 나무 같은 큰 오브젝트 (16x24, 위 칸을 덮는다)
const ObjCache = {};
function rast(x, cx, cy, rx, ry, col) { x.fillStyle = col; for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) { if (((i + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) x.fillRect(i, y, 1, 1); } }
function outlineCanvas(c, col) {
  const x = c.getContext('2d'), w = c.width, h = c.height, d = x.getImageData(0, 0, w, h), a = d.data, o = new Uint8ClampedArray(a);
  const [r, g, b] = hex2rgb(col);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const k = (y * w + i) * 4; if (a[k + 3]) continue; const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = i + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < w && Y < h && a[(Y * w + X) * 4 + 3]; }); if (nb) { o[k] = r; o[k + 1] = g; o[k + 2] = b; o[k + 3] = 255; } }
  x.putImageData(new ImageData(o, w, h), 0, 0);
}
function objImg(kind, theme) {
  const key = kind + theme; if (ObjCache[key]) return ObjCache[key];
  const [c, x] = mkCanvas(16, 28); const snow = theme === 'snow';
  if (kind === 'T') {
    const [L, M, D] = snow ? ['#f8fcff', '#c8e0d8', '#80a8a0'] : theme === 'forest' ? ['#78c868', '#409840', '#206828'] : ['#90e070', '#50b048', '#287830'];
    x.fillStyle = '#806040'; x.fillRect(6, 22, 4, 5); x.fillStyle = '#5a4028'; x.fillRect(8, 22, 2, 5);
    rast(x, 8, 18, 7.5, 5, D); rast(x, 7.5, 17, 7, 4.2, M);
    rast(x, 8, 12.5, 6.8, 4.8, D); rast(x, 7.5, 11.5, 6.3, 4, M);
    rast(x, 8, 7, 5.5, 4.2, D); rast(x, 7.5, 6, 5, 3.6, M);
    rast(x, 6, 5, 2.4, 1.6, L); rast(x, 5, 10.5, 2.6, 1.6, L); rast(x, 5, 16, 3, 1.6, L);
    outlineCanvas(c, snow ? '#587878' : '#184818');
  } else if (kind === 'Y') {
    x.fillStyle = '#6a4828'; x.fillRect(7, 23, 2, 4);
    rast(x, 8, 13, 4.5, 11, '#1e5a34'); rast(x, 7.5, 12, 3.8, 10, '#2e7a44'); rast(x, 6, 9, 1.5, 5, '#48a060');
    outlineCanvas(c, '#103820');
  } else if (kind === 'O') {
    x.fillStyle = '#7a6a54'; x.fillRect(7, 18, 3, 9); x.fillRect(5, 21, 2, 2); x.fillRect(10, 20, 2, 2);
    rast(x, 8, 12, 7.5, 6.5, '#6a8a5a'); rast(x, 7, 11, 6.5, 5.5, '#88a878'); rast(x, 5.5, 9.5, 3, 2.2, '#a8c898');
    for (const [a, b2] of [[4, 13], [10, 9], [11, 14], [7, 15]]) { x.fillStyle = '#3a4a24'; x.fillRect(a, b2, 1, 1); }
    outlineCanvas(c, '#344828');
  }
  ObjCache[key] = c; return c;
}
const OBJ_TILES = new Set(['T', 'Y', 'O']);
function tileImg(ch, theme, variant = 0, frame = 0) {
  const key = ch + theme + variant + ':' + frame + (ch === 'G' ? MapState.gymColor : ''); if (TileCache[key]) return TileCache[key];
  const T = THEME_COL[theme] || THEME_COL.grass;
  const [c, x] = mkCanvas(16, 16); const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const pal = { ...TP, ...T };
  const ground = () => { const rows = TM.grass.map((r, i) => TM.grass[(i + variant * 5) % 16]); if (theme === 'beach') pmap(x, TM.sand, pal); else pmap(x, rows.map(r => r.slice(variant * 3) + r.slice(0, variant * 3)), pal); };
  switch (ch) {
    case '.': case 'T': case 'Y': case 'O': ground(); break;
    case ',': if (theme === 'wheat') pmap(x, TM.wheat, pal); else if (theme === 'tomato') { pmap(x, TM.tall, pal); for (const [a, b] of [[3, 3], [11, 3], [6, 11], [13, 11]]) { R('#e83828', a, b, 2, 2); R('#ff9878', a, b, 1, 1); } } else pmap(x, TM.tall, pal); break;
    case '=': R('#d8d0c0', 0, 0, 16, 16); x.fillStyle = '#b8b0a0'; for (let r = 0; r < 4; r++) { x.fillRect(0, r * 4 + 3, 16, 1); for (let k = 0; k < 3; k++) x.fillRect(((r % 2) * 3 + k * 6) % 16, r * 4, 1, 3); } x.fillStyle = '#e8e2d4'; for (let r = 0; r < 4; r++) x.fillRect(((r % 2) * 3 + 1) % 16, r * 4, 4, 1); break;
    case '-': case 's': pmap(x, TM.sand.map(r => r.slice(variant * 4) + r.slice(0, variant * 4)), pal); break;
    case 'p': R('#ece0c4', 0, 0, 16, 16); R('#d0c0a0', 0, 7, 16, 1); R('#d0c0a0', 7, 0, 1, 16); R('#d0c0a0', 0, 15, 16, 1); R('#d0c0a0', 15, 0, 1, 16); R('#f8f0dc', 1, 0, 5, 1); R('#f8f0dc', 9, 8, 5, 1); break;
    case 'a': R('#a09088', 0, 0, 16, 16); speckle(x, 9 + variant, ['#887870', '#b8a8a0'], 14); break;
    case '*': pmap(x, TM.flower, pal); break;
    case '~': case 'b': {
      pmap(x, TM.water.map((r, i) => { const o = (frame * 2 + i) % 16; return r.slice(o) + r.slice(0, o); }), { W: '#5898e8', w: '#a8d8f8' });
      if (ch === 'b') { R('#c89058', 0, 1, 16, 14); x.fillStyle = '#905c30'; for (let i = 0; i < 4; i++) x.fillRect(i * 4, 1, 1, 14); R('#604020', 0, 1, 16, 1); R('#604020', 0, 14, 16, 1); R('#e0b078', 1, 2, 14, 1); }
      break;
    }
    case '#': pmap(x, TM.cliff, pal); break;
    case '^': R('#9890a0', 0, 0, 16, 16); x.fillStyle = '#b8b0c0'; for (let y = 0; y < 16; y++) x.fillRect(Math.max(0, 6 - (y >> 1)), y, Math.min(16, (y >> 1) * 2 + 2), 1); x.fillStyle = '#f8f8ff'; x.fillRect(5, 1, 3, 2); x.fillRect(4, 3, 5, 1); x.fillStyle = '#706878'; for (let y = 6; y < 16; y++) x.fillRect(10 + ((16 - y) >> 1), y, 16, 1); break;
    case 'f': ground(); pmap(x, TM.fence, pal); break;
    case 'S': ground(); pmap(x, TM.sign, pal); break;
    case 'R': ground(); for (const [r1, r2, col] of [[7, 4, '#584858'], [6, 3, '#786878'], [4, 2, '#281828']]) { x.fillStyle = col; for (let y = -r2; y <= r2; y++) { const hw = Math.round(r1 * Math.sqrt(1 - (y / (r2 + 0.5)) ** 2)); x.fillRect(8 - hw, 10 + y, hw * 2, 1); } } break;
    case 'L': R('#c83818', 0, 0, 16, 16); x.fillStyle = frame ? '#ff8828' : '#f86018'; for (let i = 0; i < 4; i++) x.fillRect((i * 5 + frame * 2) % 14, i * 4 + 1, 4, 2); R('#ffd848', (frame * 5 + 3) % 12, 7, 2, 1); break;
    case 'V': ground(); R('#805830', 3, 4, 1, 12); R('#805830', 12, 4, 1, 12); R('#3a8030', 0, 1, 16, 6); R('#58a048', 0, 1, 16, 2); R('#285820', 0, 6, 16, 1); for (const [a, b] of [[2, 7], [8, 8], [13, 7]]) { R('#683068', a, b, 3, 3); R('#a058a0', a, b, 1, 1); } break;
    case 'G': { const gc = MapState.gymColor || '#c8c0b0'; R(shade(gc, 0.6), 0, 0, 16, 16); R(shade(gc, 0.4), 0, 0, 8, 8); R(shade(gc, 0.4), 8, 8, 8, 8); R(shade(gc, 0.75), 0, 0, 8, 1); R(shade(gc, 0.75), 8, 8, 8, 1); break; }
    case '_': R('#c03838', 0, 0, 16, 16); R('#e0a840', 0, 1, 16, 1); R('#e0a840', 0, 14, 16, 1); R('#d85050', 0, 3, 16, 1); break;
    case 'x': R('#605868', 0, 0, 16, 16); R('#787080', 0, 0, 16, 11); R('#888090', 0, 0, 16, 1); R('#484050', 0, 15, 16, 1); break;
    case 'F': R('#d8d0c0', 0, 0, 16, 16); pmap(x, ['....oooooooo....', '..ooKKKKKKKKoo..', '.oKKWWWWWWWWKKo.', '.oKWWwWWWWwWWKo.', 'oKWWWWWKKWWWWWKo', 'oKWWWWKllKWWWWKo', 'oKWwWWKllKWWwWKo', 'oKWWWWWKKWWWWWKo', 'oKWWWWWWWWWWWWKo', '.oKWWwWWWWWwWKo.', '.oKKWWWWWWWWKKo.', '..ooKKKKKKKKoo..', '....oooooooo....'], { o: '#908878', K: '#f0ece0', W: '#5898e8', w: frame ? '#ffffff' : '#a8d8f8', l: '#ffffff' }, 0, 2); break;
    case 'A': ground(); R('#a8a090', 3, 7, 10, 9); R('#d8d0c0', 2, 5, 12, 3); R('#f0e8d8', 2, 5, 12, 1); R('#888070', 3, 14, 10, 2); R('#e8c048', 7, 2, 2, 3); break;
    case 'c': ground(); R('#f0ece0', 4, 1, 8, 15); R('#d0c8b8', 9, 1, 3, 15); R('#ffffff', 5, 1, 2, 15); R('#c0b8a8', 3, 0, 10, 2); R('#c0b8a8', 3, 14, 10, 2); break;
    case 'r': ground(); R('#c8c0b0', 2, 8, 6, 6); R('#a8a090', 8, 10, 6, 5); R('#e8e0d0', 2, 8, 6, 1); R('#d8d0c0', 9, 10, 5, 1); break;
    case 'u': ground(); R('#909098', 4, 12, 8, 4); R('#d8d8e0', 6, 4, 4, 8); R('#b8b8c8', 8, 4, 2, 8); R('#d8d8e0', 6, 1, 4, 3); break;
    case 'k': ground(); R(T.g, 0, 10, 16, 2); R(shade(T.g, -0.25), 0, 12, 16, 1); break;
    default: ground();
  }
  TileCache[key] = c; return c;
}
const SOLID = new Set(['T', 'Y', 'O', '~', '#', '^', 'f', 'S', 'R', 'L', 'V', 'x', 'F', 'A', 'c', 'r', 'u']);

// ----- 건물 -----
const BUILD = {
  house: { w: 4, h: 3, door: [1, 2] }, center: { w: 5, h: 4, door: [2, 3] }, shop: { w: 4, h: 3, door: [1, 2] },
  gym: { w: 6, h: 5, door: [2, 4] }, lab: { w: 6, h: 4, door: [2, 3] }, colosseum: { w: 12, h: 8, door: [5, 7] },
  shrine: { w: 6, h: 5, door: [2, 4] }, tower: { w: 2, h: 5, door: null }, station: { w: 5, h: 3, door: [2, 2] },
};
const BuildCache = {};
function buildingImg(kind, opt = {}) {
  const key = kind + (opt.color || '') + (opt.roof || ''); if (BuildCache[key]) return BuildCache[key];
  const b = BUILD[kind]; const w = b.w * 16, h = b.h * 16; const [c, x] = mkCanvas(w, h);
  const R = (col, a, bb, ww, hh) => { x.fillStyle = col; x.fillRect(a, bb, ww, hh); };
  const roofTiles = (col, y0, y1) => { R(col, 0, y0, w, y1 - y0); x.fillStyle = shade(col, -0.2); for (let yy = y0 + 3; yy < y1; yy += 4) { x.fillRect(0, yy, w, 1); for (let xx = (yy / 4 % 2) * 3; xx < w; xx += 6) x.fillRect(xx, yy - 3, 1, 3); } R(shade(col, -0.35), 0, y1 - 1, w, 2); };
  const windows = (y, n, col = '#7ab8e8', sh = '#3a7a4a') => { for (let i = 0; i < n; i++) { const wx = Math.round((i + 0.5) * w / n) - 4; R(sh, wx - 2, y, 2, 8); R(sh, wx + 8, y, 2, 8); R('#fff', wx - 1, y - 1, 10, 10); R(col, wx, y, 8, 8); R('#fff', wx + 3, y, 1, 8); } };
  const door = (dx, dy, col = '#7a4a2a') => { R('#3a2a1a', dx + 2, dy, 12, 16); R(col, dx + 3, dy + 1, 10, 15); R(shade(col, 0.2), dx + 3, dy + 1, 10, 2); R('#e8c04a', dx + 10, dy + 8, 1, 2); };
  if (kind === 'house') { R('#f2e2c0', 2, 14, w - 4, h - 14); R('#d8c49c', 2, h - 3, w - 4, 3); roofTiles(opt.roof || '#d0643a', 0, 16); windows(20, 2); door(16, 32); }
  else if (kind === 'center') { R('#f6f2ec', 2, 18, w - 4, h - 18); roofTiles('#e04848', 0, 20); R('#fff', 30, 3, 20, 14); R('#e04848', 31, 4, 18, 6); R('#3a3a3a', 31, 10, 18, 1); x.fillStyle = '#fff'; x.beginPath(); x.arc(40, 10, 3, 0, 7); x.fill(); x.strokeStyle = '#3a3a3a'; x.stroke(); windows(28, 4, '#9ad0f0', '#e04848'); door(32, 48, '#5aa0e8'); R('#e04848', 2, h - 3, w - 4, 3); }
  else if (kind === 'shop') { R('#f6f2ec', 2, 14, w - 4, h - 14); roofTiles('#3a7ae0', 0, 16); R('#fff', 12, 4, 40, 9); x.fillStyle = '#3a7ae0'; x.font = 'bold 8px sans-serif'; x.textAlign = 'center'; x.fillText('SHOP', 32, 12); windows(20, 2, '#9ad0f0', '#3a7ae0'); door(16, 32, '#5aa0e8'); }
  else if (kind === 'lab') { R('#f2f2f6', 2, 16, w - 4, h - 16); roofTiles('#5a7aa0', 0, 18); windows(24, 4, '#9ad0f0', '#5a7aa0'); door(32, 48, '#8a8a9a'); }
  else if (kind === 'gym') {
    const col = opt.color || '#c8c0b0';
    R('#e8e2d6', 0, 18, w, h - 18); for (let i = 0; i < 6; i++) { R('#f6f2ea', 4 + i * 16, 22, 6, h - 30); R('#c8c0b0', 4 + i * 16, 22, 1, h - 30); }
    x.fillStyle = shade(col, -0.1); x.beginPath(); x.moveTo(0, 20); x.lineTo(w / 2, 0); x.lineTo(w, 20); x.fill();
    x.fillStyle = '#f6f2ea'; x.beginPath(); x.moveTo(10, 18); x.lineTo(w / 2, 4); x.lineTo(w - 10, 18); x.fill();
    x.fillStyle = col; x.beginPath(); x.arc(w / 2, 13, 4, 0, 7); x.fill();
    R(col, 0, 18, w, 4); R(col, 0, h - 4, w, 4); door(32, 64, shade(col, -0.2));
  }
  else if (kind === 'colosseum') {
    x.fillStyle = '#c8a878'; x.beginPath(); x.ellipse(w / 2, h / 2 + 8, w / 2, h / 2 - 8, 0, 0, 7); x.fill();
    R('#c8a878', 0, 40, w, h - 40);
    for (let tier = 0; tier < 4; tier++) { const y = 26 + tier * 24; R(tier % 2 ? '#d8bc8c' : '#e2c89a', 0, y, w, 24); for (let i = 0; i < 12; i++) { const ax = 4 + i * 16; R('#5a3e24', ax + 3, y + 6, 10, 16); x.fillStyle = '#5a3e24'; x.beginPath(); x.arc(ax + 8, y + 7, 5, Math.PI, 0); x.fill(); R('#b89868', ax, y, 1, 24); } R('#a88a5a', 0, y, w, 2); }
    R('#e8d0a0', 0, 18, w, 8); for (let i = 0; i < 24; i++) R('#a88a5a', i * 8, 18, 1, 8);
    R('#c8a878', 76, 110, 40, 18); door(88, 112, '#5a3e24');
    x.fillStyle = THEME.main; R(THEME.main, 92, 4, 8, 14); R(THEME.accent, 92, 4, 8, 3);
  }
  else if (kind === 'shrine') {
    R('#d8d2c4', 0, 66, w, 14); R('#c8c0b0', 4, 70, w - 8, 4);
    for (let i = 0; i < 5; i++) { R('#ece6da', 6 + i * 20, 22, 8, 46); R('#cfc8b8', 11 + i * 20, 22, 3, 46); }
    R('#e2dccc', 0, 16, w, 8); x.fillStyle = '#ece6da'; x.beginPath(); x.moveTo(0, 17); x.lineTo(w / 2, 0); x.lineTo(w, 17); x.fill();
    x.fillStyle = THEME.main; x.beginPath(); x.arc(w / 2, 10, 3, 0, 7); x.fill();
    R('#2a2430', 38, 50, 20, 18);
  }
  else if (kind === 'station') { R('#e8dcc0', 2, 14, w - 4, h - 14); roofTiles('#5a8a5a', 0, 16); R('#fff', 16, 3, 48, 9); x.fillStyle = '#3a6a3a'; x.font = 'bold 7px sans-serif'; x.textAlign = 'center'; x.fillText('TAXI·BOAT', 40, 10); door(32, 32, '#7a5a3a'); }
  BuildCache[key] = c; return c;
}

// ===== 사람 도트 =====
const CharCache = {};
const LOOKS = {
  player: { skin: '#f6d0a8', hair: '#3a2a22', hat: null, shirt: null, pants: '#2a3a5a', shoes: '#3a2a2a', style: 'cap' },
  rival: { skin: '#f0c49a', hair: '#e8c04a', shirt: '#2a9a6a', pants: '#3a3a3a', shoes: '#222', style: 'spiky' },
  prof: { skin: '#f6d6b8', hair: '#d8d8e0', shirt: '#f6f6f6', pants: '#7a5aa0', shoes: '#3a2a3a', style: 'long' },
  mom: { skin: '#f6d0a8', hair: '#7a4a2a', shirt: '#e88a9a', pants: '#5a5a7a', shoes: '#3a2a2a', style: 'long' },
  man: { skin: '#e8b890', hair: '#4a3a2a', shirt: '#4a8ac8', pants: '#5a4a3a', shoes: '#2a2a2a', style: 'short' },
  woman: { skin: '#f6d0a8', hair: '#a84a2a', shirt: '#e8c04a', pants: '#a84a6a', shoes: '#2a2a2a', style: 'long' },
  kid: { skin: '#f6d0a8', hair: '#2a2a2a', shirt: '#e85a4a', pants: '#3a5aa0', shoes: '#2a2a2a', style: 'short', small: true },
  old: { skin: '#e8c0a0', hair: '#e8e8e8', shirt: '#8a6a4a', pants: '#5a4a3a', shoes: '#2a2a2a', style: 'bald' },
  hiker: { skin: '#d8a070', hair: '#5a3a2a', shirt: '#c87a3a', pants: '#5a5a3a', shoes: '#3a2a1a', style: 'cap', hat: '#7a5a2a' },
  bugkid: { skin: '#f6d0a8', hair: '#3a2a1a', shirt: '#7ac84a', pants: '#e8d8a0', shoes: '#3a2a1a', style: 'cap', hat: '#e8c84a', small: true },
  swimmer: { skin: '#e8b890', hair: '#2a2a3a', shirt: '#3a8ae8', pants: '#3a8ae8', shoes: '#e8b890', style: 'short' },
  chef: { skin: '#f0c8a0', hair: '#3a2a1a', shirt: '#f6f6f6', pants: '#3a3a3a', shoes: '#2a2a2a', style: 'chef' },
  fan: { skin: '#f0c8a0', hair: '#2a2a2a', shirt: '#e8302a', pants: '#1a1a1a', shoes: '#1a1a1a', style: 'spiky', scarf: '#f0e040' },
  nurse: { skin: '#f6d6b8', hair: '#f08aa8', shirt: '#ffffff', pants: '#ffc8d8', shoes: '#f08aa8', style: 'long', hat: '#ffffff' },
  clerk: { skin: '#f0c8a0', hair: '#2a2a3a', shirt: '#3a7ae0', pants: '#2a2a3a', shoes: '#2a2a2a', style: 'short' },
  leader: { skin: '#f0c8a0', hair: '#2a2a3a', shirt: '#888', pants: '#2a2a3a', shoes: '#1a1a1a', style: 'spiky', cape: true },
  chairman: { skin: '#e8c0a0', hair: '#c8c8c8', shirt: '#3a3a5a', pants: '#2a2a3a', shoes: '#1a1a1a', style: 'short', cape: false, tie: '#c8302a' },
  champ: { skin: '#f0c8a0', hair: '#5a2a6a', shirt: '#e8c04a', pants: '#2a2a3a', shoes: '#1a1a1a', style: 'long', cape: true },
  gladiator: { skin: '#d8a070', hair: '#c8302a', shirt: '#b8bcc8', pants: '#8a5a3a', shoes: '#5a3a1a', style: 'helmet' },
};
function charImg(lookKey, dir, frame, over) {
  const look = Object.assign({}, LOOKS[lookKey] || LOOKS.man, over || {});
  if (lookKey === 'player' && !over) { look.shirt = THEME.main; look.hat = THEME.main; }
  const key = lookKey + dir + frame + JSON.stringify(over || '') + (lookKey === 'player' ? THEME.main : '');
  if (CharCache[key]) return CharCache[key];
  const [c, x] = mkCanvas(16, 20); const R = (col, a, b, w, h) => { if (!col) return; x.fillStyle = col; x.fillRect(a, b, w, h); };
  const o = '#20202a', sm = look.small ? 2 : 0;
  const step = frame % 2 ? 1 : 0, lf = frame === 1 ? -1 : frame === 3 ? 1 : 0;
  // 그림자
  x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(8, 18.5, 5, 1.6, 0, 0, 7); x.fill();
  if (look.cape) { R(shade(look.shirt, -0.3), 3, 9 + sm, 10, 8 - sm); }
  // 다리
  if (dir === 'left' || dir === 'right') {
    R(o, 5, 14, 6, 5); R(look.pants, 6, 14, 4, 3); R(look.shoes, 5 + (lf < 0 ? -1 : lf > 0 ? 1 : 0), 17, 3, 2); R(look.shoes, 8 - (lf < 0 ? -1 : lf > 0 ? 1 : 0), 17, 3, 2);
  } else {
    R(o, 4, 14, 8, 5); R(look.pants, 5, 14, 6, 3 - (lf ? 0 : 0));
    R(look.shoes, 5, 17 - (lf < 0 ? 1 : 0), 3, 2); R(look.shoes, 8, 17 - (lf > 0 ? 1 : 0), 3, 2);
  }
  // 몸
  R(o, 3, 9 + sm, 10, 6 - sm); R(look.shirt, 4, 9 + sm, 8, 5 - sm);
  if (look.scarf) R(look.scarf, 4, 9 + sm, 8, 1);
  if (look.tie && dir === 'down') R(look.tie, 7, 10 + sm, 2, 3);
  if (dir !== 'up') R(shade(look.shirt, 0.25), 5, 10 + sm, 2, 1);
  // 팔
  if (dir === 'left' || dir === 'right') { R(look.skin, dir === 'left' ? 7 + lf : 7 - lf, 11 + sm, 2, 3); }
  else { R(look.skin, 3, 11 + sm + (lf > 0 ? -1 : 0), 1, 3); R(look.skin, 12, 11 + sm + (lf < 0 ? -1 : 0), 1, 3); }
  // 머리
  const hy = sm;
  R(o, 3, 1 + hy, 10, 9); R(look.skin, 4, 2 + hy, 8, 7);
  const hair = look.hair, hat = look.hat;
  if (look.style === 'chef') { R('#ffffff', 3, -1 + hy, 10, 5); R('#ffffff', 4, -3 + hy, 8, 3); R(hair, 4, 4 + hy, 8, 1); }
  else if (look.style === 'helmet') { R('#c8ccd8', 3, 0 + hy, 10, 5); R(hair, 6, -2 + hy, 4, 3); }
  else if (look.style === 'cap' || hat) { R(hat || THEME.main, 3, 0 + hy, 10, 4); R(shade(hat || THEME.main, -0.25), 3, 3 + hy, 10, 1); if (dir === 'down') R(shade(hat || THEME.main, -0.25), 4, 4 + hy, 8, 1); if (dir === 'left') R(hat || THEME.main, 1, 3 + hy, 3, 1); if (dir === 'right') R(hat || THEME.main, 12, 3 + hy, 3, 1); R(hair, 4, 4 + hy, 1, 2); R(hair, 11, 4 + hy, 1, 2); }
  else if (look.style === 'spiky') { R(hair, 3, 0 + hy, 10, 4); R(hair, 2, 1 + hy, 2, 2); R(hair, 12, 1 + hy, 2, 2); R(hair, 5, -1 + hy, 2, 2); R(hair, 9, -1 + hy, 2, 2); }
  else if (look.style === 'long') { R(hair, 3, 1 + hy, 10, 3); R(hair, 3, 3 + hy, 2, 7); R(hair, 11, 3 + hy, 2, 7); }
  else if (look.style === 'bald') { R(hair, 3, 4 + hy, 2, 3); R(hair, 11, 4 + hy, 2, 3); }
  else { R(hair, 3, 1 + hy, 10, 3); }
  if (dir === 'up') { R(look.style === 'bald' ? look.skin : hair, 4, 2 + hy, 8, 6); if (look.style === 'cap' || hat) R(hat || THEME.main, 4, 1 + hy, 8, 4); }
  else if (dir === 'down') { R(o, 5, 5 + hy, 1, 2); R(o, 10, 5 + hy, 1, 2); }
  else if (dir === 'left') { R(o, 5, 5 + hy, 1, 2); R(look.skin, 3, 5 + hy, 1, 2); }
  else { R(o, 10, 5 + hy, 1, 2); R(look.skin, 12, 5 + hy, 1, 2); }
  CharCache[key] = c; return c;
}
// 트레이너 전신 (배틀 화면용, 48x60 도트)
function trainerBig(lookKey, over) {
  const key = 'big' + lookKey + JSON.stringify(over || '') + THEME.main;
  if (CharCache[key]) return CharCache[key];
  const look = Object.assign({}, LOOKS[lookKey] || LOOKS.man, over || {});
  if (lookKey === 'player' && !over) { look.shirt = THEME.main; look.hat = THEME.main; }
  const [c, x] = mkCanvas(48, 60);
  const R = (col, a, b, w, h) => { if (!col) return; x.fillStyle = col; x.fillRect(a, b, w, h); };
  const E = (col, cx, cy, rx, ry) => { if (!col) return; x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.fill(); };
  const sh = look.shirt, shD = shade(sh, -0.25), pn = look.pants, sk = look.skin, hr = look.hair, skD = shade(sk, -0.15);
  if (look.cape) { x.fillStyle = shade(sh, -0.4); x.beginPath(); x.moveTo(12, 22); x.lineTo(36, 22); x.lineTo(42, 58); x.lineTo(6, 58); x.fill(); }
  if (look.style === 'long') R(hr, 13, 10, 22, 20);
  // 다리
  R(pn, 16, 40, 7, 15); R(pn, 25, 40, 7, 15); R(shade(pn, -0.25), 22, 42, 1, 13); R(shade(pn, -0.2), 16, 52, 7, 1);
  R(look.shoes, 14, 54, 9, 4); R(look.shoes, 25, 54, 9, 4);
  // 몸통
  x.fillStyle = sh; x.beginPath(); x.moveTo(15, 22); x.lineTo(33, 22); x.lineTo(35, 42); x.lineTo(13, 42); x.fill();
  R(shD, 13, 39, 22, 3); R(shade(sh, 0.2), 17, 24, 3, 12);
  if (look.style === 'chef' || lookKey === 'prof') { R('#ffffff', 21, 22, 6, 20); }
  if (look.tie) R(look.tie, 23, 23, 2, 12);
  if (look.scarf) R(look.scarf, 15, 21, 18, 3);
  if (lookKey === 'player' || lookKey === 'rival') { R('#f6f6f6', 22, 22, 4, 4); R(shD, 23, 26, 2, 14); }
  // 팔
  R(sh, 9, 23, 6, 12); R(sh, 33, 23, 6, 12); R(shD, 9, 33, 6, 2); R(shD, 33, 33, 6, 2);
  R(sk, 9, 35, 6, 5); R(sk, 33, 35, 6, 5);
  if (lookKey === 'player') { E('#20202a', 38, 38, 3.6, 3.6); E('#e83a3a', 38, 37, 3, 2); R('#f6f6f6', 35, 38, 6, 2); }
  // 목·머리
  R(skD, 21, 19, 6, 4);
  E(sk, 24, 12, 9, 9.5);
  E(skD, 18, 14, 1.5, 2.5); E(skD, 30, 14, 1.5, 2.5);
  // 눈·입
  R('#20202a', 19, 12, 2, 3); R('#20202a', 27, 12, 2, 3); R('#ffffff', 19, 12, 1, 1); R('#ffffff', 27, 12, 1, 1);
  R(shade(sk, -0.35), 22, 18, 4, 1);
  // 머리카락/모자
  const st = look.style, hat = look.hat;
  if (st === 'chef') { E('#ffffff', 24, 1, 10, 6); R('#ffffff', 15, 1, 18, 6); R(hr, 15, 6, 18, 2); }
  else if (st === 'helmet') { E('#c8ccd8', 24, 7, 11, 8); R('#c8ccd8', 13, 7, 22, 4); R('#9aa0b0', 13, 10, 22, 1); R(hr, 22, -2, 4, 6); }
  else if (st === 'cap' || hat) { const hc = hat || THEME.main; E(hc, 24, 5, 10, 6); R(hc, 14, 5, 20, 4); R(shade(hc, -0.3), 12, 8, 24, 2); R(hr, 15, 9, 3, 4); R(hr, 30, 9, 3, 4); R('#ffffff', 22, 2, 4, 3); }
  else if (st === 'spiky') { E(hr, 24, 6, 10, 6); for (const [a, b] of [[14, 2], [18, -1], [24, -3], [30, -1], [34, 2]]) { x.fillStyle = hr; x.beginPath(); x.moveTo(a - 3, b + 6); x.lineTo(a, b); x.lineTo(a + 3, b + 6); x.fill(); } R(hr, 14, 6, 4, 6); R(hr, 30, 6, 4, 6); }
  else if (st === 'long') { E(hr, 24, 6, 10, 6); R(hr, 14, 6, 4, 10); R(hr, 30, 6, 4, 10); }
  else if (st === 'bald') { R(hr, 14, 9, 3, 6); R(hr, 31, 9, 3, 6); R(shade(sk, 0.25), 21, 4, 4, 2); }
  else { E(hr, 24, 6, 10, 6); R(hr, 14, 6, 3, 6); R(hr, 31, 6, 3, 6); }
  // 외곽선
  const im = x.getImageData(0, 0, 48, 60), d = im.data, out = new Uint8ClampedArray(d);
  for (let yy = 0; yy < 60; yy++) for (let xx = 0; xx < 48; xx++) {
    const i = (yy * 48 + xx) * 4; if (d[i + 3] > 128) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = xx + dx, Y = yy + dy; return X >= 0 && Y >= 0 && X < 48 && Y < 60 && d[(Y * 48 + X) * 4 + 3] > 128; });
    if (nb) { out[i] = 28; out[i + 1] = 26; out[i + 2] = 38; out[i + 3] = 255; }
  }
  for (let i = 3; i < out.length; i += 4) if (out[i] > 0 && out[i] < 255) out[i] = 255;
  x.putImageData(new ImageData(out, 48, 60), 0, 0);
  CharCache[key] = c; return c;
}
