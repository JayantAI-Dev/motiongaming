// The music: written tunes in four ragas, on a bansuri flute and a sitar with slides between notes, over a tanpura and tabla.
// Every tune leans on the half steps of its raga and on meend (the slide). A five-note scale with no half steps,
// plucked cleanly, sounds like a Chinese guzheng, so don't go back to that.
//
// Notation, one token per half beat: S r R g G M m P d D n N, ' = octave up, , = octave down,
// ~ = slide in from the note before, - = let it ring.
const J = { S: 1, r: 16 / 15, R: 9 / 8, g: 6 / 5, G: 5 / 4, M: 4 / 3, m: 45 / 32, P: 3 / 2, d: 8 / 5, D: 5 / 3, n: 16 / 9, N: 15 / 8 };
const T = {
  // Bhairav: the raga of first light, over still water
  lake: { sa: 196, bpm: [66, 104], lead: 'flute', tune: `G - ~M - ~r - S -  S r G M ~P - - -  ~d - P - ~M G - -  G M ~G r ~S - - -
    P - ~d - N - S' -  N S' ~r' - S' - N d  ~P - M P ~d P M G  ~M G ~r - S - - -` },
  // Desh: rain in the hills, water coming down
  gorge: { sa: 185, bpm: [82, 116], lead: 'flute', tune: `R - M P ~N - S' -  N S' ~n D P - - -  M P D ~M G R G -  ~S - N, S R - - -
    R M P N ~S' - R' -  N S' ~R' n ~D P M -  P D ~M G R - G S  ~R - ~N, - S - - -` },
  // Kafi: a boat song
  sea: { sa: 174.6, bpm: [92, 122], lead: 'sitar', tune: `S R ~g - M P - -  M P D ~n - D P -  M P ~g - R g M P  ~M g R S ~R - - -
    P M P n - S' - -  n S' ~R' ~g' R' S' n D  P D ~n D P M g R  ~g M ~g R S - - -` },
  // Kirwani, low and slow: the black pool
  night: { sa: 155.6, bpm: [58, 112], lead: 'flute', tune: `S - ~R - g - ~R -  S - N, - ~S - - -  g M ~P - ~d - P -  M - ~g - R - - -
    P - d N ~S' - - -  N - ~d - P - ~M -  g M P ~M g - R -  ~N, - ~R - S - - -` },
};
for (const k in T) {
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
  if (e) { const o = { from: sa * e.from, dur: Math.max(.5, e.len * b + .35), sway: e.len > 1 ? .007 : 0 };
    if (g.lead === 'flute') flute(ac, to, sa * 2 * e.r, t, e.len * b * .98, heat ? .11 : .13, sa * 2 * e.from); if (g.lead === 'sitar' || heat) sitar(ac, to, sa * e.r, t, heat ? .26 : .30, o);
  } else if (heat && s % 2 === 1) { sitar(ac, to, sa * 2, t, .06, { dur: .5 }); sitar(ac, to, sa * 4, t + .012, .05, { dur: .5 }) }
  const v = heat ? .5 : .20; if (heat || i >= 32 || g.lead === 'sitar') bol(ac, to, sa, (bar % 4 === 3 ? TURN : THEKA)[s], t, v * (s === 0 ? 1 : s === 4 ? .8 : .65));
  if (heat && s % 2 === 0) bol(ac, to, sa, 'te', t + b / 2, v * .3);
}

// closing phrase after a duel: a rising run with three drum strokes for a win, a slow fall for a loss
export function finish(ac, to, id, won) {
  const g = T[id] || T.lake, sa = g.sa, t = ac.currentTime + .02, w = won ? "S G M P N S'" : 'P M G r S', rs = w.split(' ').map(c => J[c[0]] * (c[1] ? 2 : 1)), q = won ? .11 : .24;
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
// bansuri: a soft reed-less flute that glides between notes, with breath and a slow shake on the long ones
let breath = null; function flute(ac, to, f, t, d, v, from) {
  const g = ac.createGain(), a = .05, o1 = ac.createOscillator(), o2 = ac.createOscillator(), o3 = ac.createOscillator(), k2 = ac.createGain(), k3 = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain(); o1.type = 'sine'; o2.type = 'sine'; o3.type = 'triangle'; k2.gain.value = .20; k3.gain.value = .10; lf.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(d > .5 ? f * .009 : 0, t + Math.min(d, .6));
  for (const [o, m] of [[o1, 1], [o2, 2], [o3, 3]]) { o.frequency.setValueAtTime(from * m, t); if (from !== f) o.frequency.setValueAtTime(from * m, t + .04); o.frequency.exponentialRampToValueAtTime(f * m, t + (from !== f ? .20 : .02)); lg.connect(o.frequency); o.start(t); o.stop(t + d + .16) } lf.connect(lg); lf.start(t); lf.stop(t + d + .16); o1.connect(g); o2.connect(k2); k2.connect(g); o3.connect(k3); k3.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.linearRampToValueAtTime(v * .8, t + Math.max(a + .01, d - .04)); g.gain.linearRampToValueAtTime(0, t + d + .14); g.connect(to);
  if (!breath) { breath = ac.createBuffer(1, SR, SR); const q = breath.getChannelData(0); for (let i = 0; i < SR; i++) q[i] = Math.random() * 2 - 1 } const n = ac.createBufferSource(), b = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = breath; n.loop = true; b.type = 'bandpass'; b.frequency.value = f * 2; b.Q.value = 3; ng.gain.setValueAtTime(v * .30, t); ng.gain.exponentialRampToValueAtTime(v * .05, t + .12); ng.gain.linearRampToValueAtTime(0, t + d); n.connect(b); b.connect(ng); ng.connect(to); n.start(t); n.stop(t + d + .02);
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
