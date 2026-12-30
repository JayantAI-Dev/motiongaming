// Sound made in code: a calm night groove (warm pad, soft bass, brushed drums, a santoor-like
// melody that never repeats exactly, all in a little reverb),
// a quick swish for the knife, a juicy plop for each cut, a bell for a full glass, a buzz for
// bugs, a fiery whoosh for the mirchi blade, a frosty chime and the zapper's crackle.
let ctx = null, master = null, musicG = null, sfxG = null, revG = null, echoG = null, noise = null, on = localStorage.getItem('mj-mute') !== '1', playing = false;
const R = 196; // G3
const SC = [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5, 2]; // a folk minor-ish scale

function ensure() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return false }
  master = ctx.createGain(); master.gain.value = on ? 0.85 : 0; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(master);
  musicG = ctx.createGain(); musicG.gain.value = 0.24; musicG.connect(comp);
  sfxG = ctx.createGain(); sfxG.gain.value = 0.55; sfxG.connect(comp);
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.21; const fb = ctx.createGain(); fb.gain.value = 0.22; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
  musicG.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(comp);
  // music bus: gentle lowpass + a soft room reverb
  musicG.disconnect(); dl.disconnect(); fb.gain.value = 0.18; dl.delayTime.value = 60 / 88 * 0.75;
  const mlp = ctx.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 5200; musicG.connect(mlp); mlp.connect(comp);
  const rev = ctx.createConvolver(), len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) }
  rev.buffer = ir; revG = ctx.createGain(); revG.gain.value = 0.35; revG.connect(rev); rev.connect(comp);
  echoG = ctx.createGain(); echoG.gain.value = 0.22; echoG.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(revG); lp.connect(comp);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return true;
}
function tone(f, t, dur, vol, type = 'sine', dest = sfxG, attack = 0.005, f2 = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function pluck(f, t, vol, dur = 0.35) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(musicG); o.start(t); o.stop(t + dur + 0.05);
}
const note = i => R * SC[((i % 7) + 7) % 7] * Math.pow(2, Math.floor(i / 7));

