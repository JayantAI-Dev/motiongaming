// A small generative band: pad, electric piano, bass, tabla/lo-fi drums, a tanpura drone and a
// bansuri (or shehnai) that improvises in each sky's raag. Never the same twice, never loops.

const PRESETS = {
  monsoon: { bpm: 78, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 2, 6], mel: [0, 2, 5, 7, 10], lead: 'flute', dens: 0.42,
    kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.', tabla: 'g..n.tn.g..n.t.n', keys: 'x.....x...x.....', bass: 'x.......x.....x.', pad: 0.9, drone: 0.5, hatV: 0.5 },
  sunset: { bpm: 86, root: 53, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3], mel: [0, 2, 4, 7, 9], lead: 'flute', dens: 0.5,
    kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', tabla: 'g.n.t.n.g.n.t.n.', keys: 'x..x..x...x..x..', bass: 'x......x..x.....', pad: 0.8, drone: 0.25, hatV: 0.35, arp: 1 },
  night: { bpm: 64, root: 45, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 5, 4], mel: [0, 2, 4, 6, 7, 9, 11], lead: 'flute', dens: 0.32,
    kick: '................', snare: '................', hat: '................', tabla: 'g.......g.......', keys: 'x...x...x...x...', bass: 'x...............', pad: 1.1, drone: 0.6, bell: 1, arp: 1 },
  beach: { bpm: 96, root: 55, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0, 6, 3, 0], mel: [0, 2, 4, 7, 9, 10], lead: 'flute', dens: 0.45,
    kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', tabla: '................', keys: '..x...x...x...x.', bass: 'x..x..x...x.x...', pad: 0.6, drone: 0, hatV: 0.22 },
  dawn: { bpm: 60, root: 52, scale: [0, 1, 4, 5, 7, 8, 11], prog: [0, 0, 3, 0], mel: [0, 1, 4, 5, 7, 8, 11], lead: 'flute', dens: 0.38,
    kick: '................', snare: '................', hat: '................', tabla: '................', keys: '................', bass: '................', pad: 0.7, drone: 1, bell: 1 },
  diwali: { bpm: 106, root: 48, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 0], mel: [0, 2, 4, 5, 7, 9, 11], lead: 'shehnai', dens: 0.55,
    kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', tabla: 'g.ngn.ntg.ngn.tn', keys: 'x...x.x...x.x...', bass: 'x..x..x.x..x..x.', pad: 0.6, drone: 0.35, hatV: 0.4 },
};

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export function makeMusic(ctx, dest, noiseBuf) {
  const bus = ctx.createGain(); bus.gain.value = 0;
  const warm = ctx.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 7000;
  bus.connect(warm); warm.connect(dest);
  // reverb from a generated impulse
  const verb = ctx.createConvolver();
  {
    const len = ctx.sampleRate * 3.2, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) }
    verb.buffer = b;
  }
  const verbG = ctx.createGain(); verbG.gain.value = 0.55; verb.connect(verbG); verbG.connect(bus);
  const dry = ctx.createGain(); dry.connect(bus);
  const send = (node, amt) => { const g = ctx.createGain(); g.gain.value = amt; node.connect(g); g.connect(verb); node.connect(dry) };

  let P = PRESETS.monsoon, step = 0, nextT = 0, timer = null, bar = 0;
  let mel = { idx: 2, left: 0, rest: 4, lastNode: null };

  const chordOf = deg => [0, 2, 4, 6].map(k => { const i = deg + k; return P.root + P.scale[i % 7] + 12 * Math.floor(i / 7) });

  function env(g, t, a, peak, dec, end = 0.0005) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + dec);
  }
  function pad(notes, t, dur) {
    for (const n of notes.slice(0, 3)) for (const det of [-7, 7]) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(n + 12); o.detune.value = det;
      f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 0.4;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022 * P.pad, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.2);
      o.connect(f); f.connect(g); send(g, 0.6); o.start(t); o.stop(t + dur + 1.3);
    }
  }
  function ep(n, t, v = 1, bell = false) {
    const f = mtof(n), car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.value = f; mod.frequency.value = f * (bell ? 3.5 : 1);
    mg.gain.setValueAtTime(f * (bell ? 2 : 2.5), t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + (bell ? 1.5 : 0.5));
    mod.connect(mg); mg.connect(car.frequency);
    env(g, t, 0.006, 0.05 * v, bell ? 2.4 : 1.3);
    car.connect(g); send(g, bell ? 0.7 : 0.35); car.start(t); mod.start(t); car.stop(t + 2.6); mod.stop(t + 2.6);
  }
  function bass(n, t, dur) {
    const o = ctx.createOscillator(), s = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = mtof(n - 12); s.frequency.value = mtof(n - 12);
    f.type = 'lowpass'; f.frequency.value = 420;
    env(g, t, 0.015, 0.2, Math.max(0.25, dur));
    o.connect(f); s.connect(f); f.connect(g); g.connect(dry); o.start(t); s.start(t); o.stop(t + dur + 0.5); s.stop(t + dur + 0.5);
  }
  function lead(n, t, dur) {
    const f0 = mtof(n + 12);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    const shehnai = P.lead === 'shehnai';
    o.type = shehnai ? 'sawtooth' : 'sine'; o2.type = 'triangle';
    // a little slide into each note, like a bansuri player bending in
    o.frequency.setValueAtTime(f0 * 0.97, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.08);
    o2.frequency.setValueAtTime(f0 * 0.97, t); o2.frequency.exponentialRampToValueAtTime(f0, t + 0.08);
    lfo.frequency.value = 5.3; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f0 * 0.012, t + Math.min(0.5, dur * 0.6));
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const o2g = ctx.createGain(); o2g.gain.value = 0.18;
    let src = g;
    const peak = shehnai ? 0.035 : 0.075;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.07); g.gain.setValueAtTime(peak * 0.85, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0005, t + dur + 0.25);
    if (shehnai) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1.2; o.connect(bp); bp.connect(g) } else o.connect(g);
    o2.connect(o2g); o2g.connect(g);
    // breath
    if (!shehnai && noiseBuf) {
      const nb = ctx.createBufferSource(); nb.buffer = noiseBuf; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f0 * 2; bp.Q.value = 6;
      const ng = ctx.createGain(); env(ng, t, 0.03, 0.03, 0.25); nb.connect(bp); bp.connect(ng); ng.connect(src); nb.start(t, Math.random() * 2); nb.stop(t + 0.4);
    }
    send(g, 0.8);
    [o, o2, lfo].forEach(x => { x.start(t); x.stop(t + dur + 0.4) });
  }
  function drone(t) {
    const notes = [P.root + 7 - 12, P.root, P.root, P.root - 12];
    const f = mtof(notes[Math.floor(step / 4) % 4]);
    for (const [mul, amp] of [[1, 1], [2, 0.5], [3, 0.3], [4, 0.18], [5.01, 0.12]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * mul * (1 + (Math.random() - 0.5) * 0.002);
      env(g, t, 0.04, 0.03 * amp * P.drone, 3.2);
      o.connect(g); send(g, 0.5); o.start(t); o.stop(t + 3.4);
    }
  }
  function kick(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); env(g, t, 0.003, 0.32, 0.3); o.connect(g); g.connect(dry); o.start(t); o.stop(t + 0.4) }
  function noiseHit(t, type, freq, q, peak, dec, verbAmt = 0.15) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); env(g, t, 0.002, peak, dec); s.connect(f); f.connect(g); send(g, verbAmt); s.start(t, Math.random() * 2); s.stop(t + dec + 0.05);
  }
  function snare(t) { noiseHit(t, 'bandpass', 1900, 0.8, 0.16, 0.18, 0.3); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 190; env(g, t, 0.002, 0.08, 0.1); o.connect(g); g.connect(dry); o.start(t); o.stop(t + 0.15) }
  function hat(t) { noiseHit(t, 'highpass', 7500, 0.5, 0.05 * (P.hatV ?? 0.4), 0.04, 0.05) }
  function tabla(c, t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (c === 'g') { o.frequency.setValueAtTime(85, t); o.frequency.linearRampToValueAtTime(118, t + 0.25); env(g, t, 0.004, 0.22, 0.55) }
    else if (c === 'n') { o.frequency.value = 560; env(g, t, 0.001, 0.08, 0.2); const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.frequency.value = 1120; env(g2, t, 0.001, 0.035, 0.12); o2.connect(g2); send(g2, 0.25); o2.start(t); o2.stop(t + 0.2); noiseHit(t, 'highpass', 3000, 0.5, 0.03, 0.02) }
    else { o.frequency.value = 760; env(g, t, 0.001, 0.05, 0.12) }
    o.connect(g); send(g, 0.25); o.start(t); o.stop(t + 0.7);
  }

  function schedule(t) {
    const s16 = step % 16, beat = 60 / P.bpm, sdur = beat / 4;
    const deg = P.prog[bar % P.prog.length], ch = chordOf(deg);
    if (s16 === 0) {
      bar = Math.floor(step / 16);
      const d2 = P.prog[bar % P.prog.length]; const c2 = chordOf(d2);
      if (P.pad) pad(c2, t, beat * 4);
    }
    const chNow = chordOf(P.prog[Math.floor(step / 16) % P.prog.length]);
    if (P.kick[s16] === 'x') kick(t);
    if (P.snare[s16] === 'x') snare(t);
    if (P.hat[s16] === 'x') hat(t + (s16 % 2 ? sdur * 0.12 : 0)); // a touch of swing
    if (P.tabla[s16] !== '.') tabla(P.tabla[s16], t);
    if (P.keys[s16] === 'x') {
      if (P.arp) ep(chNow[(s16 / 2 | 0) % 4] + 12, t, 0.9, !!P.bell);
      else chNow.slice(1).forEach((n, i) => ep(n + 12, t + i * 0.012, 0.7));
    }
    if (P.bass[s16] === 'x') bass(chNow[0], t, sdur * 3);
    if (P.drone && s16 % 8 === 0) drone(t);
    if (P.bell && !P.arp && s16 === 8 && Math.random() < 0.4) ep(chNow[2] + 24, t, 0.5, true);
    // the improvising flute, on eighth notes
    if (s16 % 2 === 0) {
      if (mel.rest > 0) { mel.rest--; if (mel.rest === 0) mel.left = 3 + Math.floor(Math.random() * 6) }
      else if (mel.left > 0 && Math.random() < P.dens + 0.3) {
        const M = P.mel, L = M.length;
        mel.idx = Math.max(0, Math.min(L * 2 - 1, mel.idx + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
        mel.left--;
        let len = [1, 1, 2, 2, 3, 4][Math.floor(Math.random() * 6)];
        if (mel.left === 0) { len = 4 + Math.floor(Math.random() * 3); mel.rest = 4 + Math.floor(Math.random() * 8) }
        const n = P.root + M[mel.idx % L] + 12 * Math.floor(mel.idx / L);
        lead(n, t, len * sdur * 2);
      }
    }
    step++;
  }

  function tick() {
    const beat = 60 / P.bpm;
    if (nextT < ctx.currentTime - 0.1) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.25) { schedule(nextT); nextT += beat / 4 }
  }

  return {
    play(name) {
      P = PRESETS[name] || PRESETS.monsoon;
      step = 0; bar = 0; mel = { idx: 3, left: 0, rest: 6 };
      nextT = ctx.currentTime + 0.1;
      if (!timer) timer = setInterval(tick, 60);
    },
    setOn(on) { bus.gain.setTargetAtTime(on ? 0.85 : 0, ctx.currentTime, 0.4) },
    stop() { clearInterval(timer); timer = null },
    // lantern chimes follow the current raag so they always sit in key
    chimeFreq(k) { const M = P.mel, L = M.length; return mtof(P.root + 24 + M[k % L] + 12 * Math.floor(k / L)) },
  };
}
