// All sounds are made here with WebAudio: steel, shields, footwork, and war drums. The music is in music.js.
// Only one-off sounds, never a constant noise bed: that comes out of a phone speaker as hiss.
import { step, beat, finish, sitar, warm } from './music.js?v=2';
let ac = null, out = null, mus = null, noiseB = null, on = true; try { on = localStorage.getItem('tw-sound') !== '0' } catch (e) { }
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
export const audio = {
  get on() { return on }, set on(v) { on = v; try { localStorage.setItem('tw-sound', v ? '1' : '0') } catch (e) { } if (out) out.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .05) },
  unlock() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = on ? .9 : 0; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .55; mus.connect(out); noiseB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; warm(ac); if (this.want) this.music(...this.want) } if (ac.state === 'suspended') ac.resume() },
  // steel on steel: a few clashing overtones that ring for a while
  clash(p = .6, x = 0) { if (!ac) return; const b = 1500 + R() * 500; for (const [m, v, d] of [[1, .16, .5], [1.53, .13, .42], [2.21, .11, .34], [2.93, .08, .26], [4.07, .06, .18], [5.4, .04, .12]]) tone(b * m * (1 + (R() - .5) * .02), d * (.5 + p), v * (.45 + p * .7), x, m > 2 ? 'triangle' : 'sine', .985); burst(.03, .5 * (.5 + p * .5), 4200, .8, x); tone(210, .07, .3 * p, x, 'sine', .6) },
  perfect(x = 0) { if (!ac) return; this.clash(1, x); const t = ac.currentTime;[1760, 2637, 3520].forEach((f, i) => bell(f, t + i * .03, .08)); tone(74, .32, .5, x, 'sine', .55) },
  block(x = 0) { if (!ac) return; tone(170, .13, .5, x, 'sine', .55); tone(440, .10, .18, x, 'triangle', .8); burst(.05, .4, 900, .8, x); tone(1900, .16, .05, x) },
  hit(p = .5, x = 0) { if (!ac) return; burst(.06, .5, 620, .7, x); tone(120, .16, .55, x, 'sine', .45); burst(.09, .16 + p * .1, 3000, 1.2, x, .002); tone(900, .10, .05, x, 'triangle', .7) },
  whoosh(p = .5, x = 0) { if (!ac) return; const n = src(), f = ac.createBiquadFilter(), g = ac.createGain(), q = pan(x), t = ac.currentTime; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(1500 + p * 1500, t + .08); f.frequency.exponentialRampToValueAtTime(380, t + .20); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07 + p * .16, t + .06); g.gain.exponentialRampToValueAtTime(.0005, t + .22); n.connect(f); f.connect(g); g.connect(q); q.connect(out); n.start(t, R() * .5); n.stop(t + .24) },
  tell(heavy) { if (!ac) return; if (heavy) { tone(196, .28, .16, 0, 'sawtooth', .8); tone(98, .3, .3, 0, 'sine', .8) } else { tone(2350, .09, .06, 0, 'sine'); tone(3525, .07, .03) } },
  step() { if (!ac) return; burst(.05, .10, 380, .8, 0, .004); tone(95, .05, .12, 0, 'sine', .6) },
  clang(x = 0) { if (!ac) return; for (let i = 0; i < 4; i++) setTimeout(() => ac && this.clash(.35 / (i + 1), x), [0, 170, 290, 370][i]) },
  drum(v = .6) { if (!ac) return; dhol(ac.currentTime, v, 0, out) },
  storm() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 6; i++) burst(.03, .3, 2000 + R() * 3500, 2.5, R() - .5, .001, t + i * .03); tone(58, .9, .7, 0, 'sine', .5); dhol(t, .9, 0, out); this.thunder(.35) },
  thunder(v = .3) { if (!ac) return; const n = src(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(60, t + 1.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.linearRampToValueAtTime(v * .4, t + .25); g.gain.linearRampToValueAtTime(v * .6, t + .4); g.gain.exponentialRampToValueAtTime(.001, t + 1.7); n.loop = true; n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 1.75) },
  ready() { if (!ac) return; const t = ac.currentTime;[587, 880, 1175].forEach((f, i) => bell(f, t + i * .06, .11)); dhol(t, .5, 0, out) },
  star(i = 0) { if (!ac) return; const t = ac.currentTime;[659, 880, 1175].slice(0, i + 1).forEach((f, k) => bell(f, t + k * .07, .16)) },
  win(w) { if (!ac) return; finish(ac, out, this.id, w); if (w) for (let i = 0; i < 3; i++) dhol(ac.currentTime + .02 + i * .33, .6, 0, out) },
  ui() { if (!ac) return; sitar(ac, out, 392, ac.currentTime, .22, { dur: .4 }) },
  // id = place, heat 0 = sitar over soft tabla, 1 = faster, with harmonium and war drums
  music(id, heat = 0) {
    this.want = [id, heat]; if (!ac) return; if (this.id === id && this.tm) { this.heat = heat; return } this.id = id; this.heat = heat; clearInterval(this.tm); this.tm = null; if (!id) return; let n = 0, next = ac.currentTime + .1;
    this.tm = setInterval(() => {
      if (ac.state !== 'running' || document.hidden) { next = ac.currentTime + .1; return } while (next < ac.currentTime + .25) {
        const h = this.heat, b = beat(id, h), v = [.34, 0, 0, .16, 0, 0, .24, 0][n % 8]; step(ac, mus, id, n, next, b, h); if (h && v) dhol(next, v, 0, mus); n++; next += b
      }
    }, 90);
  },
};
const src = () => { const n = ac.createBufferSource(); n.buffer = noiseB; return n };
const pan = x => { if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = cl(x || 0, -1, 1); return p } return ac.createGain() };
function tone(f, d, v, x = 0, type = 'sine', drop = 1) { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), p = pan(x); o.type = type; o.frequency.setValueAtTime(f, t); if (drop !== 1) o.frequency.exponentialRampToValueAtTime(f * drop, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(p); p.connect(out); o.start(t); o.stop(t + d + .01) }
function burst(d, v, f, q, x = 0, a = .0008, at) { const t = at || ac.currentTime, n = src(), b = ac.createBiquadFilter(), g = ac.createGain(), p = pan(x); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); n.connect(b); b.connect(g); g.connect(p); p.connect(out); n.start(t, R() * .5); n.stop(t + a + d + .01) }
function bell(f, t, v) { for (const [m, k] of [[1, 1], [2.76, .3], [5.4, .1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + .9 / m); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1) } }
// two-headed drum: 0 = deep side, 1 = sharp side
function dhol(t, v, side, to) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(side ? 330 : 128, t); o.frequency.exponentialRampToValueAtTime(side ? 240 : 58, t + (side ? .05 : .16)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (side ? .5 : 1), t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + (side ? .10 : .38)); o.connect(g); g.connect(to); o.start(t); o.stop(t + .4); const n = src(), b = ac.createBiquadFilter(), k = ac.createGain(); b.type = 'bandpass'; b.frequency.value = side ? 2600 : 700; b.Q.value = .9; k.gain.setValueAtTime(v * (side ? .55 : .3), t); k.gain.exponentialRampToValueAtTime(.0005, t + .035); n.connect(b); b.connect(k); k.connect(to); n.start(t, R() * .5); n.stop(t + .05) }
