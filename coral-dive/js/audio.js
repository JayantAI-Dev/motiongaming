// All sound is made in code from pure tones (no noise sources, so nothing hisses on phone speakers):
// a slow underwater pad with a gentle harp tune, bloops for strokes and bubbles, a bell for pearls,
// a camera click for photos and a whale song when the humpback passes.
let ctx = null, master, musicG, padF, sfxG, timer = null, step = 0;
let musicOn = localStorage.getItem('cd-music') !== '0';
let muted = localStorage.getItem('cd-mute') === '1';
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // major pentatonic
const ROOT = 220; // A3
const hz = n => ROOT * Math.pow(2, n / 12);
let chord = 0, night = 0;

function tone(f, t0, dur, { type = 'sine', gain = 0.2, attack = 0.01, to = null, dest = null, glideT = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + (glideT || dur));
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || sfxG); o.start(t0); o.stop(t0 + dur + 0.05);
}

function startMusic() {
  // pad: four detuned sines through a slowly moving low-pass
  padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 600; padF.Q.value = 0.4;
  const padG = ctx.createGain(); padG.gain.value = 0.07; padF.connect(padG); padG.connect(musicG);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 250; lfo.connect(lg); lg.connect(padF.frequency); lfo.start();
  const pads = [];
  for (const n of [-12, -5, 0, 4, 7]) {
    for (const det of [-4, 4]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(n); o.detune.value = det; const g = ctx.createGain(); g.gain.value = n === -12 ? 0.5 : 0.25; o.connect(g); g.connect(padF); o.start(); pads.push({ o, n }) }
  }
  // chord changes every 8 beats; harp notes on a slow beat
  const PROG = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
  const beat = 0.62;
  let next = ctx.currentTime + 0.3;
  timer = setInterval(() => {
    while (next < ctx.currentTime + 0.4) {
      if (step % 8 === 0) {
        chord = (chord + 1) % PROG.length; const c = PROG[chord];
        pads.forEach((p, i) => { const n = i < 2 ? c[0] - 12 : c[Math.floor(i / 2) % 3]; p.o.frequency.setTargetAtTime(hz(n), next, 1.2) });
      }
      // harp: a sparse, wandering pentatonic line, softer at night
      if (Math.random() < (step % 2 ? 0.35 : 0.7)) {
        const n = SCALE[Math.floor(Math.random() * 7) + (step % 4 === 0 ? 2 : 0)] + PROG[chord][0];
        tone(hz(n + 12), next, 2.2, { type: 'triangle', gain: 0.05 * (1 - night * 0.4), attack: 0.005, dest: musicG });
        tone(hz(n + 24), next, 1.2, { type: 'sine', gain: 0.018, attack: 0.005, dest: musicG });
      }
      step++; next += beat;
    }
  }, 120);
}

export const audio = {
  init() {
    if (ctx) { ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2;
    master.connect(lim); lim.connect(ctx.destination);
    // everything sounds a little muffled under water
    const under = ctx.createBiquadFilter(); under.type = 'lowpass'; under.frequency.value = 2600; under.connect(master);
    sfxG = ctx.createGain(); sfxG.gain.value = 0.9; sfxG.connect(under);
    musicG = ctx.createGain(); musicG.gain.value = musicOn ? 1 : 0; musicG.connect(under);
    startMusic();
  },
  setMuted(m) { muted = m; localStorage.setItem('cd-mute', m ? '1' : '0'); if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.1) },
  isMuted() { return muted },
  setMusic(on) { musicOn = on; localStorage.setItem('cd-music', on ? '1' : '0'); if (musicG) musicG.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.3) },
  musicOn() { return musicOn },
  pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume() },
  setNight(v) { night = v; if (padF) padF.Q.value = 0.4 + v * 2 },
  // a soft low bloop: the push of a stroke
  stroke(s = 0.5) { if (!ctx) return; const t = ctx.currentTime; tone(150 + s * 40, t, 0.35, { gain: 0.12 + s * 0.1, to: 60, attack: 0.02 }); tone(420, t + 0.05, 0.12, { gain: 0.03, to: 700 }) },
  // rising bubbles: quick upward chirps
  bubbles(n = 6) { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < n; i++) { const f = 500 + Math.random() * 700; tone(f, t + i * 0.06 + Math.random() * 0.03, 0.08, { gain: 0.05, to: f * 2.2, attack: 0.005 }) } },
  pearl(k = 0) { if (!ctx) return; const t = ctx.currentTime, n = SCALE[Math.min(k, SCALE.length - 1)]; tone(hz(n + 24), t, 0.9, { gain: 0.09, attack: 0.003 }); tone(hz(n + 31), t, 0.6, { gain: 0.03, attack: 0.003 }) },
  air() { if (!ctx) return; this.bubbles(10); const t = ctx.currentTime; [0, 4, 7, 12].forEach((n, i) => tone(hz(n + 12), t + i * 0.07, 0.8, { type: 'triangle', gain: 0.06 })) },
  sting() { if (!ctx) return; const t = ctx.currentTime; tone(740, t, 0.25, { type: 'triangle', gain: 0.12, to: 520 }); tone(784, t, 0.25, { type: 'triangle', gain: 0.08, to: 560 }) },
  bump() { if (!ctx) return; const t = ctx.currentTime; tone(90, t, 0.3, { gain: 0.3, to: 45 }) },
  net() { if (!ctx) return; const t = ctx.currentTime; tone(200, t, 0.18, { type: 'triangle', gain: 0.08, to: 150 }) },
  freed() { if (!ctx) return; const t = ctx.currentTime; [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(n + 12), t + i * 0.08, 0.9, { type: 'triangle', gain: 0.07 })) },
  shutter() { if (!ctx) return; const t = ctx.currentTime; tone(1800, t, 0.03, { type: 'square', gain: 0.05 }); tone(1200, t + 0.06, 0.04, { type: 'square', gain: 0.04 }); [0, 7, 12].forEach((n, i) => tone(hz(n + 19), t + 0.12 + i * 0.05, 0.7, { gain: 0.05 })) },
  zone() { if (!ctx) return; const t = ctx.currentTime; [0, 7, 12, 16].forEach((n, i) => tone(hz(n), t + i * 0.12, 3, { gain: 0.05, attack: 0.4 })) },
  // humpback song: long slow glides with a little vibrato, far away
  whale() {
    if (!ctx) return; const t = ctx.currentTime;
    const phrase = [[180, 320, 2.2], [320, 260, 1.6], [140, 110, 2.6], [400, 520, 1.4]];
    let at = t;
    for (const [a, b, d] of phrase) {
      const o = ctx.createOscillator(), g = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(a, at); o.frequency.exponentialRampToValueAtTime(b, at + d);
      v.frequency.value = 5; vg.gain.value = a * 0.015; v.connect(vg); vg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.11, at + d * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      o.connect(g); g.connect(sfxG); o.start(at); v.start(at); o.stop(at + d + 0.1); v.stop(at + d + 0.1);
      at += d * 0.85;
    }
  },
  over() { if (!ctx) return; const t = ctx.currentTime; [12, 7, 4, 0].forEach((n, i) => tone(hz(n), t + i * 0.25, 1.6, { type: 'triangle', gain: 0.07 })) },
};
