'use strict';
// 방 하나 = 게임 한 판. 로비 → [거래 라운드 → 카드 선택 or 미니게임] × N → 최종 순위
const crypto = require('crypto');
const { Market, MarketError } = require('./market');
const { drawOptions, describe, applyCard } = require('./cards');
const { SoloRun, DEADLINES, DEADLINE_EVERY, RANKS } = require('./solo');

const FAST = !!process.env.DEV_FAST; // 테스트용: 짧은 시간 허용
const MAX_PLAYERS = 4;
const DRAFT_MS = FAST ? 6000 : 20000;
const START_COUNT_MS = FAST ? 2000 : 5000; // 게임 시작 카운트다운
const ROUND_COUNT_MS = FAST ? 1000 : 3000; // 라운드 시작 전 카운트다운
const MG_INTRO_MS = FAST ? 1500 : 6000;
const MG_PLAY_MS = 20000;
const MG_GRACE_MS = 3000;
const MG_RESULT_MS = FAST ? 3000 : 9000;
const ROUND_OPTS = [6, 8, 10];
const SECS_OPTS = [45, 60, 90];
const SOLO_DRAFT_MS = 15 * 60_000; // 솔로는 사실상 시간 제한 없음
const MG_REWARD = [1_500_000, 1_000_000, 600_000, 300_000];
const MG_LIMITS = { // 최대 점수(검증용), '잘함' 기준 점수
  chip: { max: 80, good: 28 },
  parking: { max: 500, good: 380 },
  math: { max: 60, good: 18 },
  reaction: { max: 4000, good: 2700 },
};

class Room {
  constructor(code, io, mode = 'versus') {
    this.code = code;
    this.io = io; // { sendTo(pid, msg), broadcast(room, msg) }
    this.mode = mode === 'solo' ? 'solo' : 'versus';
    this.players = new Map(); // id -> { id, name, token, online }
    this.hostId = null;
    this.settings = FAST ? { rounds: 4, roundSecs: 8 } : { rounds: 8, roundSecs: 60 };
    if (this.mode === 'solo') this.settings = { rounds: DEADLINES.length * DEADLINE_EVERY, roundSecs: FAST ? 8 : 45 };
    this.chat = [];
    this.reset();
  }

  reset() {
    this.phase = 'lobby';
    this.round = 0;
    this.endsAt = 0;
    this.market = null;
    this.drafts = new Map();
    this.mg = null;
    this.mgResult = null;
    this.final = null;
    this.pausedAt = 0;
    this.solo = null;
    this.queue = [];
  }

  // ---------- 참가 ----------
  join(name) {
    name = String(name || '').trim();
    if (!/^[\p{L}\p{N}_\- ]{2,12}$/u.test(name)) throw new MarketError('닉네임은 2~12자의 글자/숫자만 가능합니다.');
    if (this.phase !== 'lobby') throw new MarketError('이미 게임이 진행 중인 방입니다.');
    if (this.mode === 'solo' && this.players.size >= 1) throw new MarketError('혼자 하는 게임입니다.');
    if (this.players.size >= MAX_PLAYERS) throw new MarketError('방이 가득 찼습니다. (최대 4명)');
    for (const p of this.players.values()) if (p.name.toLowerCase() === name.toLowerCase()) throw new MarketError('방에 같은 닉네임이 있습니다.');
    const p = { id: crypto.randomUUID(), token: crypto.randomUUID(), name, online: true };
    this.players.set(p.id, p);
    if (!this.hostId) this.hostId = p.id;
    this.chatSystem(`${name}님이 입장했습니다.`);
    return p;
  }

  byToken(token) {
    for (const p of this.players.values()) if (p.token === token) return p;
    return null;
  }

  leave(pid) {
    const p = this.players.get(pid);
    if (!p) return;
    if (this.phase === 'lobby') {
      this.players.delete(pid);
      this.chatSystem(`${p.name}님이 나갔습니다.`);
    }
    if (this.hostId === pid) this._pickHost();
  }

  setOnline(pid, online) {
    const p = this.players.get(pid);
    if (!p) return;
    p.online = online;
    if (!online && this.hostId === pid) this._pickHost();
  }

  _pickHost() {
    const next = [...this.players.values()].find((p) => p.online && p.id !== this.hostId) || [...this.players.values()].find((p) => p.id !== this.hostId);
    this.hostId = next ? next.id : null;
  }

  onlineCount() { return [...this.players.values()].filter((p) => p.online).length; }

