// The music: written tunes in four ragas for a bansuri (bamboo flute) that slides between notes, with sitar, tanpura and tabla.
// Every tune leans on the half steps of its raga and on meend (the slide). A five-note scale with no half steps,
// plucked cleanly, sounds like a Chinese guzheng, so don't go back to that.
//
// Notation, one token per half beat: S r R g G M m P d D n N, ' = octave up, , = octave down,
// ~ = slide in from the note before, - = let it ring.
const J = { S: 1, r: 16 / 15, R: 9 / 8, g: 6 / 5, G: 5 / 4, M: 4 / 3, m: 45 / 32, P: 3 / 2, d: 8 / 5, D: 5 / 3, n: 16 / 9, N: 15 / 8 };
const T = {
  // Bageshri: a still, moonlit night
  baoli: { sa: 174.6, bpm: [66, 92], tune: `n, S ~g - M - g -  M D ~n - D M g -  M g ~R S - n, D, -  n, S M g ~R - S -
    g M D n ~S' - - -  n S' ~g' R' S' - n D  M D n D ~M - g -  M P D g ~R - S -` },
  // Charukeshi: the turning of the stars
  yantra: { sa: 185, bpm: [76, 104], tune: `S R G M ~P - - -  d P ~M G M - G -  R G M P ~d - P -  M G ~R - S - - -
    P d n S' ~R' - S' -  n d ~P - d n S' -  G' R' S' n ~d P M G  R G M G ~R - S -` },
  // Desh: rain in the forest
  bargad: { sa: 196, bpm: [80, 108], tune: `R M P - ~n D P -  M G ~R - G - S -  R M P N ~S' - - -  ~R' n D P M G R -
    N S' ~R' - G' R' S' -  R' n D P ~D M G R  R M P ~n D P M G  ~R - G N, S - - -` },
  // Todi: cold and grave, for the palace with no sound
  mahal: { sa: 155.6, bpm: [60, 96], tune: `S r ~g - r - S -  g m d - ~P - - -  m d N d ~m g r -  g m ~g r S - - -
    m d N S' ~r' - S' -  ~g' r' S' N d - P -  m d ~N d P m g -  r g m g ~r - S -` },
};
export const PLACES = Object.keys(T);
for (const k of PLACES) {
  const g = T[k], tk = g.tune.trim().split(/\s+/); let last = 1; g.seq = [];
  tk.forEach((s, i) => { if (s === '-') { g.seq.push(null); return } const sl = s[0] === '~', c = sl ? s.slice(1) : s, r = J[c[0]] * (c[1] === "'" ? 2 : c[1] === ',' ? .5 : 1); let len = 1; while (tk[i + len] === '-') len++; g.seq.push({ r, from: sl ? last : r, len, c: c[0] }); last = r });
}
export const beat = (id, heat) => 30 / T[id].bpm[heat ? 1 : 0];

// Keherwa, the everyday eight-beat tabla cycle, and a busier turn that closes every fourth round
const THEKA = ['dha', 'ge', 'na', 'ti', 'na', 'ke', 'dhi', 'na'], TURN = ['dha', 'ti', 'te', 'dha', 'ti', 'te', 'dha', 'te'];

// one half beat of music at time t
export function step(ac, to, id, n, t, b, heat) {
  const g = T[id], sa = g.sa, i = n % g.seq.length, s = i % 8, e = g.seq[i], bar = (i / 8) | 0;
  if (n % 8 === 0) tanpura(ac, to, sa, t, b, heat ? .10 : .15);
  if (e) {
    flute(ac, to, sa * 2 * e.r, t, e.len * b * .97, heat ? .11 : .13, sa * 2 * e.from);
    if (heat || s === 0) sitar(ac, to, sa * e.r, t, heat ? .20 : .14, { from: sa * e.from, dur: Math.max(.5, e.len * b + .3), sway: e.len > 1 ? (id === 'mahal' && 'rgd'.includes(e.c) ? .022 : .006) : 0 });
  } else if (heat || s % 4 === 3) { sitar(ac, to, sa * 2, t, .07, { dur: .5 }); sitar(ac, to, sa * 4, t + .012, .06, { dur: .5 }) } // chikari: the high drone strings fill the gaps
  const v = heat ? .5 : .22; bol(ac, to, sa, (bar % 4 === 3 ? TURN : THEKA)[s], t, v * (s === 0 ? 1 : s === 4 ? .8 : .65));
  if (heat && s % 2 === 0) bol(ac, to, sa, 'te', t + b / 2, v * .3);
}

