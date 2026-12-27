// The phone as the handlebar for the big screen: hold it sideways and turn it to ride up or down the wall.
// Right thumb: gas. Left thumb: hold for a stunt, tap to grab a note.
import { join } from './net.js?v=1';
import { askMotion, leanSensor, buzz } from './motion.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export async function startPad(code, name, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, N = t => { $('pdN').textContent = t }; scr.className = 'scr on wait'; N('Finding the big screen'); S('');
  let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') } net.presence({ role: 'bike', name });
  let lean = 0, tilt = localStorage.getItem('mk-pad-tilt') !== '0', g = 0, k = 0, h = 0, hold = 0, last = '', lt = 0;
  const send = f => { const s = hold || (tilt ? Math.sign(lean) * cl((Math.abs(lean) - 2.5) / 28, 0, 1) : 0), m = { s: +s.toFixed(2), g, k, h }, j = JSON.stringify(m), n = now(); if (f || j !== last && n - lt > 30 || n - lt > 700) { last = j; lt = n; net.emit('i', m) } $('pdBar').style.transform = `rotate(${(s * 32).toFixed(1)}deg)` }; setInterval(send, 33);
  net.on('you', d => { scr.style.setProperty('--me', d.c); N(d.n) }); net.on('idle', d => { scr.classList.remove('live'); if (d.t) N(d.t); S(d.s || '') }); net.on('go', () => { scr.classList.add('live'); S(''); buzz(60) }); net.on('bz', d => buzz(cl(d.v | 0, 5, 300))); net.on('hud', d => { $('pdP').textContent = '₹' + d.m; scr.classList.toggle('slow', !!d.w) }); net.onLost = () => { scr.className = 'scr on wait'; N('Lost the big screen'); S('Reload this page to join again.') };
  const label = () => { $('pdTilt').textContent = 'Tilt: ' + (tilt ? 'on' : 'off'); scr.classList.toggle('thumb', !tilt) };
  const on = ok => { if (!ok) tilt = false; $('pdOn').style.display = 'none'; scr.className = 'scr on'; label(); S(ok ? 'Hold the phone sideways like a handlebar.' : 'Motion is blocked, so steer with the slider.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } leanSensor(v => { lean = v }, true) };
  N('One tap first'); S('Your phone needs permission to feel you steer.'); $('pdOn').style.display = ''; $('pdOn').onclick = async () => on(await askMotion());
  const press = (id, f, u) => { const e = $(id); e.onpointerdown = v => { v.preventDefault(); try { e.setPointerCapture(v.pointerId) } catch (x) { } e.classList.add('dn'); f(); send(true) }; e.onpointerup = e.onpointercancel = () => { e.classList.remove('dn'); u(); send(true) } };
  press('pdG', () => { g = 1 }, () => { g = 0 }); press('pdK', () => { k = 1; buzz(20) }, () => { k = 0 }); press('pdH', () => { h = 1; net.emit('grab', {}); buzz(15) }, () => { h = 0 });
  const sl = $('pdSl'), mv = e => { const r = sl.getBoundingClientRect(), port = innerHeight > innerWidth, v = port ? (e.clientY - r.top) / r.height * 2 - 1 : (e.clientX - r.left) / r.width * 2 - 1; hold = cl(v * 1.15, -1, 1); sl.firstElementChild.style.setProperty('--x', hold) }; sl.onpointerdown = e => { sl.setPointerCapture(e.pointerId); mv(e) }; sl.onpointermove = e => { if (e.buttons || e.pointerType === 'touch') mv(e) }; sl.onpointerup = sl.onpointercancel = () => { hold = 0; sl.firstElementChild.style.setProperty('--x', 0) };
  $('pdTilt').onclick = () => { tilt = !tilt; localStorage.setItem('mk-pad-tilt', tilt ? '1' : '0'); label(); buzz(15) }; return { net, on };
}