  chatSystem(text) { this.addChat({ name: null, text, ts: Date.now() }); }
  addChat(item) {
    this.chat.push(item);
    if (this.chat.length > 100) this.chat.shift();
    this.io.broadcast(this, { t: 'chat', item });
  }

  // ---------- 진행 ----------
  configure(pid, s) {
    if (pid !== this.hostId) throw new MarketError('방장만 설정할 수 있습니다.');
    if (this.phase !== 'lobby') return;
    const rounds = Number(s.rounds), secs = Number(s.roundSecs);
    if (this.mode !== 'solo' && (ROUND_OPTS.includes(rounds) || (FAST && rounds > 0))) this.settings.rounds = rounds;
    if (SECS_OPTS.includes(secs) || (FAST && secs >= 3)) this.settings.roundSecs = secs;
  }

  start(pid) {
    if (pid !== this.hostId) throw new MarketError('방장만 시작할 수 있습니다.');
    if (this.phase !== 'lobby' && this.phase !== 'ended') throw new MarketError('이미 시작했습니다.');
    if (this.phase === 'ended') this.reset();
    this.market = new Market();
    for (const p of this.players.values()) this.market.addPlayer(p.id, p.name);
    if (this.mode === 'solo') {
      const mp = [...this.market.players.values()][0];
      mp.solo = this.solo = new SoloRun(this.market, mp);
    }
    this.io.broadcast(this, { t: 'game', symbols: this.market.symbolList(), md: this.market.marketData(), index: this.indexInfo() });
    this.chatSystem(this.mode === 'solo'
      ? `커리어 모드 시작! 오늘부터 신입 펀드매니저입니다. ${DEADLINE_EVERY}라운드마다 실적 심사가 있고, 운용자산이 목표에 못 미치면 해고됩니다.`
      : '곧 게임이 시작됩니다! 라운드마다 카드를 고르고, 3라운드마다 미니게임이 열립니다.');
    this._countdown(START_COUNT_MS);
  }

  backToLobby(pid) {
    if (pid !== this.hostId) throw new MarketError('방장만 할 수 있습니다.');
    if (this.phase !== 'ended') return;
    this.reset();
  }

  // 거래 시작 전 카운트다운 (장은 계속 멈춰 있음)
  _countdown(ms) {
    this.phase = 'countdown';
    this.endsAt = Date.now() + ms;
  }

  _startTrading() {
    const m = this.market;
    const now = Date.now();
    if (this.pausedAt) {
      const shift = now - this.pausedAt;
      m.shiftClock(shift);
      for (const p of m.players.values()) if (p.mods.scalpUntil > this.pausedAt) p.mods.scalpUntil += shift;
      this.pausedAt = 0;
    }
    this.round++;
    if (this.round > 1) { m.roundStart(); m.newDay(); } // 상장폐지 자리에 신규 상장 후 기준가 갱신
    this.idxStart = m.indexValue();
    m.paused = false;
    m.refreshQuotes();
    if (this.solo) this.solo.roundStart(this.round);
    this.phase = 'trading';
    this.endsAt = now + this.settings.roundSecs * 1000;
  }

  _endTrading() {
    const m = this.market;
    m.paused = true;
    this.pausedAt = Date.now();
    if (this.solo) return this._soloEndTrading();
    // 당일 주문 만료 + 라운드 보상(이자/배당)
    for (const p of m.players.values()) {
      m.cancelAll(p);
      const parts = [];
      if (p.mods.interest > 0) {
        const v = Math.round(p.cash * p.mods.interest);
        if (v > 0) { m.addCash(p, v); parts.push(`이자 ${v.toLocaleString('ko-KR')}원`); }
      }
      if (p.mods.dividend > 0) {
        let val = 0;
        for (const [sym, ps] of Object.entries(p.positions)) val += ps.qty * m.symbols.get(sym).last;
        const v = Math.round(val * p.mods.dividend);
        if (v > 0) { m.addCash(p, v); parts.push(`배당 ${v.toLocaleString('ko-KR')}원`); }
      }
      for (const [sym, rate] of Object.entries(p.mods.symDiv)) {
        const ps = p.positions[sym], s = m.symbols.get(sym);
        if (!ps || !ps.qty || !s || s.status === 'delisted') continue;
        const v = Math.round(ps.qty * s.last * rate);
        if (v > 0) { m.addCash(p, v); parts.push(`${s.name} 주주 우대 ${v.toLocaleString('ko-KR')}원`); }
      }
      if (parts.length) m.events.push({ playerId: p.id, msg: { kind: 'buff', text: `라운드 보상: ${parts.join(', ')}` } });
    }
    m.roundEnd(this.idxStart); // 지수 베팅 정산, 관리종목 심사/상장폐지
    if (this.round >= this.settings.rounds) return this._end();
    if (this.round % 3 === 0) this._startMinigame();
    else this._startDraft();
  }

