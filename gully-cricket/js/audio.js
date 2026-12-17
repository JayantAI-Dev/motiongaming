// Sound effects only (no music): bat knock, bounce, crate, window glass, crowd cheer, whistle. Short clean tones.
export function createAudio() {
  let ctx = null, master;
  let on = localStorage.getItem('gc-sound') !== '0';
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.8 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
  }
  function tone(f, t0, dur, { type = 'sine', vol = 0.3, f2 = null, attack = 0.002 } = {}) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  const go = f => { init(); if (ctx) f(ctx.currentTime) };
  return {
    init,
    get on() { return on },
    set(v) { on = v; localStorage.setItem('gc-sound', v ? '1' : '0'); if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05) },
    // wooden bat on a taped tennis ball: a dry knock
    hit: (q = 1) => go(t => { tone(330 + q * 160, t, 0.06, { f2: 140, vol: 0.55, type: 'triangle' }); tone(900, t, 0.02, { f2: 500, vol: 0.2 }); tone(160, t, 0.1, { f2: 80, vol: 0.45 }) }),
    edge: () => go(t => { tone(700, t, 0.04, { f2: 400, vol: 0.25, type: 'triangle' }) }),
    bounce: () => go(t => tone(240, t, 0.05, { f2: 110, vol: 0.2, type: 'triangle' })),
    crate: () => go(t => { tone(130, t, 0.18, { f2: 60, vol: 0.5, type: 'triangle' }); tone(260, t + 0.03, 0.12, { f2: 100, vol: 0.25, type: 'square' }) }),
    glass: () => go(t => { [2100, 2650, 3150, 1800].forEach((f, i) => tone(f, t + i * 0.035, 0.22, { vol: 0.08, f2: f * 0.8 })) }),
    wall: () => go(t => tone(180, t, 0.07, { f2: 90, vol: 0.3, type: 'triangle' })),
    tank: () => go(t => { tone(220, t, 0.5, { f2: 205, vol: 0.25, type: 'triangle' }); tone(440, t, 0.4, { f2: 420, vol: 0.12 }) }),
    catchIt: () => go(t => tone(200, t, 0.06, { f2: 120, vol: 0.3 })),
    cheer: (big = false) => go(t => { const s = big ? [72, 76, 79, 84] : [72, 76, 79]; s.forEach((n, i) => tone(N(n), t + i * 0.08, 0.3, { vol: 0.1, attack: 0.01 })) }),
    out: () => go(t => { [67, 63, 58].forEach((n, i) => tone(N(n), t + i * 0.12, 0.35, { vol: 0.11, attack: 0.01, type: 'triangle' })) }),
    whistle: () => go(t => tone(N(93), t, 0.18, { vol: 0.06 })),
    win: (w) => go(t => { const s = w ? [67, 71, 74, 79, 83] : [64, 62, 60]; s.forEach((n, i) => { tone(N(n), t + i * 0.11, 0.45, { vol: 0.1, attack: 0.01 }); tone(N(n - 12), t + i * 0.11, 0.45, { vol: 0.06, type: 'triangle', attack: 0.01 }) }) }),
    click: () => go(t => tone(N(84), t, 0.05, { vol: 0.06 })),
  };
}
