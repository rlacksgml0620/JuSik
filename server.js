// 홀덤 룸 서버: index.html을 제공하고, 같은 테이블의 브라우저끼리 메시지를 중계한다.
// 게임 진행(딜러)은 테이블을 연 사람의 브라우저가 맡고, 카드는 브라우저끼리 암호화해서 주고받는다.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
  let file = path.normalize(path.join(PUB, url.endsWith('/') ? url + 'index.html' : url));
  if (url === '/career') { res.writeHead(301, { location: '/career/' }); res.end(); return; }
  if (!file.startsWith(PUB)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('없는 페이지예요'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
});

const ID = /^[a-z0-9][a-z0-9_.-]{0,47}$/i;
const rooms = new Map();   // 방 이름 → Map(peer → 접속)
const tables = new Map();  // 테이블 코드 → { tb, peer }
const conns = new Set();

const send = (c, m) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };
const peersOf = name => [...(rooms.get(name) || new Map()).values()].map(c => ({ peer: c.peer, by: c.by, presence: c.pres[name] || {} }));
const pushPeers = name => { const list = peersOf(name); for (const c of (rooms.get(name) || new Map()).values()) send(c, { t: 'peers', room: name, list }); };
const tableList = () => [...tables.values()].map(x => x.tb);
const pushTables = () => { const m = { t: 'tables', list: tableList() }; for (const c of conns) send(c, m); };

function leave(c, name) {
  const r = rooms.get(name); if (!r || r.get(c.peer) !== c) return;
  r.delete(c.peer); delete c.pres[name]; c.joined.delete(name);
  if (!r.size) rooms.delete(name); else pushPeers(name);
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
wss.on('connection', ws => {
  const c = { ws, peer: null, by: null, joined: new Set(), pres: {}, tokens: 60, last: Date.now(), alive: true };
  conns.add(c);
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', raw => {
    const now = Date.now(); c.tokens = Math.min(60, c.tokens + (now - c.last) / 50); c.last = now;
    if (c.tokens < 1) return; c.tokens--;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      if (c.peer) return;
      let peer = typeof m.peer === 'string' && ID.test(m.peer) ? m.peer : 'p' + Math.random().toString(36).slice(2, 12);
      for (const o of conns) if (o !== c && o.peer === peer) { try { o.ws.terminate(); } catch {} }
      c.peer = peer; c.by = typeof m.by === 'string' ? m.by.slice(0, 40) : null;
      send(c, { t: 'id', peer }); send(c, { t: 'tables', list: tableList() }); return;
    }
    if (!c.peer) return;
    const name = typeof m.room === 'string' && ID.test(m.room) ? m.room : null;
    if (m.t === 'join' && name) {
      if (c.joined.size >= 8 && !c.joined.has(name)) return;
      if (!rooms.has(name)) rooms.set(name, new Map());
      const r = rooms.get(name), old = r.get(c.peer);
      if (old && old !== c) { old.joined.delete(name); }
      r.set(c.peer, c); c.joined.add(name); pushPeers(name);
    } else if (m.t === 'leave' && name) leave(c, name);
    else if (m.t === 'pres' && name && c.joined.has(name) && m.p && typeof m.p === 'object') { c.pres[name] = m.p; pushPeers(name); }
    else if (m.t === 'emit' && name && c.joined.has(name) && typeof m.topic === 'string') {
      const out = JSON.stringify({ t: 'ev', room: name, topic: m.topic.slice(0, 48), data: m.data, peer: c.peer, by: c.by });
      for (const o of rooms.get(name).values()) if (o.ws.readyState === 1) o.ws.send(out);
    } else if (m.t === 'tb') {
      for (const [k, v] of tables) if (v.peer === c.peer) tables.delete(k);
      const tb = m.tb;
      if (tb && typeof tb === 'object' && typeof tb.c === 'string' && /^[A-Z0-9]{4,6}$/.test(tb.c))
        tables.set(tb.c, { peer: c.peer, tb: { c: tb.c, n: String(tb.n || '').slice(0, 12), p: Number(tb.p) || 0, b: String(tb.b || '').slice(0, 12) } });
      pushTables();
    }
  });
  ws.on('close', () => {
    conns.delete(c);
    for (const name of [...c.joined]) leave(c, name);
    let changed = false; for (const [k, v] of tables) if (v.peer === c.peer && ![...conns].some(o => o.peer === c.peer)) { tables.delete(k); changed = true; }
    if (changed) pushTables();
  });
});

// 끊긴 연결 정리
setInterval(() => { for (const c of conns) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; try { c.ws.ping(); } catch {} } }, 25000);

server.listen(PORT, () => console.log(`홀덤 룸: http://localhost:${PORT}`));
