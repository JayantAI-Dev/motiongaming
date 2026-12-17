// Music and sounds made of tones only (no noise, nothing hissy): a bouncy race tune, a soft
// electric-motor hum that rises with speed, and little chimes for batteries and boosts.
let ctx = null, master = null, musicG = null, sfxG = null, engG = null, timer = null, on = localStorage.getItem('tt-mute') !== '1';
const R = 196; // G3
const SC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3, 4]; // major pentatonic
let playing = false, intensity = 0.5, eng = null;

function ensure() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return false }
  master = ctx.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(master);
  musicG = ctx.createGain(); musicG.gain.value = 0.26; musicG.connect(comp);
  sfxG = ctx.createGain(); sfxG.gain.value = 0.5; sfxG.connect(comp);
  engG = ctx.createGain(); engG.gain.value = 0; engG.connect(comp);
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.3; const fb = ctx.createGain(); fb.gain.value = 0.22; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
  musicG.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(comp);
  return true;
}
function tone(f, t, dur, vol, type = 'sine', dest = sfxG, attack = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o;
}
function pluck(f, t, vol, dur = 0.35) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = 'square'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(musicG); o.start(t); o.stop(t + dur + 0.05);
}

// the tune: four chords, bass on the beat, plucked arpeggios, a whistle-like melody when racing hard
const CH = [[0, 2, 4], [3, 5, 7], [4, 6, 8], [2, 4, 6]];
const MEL = [7, 8, 7, 5, 4, 5, 7, -1, 8, 9, 8, 7, 5, 4, 2, -1];
let step = 0, nextT = 0;
function schedule() {
  if (!ctx || !playing) return;
  const s16 = 60 / 132 / 4;
  while (nextT < ctx.currentTime + 0.5) {
    const t = nextT, bar = Math.floor(step / 16) % 4, ch = CH[bar], k = step % 16;
    if (k % 4 === 0) tone(R * SC[ch[0]] / 2, t, 0.32, 0.16, 'triangle', musicG, 0.01);
    if (k % 4 === 2) tone(R * SC[ch[0]] / 2, t, 0.16, 0.08, 'triangle', musicG, 0.01);
    if (k % 2 === 0) pluck(R * SC[ch[(k / 2) % 3]] * 2, t, 0.035 + intensity * 0.02);
    if (k === 4 || k === 12) tone(R * 4, t, 0.05, 0.03, 'sine', musicG); // a soft tick
    if (intensity > 0.45 && k % 2 === 0) { const m = MEL[(k / 2 + bar * 8) % 16]; if (m >= 0) tone(R * SC[m] * 2, t, 0.3, 0.03 * intensity, 'sine', musicG, 0.02) }
    nextT += s16; step++;
  }
}

export const audio = {
  unlock() { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume() },
  start() { if (!ensure()) return; playing = true; nextT = Math.max(nextT, ctx.currentTime + 0.1); if (!timer) timer = setInterval(schedule, 120) },
  stop() { playing = false },
  setIntensity(v) { intensity = v },
  get muted() { return !on },
  toggle() { on = !on; localStorage.setItem('tt-mute', on ? '0' : '1'); if (master) master.gain.value = on ? 0.8 : 0; return on },
  // the motor: a soft hum that rises with speed (triangle + a quiet sine an octave up)
  engine(speed, boost, active) {
    if (!ctx) return;
    if (!eng) {
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = 'triangle'; o2.type = 'sine'; lp.type = 'lowpass'; lp.frequency.value = 700; g.gain.value = 0.5;
      o1.connect(lp); o2.connect(g); lp.connect(engG); g.connect(engG); o1.start(); o2.start(); eng = { o1, o2, lp };
    }
    const f = 70 + Math.abs(speed) * 15 + (boost ? 40 : 0), t = ctx.currentTime;
    eng.o1.frequency.setTargetAtTime(f, t, 0.05); eng.o2.frequency.setTargetAtTime(f * 2.01, t, 0.05); eng.lp.frequency.setTargetAtTime(500 + Math.abs(speed) * 60, t, 0.1);
    engG.gain.setTargetAtTime(active ? 0.05 + Math.min(1, Math.abs(speed) / 12) * 0.06 : 0, t, 0.1);
  },
  batt() { if (!ctx) return; const t = ctx.currentTime; tone(R * 4, t, 0.18, 0.08); tone(R * 5, t + 0.06, 0.25, 0.08); tone(R * 6, t + 0.12, 0.3, 0.06) },
  boost() { if (!ctx) return; const t = ctx.currentTime, o = tone(R * 1.5, t, 0.7, 0.12, 'triangle'); o.frequency.exponentialRampToValueAtTime(R * 6, t + 0.5); tone(R * 3, t, 0.5, 0.05, 'sine') },
  pad() { if (!ctx) return; const t = ctx.currentTime, o = tone(R * 2, t, 0.4, 0.08, 'sine'); o.frequency.exponentialRampToValueAtTime(R * 5, t + 0.3) },
  spark() { if (!ctx) return; const t = ctx.currentTime; tone(R * 6, t, 0.12, 0.04); tone(R * 8, t + 0.05, 0.12, 0.03) },
  hit(v) { if (!ctx) return; const t = ctx.currentTime, o = tone(110, t, 0.22, Math.min(0.2, 0.05 + v * 0.02), 'sine'); o.frequency.exponentialRampToValueAtTime(55, t + 0.18) },
  land() { if (!ctx) return; const t = ctx.currentTime, o = tone(90, t, 0.2, 0.12, 'sine'); o.frequency.exponentialRampToValueAtTime(50, t + 0.15) },
  beep(go) { if (!ctx) return; const t = ctx.currentTime; tone(go ? R * 5 : R * 3, t, go ? 0.6 : 0.25, 0.12, 'sine'); if (go) tone(R * 7.5, t, 0.6, 0.06, 'sine') },
  lap() { if (!ctx) return; const t = ctx.currentTime; [0, 2, 4].forEach((k, j) => tone(R * SC[k] * 4, t + j * 0.08, 0.3, 0.07)) },
  finish(place) {
    if (!ctx) return; const t = ctx.currentTime;
    const seq = place === 1 ? [0, 2, 4, 5, 7, 10] : place <= 3 ? [0, 2, 4, 7] : [4, 2, 0];
    seq.forEach((k, j) => { tone(R * SC[k] * 2, t + j * 0.12, 0.6, 0.09, 'triangle'); tone(R * SC[k] * 4, t + j * 0.12, 0.5, 0.04) });
  },
  click() { if (!ctx) return; tone(R * 4, ctx.currentTime, 0.1, 0.05) },
};
