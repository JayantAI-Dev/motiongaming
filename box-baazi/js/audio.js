// Every sound is made here: bat, net, stumps, crowd bursts, dhol for the dances. Nothing runs as a constant background noise.
import { LINES } from './commentary.js?v=10';
export function createAudio() {
  let ctx = null, out, nb; const get = (k, d) => { try { return localStorage.getItem(k) ?? d } catch (e) { return d } }; let on = get('bb-sound', '1') !== '0', voice = get('bb-voice', '1') !== '0', lang = get('bb-lang', 'hi') === 'en' ? 'en' : 'hi';
  function init() { if (ctx) { if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume(); return } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = on ? .85 : 0; const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4; out.connect(c); c.connect(ctx.destination); nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  function tone(f, t, d, { type = 'sine', vol = .3, f2, at = .002 } = {}) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02) }
  function noise(t, d, { f = 1200, q = 1, vol = .3, at = .003, type = 'bandpass', f2 } = {}) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + .02) }
  const N = n => 440 * 2 ** ((n - 69) / 12), go = f => { init(); if (ctx && ctx.state !== 'closed') f(ctx.currentTime + .005) };
  // people shouting together for a moment: many short voices, then it dies away
  const roar = (t, big, sad) => { const n = big ? 22 : 9; for (let i = 0; i < n; i++) { const f = 190 + Math.random() * 330, a = t + Math.random() * (big ? .45 : .25), d = (big ? .7 : .4) + Math.random() * .6; tone(f * (sad ? 1.1 : .9), a, d, { type: 'sawtooth', vol: .014, f2: f * (sad ? .7 : 1.25), at: .06 }) } for (let i = 0; i < (big ? 26 : 10); i++) noise(t + .1 + Math.random() * (big ? 1.6 : .8), .035, { f: 1500 + Math.random() * 1200, q: 2, vol: .10 }) };
  const dha = (t, v = 1) => { tone(105, t, .30, { f2: 52, vol: .55 * v }); noise(t, .05, { f: 900, q: 1.2, vol: .16 * v }) }, ta = (t, v = 1) => { tone(420, t, .07, { f2: 300, vol: .16 * v, type: 'triangle' }); noise(t, .045, { f: 2600, q: 2, vol: .20 * v }) };
  // ---- the commentator. One line at a time; a bigger moment cuts off a smaller one, never the other way round.
  const clips = {}, last = {}, got = {}; let cur = null, curP = 0, curEnd = 0, voices = [], keep = null, woke = false; const S = window.speechSynthesis;
  const seeVoices = () => { try { voices = S.getVoices() } catch (e) { } }; if (S) { seeVoices(); S.addEventListener && S.addEventListener('voiceschanged', seeVoices) }
  // iPhones let a page speak only after it has spoken once inside a tap
  function wake() { if (woke || !S) return; woke = true; seeVoices(); try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; S.speak(u) } catch (e) { } }
  // only the chosen language is fetched
  function load() { if (load[lang] || !ctx) return load[lang]; const q = Object.entries(LINES).flatMap(([k, l]) => l.map((_, i) => `${lang}/${k}${i + 1}`)), one = async () => { for (let k; k = q.shift();) try { const r = await fetch(`snd/${k}.mp3`); if (r.ok) { const b = await r.arrayBuffer(); clips[k] = await new Promise((y, n) => ctx.decodeAudioData(b, y, n)) } } catch (e) { } }; const L = lang; return load[L] = Promise.all([one(), one(), one()]).then(() => { got[L] = 1 }) }
  function hush() { if (cur) { try { cur.stop() } catch (e) { } cur = null } if (S && S.speaking) S.cancel(); curEnd = 0 }
  // who = the batter on strike, for the lines that are only theirs. The same line is never picked twice in a row.
  function say(ev, p = 1, who) {
    try {
      const a = [ev, `${ev}_${who}`].flatMap(k => (LINES[k] || []).map((l, i) => [`${k}${i + 1}`, l])), f = a.length > 1 ? a.filter(x => x[0] !== last[ev]) : a, c = f[Math.floor(Math.random() * f.length)]; if (!c) return false; const [id, l] = c; if (!on || !voice || !l || !ctx) return false; const now = ctx.currentTime; if (now < curEnd && p < curP) return false; const busy = S && S.speaking; hush(); curP = p; last[ev] = id; const b = clips[`${lang}/${id}`];
      if (b) { const s = cur = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 1.25; s.connect(g); g.connect(out); s.start(now + .12); curEnd = now + .12 + b.duration; return true }
      if (!S || !got[lang]) return false; if (!voices.length) seeVoices(); const hi = voices.find(v => /^hi/i.test(v.lang)), en = voices.find(v => /^en.IN/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang)), v = lang === 'hi' ? hi || en : en, u = keep = new SpeechSynthesisUtterance(v === hi && v ? l[0] : l[1]); if (v) u.voice = v; u.lang = v ? v.lang : 'en-IN'; u.rate = 1.08; u.pitch = 1.1; curEnd = now + 2.4;
      // speaking in the same moment as a cancel is silently dropped on iPhones
      if (busy) setTimeout(() => S.speak(u), 90); else S.speak(u); return true
    } catch (e) { return false }
  }
  return {
    init() { init(); wake(); load() }, get on() { return on }, get voice() { return voice }, get lang() { return lang },
    set(v) { on = v; try { localStorage.setItem('bb-sound', v ? '1' : '0') } catch (e) { } if (out) out.gain.setTargetAtTime(v ? .85 : 0, ctx.currentTime, .05); if (!v) hush() },
    setVoice(v) { voice = v; if (!v) hush(); try { localStorage.setItem('bb-voice', v ? '1' : '0') } catch (e) { } },
    setLang(v) { lang = v === 'en' ? 'en' : 'hi'; hush(); load(); try { localStorage.setItem('bb-lang', lang) } catch (e) { } },
    say, load,
    hit: (q = 1, josh) => go(t => { tone(300 + q * 190, t, .07, { f2: 130, vol: .6, type: 'triangle' }); tone(1150, t, .018, { f2: 600, vol: .22 }); tone(150, t, .12, { f2: 70, vol: .5 }); noise(t, .02, { f: 3000, vol: .25 * q + .01 }); if (josh) { tone(80, t, .5, { f2: 38, vol: .7 }); noise(t, .35, { f: 500, f2: 3200, q: .8, vol: .28 }) } }),
    edge: () => go(t => tone(760, t, .04, { f2: 420, vol: .25, type: 'triangle' })), bounce: () => go(t => { tone(230, t, .05, { f2: 105, vol: .22, type: 'triangle' }); noise(t, .02, { f: 900, vol: .06 }) }),
    net: () => go(t => { for (let i = 0; i < 5; i++) tone(190 + i * 61, t + i * .012, .32 - i * .03, { f2: 160 + i * 50, vol: .07, type: 'triangle' }); noise(t, .14, { f: 2400, f2: 900, q: 1.4, vol: .16 }) }), roof: () => go(t => { tone(520, t, .3, { f2: 500, vol: .09, type: 'square' }); noise(t, .1, { f: 3200, vol: .12 }) }),
    bonus: () => go(t => [76, 83].forEach((n, i) => tone(N(n), t + i * .07, .16, { vol: .12 }))), josh: () => go(t => [64, 71, 76, 83, 88].forEach((n, i) => tone(N(n), t + i * .05, .3, { vol: .10, type: 'sawtooth' }))), dham: () => go(t => { dha(t, 1.2); noise(t, .7, { f: 300, f2: 5000, q: .6, vol: .3 }); [72, 76, 79, 84, 88, 91].forEach((n, i) => tone(N(n), t + .06 + i * .06, .5, { vol: .1 })) }),
    stumps: () => go(t => { tone(880, t, .09, { f2: 600, vol: .3, type: 'triangle' }); tone(640, t + .03, .12, { f2: 380, vol: .3, type: 'triangle' }); tone(1500, t + .05, .2, { vol: .07 }); noise(t, .06, { f: 1800, vol: .25 }) }), catchIt: () => go(t => { tone(190, t, .06, { f2: 110, vol: .35 }); noise(t, .03, { f: 700, vol: .2 }) }), thud: () => go(t => { tone(140, t, .12, { f2: 60, vol: .4 }); tone(420, t, .05, { vol: .12, type: 'triangle' }) }), whoosh: () => go(t => noise(t, .9, { f: 400, f2: 1500, q: 2, vol: .12, at: .4 })),
    cheer: (big = false) => go(t => roar(t, big)), groan: () => go(t => roar(t, false, true)), whistle: () => go(t => { tone(2350, t, .22, { vol: .06, at: .01 }); tone(2480, t, .22, { vol: .05, at: .01 }) }), click: () => go(t => tone(N(86), t, .05, { vol: .06 })), tap: () => go(t => ta(t, .7)), shout: () => go(t => roar(t, false)),
    // bhangra beat on a dhol and a toy synth line
    dhol: (sec = 3) => go(t => { const b = .2325, n = Math.floor(sec / b * 2); for (let i = 0; i < n; i++) { const k = i % 16, a = t + i * b / 2; if ([0, 3, 6, 8, 11, 14].includes(k)) dha(a, k % 8 ? .75 : 1); if ([2, 4, 5, 7, 10, 12, 13, 15].includes(k)) ta(a, k % 2 ? .5 : .85) } const m = [69, 0, 69, 72, 74, 72, 69, 67, 69, 0, 67, 64, 67, 69, 0, 0]; for (let i = 0; i < n; i += 1) { const q = m[i % 16]; if (q) tone(N(q), t + i * b / 2, .12, { vol: .055, type: 'square', at: .006 }) } }),
    win: w => go(t => (w ? [67, 71, 74, 79, 83, 86] : [64, 62, 60, 57]).forEach((n, i) => { tone(N(n), t + i * .1, .5, { vol: .1, at: .01 }); tone(N(n - 12), t + i * .1, .5, { vol: .06, type: 'triangle', at: .01 }) })),
  };
}
