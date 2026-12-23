'use strict';
// 증강 카드: 등급(0 일반 ~ 3 전설)별로 효과 수치가 다름
// icon은 public/icons.js의 그림 이름입니다.
const RARITIES = [
  { key: 'common', name: '일반', weight: 60 },
  { key: 'rare', name: '희귀', weight: 27 },
  { key: 'epic', name: '영웅', weight: 10 },
  { key: 'legendary', name: '전설', weight: 3 },
];

// 상한 (한 가지 효과만 무한히 쌓아 게임이 망가지지 않도록)
const CAP = {
  gameMult: 2.5,   // 미니게임 보상 배율
  leverage: 5,     // 전체 레버리지
  lossMult: 0.4,   // 손실 감소 (손실이 최소 40%는 남음)
  interest: 0.08,  // 라운드당 이자율 합계
  dividend: 0.1,   // 라운드당 배당률 합계
  symLev: 3,       // 한 종목 추가 레버리지
  symDiv: 0.2,     // 한 종목 주주 우대 배당률
};
const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
const pctS = (n) => Math.round(n * 100) + '%';
const r2 = (n) => Math.round(n * 100) / 100;

// 업종별 '빅 이벤트' 이름 (기업 이벤트 예고 카드)
const SECTOR_EVENT = {
  반도체: '차세대 칩 양산 발표', 자동차: '자율주행 허가 심사', 바이오: '임상 3상 결과 발표', 엔터: '월드투어 흥행 집계',
  '2차전지': '대규모 수주 협상', 게임: '신작 출시 성적 발표', 항공: '신규 노선 승인 심사', 식품: '해외 수출 계약 협상',
  가상자산: '현물 ETF 승인 심사', 로봇: '정부 납품 입찰 결과',
};
const sectorEvent = (s) => SECTOR_EVENT[s && s.sector] || '실적 발표';
// 변동성이 큰 종목일수록 이벤트 결과도 크게 (바이오·코인은 크게, 대형주는 작게)
const volScale = (s) => Math.min(1.8, Math.max(0.8, (s ? s.vol : 0.0012) / 0.0012));

