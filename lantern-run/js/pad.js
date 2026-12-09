// Phone controller: tilt to walk, hold steady to protect the flame. Player 2 cups the flame by holding their phone flat and still.
import { join } from './net.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const needPerm = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

let pid = ''; try { pid = sessionStorage.getItem('lr_pid') || '' } catch (e) {}
if (!pid) { pid = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('lr_pid', pid) } catch (e) {} }

const st = { fwd: 0, lat: 0, jolt: 0, cup: 0, mot: false, b0: null, g0: null, beta: 0, gamma: 0, lastOri: 0, slot: -1, phase: '', touch: null };
let room = null, linked = 0, sendT = 0, lastPhase = '';
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p) } catch (e) {} };

export function initPad(code) {
  $('codeIn').value = code || '';
  $('joinBtn').onclick = () => go($('codeIn').value);
  $('codeIn').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) });
  $('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') go($('codeIn').value) });
  if (code && /^[A-Z]{4}$/i.test(code)) go(code);
}

async function go(c) {
  c = (c || '').trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(c)) { $('jErr').textContent = 'Enter the 4 letters from the big screen.'; return }
  const b = $('joinBtn'); b.disabled = true; b.textContent = 'Joining…'; $('jErr').textContent = '';
  // motion permission must be asked inside the tap on iPhone
  await askMotion();
  try {
    room = await join(c);
  } catch (e) { b.disabled = false; b.textContent = 'Join'; $('jErr').textContent = 'Could not join (' + (e.code || 'error') + '). Check the code on the screen.'; return }
  history.replaceState(null, '', '#join-' + c);
  $('joinCard').classList.add('hide'); $('padUI').classList.remove('hide');
  wake();
  room.on('state', onState); room.on('buzz', d => { if (d.pid === pid) buzz(d.p || [40]) });
  room.presence({ role: 'pad', pid, fwd: 0, lat: 0, jolt: 0, cup: 0, mot: st.mot }); room.emit('hello', { pid });
  setInterval(() => { $('link').textContent = now() - linked < 3000 ? 'Linked · room ' + c : 'Looking for screen ' + c + '…'; $('link').classList.toggle('on', now() - linked < 3000); if (now() - linked > 3000) room.emit('hello', { pid }) }, 1000);
  setInterval(send, 50);
}

async function askMotion() {
  try {
    if (isIOS && needPerm()) {
      const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { noMotion('Motion access was not allowed, so drag on the pad to walk.'); return }
      try { await DeviceMotionEvent.requestPermission() } catch (e) {}
    }
  } catch (e) { noMotion(); return }
  addEventListener('deviceorientation', onOri); addEventListener('devicemotion', onMot);
  setTimeout(() => { if (!st.lastOri) noMotion() }, 2500);
}
function noMotion(t) { st.mot = false; $('motTxt').textContent = t || 'This phone does not share motion with the browser, so drag on the pad to walk.'; $('padUI').classList.add('nomo') }

function onOri(e) {
  if (e.beta == null) return; st.lastOri = now(); st.mot = true;
  st.beta = e.beta; st.gamma = e.gamma;
  if (st.b0 == null) recentre();
}
let lp = null;
function onMot(e) {
  let a = 0;
  if (e.acceleration && e.acceleration.x != null) a = Math.hypot(e.acceleration.x, e.acceleration.y, e.acceleration.z);
  else if (e.accelerationIncludingGravity) { const g = e.accelerationIncludingGravity; if (!lp) lp = { x: g.x, y: g.y, z: g.z }; lp.x += (g.x - lp.x) * 0.1; lp.y += (g.y - lp.y) * 0.1; lp.z += (g.z - lp.z) * 0.1; a = Math.hypot(g.x - lp.x, g.y - lp.y, g.z - lp.z) }
  const r = e.rotationRate ? Math.hypot(e.rotationRate.alpha || 0, e.rotationRate.beta || 0, e.rotationRate.gamma || 0) : 0;
  const j = a / 2.5 + r / 220;
  st.jolt = Math.max(st.jolt, j);
}
function recentre() { st.b0 = st.beta; st.g0 = st.gamma; buzz(15) }

