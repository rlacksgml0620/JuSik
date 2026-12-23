'use strict';
// 혼자 하기(봇 3명) 버전을 HTML 파일 하나로 묶어 아티팩트로 올릴 수 있게 만듭니다.
// 사용법: node tools/build-artifact.js [출력경로]   (기본: dist/jusik-solo.html)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const out = process.argv[2] || path.join(root, 'dist', 'jusik-solo.html');

function replaceOnce(s, a, b) {
  if (!s.includes(a)) throw new Error('찾을 수 없음: ' + a.slice(0, 60));
  return s.replace(a, b);
}

// ---------- 본문 ----------
let html = read('public/index.html');
let body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
body = body.replace(/<script src="\/[^"]+"><\/script>\s*/g, '');
// 로비: 방 목록·코드 입장 대신 "봇과 대결"
body = replaceOnce(body, /<p class="tagline">[\s\S]*?<\/p>/.exec(body)[0],
  '<p class="tagline">같은 차트, 다른 카드. <b>상환 모드</b>에서는 3라운드마다 돌아오는 빚을 갚으며 카드 덱으로 돈 버는 엔진을 만들고, <b>봇 대결</b>에서는 봇 투자자 3명과 총자산을 겨룹니다.</p>');
body = replaceOnce(body, /<div class="join-code">[\s\S]*?<\/div>/.exec(body)[0], '');
body = replaceOnce(body, '<button class="primary" id="createBtn">방 만들기</button>', '<button id="createBtn">봇 3명과 대결</button>');
body = replaceOnce(body, '<button class="solo-btn" id="soloBtn">', '<button class="primary" id="soloBtn">');
body = replaceOnce(body, /<h3>열린 방[\s\S]*?<ul class="room-list" id="roomList"><\/ul>/.exec(body)[0],
  '<p class="muted solo-note">혼자 하는 버전입니다. 봇 대결에서는 개미투자자·큰손회장·단타왕 봇이 함께 거래합니다. 친구와 하려면 서버 버전을 쓰세요.</p><ul class="room-list hidden" id="roomList"></ul><button class="hidden" id="refreshRooms"></button><input class="hidden" id="codeInput" /><button class="hidden" id="joinBtn"></button>');
body = replaceOnce(body, /<p class="muted">친구에게[\s\S]*?<\/p>/.exec(body)[0],
  '<p class="muted">봇 3명과 대결합니다. 설정을 고르고 시작하세요.<button class="hidden" id="copyLink"></button></p>');
body = body.replace('<h1>방 <span class="code" id="waitCode"></span></h1>', '<h1>대기실 <span class="code hidden" id="waitCode"></span></h1>');

// ---------- 스크립트 ----------
const mod = (name, file) => `define(${JSON.stringify(name)}, function (module, exports, require) {\n${read(file)}\n});\n`;
let app = read('public/app.js');
app = replaceOnce(app, "const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);", 'const ws = new LocalSocket();');
const bundle = `
{
const process = { env: {} };
const __mods = {};
const __uuid = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
const require = (n) => n === 'crypto' ? { randomUUID: __uuid } : __mods[n.replace(/^\\.\\//, '')];
const define = (name, fn) => { const module = { exports: {} }; fn(module, module.exports, require); __mods[name] = module.exports; };
${mod('market', 'src/market.js')}
${mod('cards', 'src/cards.js')}
${mod('solo', 'src/solo.js')}
${mod('room', 'src/room.js')}
${read('tools/artifact/local-server.js')}
}
try { localStorage.removeItem('jusik.session'); } catch (e) {}
${read('public/icons.js')}
${read('public/minigames.js')}
${app}
`;

// ---------- 스타일 ----------
const css = read('public/style.css') + `
/* 아티팩트용 보정 */
:root { color-scheme: dark; }
body { background: var(--bg); color: var(--text); }
.layout { padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
.top, .buffs { padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
.solo-note { margin-top: 16px; }
`;

const page = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>증강 주식 게임</title>
<meta name="claude:search" content="봇 투자자 3명과 같은 차트에서 주식을 사고파는 모의투자 게임. 혼자 하는 상환 모드에서는 3라운드마다 돌아오는 빚을 갚으며 태그 시너지 카드로 덱을 쌓는 덱빌딩 로그라이크처럼 진행합니다. 봇 대결에서는 라운드마다 레버리지·옵션·작전 세력·빅 이벤트 예고 같은 증강 카드를 골라 빌드를 만들고, 기업별 미니게임으로 주식을 받으며, 호황·불황·상장폐지 이벤트를 버텨 최종 총자산 순위를 겨룹니다. 어두운 증권사 앱 같은 화면에 캔들 차트와 호가창이 있습니다.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap" rel="stylesheet">
<style>
${css}
</style>
</head>
<body>
${body}
<script src="https://unpkg.com/lightweight-charts@4.1.3/dist/lightweight-charts.standalone.production.js"></script>
<script>
${bundle}
</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, page);
console.log(`만들었습니다: ${out} (${(page.length / 1024).toFixed(0)} KB)`);
