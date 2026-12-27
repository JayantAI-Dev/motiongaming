// All sound is made here with WebAudio: the rotor, the fire, water, the radio, and a small band that leans in when the fire grows.
// No constant noise beds: on a phone speaker that turns into hiss. The fire is single cracks, the rotor is a low hum that beats.
let ac = null, out = null, mus = null, sfx = null, nb = null, on = store('sound') !== '0', mOn = store('music') !== '0'; const R = Math.random;
function store(k, v) { try { if (v === undefined) return localStorage.getItem('to-' + k); localStorage.setItem('to-' + k, v) } catch (e) { return null } }
const src = b => { const n = ac.createBufferSource(); n.buffer = b || nb; return n }, pn = x => { if (!ac.createStereoPanner) return ac.createGain(); const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x)); return p };
function env(g, t, v, a, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d) }
function tone(t, f, d, v, type = 'sine', drop = 1, to = sfx, a = .003) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (drop !== 1) o.frequency.exponentialRampToValueAtTime(f * drop, t + d); env(g, t, v, a, d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + a + .03) }
function burst(t, d, v, f, q, f2, x = 0, to = sfx, a = .002) { const n = src(), b = ac.createBiquadFilter(), g = ac.createGain(), p = pn(x); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, v, a, d); n.loop = true; n.connect(b); b.connect(g); g.connect(p); p.connect(to); n.start(t, R() * .7); n.stop(t + d + a + .03) }
function thump(t, f, v, d, to = sfx) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 2.4, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); env(g, t, v, .002, d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .05) }
const bell = (t, f, v, to = sfx) => { for (const [m, a, d] of [[1, 1, .5], [2.76, .2, .2], [5.4, .06, .08]]) tone(t, f * m, d, v * a, 'sine', 1, to) };
// ---- the band: cellos, held strings, a frame drum and a horn for the tune.
// Full seven-note scales over real chord changes. No plucked strings and no five-note tunes: together they sounded like a Chinese zither.
// Chords are [semitones above the root, minor?]; the tune is [semitones, length in eighths], null rests. Eight bars each.
const TUNE = {
  neelam: { root: 146.8, bpm: 92, ch: [[0], [7], [9, 1], [5], [0], [4, 1], [5], [7]],
    tune: [[4, 3], [5, 1], [7, 4], [11, 3], [9, 1], [7, 4], [12, 4], [11, 2], [9, 2], [9, 6], [null, 2], [7, 3], [9, 1], [12, 4], [11, 3], [7, 1], [4, 4], [9, 2], [7, 2], [5, 2], [4, 2], [2, 6], [null, 2]] },
  hathi: { root: 130.8, bpm: 96, ch: [[0, 1], [5], [10], [3], [0, 1], [5], [7, 1], [0, 1]],
    tune: [[0, 2], [2, 2], [3, 4], [9, 3], [7, 1], [5, 4], [5, 2], [7, 2], [10, 4], [7, 6], [null, 2], [12, 3], [10, 1], [7, 4], [9, 3], [7, 1], [5, 2], [3, 2], [2, 4], [5, 2], [2, 2], [0, 6], [null, 2]] },
  lal: { root: 138.6, bpm: 104, ch: [[0, 1], [8], [5, 1], [7], [0, 1], [3], [8], [7]],
    tune: [[7, 4], [8, 2], [7, 2], [12, 6], [null, 2], [5, 2], [7, 2], [8, 4], [11, 6], [null, 2], [15, 4], [14, 2], [12, 2], [15, 3], [14, 1], [10, 4], [12, 2], [8, 2], [3, 4], [2, 2], [-1, 2], [2, 2], [null, 2]] },
  kaali: { root: 123.5, bpm: 108, ch: [[0, 1], [0, 1], [8], [10], [5, 1], [3], [8], [7]],
    tune: [[0, 6], [2, 1], [3, 1], [7, 6], [null, 2], [12, 4], [10, 2], [8, 2], [10, 4], [14, 4], [12, 3], [8, 1], [5, 4], [7, 2], [10, 2], [15, 4], [12, 2], [15, 2], [14, 2], [12, 2], [11, 6], [null, 2]] },
};
let M = null, hot = 0, eng = null; const hz = (st, o = 0) => M.root * 2 ** (st / 12 + o);
// one filtered voice; every note opens and closes its own filter, like a player leaning into it
function voice(t, f, d, v, { type = 'sawtooth', lo = 300, hi = 1400, at = .01, det = .003, vib = 0, x = 0, to = mus } = {}) {
  const g = ac.createGain(), l = ac.createBiquadFilter(), p = pn(x); l.type = 'lowpass'; l.Q.value = .8; l.frequency.setValueAtTime(lo, t); l.frequency.linearRampToValueAtTime(hi, t + at * 1.5); l.frequency.exponentialRampToValueAtTime(lo, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.setValueAtTime(v, t + Math.max(at, d * .6)); g.gain.linearRampToValueAtTime(0, t + d);
  for (const e of [-det, det]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f * (1 + e); if (vib && d > .4) { const w = ac.createOscillator(), wg = ac.createGain(); w.frequency.value = 5.2; wg.gain.setValueAtTime(0, t + .2); wg.gain.linearRampToValueAtTime(f * vib, t + .5); w.connect(wg); wg.connect(o.frequency); w.start(t); w.stop(t + d + .02) } o.connect(l); o.start(t); o.stop(t + d + .02) }
  l.connect(g); g.connect(p); p.connect(to);
}
const drum = (t, v, f = 62) => { thump(t, f, v, .34, mus); burst(t, .03, v * .3, 700, .9, 300, 0, mus) }, tap = (t, v, x = .3) => burst(t, .045, v, 1500, 1.4, 900, x, mus);
export function tick(at) {
  const now = at ?? ac.currentTime; if (!M) return; if (now > M.t + .5) M.t = now + .05; while (M.t < now + .22) {
    const s = M.s, t = M.t, q = 60 / M.bpm / 4, st = s % 16, bar = s >> 4, h = hot, sec = (bar >> 3) % 2, [r, mi] = M.ch[bar % 8], tri = [r, r + (mi ? 3 : 4), r + 7], low = r > 7 ? r - 12 : r;
    if (st === 0) { tri.forEach((k, i) => voice(t, hz(k), q * 17, .030 + h * .010, { lo: 380, hi: 850 + h * 800, at: q * 6, det: .005, x: (i - 1) * .55 })); voice(t, hz(low, -1), q * 15.5, .075, { lo: 160, hi: 520, at: q * 2, det: .002 }) }   // held strings and a cello under them
    if (h > .3 && st % 2 === 0) voice(t, hz([low, low + 12, low + 7, low + 12][(st >> 1) % 4], -1), q * 1.7, .045 + h * .045, { lo: 220, hi: 700 + h * 1300, at: .012, det: .002, x: -.2 });   // the cellos start to run
    if (h > .62 && st % 2 === 0) voice(t, hz(tri[[2, 1, 0, 1][(st >> 1) % 4]], 1), q * 1.2, .022 + h * .018, { lo: 700, hi: 2800, at: .008, x: st % 4 ? .45 : -.45 });
    if (st === 0 || h > .2 && st === 10) drum(t, .22 + h * .22); if (h > .2 && [4, 7, 12, 14].includes(st)) tap(t, .05 + h * .08, st === 7 ? -.4 : .3); if (h > .5 && st === 6) drum(t, .12 + h * .14, 84);
    if (h > .5 && bar % 4 === 3 && st >= 12) drum(t, .14 + (st - 12) * .05, 96 - (st - 12) * 8);
    if (s % 128 === 0) { M.n = 0; M.nt = s } if (s === M.nt) { const n = M.tune[M.n++ % M.tune.length], d = n[1] * q * 2; M.nt += n[1] * 2; if (n[0] != null && (!sec || h > .5)) { voice(t, hz(n[0], h > .6 ? 1 : 0), d * .97, .10 + h * .03, { lo: 480, hi: 1700 + h * 1200, at: .07, det: .0025, vib: .005 }); voice(t, hz(n[0], 1), d * .97, .028 + h * .02, { type: 'triangle', lo: 800, hi: 2000, at: .09, det: .001, vib: .006 }) } }   // the horn, with a flute above it
    M.s++; M.t += q
  }
}
const S = f => (...a) => { if (ac) f(ac.currentTime, ...a) };
export const audio = {
  get on() { return on }, set on(v) { on = v; store('sound', v ? '1' : '0'); if (out) out.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .05) }, get music() { return mOn }, set music(v) { mOn = v; store('music', v ? '1' : '0'); if (mus) mus.gain.setTargetAtTime(v ? .62 : 0, ac.currentTime, .1) },
  unlock() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.init(new C()); setInterval(() => tick(), 60) } if (ac.state === 'suspended') ac.resume() },
  init(c) { ac = c; out = ac.createGain(); out.gain.value = on ? .8 : 0; const k = ac.createDynamicsCompressor(); k.threshold.value = -15; k.ratio.value = 5; out.connect(k); k.connect(ac.destination); mus = ac.createGain(); mus.gain.value = mOn ? .62 : 0; mus.connect(out); sfx = ac.createGain(); sfx.connect(out); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; if (this.want) this.play(this.want) },
  // plays into an offline context, to listen to a tune without the game
  render(c, place, sec, h) { this.init(c); hot = h; this.play(place); M.t = .05; while (M.t < sec) tick(M.t) },
  play(p) { this.want = p; if (!ac) return; if (M && M.id === p) return; M = { id: p, ...TUNE[p], s: 0, n: 0, nt: 0, t: ac.currentTime + .1 } }, stop() { M = null; this.want = null }, heat(v) { hot += (v - hot) * .02 },
  // the rotor: a low hum whose loudness beats with the blades. v how close, b how hard it works
  engine(v, b) { if (!ac) return; if (!eng) { const g = ac.createGain(), am = ac.createGain(), l = ac.createBiquadFilter(), lfo = ac.createOscillator(), lg = ac.createGain(); l.type = 'lowpass'; l.frequency.value = 240; g.gain.value = 0; am.gain.value = .5; lfo.type = 'sawtooth'; lfo.frequency.value = 11; lg.gain.value = -.5; lfo.connect(lg); lg.connect(am.gain); const o = [[1, 1], [1.502, .5], [2.01, .4]].map(([k, a]) => { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.value = 58 * k; og.gain.value = a; o.connect(og); og.connect(l); o.start(); return [o, k] }); lfo.start(); l.connect(am); am.connect(g); g.connect(sfx); eng = { g, o, lfo } } const t = ac.currentTime; eng.g.gain.setTargetAtTime(v * (.10 + b * .07), t, .25); eng.lfo.frequency.setTargetAtTime(10.5 + b * 2.4, t, .4); for (const [o, k] of eng.o) o.frequency.setTargetAtTime((54 + b * 12) * k, t, .4) },
  crack: S((t, v, x) => { burst(t, .02 + R() * .04, v * (.10 + R() * .16), 900 + R() * 1900, 1.6, 400, x); if (R() < .16) thump(t, 70 + R() * 40, v * .18, .12) }),
  gulp: S((t, k) => { tone(t, 260 + k * 420 + R() * 60, .09, .10, 'sine', 1.7); if (R() < .4) burst(t, .1, .08, 700, 1, 1500) }), dip: S(t => { burst(t, .35, .30, 900, .7, 260, 0, sfx, .01); thump(t, 90, .3, .2) }), full: S(t => { [587, 880].forEach((f, i) => bell(t + i * .08, f, .12)) }),
  pour: S(t => { burst(t, .9, .30, 1400, .6, 420, 0, sfx, .08); thump(t, 74, .25, .3) }), hiss: S((t, v, x) => burst(t, .5 + R() * .5, v * .20, 2600, .5, 900, x, sfx, .04)), empty: S(t => tone(t, 190, .07, .1, 'triangle', .8)),
  whoosh: S((t, v, x) => { burst(t, .8, v * .3, 260, .8, 700, x, sfx, .2); thump(t + .1, 48, v * .4, .5) }), alarm: S(t => { for (const d of [0, .16]) tone(t + d, 740, .10, .10, 'square', .96) }), hot: S(t => { for (const d of [0, .14, .28]) tone(t + d, 520, .09, .11, 'square', .9) }),
  windup: S(t => { burst(t, 1.6, .16, 380, 2.2, 900, -.5, sfx, .5); burst(t + .4, 1.4, .14, 300, 2.2, 760, .5, sfx, .5) }), boom: S((t, s = .5, x = 0) => { thump(t, 34 + 16 * (1 - s), .5 + s * .45, .45 + s * .8); burst(t, .35 + s * .8, .30 + s * .35, 620, .6, 110, x) }),
  up: S((t, n) => { [523, 659, 784, 988][n % 4] && bell(t, [523, 659, 784, 988][(n - 1) % 4], .16) }), safe: S(t => { [523, 659, 784].forEach((f, i) => bell(t + i * .07, f, .13)) }), trumpet: S(t => { for (const [d, f] of [[0, 420], [.45, 520]]) { voice(t + d, f, .7, .10, { lo: 700, hi: 2600, at: .08, det: .012, vib: .03, to: sfx }) } }), horn: S(t => { for (const f of [311, 392]) tone(t, f, .35, .10, 'sawtooth', 1, sfx, .02) }),
  bark: S((t, x) => { burst(t, .3, .16, 500, .8, 160, x); thump(t, 60, .3, .4) }), rainOn: S(t => { for (let i = 0; i < 60; i++) burst(t + i * .05 + R() * .05, .03, .03 + i * .0012, 2600 + R() * 2600, 2, undefined, R() * 2 - 1) }), drip: S(() => burst(ac.currentTime + R() * .1, .025, .05, 2400 + R() * 2800, 2.5, undefined, R() * 2 - 1)),
  radio: S(t => { tone(t, 1050, .03, .035, 'square'); tone(t + .05, 1400, .03, .035, 'square') }), ui: S(t => tone(t, 440, .05, .12, 'triangle', .85)), star: S((t, i = 0) => { [587, 740, 880].slice(0, i + 1).forEach((f, k) => bell(t + k * .07, f, .17)) }), thunder: S(t => { for (let i = 0; i < 7; i++) thump(t + .5 + i * .13 + R() * .1, 40 + R() * 18, .34 * (1 - i * .1), .7) }),
  win: S((t, w) => { (w ? [[0, 0], [4, .18], [7, .36], [11, .54], [12, .8], [16, .8]] : [[7, 0], [5, .25], [3, .5], [0, .8]]).forEach(([k, d]) => voice(t + d, 293.7 * 2 ** (k / 12), w ? 1.3 : .9, .08, { lo: 500, hi: 2200, at: .04, det: .003, vib: .005, to: sfx })) }),
};