// ---------- the music ----------
const BPM = 88, S16 = 60 / BPM / 4;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// D major, four bars: Dmaj9, Bm7, Gmaj7, A(sus)
const CHORDS = [
  { root: 38, pad: [57, 61, 64, 66], tones: [62, 66, 69, 73, 74, 76] },
  { root: 35, pad: [54, 57, 62, 64], tones: [62, 66, 69, 71, 74, 78] },
  { root: 31, pad: [55, 59, 62, 66], tones: [62, 66, 67, 71, 74, 79] },
  { root: 33, pad: [57, 61, 62, 64], tones: [64, 69, 71, 73, 76, 81] },
];
const PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83];
function voice(f, t, dur, vol, type, dest, attack, cutoff, rev = 0.5) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cutoff;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.setTargetAtTime(0, t + Math.max(attack, dur * 0.6), dur * 0.3);
  o.connect(lp); lp.connect(g); g.connect(dest); if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r); r.connect(revG) }
  o.start(t); o.stop(t + dur * 1.8 + 0.1); return o;
}
function pad(m, t, dur) { [-6, 6].forEach(c => { const o = voice(hz(m), t, dur, 0.022, 'triangle', musicG, 0.9, 1300, 0.9); o.detune.value = c }) }
function bell(m, t, vol) {
  // santoor-like: a bright sine, a quiet octave, a fast decay, a little echo
  [[1, 1], [2, 0.25], [3.01, 0.08]].forEach(([k, a]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz(m) * k;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1 / k);
    o.connect(g); g.connect(musicG); const r = ctx.createGain(); r.gain.value = 0.6; g.connect(r); r.connect(revG); g.connect(echoG); o.start(t); o.stop(t + 1.2);
  });
}
function hit(t, vol, type, f, q, dur) {
  const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise;
  bp.type = type; bp.frequency.value = f; bp.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(bp); bp.connect(g); g.connect(musicG); const r = ctx.createGain(); r.gain.value = 0.25; g.connect(r); r.connect(revG); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
}
function kick(t, vol) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.connect(g); g.connect(musicG); o.start(t); o.stop(t + 0.35) }
// a melody phrase for one bar: chord tones on strong beats, pentatonic steps between, rests
let lastNote = 69;
function phrase(ch, answer) {
  const out = new Array(16).fill(0), dens = answer ? 0.32 : 0.45;
  for (let i = 0; i < 16; i += 2) {
    if (i && Math.random() > dens + (i % 8 === 0 ? 0.3 : 0)) continue;
    let m;
    if (i % 8 === 0) m = ch.tones.reduce((a, b) => Math.abs(b - lastNote) < Math.abs(a - lastNote) ? b : a);
    else { const j = PENTA.indexOf(PENTA.reduce((a, b) => Math.abs(b - lastNote) < Math.abs(a - lastNote) ? b : a)); m = PENTA[Math.max(0, Math.min(PENTA.length - 1, j + [-2, -1, -1, 1, 1, 2][(Math.random() * 6) | 0]))] }
    out[i] = m; lastNote = m;
    if (Math.random() < 0.18 && i < 14) { out[i + 1] = PENTA[Math.min(PENTA.length - 1, PENTA.indexOf(m) + 1)] || 0 }
  }
  if (answer) out[14] = 0;
  return out;
}
let step = 0, nextT = 0, timer = null, mood = 'day', bar = [];
function schedule() {
  if (!ctx || !playing) return;
  while (nextT < ctx.currentTime + 0.3) {
    const t = nextT, k = step % 16, b = Math.floor(step / 16), ch = CHORDS[b % 4], quiet = mood === 'quiet';
    const sw = k % 2 ? S16 * 0.18 : 0; // a little swing
    if (k === 0) { bar = phrase(ch, b % 2 === 1); ch.pad.forEach(m => pad(m, t, S16 * 16)); voice(hz(ch.root), t, S16 * 7, quiet ? 0.1 : 0.16, 'sine', musicG, 0.02, 400, 0) }
    if (k === 10 && !quiet) voice(hz(ch.root + (b % 2 ? 7 : 12)), t + sw, S16 * 4, 0.1, 'sine', musicG, 0.02, 500, 0);
    if (!quiet) {
      if (k === 0 || k === 8 || (k === 11 && b % 2)) kick(t + (k === 11 ? sw : 0), 0.32);
      if (k === 4 || k === 12) hit(t, 0.12, 'bandpass', 1800, 0.8, 0.12);
      if (k % 2 === 0 || Math.random() < 0.25) hit(t + sw, k % 4 === 2 ? 0.035 : 0.02, 'highpass', 7500, 0.7, 0.05);
    }
    if (bar[k] && (!quiet || b % 2 === 0)) bell(bar[k], t + sw, quiet ? 0.05 : 0.075);
    nextT += S16; step++;
  }
}

