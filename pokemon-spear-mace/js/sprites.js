'use strict';
// ===== 포켓몬 도트 생성기 =====
// 템플릿은 64 좌표계로 쓰고, 96x96 격자(1.5배)에 그려 픽셀 밀도를 높인다.
// 5단계 음영 + 경계 디더 + 부위 색에 맞춘 외곽선(sel-out) + 큰 눈.
const SN = 96, K = SN / 64;
let SQ = 4; // 도형 각짐 정도(2=원, 클수록 네모)
class Grid {
  constructor() { this.c = new Uint16Array(SN * SN); this.part = new Uint16Array(SN * SN); this.pid = 1; this.pal = [null]; this.idx = {}; this.base = [null]; this.fixed = new Uint8Array(SN * SN); }
  col(hex, baseHex) { const k = hex + '|' + (baseHex || hex); if (this.idx[k] === undefined) { this.idx[k] = this.pal.length; this.pal.push(hex); this.base.push(baseHex || hex); } return this.idx[k]; }
  // 0 기본 1 그림자 2 밝음 3 하이라이트 4 깊은 그림자
  tones(hex) { return [this.col(hex, hex), this.col(shade(mix(hex, '#3a2a6a', 0.12), -0.22), hex), this.col(shade(hex, 0.18), hex), this.col(shade(mix(hex, '#fffbe8', 0.2), 0.5), hex), this.col(shade(mix(hex, '#2a1a4a', 0.2), -0.4), hex)]; }
  np() { this.pid++; }
  put(x, y, ci) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= SN || y >= SN) return; const i = y * SN + x; this.c[i] = ci; this.part[i] = this.pid; }
  get(x, y) { if (x < 0 || y < 0 || x >= SN || y >= SN) return 0; return this.c[y * SN + x]; }
}
class Pen {
  constructor(g, s, w, flip) { this.g = g; this.s = s; this.w = w; this.flip = flip; }
  X(x) { const v = (32 + (x - 32) * this.s * this.w) * K; return this.flip ? SN - 1 - v : v; }
  Y(y) { return (61 - (60 - y) * this.s) * K; }
  ell(cx, cy, rx, ry, hex, o = {}) {
    if (!hex) return; const g = this.g; if (!o.same) g.np();
    const T = o.flat ? [0, 0, 0, 0, 0].map(() => g.col(hex, hex)) : g.tones(hex);
    const X = this.X(cx), Y = this.Y(cy), RX = Math.max(0.7, rx * this.s * this.w * K), RY = Math.max(0.7, ry * this.s * K);
    for (let y = Math.floor(Y - RY); y <= Math.ceil(Y + RY); y++) for (let x = Math.floor(X - RX); x <= Math.ceil(X + RX); x++) {
      const nx = (x + 0.5 - X) / RX, ny = (y + 0.5 - Y) / RY; const q = o.round ? 2 : SQ; const r2 = Math.abs(nx) ** q + Math.abs(ny) ** q;
      if (r2 > 1) continue;
      if (o.hole && Math.abs((x + 0.5 - X) / (RX * o.hole)) ** q + Math.abs((y + 0.5 - Y) / (RY * o.hole)) ** q < 1) continue;
      const lx = this.flip ? -nx : nx; const d = lx * 0.5 + ny * 0.85; const dith = (x + y) & 1;
      let t = 0;
      if (d > 0.62 && r2 > 0.5) t = 4;
      else if (d > 0.34 || (d > 0.27 && dith)) t = 1;
      else if (Math.abs((lx + 0.4) / 0.22) ** 4 + Math.abs((ny + 0.55) / 0.14) ** 4 < 1) t = 3;
      else if (d < -0.42 || (d < -0.36 && dith)) t = 2;
      g.put(x, y, T[t]);
    }
  }
  poly(pts, hex, o = {}) {
    if (!hex) return; const g = this.g; if (!o.same) g.np();
    const T = o.flat ? [0, 0, 0, 0, 0].map(() => g.col(hex, hex)) : g.tones(hex);
    const P = pts.map(([x, y]) => [this.X(x), this.Y(y)]);
    const ys = P.map(p => p[1]); const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    const xsAll = P.map(p => p[0]); const xL = Math.min(...xsAll), xR = Math.max(...xsAll);
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) {
        const ty = (yc - y0) / Math.max(1, y1 - y0); let tx = (x + 0.5 - xL) / Math.max(1, xR - xL); if (this.flip) tx = 1 - tx;
        const d = ty * 0.75 + tx * 0.35; const dith = (x + y) & 1;
        g.put(x, y, T[d > 0.92 ? 4 : d > 0.7 || (d > 0.64 && dith) ? 1 : (d < 0.2 && !o.noLight) ? 2 : 0]);
      }
    }
  }
  line(x0, y0, x1, y1, hex, th = 1.5, o = {}) {
    if (!hex) return; const g = this.g; if (!o.same) g.np();
    const T = g.tones(hex); const X0 = this.X(x0), Y0 = this.Y(y0), X1 = this.X(x1), Y1 = this.Y(y1);
    const n = Math.max(1, Math.ceil(Math.hypot(X1 - X0, Y1 - Y0) * 2)); const r = Math.max(0.55, th * this.s * K);
    for (let i = 0; i <= n; i++) { const t = i / n, cx = X0 + (X1 - X0) * t, cy = Y0 + (Y1 - Y0) * t;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dy = (y + 0.5 - cy) / r; if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) g.put(x, y, T[dy > 0.35 ? 1 : dy < -0.5 && r > 1.2 ? 2 : 0]);
      } }
  }
  rect(x, y, w, h, hex, o = {}) { this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], hex, o); }
  dot(x, y, hex, sz = 1) { const g = this.g, ci = g.col(hex); const X = this.X(x), Y = this.Y(y); const r = Math.max(1, Math.round(sz * this.s * K));
    for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) g.put(X + i - (r >> 1), Y + j - (r >> 1), ci); }
  px(x, y, hex) { this.g.put(x, y, this.g.col(hex)); }
}
// 부품 경계선: 나중에 그린 부품을 감싸는 진한 선
function contourPass(g) {
  const out = new Uint16Array(g.c);
  for (let y = 0; y < SN; y++) for (let x = 0; x < SN; x++) {
    const i = y * SN + x, c = g.c[i]; if (!c) continue;
    const p = g.part[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= SN || ny >= SN) continue;
      const j = ny * SN + nx; if (g.c[j] && g.part[j] > p && g.base[g.c[j]] !== g.base[c]) { out[i] = g.col(shade(mix(g.base[c], '#201830', 0.3), -0.5), g.base[c]); break; }
    }
  }
  g.c = out;
}
// 바깥 외곽선: 맞닿은 부위 색의 어두운 톤(위쪽 가장자리는 조금 밝게)
function outlinePass(g) {
  const out = new Uint16Array(g.c);
  for (let y = 0; y < SN; y++) for (let x = 0; x < SN; x++) {
    const i = y * SN + x; if (g.c[i]) continue;
    let nb = 0, top = false;
    if (g.get(x, y + 1)) { nb = g.get(x, y + 1); top = true; } else nb = g.get(x + 1, y) || g.get(x - 1, y) || g.get(x, y - 1);
    if (!nb) continue;
    const b = g.base[nb] || '#404040';
    out[i] = g.col(shade(mix(b, '#1a1030', 0.45), top ? -0.45 : -0.62), '#000000');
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

// ----- 눈: 큰 홍채 + 하이라이트 두 개 -----
function eyeIris(C) {
  // 눈동자 색: 포인트 색이 너무 밝으면 진하게
  const c = C[4] || C[2] || '#4a3a8a';
  return lum(c) > 0.62 ? shade(c, -0.45) : lum(c) < 0.15 ? '#5a4aa8' : c;
}
function drawEyes(P, A, style, C, side) {
  if (!A.eyes) return;
  const g = P.g; const dark = '#1e1830', wht = '#ffffff';
  for (const [ex, ey, sz0] of A.eyes) {
    const sz = (sz0 || 2.6); const X = Math.round(P.X(ex)), Y = Math.round(P.Y(ey));
    const R = Math.max(1.4, sz * P.s * K);
    const put = (x, y, h) => g.put(X + x, Y + y, g.col(h));
    const inward = side ? -1 : (ex < 32 ? 1 : -1);
    const iris = A.eyeCol || eyeIris(C);
    if (style === 'cute' || style === 'owl' || style === 'cyclops') {
      const rx = R * (style === 'cyclops' ? 1.25 : 0.82), ry = R * (style === 'cyclops' ? 1.25 : 1.12);
      const Ri = Math.ceil(Math.max(rx, ry)) + 1;
      for (let y = -Ri; y <= Ri; y++) for (let x = -Ri; x <= Ri; x++) {
        const nx = (x + 0.5) / (rx + 0.5), ny = (y + 0.5) / (ry + 0.5); const r2 = Math.abs(nx) ** 3.2 + Math.abs(ny) ** 3.2; if (r2 > 1) continue;
        let c = r2 > 0.55 ? dark : ny > 0.05 ? iris : shade(iris, -0.5);
        if (ny > 0.45 && r2 <= 0.55) c = shade(iris, 0.35);
        if (style === 'owl' && r2 > 0.2) c = r2 > 0.75 ? dark : '#f8d838';
        put(x, y, c);
      }
      const hs = Math.max(1, Math.round(R * 0.42));
      for (let y = 0; y < hs; y++) for (let x = 0; x < hs; x++) put(-Math.round(rx * 0.45) + x, -Math.round(ry * 0.55) + y, wht);
      if (R > 2.2) put(Math.round(rx * 0.35), Math.round(ry * 0.35), wht);
    } else if (style === 'sharp' || style === 'angry') {
      const rx = R * 1.05, ry = R * 0.72;
      for (let y = -Math.ceil(ry) - 1; y <= Math.ceil(ry) + 1; y++) for (let x = -Math.ceil(rx) - 1; x <= Math.ceil(rx) + 1; x++) {
        const nx = (x + 0.5) / (rx + 0.5), ny = (y + 0.5 - (x * inward) * 0.12) / (ry + 0.5); const r2 = nx * nx + ny * ny; if (r2 > 1) continue;
        put(x, y, r2 > 0.7 ? dark : wht);
      }
      const ix = Math.round(rx * 0.3) * inward, ir = Math.max(1, ry * 0.75);
      for (let y = -Math.ceil(ir); y <= Math.ceil(ir); y++) for (let x = -Math.ceil(ir); x <= Math.ceil(ir); x++) if ((x / ir) ** 2 + (y / ir) ** 2 <= 1 && (Math.abs(y) < ry)) put(ix + x, y, (x * x + y * y) < ir * ir * 0.25 ? dark : iris);
      put(ix - Math.round(ir * 0.4) * inward - (inward > 0 ? 0 : 0), -1, wht);
      for (let x = -Math.ceil(rx) - 1; x <= Math.ceil(rx) + 1; x++) { put(x, -Math.ceil(ry) - (style === 'angry' && x * inward > 0 ? 0 : 1) + Math.round(x * inward * 0.12), dark); }
      if (style === 'angry') for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) put(x, -Math.ceil(ry) - 2 - Math.round((x * inward + rx) / (2 * rx) * 2), shade(C[0], -0.6));
    } else if (style === 'calm') {
      const rx = Math.ceil(R);
      for (let x = -rx; x <= rx; x++) { const y = Math.round(-Math.sqrt(Math.max(0, 1 - (x / (rx + 0.5)) ** 2)) * R * 0.5); put(x, y, dark); put(x, y + 1, dark); }
      put(inward * -(rx + 1), 0, dark);
    } else if (style === 'sleepy') {
      const rx = Math.ceil(R); for (let x = -rx; x <= rx; x++) { put(x, 0, dark); } put(-rx, -1, dark); put(rx, -1, dark);
    } else if (style === 'glow') {
      const gc = A.eyeCol || C[2] || '#ff4ac8'; const rx = R * 0.95, ry = R * 0.8;
      for (let y = -Math.ceil(ry) - 1; y <= Math.ceil(ry) + 1; y++) for (let x = -Math.ceil(rx) - 1; x <= Math.ceil(rx) + 1; x++) {
        const r2 = ((x + 0.5) / (rx + 0.5)) ** 2 + ((y + 0.5) / (ry + 0.5)) ** 2; if (r2 > 1) continue;
        put(x, y, r2 < 0.25 ? wht : r2 < 0.6 ? shade(gc, 0.45) : gc);
      }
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
    A.head = { x: 32, y: 15.6, r: 8.4 }; A.body = { x: 32, y: 33, rx: 8, ry: 9 }; A.tail = { x: 38, y: 42, d: 1 }; A.hands = [[20.5, 42], [43.5, 42]]; A.front = true;
    A.eyes = [[28.8, 16.8, 2.6], [35.2, 16.8, 2.6]]; A.mouth = [32, 21.4];
    F('back');
    const leg = F.has('fur_legs') ? C[0] : C[1], legD = shade(leg, -0.1), foot = shade(C[0], -0.2);
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.poly([[m(27), 38], [m(31.4), 38], [m(30.9), 49], [m(27.9), 49]], leg);
      P.poly([[m(28), 48.5], [m(30.9), 48.5], [m(30.5), 57], [m(28.3), 57]], legD, { same: true });
      P.poly([[m(26.6), 56.4], [m(31.2), 56.4], [m(31.6), 60.6], [m(25), 60.6]], foot);
    }
    P.poly([[23, 24], [41, 24], [39.2, 32], [36.6, 39.4], [27.4, 39.4], [24.8, 32]], C[0]);
    if (F.has('belly')) P.ell(32, 31, 4.4, 5, C[1]);
    F('body');
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.line(m(24.5), 26, m(21.2), 34, C[0], 1.9); P.line(m(21.2), 34, m(20.6), 40, C[0], 1.6, { same: true });
      P.ell(m(20.5), 41.6, 2.2, 2, C[1]);
    }
    P.ell(32, 23, 2.6, 2.2, C[1]);
    P.ell(32, 15.6, 8.4, 8, C[0]);
    P.ell(32, 18, 6.2, 5, A.face === 'skin' ? C[1] : shade(C[0], 0.3));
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
    A.head = { x: 17, y: 30, r: 9 }; A.body = { x: 36, y: 41, rx: 14, ry: 8.5 }; A.tail = { x: 49, y: 37, d: 1 }; A.hands = [[26, 56], [44, 56]]; A.side = true;
    A.eyes = [[13.4, 29.4, 2.3], [20, 29.4, 2.1]]; A.mouth = [10.5, 35.5];
    F('back');
    const dk = shade(C[0], -0.2), paw = shade(C[0], 0.22);
    P.poly([[30, 44], [34.2, 44], [33.6, 57.6], [30.6, 57.6]], dk); P.poly([[44, 43], [48.4, 42.5], [48.8, 57.6], [45.6, 57.6]], dk, { same: true });
    P.ell(32, 58.6, 2.5, 1.5, shade(dk, 0.1)); P.ell(47.3, 58.6, 2.5, 1.5, shade(dk, 0.1), { same: true });
    P.ell(36, 41, 14, 8.6, C[0]);
    if (F.has('belly')) P.ell(34, 46.5, 10, 3.2, C[1]);
    P.poly([[23.5, 42.5], [29.2, 42.5], [28.6, 57.8], [24.8, 57.8]], C[0]); P.poly([[40, 43], [45.6, 43], [45.8, 57.8], [42, 57.8]], C[0], { same: true });
    P.ell(26.7, 59, 3, 1.7, paw); P.ell(43.9, 59, 3, 1.7, paw, { same: true });
    F('body');
    P.ell(23.5, 35, 6.2, 6.8, C[0]);
    P.ell(17.5, 30, 9.4, 8.4, C[0]);
    if (F.has('snout')) { P.ell(10.5, 34.2, 4.8, 3.4, C[1]); P.dot(6.6, 33, '#2a1a20', 1.3); }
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
  // 스피어의 전설: 창을 든 은빛 기사. 갈라진 망토 칼날이 등 뒤로 뻗는다.
  lancea(P, C, A) {
    const S = '#e8edf7', S2 = '#b4bfd6', B = '#3266d6', B2 = '#1d3c8e', Gd = '#f2c94c', Gl = '#7af0ff', Dk = '#222c48';
    A.front = true; A.eyes = [];
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.poly([[m(29), 20], [m(17), 23], [m(9), 38], [m(6), 56], [m(12), 51], [m(15), 37], [m(26), 28]], B);
      P.poly([[m(29), 24], [m(22), 33], [m(18), 49], [m(19), 60], [m(23), 52], [m(24.5), 38], [m(30), 30]], B2);
      P.line(m(16.5), 24, m(8.5), 40, Gl, 0.35); P.line(m(8.5), 40, m(6.5), 54, Gl, 0.35, { same: true });
    }
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.poly([[m(26), 37], [m(31), 37], [m(30.5), 47], [m(27), 47]], S);
      P.ell(m(28.7), 47.5, 1.9, 1.5, Gd);
      P.poly([[m(26.8), 48.5], [m(30.6), 48.5], [m(30.2), 57], [m(27.6), 57]], S2);
      P.poly([[m(26.5), 56.5], [m(30.8), 56.5], [m(31.2), 61], [m(23.5), 61]], B);
      P.poly([[m(26), 37], [m(31), 37], [m(29.5), 43], [m(25), 42]], B);
    }
    P.poly([[27.5, 33], [36.5, 33], [36, 38], [28, 38]], S2); P.rect(27.5, 35.4, 9, 1.4, Gd);
    P.poly([[23, 20], [41, 20], [39.5, 28], [36.5, 34], [27.5, 34], [24.5, 28]], S);
    P.poly([[27, 22.5], [37, 22.5], [35.5, 28.5], [32, 31], [28.5, 28.5]], '#f6f8fd');
    P.poly([[32, 23], [34.6, 24.6], [34.6, 27.6], [32, 29.2], [29.4, 27.6], [29.4, 24.6]], Gl, { flat: true }); P.dot(32, 26, '#ffffff', 1.4);
    P.poly([[28, 18.8], [36, 18.8], [34.5, 21.5], [29.5, 21.5]], Gd);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(24.5), 19], [m(14.5), 12.5], [m(17.5), 20], [m(16), 26.5], [m(25.5), 25]], S2); P.line(m(14.8), 13, m(24.2), 19.2, Gd, 0.4); }
    P.ell(20.5, 27.5, 2.3, 4.4, S); P.poly([[18.2, 30.5], [22.8, 30.5], [22.2, 37.5], [18.8, 37.5]], B); P.ell(20.5, 38.8, 2, 1.8, S2);
    // 창
    P.line(45.5, 13, 45.5, 61, '#c9a04e', 0.55);
    P.poly([[45.5, 0.5], [48.4, 6], [45.5, 11.5], [42.6, 6]], S); P.poly([[45.5, 2.6], [46.8, 6], [45.5, 9.4], [44.2, 6]], Gl, { flat: true });
    P.poly([[40.5, 11.2], [50.5, 11.2], [48.4, 13.6], [42.6, 13.6]], Gd);
    P.poly([[46.4, 14], [51.5, 15.5], [54.5, 21], [50.5, 18.6], [47, 16.5]], B);
    P.ell(43.5, 27.5, 2.3, 4.4, S); P.poly([[42, 30], [46.4, 29], [47.2, 34], [43, 35]], B); P.ell(45.5, 31.5, 2.1, 2, S2);
    // 투구
    P.rect(30.6, 17, 2.8, 3, S2);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(27.6), 11], [m(20.5), 5.5], [m(22.5), 11], [m(27), 14.5]], B); }
    P.ell(32, 13, 5, 5.6, S);
    P.poly([[32, 1], [33.9, 8.5], [32, 10.5], [30.1, 8.5]], Gd);
    P.poly([[27.8, 12.4], [36.2, 12.4], [35.2, 16.2], [32, 18.2], [28.8, 16.2]], Dk);
    P.poly([[28.8, 13.5], [31.4, 14.3], [31.1, 15.2], [29, 14.5]], Gl, { flat: true }); P.poly([[35.2, 13.5], [32.6, 14.3], [32.9, 15.2], [35, 14.5]], Gl, { flat: true });
  },
  // 메이스의 전설: 철퇴를 든 청동의 왕. 넓은 망토와 거대한 어깨갑옷.
  majesta(P, C, A) {
    const Bz = '#cc7c3c', Bz2 = '#8e4c26', Cr = '#b42c34', Cr2 = '#7a1a24', Gd = '#f2b84a', Dk = '#341612', Gl = '#ff9a3a', Mt = '#a2a2b2', Hn = '#efe6d2';
    A.front = true; A.eyes = [];
    P.poly([[22, 18], [42, 18], [55, 57], [47, 61], [32, 58], [17, 61], [9, 57]], Cr);
    P.poly([[25, 40], [39, 40], [48, 60], [32, 57], [16, 60]], Cr2);
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.poly([[m(22.5), 39], [m(30), 39], [m(30), 48], [m(23), 48]], Bz); P.ell(m(26.4), 48.6, 3, 2, Gd);
      P.poly([[m(22.8), 49.5], [m(30), 49.5], [m(30.6), 57], [m(22.4), 57]], Bz2);
      P.poly([[m(20.5), 56], [m(31), 56], [m(31.6), 61], [m(18.5), 61]], Dk);
    }
    P.poly([[21, 33.5], [43, 33.5], [45, 42.5], [19, 42.5]], Cr2);
    P.poly([[28, 33.5], [36, 33.5], [35, 47], [29, 47]], Cr); P.line(29, 47, 35, 47, Gd, 0.5);
    P.ell(32, 27.5, 11.5, 9, Bz); P.poly([[25, 21], [39, 21], [37, 30], [27, 30]], '#de8e4c');
    P.ell(32, 27, 3.4, 3.4, Gl, { flat: true }); P.ell(32, 27, 1.6, 1.6, '#fff0c0', { flat: true });
    P.rect(23.5, 33, 17, 2, Bz2);
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      for (const x of [13, 17.5, 22]) P.poly([[m(x) - 1.6, 20], [m(x), 12.5], [m(x) + 1.6, 20]], Mt);
      P.ell(m(18), 21.5, 8, 5.6, Gd); P.ell(m(18), 22.3, 6.6, 4.2, Bz);
    }
    P.ell(14.5, 29.5, 3.6, 6, Bz2); P.ell(14.5, 37.5, 3.9, 3.6, Bz); P.ell(14.5, 41.8, 3, 2.6, Bz2);
    // 철퇴
    P.line(50.5, 41, 53.5, 54, '#5a3a20', 0.95);
    P.ell(54.5, 55, 5.8, 5.2, Mt);
    for (const [dx, dy] of [[0, -8.5], [6.8, -4], [-6.8, -3.6], [7.4, 2.2], [-7, 2.6]]) P.poly([[54.5 + dx * 0.55 - 1.3, 55 + dy * 0.55], [54.5 + dx, 55 + dy], [54.5 + dx * 0.55 + 1.3, 55 + dy * 0.55]], '#d0d0dc');
    P.rect(52, 48.4, 5, 1.6, Gd);
    P.ell(49.5, 29.5, 3.6, 6, Bz2); P.ell(49.5, 37.5, 3.9, 3.6, Bz); P.ell(50.5, 41.8, 3, 2.6, Bz2);
    // 머리
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(26.5), 12], [m(20), 9.5], [m(17.5), 3], [m(22), 7], [m(27), 9.5]], Hn); }
    P.ell(32, 14.2, 6.3, 6, Bz);
    P.poly([[27.4, 13.2], [36.6, 13.2], [35.6, 18.6], [32, 19.8], [28.4, 18.6]], Dk);
    P.poly([[28.4, 14.4], [31.2, 15], [31, 15.9], [28.6, 15.3]], Gl, { flat: true }); P.poly([[35.6, 14.4], [32.8, 15], [33, 15.9], [35.4, 15.3]], Gl, { flat: true });
    P.poly([[25.5, 11.5], [26.6, 4.5], [29, 8.2], [32, 2.2], [35, 8.2], [37.4, 4.5], [38.5, 11.5]], Gd); P.dot(32, 7, '#e83040', 1.4);
  },
  // 보스: 수정과 갈비뼈로 된 작은 우주의 용
  dinomini(P, C, A) {
    const Bd = '#3c2674', Bd2 = '#251650', Bn = '#efe8ff', Cr = '#ff3ab8', Cy = '#8af0ff', Wg = '#5c3caa';
    A.front = true; A.eyes = [];
    P.ell(32, 31, 27, 8.5, Cy, { flat: true, hole: 0.88 });
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.poly([[m(30), 22], [m(13), 7], [m(17), 19], [m(5), 22], [m(18), 27], [m(9), 36], [m(26), 31]], Wg);
      P.line(m(13.5), 8, m(28), 22, Cy, 0.35); P.line(m(6), 22.5, m(27), 27, Cy, 0.3);
    }
    P.line(32, 40, 40, 49, Bd, 2.5); P.line(40, 49, 33.5, 56.5, Bd, 2, { same: true }); P.line(33.5, 56.5, 24.5, 54, Bd, 1.5, { same: true }); P.line(24.5, 54, 22.5, 48, Bd, 1.1, { same: true });
    P.poly([[22.5, 44], [24.5, 48], [22.5, 51], [20.5, 48]], Cr);
    P.ell(32, 31, 8, 10.5, Bd);
    for (let i = 0; i < 5; i++) { const y = 23.5 + i * 3.1, w = 6.8 - Math.abs(i - 2) * 0.9; P.poly([[32 - w, y], [32 + w, y], [32 + w - 1, y + 1.4], [32 - w + 1, y + 1.4]], Bn); }
    P.ell(32, 31, 4.6, 5.6, '#ff8ae0', { flat: true, hole: 0.78 });
    P.poly([[32, 26.5], [35, 31], [32, 36], [29, 31]], Cr); P.poly([[32, 28.8], [33.3, 31], [32, 33.4], [30.7, 31]], '#ffd6f4', { flat: true });
    P.line(32, 22.5, 32, 18.5, Bd, 2);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(27.5), 10.5], [m(21.5), 0.8], [m(29.5), 8.5]], Bd); }
    P.poly([[31, 8], [32.4, 0.2], [33.8, 8]], Bd2);
    P.ell(32, 12.5, 6.4, 5.4, Bn);
    P.poly([[27.8, 14], [36.2, 14], [34.6, 19.4], [29.4, 19.4]], Bn);
    P.poly([[28.3, 11.5], [31.3, 12.3], [31, 14.6], [28.6, 13.8]], Bd2); P.poly([[35.7, 11.5], [32.7, 12.3], [33, 14.6], [35.4, 13.8]], Bd2);
    P.dot(29.8, 13, Cr, 1.3); P.dot(34.2, 13, Cr, 1.3);
    P.line(30, 17.5, 34, 17.5, Bd2, 0.3);
    for (const [x, y, r] of [[7, 46, 1.6], [57, 45, 1.8], [13, 56, 1.3], [52, 57, 1.4], [5, 12, 1.2], [59, 15, 1.3]]) P.poly([[x, y - r * 1.6], [x + r, y], [x, y + r * 1.6], [x - r, y]], Cy);
  },
  // 초전설: 화산의 대장장이 신
  vulcanus(P, C, A) {
    const R1 = '#3e3236', R2 = '#5e4a48', R3 = '#7c6258', L = '#ff5a1a', M = '#ffd23a', Fe = '#a4aab8', Fe2 = '#6c7082', Hn = '#e0d0b4';
    A.front = true; A.eyes = [];
    for (const [x, y, r] of [[15, 7, 6], [21, 3, 4], [47, 5, 6], [42, 2, 3.5]]) P.ell(x, y, r, r * 0.7, '#70666e', { flat: true });
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.poly([[m(21), 40], [m(30), 40], [m(30), 58], [m(19.5), 58]], R1);
      P.line(m(23.5), 43, m(25.5), 49, L, 0.4); P.line(m(25.5), 49, m(23.8), 55, L, 0.4, { same: true });
      P.poly([[m(17), 56.5], [m(31), 56.5], [m(31.5), 61], [m(15.5), 61]], R2);
    }
    P.poly([[18, 22], [46, 22], [42.5, 40.5], [21.5, 40.5]], R1);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(19.5), 23], [m(31), 23], [m(30), 30.5], [m(21), 29.5]], R2); }
    P.ell(32, 33.5, 5.2, 4.4, '#1a0e0e'); P.ell(32, 34.3, 3.8, 2.8, L, { flat: true }); P.ell(32, 34.9, 2.1, 1.5, M, { flat: true });
    P.line(21.5, 27, 26, 36, L, 0.35); P.line(42.5, 27, 38, 36, L, 0.35);
    P.rect(21, 38.3, 22, 2.6, Fe2); P.rect(30, 37.8, 4, 3.6, M);
    for (const sx of [15, 49]) {
      P.poly([[sx - 9, 27.5], [sx - 3.8, 15], [sx + 3.8, 15], [sx + 9, 27.5]], R2);
      P.ell(sx, 15, 4, 1.6, '#2a1616'); P.ell(sx, 14.7, 2.9, 1, L, { flat: true });
      P.poly([[sx - 2.2, 15], [sx, 7.5], [sx + 2.2, 15]], M); P.poly([[sx - 1, 15], [sx, 10.5], [sx + 1, 15]], '#fff2b0', { flat: true });
      P.line(sx + 2.5, 16.5, sx + 3.5, 23, L, 0.35);
    }
    P.ell(12, 31.5, 4.2, 6, R1); P.ell(11, 39.5, 4.6, 5, R2); P.ell(11, 45.5, 4, 3.5, R3);
    P.line(54, 41, 54, 5, '#5c3c22', 0.95);
    P.rect(45, 0.5, 18, 9.5, Fe); P.rect(45, 0.5, 3, 9.5, Fe2, { same: true }); P.rect(60, 0.5, 3, 9.5, Fe2, { same: true });
    P.ell(54, 5.3, 2.1, 2.1, L, { flat: true }); P.dot(54, 5.3, M, 1.2);
    P.ell(52, 31.5, 4.2, 6, R1); P.ell(54, 25, 4, 5, R2); P.ell(54, 19, 3.7, 3.3, R3);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(26.5), 12.5], [m(19.5), 9], [m(17), 2], [m(22), 6.5], [m(27), 9.5]], Hn); }
    P.ell(32, 15, 6, 6.2, R2);
    P.rect(25.6, 11.6, 12.8, 2.6, Fe2);
    P.poly([[27.5, 18], [36.5, 18], [35, 24], [32, 27.5], [29, 24]], L); P.poly([[29.5, 18.5], [34.5, 18.5], [33.5, 22.5], [32, 25], [30.5, 22.5]], M, { flat: true });
    P.poly([[28.3, 14.6], [31.2, 15.4], [31, 16.4], [28.5, 15.6]], M, { flat: true }); P.poly([[35.7, 14.6], [32.8, 15.4], [33, 16.4], [35.5, 15.6]], M, { flat: true });
  },
};

