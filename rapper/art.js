// 래퍼와 배경 그림 (모두 SVG 문자열)
(function () {
  'use strict';
  const HATS = { cap: '캡 모자', beanie: '비니', bucket: '벙거지', curly: '곱슬머리' };
  const TOPS = ['#d9261f', '#1746d1', '#1f7a4a', '#f4f1e8', '#ef7bae'];
  const HAIR = '#241a14';

  // 200×300 크기, 발끝이 아래. look: {hat, top}
  function rapper(look, o) {
    o = o || {};
    const c = TOPS.includes(look.top) || o.any ? look.top : TOPS[0], light = c === '#f4f1e8';
    const hat = {
      cap: `<path d="M57 62q0-44 45-44 43 0 43 44z" fill="${light ? '#d9261f' : '#17130a'}"/><path d="M118 52h42q14 2 12 12h-54z" fill="${light ? '#a81812' : '#3a3323'}"/><circle cx="101" cy="19" r="4" fill="#ffd21f"/>`,
      beanie: `<path d="M56 60q0-48 45-48t45 48z" fill="#ef7b1c"/><rect x="52" y="50" width="98" height="17" rx="8" fill="#c65b0a"/><path d="M80 20v28M101 14v34M122 20v28" stroke="#c65b0a" stroke-width="3"/>`,
      bucket: `<path d="M62 56l8-36h62l8 36z" fill="#6f8f3f"/><path d="M42 70l20-18h78l20 18q-59 14-118 0z" fill="#55702d"/>`,
      curly: [[62, 50], [70, 30], [90, 19], [112, 19], [132, 30], [141, 50], [100, 34], [82, 42], [120, 42]].map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="17" fill="${HAIR}"/>`).join(''),
    }[look.hat] || '';
    return `<g>
      <path d="M72 218h28l-3 66H70zM102 218h28l4 66h-28z" fill="#2d3550"/><path d="M118 218h12l4 66h-10z" fill="#1f2539"/>
      <path d="M60 284h38v14H56q-4-8 4-14zM105 284h32q14 4 12 14h-44z" fill="#fff"/><path d="M56 294h42v5H56zM105 294h44v5h-44z" fill="#d9261f"/>
      <g class="${o.still ? '' : 'bob'}">
        <path d="M58 142q-22 10-24 60l20 4 12-40z" fill="${c}"/><circle cx="44" cy="210" r="11" fill="#e9b48a"/>
        <path d="M56 142q45-18 90 0l-6 92H62z" fill="${c}"/><path d="M124 136q14 2 22 6l-6 92h-22z" fill="#17130a" opacity=".16"/>
        <path d="M78 206h46v18H78z" fill="#17130a" opacity=".13"/>
        <path d="M80 138q21 22 42 0l-6 34q-15 10-30 0z" fill="#17130a" opacity=".12"/>
        <path d="M78 138q22 56 46 0" fill="none" stroke="#ffb800" stroke-width="5"/><circle cx="101" cy="172" r="9" fill="#ffb800"/><circle cx="99" cy="170" r="3" fill="#fff0b0"/>
        <rect x="90" y="112" width="22" height="28" fill="#cf9468"/>
        <path d="M58 60h88v28q0 38-44 38T58 88z" fill="${HAIR}"/><path d="M63 58h77v30q0 36-38 36T63 88z" fill="#e9b48a"/>
        <circle cx="60" cy="84" r="8" fill="#e9b48a"/>
        <path d="M84 78q8-6 16 0M116 78q8-6 16 0" stroke="${HAIR}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="93" cy="88" r="4" fill="${HAIR}"/><circle cx="124" cy="88" r="4" fill="${HAIR}"/><path d="M109 90l4 9h-6" fill="none" stroke="#b87a50" stroke-width="3"/>
        ${o.sad ? '<path d="M99 112q10-8 20 0" fill="none" stroke="#7a2e1e" stroke-width="4" stroke-linecap="round"/>' : '<path d="M97 105h24q-2 13-12 13t-12-13z" fill="#7a2e1e"/><path d="M99 105h20v4H99z" fill="#fff"/>'}
        ${hat}
        <g class="${o.still ? '' : 'arm'}"><path d="M136 142q26 10 30 24l-22 22-14-10 10-12-12-14z" fill="${c}"/><path d="M146 186l-12 0-2-16 14-10z" fill="${c}"/>
        <path d="M140 122l10 6-20 44-9-5z" fill="#17130a"/><circle cx="146" cy="119" r="11" fill="#8d8a80"/><path d="M137 117l17 6M141 111l12 14" stroke="#5c5a52" stroke-width="2"/><circle cx="133" cy="158" r="12" fill="#e9b48a"/></g>
      </g></g>`;
  }

  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  function skyline(y, col, win, n) {
    return rep(n || 16, (i) => { const h = 50 + (i * 47) % 110, x = i * (800 / (n || 16)); return `<rect x="${x}" y="${y - h}" width="${800 / (n || 16) + 1}" height="${h}" fill="${col}"/>` + (win ? rep(4, (j) => (i * 3 + j * 5) % 4 ? `<rect x="${x + 9 + (j % 2) * 18}" y="${y - h + 12 + (j >> 1) * 22}" width="9" height="11" fill="${win}"/>` : '') : ''); });
  }
  const desk = (x) => `<rect x="${x}" y="292" width="190" height="12" fill="#8a4f24"/><path d="M${x + 12} 304h12v86h-12zM${x + 166} 304h12v86h-12z" fill="#693a18"/><rect x="${x + 48}" y="214" width="98" height="64" rx="5" fill="#17130a"/><rect x="${x + 54}" y="220" width="86" height="52" fill="#2b9aa0"/>${rep(9, (i) => `<rect x="${x + 60 + i * 9}" y="${246 - (i * 13) % 20}" width="5" height="${(i * 13) % 20 * 2 + 4}" fill="#ffd21f"/>`)}<path d="M${x + 90} 278h14v14h-14z" fill="#17130a"/><rect x="${x + 6}" y="236" width="32" height="56" fill="#3a3323"/><circle cx="${x + 22}" cy="270" r="11" fill="#8d8a80"/><circle cx="${x + 22}" cy="250" r="6" fill="#8d8a80"/>`;

  function home(t) {
    if (t === 0) return `<rect width="800" height="440" fill="#b9854f"/><path d="M0 0h800v52H0z" fill="#8f6236"/>
      <rect x="70" y="66" width="230" height="84" fill="#6d4a28"/><rect x="80" y="76" width="210" height="64" fill="#ffe08a"/><path d="M80 118h210v22H80z" fill="#6e7a72"/><path d="M118 118l6-30h12l4 30zM204 118l4-34h13l6 34z" fill="#3c4a52"/><path d="M114 118h30v8h-30zM200 118h32v8h-32z" fill="#17130a"/><path d="M133 76v64M186 76v64M238 76v64" stroke="#6d4a28" stroke-width="7"/>
      <path d="M80 150L10 390h320L290 150z" fill="#ffe08a" opacity=".22"/>
      <rect x="560" y="80" width="86" height="112" fill="#d9261f"/><circle cx="603" cy="126" r="26" fill="#ffd21f"/><path d="M572 166h62v7h-62z" fill="#fff"/><rect x="664" y="98" width="64" height="84" fill="#1746d1"/><path d="M676 160l20-44 20 44z" fill="#fff"/>
      <path d="M700 0v52M716 0v52" stroke="#6d4a28" stroke-width="9"/><rect y="388" width="800" height="52" fill="#7b4c25"/><path d="M0 388h800v7H0z" fill="#93602f"/>
      <path d="M40 368h210q14 0 14 22H26q0-22 14-22z" fill="#3b67c9"/><rect x="44" y="352" width="70" height="22" rx="9" fill="#fff"/>${desk(548)}<path d="M470 366h40l-5 24h-30z" fill="#d9261f"/>`;
    if (t === 1) return `<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e8502f"/><stop offset="1" stop-color="#ffc64a"/></linearGradient></defs><rect width="800" height="440" fill="url(#g1)"/><circle cx="210" cy="230" r="58" fill="#fff0b0"/>${skyline(330, '#b5452c', '#ffd98a')}${skyline(360, '#7d2f26', '', 11)}
      <rect y="350" width="800" height="90" fill="#3f8f63"/><path d="M0 334h800v18H0z" fill="#d8c9a4"/><path d="M590 350v-150h180v150z" fill="#e9dcc0"/><path d="M576 200h206v-14H576z" fill="#a33a25"/><rect x="616" y="240" width="54" height="110" fill="#1746d1"/><rect x="696" y="240" width="52" height="44" fill="#ffe08a"/>
      <path d="M40 180q180 34 520 0" fill="none" stroke="#17130a" stroke-width="3"/>${rep(5, (i) => `<path d="M${90 + i * 92} ${194 + (i % 3) * 3}h44v50h-44z" fill="${['#fff', '#d9261f', '#ffd21f', '#2b9aa0', '#fff'][i]}"/>`)}<path d="M80 392h210v10H80zM98 402h9v24h-9zM264 402h9v24h-9z" fill="#8a4f24"/>`;
    if (t === 2) return `<rect width="800" height="440" fill="#8c2f24"/>${rep(18, (i) => rep(5, (j) => `<rect x="${i * 48 + (j % 2) * 24 - 24}" y="${20 + j * 62}" width="42" height="56" fill="#7d271d"/>`))}
      <rect x="60" y="70" width="180" height="130" fill="#ffe08a"/><path d="M60 200h180l40 190H20z" fill="#ffe08a" opacity=".15"/><path d="M150 70v130M60 135h180" stroke="#3a1a12" stroke-width="7"/><rect y="388" width="800" height="52" fill="#4c1c14"/>
      <path d="M30 316q0-20 20-20h190q20 0 20 20v68H30z" fill="#e0a21b"/><path d="M44 340h202v44H44z" fill="#ffc83a"/>${desk(500)}${rep(3, (i) => `<circle cx="${560 + i * 74}" cy="110" r="29" fill="#17130a"/><circle cx="${560 + i * 74}" cy="110" r="10" fill="${['#ffd21f', '#fff', '#d9261f'][i]}"/>`)}<path d="M730 390V210h16v180z" fill="#17130a"/><path d="M712 214l26-36 26 36z" fill="#ffd21f"/>`;
    return `<defs><linearGradient id="g3" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#153a7a"/><stop offset="1" stop-color="#3f8fc4"/></linearGradient></defs><rect width="800" height="440" fill="url(#g3)"/><circle cx="640" cy="78" r="30" fill="#fff6d0"/>${skyline(270, '#12305f', '#ffd98a', 20)}
      <rect y="270" width="800" height="76" fill="#1d5c94"/>${rep(12, (i) => `<rect x="${i * 70 + 14}" y="${280 + (i * 17) % 50}" width="34" height="4" fill="#ffd98a" opacity=".7"/>`)}<path d="M0 262h800v9H0z" fill="#d8c9a4"/>${rep(6, (i) => `<path d="M${i * 150 + 10} 271h12v34h-12z" fill="#b3a27a"/>`)}
      <path d="M200 0v390M400 0v390M600 0v390" stroke="#17130a" stroke-width="6"/><rect y="382" width="800" height="58" fill="#e8dcc4"/><path d="M36 326q0-22 22-22h220q22 0 22 22v62H36z" fill="#fff"/><path d="M50 348h236v40H50z" fill="#efe6d2"/><path d="M560 386V270h170v116z" fill="#17130a"/>${rep(3, (i) => `<path d="M${586 + i * 48} 262h24v-26q-12-14-24 0zM${594 + i * 48} 262h8v8h-8z" fill="#ffb800"/>`)}`;
  }
  const BG = {
    stage: (s) => {
      const n = s.fans > 40000 ? 60 : s.fans > 4000 ? 42 : s.fans > 400 ? 22 : 8;
      return `<rect width="800" height="440" fill="#8f1712"/><path d="M400 -40L90 390h240zM400 -40l70 430h240z" fill="#ffd21f" opacity=".32"/><path d="M400 -60L250 400h300z" fill="#fff3b8" opacity=".5"/>
      <rect x="20" y="150" width="110" height="224" fill="#17130a"/><rect x="670" y="150" width="110" height="224" fill="#17130a"/>${rep(2, (i) => `<circle cx="75" cy="${206 + i * 104}" r="38" fill="#3a3323"/><circle cx="75" cy="${206 + i * 104}" r="15" fill="#8d8a80"/><circle cx="725" cy="${206 + i * 104}" r="38" fill="#3a3323"/><circle cx="725" cy="${206 + i * 104}" r="15" fill="#8d8a80"/>`)}
      ${rep(8, (i) => `<rect x="${60 + i * 92}" y="8" width="36" height="24" fill="#17130a"/><circle cx="${78 + i * 92}" cy="36" r="11" fill="#ffe88a"/>`)}<rect y="372" width="800" height="68" fill="#4c0d0a"/>
      <!--char-->${rep(n, (i) => { const x = n < 10 ? 60 + i * 100 : (i * 800 / n * 7) % 800, y = 424 + (i * 13) % 18; return `<path d="M${x - 20} 445q0-${450 - y + 8} 20-${450 - y + 8}t20 ${450 - y + 8}z" fill="#17130a"/><circle cx="${x}" cy="${y - 12}" r="12" fill="#17130a"/>${i % 3 ? `<path d="M${x + 13} 440l6-46" stroke="#17130a" stroke-width="8" stroke-linecap="round"/>` : ''}`; })}`;
    },
    street: () => `<rect width="800" height="440" fill="#f0592b"/>${skyline(300, '#c23f1d', '#ffd98a')}<rect y="190" width="800" height="196" fill="#2b9aa0"/><path d="M0 190h800v10H0z" fill="#1f757a"/>
      <path d="M50 340q-10-90 70-92 10-40 60-22 52-20 62 30 60 10 40 84z" fill="#ffd21f"/><path d="M84 322l14-54 22 40 24-44 14 50 28-46 12 54" fill="none" stroke="#17130a" stroke-width="11" stroke-linejoin="round"/>
      <path d="M560 330l24-96 34 70 34-74 30 100z" fill="#d9261f"/><circle cx="726" cy="270" r="36" fill="#fff"/><path d="M712 262h8v10h-8zM732 262h8v10h-8zM710 284q16 12 32 0" fill="#17130a"/>
      <rect y="384" width="800" height="56" fill="#4b4335"/><path d="M0 384h800v8H0z" fill="#d8c9a4"/><path d="M500 390V96h9v294z" fill="#17130a"/><path d="M480 96h60v14h-60z" fill="#17130a"/><circle cx="526" cy="114" r="12" fill="#fff0b0"/>
      <rect x="110" y="352" width="96" height="48" rx="6" fill="#17130a"/><circle cx="134" cy="376" r="16" fill="#8d8a80"/><circle cx="182" cy="376" r="16" fill="#8d8a80"/><path d="M126 352v-12h64v12" fill="none" stroke="#17130a" stroke-width="5"/>`,
    booth: () => `<rect width="800" height="440" fill="#1f5a5e"/>${rep(17, (i) => rep(6, (j) => `<path d="M${i * 50} ${j * 62 + 58}l25-46 25 46z" fill="${(i + j) % 2 ? '#174649' : '#256b70'}"/>`))}<rect x="540" y="80" width="220" height="150" fill="#17130a"/><rect x="552" y="92" width="196" height="126" fill="#ffe08a"/><path d="M590 218q0-64 34-64t34 64z" fill="#8a4f24"/><circle cx="624" cy="134" r="22" fill="#8a4f24"/>
      <rect x="70" y="90" width="150" height="54" fill="#d9261f"/><text x="145" y="128" text-anchor="middle" font-family="Black Han Sans" font-size="31" fill="#fff">녹음 중</text><rect y="384" width="800" height="56" fill="#8a4f24"/><path d="M0 384h800v7H0z" fill="#a76532"/>
      <path d="M250 390V150h7v240zM220 390h68v7h-68z" fill="#17130a"/><path d="M254 152l70-18v7l-70 18z" fill="#17130a"/><circle cx="334" cy="150" r="24" fill="#17130a" opacity=".55"/>`,
    store: () => `<rect width="800" height="440" fill="#fff3d0"/><rect width="800" height="56" fill="#1f7a4a"/><rect y="38" width="800" height="18" fill="#ef7b1c"/>${rep(3, (r) => `<rect x="20" y="${146 + r * 82}" width="250" height="10" fill="#b8a77e"/>${rep(9, (i) => `<rect x="${28 + i * 27}" y="${100 + r * 82}" width="21" height="46" rx="3" fill="${['#d9261f', '#1746d1', '#ffd21f', '#ef7bae', '#2b9aa0'][(i + r * 2) % 5]}"/>`)}`)}
      <rect x="560" y="90" width="210" height="296" fill="#c8e6e8"/><path d="M665 90v296" stroke="#5c5a52" stroke-width="6"/>${rep(3, (r) => rep(6, (i) => `<rect x="${574 + i * 33}" y="${120 + r * 86}" width="17" height="48" rx="6" fill="${['#1f7a4a', '#8a4f24', '#ef7b1c'][(i + r) % 3]}"/>`) + `<path d="M564 ${170 + r * 86}h202v6H564z" fill="#8d8a80"/>`)}<rect y="384" width="800" height="56" fill="#d8c9a4"/>
      <!--char--><rect x="270" y="330" width="260" height="110" fill="#ef7b1c"/><rect x="258" y="320" width="284" height="14" fill="#fff"/><rect x="450" y="276" width="62" height="44" fill="#3a3323"/><rect x="456" y="282" width="50" height="22" fill="#2b9aa0"/>`,
  };
  function scene(s) {
    const bg = s.place === 'home' || !BG[s.place] ? home(s.home) : BG[s.place](s);
    const ch = `<ellipse cx="402" cy="398" rx="66" ry="9" fill="#17130a" opacity=".3"/><g transform="translate(300 98)">${rapper(s.look, { sad: s.mental < 25 })}</g>`;
    return `<svg class="scene" viewBox="0 0 800 440" preserveAspectRatio="xMidYMax slice" role="img" aria-label="지금 장면">${bg.includes('<!--char-->') ? bg.replace('<!--char-->', ch) : bg + ch}</svg>`;
  }
  const bust = (look, o) => `<svg viewBox="20 0 160 190" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${rapper(look, Object.assign({ still: 1 }, o))}</svg>`;
  window.RapArt = { HATS, TOPS, scene, bust };
})();
