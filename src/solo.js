'use strict';
// 솔로 상환 모드 (덱빌딩)
// - 3라운드마다 '상환일'이 오고, 정해진 금액을 갚아야 살아남습니다. 금액은 점점 커집니다.
// - 라운드가 끝날 때마다 카드 1장을 덱에 넣습니다(건너뛰기 가능). 카드는 태그끼리 맞물려 돈을 벌어 옵니다.
// - 상환에 성공하면 유물을 하나 고릅니다. 8번 모두 갚으면 승리, 총자산이 모자라면 파산.
const { MarketError } = require('./market');

const DEADLINE_EVERY = 3;
const DEADLINES = [2_000_000, 3_500_000, 5_500_000, 8_000_000, 12_000_000, 18_000_000, 26_000_000, 38_000_000];
const FEE = 0.00015, TAX = 0.0018;
const RARITY = [
  { key: 'common', name: '일반' }, { key: 'rare', name: '희귀' }, { key: 'epic', name: '영웅' }, { key: 'legendary', name: '전설' },
];
const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
const pct = (n) => Math.round(n * 1000) / 10 + '%';

// ---------- 카드 ----------
// 훅: roundStart, roundEnd, sell(f), buy(f), news(n), gain(src, amount), acquire, deadline
// 태그: 현금 · 장기 · 단타 · 정보 · 위험 · 배당 · 종목
const CARDS = [
  // ===== 일반 =====
  { id: 'allowance', name: '용돈', icon: 'coins', rarity: 0, tags: ['현금'],
    desc: () => '라운드가 끝나면 +150,000원.',
    roundEnd: (r, c) => r.gain(c, 150_000) },
  { id: 'piggy', name: '저금통', icon: 'bank', rarity: 0, tags: ['현금'],
    desc: (c) => `라운드마다 250,000원씩 저금합니다(지금 ${won(c.n || 0)}). 상환일에 모은 돈을 한꺼번에 줍니다.`,
    roundEnd: (r, c) => { c.n = (c.n || 0) + 250_000; },
    deadline: (r, c) => { if (c.n) r.gain(c, c.n); c.n = 0; } },
  { id: 'paper', name: '신문 구독', icon: 'news', rarity: 0, tags: ['정보'],
    desc: () => '뉴스가 나올 때마다 +70,000원.',
    news: (r, c) => r.gain(c, 70_000) },
  { id: 'ant', name: '개미', icon: 'user', rarity: 0, tags: ['단타'],
    desc: () => '수익을 내고 팔 때마다(체결마다) +30,000원.',
    sell: (r, c, f) => { if (f.pnl > 0) r.gain(c, 30_000); } },
  { id: 'stopnote', name: '손절 노트', icon: 'receipt', rarity: 0, tags: ['단타'],
    desc: () => '손해를 보고 팔면 손실의 20%를 돌려받습니다.',
    sell: (r, c, f) => { if (f.pnl < 0) r.gain(c, -f.pnl * 0.2); } },
  { id: 'hodl', name: '존버', icon: 'shield', rarity: 0, tags: ['장기'],
    desc: () => '라운드가 끝날 때 들고 있는 종목 1개마다 +50,000원.',
    roundEnd: (r, c) => { const n = r.heldSyms().length; if (n) r.gain(c, n * 50_000); } },
  { id: 'divstock', name: '배당주', icon: 'sprout', rarity: 0, tags: ['장기', '배당'],
    desc: () => '라운드가 끝나면 보유 주식 평가액의 0.9%를 배당으로 받습니다.',
    roundEnd: (r, c) => r.gain(c, r.stockValue() * 0.009) },
  { id: 'fan', name: '팬클럽', icon: 'crown', rarity: 0, tags: ['종목', '장기'], sym: true,
    desc: (c, r) => `라운드가 끝날 때 ${r.symName(c.sym)}을(를) 들고 있으면 그 평가액의 3%를 받습니다.`,
    roundEnd: (r, c) => r.gain(c, r.symValue(c.sym) * 0.03) },
  { id: 'intern', name: '인턴', icon: 'user', rarity: 0, tags: ['현금'], grow: { after: 4, into: 'regular' },
    desc: (c) => `라운드가 끝나면 +80,000원. ${4 - (c.age || 0)}라운드 뒤 '정규직'으로 승진합니다.`,
    roundEnd: (r, c) => r.gain(c, 80_000) },
  { id: 'seed', name: '씨앗', icon: 'sprout', rarity: 0, tags: ['장기'], grow: { after: 5, into: 'goldtree' },
    desc: (c) => `지금은 아무것도 안 합니다. ${5 - (c.age || 0)}라운드 뒤 '황금 나무'로 자랍니다.` },
  { id: 'ticket', name: '복권 한 장', icon: 'ticket', rarity: 0, tags: ['위험'],
    desc: () => '라운드가 끝날 때마다 8% 확률로 +2,500,000원. 당첨되면 덱에서 사라집니다.',
    roundEnd: (r, c) => { if (Math.random() < 0.08) { r.gain(c, 2_500_000); r.destroy(c, '당첨!'); } } },
  { id: 'journal', name: '거래 일지', icon: 'news', rarity: 0, tags: ['단타'],
    desc: (c) => `체결 5번마다 +120,000원. (${(c.n || 0) % 5}/5)`,
    buy: (r, c) => r.count(c, 5, 120_000), sell: (r, c) => r.count(c, 5, 120_000) },

  // 변신 결과 (드래프트에는 안 나옴)
  { id: 'regular', name: '정규직', icon: 'building', rarity: 1, tags: ['현금'], hidden: true,
    desc: () => '라운드가 끝나면 +320,000원.',
    roundEnd: (r, c) => r.gain(c, 320_000) },
  { id: 'goldtree', name: '황금 나무', icon: 'sprout', rarity: 2, tags: ['장기'], hidden: true,
    desc: () => '라운드가 끝나면 +700,000원.',
    roundEnd: (r, c) => r.gain(c, 700_000) },

  // ===== 희귀 =====
  { id: 'scalper', name: '스캘퍼', icon: 'bolt', rarity: 1, tags: ['단타'],
    desc: (c, r) => `수익을 내고 팔면 수익의 ${pct(0.08 + 0.02 * r.tagCount('단타'))}를 더 받습니다. (덱의 [단타] 1장당 +2%p)`,
    sell: (r, c, f) => { if (f.pnl > 0) r.gain(c, f.pnl * (0.08 + 0.02 * r.tagCount('단타'))); } },
  { id: 'compound', name: '복리 예금', icon: 'bank', rarity: 1, tags: ['현금'],
    desc: (c, r) => `라운드가 끝나면 현금의 ${pct(0.015 + 0.002 * r.tagCount('현금'))}를 이자로 받습니다. ([현금] 1장당 +0.2%p)`,
    roundEnd: (r, c) => r.gain(c, r.p.cash * (0.015 + 0.002 * r.tagCount('현금'))) },
  { id: 'alert', name: '속보 알림', icon: 'megaphone', rarity: 1, tags: ['정보'],
    desc: () => '호재 뉴스가 나온 종목을 들고 있으면 그 평가액의 4%를 받습니다. (전체 호황이면 보유 주식 전체)',
    news: (r, c, n) => { if (n.good) r.gain(c, n.sym ? r.symValue(n.sym) * 0.04 : r.stockValue() * 0.04); } },
  { id: 'shorter', name: '공매도 장인', icon: 'arrowDownRight', rarity: 1, tags: ['위험', '정보'],
    desc: () => '악재 뉴스(개별 악재·폭락·불황·관리종목·상장폐지)가 나올 때마다 +380,000원.',
    news: (r, c, n) => { if (n.bad) r.gain(c, 380_000); } },
  { id: 'aristocrat', name: '배당 귀족', icon: 'crown', rarity: 1, tags: ['장기', '배당'],
    desc: (c, r) => `라운드가 끝나면 보유 주식 평가액의 ${pct(0.005 * r.tagCount('배당'))}를 받습니다. ([배당] 1장당 0.5%)`,
    roundEnd: (r, c) => r.gain(c, r.stockValue() * 0.005 * r.tagCount('배당')) },
  { id: 'average', name: '물타기', icon: 'refresh', rarity: 1, tags: ['장기'],
    desc: () => '평균단가보다 싸게 추가 매수하면 매수액의 4%를 돌려받습니다.',
    buy: (r, c, f) => { if (f.prevQty > 0 && f.price < f.prevAvg) r.gain(c, f.price * f.qty * 0.04); } },
  { id: 'leverage', name: '레버리지', icon: 'trendUp', rarity: 1, tags: ['위험'],
    desc: () => '모든 매매 손익이 +0.5배 커집니다. 손실도 커져요. (여러 장이면 중첩)' },
  { id: 'taxman', name: '세무사', icon: 'receipt', rarity: 1, tags: ['현금'], discount: 0.08,
    desc: () => '상환액이 8% 줄어듭니다. (여러 장이면 중첩, 최대 50%)' },
  { id: 'informant', name: '정보원', icon: 'eye', rarity: 1, tags: ['정보'],
    desc: () => '매 라운드 첫 뉴스를 15초 먼저 알려줍니다.',
    roundStart: (r) => { r.p.mods.insider = Math.max(r.p.mods.insider, 1); } },
  { id: 'hammer', name: '망치', icon: 'bomb', rarity: 1, tags: ['현금'], once: true,
    avail: (r) => r.deck.some((c) => c.id === 'piggy' && c.n > 0),
    desc: (c, r) => `덱의 저금통을 모두 깨서 모인 돈의 3배를 바로 받습니다. (지금 깨면 ${won(r.deck.filter((x) => x.id === 'piggy').reduce((a, x) => a + (x.n || 0), 0) * 3)}) 망치는 쓰고 사라집니다.`,
    acquire: (r, c) => {
      for (const x of r.deck.filter((d) => d.id === 'piggy')) { r.gain(c, (x.n || 0) * 3); r.destroy(x, '깨짐'); }
      r.destroy(c);
    } },
  { id: 'pump', name: '작전 세력', icon: 'rocket', rarity: 1, tags: ['종목', '위험'], sym: true,
    desc: (c, r) => `라운드가 시작될 때마다 ${r.symName(c.sym)} 주가를 약 +3% 밀어 올립니다.`,
    roundStart: (r, c) => { if (r.listed(c.sym)) r.m.push(c.sym, 0.03, 15); } },
  { id: 'chain', name: '연쇄 반응', icon: 'bolt', rarity: 1, tags: ['정보'],
    desc: () => '다른 카드가 돈을 벌 때마다 +18,000원.',
    gain: (r, c) => r.gain(c, 18_000, true) },
  { id: 'resale', name: '중고거래', icon: 'tag', rarity: 1, tags: ['현금'],
    desc: () => '얻을 때 소각권 1장. 카드를 소각할 때마다 +600,000원.',
    acquire: (r) => { r.burns++; } },

  // ===== 영웅 =====
  { id: 'scalpgod', name: '단타의 신', icon: 'bolt', rarity: 2, tags: ['단타'],
    desc: (c, r) => `손해를 보고 팔 때 ${pct(Math.min(0.75, 0.25 + 0.05 * r.tagCount('단타')))} 확률로 손실을 없던 일로 합니다. ([단타] 1장당 +5%p, 최대 75%)`,
    sell: (r, c, f) => { if (f.pnl < 0 && Math.random() < Math.min(0.75, 0.25 + 0.05 * r.tagCount('단타'))) r.gain(c, -f.pnl); } },
  { id: 'divkingdom', name: '배당 왕국', icon: 'crown', rarity: 2, tags: ['배당'],
    desc: () => '[배당] 카드가 버는 돈이 2배가 됩니다. (여러 장이면 곱으로)' },
  { id: 'hedge', name: '헤지펀드', icon: 'building', rarity: 2, tags: ['위험'],
    desc: () => '이번 라운드 총자산이 +2.5% 넘게 늘면 라운드 끝에 +900,000원.',
    roundEnd: (r, c) => { if (r.roundReturn() > 0.025) r.gain(c, 900_000); } },
  { id: 'gambler', name: '도박 중독', icon: 'dice', rarity: 2, tags: ['위험'],
    desc: (c, r) => `라운드가 끝나면 ${pct(Math.min(0.8, 0.5 + 0.04 * r.tagCount('위험')))} 확률로 현금 +6%, 아니면 -3%. ([위험] 1장당 +4%p)`,
    roundEnd: (r, c) => {
      const ok = Math.random() < Math.min(0.8, 0.5 + 0.04 * r.tagCount('위험'));
      r.gain(c, r.p.cash * (ok ? 0.06 : -0.03));
    } },
  { id: 'network', name: '인맥 부자', icon: 'user', rarity: 2, tags: ['정보'],
    desc: (c, r) => `뉴스가 나올 때마다 [정보] 카드 수 × 60,000원 (지금 ${won(r.tagCount('정보') * 60_000)}).`,
    news: (r, c) => r.gain(c, r.tagCount('정보') * 60_000) },
  { id: 'copier', name: '복제기', icon: 'copy', rarity: 2, tags: ['현금'],
    desc: (c, r) => `라운드가 끝나면 덱에서 가장 많은 태그의 카드 수 × 90,000원 (지금 ${won(r.topTag()[1] * 90_000)}, [${r.topTag()[0] || '-'}]).`,
    roundEnd: (r, c) => r.gain(c, r.topTag()[1] * 90_000) },
  { id: 'restructure', name: '구조조정', icon: 'tag', rarity: 2, tags: ['현금'],
    desc: (c, r) => `얻을 때 소각권 3장. 라운드가 끝날 때 덱이 10장 이하면 (11 - 덱 크기) × 250,000원 (지금 ${won(Math.max(0, 11 - r.deck.length) * 250_000)}).`,
    acquire: (r) => { r.burns += 3; },
    roundEnd: (r, c) => { const n = 11 - r.deck.length; if (n > 0) r.gain(c, n * 250_000); } },
  { id: 'major', name: '대주주', icon: 'crosshair', rarity: 2, tags: ['종목', '위험'], sym: true,
    desc: (c, r) => `${r.symName(c.sym)} 매매 손익만 +1.5배 커집니다. 라운드가 끝날 때 이 종목을 들고 있으면 +250,000원.`,
    roundEnd: (r, c) => { if (r.symValue(c.sym) > 0) r.gain(c, 250_000); } },

  // ===== 전설 =====
  { id: 'valuemaster', name: '가치투자의 거장', icon: 'trophy', rarity: 3, tags: ['장기'],
    desc: () => '[장기] 카드가 버는 돈이 3배가 됩니다.' },
  { id: 'centralbank', name: '중앙은행', icon: 'bank', rarity: 3, tags: ['현금'], discount: 0.25,
    desc: () => '상환액이 25% 줄고, 라운드가 끝나면 현금의 1.5%를 받습니다.',
    roundEnd: (r, c) => r.gain(c, r.p.cash * 0.015) },
  { id: 'goldhand', name: '황금 손', icon: 'sparkle', rarity: 3, tags: ['단타'],
    desc: () => '수익을 내고 팔면 수익의 30%를 더 받고, 손해를 보고 팔면 손실의 30%를 돌려받습니다.',
    sell: (r, c, f) => r.gain(c, Math.abs(f.pnl) * 0.3) },
  { id: 'perpetual', name: '무한 동력', icon: 'refresh', rarity: 3, tags: ['현금'],
    desc: (c, r) => `라운드가 끝나면 덱 카드 수 × 100,000원 (지금 ${won(r.deck.length * 100_000)}).`,
    roundEnd: (r, c) => r.gain(c, r.deck.length * 100_000) },
  { id: 'prophet', name: '예언자', icon: 'eye', rarity: 3, tags: ['정보'], unique: true,
    desc: () => '모든 뉴스를 15초 먼저 알고, 뉴스가 나올 때마다 +250,000원.',
    roundStart: (r) => { r.p.mods.insider = 999; },
    news: (r, c) => r.gain(c, 250_000) },
];
const BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// ---------- 유물 (상환 성공 보상) ----------
const RELICS = [
  { id: 'burn2', name: '소각권 2장', icon: 'bomb', desc: () => '필요 없는 카드를 덱에서 지울 수 있는 소각권 2장.', apply: (r) => { r.burns += 2; } },
  { id: 'reroll3', name: '다시 뽑기 3회', icon: 'refresh', desc: () => '카드 선택지를 새로 뽑는 기회 3회.', apply: (r) => { r.p.mods.rerolls += 3; } },
  { id: 'fourth', name: '넓은 시야', icon: 'telescope', desc: () => '카드 선택지가 1장 늘어납니다. (최대 5장)', apply: (r) => { r.choices = Math.min(5, r.choices + 1); }, avail: (r) => r.choices < 5 },
  { id: 'luck', name: '행운의 부적', icon: 'clover', desc: () => '높은 등급 카드가 더 자주 나옵니다.', apply: (r) => { r.luck += 1.5; } },
  { id: 'relief', name: '이자 탕감', icon: 'check', desc: (r) => `다음 상환액이 30% 줄어듭니다.`, apply: (r) => { r.nextRelief = Math.max(r.nextRelief, 0.3); } },
  { id: 'bonus', name: '성과급', icon: 'coins', desc: (r) => `즉시 현금 ${won(1_500_000 * Math.max(1, r.idx))}.`, apply: (r) => { r.m.addCash(r.p, 1_500_000 * Math.max(1, r.idx)); } },
  { id: 'vip', name: 'VIP 계좌', icon: 'card', desc: () => '수수료와 거래세가 면제됩니다.', apply: (r) => { r.p.mods.feeFree = true; }, avail: (r) => !r.p.mods.feeFree },
  ...['현금', '장기', '단타', '정보', '위험', '배당'].map((t) => ({
    id: 'boost:' + t, name: `${t} 전문가`, icon: { 현금: 'coins', 장기: 'shield', 단타: 'bolt', 정보: 'eye', 위험: 'dice', 배당: 'sprout' }[t],
    desc: () => `[${t}] 카드가 버는 돈이 50% 늘어납니다.`, tag: t,
    apply: (r) => { r.boost[t] = (r.boost[t] || 1) + 0.5; },
  })),
];
const RELIC_BY_ID = Object.fromEntries(RELICS.map((x) => [x.id, x]));

