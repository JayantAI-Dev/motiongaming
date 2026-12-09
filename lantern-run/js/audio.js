// Cave sound made in code: room tone, wind, the flame's breath, drips with echo.
let ac = null, master, verb, wind, windF, flameG, roomG, noiseBuf;
function noise(sec = 2) {
  const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 * 0.5 + w * 0.5 } return b;
}
function impulse(sec = 3.2) {
  const len = ac.sampleRate * sec, b = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 900 ? i / 900 : 1) }
  return b;
}
function loop(buf, gain, filt) {
  const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2;
  const g = ac.createGain(); g.gain.value = gain; let n = s; if (filt) { n.connect(filt); n = filt } n.connect(g); s.start(); return g;
}
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return }
  try { ac = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return }
  master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
  verb = ac.createConvolver(); verb.buffer = impulse(); const vg = ac.createGain(); vg.gain.value = 0.55; verb.connect(vg); vg.connect(master);
  noiseBuf = noise(3);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
  roomG = loop(noiseBuf, 0.18, lp); roomG.connect(master);
  windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 500; windF.Q.value = 0.8;
  wind = loop(noiseBuf, 0, windF); wind.connect(master); wind.connect(verb);
  const fbp = ac.createBiquadFilter(); fbp.type = 'lowpass'; fbp.frequency.value = 900;
  flameG = loop(noiseBuf, 0, fbp); flameG.connect(master);
  setInterval(() => { if (ac && Math.random() < 0.5) drip(0.1 + Math.random() * 0.15, true) }, 2300);
}
export function setMix(gust, flame, out) {
  if (!ac) return; const t = ac.currentTime;
  wind.gain.setTargetAtTime(0.02 + gust * 0.55, t, 0.15); windF.frequency.setTargetAtTime(380 + gust * 700, t, 0.3);
  flameG.gain.setTargetAtTime(out ? 0 : 0.03 + flame * 0.07, t, 0.1);
}
export function crackle(amount) {
  if (!ac || Math.random() > amount) return;
  const s = ac.createBufferSource(); s.buffer = noiseBuf; const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
  const t = ac.currentTime; g.gain.setValueAtTime(0.12 * Math.random(), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 2, 0.05);
}
export function drip(vol = 0.3, far = false) {
  if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  const f0 = 900 + Math.random() * 900; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 2.2, t + 0.06);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * (far ? 0.25 : 1), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g); g.connect(verb); if (!far) g.connect(master); o.start(t); o.stop(t + 0.15);
}
function burst(dur, freq, type, vol, q = 1) {
  if (!ac) return; const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); g.connect(verb); s.start(t, Math.random(), dur + 0.1);
}
export const sfx = {
  gutter: () => burst(0.5, 600, 'bandpass', 0.35, 0.6),
  hiss: () => burst(0.6, 4000, 'highpass', 0.25),
  out: () => { burst(0.9, 300, 'lowpass', 0.4); burst(0.4, 3000, 'highpass', 0.12) },
  light: () => { burst(0.7, 500, 'lowpass', 0.5); burst(0.3, 2000, 'bandpass', 0.15) },
  fall: () => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 1.2); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.3); o.connect(g); g.connect(verb); o.start(t); o.stop(t + 1.4) },
  warn: () => burst(1.4, 250, 'bandpass', 0.18, 3),
  win: () => { if (!ac) return; [392, 523, 659, 784].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.18; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6); o.connect(g); g.connect(verb); g.connect(master); o.start(t); o.stop(t + 1.7) }) },
};
let rumbleG = null;
sfx.pickup = () => { if (!ac) return; [880, 1320, 1760].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.07; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.connect(g); g.connect(verb); g.connect(master); o.start(t); o.stop(t + 0.7) }) };
sfx.relic = () => { if (!ac) return; [1046, 1568, 2093, 2637].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2); o.connect(g); g.connect(verb); o.start(t); o.stop(t + 1.3) }) };
sfx.door = () => burst(3.2, 90, 'lowpass', 0.6, 0.7);
sfx.rumble = on => {
  if (!ac) return;
  if (!rumbleG) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 120; rumbleG = loop(noiseBuf, 0, f); rumbleG.connect(master); rumbleG.connect(verb) }
  rumbleG.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, on ? 0.3 : 1.2);
};
sfx.screech = () => { if (!ac) return; for (let i = 0; i < 14; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.05 + Math.random() * 0.04; const f = 2600 + Math.random() * 2600; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06); o.connect(g); g.connect(verb); g.connect(master); o.start(t); o.stop(t + 0.08) } burst(1.4, 900, 'bandpass', 0.15, 1.5) };
sfx.squeak = () => { if (!ac) return; for (let i = 0; i < 5; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.13 + Math.random() * 0.05; o.type = 'triangle'; o.frequency.setValueAtTime(3200, t); o.frequency.linearRampToValueAtTime(4200, t + 0.04); o.frequency.linearRampToValueAtTime(2800, t + 0.08); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.04, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.09); o.connect(g); g.connect(verb); g.connect(master); o.start(t); o.stop(t + 0.1) } };
sfx.whoosh = () => burst(0.5, 1200, 'bandpass', 0.2, 0.8);
sfx.page = () => burst(0.35, 3000, 'highpass', 0.12);