  // ---------- 솔로: 라운드 정산 → 실적 심사 → 유물/카드 선택 ----------
  _soloEndTrading() {
    const m = this.market, run = this.solo;
    for (const p of m.players.values()) m.cancelAll(p);
    run.roundEnd();
    m.roundEnd(this.idxStart);
    this.queue = ['card'];
    if (run.isDeadline(this.round)) {
      const res = run.deadline();
      this.io.sendTo(run.p.id, { t: 'deadline', ...res, total: DEADLINES.length, status: run.status });
      if (res.ok) this.chatSystem(`${res.n}번째 실적 심사 통과! ${res.to}(으)로 승진했습니다.`);
      if (run.status !== 'alive') return this._end();
      this.queue = ['relic', 'card'];
    }
    m.dirty.add(run.p.id);
    this._startDraft();
  }

  _soloNext(pid) {
    const run = this.solo;
    this.queue.shift();
    const kind = this.queue[0];
    if (!kind) { this.endsAt = Math.min(this.endsAt, Date.now() + 600); return; }
    this.drafts.set(pid, { kind, options: kind === 'relic' ? run.drawRelics() : run.drawCards(), picked: null });
    this._sendDraft(pid);
  }

  burn(pid, uid) {
    if (!this.solo || this.phase !== 'draft') throw new MarketError('카드 선택 중에만 소각할 수 있습니다.');
    const name = this.solo.burn(uid);
    this.io.sendTo(pid, { t: 'event', kind: 'buff', text: `${name} 카드를 소각했습니다` });
    this._sendDraft(pid);
  }

  // ---------- 카드 선택 ----------
  _startDraft() {
    if (this.solo) {
      this.phase = 'draft';
      this.endsAt = Date.now() + SOLO_DRAFT_MS;
      this.drafts.clear();
      const pid = this.solo.p.id;
      const kind = this.queue[0];
      this.drafts.set(pid, { kind, options: kind === 'relic' ? this.solo.drawRelics() : this.solo.drawCards(), picked: null });
      this._sendDraft(pid);
      return;
    }
    // 앞으로 남은 미니게임 수 (k라운드 뒤에 열림: k % 3 === 0, 마지막 라운드 제외)
    this.mgLeft = 0;
    for (let k = this.round + 1; k < this.settings.rounds; k++) if (k % 3 === 0) this.mgLeft++;
    this.phase = 'draft';
    this.endsAt = Date.now() + DRAFT_MS;
    this.drafts.clear();
    for (const p of this.market.players.values()) {
      this.drafts.set(p.id, { options: drawOptions(this.market, p, 3, { mgLeft: this.mgLeft }), picked: null });
      this._sendDraft(p.id);
    }
  }

  _sendDraft(pid) {
    const msg = this._draftMsg(pid);
    if (msg) this.io.sendTo(pid, msg);
  }

  _draftMsg(pid) {
    const d = this.drafts.get(pid);
    const p = this.market.players.get(pid);
    if (!d || !p) return null;
    if (this.solo) {
      const run = this.solo;
      return {
        t: 'draft', solo: true, kind: d.kind, endsAt: this.endsAt, rerolls: p.mods.rerolls, picked: d.picked,
        burns: run.burns, round: this.round, last: this.queue.length <= 1,
        options: d.options.map((o) => (d.kind === 'relic' ? run.describeRelic(o) : run.describeCard(o))),
        next: run.status === 'alive' ? run.publicState().deadline : null,
        payouts: run.lastPayouts, deadline: run.lastDeadline && run.lastDeadline.n === run.idx && d.kind === 'relic' ? run.lastDeadline : null,
      };
    }
    return {
      t: 'draft', endsAt: this.endsAt, rerolls: p.mods.rerolls, picked: d.picked,
      options: d.options.map((o) => describe(this.market, p, o, { mgLeft: this.mgLeft })),
    };
  }