function send() {
  if (!room) return;
  if (st.mot && st.b0 != null) {
    const db = st.beta - st.b0, dg = st.gamma - st.g0, dz = (v, z) => Math.sign(v) * Math.max(0, Math.abs(v) - z);
    st.fwd = clamp(-dz(db, 4) / 16, -1, 1); st.lat = clamp(dz(dg, 4) / 16, -1, 1);
    st.cup = Math.abs(db) < 22 && Math.abs(dg) < 22 && st.jolt < 0.7 ? 1 : 0;
  }
  if (st.touch) { st.fwd = st.touch.fwd; st.lat = st.touch.lat }
  const p2 = st.slot === 1;
  room.presence({ role: 'pad', pid, fwd: p2 ? 0 : +st.fwd.toFixed(2), lat: p2 ? 0 : +st.lat.toFixed(2), jolt: +st.jolt.toFixed(2), cup: p2 ? st.cup : 0, mot: st.mot });
  // UI
  const j = st.jolt; $('steady').style.setProperty('--j', Math.min(1, j / 2.2).toFixed(2));
  $('steadyT').textContent = j > 2.1 ? 'Too sudden!' : j > 0.6 ? 'Careful…' : 'Steady';
  $('tiltDot').style.transform = `translate(${st.lat * 60}px, ${-st.fwd * 60}px)`;
  if (p2) $('cupT').textContent = st.cup ? 'Hands cupped round the flame' : 'Hold flat and still to cup the flame';
  st.jolt *= 0.55;
}

function onState(m) {
  linked = now(); st.phase = m.phase;
  st.slot = (m.pids || []).indexOf(pid);
  const p2 = st.slot === 1;
  $('padUI').classList.toggle('p2', p2);
  $('role').textContent = st.slot < 0 ? 'Waiting for a place…' : p2 ? 'P2 · Cupped hands' : 'P1 · Candle bearer';
  $('lvT').textContent = `${(m.lv | 0) + 1}. ${m.name || ''}`;
  $('fM').style.width = (m.f * 100) + '%'; $('relT').textContent = m.nrel ? `Notes ${m.rel}/${m.nrel}` : ''; $('leftT').textContent = m.phase === 'play' && m.left != null ? `${m.left} m left` : ''; $('pwT').textContent = (m.pw || []).join(' · '); $('wM').style.width = (m.wax * 100) + '%';
  const lab = { lobby: 'Start', story: 'Continue', clear: 'Next cave', win: 'Play again' }[m.phase];
  $('actB').classList.toggle('hide', !lab || p2); if (lab) $('actB').textContent = lab;
  $('lvP').classList.toggle('hide', m.phase !== 'lobby' || p2); $('lvN').classList.toggle('hide', m.phase !== 'lobby' || p2); $('lvRow').classList.toggle('hide', !lab || p2);
  $('warnT').classList.toggle('on', !!m.warn);
  if (m.phase === 'out' && lastPhase !== 'out') buzz([160, 60, 160]);
  lastPhase = m.phase;
}

// ---------- buttons & touch fallback
document.addEventListener('DOMContentLoaded', () => {});
export function wirePad() {
  $('actB').onclick = () => { room && room.emit('act', { pid }); buzz(20) };
  $('lvP').onclick = () => room && room.emit('lv', { d: -1 });
  $('lvN').onclick = () => room && room.emit('lv', { d: 1 });
  $('cenB').onclick = recentre;
  const area = $('tilt');
  area.addEventListener('pointerdown', e => { if (st.mot) { recentre(); return } area.setPointerCapture(e.pointerId); st.touch = { x: e.clientX, y: e.clientY, fwd: 0, lat: 0 } });
  area.addEventListener('pointermove', e => { if (!st.touch) return; st.touch.lat = clamp((e.clientX - st.touch.x) / 70, -1, 1); st.touch.fwd = clamp(-(e.clientY - st.touch.y) / 70, -1, 1) });
  ['pointerup', 'pointercancel'].forEach(t => area.addEventListener(t, () => { if (st.touch) { st.touch = null; st.fwd = st.lat = 0 } }));
}
async function wake() { try { await navigator.wakeLock?.request('screen') } catch (e) {} document.addEventListener('visibilitychange', () => { if (!document.hidden) try { navigator.wakeLock?.request('screen') } catch (e) {} }) }
