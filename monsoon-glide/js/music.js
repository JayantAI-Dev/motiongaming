// The soundtrack: a small band made only from clean tones (no noise), so it never hisses.
// Warm pad, electric piano, santoor-like plucks, round bass, soft kick and tabla, a tanpura drone,
// and a bansuri that plays a real tune: a short phrase, repeated and answered, then a rest.
// Each sky has its own raag, tempo and band.

const PRESETS = {
  monsoon: { bpm: 76, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 2, 6], mel: [0, 2, 3, 5, 7, 10], lead: 'flute',
    kick: 'x.......x.x.....', tabla: 'g...n.t.g..n..t.', keys: 'x.....x.........', pluck: '', bass: 'x.......x.....x.', pad: 1, drone: 0.5 },
  sunset: { bpm: 84, root: 53, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3], mel: [0, 2, 4, 7, 9], lead: 'flute',
    kick: 'x.......x.......', tabla: 'g.n.t...g.n.t.n.', keys: '', pluck: 'x.x.x.x.x.x.x.x.', bass: 'x......x..x.....', pad: 0.9, drone: 0.3 },
  night: { bpm: 66, root: 45, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 5, 4], mel: [0, 2, 4, 6, 7, 9, 11], lead: 'flute',
    kick: '................', tabla: 'g...............', keys: '', pluck: 'x...x...x...x...', bass: 'x...............', pad: 1.1, drone: 0.6, bell: 1 },
  beach: { bpm: 92, root: 55, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0, 6, 3, 0], mel: [0, 2, 4, 7, 9, 10], lead: 'flute',
    kick: 'x.....x...x.....', tabla: '....n.......n...', keys: '..x...x...x...x.', pluck: '', bass: 'x..x..x...x.x...', pad: 0.7, drone: 0 },
  dawn: { bpm: 62, root: 52, scale: [0, 1, 4, 5, 7, 8, 11], prog: [0, 0, 3, 0], mel: [0, 1, 4, 5, 7, 8, 11], lead: 'flute',
    kick: '................', tabla: '................', keys: '', pluck: 'x.......x.......', bass: '................', pad: 0.8, drone: 1, bell: 1 },
  diwali: { bpm: 104, root: 48, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 0], mel: [0, 2, 4, 5, 7, 9, 11], lead: 'shehnai',
    kick: 'x..x..x.x..x..x.', tabla: 'g.ng.nt.g.ng.ntn', keys: 'x...x.x...x.x...', pluck: '', bass: 'x..x..x.x..x..x.', pad: 0.7, drone: 0.35 },
};

// two-bar rhythms on an eighth-note grid: [start, length]
const RHYTHMS = [
  [[0, 3], [3, 1], [4, 2], [6, 2], [8, 6]],
  [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
  [[1, 1], [2, 2], [4, 2], [6, 2], [8, 8]],
  [[0, 4], [4, 2], [6, 2], [8, 8]],
  [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 4], [12, 4]],
  [[0, 2], [2, 1], [3, 1], [4, 4], [10, 2], [12, 4]],
];

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const pick = a => a[Math.floor(Math.random() * a.length)];

