// The phone as the mirror, for a big screen. Hold the screen and turn the phone like a dial: the mirror follows your wrist and
// every notch buzzes, judged here on the phone so it never waits for the network. Swipe to go to the next mirror.
import { join } from './net.js?v=1'; import { askMotion, twister, buzz } from './motion.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), N8 = Math.PI / 8;
export async function startPad(code, onFail) {
  const S = t => { $('pdS').textContent = t }, scr = $('pad'), disc = $('pdM'); scr.dataset.on = ''; $('pdOn').style.display = 'none'; S('Finding the temple'); let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') } net.presence({ role: 'pad' });
  let sel = null, a = 0, base = 0, held = false, tw = null, sent = 0, live = false, x0 = 0, y0 = 0, t0 = 0, moved = 0, drag = 0, lx = 0; net.onLost = () => { scr.dataset.on = ''; S('Lost the big screen. Reload this page to join again.') };
  const show = () => { disc.style.transform = `rotate(${sel && sel.t === 'prism' ? a * 60 : a * 180 / Math.PI}deg)`; disc.dataset.t = sel ? sel.t : '' };
  net.on('sel', d => { sel = d; if (!held) a = d.a; $('pdN').textContent = d.name; show() }); net.on('say', d => { S(d.t); if (d.b) buzz(d.b) }); net.on('idle', d => { sel = null; $('pdN').textContent = d.t || ''; S(d.s || '') });
  const unit = () => sel && sel.t === 'prism' ? 1 : N8, set = v => { const w = Math.round(a / unit()); a = sel.t === 'prism' ? Math.max(base - 1, Math.min(base + 1, base + v / 1.1)) : base + v; if (Math.round(a / unit()) !== w) buzz(14); show(); if (now() - sent > 32) { sent = now(); net.emit('tn', { v: +v.toFixed(3) }) } };
  scr.onpointerdown = e => { if (!live || e.target.closest('button') || !sel) return; held = true; base = a; x0 = lx = e.clientX; y0 = e.clientY; t0 = now(); moved = 0; drag = 0; tw && tw.grip(); net.emit('gr', {}); scr.classList.add('held') };
  scr.onpointermove = e => { if (!held) return; moved = Math.max(moved, Math.hypot(e.clientX - x0, e.clientY - y0)); if (!tw || !tw.alive) { drag += (e.clientX - lx) / innerWidth * 4; lx = e.clientX } };
  const up = e => { if (!held) return; held = false; scr.classList.remove('held'); const dx = e.clientX - x0, q = now() - t0, v = val(); if (q < 380 && Math.abs(dx) > 46 && Math.abs(v) < .5) { a = base; net.emit('tn', { v: 0 }); net.emit('rl', {}); net.emit('nx', { d: dx < 0 ? 1 : -1 }); buzz(10) } else if (q < 380 && moved < 12 && Math.abs(v) < .12) { net.emit('tn', { v: 0 }); net.emit('rl', {}); net.emit('nd', { d: 1 }); buzz(14) } else { net.emit('tn', { v: +v.toFixed(3) }); net.emit('rl', {}); a = Math.round(a / unit()) * unit(); buzz(24) } show() }; scr.onpointerup = scr.onpointercancel = up;
  const val = () => (tw && tw.alive ? tw.turn * 1.5 : 0) + drag; (function f() { requestAnimationFrame(f); if (held && sel) set(val()) })();
  $('pdL').onclick = () => { net.emit('nx', { d: -1 }); buzz(10) }; $('pdR').onclick = () => { net.emit('nx', { d: 1 }); buzz(10) };
  const go = ok => { live = true; scr.dataset.on = '1'; $('pdOn').style.display = 'none'; S(ok ? 'Hold the screen and turn the phone like a dial.' : 'Motion is blocked, so hold the screen and slide sideways instead.'); if (ok) tw = twister(); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  S('Your phone needs permission to feel you turn it.'); $('pdOn').style.display = ''; $('pdOn').onclick = async () => go(await askMotion()); return { net, go };
}