// v: 등급별 수치, needsSym: 카드에 대상 종목이 붙음, multi: 2인 이상일 때만
const CARDS = [
  // ----- 기본 능력치 -----
  {
    id: 'leverage', name: '레버리지', icon: 'trendUp', type: '영구', v: [0.5, 1, 1.5, 2],
    desc: (v, c) => `모든 손익(수익·손실)이 영구적으로 +${v}배 커집니다. (현재 x${c.p.mods.leverage} → x${Math.min(CAP.leverage, c.p.mods.leverage + v)}, 최대 x${CAP.leverage})`,
    apply: (m, p, v) => { p.mods.leverage = Math.min(CAP.leverage, Math.round((p.mods.leverage + v) * 10) / 10); },
    hidden: (m, p) => p.mods.leverage >= CAP.leverage,
  },
  {
    id: 'scalp', name: '단타의 신', icon: 'bolt', type: '지속', v: [[30, 0.4, 0.15], [45, 0.5, 0.25], [60, 0.6, 0.4], [75, 0.75, 0.6]],
    desc: ([s, save, bonus]) => `${s}초 동안 손실 매도 시 ${pctS(save)} 확률로 손실 무효화, 수익 매도 시 수익 +${pctS(bonus)}. (거래 시간 기준)`,
    apply: (m, p, [s, save, bonus], c) => {
      p.mods.scalpUntil = Math.max(p.mods.scalpUntil, c.tradingResumeAt) + s * 1000;
      p.mods.scalpSave = Math.max(p.mods.scalpSave, save); p.mods.scalpBonus = Math.max(p.mods.scalpBonus, bonus);
    },
  },
  {
    id: 'shield', name: '손절 방패', icon: 'shield', type: '영구', v: [0.88, 0.8, 0.7, 0.55],
    desc: (v, c) => `모든 손실이 영구적으로 ${pctS(1 - v)} 줄어듭니다. (최대 ${pctS(1 - CAP.lossMult)}까지, 현재 -${pctS(1 - c.p.mods.lossMult)})`,
    apply: (m, p, v) => { p.mods.lossMult = Math.max(CAP.lossMult, r2(p.mods.lossMult * v)); },
    hidden: (m, p) => p.mods.lossMult <= CAP.lossMult,
  },
  {
    id: 'nofee', name: 'VIP 계좌', icon: 'card', type: '영구', v: [null, true, true, true], minRarity: 1,
    desc: () => '수수료와 거래세가 영구 면제됩니다. 단타가 훨씬 편해져요.',
    apply: (m, p) => { p.mods.feeFree = true; },
    hidden: (m, p) => p.mods.feeFree,
  },
  {
    id: 'luck', name: '행운의 부적', icon: 'clover', type: '영구', v: [1, 1.5, 2.5, 4],
    desc: (v) => `앞으로 높은 등급 카드가 나올 확률이 올라갑니다. (행운 +${v})`,
    apply: (m, p, v) => { p.mods.luck += v; },
  },
  {
    id: 'reroll', name: '다시 뽑기권', icon: 'refresh', type: '횟수', v: [1, 2, 3, 5],
    desc: (v) => `카드 선택지를 새로 뽑을 수 있는 기회 ${v}회.`,
    apply: (m, p, v) => { p.mods.rerolls += v; },
  },
  {
    id: 'gamer', name: '미니게임 고수', icon: 'gamepad', type: '영구', v: [0.25, 0.5, 0.8, 1.2],
    // 남은 미니게임이 없거나 이미 상한이면 나오지 않음 (아래 drawOptions)
    desc: (v, c) => `미니게임 보상 +${pctS(v)} (현재 x${c.p.mods.gameMult.toFixed(2)} → x${Math.min(CAP.gameMult, c.p.mods.gameMult + v).toFixed(2)}, 최대 x${CAP.gameMult}). 남은 미니게임 ${c.mgLeft ?? '?'}회.`,
    apply: (m, p, v) => { p.mods.gameMult = Math.min(CAP.gameMult, r2(p.mods.gameMult + v)); },
  },

  // ----- 돈 -----
  {
    id: 'cash', name: '긴급 자금', icon: 'coins', type: '즉시', v: [600_000, 1_500_000, 3_500_000, 8_000_000],
    desc: (v) => `즉시 현금 ${won(v)}을 받습니다.`,
    apply: (m, p, v) => m.addCash(p, v),
  },
  {
    id: 'interest', name: '복리 예금', icon: 'bank', type: '영구', v: [0.01, 0.02, 0.03, 0.045],
    desc: (v, c) => `라운드가 끝날 때마다 보유 현금의 ${(v * 100).toFixed(1)}%를 이자로 받습니다. (중첩, 최대 ${CAP.interest * 100}%, 현재 ${(c.p.mods.interest * 100).toFixed(1)}%)`,
    apply: (m, p, v) => { p.mods.interest = Math.min(CAP.interest, Math.round((p.mods.interest + v) * 1000) / 1000); },
    hidden: (m, p) => p.mods.interest >= CAP.interest,
  },
  {
    id: 'dividend', name: '배당 투자', icon: 'sprout', type: '영구', v: [0.01, 0.02, 0.035, 0.05],
    desc: (v, c) => `라운드가 끝날 때마다 보유 주식 평가액의 ${(v * 100).toFixed(1)}%를 배당으로 받습니다. (중첩, 최대 ${CAP.dividend * 100}%, 현재 ${(c.p.mods.dividend * 100).toFixed(1)}%)`,
    apply: (m, p, v) => { p.mods.dividend = Math.min(CAP.dividend, Math.round((p.mods.dividend + v) * 1000) / 1000); },
    hidden: (m, p) => p.mods.dividend >= CAP.dividend,
  },
  {
    id: 'gamble', name: '도박꾼', icon: 'dice', type: '즉시', v: [null, [0.35, 0.25], [0.5, 0.3], [0.7, 0.3]], minRarity: 1,
    desc: ([up, down]) => `50% 확률로 주문가능 현금 +${pctS(up)}, 50% 확률로 -${pctS(down)}.`,
    apply: (m, p, [up, down]) => {
      const free = p.cash - p.reservedCash;
      const win = Math.random() < 0.5;
      m.addCash(p, win ? free * up : -free * down);
      return win ? `도박 성공! 현금 +${pctS(up)}` : `도박 실패… 현금 -${pctS(down)}`;
    },
  },
  {
    id: 'lottery', name: '복권', icon: 'ticket', type: '즉시', v: [[0.1, 4_000_000], [0.12, 9_000_000], [0.15, 18_000_000], [0.2, 32_000_000]],
    desc: ([p, prize]) => `${pctS(p)} 확률로 현금 ${won(prize)} 당첨! 꽝이어도 잃는 건 없어요.`,
    apply: (m, p, [prob, prize]) => {
      if (Math.random() < prob) { m.addCash(p, prize); return `복권 당첨! +${won(prize)}`; }
      return '복권 꽝… 다음 기회에';
    },
  },
  {
    id: 'loan', name: '마진 대출', icon: 'receipt', type: '즉시', v: [3_000_000, 6_000_000, 10_000_000, 15_000_000],
    desc: (v) => `즉시 현금 ${won(v)}을 빌립니다. 갚을 돈은 ${won(v * 1.1)}이고 총자산에서 계속 빠집니다. 수익률 10%를 넘겨야 이득!`,
    apply: (m, p, v) => { m.addCash(p, v); p.mods.debt += Math.round(v * 1.1); },
  },

  // ----- 정보 -----
  {
    id: 'insider', name: '내부자 정보', icon: 'eye', type: '횟수', v: [1, 2, 3, 5],
    desc: (v) => `다음 뉴스 ${v}건을 다른 사람보다 15초 먼저 받아봅니다.`,
    apply: (m, p, v) => { p.mods.insider += v; },
  },
  {
    id: 'analyst', name: '차트 분석가', icon: 'telescope', type: '라운드', v: [1, 2, 3, 5],
    desc: (v) => `다음 ${v}라운드 동안 모든 종목의 '적정가'(주가가 끌려가는 진짜 가치)가 차트에 보라색 선으로 표시됩니다.`,
    apply: (m, p, v) => { p.mods.analyst += v; },
  },

  // ----- 시장 전체 베팅 -----
  {
    id: 'inverse', name: '인버스 베팅', icon: 'trendDown', type: '1라운드', v: [100_000, 200_000, 350_000, 600_000],
    desc: (v) => `다음 라운드 동안 시장지수가 1% 떨어질 때마다 현금 ${won(v)}을 받습니다. 올라도 손해는 없어요. (불황 대비)`,
    apply: (m, p, v) => { p.mods.bets.push({ type: 'down', per: v }); },
  },
  {
    id: 'bull', name: '불장 베팅', icon: 'trendUp', type: '1라운드', v: [60_000, 120_000, 220_000, 400_000],
    desc: (v) => `다음 라운드 동안 시장지수가 1% 오를 때마다 현금 ${won(v)}을 받습니다. 떨어져도 손해는 없어요.`,
    apply: (m, p, v) => { p.mods.bets.push({ type: 'up', per: v }); },
  },
  {
    id: 'delistins', name: '상장폐지 보험', icon: 'umbrella', type: '영구', v: [0.5, 0.7, 0.9, 1.2],
    desc: (v) => `보유 종목이 상장폐지되면 매입금액의 ${pctS(v)}를 보험금으로 받습니다. 관리종목 줍줍이 가능해져요.`,
    apply: (m, p, v) => { p.mods.delistIns = Math.max(p.mods.delistIns, v); },
    hidden: (m, p) => p.mods.delistIns >= 1.2,
  },

  // ----- 특정 종목 -----
  {
    id: 'pump', name: '작전 세력', icon: 'rocket', type: '즉시', v: [0.05, 0.08, 0.12, 0.18], needsSym: true,
    desc: (v, c) => `다음 라운드 시작과 함께 ${c.symName} 주가를 약 +${pctS(v)} 빠르게 끌어올립니다. 모두의 차트가 움직입니다!`,
    apply: (m, p, v, c) => { m.push(c.sym, v, 12); },
  },
  {
    id: 'rumor', name: '악성 루머', icon: 'bomb', type: '즉시', v: [0.05, 0.08, 0.12, 0.18], needsSym: true,
    desc: (v, c) => `다음 라운드 시작과 함께 ${c.symName} 주가를 약 -${pctS(v)} 떨어뜨립니다. 경쟁자의 주력 종목을 노리세요.`,
    apply: (m, p, v, c) => { m.push(c.sym, -v, 12); },
  },
  {
    id: 'buyback', name: '자사주 매입', icon: 'building', type: '즉시', v: [0.07, 0.11, 0.16, 0.24], needsSym: true,
    desc: (v, c) => `${c.symName}이(가) 자사주를 사들입니다. 다음 라운드 내내 주가가 천천히 약 +${pctS(v)} 오릅니다.`,
    apply: (m, p, v, c) => { m.push(c.sym, v, 50); },
  },
  {
    id: 'freeshares', name: '스톡옵션', icon: 'gift', type: '즉시', v: [700_000, 1_700_000, 4_000_000, 9_000_000], needsSym: true,
    desc: (v, c) => `${c.symName} 주식 ${won(v)}어치를 무료로 받습니다.`,
    apply: (m, p, v, c) => {
      const s = m.symbols.get(c.sym);
      m.grantShares(p, c.sym, Math.max(1, Math.floor(v / s.last)), s.last);
    },
  },
  {
    id: 'blockdeal', name: '블록딜', icon: 'tag', type: '즉시', v: [[0.1, 3_000_000], [0.15, 5_000_000], [0.2, 8_000_000], [0.3, 12_000_000]], needsSym: true,
    desc: ([d, max], c) => `${c.symName} 주식을 현재가보다 ${pctS(d)} 싸게 최대 ${won(max)}어치 삽니다. (내 현금으로 결제, 현금이 모자라면 살 수 있는 만큼)`,
    apply: (m, p, [d, max], c) => {
      const s = m.symbols.get(c.sym);
      const price = Math.max(1, Math.round(s.last * (1 - d)));
      const qty = Math.floor(Math.min(max, p.cash - p.reservedCash) / price);
      if (qty <= 0) return '현금이 부족해 블록딜을 하지 못했습니다';
      m.addCash(p, -qty * price);
      m.grantShares(p, c.sym, qty, price);
      return `블록딜: ${s.name} ${qty.toLocaleString('ko-KR')}주를 ${won(price)}에 매수`;
    },
  },
  {
    id: 'calloption', name: '콜옵션', icon: 'arrowUpRight', type: '1라운드', v: [50_000, 100_000, 180_000, 320_000], needsSym: true,
    desc: (v, c) => `다음 라운드 동안 ${c.symName}이(가) 1% 오를 때마다 현금 ${won(v)}. 떨어져도 손해는 없어요.`,
    apply: (m, p, v, c) => { p.mods.bets.push({ type: 'symUp', per: v, sym: c.sym, start: m.symbols.get(c.sym).last }); },
  },
  {
    id: 'putoption', name: '풋옵션', icon: 'arrowDownRight', type: '1라운드', v: [60_000, 120_000, 210_000, 360_000], needsSym: true,
    desc: (v, c) => `다음 라운드 동안 ${c.symName}이(가) 1% 떨어질 때마다 현금 ${won(v)}. 올라도 손해는 없어요. 악성 루머와 함께 쓰면 짜릿합니다.`,
    apply: (m, p, v, c) => { p.mods.bets.push({ type: 'symDown', per: v, sym: c.sym, start: m.symbols.get(c.sym).last }); },
  },
  {
    id: 'catalyst', name: '빅 이벤트 예고', icon: 'megaphone', type: '1라운드', v: [[0.6, 0.12], [0.67, 0.15], [0.74, 0.18], [0.82, 0.22]], needsSym: true,
    desc: ([prob, up], c) => {
      const k = volScale(c.s);
      return `다음 라운드 중반에 ${c.symName}의 '${sectorEvent(c.s)}' 결과가 나옵니다. 성공 확률 ${pctS(prob)} (성공 시 약 +${pctS(up * k)}, 실패 시 약 -${pctS(0.12 * k)}). 나만 미리 알고 있어요.`;
    },
    apply: (m, p, [prob, up], c) => {
      const k = volScale(c.s);
      const ev = sectorEvent(c.s);
      const ok = Math.random() < prob;
      m.scheduleCatalyst({
        sym: c.sym, delay: 18 + Math.floor(Math.random() * 14), good: ok,
        pct: ok ? up * k : -0.12 * k,
        title: ok ? `${c.symName}, ${ev} 대성공! 시장 기대 크게 웃돌아` : `${c.symName}, ${ev} 실패… 실망 매물 쏟아져`,
      });
    },
  },
  {
    id: 'focus', name: '집중 투자', icon: 'crosshair', type: '영구', v: [0.75, 1.25, 2, 3], needsSym: true,
    desc: (v, c) => `${c.symName} 거래 손익만 영구적으로 +${v}배 커집니다. (이 종목 추가 배율 최대 +${CAP.symLev}) 손실도 커지니 조심!`,
    apply: (m, p, v, c) => { p.mods.symLev[c.sym] = Math.min(CAP.symLev, r2((p.mods.symLev[c.sym] || 0) + v)); },
  },
  {
    id: 'symdiv', name: '주주 우대', icon: 'crown', type: '영구', v: [0.03, 0.05, 0.08, 0.12], needsSym: true,
    desc: (v, c) => `라운드가 끝날 때마다 보유한 ${c.symName} 평가액의 ${pctS(v)}를 받습니다. (이 종목 최대 ${pctS(CAP.symDiv)})`,
    apply: (m, p, v, c) => { p.mods.symDiv[c.sym] = Math.min(CAP.symDiv, r2((p.mods.symDiv[c.sym] || 0) + v)); },
  },

  // ----- 견제 (2인 이상) -----
  {
    id: 'robin', name: '로빈후드', icon: 'target', type: '즉시', v: [0.04, 0.06, 0.09, 0.12], multi: true,
    desc: (v) => `나를 뺀 1위 플레이어의 주문가능 현금 ${pctS(v)}를 빼앗아 옵니다.`,
    apply: (m, p, v) => {
      const target = m.standings().find((r) => r.id !== p.id);
      const t = target && m.players.get(target.id);
      if (!t) return '빼앗을 상대가 없습니다';
      const amt = Math.round((t.cash - t.reservedCash) * v);
      m.addCash(t, -amt); m.addCash(p, amt);
      m.events.push({ playerId: t.id, msg: { kind: 'buff', text: `${p.name}님의 로빈후드! 현금 ${won(amt)}을 빼앗겼습니다` } });
      return `${t.name}님에게서 ${won(amt)}을 빼앗았습니다`;
    },
  },
  {
    id: 'copycat', name: '따라쟁이', icon: 'copy', type: '즉시', v: [0, 1, 2, 3], multi: true,
    desc: (v) => `나를 뺀 1위 플레이어가 가진 카드 하나를 무작위로 베낍니다. ${v ? `베낀 카드는 등급이 ${v}단계 올라갑니다. (최대 전설)` : '등급은 그대로 베낍니다.'}`,
    apply: (m, p, v, c) => {
      const target = m.standings().find((r) => r.id !== p.id);
      const t = target && m.players.get(target.id);
      const pool = t ? t.cards.filter((x) => !['copycat', 'robin'].includes(x.id) && BY_ID[x.id]) : [];
      if (!pool.length) { m.addCash(p, 1_000_000 * (v + 1)); return `베낄 카드가 없어 대신 현금 ${won(1_000_000 * (v + 1))}을 받았습니다`; }
      const src = pool[Math.floor(Math.random() * pool.length)];
      const card = BY_ID[src.id];
      let rarity = Math.min(3, src.rarity + v);
      while (rarity < (card.minRarity || 0)) rarity++;
      const syms = m.listed();
      const opt = { id: src.id, rarity };
      if (card.needsSym) opt.sym = src.sym && m.symbols.get(src.sym) && m.symbols.get(src.sym).status !== 'delisted' ? src.sym : syms[Math.floor(Math.random() * syms.length)].code;
      // 카드 목록에는 '따라쟁이' 한 장만 남고, 효과는 베낀 카드 것으로 적용
      const info = describe(m, p, opt, c.extra);
      const msg = card.apply(m, p, card.v[rarity], ctxFor(m, p, opt, c.extra));
      return `${t.name}님의 [${info.name}](${info.rarityName})을(를) 베꼈습니다${msg ? ' · ' + msg : ''}`;
    },
  },
];
const BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