// closing phrase after a duel: a rising run with three drum strokes for a win, a slow fall for a loss
export function finish(ac, to, id, won) {
  const g = T[id] || T.baoli, sa = g.sa, t = ac.currentTime + .02, w = won ? "S G M P N S'" : 'P M G r S', rs = w.split(' ').map(c => J[c[0]] * (c[1] ? 2 : 1)), q = won ? .11 : .24;
  rs.forEach((r, i) => { const end = i === rs.length - 1; sitar(ac, to, sa * r, t + i * q, .5, { from: sa * (end || !won ? rs[Math.max(0, i - 1)] : r), dur: end ? 1.8 : .6, sway: end ? .008 : 0 }) });
  if (won) for (let k = 0; k < 3; k++) { bol(ac, to, sa, 'dha', t + k * .33, .7); bol(ac, to, sa, 'na', t + k * .33 + .11, .4); bol(ac, to, sa, 'na', t + k * .33 + .22, .4) }
}

// ---- instruments ----
const SR = 22050, cache = {};
// A string over a flat, buzzing bridge (jawari): a bright band of overtones sweeps slowly down as the note rings.
function string(ac, f, secs, buzz) {
  const key = f + '/' + buzz; if (cache[key]) return cache[key];
  const L = (SR * secs) | 0, d = new Float32Array(L), N = Math.min(60, Math.floor(9000 / f)), B = 64;
  for (let h = 1; h <= N; h++) {
    const w = 2 * Math.PI * f * h * Math.sqrt(1 + 4e-5 * h * h) / SR, k = 2 * Math.cos(w), pl = Math.abs(Math.sin(h * Math.PI * .13)) / h; let y1 = Math.sin(-w + h), y2 = Math.sin(-2 * w + h), a0 = 0;
    for (let i = 0; i < L; i += B) {
      const t = (i + B) / SR, c = 3 + 19 * Math.exp(-t * 2.1), z = (h - c) / (2.2 + c * .32), a = Math.exp(-t * (1.25 + .05 * h)) * (pl + buzz * .16 * Math.exp(-z * z)), da = (a - a0) / B;
      for (let j = i, m = Math.min(L, i + B); j < m; j++) { const y = k * y1 - y2; y2 = y1; y1 = y; a0 += da; d[j] += y * a0 }
    }
  }
  let mx = 0; for (const x of d) mx = Math.max(mx, Math.abs(x)); for (let i = 0; i < L; i++) d[i] *= Math.min(1, i / 30, (L - i) / 3000) / mx;
  const buf = ac.createBuffer(1, L, SR); buf.copyToChannel(d, 0); return cache[key] = buf;
}
const BASE = [110, 165, 247, 370, 555, 830], near = f => BASE.reduce((a, b) => Math.abs(Math.log(b / f)) < Math.abs(Math.log(a / f)) ? b : a);
// work the strings out ahead of time, one per pause, so a duel never stutters
export function warm(ac) { BASE.forEach((f, i) => setTimeout(() => string(ac, f, 2.4, 1), 40 * i)); setTimeout(() => string(ac, 98, 4, 1.7), 260) }

