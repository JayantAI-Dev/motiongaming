// All sound is made here with WebAudio: water, reel, line, taps and strikes, birds, and the music (music.js). No constant noise bed:
// on a phone speaker that turns into hiss.
import * as mus from './music.js?v=1';
let ac = null, out = null, mg = null, nb = null, on = localStorage.getItem('rr-sound') !== '0', mOn = localStorage.getItem('rr-music') !== '0', sing = null, M = { id: null, n: 0, t: 0, heat: 0, want: null }, tk = 0, bird = 4; const R = Math.random;
export const audio = {
  get on() { return on }, set on(v) { on = v; localStorage.setItem('rr-sound', v ? '1' : '0'); if (out) out.gain.setTargetAtTime(v ? .85 : 0, ac.currentTime, .05) },
  get music() { return mOn }, set music(v) { mOn = v; localStorage.setItem('rr-music', v ? '1' : '0') },
  unlock() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = on ? .85 : 0; const c = ac.createDynamicsCompressor(); c.threshold.value = -16; out.connect(c); c.connect(ac.destination); mg = ac.createGain(); mg.gain.value = .55; mg.connect(out); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; mus.warm(ac) } if (ac.state === 'suspended') ac.resume() },
  // where the music is and whether a fish is on; under = below the surface, where everything is duller
  score(id, heat, under) { M.want = id; M.heat = heat; if (mg) mg.gain.setTargetAtTime(!mOn ? 0 : under ? .30 : .55, ac.currentTime, .25) },
  // called every frame: writes the next moment of music, and lets a bird speak now and then
  tick(dt, place) {
    if (!ac || ac.state !== 'running') return; const t = ac.currentTime; if (M.id !== M.want) { M.id = M.want; M.n = 0; M.t = t + .15 } if (M.id && mOn) { if (M.t < t - .3) M.t = t + .05; while (M.t < t + .22) { const b = mus.beat(M.id, M.heat); mus.step(ac, mg, M.id, M.n++, M.t, b, M.heat); M.t += b } }
    bird -= dt; if (bird < 0 && place) { bird = 5 + R() * 9; if (place === 'lake') { const f = 2100 + R() * 900; for (let i = 0; i < 3; i++) sweep(t + i * .16, f, f * 1.35, .10, .012, 'sine') } else if (place === 'sea') for (let i = 0; i < 3; i++) sweep(t + i * .24, 1500, 950, .2, .012, 'triangle'); else if (place === 'gorge') { sweep(t, 2600, 1900, .7, .012, 'sine') } else for (let i = 0; i < 9; i++) sweep(t + i * .055, 3900, 4000, .03, .008, 'sine') }
  },
  quiet() { M.want = null; M.id = null; this.line(0) },
  // the reel clicks as it turns; out = the fish is taking line, and the clicks run together
  reel(dt, v, outv) { if (!ac) return; const r = outv > .5 ? 26 + outv * 5 : v * 17; if (r < 1) return; tk -= dt * r; while (tk < 0) { tk += 1; click(ac.currentTime + R() * .01, outv > .5 ? .055 : .07, outv > .5 ? 3300 : 2100) } },
  // a tight line sings: higher and louder until it goes
  line(te) { if (!ac) return; if (!sing) { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 5; o.type = 'sawtooth'; o2.type = 'sine'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(out); o.start(); o2.start(); sing = { o, o2, g, f } } const t = ac.currentTime, k = Math.max(0, te - .68), f = 420 + te * 620; sing.o.frequency.setTargetAtTime(f * (1 + (R() - .5) * .02), t, .04); sing.o2.frequency.setTargetAtTime(f * 2.01, t, .04); sing.f.frequency.setTargetAtTime(f * 1.5, t, .04); sing.g.gain.setTargetAtTime(Math.min(.10, k * .24), t, .05) },
  cast(p) { if (!ac) return; const t = ac.currentTime; whoosh(t, .20 + p * .14, 500, 1900); for (let i = 0; i < 26; i++) click(t + .12 + i * (.018 + i * .0011), .04, 2900 - i * 40) },
  plop() { if (!ac) return; const t = ac.currentTime; sweep(t, 340, 900, .09, .16, 'sine'); water(t + .02, .14, 900, 0); water(t + .08, .08, 1500, .2) },
  splash(p = .5, pan = 0) { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3 + p * 6; i++) water(t + i * .02, .06 + p * .13, 420 + R() * 1100, pan + (R() - .5) * .8); if (p > .3) thud(t, 56, Math.min(.7, p * .5), .24) },
  twitch() { if (!ac) return; const t = ac.currentTime; whoosh(t, .06, 900, 1800); water(t + .03, .05, 1600, 0) },
  nibble() { if (!ac) return; const t = ac.currentTime; thud(t, 120, .30, .07); click(t, .12, 1500) },
  bite() { if (!ac) return; const t = ac.currentTime; thud(t, 64, .8, .28); thud(t + .09, 58, .6, .3); mus.sitar(ac, out, 392, t, .3, { from: 330, dur: .7 }); click(t, .2, 2400) },
  hook(perfect) { if (!ac) return; const t = ac.currentTime; whoosh(t, .22, 700, 2600); thud(t + .04, 78, .5, .2); if (perfect) [1, 1.25, 1.5, 2].forEach((r, i) => mus.sitar(ac, out, 392 * r, t + .05 + i * .06, .3, { dur: .8 })) },
  good(n) { if (!ac) return; const t = ac.currentTime, S = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2], f = 392 * S[Math.min(7, n - 1)]; mus.sitar(ac, out, f, t, .28, { dur: .7 }); mus.sitar(ac, out, f * 1.5, t + .07, .16, { dur: .6 }) },
  bad() { if (!ac) return; const t = ac.currentTime; tone(t, 150, .22, .22, 'triangle', .7); thud(t, 70, .4, .16) },
  snap() { if (!ac) return; const t = ac.currentTime; click(t, .5, 1900); burst(.05, .4, 2600, 1, 0, t); sweep(t, 1500, 180, .3, .14, 'triangle'); whoosh(t + .02, .16, 1800, 400) },
  slip() { if (!ac) return; const t = ac.currentTime; sweep(t, 700, 240, .3, .10, 'triangle'); water(t + .1, .1, 700, 0) },
  caught() { if (!ac) return; mus.finish(ac, out, M.id || 'lake', true) }, over(w) { if (!ac) return; mus.finish(ac, out, M.id || 'lake', w) },
  star(i) { if (!ac) return; [523, 659, 784].slice(i, i + 1).forEach(f => { mus.sitar(ac, out, f, ac.currentTime, .4, { dur: 1 }) }) }, ui() { if (!ac) return; const t = ac.currentTime; click(t, .10, 1500); tone(t, 420, .05, .08, 'triangle', .8) },
  spot() { if (!ac) return; const t = ac.currentTime; mus.sitar(ac, out, 587, t, .2, { dur: .6 }); mus.sitar(ac, out, 784, t + .08, .2, { dur: .7 }) },
  drum() { if (!ac) return; const t = ac.currentTime; thud(t, 90, .4, .2) },
};
const src = () => { const n = ac.createBufferSource(); n.buffer = nb; return n }, pn = x => { if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x)); return p } return ac.createGain() };
function env(g, t, v, a, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d) }
function tone(t, f, d, v, type = 'sine', drop = 1) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (drop !== 1) o.frequency.exponentialRampToValueAtTime(f * drop, t + d); env(g, t, v, .002, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .03) }
function click(t, v, f) { tone(t, f, .012, v, 'triangle', .6) }
function sweep(t, a, b, d, v, type) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); env(g, t, v, d * .25, d * .75); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05) }
function whoosh(t, v, a, b) { const n = src(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + .16); f.frequency.exponentialRampToValueAtTime(a, t + .38); env(g, t, v, .09, .28); n.connect(f); f.connect(g); g.connect(out); n.start(t, R() * .4); n.stop(t + .42) }
function burst(d, v, f, q, x, t) { const n = src(), b = ac.createBiquadFilter(), g = ac.createGain(), p = pn(x || 0); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; env(g, t, v, .001, d); n.connect(b); b.connect(g); g.connect(p); p.connect(out); n.start(t, R() * .7); n.stop(t + d + .02) }
function water(t, v, f, x) { const n = src(), b = ac.createBiquadFilter(), g = ac.createGain(), p = pn(x); b.type = 'bandpass'; b.Q.value = .9; b.frequency.setValueAtTime(f * 1.6, t); b.frequency.exponentialRampToValueAtTime(f * .6, t + .18); env(g, t, v, .012, .2); n.connect(b); b.connect(g); g.connect(p); p.connect(out); n.start(t, R() * .7); n.stop(t + .25) }
function thud(t, f, v, d) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + .045); env(g, t, v, .002, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05) }