function rollRarity(luck) {
  const w = RARITIES.map((r, i) => (i === 0 ? Math.max(15, r.weight - 8 * luck) : r.weight + [0, 4, 3, 1.2][i] * luck));
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
  return 0;
}

// 이 플레이어에게 지금 나올 수 있는 카드인가
function available(market, p, card, rarity, info) {
  if (rarity < (card.minRarity || 0)) return false;
  if (card.hidden && card.hidden(market, p)) return false;
  if (card.id === 'gamer' && (!info.mgLeft || p.mods.gameMult >= CAP.gameMult)) return false;
  if (card.multi && market.players.size < 2) return false;
  return true;
}

// 플레이어에게 보여줄 카드 3장 (종목 카드가 너무 몰리지 않게 최대 2장)
function drawOptions(market, p, n = 3, info = {}) {
  const out = [];
  const used = new Set();
  const syms = market.listed();
  let symCards = 0;
  for (let guard = 0; out.length < n && guard < 50; guard++) {
    const rarity = rollRarity(p.mods.luck);
    const pool = CARDS.filter((c) => !used.has(c.id) && available(market, p, c, rarity, info) && !(c.needsSym && symCards >= 2));
    if (!pool.length) continue;
    const card = pool[Math.floor(Math.random() * pool.length)];
    used.add(card.id);
    const opt = { id: card.id, rarity };
    if (card.needsSym) {
      symCards++;
      // 같은 종목 카드끼리는 겹치지 않게
      const taken = new Set(out.map((o) => o.sym).filter(Boolean));
      const free = syms.filter((s) => !taken.has(s.code));
      const from = free.length ? free : syms;
      opt.sym = from[Math.floor(Math.random() * from.length)].code;
    }
    out.push(opt);
  }
  return out;
}

