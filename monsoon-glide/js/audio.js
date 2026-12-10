// All sound is made in code: rain, wind over the wings, thunder, a soft tanpura drone,
// lantern chimes in raag Bhupali, a paper crumple on hits and a warm whoosh in updrafts.
let ctx = null, master, rainG, windG, windF, droneG, upG, noiseBuf;
let muted = localStorage.getItem('mg-mute') === '1';
const BHUPALI = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]; // Sa Re Ga Pa Dha
let chimeI = 0;

function noise(len = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 3 }
  return b;
}
function loopNoise() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(); return s }

export const audio = {
  init() {
    if (ctx) { ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    noiseBuf = noise(3);
    // rain: a bright hiss plus a low patter
    rainG = ctx.createGain(); rainG.gain.value = 0.0; rainG.connect(master);
    const hiss = ctx.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = 2500;
    const hissG = ctx.createGain(); hissG.gain.value = 0.18;
    loopNoise().connect(hiss); hiss.connect(hissG); hissG.connect(rainG);
    const pat = ctx.createBiquadFilter(); pat.type = 'bandpass'; pat.frequency.value = 600; pat.Q.value = 0.6;
    const patG = ctx.createGain(); patG.gain.value = 0.35;
    loopNoise().connect(pat); pat.connect(patG); patG.connect(rainG);
    // wind over the wings rises with speed
    windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.Q.value = 1.4; windF.frequency.value = 400;
    windG = ctx.createGain(); windG.gain.value = 0;
    loopNoise().connect(windF); windF.connect(windG); windG.connect(master);
    // updraft whoosh
    const uf = ctx.createBiquadFilter(); uf.type = 'lowpass'; uf.frequency.value = 500;
    upG = ctx.createGain(); upG.gain.value = 0;
    loopNoise().connect(uf); uf.connect(upG); upG.connect(master);
    // tanpura-like drone: Pa Sa Sa Sa(low), plucked in a slow cycle
    droneG = ctx.createGain(); droneG.gain.value = 0.0; droneG.connect(master);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(droneG);
    const base = 130.81; // C3 as Sa
    const notes = [base * 1.5 / 2 * 2 / 2, base, base, base / 2];
    let n = 0;
    const pluck = () => {
      if (!ctx) return;
      const f = notes[n++ % 4], t = ctx.currentTime;
      for (const [mul, amp] of [[1, 1], [2, 0.5], [3, 0.3], [4, 0.18], [5.01, 0.12]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * mul * (1 + (Math.random() - 0.5) * 0.002);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * amp, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0008, t + 3.4);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + 3.5);
      }
    };
    setInterval(pluck, 950);
  },
  setMuted(m) { muted = m; localStorage.setItem('mg-mute', m ? '1' : '0'); if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.1) },
  isMuted() { return muted },
  pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume() },
  // per-frame mix
  mix({ speed = 0, rain = 1, updraft = 0, playing = false }) {
    if (!ctx) return;
    const t = ctx.currentTime;
    rainG.gain.setTargetAtTime(0.25 + rain * 0.4, t, 0.3);
    windG.gain.setTargetAtTime(playing ? 0.05 + Math.min(1, speed / 45) * 0.22 : 0.03, t, 0.15);
    windF.frequency.setTargetAtTime(250 + speed * 18, t, 0.15);
    upG.gain.setTargetAtTime(updraft * 0.5, t, 0.1);
    droneG.gain.setTargetAtTime(0.9, t, 1.5);
  },
  chime(combo = 0) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const step = BHUPALI[Math.min(BHUPALI.length - 1, (chimeI++ % 5) + Math.min(5, Math.floor(combo / 4)))];
    const f = 523.25 * Math.pow(2, step / 12);
    for (const [mul, a] of [[1, 0.2], [2.76, 0.06], [5.4, 0.03]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.2);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.3);
    }
  },
  thunder(dist = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + dist * 0.8;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900 / dist, t); f.frequency.exponentialRampToValueAtTime(60, t + 3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1 / dist, t + 0.05);
    g.gain.setValueAtTime(0.7 / dist, t + 0.3); g.gain.linearRampToValueAtTime(0.9 / dist, t + 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 3.3);
  },
  crumple() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 9; i++) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 3500; f.Q.value = 2;
      const g = ctx.createGain(); const st = t + i * 0.025 + Math.random() * 0.02;
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.5, st + 0.004); g.gain.exponentialRampToValueAtTime(0.001, st + 0.08);
      s.connect(f); f.connect(g); g.connect(master); s.start(st, Math.random() * 2); s.stop(st + 0.1);
    }
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.3);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.4);
  },
  swish() {
    if (!ctx) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.35);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 0.45);
  },
  page() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 4, 7, 12].forEach((st, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 659.25 * Math.pow(2, st / 12);
      g.gain.setValueAtTime(0, t + i * 0.07); g.gain.linearRampToValueAtTime(0.15, t + i * 0.07 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.9);
      o.connect(g); g.connect(master); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 1);
    });
  },
};