  pick(pid, idx) {
    if (this.phase !== 'draft') throw new MarketError('카드 선택 시간이 아닙니다.');
    const d = this.drafts.get(pid);
    if (!d || d.picked != null) return;
    if (this.solo) {
      idx = Number(idx);
      if (idx === -1) { d.picked = -1; this.io.sendTo(pid, { t: 'picked', skipped: true }); return this._soloNext(pid); }
      const o = d.options[idx];
      if (!o) throw new MarketError('잘못된 카드');
      d.picked = idx;
      const card = d.kind === 'relic' ? this.solo.addRelic(o) : this.solo.addCard(o);
      this.io.sendTo(pid, { t: 'picked', card });
      return this._soloNext(pid);
    }
    const opt = d.options[Number(idx)];
    if (!opt) throw new MarketError('잘못된 카드');
    this._apply(pid, d, Number(idx));
    if ([...this.drafts.values()].every((x) => x.picked != null)) this.endsAt = Math.min(this.endsAt, Date.now() + 1200);
  }

  _apply(pid, d, idx) {
    const p = this.market.players.get(pid);
    d.picked = idx;
    const { info, msg } = applyCard(this.market, p, d.options[idx], { tradingResumeAt: Date.now(), mgLeft: this.mgLeft });
    this.io.sendTo(pid, { t: 'picked', card: info, msg });
    const pl = this.players.get(pid);
    if (info.rarity >= 2) this.chatSystem(`${pl.name}님이 ${info.rarityName} 카드 [${info.name}]을(를) 획득했습니다!`);
  }

  reroll(pid) {
    if (this.phase !== 'draft') return;
    const d = this.drafts.get(pid);
    const p = this.market.players.get(pid);
    if (!d || d.picked != null) return;
    if (p.mods.rerolls <= 0) throw new MarketError('다시 뽑기권이 없습니다.');
    p.mods.rerolls--;
    if (this.solo) d.options = d.kind === 'relic' ? this.solo.drawRelics() : this.solo.drawCards();
    else d.options = drawOptions(this.market, p, 3, { mgLeft: this.mgLeft });
    this.market.dirty.add(pid);
    this._sendDraft(pid);
  }

  _endDraft() {
    if (this.solo) { this.drafts.clear(); this.queue = []; return this._countdown(ROUND_COUNT_MS); }
    for (const [pid, d] of this.drafts) if (d.picked == null) this._apply(pid, d, Math.floor(Math.random() * d.options.length));
    this.drafts.clear();
    this._countdown(ROUND_COUNT_MS);
  }

  // ---------- 미니게임 ----------
  _startMinigame() {
    const syms = this.market.symbolList().filter((s) => s.status !== 'delisted');
    const s = syms[(this.round / 3 - 1) % syms.length];
    const startAt = Date.now() + MG_INTRO_MS;
    this.mg = { sym: s.code, name: s.name, game: s.game, seed: Math.floor(Math.random() * 2 ** 31), startAt, playMs: MG_PLAY_MS, scores: new Map() };
    this.phase = 'minigame';
    this.endsAt = startAt + MG_PLAY_MS + MG_GRACE_MS;
    this.io.broadcast(this, { t: 'minigame', ...this._mgPublic() });
  }

  _mgPublic() {
    const { scores, ...rest } = this.mg;
    return { ...rest, rewards: MG_REWARD, done: [...scores.keys()] };
  }

  submitScore(pid, score) {
    if (this.phase !== 'minigame' || !this.mg || this.mg.scores.has(pid)) return;
    if (Date.now() < this.mg.startAt) return;
    const lim = MG_LIMITS[this.mg.game];
    score = Math.max(0, Math.min(lim.max, Math.floor(Number(score) || 0)));
    this.mg.scores.set(pid, score);
    if ([...this.players.values()].filter((p) => p.online).every((p) => this.mg.scores.has(p.id))) {
      this.endsAt = Math.min(this.endsAt, Date.now() + 500);
    }
  }

  _endMinigame() {
    const m = this.market, mg = this.mg;
    const s = m.symbols.get(mg.sym);
    const lim = MG_LIMITS[mg.game];
    const rows = [...this.players.values()].map((p) => ({ id: p.id, name: p.name, score: mg.scores.get(p.id) ?? 0 }));
    rows.sort((a, b) => b.score - a.score);
    rows.forEach((r, i) => {
      const p = m.players.get(r.id);
      if (r.score <= 0) { r.shares = 0; r.rank = i + 1; return; }
      const base = MG_REWARD[Math.min(i, MG_REWARD.length - 1)];
      const perf = 0.5 + 0.5 * Math.min(1, r.score / lim.good);
      const value = base * perf * p.mods.gameMult;
      r.rank = i + 1;
      r.shares = Math.max(1, Math.floor(value / s.last));
      r.value = r.shares * s.last;
      m.grantShares(p, mg.sym, r.shares, s.last);
    });
    this.mgResult = { sym: mg.sym, name: mg.name, game: mg.game, rows };
    this.mg = null;
    this.phase = 'mgresult';
    this.endsAt = Date.now() + MG_RESULT_MS;
    this.io.broadcast(this, { t: 'mgresult', ...this.mgResult });
  }

