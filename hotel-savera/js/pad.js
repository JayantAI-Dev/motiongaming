// The phone as the torch for the big screen: point it, shake it to wind it, walk with your thumb. Mr Pinto rings on it, and some things only whisper here.
import { join } from './net.js?v=1';
import { askMotion, pointSensor, shakeSensor, buzz } from './motion.js?v=1';
import * as au from './audio.js?v=1';
import { CALLS } from './levels.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, N = t => { $('pdN').textContent = t }; scr.className = 'scr on wait'; N('Finding the hotel'); S('Room ' + code);
  let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') } net.presence({ role: 'torch' });
  const m = { x: 0, y: 0, mx: 0, mz: 0, w: 0, r: 0 }; let last = '', lt = 0, sens = null, wb = false, sh = 0, on = true, live = false, motion = false;
  const send = f => { m.w = +(wb ? 1 : sh > .35 ? sh : 0).toFixed(2); const k = JSON.stringify(m), n = now(); if (f || k !== last && n - lt > 28 || n - lt > 600) { last = k; lt = n; net.emit('i', m) } }; setInterval(send, 30);
  const bulb = () => { scr.classList.toggle('lit', on && live) };
  net.on('go', () => { live = true; scr.className = 'scr on live'; N(''); S(''); bulb(); buzz(50) }); net.on('idle', d => { live = false; scr.classList.remove('live', 'lit', 'call'); N(d.t || 'Watch the big screen'); S(d.s || '') }); net.on('bz', d => buzz(Array.isArray(d.v) ? d.v.slice(0, 8).map(v => cl(v | 0, 0, 400)) : cl(d.v | 0, 5, 400)));
  net.on('st', d => { on = !!d.on; bulb(); $('pdC').style.setProperty('--c', cl(+d.c || 0, 0, 1)); $('pdC').classList.toggle('low', d.c < .22); $('pdG').textContent = String(d.g || '').slice(0, 90) }); net.on('wh', d => { if (/^w[1-9]$/.test(d.id)) au.say(d.id, { v: 1.6 }) });
  // the telephone
  let rt = 0; const answer = async () => { if (!rt) return; clearInterval(rt); rt = 0; au.quiet('rg', .05); scr.classList.remove('call'); net.emit('ans', {}); buzz(20) }; let cid = ''; net.on('call', d => { if (!CALLS[d.id]) return; cid = d.id; scr.classList.add('call'); au.loop('rg', 'ring', { v: .8, dry: 1 }); buzz([300, 200, 300]); clearInterval(rt); rt = setInterval(() => buzz([300, 200, 300]), 1900) }); net.on('talk', async d => { clearInterval(rt); rt = 0; au.quiet('rg', .05); scr.classList.remove('call'); if (CALLS[d.id]) { $('pdG').textContent = 'Mr Pinto is on the line'; const l = await au.say(d.id); net.emit('len', { l }) } }); net.on('hang', () => { au.hushLine(); clearInterval(rt); rt = 0; au.quiet('rg', .05); scr.classList.remove('call') }); $('pdA').onclick = answer;
  net.onLost = () => { live = false; scr.className = 'scr on wait'; N('The line went dead'); S('Reload this page to join again.') };
  N('One tap first'); S('Your phone needs permission to feel where you point it.'); $('pdOn').style.display = '';
  $('pdOn').onclick = async () => { au.init(); motion = await askMotion(); $('pdOn').style.display = 'none'; scr.className = 'scr on' + (live ? ' live' : ''); if (motion) { sens = pointSensor(q => { m.x = +cl(-q.yaw / .55, -1.3, 1.3).toFixed(3); m.y = +cl(q.pitch / .5, -1, 1).toFixed(3) }); shakeSensor(l => { sh = l }) } else scr.classList.add('drag'); N(live ? '' : 'Your phone is the torch'); S(live ? '' : motion ? 'Point the top edge at the big screen.' : 'Motion is blocked, so drag on the light to aim.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } bulb() };
  const press = (id, f, g) => { const e = $(id); e.onpointerdown = v => { v.preventDefault(); try { e.setPointerCapture(v.pointerId) } catch (x) { } e.classList.add('dn'); f(v); send(true) }; e.onpointerup = e.onpointercancel = () => { e.classList.remove('dn'); g && g(); send(true) } };
  press('pdW', () => { wb = true; buzz(20) }, () => { wb = false }); press('pdT', () => { net.emit('t', {}); buzz(25) }); press('pdZ', () => { if (sens) sens.centre(); buzz(15) });
  // walking pad: thumb anywhere on it
  const st = $('pdM'), kn = st.firstElementChild; let o = null; const mv = e => { let x = (e.clientX - o.x) / 62, y = (e.clientY - o.y) / 62; const l = Math.hypot(x, y); m.r = l > 1.5 ? 1 : 0; if (l > 1) { x /= l; y /= l } if (Math.hypot(x, y) < .18) x = y = 0; m.mx = +x.toFixed(2); m.mz = +(-y).toFixed(2); kn.style.transform = `translate(${x * 46}px,${y * 46}px)` }; st.onpointerdown = e => { e.preventDefault(); try { st.setPointerCapture(e.pointerId) } catch (x) { } const b = st.getBoundingClientRect(); o = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; if (Math.hypot(e.clientX - o.x, e.clientY - o.y) > 74) o = { x: e.clientX, y: e.clientY }; mv(e); send(true) }; st.onpointermove = e => { if (o) mv(e) }; st.onpointerup = st.onpointercancel = () => { o = null; m.mx = m.mz = m.r = 0; kn.style.transform = ''; send(true) };
  // without motion sensors: drag on the light
  const li = $('pdC'); let dg = null; li.onpointerdown = e => { dg = [e.clientX, e.clientY, m.x, m.y]; li.setPointerCapture(e.pointerId) }; li.onpointermove = e => { if (dg && !motion) { m.x = +cl(dg[2] + (e.clientX - dg[0]) / 120, -1.3, 1.3).toFixed(3); m.y = +cl(dg[3] - (e.clientY - dg[1]) / 120, -1, 1).toFixed(3) } }; li.onpointerup = () => { dg = null };
  return { net, m };
}
