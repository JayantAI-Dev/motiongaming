// The phone as the sword for a big screen. The screen tells us when a cut will land; we judge the swing and buzz here,
// on the phone, so the buzz comes the moment steel meets steel and doesn't wait for the network.
import * as THREE from 'three';
import { join } from './net.js?v=1';
import { askMotion, createRacketSensor, buzz } from './motion.js?v=1';
import { readCut } from './input.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), TO = { R: 'L', L: 'R', U: 'D', D: 'U' }, MIR = { R: 'L', L: 'R', U: 'U', D: 'D' };
export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, big = t => { $('pdR').textContent = t }; scr.classList.add('on', 'off'); S('Connecting to the big screen'); $('pdOn').style.display = $('pdC').style.display = 'none'; big('…');
  let net; try { net = await join(code) } catch (e) { scr.classList.remove('on'); return onFail(e.code || 'could not connect') }
  scr.classList.remove('off'); net.presence({ role: 'pad' }); let arr = null, inD = '', rtt = 60, armed = false, hitT = 0, tipV = [0, 1], held = false; const w = new THREE.Vector3(), t0s = [];
  net.onLost = () => { scr.classList.add('off'); S('Lost the big screen. Reload this page to join again.'); big('…') };
  net.on('in', d => { arr = d.eta == null ? null : now() + d.eta * 1000 - rtt / 2; inD = d.d || '' }); net.on('po', d => { t0s.push(now() - d.t); if (t0s.length > 6) t0s.shift(); rtt = Math.min(...t0s) }); net.on('say', d => S(d.t)); net.on('bz', d => { if (now() - hitT > 260) flash(d.p || .4, d.hurt) });
  const pg = setInterval(() => net.emit('pi', { t: now() }), 1500); net.emit('pi', { t: now() });
  const flash = (p, hurt) => { hitT = now(); buzz(p > .8 ? 110 : p > .45 ? 60 : 30); scr.classList.add(hurt ? 'hurt' : 'hit'); setTimeout(() => scr.classList.remove('hit', 'hurt'), 140) };
  // the way the point of the blade travels, measured at the fastest moment of the swing
  let pk = 0; const mot = e => { const r = e.rotationRate; if (!r) return; const m = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0); pk *= .9; if (m > 180 && m > pk) { pk = m; w.set(-(r.alpha || 0), 0, r.beta || 0).applyQuaternion(sensor.q); const l = Math.hypot(w.x, w.y) || 1; tipV = [w.x / l, w.y / l] } };
  const tip = new THREE.Vector3(); let sent = [9, 9, 9]; const lt = setInterval(() => { if (!armed || !sensor.have) return; tip.set(0, 1, 0).applyQuaternion(sensor.q); const a = [tip.x, tip.y, -tip.z]; if (Math.abs(a[0] - sent[0]) + Math.abs(a[1] - sent[1]) + Math.abs(a[2] - sent[2]) < .02) return; sent = a; net.emit('a', { x: +a[0].toFixed(3), y: +a[1].toFixed(3), z: +a[2].toFixed(3) }) }, 45);
  const swing = (p, v = tipV) => {
    const t = now(), dt = arr == null ? null : (t - arr) / 1000, c = readCut(v[0], v[1]); pk = 0; const near = dt != null && dt > -.34 && dt < .2, ok = near && (inD === 'T' ? c.dir !== 'D' : TO[c.dir] === MIR[inD]); if (ok) { flash(Math.abs(dt) < .12 ? 1 : .6); arr = null } else buzz(10);
    big(ok ? (Math.abs(dt) < .12 ? 'Perfect!' : 'Met!') : near ? 'Wrong side' : dt != null && dt < 0 && dt > -.8 ? 'Too early' : 'Cut!'); net.emit('sw', { d: c.dir, a: +c.ang.toFixed(2), p: +p.toFixed(2), dt: near ? +dt.toFixed(3) : null }); clearTimeout(swing.t); swing.t = setTimeout(() => big(held ? 'Shield up' : 'Hold for shield'), 700);
  };
  const sensor = createRacketSensor({ onSwing: p => { if (armed) swing(p) } });
  const on = () => { armed = true; addEventListener('devicemotion', mot); sensor.calibrate(); $('pdOn').style.display = 'none'; $('pdC').style.display = ''; big('Hold for shield'); S('Grip it like a sword, top edge up. Point it at the big screen and tap Re-centre, then swing.'); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  $('pdOn').style.display = ''; big('Tap the button below'); S('Your phone needs permission to feel your swing.');
  $('pdOn').onclick = async e => { e.stopPropagation(); if (!(await askMotion())) S('Motion is blocked. Allow “Motion & Orientation” for this site, then reload.'); on() };
  $('pdC').onclick = e => { e.stopPropagation(); S(sensor.calibrate() ? 'Centred. Swing to cut. Swing towards the blade to meet it.' : 'Move the phone a little and try again.'); buzz(20) };
  // anywhere on the screen: hold = shield, quick tap on the left or right = step that way
  let t0 = 0, x0 = 0, tm = 0; const dn = e => { if (!armed || e.target.tagName === 'BUTTON') return; t0 = now(); x0 = e.clientX; tm = setTimeout(() => { held = true; net.emit('sh', { v: 1 }); big('Shield up'); buzz(12); scr.classList.add('shield') }, 170) }, up = () => { if (!t0) return; clearTimeout(tm); if (held) { held = false; net.emit('sh', { v: 0 }); scr.classList.remove('shield'); big('Hold for shield') } else if (now() - t0 < 260) { net.emit('st', { d: x0 < innerWidth / 2 ? -1 : 1 }); buzz(12) } t0 = 0 };
  scr.addEventListener('pointerdown', dn); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  return { net, swing, get arr() { return arr }, stop() { clearInterval(pg); clearInterval(lt); removeEventListener('devicemotion', mot); sensor.stop(); net.leave() } };
}