class SoloRun {
  constructor(market, p) {
    this.m = market; this.p = p;
    this.deck = [];
    this.relics = [];
    this.burns = 0;
    this.luck = 0;
    this.choices = 3;
    this.boost = {};
    this.idx = 0;            // 다음 상환 번호 (0부터)
    this.nextRelief = 0;
    this.status = 'alive';   // alive | won | lost
    this.round = 0;
    this.uid = 1;
    this.roundGains = new Map(); // uid -> { name, icon, amount }
    this.lastPayouts = [];
    this.lastDeadline = null;
    this.eqStart = 0;
    this._inGain = false;
    market.hooks = {
      fill: (pl, f) => { if (pl === p) this._each(f.side === 'sell' ? 'sell' : 'buy', f); },
      news: (n) => this._news(n),
    };
  }

  // ---------- 도우미 (카드에서 씀) ----------
  listed(sym) { const s = this.m.symbols.get(sym); return s && s.status !== 'delisted' ? s : null; }
  symName(sym) { const s = this.m.symbols.get(sym); return s ? s.name : '상장폐지 종목'; }
  symValue(sym) { const s = this.listed(sym), ps = this.p.positions[sym]; return s && ps ? ps.qty * s.last : 0; }
  stockValue() { let v = 0; for (const sym of Object.keys(this.p.positions)) v += this.symValue(sym); return v; }
  heldSyms() { return Object.keys(this.p.positions).filter((s) => this.symValue(s) > 0); }
  tagCount(t) { return this.deck.filter((c) => BY_ID[c.id].tags.includes(t)).length; }
  topTag() {
    const n = {};
    for (const c of this.deck) for (const t of BY_ID[c.id].tags) n[t] = (n[t] || 0) + 1;
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0] || [null, 0];
  }
  roundReturn() { return this.eqStart > 0 ? this.m.equity(this.p) / this.eqStart - 1 : 0; }
  count(c, every, amount) { c.n = (c.n || 0) + 1; if (c.n % every === 0) this.gain(c, amount); }

  // 카드가 돈을 범: 태그 배율 적용 → 현금 지급 → '연쇄 반응' 같은 카드 발동
  gain(c, amount, noChain) {
    if (!amount || this.status !== 'alive') return;
    const def = BY_ID[c.id];
    let mult = 1;
    for (const t of def.tags) mult *= this.boost[t] || 1;
    if (def.tags.includes('배당')) mult *= 2 ** this.deck.filter((x) => x.id === 'divkingdom').length;
    if (def.tags.includes('장기')) mult *= 3 ** this.deck.filter((x) => x.id === 'valuemaster').length;
    const v = Math.round(amount * (amount > 0 ? mult : 1));
    this.m.addCash(this.p, v);
    const g = this.roundGains.get(c.uid) || { name: def.name, icon: def.icon, amount: 0 };
    g.amount += v;
    this.roundGains.set(c.uid, g);
    this.m.events.push({ playerId: this.p.id, msg: { kind: 'pop', name: def.name, icon: def.icon, amount: v } });
    if (!noChain && v > 0 && !this._inGain) {
      this._inGain = true;
      for (const x of this.deck) if (x !== c && BY_ID[x.id].gain) BY_ID[x.id].gain(this, x, c, v);
      this._inGain = false;
    }
  }

  destroy(c, why) {
    const i = this.deck.indexOf(c);
    if (i < 0) return;
    this.deck.splice(i, 1);
    this._derive();
    if (why) this.m.events.push({ playerId: this.p.id, msg: { kind: 'buff', text: `${BY_ID[c.id].name}: ${why}` } });
  }

  _each(hook, arg) {
    if (this.status !== 'alive') return;
    for (const c of this.deck.slice()) {
      const fn = BY_ID[c.id][hook];
      if (fn && this.deck.includes(c)) fn(this, c, arg);
    }
  }

  _news(n) {
    const bad = n.good === false || ['bust', 'audit', 'warn', 'delist'].includes(n.kind);
    const good = !bad && (n.good === true || ['boom', 'theme', 'ipo', 'relief', 'rescue'].includes(n.kind));
    this._each('news', { ...n, good, bad });
  }

  // 덱에서 나오는 상시 효과 (레버리지, 대주주)
  _derive() {
    const mods = this.p.mods;
    mods.leverage = 1 + 0.5 * this.deck.filter((c) => c.id === 'leverage').length;
    mods.symLev = {};
    for (const c of this.deck) if (c.id === 'major') mods.symLev[c.sym] = (mods.symLev[c.sym] || 0) + 1.5;
    this.m.dirty.add(this.p.id);
  }

  // ---------- 라운드 ----------
  roundStart(round) {
    this.round = round;
    this.roundGains.clear();
    this.eqStart = this.m.equity(this.p);
    this._each('roundStart');
    this.m.dirty.add(this.p.id);
  }

  roundEnd() {
    this._each('roundEnd');
    // 나이 먹기 → 변신
    for (const c of this.deck) {
      c.age = (c.age || 0) + 1;
      const g = BY_ID[c.id].grow;
      if (g && c.age >= g.after) {
        const from = BY_ID[c.id].name;
        c.id = g.into; c.age = 0; c.n = 0;
        this.m.events.push({ playerId: this.p.id, msg: { kind: 'buff', text: `${from} → ${BY_ID[c.id].name}!` } });
      }
    }
    this._settle();
  }

  _settle(append) {
    const now = [...this.roundGains.values()].filter((g) => g.amount);
    this.lastPayouts = (append ? this.lastPayouts.concat(now) : now).sort((a, b) => b.amount - a.amount);
    this.roundGains.clear();
    this.m.dirty.add(this.p.id);
  }

  isDeadline(round) { return round % DEADLINE_EVERY === 0; }
  discount() {
    const d = this.deck.reduce((a, c) => a + (BY_ID[c.id].discount || 0), 0);
    return Math.min(0.5, d + this.nextRelief);
  }
  amountDue() { return Math.round(DEADLINES[this.idx] * (1 - this.discount()) / 1000) * 1000; }

  // 상환일: 현금으로 갚고, 모자라면 보유 주식을 현재가에 팔아서 갚음. 그래도 모자라면 파산
  deadline() {
    this._each('deadline');
    this._settle(true);
    const amount = this.amountDue();
    const before = this.m.equity(this.p);
    let sold = 0;
    if (before < amount) {
      this.status = 'lost';
      this.lastDeadline = { n: this.idx + 1, amount, ok: false, equity: Math.round(before) };
      return this.lastDeadline;
    }
    const p = this.p;
    if (p.cash - p.reservedCash < amount) {
      const pos = Object.entries(p.positions).filter(([s, ps]) => ps.qty > 0 && this.listed(s))
        .sort((a, b) => this.symValue(b[0]) - this.symValue(a[0]));
      for (const [sym, ps] of pos) {
        const need = amount - (p.cash - p.reservedCash);
        if (need <= 0) break;
        const s = this.m.symbols.get(sym);
        const qty = Math.min(ps.qty - ps.reserved, Math.ceil(need / (s.last * (1 - FEE - TAX))) + 1);
        if (qty <= 0) continue;
        const notional = qty * s.last;
        const fee = p.mods.feeFree ? 0 : Math.round(notional * (FEE + TAX));
        const base = notional - fee - ps.avgCost * qty;
        const adj = this.m.adjustPnl(p, base, false, sym);
        ps.qty -= qty;
        if (ps.qty === 0) ps.avgCost = 0;
        p.cash += notional - fee + (adj - base);
        p.realized += adj;
        sold += notional;
        p.history.unshift({ sym, side: 'sell', price: s.last, qty, fee, pnl: Math.round(adj), ts: Date.now(), forced: true });
      }
    }
    const paid = Math.min(amount, p.cash - p.reservedCash);
    p.cash -= paid;
    this.m.dirty.add(p.id);
    const ok = paid >= amount;
    this.lastDeadline = { n: this.idx + 1, amount, ok, sold: Math.round(sold), equity: Math.round(this.m.equity(p)) };
    if (!ok) { this.status = 'lost'; return this.lastDeadline; }
    this.idx++;
    this.nextRelief = 0;
    if (this.idx >= DEADLINES.length) this.status = 'won';
    return this.lastDeadline;
  }

  // ---------- 선택지 ----------
  _rollRarity() {
    const r = this.round, L = this.luck;
    const w = [Math.max(20, 70 - 2 * r - 8 * L), 25 + r + 4 * L, 5 + 0.7 * r + 2.5 * L, Math.max(0, r - 4) * 0.35 + 1 * L];
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
    return 0;
  }

  drawCards() {
    const out = [];
    const syms = this.m.listed();
    for (let guard = 0; out.length < this.choices && guard < 60; guard++) {
      const rarity = this._rollRarity();
      const pool = CARDS.filter((c) => c.rarity === rarity && !c.hidden && !out.some((o) => o.id === c.id)
        && (!c.avail || c.avail(this)) && !(c.unique && this.deck.some((d) => d.id === c.id)));
      if (!pool.length) continue;
      const def = pool[Math.floor(Math.random() * pool.length)];
      const opt = { id: def.id };
      if (def.sym) opt.sym = syms[Math.floor(Math.random() * syms.length)].code;
      out.push(opt);
    }
    return out;
  }

  drawRelics() {
    const pool = RELICS.filter((x) => !x.avail || x.avail(this)).sort(() => Math.random() - 0.5);
    // 전문가 유물은 덱에 있는 태그 위주로
    const tags = this.deck.flatMap((c) => BY_ID[c.id].tags);
    pool.sort((a, b) => (b.tag && tags.includes(b.tag) ? 1 : 0) - (a.tag && tags.includes(a.tag) ? 1 : 0));
    const out = [];
    for (const x of pool) {
      if (out.length >= 3) break;
      if (x.tag && out.some((o) => RELIC_BY_ID[o.id].tag)) continue; // 전문가는 1장만
      out.push({ id: x.id });
    }
    return out;
  }

  describeCard(opt, inst) {
    const def = BY_ID[opt.id];
    const c = inst || { id: opt.id, sym: opt.sym, n: 0, age: 0 };
    return {
      id: def.id, uid: inst ? inst.uid : null, name: def.name, icon: def.icon, rarity: def.rarity,
      rarityKey: RARITY[def.rarity].key, rarityName: RARITY[def.rarity].name, tags: def.tags,
      sym: c.sym || null, symName: c.sym ? this.symName(c.sym) : null, desc: def.desc(c, this),
    };
  }

  describeRelic(opt) {
    const x = RELIC_BY_ID[opt.id];
    return { id: x.id, name: x.name, icon: x.icon, desc: x.desc(this), relic: true, rarityKey: 'relic', rarityName: '유물', tags: [] };
  }

  addCard(opt) {
    const def = BY_ID[opt.id];
    const c = { uid: this.uid++, id: def.id, sym: opt.sym || null, n: 0, age: 0 };
    this.deck.push(c);
    this._derive();
    if (def.acquire) def.acquire(this, c);
    return this.describeCard(opt, c);
  }

  addRelic(opt) {
    const x = RELIC_BY_ID[opt.id];
    x.apply(this);
    this.relics.push({ id: x.id, name: x.name, icon: x.icon, desc: x.desc(this) });
    this.m.dirty.add(this.p.id);
    return this.describeRelic(opt);
  }

  burn(uid) {
    if (this.burns <= 0) throw new MarketError('소각권이 없습니다.');
    const c = this.deck.find((x) => x.uid === Number(uid));
    if (!c) throw new MarketError('그 카드는 덱에 없습니다.');
    this.burns--;
    this.destroy(c);
    for (const x of this.deck.slice()) if (x.id === 'resale') this.gain(x, 600_000);
    this._settle(true);
    return BY_ID[c.id].name;
  }

  publicState() {
    return {
      status: this.status, burns: this.burns, choices: this.choices, luck: this.luck,
      deck: this.deck.map((c) => this.describeCard(c, c)),
      relics: this.relics,
      deadline: {
        n: this.idx + 1, total: DEADLINES.length, amount: this.idx < DEADLINES.length ? this.amountDue() : 0,
        base: DEADLINES[this.idx] || 0, discount: this.discount(),
        dueRound: (this.idx + 1) * DEADLINE_EVERY, every: DEADLINE_EVERY,
      },
      lastPayouts: this.lastPayouts, lastDeadline: this.lastDeadline,
    };
  }
}

module.exports = { SoloRun, CARDS, RELICS, DEADLINES, DEADLINE_EVERY };
