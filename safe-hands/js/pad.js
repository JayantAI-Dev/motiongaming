// The phone as a pair of gloves for a big screen: lean it (and yourself) to dive. It streams where the gloves should be,
// and buzzes when the ball hits them.
import { join } from './net.js?v=1';
import { askMotion, buzz } from './motion.js?v=1';
import { phoneTilt, screenAngle } from './input.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, big = t => { $('pdR').textContent = t }; scr.classList.add('off'); S('Connecting to the big screen'); $('pdOn').style.display = $('pdC').style.display = 'none'; big('…'); let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') }
  scr.classList.remove('off'); net.presence({ role: 'pad' }); let t0 = null, live = false, last = 0, seen = 0; net.onLost = () => { scr.classList.add('off'); S('Lost the big screen. Reload this page to join again.'); big('…') };
  net.on('bz', d => { buzz(d.p || 60); scr.classList.add('hit'); setTimeout(() => scr.classList.remove('hit'), 160); if (d.t) { big(d.t); clearTimeout(big.t); big.t = setTimeout(() => big('Ready'), 1300) } }); net.on('say', d => { S(d.t); if (d.b) big(d.b) });
  const send = (x, y) => { const t = now(); if (t - last < 28) return; last = t; net.emit('g', { x: +x.toFixed(3), y: +y.toFixed(3) }); $('pdD').style.transform = `translate(${x * 38}vmin,${-y * 24}vmin)` };
  addEventListener('deviceorientation', e => { if (!live || e.beta == null) return; seen = now(); const a = phoneTilt(e, screenAngle()); if (t0 == null) t0 = a.tip; let d = a.tip - t0; if (d > 180) d -= 360; if (d < -180) d += 360; send(cl(a.lean / 38, -1, 1), cl(d / 32, -1, 1)) });
  const on = () => { live = true; t0 = null; $('pdOn').style.display = 'none'; $('pdC').style.display = ''; big('Ready'); S('Hold it upright in both hands at your chest. Lean to dive, raise it for high balls.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  $('pdOn').style.display = ''; big('Tap below'); S('Your phone needs permission to feel you lean.'); $('pdOn').onclick = async () => { if (!(await askMotion())) S('Motion is blocked. Allow “Motion & Orientation” for this site and reload, or drag on this screen instead.'); on() }; $('pdC').onclick = () => { t0 = null; buzz(20); S('Centred. This is your middle now.') };
  // no motion sensor? dragging works as well
  scr.onpointermove = e => { if (live && now() - seen > 1200 && e.buttons) send(cl((e.clientX / innerWidth - .5) * 2.6, -1, 1), cl((.5 - e.clientY / innerHeight) * 2.6, -1, 1)) }; return { net };
}
