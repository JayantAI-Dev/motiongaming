// All sounds are made here with WebAudio: bells for the runes, a voice for each element, and drums. The music is in music.js.
// Only one-off sounds, never a constant noise bed: that comes out of a phone speaker as hiss.
import { step, beat, finish, sitar, warm } from './music.js?v=1';
let ac = null, out = null, mus = null, noiseB = null, on = true; try { on = localStorage.getItem('cm-sound') !== '0' } catch (e) { }
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
export const audio = {
  get on() { return on }, set on(v) { on = v; try { localStorage.setItem('cm-sound', v ? '1' : '0') } catch (e) { } if (out) out.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .05) },
  unlock() { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = on ? .9 : 0; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .5; mus.connect(out); noiseB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; warm(ac); if (this.want) this.music(...this.want) } if (ac.state === 'suspended') ac.resume() },
  // the pen: a soft run of little bells while you draw, higher as the hand rises
  ink(y) { if (!ac) return; const t = ac.currentTime; if (t - (this.li || 0) < .07) return; this.li = t; const S = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2]; tone(700 * S[Math.floor(cl(y * .5 + .5, 0, .99) * 8)], .16, .028, 0, 'sine') },
  // a rune that reads: brighter the neater it was
  rune(q, x = 0) { if (!ac) return; const t = ac.currentTime, n = q > .85 ? 4 : q > .55 ? 3 : 2;[587, 784, 1047, 1568].slice(0, n).forEach((f, i) => bell(f, t + i * .035, .06 + q * .04)) },
  fizz() { if (!ac) return; burst(.22, .10, 1400, .8, 0, .01); tone(330, .25, .10, 0, 'triangle', .55) },
  // each element has its own voice. land = it hit something
  spell(el, x = 0, land = 0) {
    if (!ac) return; const t = ac.currentTime, v = land ? 1 : .6; if (el === 'fire') { sweep(land ? 900 : 300, land ? 120 : 1300, land ? .55 : .42, .40 * v, x, .7); burst(.35, .20 * v, 300, .6, x, .02); if (land) tone(80, .35, .6, x, 'sine', .4) }
    if (el === 'water') { for (let i = 0; i < (land ? 9 : 5); i++) { const f = 380 + R() * 700; chirp(f, f * 1.8, .07, .10 * v, x, t + i * .028) } sweep(500, 1500, .3, .22 * v, x, 1.2); if (land) burst(.28, .35, 900, .5, x, .004) }
    if (el === 'ice') { for (let i = 0; i < (land ? 9 : 4); i++) bell(1900 + R() * 2600, t + i * (land ? .018 : .04), .05 * v); if (land) burst(.10, .5, 5200, .8, x); else sweep(2500, 5500, .25, .08, x, 2) }
    if (el === 'bolt') { for (let i = 0; i < (land ? 9 : 6); i++) burst(.022, .5 * v, 1800 + R() * 4200, 2, x, .001, t + i * (.012 + R() * .02)); tone(land ? 70 : 110, .25, .35 * v, x, 'sawtooth', .5) }
    if (el === 'stone') { tone(95, .3, .7 * v, x, 'sine', .45); burst(.12, .5 * v, 260, .7, x); for (let i = 0; i < (land ? 7 : 2); i++) burst(.04, .28 * v, 500 + R() * 700, 1.5, x, .001, t + .06 + i * .04) }
    if (el === 'vine') { for (let i = 0; i < 6; i++) burst(.05, .22 * v, 900 + R() * 1500, 1.4, x, .006, t + i * .04); chirp(170, 330, .28, .22 * v, x, t); if (land) tone(140, .2, .5, x, 'triangle', .6) }
  },
  // turned back: a slap of air and a bright bell that climbs with every turn of the rally
  turn(n, x = 0) { if (!ac) return; const t = ac.currentTime, f = 523 * Math.pow(1.122, Math.min(10, n * 2)); bell(f, t, .16); bell(f * 1.5, t + .04, .12); bell(f * 2, t + .08, .09); sweep(400, 2400, .22, .28, x, 1); tone(74, .22, .45, x, 'sine', .55) },
  clash(p = .6, x = 0) { if (!ac) return; burst(.10, .5 * p, 700, .6, x); tone(130, .2, .5 * p, x, 'sine', .5); bell(980, ac.currentTime, .06) },
  ward(x = 0) { if (!ac) return; const t = ac.currentTime; bell(392, t, .12); bell(588, t + .015, .09); sweep(300, 900, .2, .10, x, 2) },
  block(p, x = 0) { if (!ac) return; const t = ac.currentTime; tone(150, .2, .5, x, 'sine', .6); bell(p ? 1175 : 440, t, .16); if (p) { bell(1762, t + .05, .13); bell(2350, t + .1, .1) } burst(.06, .3, 1100, .8, x) },
  crack(x = 0) { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 16; i++) { bell(1300 + R() * 3600, t + i * .02, .06); burst(.03, .3, 2500 + R() * 3500, 2, x, .001, t + i * .018) } tone(66, .5, .8, x, 'sine', .45) },
  hurt() { if (!ac) return; tone(110, .28, .7, 0, 'sine', .4); burst(.12, .35, 420, .7) },
  // the knot of a Takkar: call it often while it lasts
  grind(x) { if (!ac) return; const t = ac.currentTime; if (t - (this.lg || 0) < .09) return; this.lg = t; tone(90 + x * 60, .13, .28, 0, 'sawtooth', 1.1); burst(.09, .20, 900 + R() * 900 + x * 700, 1.2, 0, .01) },
  slow() { if (!ac) return; const t = ac.currentTime; sweep(2600, 90, .9, .35, 0, 1); [262, 392, 523, 784].forEach((f, i) => bell(f, t + .15 + i * .09, .13)); tone(52, 1.2, .6, 0, 'sine', .7) },
  splat(x = 0) { if (!ac) return; burst(.14, .5, 330, .6, x, .003); chirp(420, 120, .16, .35, x, ac.currentTime) }, popInk(x = 0) { if (!ac) return; chirp(260, 900, .09, .30, x, ac.currentTime); burst(.09, .25, 700, .8, x) }, bubble(x = 0) { if (!ac) return; chirp(140, 260, .14, .16, x, ac.currentTime) },
  whoosh(p = .5, x = 0) { if (ac) sweep(420, 1500 + p * 1500, .2, .07 + p * .14, x, 1.6) },
  drum(v = .6) { if (!ac) return; dhol(ac.currentTime, v, 0, out) },
  storm() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 6; i++) burst(.03, .3, 2000 + R() * 3500, 2.5, R() - .5, .001, t + i * .03); tone(58, .9, .7, 0, 'sine', .5); dhol(t, .9, 0, out); this.thunder(.35) },
  thunder(v = .3) { if (!ac) return; const n = src(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(60, t + 1.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.linearRampToValueAtTime(v * .4, t + .25); g.gain.linearRampToValueAtTime(v * .6, t + .4); g.gain.exponentialRampToValueAtTime(.001, t + 1.7); n.loop = true; n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 1.75) },
  ready() { if (!ac) return; const t = ac.currentTime;[587, 880, 1175].forEach((f, i) => bell(f, t + i * .06, .11)); dhol(t, .5, 0, out) },
  star(i = 0) { if (!ac) return; const t = ac.currentTime;[659, 880, 1175].slice(0, i + 1).forEach((f, k) => bell(f, t + k * .07, .16)) },
  win(w) { if (!ac) return; finish(ac, out, this.id, w); if (w) for (let i = 0; i < 3; i++) dhol(ac.currentTime + .02 + i * .33, .6, 0, out) },
  ui() { if (!ac) return; sitar(ac, out, 392, ac.currentTime, .22, { dur: .4 }) },
  // id = place, heat 0 = flute over soft tabla, 1 = faster, with harmonium and drums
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
function sweep(f0, f1, d, v, x = 0, q = 1) { const t = ac.currentTime, n = src(), f = ac.createBiquadFilter(), g = ac.createGain(), p = pan(x); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .3); g.gain.exponentialRampToValueAtTime(.0005, t + d); n.loop = true; n.connect(f); f.connect(g); g.connect(p); p.connect(out); n.start(t, R() * .5); n.stop(t + d + .02) }
function chirp(f0, f1, d, v, x, t) { const o = ac.createOscillator(), g = ac.createGain(), p = pan(x); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .2); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(p); p.connect(out); o.start(t); o.stop(t + d + .01) }
function burst(d, v, f, q, x = 0, a = .0008, at) { const t = at || ac.currentTime, n = src(), b = ac.createBiquadFilter(), g = ac.createGain(), p = pan(x); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); n.connect(b); b.connect(g); g.connect(p); p.connect(out); n.start(t, R() * .5); n.stop(t + a + d + .01) }
function bell(f, t, v) { for (const [m, k] of [[1, 1], [2.76, .3], [5.4, .1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + .9 / m); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1) } }
// two-headed drum: 0 = deep side, 1 = sharp side
function dhol(t, v, side, to) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(side ? 330 : 128, t); o.frequency.exponentialRampToValueAtTime(side ? 240 : 58, t + (side ? .05 : .16)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (side ? .5 : 1), t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + (side ? .10 : .38)); o.connect(g); g.connect(to); o.start(t); o.stop(t + .4); const n = src(), b = ac.createBiquadFilter(), k = ac.createGain(); b.type = 'bandpass'; b.frequency.value = side ? 2600 : 700; b.Q.value = .9; k.gain.setValueAtTime(v * (side ? .55 : .3), t); k.gain.exponentialRampToValueAtTime(.0005, t + .035); n.connect(b); b.connect(k); k.connect(to); n.start(t, R() * .5); n.stop(t + .05) }
