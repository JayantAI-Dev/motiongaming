// Sound: clean, short tones only. No noise sources and nothing that loops a hiss.
export function createAudio() {
  let ctx = null, master, sfx, mus;
  let on = localStorage.getItem('rc-sound') !== '0';
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.8 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = 0.8; sfx.connect(master);
    mus = ctx.createGain(); mus.gain.value = 0.22; mus.connect(master);
  }
  function tone(f, t0, dur, { type = 'sine', vol = 0.3, f2 = null, bus = sfx, attack = 0.002, pan = 0 } = {}) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let out = g;
    if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p }
    o.connect(g); out.connect(bus); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  return {
    init,
    get on() { return on },
    set(v) { on = v; localStorage.setItem('rc-sound', v ? '1' : '0'); if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05) },
    // racket on ball: a hollow 'pock' (two short pitched drops), louder with pace
    hit(q = 1, pan = 0, far = false) {
      init(); if (!ctx) return; const t = ctx.currentTime, v = far ? 0.35 : 0.7;
      tone(420 + q * 120, t, 0.07, { f2: 160, vol: 0.5 * v, pan, type: 'triangle' });
      tone(1250, t, 0.025, { f2: 700, vol: 0.18 * v, pan });
      tone(190, t, 0.09, { f2: 90, vol: 0.4 * v, pan });
    },
    bounce(pan = 0, far = false) { init(); if (!ctx) return; const t = ctx.currentTime; tone(260, t, 0.05, { f2: 120, vol: far ? 0.12 : 0.22, pan, type: 'triangle' }) },
    net() { init(); if (!ctx) return; const t = ctx.currentTime; tone(150, t, 0.16, { f2: 70, vol: 0.3, type: 'triangle' }) },
    point(won) {
      init(); if (!ctx) return; const t = ctx.currentTime + 0.05;
      (won ? [72, 76, 79] : [67, 63]).forEach((n, i) => tone(N(n), t + i * 0.09, 0.32, { vol: 0.12, bus: mus, attack: 0.01 }));
    },
    call() { init(); if (!ctx) return; const t = ctx.currentTime; tone(N(81), t, 0.12, { vol: 0.08 }) },
    game(won) {
      init(); if (!ctx) return; const t = ctx.currentTime + 0.05;
      const seq = won ? [67, 71, 74, 79, 83] : [64, 62, 60];
      seq.forEach((n, i) => { tone(N(n), t + i * 0.11, 0.45, { vol: 0.1, bus: mus, attack: 0.01 }); tone(N(n - 12), t + i * 0.11, 0.45, { vol: 0.06, bus: mus, type: 'triangle', attack: 0.01 }) });
    },
    click() { init(); if (!ctx) return; tone(N(84), ctx.currentTime, 0.05, { vol: 0.06 }) },
  };
}