export function makeMusic(ctx, dest) {
  const bus = ctx.createGain(); bus.gain.value = 0;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3600; tone.Q.value = 0.3;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
  bus.connect(tone); tone.connect(comp); comp.connect(dest);
  // smooth hall reverb (a decaying, low-passed impulse: it only colours the tones, adds no hiss)
  const verb = ctx.createConvolver();
  {
    const len = Math.floor(ctx.sampleRate * 2.6), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.18; d[i] = lp * Math.pow(1 - i / len, 3) * 2.2 }
    }
    verb.buffer = b;
  }
  const verbLP = ctx.createBiquadFilter(); verbLP.type = 'lowpass'; verbLP.frequency.value = 1800;
  const verbG = ctx.createGain(); verbG.gain.value = 0.24; verb.connect(verbLP); verbLP.connect(verbG); verbG.connect(bus);
  const dry = ctx.createGain(); dry.connect(bus);
  const out = (node, wet) => { node.connect(dry); if (wet) { const g = ctx.createGain(); g.gain.value = wet; node.connect(g); g.connect(verb) } };

  let P = PRESETS.monsoon, step = 0, nextT = 0, timer = null;
  let song = null;

  const chordOf = deg => [0, 2, 4, 6].map(k => { const i = deg + k; return P.root + P.scale[i % 7] + 12 * Math.floor(i / 7) });
  const melNote = i => { const M = P.mel, L = M.length; return P.root + 12 + M[((i % L) + L) % L] + 12 * Math.floor(i / L) };

  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec) }
  function osc(type, f, t, stop) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(stop); return o }

  function pad(notes, t, dur) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03 * P.pad, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.0);
    lp.connect(g); out(g, 0.7);
    for (const n of notes.slice(0, 3)) {
      osc('triangle', mtof(n + 12), t, t + dur + 1.1).connect(lp);
      const o = osc('sine', mtof(n + 24) * 1.002, t, t + dur + 1.1); const og = ctx.createGain(); og.gain.value = 0.35; o.connect(og); og.connect(lp);
    }
  }
  function keys(n, t, v = 1) {
    const f = mtof(n), car = osc('sine', f, t, t + 2), mod = osc('sine', f, t, t + 2), mg = ctx.createGain(), g = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.1, t); mg.gain.exponentialRampToValueAtTime(f * 0.02, t + 0.6);
    mod.connect(mg); mg.connect(car.frequency);
    env(g, t, 0.008, 0.035 * v, 1.4);
    car.connect(g); out(g, 0.35);
  }
  function pluck(n, t, v = 1) {
    // santoor-ish: bright attack, quick shimmer, clean tail
    const f = mtof(n), g = ctx.createGain(), stop = t + 2;
    env(g, t, 0.003, 0.03 * v, P.bell ? 1.8 : 0.9);
    for (const [m, a] of [[1, 1], [2, 0.35], [3, 0.12], [4.02, 0.06]]) { const o = osc('sine', f * m, t, stop); const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g) }
    out(g, 0.55);
  }
  function bass(n, t, dur) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    env(g, t, 0.02, 0.16, Math.max(0.3, dur));
    osc('sine', mtof(n - 12), t, t + dur + 0.6).connect(lp);
    const tr = osc('triangle', mtof(n - 12), t, t + dur + 0.6); const tg = ctx.createGain(); tg.gain.value = 0.4; tr.connect(tg); tg.connect(lp);
    lp.connect(g); out(g, 0);
  }
  function lead(n, t, dur) {
    const f0 = mtof(n), g = ctx.createGain(), sh = P.lead === 'shehnai';
    const peak = sh ? 0.05 : 0.06, end = t + dur;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.06); g.gain.setValueAtTime(peak * 0.9, Math.max(t + 0.07, end - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.3);
    const lfo = osc('sine', 5.2, t, end + 0.4), lg = ctx.createGain();
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f0 * 0.01, t + Math.min(0.45, dur * 0.6)); lfo.connect(lg);
    const parts = sh ? [['sine', 1, 1], ['sine', 2, 0.3], ['sine', 3, 0.12]] : [['sine', 1, 1], ['sine', 2, 0.12], ['sine', 3, 0.04]];
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = sh ? 1700 : 4000;
    for (const [type, m, a] of parts) {
      const o = osc(type, f0 * m, t, end + 0.4);
      o.frequency.setValueAtTime(f0 * m * 0.975, t); o.frequency.exponentialRampToValueAtTime(f0 * m, t + 0.09); // slide in, like a bansuri
      const vg = ctx.createGain(); vg.gain.value = m; lg.connect(vg); vg.connect(o.frequency);
      const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(lp);
    }
    lp.connect(g); out(g, 0.6);
  }
  function drone(t) {
    const seq = [P.root + 7 - 12, P.root, P.root, P.root - 12];
    const f = mtof(seq[Math.floor(step / 8) % 4]);
    const g = ctx.createGain(); env(g, t, 0.05, 0.022 * P.drone, 3); out(g, 0.5);
    for (const [m, a] of [[1, 1], [2, 0.5], [3, 0.28], [4, 0.15], [5.01, 0.08]]) { const o = osc('sine', f * m, t, t + 3.2); const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g) }
  }
  function kick(t) { const o = osc('sine', 100, t, t + 0.35), g = ctx.createGain(); o.frequency.setValueAtTime(100, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.16); env(g, t, 0.004, 0.22, 0.26); o.connect(g); out(g, 0) }
  function tabla(c, t) {
    const g = ctx.createGain();
    if (c === 'g') { const o = osc('sine', 80, t, t + 0.7); o.frequency.setValueAtTime(80, t); o.frequency.linearRampToValueAtTime(108, t + 0.22); env(g, t, 0.004, 0.15, 0.5); o.connect(g) }
    else if (c === 'n') { for (const [m, a] of [[1, 1], [2.01, 0.45], [2.98, 0.2]]) { const o = osc('sine', 520 * m, t, t + 0.3); const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g) } env(g, t, 0.002, 0.05, 0.22) }
    else { osc('sine', 740, t, t + 0.2).connect(g); env(g, t, 0.002, 0.035, 0.12) }
    out(g, 0.25);
  }

  // --- the tune: phrase A (2 bars), A again with a new ending, answer B, A to close, then a rest
  function makePhrase(startIdx, rhythm, endIdx) {
    let idx = startIdx;
    return rhythm.map(([s, l], i) => {
      if (i > 0) idx += pick([-2, -1, -1, 1, 1, 1, 2, 0]);
      if (i === rhythm.length - 1 && endIdx != null) idx = endIdx;
      idx = Math.max(-2, Math.min(P.mel.length * 2 - 1, idx));
      return [s, l, idx];
    });
  }
  function newSong() {
    const L = P.mel.length;
    const A = makePhrase(L + Math.floor(Math.random() * 3), pick(RHYTHMS), null);
    const A2 = A.map((n, i) => i === A.length - 1 ? [n[0], n[1], L + 2] : n);
    const B = makePhrase(L + 3, pick(RHYTHMS), L);
    song = { parts: [A, A2, B, A] };
  }

  function schedule(t) {
    const s16 = step % 16, barN = Math.floor(step / 16), beat = 60 / P.bpm, sdur = beat / 4;
    const ch = chordOf(P.prog[barN % P.prog.length]);
    if (s16 === 0 && P.pad) pad(ch, t, beat * 4);
    if (P.kick[s16] === 'x') kick(t);
    if (P.tabla[s16] && P.tabla[s16] !== '.') tabla(P.tabla[s16], t + (s16 % 2 ? sdur * 0.1 : 0));
    if (P.keys && P.keys[s16] === 'x') ch.slice(0, 3).forEach((n, i) => keys(n + 12, t + i * 0.015, 0.8));
    if (P.pluck && P.pluck[s16] === 'x') pluck(ch[(s16 / 2 | 0) % 4] + 24, t, P.bell ? 0.8 : 0.7);
    if (P.bass[s16] === 'x') bass(ch[0], t, sdur * 3);
    if (P.drone && s16 % 8 === 0) drone(t);
    // the tune: 8 bars of melody, then 4 bars of rest, on an eighth-note grid
    if (s16 % 2 === 0) {
      const pos = barN % 12;
      if (pos === 0 && s16 === 0) newSong();
      if (song && pos < 8) {
        const ph = song.parts[Math.floor(pos / 2)], e8 = (pos % 2) * 8 + s16 / 2;
        for (const [s, l, idx] of ph) if (s === e8) lead(melNote(idx), t, l * sdur * 2 * 0.95);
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
      step = 0; song = null;
      nextT = ctx.currentTime + 0.1;
      if (!timer) timer = setInterval(tick, 60);
    },
    // test hook: schedule the first `sec` seconds at once (for offline rendering)
    prerender(sec) { const beat = 60 / P.bpm; while (nextT < sec) { schedule(nextT); nextT += beat / 4 } },
    setOn(on) { bus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.4) },
    stop() { clearInterval(timer); timer = null },
    chimeFreq(k) { return mtof(melNote(k) + 12) },
  };
}
