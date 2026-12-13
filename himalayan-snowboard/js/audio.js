// Sound: tones only (no noise of any kind). A calm mountain tune of soft pads and singing-bowl bells,
// little chimes for gates and poppies, a low thump on landing, and a deep rumble when the avalanche is close.
let ctx = null, master = null, musicG = null, sfxG = null, rumble = null, on = localStorage.getItem('hs-mute') !== '1', timer = null;
const D = 146.83, SC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3]; // D major pentatonic, upward

function ensure() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return false }
  master = ctx.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.connect(master);
  musicG = ctx.createGain(); musicG.gain.value = 0.32; musicG.connect(comp);
  sfxG = ctx.createGain(); sfxG.gain.value = 0.55; sfxG.connect(comp);
  // a soft echo for the bells (a delay line, no noise)
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.42; const fb = ctx.createGain(); fb.gain.value = 0.32; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
  musicG.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(comp);
  return true;
}
function tone(f, t, dur, vol, type = 'sine', dest = sfxG, attack = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o;
}
function bowl(f, t, vol, dest = musicG) { [[1, 1], [2.71, 0.35], [5.1, 0.12]].forEach(([k, a]) => tone(f * k, t, 3.2 / Math.sqrt(k), vol * a, 'sine', dest, 0.01)) }

// the tune: four chords, a bell melody that wanders on the pentatonic
const CH = [[0, 3, 5], [4, 6, 8], [2, 4, 7], [3, 5, 8]];
let bar = 0, nextT = 0;
function schedule() {
  if (!ctx) return;
  const beat = 60 / 76;
  while (nextT < ctx.currentTime + 1.2) {
    const ch = CH[bar % 4], t = nextT;
    for (const i of ch) { const f = D * SC[i] / 2; const o = tone(f, t, beat * 4.2, 0.05, 'triangle', musicG, 0.9); void o; tone(f * 1.003, t, beat * 4.2, 0.03, 'sine', musicG, 0.9) }
    tone(D * SC[ch[0]] / 4, t, beat * 4, 0.07, 'sine', musicG, 0.3);
    const pat = [0, 1.5, 2, 3, 3.5];
    for (const b of pat) if (Math.random() < 0.72) bowl(D * SC[(ch[Math.floor(Math.random() * 3)] + 2 + Math.floor(Math.random() * 3)) % SC.length] * 2, t + b * beat, 0.07);
    bar++; nextT += beat * 4;
  }
}

export const audio = {
  start() {
    if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume();
    if (!timer) { nextT = ctx.currentTime + 0.1; timer = setInterval(schedule, 300) }
    if (!rumble) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(sfxG);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator(); o1.frequency.value = 41; o2.frequency.value = 43.5; o3.frequency.value = 61; o3.type = 'triangle';
      const g3 = ctx.createGain(); g3.gain.value = 0.3; o3.connect(g3); g3.connect(g);
      o1.connect(g); o2.connect(g); o1.start(); o2.start(); o3.start(); rumble = g;
    }
  },
  stopMusic() { clearInterval(timer); timer = null },
  get on() { return on },
  toggle() { on = !on; localStorage.setItem('hs-mute', on ? '0' : '1'); if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05); return on },
  gate(n) { if (!ctx) return; const t = ctx.currentTime, f = D * 4 * SC[Math.min(8, n % 9)] / 2; tone(f, t, 0.5, 0.18); tone(f * 1.5, t + 0.07, 0.6, 0.12) },
  poppy(n) { if (!ctx) return; const t = ctx.currentTime; tone(D * 4 * SC[n % 9] / 2, t, 0.35, 0.12, 'sine') },
  miss() { if (!ctx) return; const t = ctx.currentTime; tone(D * 1.5, t, 0.35, 0.12, 'triangle'); tone(D * 1.41, t + 0.12, 0.4, 0.1, 'triangle') },
  jump() { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.18); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g); g.connect(sfxG); o.start(t); o.stop(t + 0.3) },
  land(k = 1) { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.18); g.gain.setValueAtTime(0.32 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(sfxG); o.start(t); o.stop(t + 0.35) },
  trick(pts) { if (!ctx) return; const t = ctx.currentTime; [0, 2, 4, 5].forEach((i, k) => tone(D * 2 * SC[i], t + k * 0.07, 0.6, 0.13)); if (pts > 800) bowl(D * 4, t + 0.3, 0.12, sfxG) },
  crash() { if (!ctx) return; const t = ctx.currentTime; tone(98, t, 0.5, 0.3, 'sine'); tone(73, t + 0.1, 0.7, 0.25, 'triangle'); tone(55, t + 0.2, 0.8, 0.2, 'sine') },
  over() { if (!ctx) return; const t = ctx.currentTime; [5, 3, 2, 0].forEach((i, k) => tone(D * SC[i], t + k * 0.22, 0.9, 0.12, 'triangle')) },
  finish() { if (!ctx) return; const t = ctx.currentTime; [0, 2, 3, 5, 7].forEach((i, k) => bowl(D * 2 * SC[i], t + k * 0.16, 0.14, sfxG)) },
  rumble(v) { if (rumble) rumble.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) * 0.5, ctx.currentTime, 0.2) },
};
