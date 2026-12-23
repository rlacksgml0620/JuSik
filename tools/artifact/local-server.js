'use strict';
// 아티팩트(혼자 하기) 전용: server.js와 같은 메시지 규약을 브라우저 안에서 처리하는 가짜 서버.
// 클라이언트(app.js)는 WebSocket 대신 LocalSocket을 씁니다. 다른 자리는 봇 3명이 채웁니다.
(() => {
  const { Room } = require('./room');
  const { MarketError } = require('./market');

  const BOT_NAMES = ['개미투자자', '큰손회장', '단타왕'];
  const rooms = new Map();
  const clients = new Set(); // { ws, room, pid }
  const bots = new Map();    // pid -> { style, next, pickAt, mgAt }

  const deliver = (ws, msg) => { const s = JSON.stringify(msg); setTimeout(() => ws._recv(s), 0); };
  const io = {
    sendTo(pid, msg) { for (const c of clients) if (c.pid === pid) deliver(c.ws, msg); },
    broadcast(room, msg) { for (const c of clients) if (c.room === room) deliver(c.ws, msg); },
  };

  function enter(c, room, p) {
    c.room = room; c.pid = p.id;
    room.setOnline(p.id, true);
    deliver(c.ws, { t: 'joined', code: room.code, token: p.token, you: p.id, name: p.name });
    for (const m of room.snapshotFor(p.id)) deliver(c.ws, m);
    io.broadcast(room, room.state());
  }

  function addBots(room) {
    const styles = ['value', 'whale', 'scalper'];
    BOT_NAMES.forEach((name, i) => {
      let n = name;
      while ([...room.players.values()].some((p) => p.name === n)) n += '2';
      const p = room.join(n);
      bots.set(p.id, { style: styles[i], next: 0 });
    });
  }

  // ---------- 봇 두뇌 (1초마다) ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  function botTick(room) {
    const m = room.market;
    if (!m) return;
    const now = Date.now();
    for (const [pid, b] of bots) {
      if (!room.players.has(pid)) continue;
      const p = m.players.get(pid);
      if (!p) continue;
      if (room.phase === 'trading' && now >= b.next) {
        b.next = now + rand(2000, b.style === 'scalper' ? 4000 : 9000);
        try { botTrade(m, p, b); } catch (e) { /* 주문 실패는 무시 */ }
      } else if (room.phase === 'draft') {
        const d = room.drafts.get(pid);
        if (d && d.picked == null) {
          if (!b.pickAt) b.pickAt = now + rand(2000, 9000);
          if (now >= b.pickAt) {
            // 높은 등급 우선, 같으면 무작위
            const best = d.options.map((o, i) => [o.rarity + Math.random() * 0.9, i]).sort((x, y) => y[0] - x[0])[0][1];
            b.pickAt = 0;
            room.pick(pid, best);
          }
        }
      } else if (room.phase === 'minigame' && room.mg && !room.mg.scores.has(pid)) {
        if (!b.mgAt) b.mgAt = room.mg.startAt + rand(8000, 19000);
        if (now >= b.mgAt) {
          b.mgAt = 0;
          const good = { chip: 28, parking: 380, math: 18, reaction: 2700 }[room.mg.game];
          room.submitScore(pid, Math.round(good * rand(0.45, 1.15)));
        }
      }
    }
  }

  function botTrade(m, p, b) {
    const listed = m.listed();
    const held = Object.entries(p.positions).filter(([sym, ps]) => ps.qty - ps.reserved > 0 && m.symbols.get(sym)?.status !== 'delisted');
    // 보유 종목 정리: 익절/손절 기준은 성향마다 다름
    const [take, stop] = { value: [0.08, -0.07], whale: [0.12, -0.1], scalper: [0.02, -0.015] }[b.style];
    for (const [sym, ps] of held) {
      const s = m.symbols.get(sym);
      const r = s.last / ps.avgCost - 1;
      if (r > take || r < stop || s.status === 'warning' || Math.random() < 0.05) {
        m.placeOrder(p, { sym, side: 'sell', type: 'market', qty: ps.qty - ps.reserved });
        return;
      }
    }
    const free = p.cash - p.reservedCash;
    if (free < 300_000 || held.length >= 3) return;
    // 매수 대상: 단타왕은 오늘 많이 오른 종목, 나머지는 무작위 (관리종목 제외)
    const pool = listed.filter((s) => s.status === 'normal');
    if (!pool.length) return;
    const s = b.style === 'scalper'
      ? pool.slice().sort((x, y) => (y.last / y.ref) - (x.last / x.ref))[0]
      : pool[Math.floor(Math.random() * pool.length)];
    const frac = { value: 0.25, whale: 0.5, scalper: 0.3 }[b.style];
    const qty = Math.floor((free * frac) / s.last);
    if (qty > 0) m.placeOrder(p, { sym: s.code, side: 'buy', type: 'market', qty });
  }

  // ---------- 메시지 처리 (server.js handle과 같은 규약) ----------
  function handle(c, m) {
    switch (m.t) {
      case 'rooms': deliver(c.ws, { t: 'rooms', rooms: [] }); return;
      case 'create': {
        const room = new Room('SOLO', io, m.mode);
        rooms.clear(); rooms.set(room.code, room); bots.clear();
        enter(c, room, room.join(m.name));
        if (room.mode === 'solo') room.start(c.pid); // 커리어 모드: 봇 없이 바로 시작
        else addBots(room);
        io.broadcast(room, room.state());
        return;
      }
      case 'join': throw new MarketError('혼자 하기 버전에서는 방 입장이 없습니다.');
      case 'rejoin': deliver(c.ws, { t: 'rejoinFailed' }); return;
    }
    const room = c.room;
    if (!room) throw new MarketError('먼저 게임을 만드세요.');
    const pid = c.pid;
    const mp = room.market && room.market.players.get(pid);
    switch (m.t) {
      case 'leave': c.room = null; rooms.clear(); bots.clear(); deliver(c.ws, { t: 'left' }); break;
      case 'settings': room.configure(pid, m); io.broadcast(room, room.state()); break;
      case 'start': room.start(pid); io.broadcast(room, room.state()); break;
      case 'lobby': room.backToLobby(pid); io.broadcast(room, room.state()); break;
      case 'chat': {
        const text = String(m.text || '').trim().slice(0, 200);
        if (text) room.addChat({ name: room.players.get(pid).name, text, ts: Date.now() });
        break;
      }
      case 'history': {
        if (!room.market) return;
        const tf = m.tf === 5 ? 5 : 60;
        deliver(c.ws, { t: 'history', sym: m.sym, tf, candles: room.market.history(m.sym, tf) });
        break;
      }
      case 'order': {
        if (!mp) throw new MarketError('게임 참가자가 아닙니다.');
        const o = room.market.placeOrder(mp, m);
        deliver(c.ws, { t: 'ack', req: m.req, order: o });
        break;
      }
      case 'cancel': if (mp) room.market.cancelOrder(mp, m.id); break;
      case 'cancelAll': if (mp) room.market.cancelAll(mp, m.sym); break;
      case 'pick': room.pick(pid, m.idx); io.broadcast(room, room.state()); break;
      case 'reroll': room.reroll(pid); break;
      case 'burn': room.burn(pid, m.uid); break;
      case 'mgscore': room.submitScore(pid, m.score); io.broadcast(room, room.state()); break;
    }
  }

  // ---------- 루프 (server.js와 동일) ----------
  setInterval(() => {
    for (const room of rooms.values()) {
      const before = room.phase;
      room.tick();
      if (room.phase !== before) io.broadcast(room, room.state());
    }
  }, 250);
  setInterval(() => { for (const room of rooms.values()) { if (room.market) room.market.step(); botTick(room); } }, 1000);
  let n = 0;
  setInterval(() => {
    n++;
    for (const room of rooms.values()) {
      const m = room.market;
      if (!m) continue;
      const trades = m.pendingTrades.splice(0);
      if (!m.paused || trades.length || n % 4 === 0) io.broadcast(room, { t: 'md', md: m.marketData(), trades: trades.slice(-60), index: room.indexInfo() });
      for (const b of m.broadcasts.splice(0)) io.broadcast(room, b);
      for (const ev of m.events.splice(0)) io.sendTo(ev.playerId, { t: 'event', ...ev.msg });
      for (const pid of m.dirty) { const p = m.players.get(pid); if (p && !bots.has(pid)) io.sendTo(pid, { t: 'account', account: m.account(p) }); }
      m.dirty.clear();
      if (n % 2 === 0) io.broadcast(room, room.state());
    }
  }, 500);

  // WebSocket 흉내
  class LocalSocket {
    constructor() {
      this.readyState = 0;
      this._c = { ws: this, room: null, pid: null };
      clients.add(this._c);
      setTimeout(() => { this.readyState = 1; if (this.onopen) this.onopen(); deliver(this, { t: 'rooms', rooms: [] }); }, 0);
    }
    send(raw) {
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      setTimeout(() => {
        try { handle(this._c, m); } catch (e) {
          if (e instanceof MarketError) deliver(this, { t: 'error', msg: e.message, req: m.req, ctx: m.t });
          else { console.error(e); deliver(this, { t: 'error', msg: '오류: ' + e.message, req: m.req }); }
        }
      }, 0);
    }
    _recv(s) { if (this.onmessage) this.onmessage({ data: s }); }
    close() {}
  }
  window.LocalSocket = LocalSocket;
})();
