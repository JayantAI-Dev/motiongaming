// A road band made in WebAudio: dhol, bass, a fuzzy guitar and a shehnai that slides.
// The tunes lean on half steps (Bhairav, Bhairavi, Kirwani, Todi colours) and on slides. A five-note scale with no
// half steps, plucked cleanly, sounds like a Chinese guzheng, so don't go back to that. No hiss of hats running all the time.
// One token per half beat: S r R g G M m P d D n N, ' octave up, , octave down, ~ slide in, - let it ring, . rest
const J = { S: 0, r: 1, R: 2, g: 3, G: 4, M: 5, m: 6, P: 7, d: 8, D: 9, n: 10, N: 11 };
const T = {
  konkan: { sa: 110, bpm: 140, riff: 'S S . S G . M . S S . S r . S N,', bass: 'S S S S S S M M S S S S r r S N,', tune: `S' - ~N d P - M G  M ~P d P M - G -  r - G M ~P - d P  M G ~r - S - - -
    P d ~N S' - r' S' N  d ~P - M G M P -  G M P d ~N - S' -  r' S' N d ~P - - -` },
  thar: { sa: 98, bpm: 132, riff: 'S . S g . S n, . S . S M . g S .', bass: 'S . S S g g n, n, S . S S M M g S', tune: `P - ~d P M - g -  M P ~n d P - - -  S' - ~n d P M ~P -  g M g ~r S - - -
    S g M P ~d - n S'  g' - ~r' S' n - d P  M ~P d P M g r -  g ~M g r S - - -` },
  night: { sa: 103.8, bpm: 146, riff: 'S . S S . g . r S . S S . d, . N,', bass: 'S S S S g g r r S S S S d, d, N, N,', tune: `S - g - ~P - d P  M g ~M - R - - -  P d ~N S' - N d P  M P ~d - P - - -
    S' N ~d P M - g -  M ~P d N S' - - -  g' - R' S' N d P M  g ~M g R S - - -` },
  ghats: { sa: 92.5, bpm: 126, riff: 'S . . S r . S . S . . S g . r .', bass: 'S . S S r r S S S . S S g g r r', tune: `g - ~r S - r g M  P - ~d P M - g -  P d ~n d P M g M  ~g - r - S - - -
    n - ~d P M P d n  S' - ~r' S' n d P -  M P ~d P M g r g  M ~g r - S - - -` },
  ladakh: { sa: 123.5, bpm: 150, riff: 'S S P, S . S r . S S P, S . G . r', bass: 'S S S S S S r r S S S S G G r r', tune: `S - G M ~P - - -  d - P M ~G - - -  P d ~N - S' - N d  ~P - M G M - - -
    S' - r' S' ~N - d -  P M ~P d N - S' -  G' - ~r' S' N d P M  G ~M G r S - - -` } };
