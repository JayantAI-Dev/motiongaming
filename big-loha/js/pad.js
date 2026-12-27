// The phone as Loha's arm for the big screen: point it to move the hand, flick it to throw, hold SHIELD with the thumb.
import { join } from './net.js?v=1';
import { askMotion, pointSensor, flickSensor, buzz } from './motion.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export async function startPad(code, name, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, N = t => { $('pdN').textContent = t }; scr.className = 'scr on wait'; N('Looking for Loha'); S('Code ' + code); $('pdOn').style.display = 'none';
  let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') } net.presence({ role: 'arm', name });
  let x = 0, y = 0, s = 0, tilt = localStorage.getItem('bl-pad-tilt') !== '0', last = '', lt = 0, armed = false, sens = null;
  const send = f => { const m = { x: +x.toFixed(3), y: +y.toFixed(3), s }, k = JSON.stringify(m), n = now(); if (f || k !== last && n - lt > 30 || n - lt > 700) { last = k; lt = n; net.emit('i', m) } const d = $('pdDot').style; d.setProperty('--x', x); d.setProperty('--y', y) }; setInterval(send, 33);
  const thr = () => { if (!armed) return; net.emit('k', { a: 'throw' }); buzz(25); scr.classList.add('tk'); setTimeout(() => scr.classList.remove('tk'), 160) };
  net.on('you', d => { scr.style.setProperty('--me', d.c); N(d.n) }); net.on('idle', d => { scr.classList.remove('live'); if (d.t) N(d.t); S(d.s || '') }); net.on('go', () => { scr.classList.add('live'); S(''); sens && sens.zero(); buzz(60) }); net.on('bz', d => buzz(cl(d.v | 0, 5, 300))); net.on('hud', d => { scr.classList.toggle('full', !!d.p); $('pdSh').style.setProperty('--f', d.h + '%'); if (d.t != null) S(d.t) }); net.onLost = () => { scr.className = 'scr on wait'; N('Lost Loha'); S('Reload this page to join again.') };
  const label = () => { $('pdTilt').textContent = 'Tilt: ' + (tilt ? 'on' : 'off'); scr.classList.toggle('thumb', !tilt) };
  const on = ok => { armed = true; if (!ok) tilt = false; $('pdOn').style.display = 'none'; scr.className = 'scr on'; label(); S(ok ? 'Point the phone at the screen like a torch.' : 'Motion is blocked, so drag on the pad instead.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } sens = pointSensor((a, b) => { if (tilt) { x = cl(a / 26, -1, 1); y = cl(b / 20, -1, 1) } }); flickSensor(() => { if (tilt) thr() }) };
  N('One tap first'); S('Your phone needs permission to feel you move.'); $('pdOn').style.display = ''; $('pdOn').onclick = async () => on(await askMotion());
  const press = (id, f, g) => { const e = $(id); e.onpointerdown = v => { v.preventDefault(); try { e.setPointerCapture(v.pointerId) } catch (q) { } e.classList.add('dn'); f(v); send(true) }; e.onpointerup = e.onpointercancel = () => { e.classList.remove('dn'); g && g(); send(true) } };
  press('pdSh', () => { s = 1; buzz(20) }, () => { s = 0 }); press('pdTh', thr); press('pdAn', () => { net.emit('k', { a: 'anchor' }); buzz(40) }); $('pdMid').onclick = () => { sens && sens.zero(); x = y = 0; buzz(15) };
  const A = $('pdA'), mv = e => { if (tilt) return; const r = A.getBoundingClientRect(); x = cl(((e.clientX - r.left) / r.width * 2 - 1) * 1.15, -1, 1); y = cl((1 - (e.clientY - r.top) / r.height * 2) * 1.15, -1, 1) }; A.onpointerdown = e => { A.setPointerCapture(e.pointerId); mv(e) }; A.onpointermove = mv;
  $('pdTilt').onclick = () => { tilt = !tilt; localStorage.setItem('bl-pad-tilt', tilt ? '1' : '0'); if (!tilt) x = y = 0; label(); buzz(15) }; return { net, on, thr, set(a, b, c) { x = a; y = b; s = c } };
}