// ----- 직접 디자인한 포켓몬 (각진 다각형 위주) -----
const CUSTOM = {
  basilling(P, C, A) {
    const G = '#58c048', Gd = '#3f9a3a', Cr = '#eaf5b8', Lf = '#7ae05a', Ld = '#2f8a3a';
    A.front = true; A.head = { x: 32, y: 28, r: 12 }; A.eyes = [[26.5, 29, 3.4], [37.5, 29, 3.4]]; A.mouth = [32, 35.6]; A.cheek = true;
    P.poly([[38, 50], [48, 47], [54, 40], [53, 48], [45, 55]], Gd);
    P.poly([[52, 42], [60, 32], [59.5, 43], [55, 46]], Lf); P.line(53, 44, 59, 34, Ld, 0.3);
    P.poly([[22, 55], [29, 55], [29.5, 60.6], [20.6, 60.6]], Gd); P.poly([[35, 55], [42, 55], [43.4, 60.6], [34.5, 60.6]], Gd);
    P.poly([[23, 40], [41, 40], [43, 56], [21, 56]], G);
    P.poly([[27, 43], [37, 43], [38.5, 55], [25.5, 55]], Cr);
    P.poly([[18.5, 42], [24, 41], [24.5, 48], [18.5, 49]], G); P.poly([[45.5, 42], [40, 41], [39.5, 48], [45.5, 49]], G);
    P.poly([[16, 24.5], [21, 27], [20.5, 33], [14.5, 31]], Lf); P.poly([[48, 24.5], [43, 27], [43.5, 33], [49.5, 31]], Lf);
    P.poly([[19, 22], [24, 16], [40, 16], [45, 22], [45, 35], [41, 41], [23, 41], [19, 35]], G);
    P.line(32, 16.5, 32, 10.5, Ld, 0.7);
    P.poly([[32, 11], [38.5, 4], [41.5, 9], [34, 13]], Lf); P.poly([[32, 11], [25.5, 5], [22.5, 9], [30, 13]], shade(Lf, 0.12));
  },
  pestodon(P, C, A) {
    const G = '#46a845', Gd = '#2e7f36', Cr = '#e3f2a4', Lf = '#78d858', Cl = '#f4f0dc';
    A.front = true; A.head = { x: 32, y: 22, r: 12 }; A.eyes = [[26, 23, 3], [38, 23, 3]]; A.mouth = [32, 32.5];
    P.poly([[42, 50], [54, 48], [61, 39], [59, 50], [48, 56]], Gd); P.poly([[58, 41], [63, 30], [63.5, 43]], Lf);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(18), 30], [m(9), 25], [m(16), 36]], Lf); P.poly([[m(18), 40], [m(9), 40], [m(17), 47]], Lf); }
    P.poly([[20, 53], [29, 53], [30, 60.6], [18, 60.6]], Gd); P.poly([[35, 53], [44, 53], [46, 60.6], [34, 60.6]], Gd);
    P.poly([[21, 35], [43, 35], [46, 54], [18, 54]], G);
    P.poly([[26, 38], [38, 38], [40, 53], [24, 53]], Cr);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(14.5), 38], [m(21), 37], [m(22), 47], [m(15.5), 48]], G); for (const k of [0, 2]) P.poly([[m(15.5 + k), 48], [m(16.5 + k), 51], [m(17.5 + k), 48]], Cl); }
    P.poly([[18, 18], [24, 11], [40, 11], [46, 18], [47, 29], [42, 36], [22, 36], [17, 29]], G);
    P.poly([[22, 29], [42, 29], [40, 35.5], [24, 35.5]], shade(G, 0.18));
    for (const [x, h] of [[26, 6], [32, 3], [38, 6]]) P.poly([[x - 2.5, 11.5], [x, h], [x + 2.5, 11.5]], Lf);
  },
  basilisk(P, C, A) {
    const G = '#2f9a42', Gd = '#1f7032', Cr = '#d9f08a', Lf = '#7be36b', Au = '#e8b83a';
    A.side = true; A.head = { x: 14, y: 26, r: 9 }; A.eyes = [[14.5, 25.5, 2.8]]; A.mouth = [6, 31];
    P.poly([[46, 37], [56, 33], [61, 23], [60, 35], [50, 44]], Gd); P.poly([[59, 25], [63, 13], [63.6, 27]], Lf);
    P.poly([[40, 44], [45, 44], [46, 59], [40.5, 59]], Gd); P.poly([[24, 44], [29, 44], [28.5, 59], [23.5, 59]], Gd);
    P.poly([[22, 31], [48, 29], [53, 38], [48, 48], [24, 48], [18, 40]], G);
    P.poly([[24, 44], [46, 44], [44, 48], [26, 48]], Cr);
    for (const x of [27, 33, 39, 45]) P.poly([[x - 2.6, 31], [x + 0.5, 23.5], [x + 2.6, 30.5]], Au);
    P.poly([[20, 44], [26, 44], [26, 59.5], [19, 59.5]], G); P.poly([[37, 45], [43, 45], [44, 59.5], [37, 59.5]], G);
    for (const [x, y] of [[19, 59.5], [37, 59.5]]) for (const k of [0, 2.2, 4.4]) P.poly([[x + k, y - 1], [x + k - 1, y + 1], [x + k + 1, y - 1]], '#f4f0dc');
    P.poly([[19, 25], [11, 17], [15, 28]], Lf); P.poly([[22, 23], [18, 11], [25, 19]], Lf); P.poly([[26, 24], [28, 13], [30, 25]], Lf); P.poly([[22, 34], [14, 38], [24, 38]], Lf);
    P.poly([[3, 26], [9, 19.5], [21, 19], [25, 24], [24.5, 32.5], [17, 35.5], [5, 33.5]], G);
    P.line(5, 31, 15, 32, Gd, 0.35);
    P.poly([[10, 19.6], [11, 13], [14, 17], [16.5, 11.5], [19, 17], [21.5, 13], [22.5, 19.6]], Au); P.dot(16.5, 16.5, '#e83040', 1.2);
  },
  mokaccino(P, C, A) {
    const Br = '#9a6a44', Bd = '#6e4830', Cr = '#f2dcc0', Fl = '#ff7b22', St = '#c4c8d6', Sd = '#8a8ea0';
    A.front = true; A.head = { x: 32, y: 27, r: 12 }; A.eyes = [[27.5, 28.8, 2.8], [36.5, 28.8, 2.8]]; A.mouth = [32, 32.6];
    for (const [x, y, r] of [[9, 4, 2.5], [6, 0, 2]]) P.ell(x, y, r, r, '#f2f2f6', { flat: true });
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(21), 56], [m(29), 56], [m(29.5), 60.6], [m(20), 60.6]], Fl); P.poly([[m(22.5), 53], [m(28.5), 53], [m(28.5), 56.5], [m(22.5), 56.5]], Bd); }
    P.poly([[22, 34], [42, 34], [44, 54], [20, 54]], Br);
    P.poly([[26, 37], [38, 37], [39, 53], [25, 53]], Cr);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(16.5), 35], [m(22), 35], [m(21), 45], [m(14.5), 43]], Br); }
    P.poly([[20, 21], [44, 21], [45, 35], [19, 35]], Br);
    P.poly([[23.5, 25], [40.5, 25], [39.5, 35], [24.5, 35]], Cr);
    P.poly([[44, 10], [50, 11.5], [49, 20], [45, 19]], Sd);
    P.poly([[19, 13], [11, 8.5], [13, 15], [20, 17]], St);
    P.poly([[22, 8], [42, 8], [45, 21], [19, 21]], St);
    P.poly([[18, 19.5], [46, 19.5], [46, 22.5], [18, 22.5]], Sd);
    P.poly([[30, 3.5], [34, 3.5], [34, 8], [30, 8]], '#3a3a48');
  },
  espressimo(P, C, A) {
    const St = '#c6cad8', Sd = '#868a9c', Br = '#6a4430', Cp = '#c8401a', Fl = '#ff7b22', Y = '#ffd84a', Dk = '#2a2030';
    A.front = true; A.eyes = [];
    P.poly([[20, 22], [44, 22], [53, 58], [11, 58]], Cp); P.poly([[24, 36], [40, 36], [46, 58], [18, 58]], shade(Cp, -0.25));
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(25), 40], [m(31), 40], [m(31), 56], [m(24), 56]], St); P.poly([[m(23), 55], [m(31), 55], [m(31.5), 60.6], [m(21.5), 60.6]], Br); P.poly([[m(24.5), 46], [m(31), 46], [m(31), 48.5], [m(24.5), 48.5]], Sd); }
    P.poly([[26, 33], [38, 33], [37, 41], [27, 41]], Br);
    P.poly([[22, 20], [42, 20], [40.5, 30], [37, 35], [27, 35], [23.5, 30]], St);
    P.poly([[29, 24], [35, 24], [35, 30], [29, 30]], Br); P.line(32, 24.5, 32, 29.5, Dk, 0.3);
    for (const sg of [-1, 1]) {
      const m = x => 32 + (x - 32) * sg;
      P.poly([[m(16.5), 19.5], [m(24), 18.5], [m(25), 26], [m(15.5), 27]], St); P.poly([[m(18), 20], [m(20), 16], [m(22), 20]], Fl);
      P.poly([[m(16.5), 27], [m(21.5), 27], [m(21.5), 36], [m(16.5), 36]], Br);
      P.poly([[m(15.5), 35.5], [m(22.5), 35.5], [m(22.5), 42], [m(15.5), 42]], St);
    }
    P.poly([[41.5, 41], [46, 32], [49.5, 39], [46.5, 46]], Fl); P.poly([[43.5, 41], [46, 36], [47.5, 40], [45.5, 44]], Y, { flat: true });
    P.poly([[21, 8], [13, 4], [15, 10], [22, 12]], St);
    P.poly([[24, 4], [40, 4], [43, 19.5], [21, 19.5]], St);
    P.poly([[23.5, 11], [40.5, 11], [40.5, 14.5], [23.5, 14.5]], Dk);
    P.poly([[26, 12], [30.5, 12.4], [30.5, 13.6], [26, 13.4]], Fl, { flat: true }); P.poly([[38, 12], [33.5, 12.4], [33.5, 13.6], [38, 13.4]], Fl, { flat: true });
    P.poly([[30, 0.6], [34, 0.6], [34, 4.2], [30, 4.2]], Dk);
    for (const [x, y, r] of [[11, 2, 2.4], [8, -1, 1.8]]) P.ell(x, y, r, r, '#f2f2f6', { flat: true });
  },
  sepino(P, C, A) {
    const B = '#7d8fe0', Bd = '#5a68c0', Lt = '#e6eaff', Pk = '#f2a6c6';
    A.front = true; A.head = { x: 32, y: 26, r: 12 }; A.eyes = [[27, 29, 3.4], [37, 29, 3.4]]; A.mouth = [32, 36.4]; A.cheek = true;
    [22, 27, 32, 37, 42].forEach((x, i) => { const c = (i - 2) * 1.6; P.poly([[x - 1.6, 40], [x + 1.6, 40], [x + 1 + c, 58.5], [x - 1 + c, 58.5]], i % 2 ? Bd : B); });
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(14), 24], [m(20.5), 21], [m(20.5), 39], [m(13), 35]], Lt); }
    P.poly([[20, 14], [26, 8], [38, 8], [44, 14], [44, 36], [40, 42], [24, 42], [20, 36]], B);
    P.poly([[26, 10], [38, 10], [36, 15], [28, 15]], Lt);
  },
  neropia(P, C, A) {
    const B = '#5a68c4', Bd = '#3e4aa0', Lt = '#e6e8ff', Rd = '#d84a5a', Ink = '#1a1a2e', Wd = '#a8784a';
    A.front = true; A.head = { x: 32, y: 26, r: 12 }; A.eyes = [[27, 28, 3], [37, 28, 3]]; A.mouth = [32, 35];
    [21, 26, 31, 36].forEach((x, i) => { const c = (i - 1.5) * 1.8; P.poly([[x - 1.7, 40], [x + 1.7, 40], [x + 1 + c, 59], [x - 1 + c, 59]], i % 2 ? Bd : B); });
    P.line(41, 41, 50, 30, B, 1.6); P.line(50, 30, 54, 16, Wd, 0.6); P.poly([[52.5, 15], [55.5, 9.5], [57, 15.5]], Ink);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(13), 23], [m(20.5), 20], [m(20.5), 40], [m(12), 36]], Lt); }
    P.poly([[20, 15], [26, 9], [38, 9], [44, 15], [44, 36], [40, 42], [24, 42], [20, 36]], B);
    for (const [x, y] of [[24, 37], [40, 18], [38, 39]]) P.poly([[x - 1.5, y - 1], [x + 1.5, y - 1.5], [x + 1, y + 1.5], [x - 1.5, y + 1]], Ink);
    P.poly([[18, 11], [38, 5.5], [47, 10], [42, 13.5], [21, 15]], Rd); P.poly([[30, 5], [32, 2.5], [34, 5]], Rd);
  },
  sepiarone(P, C, A) {
    const B = '#3a3f8a', Bd = '#262a66', Lt = '#d8dcff', Au = '#d0a83a', Ink = '#121220', Nv = '#1a1e48';
    A.front = true; A.head = { x: 32, y: 24, r: 12 }; A.eyes = [[26.5, 27, 3], [37.5, 27, 3]]; A.mouth = [32, 33];
    P.poly([[15, 20], [49, 20], [57, 58], [7, 58]], Au); P.poly([[19, 24], [45, 24], [51, 58], [13, 58]], Nv);
    [19, 24.5, 30, 34, 39.5, 45].forEach((x, i) => { const c = (i - 2.5) * 2.2; P.poly([[x - 1.9, 38], [x + 1.9, 38], [x + 1 + c, 60], [x - 1 + c, 60]], i % 2 ? Bd : B); });
    P.line(46, 38, 55, 24, B, 1.7); P.line(55, 24, 58, 6, Au, 0.6); P.poly([[56.5, 6], [58.5, 0], [60.5, 6], [58.5, 9]], Ink);
    for (const sg of [-1, 1]) { const m = x => 32 + (x - 32) * sg; P.poly([[m(11), 18], [m(19.5), 15], [m(19.5), 38], [m(10), 34]], Lt); }
    P.poly([[19, 12], [25, 5], [39, 5], [45, 12], [45, 34], [40, 40], [24, 40], [19, 34]], B);
    P.poly([[25, 7], [39, 7], [37, 12], [27, 12]], shade(B, 0.25));
    P.poly([[16, 8], [38, 2], [49, 7], [43, 11], [19, 12]], Nv); P.dot(40, 6, Au, 1.6);
  },
};
BODY.custom = (P, C, A, F) => CUSTOM[A.o](P, C, A, F);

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
  pot_head: ['head', (P, C, A) => { const h = A.head, st = C[3] || '#c0c4d2'; P.poly([[h.x - h.r + 1, h.y - h.r * 0.45], [h.x + h.r - 1, h.y - h.r * 0.45], [h.x + h.r - 3, h.y - h.r - 4], [h.x - h.r + 3, h.y - h.r - 4]], st); P.rect(h.x - h.r + 0.5, h.y - h.r * 0.55, h.r * 2 - 1, 1.6, shade(st, -0.25), { same: true }); P.ell(h.x, h.y - h.r - 4, h.r - 3, 1.8, shade(st, 0.2)); P.ell(h.x, h.y - h.r - 6.5, 1.6, 1.6, '#3a3a48'); P.poly([[h.x - h.r + 2, h.y - h.r + 1], [h.x - h.r - 5, h.y - h.r - 2], [h.x - h.r - 3, h.y - h.r + 2.5]], st); }],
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
  const A = { o: sh.o, face: sh.face };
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
  outlinePass(g);
  if (!opt.back && sh.b !== 'legend' || (!opt.back && A.eyes && A.eyes.length && A.eyeStyle)) {
    const es = A.eyeStyle || sh.e || 'cute';
    const cute = es === 'cute' && sp.stage === 1 && (sp.left || 0) > 0;
    if (cute && A.eyes) A.eyes = A.eyes.map(([x, y, r]) => [x, y, (r || 2.6) * 1.18]);
    if (sh.ec) A.eyeCol = A.eyeCol || sh.ec;
    drawEyes(P, A, es, C, A.side);
    if (A.extraEyes) drawEyes(P, { eyes: A.extraEyes, eyeCol: A.eyeCol }, es, C, true);
    const dk = shade(mix(C[0], '#2a1030', 0.4), -0.55);
    if (A.mouth && !['glow'].includes(es) && sh.b !== 'legend') {
      const mx = Math.round(P.X(A.mouth[0])), my = Math.round(P.Y(A.mouth[1]));
      if (es === 'cute' || es === 'calm') { for (const [dx, dy] of [[-2, 0], [-1, 1], [0, 0], [1, 1], [2, 0]]) P.px(mx + dx, my + dy, dk); }
      else if (es === 'angry') { for (let dx = -2; dx <= 2; dx++) P.px(mx + dx, my, dk); P.px(mx - 1, my + 1, '#ffffff'); P.px(mx + 1, my + 1, '#ffffff'); }
      else { for (let dx = -1; dx <= 1; dx++) P.px(mx + dx, my, dk); }
    }
    if ((cute || A.cheek || feats.includes('cheeks')) && A.eyes && A.eyes.length >= 2 && !A.side) for (const [ex, ey, er] of A.eyes.slice(0, 2)) {
      const X = Math.round(P.X(ex + (ex < 32 ? -1.6 : 1.6))), Y = Math.round(P.Y(ey + (er || 2.6) * 1.4));
      for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [2, 0], [-2, 0]]) if (g.get(X + dx, Y + dy)) P.px(X + dx, Y + dy, (dx + dy) & 1 ? '#ff9ab8' : '#ff7aa0');
    }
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
