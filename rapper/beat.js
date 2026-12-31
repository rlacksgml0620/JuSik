// 비트 미리 듣기: 16칸 드럼 패턴을 WebAudio로 합성
(function () {
  'use strict';
  const P = {
    boombap: { bpm: 90, k: 'x..x......x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: [45, 0, 0, 45, 0, 0, 0, 0, 0, 0, 48, 0, 0, 0, 43, 0], m: [69, 0, 0, 72, 0, 0, 0, 0, 67, 0, 0, 0, 64, 0, 0, 0] },
    trap: { bpm: 140, k: 'x......x..x.....', s: '........x.......', h: 'x.x.xxx.x.x.xxxx', b: [36, 0, 0, 0, 0, 0, 0, 36, 0, 0, 39, 0, 0, 0, 0, 0], m: [72, 0, 0, 75, 0, 0, 74, 0, 0, 0, 72, 0, 67, 0, 0, 0] },
    drill: { bpm: 142, k: 'x.....x...x.....', s: '......x.......x.', h: 'x..x..x.x..x..x.', b: [37, 0, 0, 0, 0, 0, 40, 0, 0, 0, 35, 0, 0, 33, 0, 0], m: [73, 0, 0, 0, 76, 0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0] },
    singing: { bpm: 100, k: 'x.....x.x.......', s: '....x.......x...', h: '..x...x...x...x.', b: [41, 0, 0, 0, 0, 0, 0, 0, 45, 0, 0, 0, 0, 0, 0, 0], m: [65, 0, 69, 0, 72, 0, 76, 0, 74, 0, 72, 0, 69, 0, 67, 0] },
    club: { bpm: 136, k: 'x...x...x..x..x.', s: '....x.......x...', h: '..x...x...x...x.', b: [33, 0, 0, 33, 0, 0, 0, 0, 36, 0, 0, 38, 0, 0, 0, 0], m: [69, 0, 0, 69, 0, 0, 72, 0, 0, 0, 76, 0, 0, 74, 0, 0] },
  };
  let ac, out, noise, timer, on = null;
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function tone(t, f, f2, len, vol, type) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len * 0.5);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function hit(t, freq, len, vol) {
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise; f.type = 'highpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + len);
  }
  function stop() { clearInterval(timer); if (out) { out.gain.setTargetAtTime(0, ac.currentTime, 0.03); out = null; } on = null; }
  function play(id, key, done) {
    stop();
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      Promise.resolve(ac.resume()).catch(() => {});
      if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
    } catch (e) { return false; }
    const p = P[id], st = 60 / p.bpm / 4; let i = 0, at = ac.currentTime + 0.08;
    on = key;
    timer = setInterval(() => {
      while (at < ac.currentTime + 0.2) {
        const n = i % 16;
        if (i >= 64) { if (at < ac.currentTime) { stop(); done(); } return; } // 네 마디
        if (p.k[n] === 'x') tone(at, 150, 42, 0.28, 0.9, 'sine');
        if (p.s[n] === 'x') { hit(at, 1400, 0.17, 0.5); tone(at, 210, 120, 0.1, 0.3, 'triangle'); }
        if (p.h[n] === 'x') hit(at, 7500, 0.045, 0.17);
        if (p.b[n]) tone(at, hz(p.b[n]), 0, 0.45, 0.42, 'triangle');
        if (p.m[n]) tone(at, hz(p.m[n]), 0, 0.5, 0.11, id === 'club' ? 'square' : 'triangle');
        i++; at += st;
      }
    }, 40);
    return true;
  }
  window.RapBeat = { play, stop, get on() { return on; } };
})();