  // ---------- 종료 ----------
  _end() {
    this.phase = 'ended';
    this.endsAt = 0;
    if (this.solo) {
      const run = this.solo;
      const st = run.publicState();
      this.final = {
        solo: true, status: run.status, paid: run.idx, total: DEADLINES.length, round: this.round, rank: run.rank(),
        equity: run.liquidationValue(), deadline: run.lastDeadline, deck: st.deck, relics: st.relics,
        rows: [],
      };
      this.io.broadcast(this, { t: 'final', ...this.final });
      this.chatSystem(run.status === 'won' ? `${RANKS[RANKS.length - 1]} 등극! 모든 실적 심사를 통과했습니다.` : `해고… ${run.idx}/${DEADLINES.length}번째 심사까지 통과 (${run.rank()})`);
      return;
    }
    const rows = this.market.standings().map((r, i) => {
      const p = this.market.players.get(r.id);
      return { ...r, rank: i + 1, profit: r.equity - 10_000_000, realized: Math.round(p.realized), cardList: p.cards.map((c) => ({ icon: c.icon, name: c.name, rarityKey: c.rarityKey })) };
    });
    this.final = { rows };
    this.io.broadcast(this, { t: 'final', ...this.final });
    if (rows[0]) this.chatSystem(`게임 종료! 우승: ${rows[0].name} (${rows[0].equity.toLocaleString('ko-KR')}원)`);
  }

  // 250ms마다 호출
  tick() {
    const now = Date.now();
    if (this.phase === 'lobby' || this.phase === 'ended' || now < this.endsAt) return;
    if (this.phase === 'trading') this._endTrading();
    else if (this.phase === 'draft') this._endDraft();
    else if (this.phase === 'minigame') this._endMinigame();
    else if (this.phase === 'mgresult') this._countdown(ROUND_COUNT_MS);
    else if (this.phase === 'countdown') this._startTrading();
  }

  state() {
    return {
      t: 'room', code: this.code, mode: this.mode, phase: this.phase, round: this.round, rounds: this.settings.rounds,
      roundSecs: this.settings.roundSecs, endsAt: this.endsAt, now: Date.now(), hostId: this.hostId,
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, online: p.online,
        picked: this.phase === 'draft' ? this.drafts.get(p.id)?.picked != null : undefined,
        submitted: this.phase === 'minigame' && this.mg ? this.mg.scores.has(p.id) : undefined,
      })),
      standings: this.market ? this.market.standings() : null,
    };
  }

  // 재접속한 플레이어에게 현재 상황 전체 전송
  snapshotFor(pid) {
    const msgs = [this.state(), { t: 'chatlog', items: this.chat.slice(-50) }];
    if (this.market) {
      msgs.push({ t: 'game', symbols: this.market.symbolList(), md: this.market.marketData(), news: this.market.news, index: this.indexInfo() });
      const p = this.market.players.get(pid);
      if (p) msgs.push({ t: 'account', account: this.market.account(p) });
    }
    if (this.phase === 'draft') { const d = this._draftMsg(pid); if (d) msgs.push(d); }
    if (this.phase === 'minigame') msgs.push({ t: 'minigame', ...this._mgPublic() });
    if (this.phase === 'mgresult') msgs.push({ t: 'mgresult', ...this.mgResult });
    if (this.phase === 'ended') msgs.push({ t: 'final', ...this.final });
    return msgs;
  }

  // 시장지수: 현재값, 이번 라운드 시작값 (게임 시작 = 1000)
  indexInfo() {
    if (!this.market) return null;
    const v = this.market.indexValue();
    return { value: Math.round(v * 100) / 100, roundStart: Math.round((this.idxStart || v) * 100) / 100 };
  }

  summary() {
    const host = this.players.get(this.hostId);
    return { code: this.code, mode: this.mode, host: host ? host.name : '-', players: this.players.size, max: MAX_PLAYERS, phase: this.phase, round: this.round, rounds: this.settings.rounds };
  }
}

module.exports = { Room, MG_LIMITS };
