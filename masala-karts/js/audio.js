// Sound: clean tones only (no noise sources, no hiss). A soft engine hum, effects and an upbeat loop.
export function createAudio() {
  let ctx = null, master, musicBus, sfxBus, eng = null;
  let musicOn = localStorage.getItem('mk-music') !== '0';
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.26 : 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master);
  }
  function tone(f, t0, dur, { type = 'sine', vol = 0.3, f2 = null, bus = sfxBus, attack = 0.005 } = {}) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);

  // ---------- music: bright 8-bar loop in A major-ish with a tabla-like pitched pulse
  const CH = [[57, 61, 64], [62, 66, 69], [64, 68, 71], [62, 66, 69], [57, 61, 64], [66, 69, 73], [62, 66, 69], [64, 68, 71]];
  const BASS = [45, 50, 52, 50, 45, 54, 50, 52];
  const MEL = [76, 74, 73, 71, 73, 76, 78, 76, 74, 73, 71, 69, 71, 73, 74, 76];
  let playing = false, nextT = 0, step = 0, timer = null; const bpm = 132;
  function sched() {
    if (!ctx || !playing) return;
    const sp = 60 / bpm / 2; // eighth notes
    while (nextT < ctx.currentTime + 0.3) {
      const bar = Math.floor(step / 8) % 8, e = step % 8;
      if (e % 2 === 0) tone(e % 4 === 0 ? 120 : 190, nextT, 0.16, { f2: e % 4 === 0 ? 50 : 110, vol: e % 4 === 0 ? 0.5 : 0.22, bus: musicBus });
      if (e === 0 || e === 3 || e === 6) tone(N(BASS[bar]), nextT, sp * 1.6, { type: 'triangle', vol: 0.3, bus: musicBus });
      const ch = CH[bar]; tone(N(ch[e % 3] + 12), nextT, sp * 0.8, { type: 'triangle', vol: 0.06, bus: musicBus });
      if (e % 2 === 0 && (bar % 4 === 1 || bar % 4 === 3)) tone(N(MEL[(bar * 4 + e / 2) % 16]), nextT, sp * 1.7, { type: 'sine', vol: 0.09, bus: musicBus, attack: 0.02 });
      nextT += sp; step++;
    }
  }
  function music(on) {
    init(); if (!ctx) return;
    if (on && !playing) { playing = true; nextT = ctx.currentTime + 0.1; step = 0; timer = setInterval(sched, 90) }
    if (!on && playing) { playing = false; clearInterval(timer) }
  }

  // ---------- engine: two detuned tones through a low-pass, pitch follows speed
  function engine(on) {
    init(); if (!ctx) return;
    if (on && !eng) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.7;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
      o1.frequency.value = 60; o2.frequency.value = 30;
      const g2 = ctx.createGain(); g2.gain.value = 0.4;
      o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(sfxBus); o1.start(); o2.start();
      eng = { o1, o2, g, lp };
    }
    if (!on && eng) { const e = eng; eng = null; e.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1); setTimeout(() => { try { e.o1.stop(); e.o2.stop() } catch (er) {} }, 400) }
  }
  function engineSet(speed01, boost) {
    if (!eng || !ctx) return;
    const t = ctx.currentTime, f = 55 + speed01 * 120 + (boost ? 25 : 0);
    eng.o1.frequency.setTargetAtTime(f, t, 0.08); eng.o2.frequency.setTargetAtTime(f / 2, t, 0.08);
    eng.lp.frequency.setTargetAtTime(380 + speed01 * 600, t, 0.1);
    eng.g.gain.setTargetAtTime(0.03 + speed01 * 0.035, t, 0.1);
  }

  const sfx = {
    beep(go) { init(); if (!ctx) return; const t = ctx.currentTime; tone(go ? 880 : 440, t, go ? 0.6 : 0.25, { type: 'square', vol: 0.12 }); if (go) tone(1320, t, 0.6, { vol: 0.12 }) },
    gem() { const t = ctx && ctx.currentTime; if (!t) return; [0, 4, 7, 12].forEach((n, i) => tone(N(79 + n), t + i * 0.04, 0.18, { vol: 0.12, type: 'triangle' })) },
    item() { const t = ctx && ctx.currentTime; if (!t) return; tone(N(84), t, 0.12, { vol: 0.14 }); tone(N(91), t + 0.08, 0.25, { vol: 0.14 }) },
    boost() { const t = ctx && ctx.currentTime; if (!t) return; tone(220, t, 0.6, { f2: 880, type: 'triangle', vol: 0.18 }) },
    turbo(l) { const t = ctx && ctx.currentTime; if (!t) return; tone(l > 1 ? 330 : 260, t, 0.35, { f2: l > 1 ? 990 : 700, type: 'triangle', vol: 0.14 }) },
    hop() { const t = ctx && ctx.currentTime; if (!t) return; tone(300, t, 0.1, { f2: 420, vol: 0.08 }) },
    jump() { const t = ctx && ctx.currentTime; if (!t) return; tone(330, t, 0.35, { f2: 660, type: 'triangle', vol: 0.12 }) },
    hit() { const t = ctx && ctx.currentTime; if (!t) return; tone(520, t, 0.5, { f2: 90, type: 'square', vol: 0.1 }); tone(140, t, 0.3, { f2: 50, vol: 0.4 }) },
    bump() { const t = ctx && ctx.currentTime; if (!t) return; tone(110, t, 0.15, { f2: 60, vol: 0.35 }) },
    throw() { const t = ctx && ctx.currentTime; if (!t) return; tone(600, t, 0.18, { f2: 300, vol: 0.1, type: 'triangle' }) },
    cracker() { const t = ctx && ctx.currentTime; if (!t) return; tone(900, t, 0.8, { f2: 1600, vol: 0.06, type: 'square' }) },
    pop() { const t = ctx && ctx.currentTime; if (!t) return; tone(300, t, 0.25, { f2: 70, vol: 0.35 }); tone(1200, t, 0.1, { f2: 600, vol: 0.06, type: 'square' }) },
    shield() { const t = ctx && ctx.currentTime; if (!t) return; [0, 5, 9].forEach((n, i) => tone(N(72 + n), t + i * 0.05, 0.5, { vol: 0.08, type: 'triangle' })) },
    lap() { const t = ctx && ctx.currentTime; if (!t) return; [0, 7, 12].forEach((n, i) => tone(N(76 + n), t + i * 0.09, 0.3, { vol: 0.12, type: 'triangle' })) },
    finish() { const t = ctx && ctx.currentTime; if (!t) return; [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(N(72 + n), t + i * 0.12, 0.4, { vol: 0.13, type: 'triangle' })) },
  };
  return {
    init, music, engine, engineSet, sfx,
    get musicOn() { return musicOn },
    setMusic(v) { musicOn = v; localStorage.setItem('mk-music', v ? '1' : '0'); init(); if (musicBus) musicBus.gain.value = v ? 0.26 : 0 },
  };
}
