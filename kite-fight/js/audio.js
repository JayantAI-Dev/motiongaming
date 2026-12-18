// Sound made of tones only (nothing hissy): a light festival tune with a soft dhol thump and a
// plucked melody, the twang of strings catching, ticks while you pull, a bright cheer for a cut.
let ctx = null, master = null, musicG = null, sfxG = null, on = localStorage.getItem('kf-mute') !== '1', playing = false;
const R = 220; // A3
const SC = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2, 9 / 4, 5 / 2, 8 / 3, 3];

function ensure() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return false }
  master = ctx.createGain(); master.gain.value = on ? 0.85 : 0; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(master);
  musicG = ctx.createGain(); musicG.gain.value = 0.22; musicG.connect(comp);
  sfxG = ctx.createGain(); sfxG.gain.value = 0.55; sfxG.connect(comp);
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.27; const fb = ctx.createGain(); fb.gain.value = 0.25; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  musicG.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(comp);
  return true;
}
function tone(f, t, dur, vol, type = 'sine', dest = sfxG, attack = 0.005, f2 = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function pluck(f, t, vol, dur = 0.4) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.3, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(musicG); o.start(t); o.stop(t + dur + 0.05);
}
const note = i => R * SC[((i % 12) + 12) % 12] * Math.pow(2, Math.floor(i / 12));

// a gentle festive loop (Raag-ish major scale with the flat 7 avoided), dhol on 1 and the "and" of 3
const MEL = [7, -1, 9, 8, 7, -1, 5, 4, 5, -1, 7, 5, 4, 2, 4, -1, 7, -1, 9, 10, 11, 10, 9, 7, 8, 7, 5, 4, 2, -1, 0, -1];
const BASS = [0, 0, 3, 3, 4, 4, 0, 0];
let step = 0, nextT = 0, timer = null, mood = 'day';
function schedule() {
  if (!ctx || !playing) return;
  const s8 = 60 / 104 / 2;
  while (nextT < ctx.currentTime + 0.4) {
    const t = nextT, k = step % 32;
    if (k % 8 === 0) { tone(70, t, 0.32, 0.5, 'sine', musicG, 0.004, 42); tone(140, t, 0.08, 0.18, 'triangle', musicG) }
    if (k % 8 === 5) tone(95, t, 0.22, 0.32, 'sine', musicG, 0.004, 60);
    if (k % 4 === 2) tone(520, t, 0.05, 0.05, 'triangle', musicG);
    if (k % 4 === 0) { const b = BASS[Math.floor(step / 4) % 8]; tone(note(b) / 2, t, 0.5, 0.12, 'triangle', musicG, 0.02) }
    const m = MEL[k]; if (m >= 0 && mood !== 'quiet') pluck(note(m) * (mood === 'night' ? 1 : 2), t, 0.09, 0.45);
    nextT += s8; step++;
  }
}

export const audio = {
  get on() { return on },
  unlock() { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume() },
  toggle() { on = !on; localStorage.setItem('kf-mute', on ? '0' : '1'); if (master) master.gain.value = on ? 0.85 : 0; return on },
  music(play, m = 'day') {
    if (!ensure()) return; mood = m;
    if (play && !playing) { playing = true; nextT = ctx.currentTime + 0.1; timer = setInterval(schedule, 100) }
    if (!play && playing) { playing = false; clearInterval(timer) }
  },
  pech() { if (!ensure()) return; const t = ctx.currentTime; tone(330, t, 0.35, 0.35, 'triangle', sfxG, 0.003, 220); tone(660, t + 0.02, 0.25, 0.15, 'sine') },
  tick(q = 0.5) { if (!ensure()) return; const t = ctx.currentTime; tone(900 + q * 500, t, 0.05, 0.08 + q * 0.06, 'triangle') },
  burn() { if (!ensure()) return; const t = ctx.currentTime; tone(150, t, 0.5, 0.25, 'square', sfxG, 0.01, 110) },
  cut() { if (!ensure()) return; const t = ctx.currentTime; [0, 4, 7, 12].forEach((s, i) => tone(note(s + 7), t + i * 0.07, 0.6, 0.22, 'triangle')); tone(note(19), t + 0.3, 0.9, 0.16) },
  lost() { if (!ensure()) return; const t = ctx.currentTime; [7, 5, 2, 0].forEach((s, i) => tone(note(s), t + i * 0.12, 0.4, 0.2, 'triangle')) },
  loot() { if (!ensure()) return; const t = ctx.currentTime; tone(note(12), t, 0.25, 0.2); tone(note(16), t + 0.08, 0.35, 0.2) },
  warn() { if (!ensure()) return; const t = ctx.currentTime; tone(440, t, 0.15, 0.15, 'triangle'); tone(440, t + 0.2, 0.15, 0.15, 'triangle') },
  win() { if (!ensure()) return; const t = ctx.currentTime; [0, 4, 7, 11, 12, 16].forEach((s, i) => tone(note(s + 7), t + i * 0.1, 0.8, 0.18, 'triangle')) },
  click() { if (!ensure()) return; tone(700, ctx.currentTime, 0.05, 0.08, 'triangle') },
};
