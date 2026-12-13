// Sound, all synthesised: a low gym beat, plates clanking, the rep tick, the rest bell, treadmill hum.
let ctx = null, master = null, musicG = null, musicOn = localStorage.getItem('it-music') !== '0', beatT = 0, hum = null;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return }
  master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  musicG = ctx.createGain(); musicG.gain.value = musicOn ? 0.16 : 0; musicG.connect(master);
  beatT = ctx.currentTime + 0.1;
  setInterval(schedule, 60);
}
const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b };
let nb = null;
function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d) }
function tone(f, t, d, type = 'sine', peak = 0.2, dest = master, f2) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  env(g, t, 0.005, d, peak); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.05);
}
function noise(t, d, peak, fq = 2000, q = 1, dest = master, type = 'bandpass') {
  nb = nb || noiseBuf(); const s = ctx.createBufferSource(); s.buffer = nb; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = fq; f.Q.value = q;
  const g = ctx.createGain(); env(g, t, 0.002, d, peak); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + d + 0.05);
}
// 4-on-the-floor at 100 bpm, minor bass line: background music like a gym speaker in the next room
const BASS = [41.2, 41.2, 49, 36.7];
let bar = 0, stepN = 0;
function schedule() {
  if (!ctx || !musicOn) return;
  const spb = 60 / 100 / 2;
  while (beatT < ctx.currentTime + 0.25) {
    const t = beatT, s = stepN % 8;
    if (s % 2 === 0) { tone(110, t, 0.18, 'sine', 0.5, musicG, 40) }
    if (s % 2 === 1) noise(t, 0.05, 0.12, 8000, 0.7, musicG, 'highpass');
    if (s === 2 || s === 6) noise(t, 0.14, 0.18, 1800, 0.8, musicG);
    const b = BASS[bar % 4]; tone(b * 2, t, spb * 0.9, 'sawtooth', 0.05, musicG);
    if (s === 0 && bar % 2 === 0) { for (const m of [4, 4.76, 6]) tone(b * m, t, spb * 7, 'triangle', 0.018, musicG) }
    beatT += spb; stepN++; if (stepN % 8 === 0) bar++;
  }
}
export function setMusic(on) { musicOn = on; localStorage.setItem('it-music', on ? '1' : '0'); if (musicG) musicG.gain.value = on ? 0.16 : 0; if (on && ctx) beatT = ctx.currentTime + 0.05 }
export const musicIsOn = () => musicOn;
export const sfx = {
  clank(k = 1) { if (!ctx) return; const t = ctx.currentTime; noise(t, 0.25 * k, 0.35 * k, 900, 2); tone(220, t, 0.3, 'triangle', 0.08 * k, master, 180); tone(611, t, 0.4, 'sine', 0.05 * k) },
  rep(good) { if (!ctx) return; const t = ctx.currentTime; tone(good ? 880 : 520, t, 0.09, 'sine', 0.12); if (good) tone(1320, t + 0.06, 0.1, 'sine', 0.08) },
  half() { if (!ctx) return; tone(300, ctx.currentTime, 0.15, 'square', 0.05) },
  fail() { if (!ctx) return; const t = ctx.currentTime; tone(200, t, 0.4, 'sawtooth', 0.08, master, 90); noise(t + 0.25, 0.3, 0.3, 700, 1.5) },
  bell() { if (!ctx) return; const t = ctx.currentTime; for (const [f, d] of [[988, 0], [1319, 0.12]]) tone(f, t + d, 0.5, 'sine', 0.14) },
  tick() { if (!ctx) return; tone(1500, ctx.currentTime, 0.03, 'square', 0.03) },
  step() { if (!ctx) return; noise(ctx.currentTime, 0.05, 0.08, 300, 1) },
  win() { if (!ctx) return; const t = ctx.currentTime; [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.11, 0.5, 'triangle', 0.12)) },
  cheer() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 14; i++) noise(t + Math.random() * 0.9, 0.5 + Math.random() * 0.6, 0.05, 900 + Math.random() * 1600, 0.6) },
  click() { if (!ctx) return; tone(700, ctx.currentTime, 0.03, 'sine', 0.06) },
};
export function treadHum(kmh) {
  if (!ctx) return;
  if (!hum) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 50; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(master); o.start(); hum = { o, g } }
  hum.o.frequency.setTargetAtTime(40 + kmh * 6, ctx.currentTime, 0.2); hum.g.gain.setTargetAtTime(kmh > 0 ? 0.04 : 0, ctx.currentTime, 0.2);
}
