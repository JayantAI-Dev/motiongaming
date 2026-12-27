// The phone as the rod for the big screen: hold it like a handle, flick to cast and strike, lean and lift it to fight, hold REEL.
import { join } from './net.js?v=1';
import { askMotion, rodSensor, flickSensor, buzz } from './motion.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export async function startPad(code, name, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, N = t => { $('pdN').textContent = t }; scr.className = 'scr on wait'; N('Finding the water'); S('Code ' + code); $('pdOn').style.display = 'none';
  let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') } net.presence({ role: 'rod', name });
  let el = 40, side = 0, r = 0, x = 0, y = 0, tilt = localStorage.getItem('rr-pad-tilt') !== '0', last = '', lt = 0, ok = false;
  const send = f => { const m = { e: Math.round(tilt && ok ? el : 40), s: Math.round(tilt && ok ? side : 0), r, x: +x.toFixed(2), y: +y.toFixed(2) }, k = JSON.stringify(m), n = now(); if (f || k !== last && n - lt > 30 || n - lt > 700) { last = k; lt = n; net.emit('i', m) } }; setInterval(send, 33);
  const flick = p => { net.emit('f', { p: +p.toFixed(2) }); buzz(18); scr.classList.add('tk'); setTimeout(() => scr.classList.remove('tk'), 160) };
  net.on('idle', d => { scr.classList.remove('live'); if (d.t) N(d.t); S(d.s || '') }); net.on('st', d => { scr.classList.add('live'); N(d.t || ''); S(d.s || ''); scr.style.setProperty('--te', cl(+d.e || 0, 0, 1.3)); $('pdF').textContent = d.b || 'FLICK' }); net.on('bz', d => buzz(cl(d.v | 0, 5, 400))); net.onLost = () => { scr.className = 'scr on wait'; N('Lost the big screen'); S('Reload this page to join again.') };
  const label = () => { $('pdTilt').textContent = 'Tilt: ' + (tilt && ok ? 'on' : 'off'); scr.classList.toggle('thumb', !tilt || !ok) };
  const on = v => { ok = v; $('pdOn').style.display = 'none'; scr.className = 'scr on'; label(); N('You have the rod'); S(v ? 'Hold the phone like a rod handle, top end forward.' : 'Motion is blocked, so move the rod with the pad below.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } if (v) { rodSensor((u, q) => { el = u; side = q }); flickSensor(p => { if (tilt) flick(p) }) } };
  N('One tap first'); S('Your phone needs permission to feel you cast.'); $('pdOn').style.display = ''; $('pdOn').onclick = async () => on(await askMotion());
  const press = (id, f, g) => { const e = $(id); e.onpointerdown = v => { v.preventDefault(); try { e.setPointerCapture(v.pointerId) } catch (q) { } e.classList.add('dn'); f(v); send(true) }; e.onpointerup = e.onpointercancel = () => { e.classList.remove('dn'); g && g(); send(true) } };
  press('pdR', () => { r = 1; buzz(12) }, () => { r = 0 }); press('pdF', () => flick(.72)); const st = $('pdSt'), mv = e => { const b = st.getBoundingClientRect(); x = cl((e.clientX - b.left) / b.width * 2.4 - 1.2, -1, 1); y = cl(1.2 - (e.clientY - b.top) / b.height * 2.4, -1, 1); st.firstElementChild.style.transform = `translate(${x * 40}px,${-y * 34}px)` }; st.onpointerdown = e => { st.setPointerCapture(e.pointerId); mv(e) }; st.onpointermove = e => { if (e.buttons || e.pointerType === 'touch') mv(e) }; st.onpointerup = st.onpointercancel = () => { x = y = 0; st.firstElementChild.style.transform = '' };
  $('pdTilt').onclick = () => { tilt = !tilt; localStorage.setItem('rr-pad-tilt', tilt ? '1' : '0'); label(); buzz(15) }; return { net, on, flick };
}
