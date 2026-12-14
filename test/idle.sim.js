'use strict';
// 클럭 업! 밸런스 시뮬레이션: 바로바로 구매하고 환생하는 성실한 플레이어 봇(클릭 없음)
const L = require('../public/idle/logic.js');
const G = L.createGame();
let seed = 12345; G.rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);  // 같은 결과가 나오도록 고정 난수
const S = () => G.S;
const log = [];
const first = {};
let t = 0, runT = 0;
const fmtT = (s) => `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
function mark(k, extra = '') { const n = Number(k.split('#')[1]); if (n <= 3 || [5, 10, 20, 50, 100].includes(n)) log.push(`${fmtT(t)}  ${k} ${extra}`); }
function buyShops() {
  for (const shop of ['sing', 'quant', 'fab', 'arch', 'oc']) {
    for (;;) {
      const its = L.SHOPS[shop].items.filter((it) => G.lv(shop, it.id) < it.max).map((it) => [it, it.cost(G.lv(shop, it.id))]).sort((a, b) => a[1] - b[1]);
      if (!its.length || !G.buyShop(shop, its[0][0].id)) break;
    }
  }
}
const LIMIT = Number(process.argv[2] || 40) * 3600;
while (t < LIMIT) {
  t++; runT++;
  G.step(1);
  for (let i = L.GENS.length - 1; i >= 0; i--) G.buyGen(i, -1);
  while (G.buyCheapestUpg());
  buyShops();
  const s = S();
  if (G.canSing()) { const g = G.singularity(); mark(`특이점#${s.singTotal}`, `→ ${L.singName(s.sings)} +${g}시냅스`); runT = 0; continue; }
  if (G.canQuant()) { const g = G.quantize(); mark(`양자화#${s.quantTotal}`, `→ ${L.precName(s.quants)} +${g}큐비트`); runT = 0; continue; }
  if (G.canFab()) { const g = G.shrink(); mark(`미세화#${s.shrinkTotal}`, `→ ${L.nodeName(s.shrinks)} +${g}웨이퍼`); runT = 0; continue; }
  if (G.canArch()) { const g = G.rearchitect(); mark(`아키텍처#${s.archTotal}`, `→ ${L.archName(s.archLevel)} +${g}설계도`); runT = 0; continue; }
  const g = G.cpGain();
  if (g >= 1 && ((runT >= 20 && g >= Math.max(1, s.cpArch * 0.3)) || runT >= 600)) { G.overclock(); mark(`오버클럭#${s.ocTotal}`); runT = 0; }
  if (!isFinite(s.ops)) { log.push('!! 무한대 발생'); break; }
}
console.log(log.join('\n'));
const s = S();
console.log(`\n${fmtT(t)} 끝: 초당 ${L.fmt(G.rate())}, 클럭 ${L.fmtGHz(G.clock())}, 아키텍처 ${L.archName(s.archLevel)}, 공정 ${L.nodeName(s.shrinks)}, 정밀도 ${L.precName(s.quants)}, OC ${s.ocTotal} / 아키 ${s.archTotal} / 미세화 ${s.shrinkTotal} / 양자화 ${s.quantTotal} / 특이점 ${s.singTotal}, 업적 ${Object.keys(s.ach).length}/${L.ACHS.length} (+${Math.round(G.achBonus()*100)}%), 누적 ${L.fmt(s.totalOps)}`);