const val = c => c === '.' ? null : 2 ** ((J[c[0]] + (c[1] === "'" ? 12 : c[1] === ',' ? -12 : 0)) / 12);
for (const g of Object.values(T)) { g.R = g.riff.split(' ').map(val); g.B = g.bass.split(' ').map(val); let last = 1; const k = g.tune.trim().split(/\s+/); g.L = k.map((s, i) => { if (s === '-' || s === '.') return null; const sl = s[0] === '~', r = val(sl ? s.slice(1) : s); let n = 1; while (k[i + n] === '-') n++; const o = { r, from: sl ? last : r, n }; last = r; return o }) }
export const beat = (id, heat) => 30 / (T[id].bpm * (heat ? 1.05 : 1));
let fuzz = null; const curve = () => { if (fuzz) return fuzz; fuzz = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; fuzz[i] = Math.tanh(x * 7) * .8 } return fuzz };
function osc(ac, to, type, f, t, d, v, from = f, a = .004) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); if (from !== f) o.frequency.exponentialRampToValueAtTime(f, t + .08); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d * .7)); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .02) }
// power chord through a small amplifier
function guitar(ac, to, f, t, d, v) { const s = ac.createWaveShaper(), l = ac.createBiquadFilter(), g = ac.createGain(); s.curve = curve(); l.type = 'lowpass'; l.frequency.setValueAtTime(2600, t); l.frequency.exponentialRampToValueAtTime(900, t + d); l.Q.value = .9; g.gain.value = v; for (const m of [1, 1.498, 2.004]) osc(ac, s, 'sawtooth', f * m, t, d, .16); s.connect(l); l.connect(g); g.connect(to) }
function shehnai(ac, to, f, t, d, v, from) { const l = ac.createBiquadFilter(), g = ac.createGain(); l.type = 'bandpass'; l.frequency.value = 1700; l.Q.value = .7; g.gain.value = v; const o = ac.createOscillator(), o2 = ac.createOscillator(), e = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; for (const [x, m] of [[o, 1], [o2, 1.003]]) { x.frequency.setValueAtTime(from * m, t); x.frequency.exponentialRampToValueAtTime(f * m, t + .07); x.connect(e) } vib.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(d > .4 ? f * .011 : 0, t + d * .6); vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.5, t + .03); e.gain.setValueAtTime(.42, t + d * .85); e.gain.linearRampToValueAtTime(0, t + d); e.connect(l); l.connect(g); g.connect(to); for (const x of [o, o2, vib]) { x.start(t); x.stop(t + d + .02) } }
// dhol: a deep left head that bends, and a sharp stick on the right
const low = (ac, to, t, v) => { osc(ac, to, 'sine', 58, t, .26, v, 128, .002); osc(ac, to, 'triangle', 120, t, .05, v * .5, 220, .001) }, tak = (ac, to, t, v) => { osc(ac, to, 'triangle', 430, t, .07, v * .55, 640, .001); osc(ac, to, 'square', 1240, t, .022, v * .14, 1700, .001) };
const DHOL = 'D.tkDtkt D.tkDtkk'.replace(' ', ''), HOT = 'DttkDtkt DtktDDkk'.replace(' ', '');
export function step(ac, to, id, n, t, b, heat) {
  const g = T[id], s = n % 16, bar = (n / 16) | 0, sec = bar % 12, w = (heat ? HOT : DHOL)[s], h = b / 2; if (sec !== 11) { if (w === 'D') low(ac, to, t, .85); else if (w !== '.') tak(ac, to, t, w === 'k' ? .32 : .5); if (heat || s % 4 === 2) tak(ac, to, t + h, .16) } else { if (s % 2 === 0 || s > 11) { low(ac, to, t, .7); tak(ac, to, t + h, .4) } }
  if (s % 8 === 4) { osc(ac, to, 'triangle', 190, t, .13, .5, 330, .001); tak(ac, to, t, .7) }      // the clap of the beat
  if (g.B[s] && sec !== 11) osc(ac, to, 'triangle', g.sa / 2 * g.B[s], t, b * .92, .55); if (g.R[s] && (sec > 1 || heat) && sec !== 11) guitar(ac, to, g.sa * g.R[s], t, b * (g.R[(s + 1) % 16] ? .82 : 1.7), heat ? .20 : .15);
  if (sec >= 4 && sec < 12) { const i = ((sec - 4) * 16 + s) % g.L.length, e = g.L[i]; if (e) shehnai(ac, to, g.sa * 4 * e.r, t, Math.max(.16, e.n * b * .95), sec > 7 || heat ? .30 : .24, g.sa * 4 * e.from) }
}
// closing phrase: a rising run with three strokes for a win, a slow fall for a loss
export function finish(ac, to, id, won) { const g = T[id] || T.konkan, t = ac.currentTime + .03, w = (won ? "S r G M P N S'" : 'P M g r S').split(' ').map(val), q = won ? .09 : .24; w.forEach((r, i) => { const e = i === w.length - 1; shehnai(ac, to, g.sa * 4 * r, t + i * q, e ? 1.5 : q * 1.1, .4, g.sa * 4 * w[Math.max(0, i - 1)]) }); const T0 = t + w.length * q - q; if (won) for (let k = 0; k < 3; k++) { low(ac, to, T0 + k * .28, .9); tak(ac, to, T0 + k * .28 + .1, .6) } guitar(ac, to, g.sa, T0, 1.4, .3) }