export function sitar(ac, to, f, t, v, { from = f, dur = 1, sway = 0 } = {}) {
  const b = near(f), n = ac.createBufferSource(), g = ac.createGain(), p = n.playbackRate; n.buffer = string(ac, b, 2.4, 1);
  p.setValueAtTime(from / b, t); let t1 = t + .02;
  if (from !== f) { p.setValueAtTime(from / b, t + .05); t1 = t + .17; p.exponentialRampToValueAtTime(f / b, t1) } else { p.setValueAtTime(f / b * .985, t); p.exponentialRampToValueAtTime(f / b, t1) }
  if (sway) for (let k = 1, x = t1 + .1; x < t + dur - .1; k++, x += .1) p.linearRampToValueAtTime(f / b * (1 + (k % 2 ? sway : -sway * .4)), x);
  g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); n.connect(g); g.connect(to); n.start(t); n.stop(t + dur + .02);
}
// four slow strings: Pa, Sa, Sa, low Sa
function tanpura(ac, to, sa, t, b, v) { [.75, 1, 1.002, .5].forEach((r, i) => { const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = string(ac, 98, 4, 1.7); n.playbackRate.value = sa * r / 98; g.gain.value = v; n.connect(g); g.connect(to); n.start(t + i * b * 2) }) }
// bamboo flute: nearly a pure tone, a breath of noise at the start of each note, and a slow shake that grows as the note is held
let air = null;
export function flute(ac, to, f, t, d, v, from = f) {
  const g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setTargetAtTime(v * .8, t + .08, .3); g.gain.setTargetAtTime(0, t + d, .05); g.connect(to); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(d > .5 ? f * .009 : 0, t + Math.min(d, .7)); l.connect(lg); l.start(t); l.stop(t + d + .3);
  for (const [m, k] of [[1, 1], [2, .22], [3, .07]]) { const o = ac.createOscillator(), q = ac.createGain(); q.gain.value = k; o.frequency.setValueAtTime(from * m, t); if (from !== f) o.frequency.exponentialRampToValueAtTime(f * m, t + .13); lg.connect(o.frequency); o.connect(q); q.connect(g); o.start(t); o.stop(t + d + .3) }
  if (!air) { air = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const a = air.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1 } const n = ac.createBufferSource(), b = ac.createBiquadFilter(), h = ac.createGain(); n.buffer = air; b.type = 'bandpass'; b.frequency.value = f * 2; b.Q.value = 3; h.gain.setValueAtTime(v * .55, t); h.gain.exponentialRampToValueAtTime(.0004, t + .14); n.connect(b); b.connect(h); h.connect(to); n.start(t); n.stop(t + .16);
}
// harmonium
function reed(ac, to, f, t, d, v, from) {
  const g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 2600; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .04); g.gain.setValueAtTime(v, t + d - .04); g.gain.linearRampToValueAtTime(0, t + d + .03); l.connect(g); g.connect(to);
  for (const m of [1, 1.004, 2]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(from * m, t); o.frequency.exponentialRampToValueAtTime(f * m, t + .07); o.connect(l); o.start(t); o.stop(t + d + .04) }
}
// tabla strokes. The right drum rings at the high Sa; the left one swells upwards in pitch under the wrist.
function bol(ac, to, sa, w, t, v) {
  const hit = (f, d, k, type = 'sine') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .002); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .01) }, f = sa * 2;
  if (w === 'na' || w === 'dha') { hit(f, .22, .20); hit(f * 2, .30, .26); hit(f * 3, .22, .20); hit(f * 4, .12, .08); hit(1900, .012, .3, 'triangle') }
  if (w === 'ti' || w === 'dhi') { hit(f, .42, .42); hit(f * 2, .16, .08) }
  if (w === 'te') { hit(620, .035, .4, 'triangle'); hit(1430, .02, .25, 'triangle') }
  if (w === 'ke') { hit(240, .045, .5, 'triangle'); hit(900, .02, .25, 'triangle') }
  if (w === 'ge' || w === 'dha' || w === 'dhi') for (const [m, k] of [[1, .75], [2, .22]]) { const o = ac.createOscillator(), g = ac.createGain(), p = o.frequency; p.setValueAtTime(112 * m, t); p.exponentialRampToValueAtTime(82 * m, t + .05); p.exponentialRampToValueAtTime(128 * m, t + .26); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + .42); o.connect(g); g.connect(to); o.start(t); o.stop(t + .43) }
}
