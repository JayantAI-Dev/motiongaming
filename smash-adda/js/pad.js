// The phone as the paddle for a big screen. The screen tells us when the ball will arrive; we judge the swing and buzz
// here, on the phone, so the buzz comes the moment you hit and doesn't wait for the network.
import * as THREE from 'three';
import { join } from './net.js?v=1';
import { askMotion, createRacketSensor, buzz } from './motion.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), WIN = .17;
export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, big = t => { $('pdR').textContent = t }; scr.classList.add('on', 'off'); S('Connecting to the big screen'); $('pdOn').style.display = 'none'; $('pdC').style.display = 'none'; big('…');
  let net; try { net = await join(code) } catch (e) { scr.classList.remove('on'); return onFail(e.code || 'could not connect') }
  scr.classList.remove('off'); net.presence({ role: 'pad' }); let arr = null, rtt = 60, serve = false, armed = false, hitT = 0; const w = new THREE.Vector3(); let gyro = [0, 0, 0], tipV = [0, 1];
  net.onLost = () => { scr.classList.add('off'); S('Lost the big screen. Reload this page to join again.'); big('…') };
  net.on('in', d => { arr = d.eta == null ? null : now() + d.eta * 1000 - rtt / 2; serve = false }); net.on('serve', d => { serve = d.me; arr = null; S(d.me ? 'Your serve. Swing!' : 'Get ready') }); net.on('po', d => { t0s.push(now() - d.t); if (t0s.length > 6) t0s.shift(); rtt = Math.min(...t0s) });
  net.on('bz', () => { if (now() - hitT > 300) flash(.3) }); net.on('say', d => S(d.t)); const t0s = [], pg = setInterval(() => net.emit('pi', { t: now() }), 1500); net.emit('pi', { t: now() });
  const flash = p => { hitT = now(); buzz(p > .8 ? 90 : p > .45 ? 55 : 35); scr.classList.add('hit'); setTimeout(() => scr.classList.remove('hit'), 130) };
  // direction the tip of the paddle travels, measured at the fastest moment of the swing
  let pk = 0; const mot = e => { const r = e.rotationRate; if (!r) return; const m = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0); pk *= .9; if (m > 200 && m > pk) { pk = m; w.set(-(r.alpha || 0), 0, r.beta || 0).applyQuaternion(sensor.q); const l = Math.hypot(w.x, w.y, w.z) || 1; tipV = [w.x / l, w.y / l] } };
  const swing = p => {
    const t = now(), dt = arr == null ? 9 : (t - arr) / 1000, [sx, uy] = tipV, side = Math.max(-1, Math.min(1, sx * 1.1)), up = Math.abs(uy) < .3 && Math.abs(sx) < .55 ? .6 : uy; pk = 0; const ok = serve || Math.abs(dt) < WIN; if (ok) { flash(p); arr = null } else buzz(8); big(ok ? (p > .75 ? 'Smash!' : Math.abs(dt) < .06 ? 'Perfect!' : 'Hit!') : arr == null ? 'Swing!' : dt < 0 ? 'Too early' : 'Too late'); net.emit('sw', { dt: serve ? 0 : +dt.toFixed(3), p: +p.toFixed(2), up: +up.toFixed(2), side: +side.toFixed(2), ok }); if (serve) serve = false; clearTimeout(swing.t); swing.t = setTimeout(() => big('Swing!'), 900);
  };
  const sensor = createRacketSensor({ onSwing: p => { if (armed) swing(p) } });
  const on = () => { armed = true; addEventListener('devicemotion', mot); sensor.calibrate(); $('pdOn').style.display = 'none'; $('pdC').style.display = ''; big('Swing!'); S('Hold it like a paddle, top edge up. Point it at the big screen and tap Re-centre.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  $('pdOn').style.display = ''; big('Tap the button below'); S('Your phone needs permission to feel your swing.');
  $('pdOn').onclick = async () => { const ok = await askMotion(); if (!ok) { S('Motion is blocked. Allow “Motion & Orientation” for this site, then reload. You can also tap the circle to hit.'); } on() };
  $('pdC').onclick = () => { S(sensor.calibrate() ? 'Centred. Swing away!' : 'Move the phone a little and try again.'); buzz(20) };
  // no motion sensor? tapping the ring hits as well
  $('pdR').onpointerdown = e => { if (!armed) return; const r = $('pdR').getBoundingClientRect(); tipV = [(e.clientX - r.left - r.width / 2) / r.width * 1.6, .8]; swing(.45) };
  return { net, swing, stop() { clearInterval(pg); sensor.stop(); net.leave() } };
}
