// The phone as the controller for the big screen, held upright or sideways. The left thumb steers from wherever it lands, so you never
// have to look down; the right thumb hits, kicks, brakes and fires turbo. Tilt steering is a switch, off until you ask for it.
import { join } from './net.js?v=2';
import { askMotion, leanSensor, buzz } from './motion.js?v=2';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v)), REACH = 52;   // px of thumb travel for full lock
export async function startPad(code, name, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, N = t => { $('pdN').textContent = t }, css = (k, v) => scr.style.setProperty(k, v); scr.className = 'scr on wait'; N('Finding the big screen'); S('');
  let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') } net.presence({ role: 'bike', name });
  let lean = 0, tilt = false, stop = null, b = 0, t = 0, hold = 0, drag = null, last = '', lt = 0, who = '';
  const curve = v => Math.sign(v) * Math.abs(v) ** 1.3, knob = $('pdSl').firstElementChild;
  const send = f => { const s = drag ? curve(hold) : tilt ? Math.sign(lean) * cl((Math.abs(lean) - 2) / 24, 0, 1) : 0, m = { s: +s.toFixed(2), b, t }, j = JSON.stringify(m), n = now(); knob.style.setProperty('--x', drag ? hold : s); if (f || j !== last && n - lt > 30 || n - lt > 500) { last = j; lt = n; net.emit('i', m) } }; setInterval(send, 33);
  const free = () => { drag = null; hold = b = t = 0; for (const k of ['pdB', 'pdT', 'pdH', 'pdK']) $(k).classList.remove('dn'); send(true) };
  net.on('you', d => { css('--me', d.c); who = d.n; N(who) }); net.on('idle', d => { free(); scr.classList.remove('live'); scr.classList.toggle('again', !!d.again); N(d.t || who); S(d.s || '') });
  net.on('go', () => { scr.classList.add('live'); scr.classList.remove('again'); N(who); S(''); buzz(60) }); net.on('bz', d => buzz(cl(d.v | 0, 5, 300)));
  net.on('hud', d => { $('pdP').textContent = d.p; css('--h', d.h + '%'); css('--j', d.j + '%'); $('pdH').textContent = d.w || 'Hit'; $('pdT').classList.toggle('hot', d.j > 25) }); net.onLost = () => { scr.className = 'scr on wait'; N('Lost the big screen'); S('Reload this page to join again.') };
  const label = () => { $('pdTilt').textContent = 'Tilt: ' + (tilt ? 'on' : 'off'); $('pdSl').lastElementChild.textContent = tilt ? 'Tilt or slide' : 'Slide to steer' };
  const setTilt = async v => { if (v && !(await askMotion())) { S('Motion is blocked for this site, so steer with your thumb.'); setTimeout(() => S(''), 4000); v = false } tilt = v; if (stop) { stop(); stop = null } lean = 0; if (v) stop = leanSensor(x => { lean = x }, true); localStorage.setItem('tk-pad-tilt', v ? '1' : '0'); label() };
  const sl = $('pdSl'); sl.onpointerdown = e => { e.preventDefault(); try { sl.setPointerCapture(e.pointerId) } catch (x) { } drag = { id: e.pointerId, x: e.clientX }; hold = 0; send(true) };
  // the middle trails behind the thumb, so turning back answers at once
  sl.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; const d = e.clientX - drag.x; if (Math.abs(d) > REACH) drag.x = e.clientX - Math.sign(d) * REACH; hold = cl(d / REACH, -1, 1); send() }; sl.onpointerup = sl.onpointercancel = e => { if (drag && e.pointerId === drag.id) { drag = null; hold = 0; send(true) } };
  const act = k => { net.emit('act', { k }); buzz(18) }, press = (id, f, u) => { const e = $(id); e.onpointerdown = v => { v.preventDefault(); try { e.setPointerCapture(v.pointerId) } catch (x) { } e.classList.add('dn'); f(); send(true) }; e.onpointerup = e.onpointercancel = () => { e.classList.remove('dn'); u && u(); send(true) } };
  press('pdH', () => act('hit')); press('pdK', () => act('kick')); press('pdB', () => { b = 1 }, () => { b = 0 }); press('pdT', () => { t = 1; buzz(25) }, () => { t = 0 });
  // no page scrolling, zooming or swiping back while you play
  $('pdC').addEventListener('touchstart', e => e.preventDefault(), { passive: false }); scr.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); scr.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', free);
  const awake = () => { try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } }; awake(); document.addEventListener('visibilitychange', () => { if (document.hidden) free(); else awake() }); scr.addEventListener('pointerdown', awake, { once: true });
  $('pdA').onclick = () => { buzz(20); net.emit('next', {}) }; $('pdTilt').onclick = () => { buzz(15); setTilt(!tilt) }; scr.className = 'scr on'; label(); if (localStorage.getItem('tk-pad-tilt') === '1' && !(window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)) setTilt(true); net.emit('ready', {}); return { net };
}
