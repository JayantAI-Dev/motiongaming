// The phone as the wand for a big screen. Hold a thumb on the glass and draw in the air; let go and the spell flies. The rune is read
// here, on the phone, so the buzz comes at once and doesn't wait for the network.
import { join } from './net.js?v=1';
import { askMotion, createRacketSensor, buzz } from './motion.js?v=1';
import { aimOf, wrap } from './input.js?v=1';
import { read, path } from './runes.js?v=1';
import { EL } from './levels.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), SPAN = .40;
export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, big = (t, el) => { $('pdR').innerHTML = el ? `<svg viewBox="0 0 100 100"><path d="${path(el)}" stroke="${EL[el].col}"/></svg><span>${t}</span>` : `<span>${t}</span>` }; scr.classList.add('on', 'off'); S('Connecting to the big screen'); for (const b of ['pdOn', 'pdC', 'pdX']) $(b).style.display = 'none'; big('…');
  let net; try { net = await join(code) } catch (e) { scr.classList.remove('on'); return onFail(e.code || 'could not connect') }
  scr.classList.remove('off'); net.presence({ role: 'pad' }); let armed = false, line = null, a0 = null, t0 = 0, tm = null, sent = 0, lock = false, finger = false; const trail = $('pdT').getContext('2d');
  net.onLost = () => { scr.classList.add('off'); S('Lost the big screen. Reload this page to join again.'); big('…') };
  net.on('say', d => S(String(d.t))); net.on('bz', d => { buzz(d.p > .8 ? 130 : d.p > .45 ? 60 : 25); scr.classList.add(d.hurt ? 'hurt' : 'hit'); setTimeout(() => scr.classList.remove('hit', 'hurt'), 150) }); net.on('jd', d => { $('pdX').style.display = d.v ? '' : 'none'; if (d.v) buzz(40) }); net.on('lk', d => { lock = !!d.v; big(lock ? 'Shake! Push!' : IDLE) });
  const IDLE = 'Hold here and draw in the air', sensor = createRacketSensor();
  // shaking pushes the knot in a Takkar
  addEventListener('devicemotion', e => { if (!lock) return; const r = e.rotationRate, a = e.acceleration, m = r && r.alpha != null ? Math.hypot(r.alpha, r.beta, r.gamma) / 300 : a && a.x != null ? Math.hypot(a.x, a.y, a.z) / 14 : 0; if (m > .3 && now() - sent > 60) { sent = now(); net.emit('ps', { v: +Math.min(1.5, m).toFixed(2) }) } });
  const on = () => { armed = true; sensor.calibrate(); $('pdOn').style.display = 'none'; $('pdC').style.display = ''; big(IDLE); S('Hold it like a wand and point it at the big screen. Hold your thumb down, draw the rune in the air, let go to cast. A quick tap is your ward.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  $('pdOn').style.display = ''; big('Tap the button below'); S('Your phone needs permission to feel how you move it.'); $('pdOn').onclick = async e => { e.stopPropagation(); if (!(await askMotion())) S('Motion is blocked. You can still draw on the screen with a finger.'); on() };
  $('pdC').onclick = e => { e.stopPropagation(); S(sensor.calibrate() ? 'Centred.' : 'Move the phone a little and try again.'); buzz(20) }; $('pdX').onclick = e => { e.stopPropagation(); net.emit('su', {}); buzz(60); $('pdX').style.display = 'none' };
  // the whole line, always centred in the ring
  const show = () => { const c = trail.canvas, l = line || [], X = l.map(p => p[0]), Y = l.map(p => p[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2, k = c.width * Math.min(.42, .78 / Math.max(.1, Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y))); trail.clearRect(0, 0, c.width, c.height); trail.strokeStyle = '#ffe9b0'; trail.lineWidth = 9; trail.lineCap = trail.lineJoin = 'round'; trail.beginPath(); l.forEach((p, i) => trail[i ? 'lineTo' : 'moveTo'](c.width / 2 + (p[0] - cx) * k, c.height / 2 - (p[1] - cy) * k)); trail.stroke() };
  const put = (x, y) => { const l = line[line.length - 1]; if (l && Math.hypot(l[0] - x, l[1] - y) < .012) return; line.push([x, y]); show(); if (now() - sent > 32) { sent = now(); net.emit('m', { x: +x.toFixed(3), y: +y.toFixed(3) }) } };
  let fx = 0, fy = 0, fl = null; const box = () => $('pdR').getBoundingClientRect();
  const down = e => { if (!armed || line || e.target.tagName === 'BUTTON') return; t0 = now(); line = [[0, 0]]; fl = [[0, 0]]; fx = e.clientX; fy = e.clientY; finger = !sensor.have; show(); $('pdR').innerHTML = ''; net.emit('d', {}); buzz(12); if (sensor.have) { a0 = aimOf(sensor); tm = setInterval(() => { const a = aimOf(sensor); put(wrap(a[0] - a0[0]) / SPAN, (a[1] - a0[1]) / SPAN) }, 12) } };
  // no motion sensor, or the finger itself does the drawing: that works too
  const move = e => { if (!line) return; const h = box().height / 2, x = (e.clientX - fx) / h, y = (fy - e.clientY) / h; fl.push([x, y]); if (!finger && Math.hypot(x, y) > .5 && reach(line) < .35) { finger = true; clearInterval(tm); line = [[0, 0]]; fl.forEach(p => put(...p)) } else if (finger) put(x, y) };
  const reach = l => Math.max(...l.map(p => Math.hypot(p[0], p[1])));
  const up = e => { if (!line) return; clearInterval(tm); const l = line; line = null; if (reach(l) < .16 && now() - t0 < 380) { net.emit('u', { tap: 1 }); buzz(18); return } const r = read(l); trail.clearRect(0, 0, 600, 600); if (r.el) { buzz(r.q > .8 ? 45 : 25); big(EL[r.el].en + (r.q > .85 ? ', perfect' : ''), r.el) } else { buzz(10); big('That was no rune') } net.emit('u', { el: r.el, q: +(r.q || 0).toFixed(2) }); clearTimeout(up.t); up.t = setTimeout(() => { if (!line) big(lock ? 'Shake! Push!' : IDLE) }, 900) };
  scr.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  return { net, down, up, put, get line() { return line } };
}
