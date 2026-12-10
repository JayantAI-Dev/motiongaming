// Sound: clean tones only (no noise, no hiss). Music is a light beat whose tempo follows your steps.
export function createAudio() {
  let ctx = null, master, musicBus, sfxBus;
  let musicOn = localStorage.getItem('b11-music') !== '0', sfxOn = localStorage.getItem('b11-sfx') !== '0';
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.32 : 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 0.7 : 0; sfxBus.connect(master);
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
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  let coinI = 0, coinT = 0;

  // ---------- music: 4-bar loop I–V–vi–IV in D major, tempo follows cadence
  const CH = [[62, 66, 69], [69, 73, 76], [71, 74, 78], [67, 71, 74]];
  const BASS = [38, 45, 47, 43];
  let playing = false, nextT = 0, beat = 0, bpm = 140, timer = null;
  function sched() {
    if (!ctx || !playing) return;
    while (nextT < ctx.currentTime + 0.25) {
      const bar = Math.floor(beat / 4) % 4, b = beat % 4, sp = 60 / bpm;
      // kick on every beat: a pitched sine drop
      tone(140, nextT, 0.22, { f2: 45, vol: 0.55, bus: musicBus });
      // bass on the off-beat
      tone(N(BASS[bar]), nextT + sp / 2, sp * 0.45, { type: 'triangle', vol: 0.32, bus: musicBus });
      // plucked arpeggio, eighth notes
      for (let h = 0; h < 2; h++) {
        const ch = CH[bar], n = ch[(b * 2 + h) % 3] + ((b * 2 + h) % 6 >= 3 ? 12 : 0);
        tone(N(n), nextT + h * sp / 2, sp * 0.4, { type: 'triangle', vol: 0.09, bus: musicBus, attack: 0.004 });
      }
      // soft chord pad at the start of each bar
      if (b === 0) for (const n of CH[bar]) tone(N(n - 12), nextT, sp * 3.8, { type: 'sine', vol: 0.05, bus: musicBus, attack: 0.15 });
      // tick on beats 2 & 4 (a short high sine, not noise)
      if (b % 2 === 1) tone(2400, nextT, 0.03, { vol: 0.04, bus: musicBus, attack: 0.001 });
      nextT += sp; beat++;
    }
  }
  return {
    init,
    get musicOn() { return musicOn }, get sfxOn() { return sfxOn },
    setMusic(v) { musicOn = v; localStorage.setItem('b11-music', v ? '1' : '0'); if (musicBus) musicBus.gain.setTargetAtTime(v ? 0.32 : 0, ctx.currentTime, 0.1) },
    setSfx(v) { sfxOn = v; localStorage.setItem('b11-sfx', v ? '1' : '0'); if (sfxBus) sfxBus.gain.setTargetAtTime(v ? 0.7 : 0, ctx.currentTime, 0.05) },
    startMusic() { init(); if (!ctx || playing) return; playing = true; nextT = ctx.currentTime + 0.1; beat = 0; timer = setInterval(sched, 60) },
    stopMusic() { playing = false; clearInterval(timer) },
    // tempo follows your cadence (one beat per step), kept in a comfortable range
    setTempo(spm) { const target = spm > 60 ? Math.max(96, Math.min(184, spm)) : 128; bpm += (target - bpm) * 0.08 },
    coin() {
      if (!ctx) return; const t = ctx.currentTime;
      if (t - coinT > 0.9) coinI = 0; coinT = t;
      const n = 84 + PENTA[Math.min(coinI++, PENTA.length - 1)];
      tone(N(n), t, 0.12, { type: 'triangle', vol: 0.18 }); tone(N(n + 7), t + 0.05, 0.14, { vol: 0.12 });
    },
    step() { if (ctx) tone(190, ctx.currentTime, 0.05, { f2: 120, vol: 0.06 }) },
    jump() { if (ctx) tone(320, ctx.currentTime, 0.18, { f2: 760, type: 'triangle', vol: 0.15 }) },
    duck() { if (ctx) tone(520, ctx.currentTime, 0.16, { f2: 220, type: 'triangle', vol: 0.12 }) },
    lane() { if (ctx) tone(660, ctx.currentTime, 0.06, { f2: 880, vol: 0.06 }) },
    honk() { if (!ctx) return; const t = ctx.currentTime; for (const d of [0, 0.22]) { tone(415, t + d, 0.18, { type: 'triangle', vol: 0.16 }); tone(523, t + d, 0.18, { type: 'triangle', vol: 0.12 }) } },
    bump() { if (ctx) tone(160, ctx.currentTime, 0.14, { f2: 70, vol: 0.35 }) },
    hit() { if (!ctx) return; const t = ctx.currentTime; tone(130, t, 0.35, { f2: 45, vol: 0.6 }); tone(220, t, 0.2, { f2: 90, type: 'triangle', vol: 0.2 }) },
    power() { if (!ctx) return; const t = ctx.currentTime; [0, 4, 7, 12].forEach((s, i) => tone(N(76 + s), t + i * 0.06, 0.2, { type: 'triangle', vol: 0.14 })) },
    star() { if (!ctx) return; const t = ctx.currentTime; [0, 7, 12, 16].forEach((s, i) => tone(N(81 + s), t + i * 0.07, 0.35, { vol: 0.16 })) },
    badge() { if (!ctx) return; const t = ctx.currentTime; [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach((c, i) => c.forEach(s => tone(N(67 + s), t + i * 0.14, 0.5, { type: 'triangle', vol: 0.1 }))) },
  };
}
