// Sounds, all made in the browser: engines (cycle ticks, scooty hum, bike thump, EV whine), horns,
// the cycle bell, pickup and delivery chimes, bumps, a cow, a train horn, and soft rain.
let ctx = null, master = null, sfx = null, engG = null, rainG = null, eng = null, on = localStorage.getItem('jd-mute') !== '1';

function ensure() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return false }
  master = ctx.createGain(); master.gain.value = on ? 0.85 : 0; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(master);
  sfx = ctx.createGain(); sfx.gain.value = 0.55; sfx.connect(comp);
  engG = ctx.createGain(); engG.gain.value = 0; engG.connect(comp);
  rainG = ctx.createGain(); rainG.gain.value = 0; rainG.connect(comp);
  return true;
}
function tone(f, t, dur, vol, type = 'sine', dest = sfx, attack = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o;
}
let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0;
  for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5 }
  return noiseBuf;
}
let rainSrc = null;

export const audio = {
  unlock() { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume() },
  get muted() { return !on },
  toggle() { on = !on; localStorage.setItem('jd-mute', on ? '0' : '1'); if (master) master.gain.value = on ? 0.85 : 0; return on },
  // engine: kind decides the voice
  engine(kind, speed, throttle, active) {
    if (!ctx) return;
    if (!eng || eng.kind !== kind) {
      if (eng) { try { eng.o1.stop(); eng.o2.stop(); eng.lfo.stop() } catch (e) {} }
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), lfoG = ctx.createGain();
      o1.type = kind === 'bike' || kind === 'sports' || kind === 'tempo' ? 'sawtooth' : kind === 'ev' ? 'sine' : 'triangle'; o2.type = 'sine';
      lp.type = 'lowpass'; lp.frequency.value = 600; g.gain.value = 0.5;
      // the putt-putt: amplitude wobble at the firing rate
      lfo.frequency.value = 20; lfoG.gain.value = kind === 'ev' || kind === 'cycle' ? 0 : 0.45; am.gain.value = 0.55;
      lfo.connect(lfoG); lfoG.connect(am.gain);
      o1.connect(lp); lp.connect(am); o2.connect(g); g.connect(am); am.connect(engG);
      o1.start(); o2.start(); lfo.start(); eng = { kind, o1, o2, lp, lfo };
    }
    const t = ctx.currentTime, s = Math.abs(speed);
    let f, vol;
    if (kind === 'cycle') { f = 0; vol = 0 }
    else if (kind === 'ev') { f = 180 + s * 38; vol = 0.025 + throttle * 0.02 }
    else if (kind === 'scooty') { f = 62 + s * 6.5 + throttle * 14; vol = 0.05 + throttle * 0.035 }
    else if (kind === 'tempo') { f = 48 + s * 6 + throttle * 10; vol = 0.06 + throttle * 0.04 }
    else { f = 46 + s * 5.2 + throttle * 18; vol = 0.055 + throttle * 0.045 }
    eng.o1.frequency.setTargetAtTime(f, t, 0.06); eng.o2.frequency.setTargetAtTime(f * 2.01, t, 0.06);
    eng.lfo.frequency.setTargetAtTime(Math.max(8, f / 3), t, 0.06);
    eng.lp.frequency.setTargetAtTime(kind === 'ev' ? 2400 : 380 + s * 40 + throttle * 300, t, 0.1);
    engG.gain.setTargetAtTime(active ? vol : 0, t, 0.12);
  },
  // the cycle's freewheel: little ticks when coasting
  tick() { if (!ctx) return; tone(3200, ctx.currentTime, 0.02, 0.012, 'square') },
  horn(kind) {
    if (!ctx) return; const t = ctx.currentTime;
    if (kind === 'cycle') { tone(2100, t, 0.5, 0.08); tone(2630, t, 0.45, 0.05); tone(2100, t + 0.16, 0.5, 0.08); return }
    const a = kind === 'bike' || kind === 'sports' ? 330 : 420;
    for (const f of [a, a * 1.26]) { const o = tone(f, t, 0.42, 0.06, 'square', sfx, 0.01) }
  },
  honk(far = 0.5) { if (!ctx) return; const t = ctx.currentTime, v = 0.04 * (1 - far); for (const f of [370, 466]) tone(f, t, 0.3, v, 'square') },
  pick() { if (!ctx) return; const t = ctx.currentTime; tone(880, t, 0.16, 0.08); tone(1320, t + 0.07, 0.25, 0.08) },
  drop(stars = 3) {
    if (!ctx) return; const t = ctx.currentTime;
    [523, 659, 784, 1047].slice(0, 2 + Math.min(2, stars)).forEach((f, i) => { tone(f, t + i * 0.08, 0.4, 0.08, 'triangle'); tone(f * 2, t + i * 0.08, 0.25, 0.03) });
    tone(2400, t + 0.34, 0.25, 0.04); tone(3000, t + 0.4, 0.3, 0.04); // the coin
  },
  bump(v) { if (!ctx) return; const t = ctx.currentTime, o = tone(120, t, 0.25, Math.min(0.25, 0.05 + v * 0.025)); o.frequency.exponentialRampToValueAtTime(50, t + 0.2) },
  moo() { if (!ctx) return; const t = ctx.currentTime, o = tone(150, t, 1.0, 0.09, 'sawtooth', sfx, 0.15); o.frequency.linearRampToValueAtTime(120, t + 0.9) },
  cup() { if (!ctx) return; const t = ctx.currentTime;[784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.06, 0.35, 0.07)) },
  trainHorn(vol = 0.5) { if (!ctx) return; const t = ctx.currentTime; for (const f of [233, 294, 349]) tone(f, t, 1.6, 0.03 * vol, 'sawtooth', sfx, 0.08) },
  rain(v) {
    if (!ctx) return;
    if (v > 0 && !rainSrc) { rainSrc = ctx.createBufferSource(); rainSrc.buffer = noise(); rainSrc.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500; rainSrc.connect(hp); hp.connect(rainG); rainSrc.start() }
    rainG.gain.setTargetAtTime(v * 0.18, ctx.currentTime, 0.5);
  },
  beep(go) { if (!ctx) return; const t = ctx.currentTime; tone(go ? 988 : 660, t, go ? 0.5 : 0.2, 0.1) },
  win() { if (!ctx) return; const t = ctx.currentTime;[523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, t + i * 0.11, 0.6, 0.08, 'triangle') }) },
  fail() { if (!ctx) return; const t = ctx.currentTime;[392, 330, 262].forEach((f, i) => tone(f, t + i * 0.16, 0.5, 0.08, 'triangle')) },
  coin() { if (!ctx) return; const t = ctx.currentTime; tone(1760, t, 0.09, 0.05, 'square'); tone(2637, t + 0.05, 0.16, 0.05, 'square') },
  power() { if (!ctx) return; const t = ctx.currentTime;[523, 784, 1047, 1568].forEach((f, i) => tone(f, t + i * 0.05, 0.3, 0.07, 'triangle')) },
  whistle() { if (!ctx) return; const t = ctx.currentTime; for (let k = 0; k < 2; k++) { const o = tone(2900, t + k * 0.28, 0.24, 0.07, 'sine'); o.frequency.setValueAtTime(2900, t + k * 0.28); o.frequency.linearRampToValueAtTime(3300, t + k * 0.28 + 0.2) } },
  click() { if (!ctx) return; tone(1200, ctx.currentTime, 0.06, 0.04) },
};
