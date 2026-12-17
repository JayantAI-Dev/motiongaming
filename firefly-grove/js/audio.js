// Music and sounds, made of tones only (no noise, nothing hissy). The night tune starts as a quiet pad
// and grows as the forest wakes: bells join as your swarm grows, then a soft bass, then a flute-like
// melody once the glade's sleepers are awake (and with more of the moon back in the sky).
let ctx = null, master = null, musicG = null, sfxG = null, timer = null, on = localStorage.getItem('fg-mute') !== '1';
const F = 174.61, SC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3, 4]; // F major pentatonic, upward
let grow = 0, base = 0, playing = false;

function ensure() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return false }
  master = ctx.createGain(); master.gain.value = on ? 0.85 : 0; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.connect(master);
  musicG = ctx.createGain(); musicG.gain.value = 0.34; musicG.connect(comp);
  sfxG = ctx.createGain(); sfxG.gain.value = 0.5; sfxG.connect(comp);
  // a long soft echo (delay lines only)
  const mk = (t, fbv) => { const dl = ctx.createDelay(2); dl.delayTime.value = t; const fb = ctx.createGain(); fb.gain.value = fbv; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(comp); return dl };
  const e1 = mk(0.37, 0.38), e2 = mk(0.61, 0.3);
  musicG.connect(e1); musicG.connect(e2); sfxG.connect(e1);
  return true;
}
function tone(f, t, dur, vol, type = 'sine', dest = sfxG, attack = 0.005, release = null) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
  if (release) { g.gain.setValueAtTime(vol, t + dur - release); g.gain.linearRampToValueAtTime(0, t + dur) } else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o;
}
function bell(f, t, vol, dest = musicG) { [[1, 1], [2.76, 0.28], [5.4, 0.08]].forEach(([k, a]) => tone(f * k, t, 2.6 / Math.sqrt(k), vol * a, 'sine', dest, 0.004)) }
function flute(f, t, dur, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = f; lfo.frequency.value = 5.2; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f * 3;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.18); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(lp); lp.connect(g); g.connect(musicG); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
}

const CH = [[0, 2, 4], [3, 5, 7], [1, 3, 5], [2, 4, 6]];
let bar = 0, nextT = 0, melo = 4;
function schedule() {
  if (!ctx || !playing) return;
  const beat = 60 / 68, lvl = Math.min(1, grow + base);
  while (nextT < ctx.currentTime + 1.4) {
    const ch = CH[bar % 4], t = nextT;
    // pad, always
    for (const i of ch) { const f = F * SC[i] / 2; tone(f, t, beat * 4.4, 0.045, 'triangle', musicG, 1.4, 1.2); tone(f * 1.004, t, beat * 4.4, 0.03, 'sine', musicG, 1.4, 1.2) }
    // bells, more of them as the forest wakes
    const nb = Math.round(1 + lvl * 5);
    for (let k = 0; k < nb; k++) if (Math.random() < 0.8) bell(F * SC[(ch[k % 3] + 3 + Math.floor(Math.random() * 3)) % SC.length] * 2, t + Math.floor(Math.random() * 8) * beat / 2, 0.05);
    // soft bass
    if (lvl > 0.3) { tone(F * SC[ch[0]] / 4, t, beat * 2, 0.09 * Math.min(1, (lvl - 0.3) * 3), 'sine', musicG, 0.08); tone(F * SC[ch[0]] / 4, t + beat * 2.5, beat * 1.4, 0.06 * Math.min(1, (lvl - 0.3) * 3), 'sine', musicG, 0.08) }
    // melody
    if (lvl > 0.6) {
      const v = 0.045 * Math.min(1, (lvl - 0.6) * 3);
      for (let b = 0; b < 4; b += [1, 1, 2, 0.5][Math.floor(Math.random() * 4)]) {
        if (Math.random() < 0.3) continue;
        melo = Math.max(3, Math.min(SC.length - 1, melo + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        flute(F * SC[melo] * 2, t + b * beat, beat * (0.9 + Math.random()), v);
      }
    }
    bar++; nextT += beat * 4;
  }
}

let catchN = 0, catchT = 0;
export const audio = {
  unlock() { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume() },
  start() { if (!ensure()) return; playing = true; nextT = Math.max(nextT, ctx.currentTime + 0.1); if (!timer) timer = setInterval(schedule, 250) },
  stop() { playing = false },
  setGrow(g, b) { grow = g; base = b },
  get muted() { return !on },
  toggle() { on = !on; localStorage.setItem('fg-mute', on ? '0' : '1'); if (master) master.gain.value = on ? 0.85 : 0; return on },
  // a little rising plink for each firefly caught (climbs the scale while you keep catching)
  catch(blue) {
    if (!ctx) return; const t = ctx.currentTime;
    if (t - catchT > 0.9) catchN = 0; if (t - catchT < 0.045) return; catchT = t;
    const i = 4 + (catchN++ % 7);
    tone(F * SC[Math.min(SC.length - 1, i)] * 4, t, 0.35, 0.05, 'sine');
    if (blue) [0, 2, 4, 6].forEach((k, j) => bell(F * SC[k + 3] * 4, t + j * 0.07, 0.06, sfxG));
  },
  eat() { if (!ctx) return; const t = ctx.currentTime, o = tone(F * 0.75, t, 0.35, 0.09, 'sine'); o.frequency.exponentialRampToValueAtTime(F * 0.5, t + 0.3) },
  flick() { if (!ctx) return; const t = ctx.currentTime, o = tone(F * 2, t, 0.22, 0.06, 'triangle'); o.frequency.exponentialRampToValueAtTime(F * 6, t + 0.15) },
  flash() { if (!ctx) return; const t = ctx.currentTime; [0, 2, 4, 5].forEach((k, j) => tone(F * SC[k] * 2, t + j * 0.02, 1.6, 0.06, 'sine', sfxG, 0.01)); tone(F * 8, t, 0.5, 0.04, 'sine') },
  traceStep(p) { if (!ctx) return; const t = ctx.currentTime; tone(F * SC[Math.min(SC.length - 1, 2 + Math.floor(p * 8))] * 2, t, 0.5, 0.035, 'sine') },
  wake(a) {
    if (!ctx) return; const t = ctx.currentTime;
    [0, 2, 4, 5, 7].forEach((k, j) => { tone(F * SC[k], t, 4, 0.05 + 0.03 * a, 'triangle', sfxG, 0.6, 1.5); tone(F * SC[k] * 1.003, t, 4, 0.03, 'sine', sfxG, 0.6, 1.5) });
    for (let j = 0; j < 8 + a * 8; j++) bell(F * SC[(j * 2) % SC.length] * 2, t + 0.3 + j * 0.11, 0.05, sfxG);
  },
  moon() {
    if (!ctx) return; const t = ctx.currentTime;
    [0, 4, 7, 9].forEach((k, j) => { for (const d of [0.997, 1, 1.004]) tone(F * SC[k] * d, t + j * 0.25, 5, 0.03, 'sine', sfxG, 1.2, 2) });
  },
  click() { if (!ctx) return; tone(F * 4, ctx.currentTime, 0.12, 0.04, 'sine') },
};
