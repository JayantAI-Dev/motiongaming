// All sound is made in code: rain, wind over the wings, thunder, a generative soundtrack (music.js),
// lantern chimes in raag Bhupali, a paper crumple on hits and a warm whoosh in updrafts.
import { makeMusic } from './music.js';
let ctx = null, master, rainG, windG, windF, upG, noiseBuf, music = null, pendingTrack = 'monsoon';
let musicOn = localStorage.getItem('mg-music') !== '0';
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
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2;
    master.connect(lim); lim.connect(ctx.destination);
    noiseBuf = noise(3);
    // rain: a bright hiss plus a low patter
    rainG = ctx.createGain(); rainG.gain.value = 0.0; rainG.connect(master);
    const hiss = ctx.createBiquadFilter(); hiss.type = 'bandpass'; hiss.frequency.value = 3200; hiss.Q.value = 0.5;
    const hissG = ctx.createGain(); hissG.gain.value = 0.035;
    loopNoise().connect(hiss); hiss.connect(hissG); hissG.connect(rainG);
    const pat = ctx.createBiquadFilter(); pat.type = 'bandpass'; pat.frequency.value = 600; pat.Q.value = 0.6;
    const patG = ctx.createGain(); patG.gain.value = 0.3;
    pat.frequency.value = 420;
    loopNoise().connect(pat); pat.connect(patG); patG.connect(rainG);
    // wind over the wings rises with speed
    windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.Q.value = 1.4; windF.frequency.value = 400;
    windG = ctx.createGain(); windG.gain.value = 0;
    loopNoise().connect(windF); windF.connect(windG); windG.connect(master);
    // updraft whoosh
    const uf = ctx.createBiquadFilter(); uf.type = 'lowpass'; uf.frequency.value = 500;
    upG = ctx.createGain(); upG.gain.value = 0;
    loopNoise().connect(uf); uf.connect(upG); upG.connect(master);
    music = makeMusic(ctx, master);
    music.play(pendingTrack); music.setOn(musicOn);
  },
  setMuted(m) { muted = m; localStorage.setItem('mg-mute', m ? '1' : '0'); if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.1) },
  isMuted() { return muted },
  pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume() },
  // per-frame mix
  music(name) { if (name === pendingTrack && music) return; pendingTrack = name; if (music) music.play(name) },
  setMusic(on) { musicOn = on; localStorage.setItem('mg-music', on ? '1' : '0'); if (music) music.setOn(on) },
  isMusic() { return musicOn },
  firework(dist = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + dist * 0.5;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2500 / dist, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.8);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35 / dist, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 1.2);
    for (let i = 0; i < 6; i++) { // crackle
      const st = t + 0.25 + Math.random() * 0.6, c = ctx.createBufferSource(); c.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
      const cg = ctx.createGain(); cg.gain.setValueAtTime(0.08 / dist, st); cg.gain.exponentialRampToValueAtTime(0.001, st + 0.04);
      c.connect(hp); hp.connect(cg); cg.connect(master); c.start(st, Math.random() * 2); c.stop(st + 0.05);
    }
  },
  mix({ speed = 0, rain = 1, updraft = 0, playing = false }) {
    if (!ctx) return;
    const t = ctx.currentTime;
    rainG.gain.setTargetAtTime(rain * 0.28, t, 0.3);
    windG.gain.setTargetAtTime(playing ? 0.015 + Math.min(1, speed / 45) * 0.07 : 0.01, t, 0.15);
    windF.frequency.setTargetAtTime(180 + speed * 8, t, 0.15);
    upG.gain.setTargetAtTime(updraft * 0.22, t, 0.1);
  },
  chime(combo = 0) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const k = (chimeI++ % 5) + Math.min(6, Math.floor(combo / 4));
    const f = music ? Math.min(2200, music.chimeFreq(k)) : 523.25 * Math.pow(2, BHUPALI[Math.min(9, k)] / 12);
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
