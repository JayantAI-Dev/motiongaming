// The phone as the kettle for a big screen: point it left or right to move, tip it down to pour, shake it to mix.
import * as THREE from 'three';
import { join } from './net.js?v=1';
import { askMotion, createRacketSensor, buzz } from './motion.js?v=1';
import { shakeSensor } from './input.js?v=1';
const $ = id => document.getElementById(id), cl = (v, a, b) => Math.max(a, Math.min(b, v));
export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, big = t => { $('pdR').textContent = t }; scr.classList.add('on', 'off'); S('Connecting to the big screen'); $('pdOn').style.display = $('pdC').style.display = 'none'; big('…');
  let net; try { net = await join(code) } catch (e) { scr.classList.remove('on'); return onFail(e.code || 'could not connect') } scr.classList.remove('off'); net.presence({ role: 'pad' }); net.onLost = () => { scr.classList.add('off'); S('Lost the big screen. Reload this page to join again.'); big('…') };
  const tip = new THREE.Vector3(); let armed = false, X = 0, pour = false, h = 0, press = false, stopS = null, sent = ''; const sensor = createRacketSensor({});
  net.on('say', d => { big(d.t); if (d.b) buzz(d.b); if (d.c) { scr.classList.add(d.c); setTimeout(() => scr.classList.remove(d.c), 260) } });
  const tick = () => { if (!armed) return; if (sensor.have) { tip.set(0, 1, 0).applyQuaternion(sensor.q); const yaw = Math.atan2(tip.x, Math.max(.25, -tip.z)); X += (cl(yaw / .55, -1.1, 1.1) - X) * .4; const down = -tip.y; pour = press || down > (pour ? .20 : .30); h = press ? .15 : cl((down - .50) / .32, 0, 1) } else pour = press; scr.classList.toggle('pour', pour); const m = { x: +X.toFixed(3), p: pour ? 1 : 0, h: +h.toFixed(2) }, k = JSON.stringify(m); if (k !== sent) { sent = k; net.emit('k', m) } }, iv = setInterval(tick, 33), keep = setInterval(() => { sent = '' }, 400);
  const on = () => { armed = true; sensor.calibrate(); $('pdOn').style.display = 'none'; $('pdC').style.display = ''; big('Tip to pour'); S('Hold it flat like a kettle, top edge towards the screen. Point left or right to move, tip the top edge down to pour, shake to mix.'); stopS = shakeSensor(p => { net.emit('sh', { p: p > .7 ? 1.3 : 1 }); buzz(12) }); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  $('pdOn').style.display = ''; big('Tap the button below'); S('Your phone needs permission to feel you pour.'); $('pdOn').onclick = async () => { const ok = await askMotion(); on(); if (!ok) S('Motion is blocked. Allow “Motion & Orientation” for this site, then reload.') }; $('pdC').onclick = () => { S(sensor.calibrate() ? 'Centred on the middle of the counter.' : 'Move the phone a little and try again.'); buzz(20) };
  $('pdR').onpointerdown = () => { if (armed) press = true }; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('pdR').addEventListener(e, () => { press = false });
  return { net, stop() { clearInterval(iv); clearInterval(keep); sensor.stop(); stopS && stopS(); net.leave() } };
}