function ctxFor(market, p, opt, extra = {}) {
  const s = opt.sym && market.symbols.get(opt.sym);
  return { p, sym: opt.sym, s, symName: s ? s.name : '', extra, ...extra };
}

// 클라이언트에 보낼 카드 설명
function describe(market, p, opt, info = {}) {
  const card = BY_ID[opt.id];
  const v = card.v[opt.rarity];
  return {
    id: card.id, name: card.name, icon: card.icon, type: card.type, rarity: opt.rarity,
    rarityName: RARITIES[opt.rarity].name, rarityKey: RARITIES[opt.rarity].key, sym: opt.sym || null,
    desc: card.desc(v, ctxFor(market, p, opt, info)),
  };
}

function applyCard(market, p, opt, extra) {
  const card = BY_ID[opt.id];
  const info = describe(market, p, opt, extra);
  const msg = card.apply(market, p, card.v[opt.rarity], ctxFor(market, p, opt, extra));
  p.cards.push({ id: card.id, name: card.name, icon: card.icon, rarity: opt.rarity, rarityKey: info.rarityKey, desc: info.desc, sym: opt.sym || null });
  market.dirty.add(p.id);
  return { info, msg };
}

module.exports = { CARDS, RARITIES, CAP, drawOptions, describe, applyCard };