let lastSwish = 0;
export const audio = {
  get on() { return on },
  unlock() { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume() },
  toggle() { on = !on; localStorage.setItem('mj-mute', on ? '0' : '1'); if (master) master.gain.value = on ? 0.85 : 0; return on },
  music(play, m = 'day') {
    if (!ensure()) return; mood = m;
    if (play && !playing) { playing = true; nextT = ctx.currentTime + 0.1; timer = setInterval(schedule, 100) }
    if (!play && playing) { playing = false; clearInterval(timer) }
  },
  swish(v = 1) { if (!ensure()) return; const n = ctx.currentTime; if (n - lastSwish < 0.12) return; lastSwish = n; tone(1400, n, 0.12, 0.05 * v, 'sine', sfxG, 0.01, 300); tone(2100, n, 0.08, 0.03 * v, 'triangle', sfxG, 0.01, 700) },
  slice(k = 0) { if (!ensure()) return; const t = ctx.currentTime; tone(520 + k * 60, t, 0.09, 0.22, 'triangle', sfxG, 0.002, 240); tone(150, t, 0.16, 0.3, 'sine', sfxG, 0.003, 70); tone(900 + k * 90, t + 0.03, 0.12, 0.08, 'sine', sfxG, 0.003, 1500) },
  crack() { if (!ensure()) return; const t = ctx.currentTime; tone(220, t, 0.08, 0.3, 'square', sfxG, 0.001, 120); tone(1600, t, 0.04, 0.08, 'triangle') },
  combo(n) { if (!ensure()) return; const t = ctx.currentTime; for (let i = 0; i < Math.min(n, 7); i++) tone(note(7 + i), t + i * 0.055, 0.3, 0.16, 'triangle') },
  fill() { if (!ensure()) return; const t = ctx.currentTime; tone(700, t, 0.08, 0.07, 'sine', sfxG, 0.002, 1100) },
  served() { if (!ensure()) return; const t = ctx.currentTime; tone(1318, t, 1.0, 0.18, 'sine'); tone(1975, t, 0.8, 0.08, 'sine'); tone(note(11), t + 0.1, 0.25, 0.14, 'triangle'); tone(note(14), t + 0.2, 0.4, 0.14, 'triangle') },
  drop() { if (!ensure()) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) tone(i % 2 ? 900 : 1250, t + i * 0.06, 0.06, 0.1, 'square', sfxG, 0.002) },
  hive() { if (!ensure()) return; const t = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 180; l.frequency.value = 24; lg.gain.value = 30; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.14, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4); o.connect(g); g.connect(sfxG); o.start(t); l.start(t); o.stop(t + 1.5); l.stop(t + 1.5) },
  fire() { if (!ensure()) return; const t = ctx.currentTime; tone(200, t, 0.5, 0.2, 'sawtooth', sfxG, 0.02, 900); tone(note(14), t + 0.25, 0.4, 0.12, 'triangle') },
  shoo() { if (!ensure()) return; const t = ctx.currentTime; tone(900, t, 0.25, 0.15, 'sine', sfxG, 0.01, 2200); tone(1500, t + 0.05, 0.12, 0.1, 'square', sfxG, 0.002, 700) },
  seed() { if (!ensure()) return; const t = ctx.currentTime; tone(1800 + Math.random() * 600, t, 0.06, 0.06, 'sine') },
  bossHit() { if (!ensure()) return; const t = ctx.currentTime; tone(120, t, 0.4, 0.35, 'sine', sfxG, 0.002, 60); [0, 2, 4].forEach((s, i) => tone(note(s + 7), t + i * 0.06, 0.3, 0.15, 'triangle')) },
  warn() { if (!ensure()) return; const t = ctx.currentTime; tone(440, t, 0.15, 0.15, 'triangle'); tone(440, t + 0.2, 0.15, 0.15, 'triangle') },
  win() { if (!ensure()) return; const t = ctx.currentTime; [0, 2, 4, 7, 9, 11, 14].forEach((s, i) => tone(note(s + 7), t + i * 0.09, 0.8, 0.16, 'triangle')) },
  lose() { if (!ensure()) return; const t = ctx.currentTime; [4, 2, 1, 0].forEach((s, i) => tone(note(s + 7), t + i * 0.14, 0.45, 0.18, 'triangle')) },
  frost() { if (!ensure()) return; const t = ctx.currentTime; [14, 16, 18, 21].forEach((s, i) => tone(note(s), t + i * 0.05, 0.6, 0.1, 'sine')) },
  zap() { if (!ensure()) return; const t = ctx.currentTime; for (let i = 0; i < 5; i++) tone(2400 + Math.random() * 1600, t + i * 0.025, 0.04, 0.07, 'square', sfxG, 0.001, 300); tone(90, t, 0.2, 0.25, 'sawtooth', sfxG, 0.002, 40) },
  click() { if (!ensure()) return; tone(700, ctx.currentTime, 0.05, 0.08, 'triangle') },
};
