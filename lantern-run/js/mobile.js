// Single-phone play: the phone shows the cave and is the candle.
// Left thumb: drag anywhere on the left half to walk (the stick appears under your thumb).
// Right thumb: drag anywhere on the right half to look around, all the way round. Hold Shield to cup the flame.
// Gyro look (off by default): turn the phone itself to look around.
import * as THREE from 'three';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);

export function makeMobileInput() {
  const st = { stick: null, cup: false, look: null, ldx: 0, ldy: 0, gyro: localStorage.getItem('lr_gyro') === '1', ori: null, ref: null };
  const angle = () => { const a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0); return ((a % 360) + 360) % 360 };
  // the phone's facing, as a camera would see it (same maths as three.js's old DeviceOrientationControls)
  const q = new THREE.Quaternion(), e = new THREE.Euler(), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), qz = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), D = Math.PI / 180;
  const facing = () => {
    const o = st.ori; if (!o) return null;
    e.set(o.beta * D, o.alpha * D, -o.gamma * D, 'YXZ'); q.setFromEuler(e); q.multiply(q1); q.multiply(qz.setFromAxisAngle(Z, -angle() * D));
    e.setFromQuaternion(q, 'YXZ'); return { yaw: e.y, pitch: e.x };
  };
  addEventListener('deviceorientation', ev => { if (ev.alpha == null) return; st.ori = { alpha: ev.alpha, beta: ev.beta, gamma: ev.gamma } });
  function recentre() { st.ref = facing() }

  // floating thumb stick: it appears wherever the left thumb lands
  const zone = $('stickZone'), stick = $('stick'), knob = $('knob'), R = 60;
  const home = () => { stick.style.left = ''; stick.style.top = ''; stick.classList.remove('on') };
  zone.addEventListener('pointerdown', ev => {
    ev.preventDefault(); if (st.stick) return; zone.setPointerCapture(ev.pointerId);
    st.stick = { id: ev.pointerId, cx: ev.clientX, cy: ev.clientY, x: 0, y: 0 };
    stick.style.left = (ev.clientX - 70) + 'px'; stick.style.top = (ev.clientY - 70) + 'px'; stick.classList.add('on'); move(ev);
  });
  const move = ev => {
    if (!st.stick || ev.pointerId !== st.stick.id) return;
    let dx = (ev.clientX - st.stick.cx) / R, dy = (ev.clientY - st.stick.cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l }
    st.stick.x = dx; st.stick.y = -dy; knob.style.transform = `translate(${dx * 44}px,${dy * 44}px)`;
  };
  zone.addEventListener('pointermove', move);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => zone.addEventListener(t, ev => { if (st.stick && ev.pointerId === st.stick.id) { st.stick = null; knob.style.transform = ''; home() } }));

  // look: drag on the right half
  const lz = $('lookZone');
  lz.addEventListener('pointerdown', ev => { ev.preventDefault(); if (st.look) return; lz.setPointerCapture(ev.pointerId); st.look = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; lz.classList.add('used') });
  lz.addEventListener('pointermove', ev => { if (!st.look || ev.pointerId !== st.look.id) return; st.ldx += ev.clientX - st.look.x; st.ldy += ev.clientY - st.look.y; st.look.x = ev.clientX; st.look.y = ev.clientY });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => lz.addEventListener(t, ev => { if (st.look && ev.pointerId === st.look.id) st.look = null }));

  // shield button (hold)
  const sh = $('shieldB');
  sh.addEventListener('pointerdown', ev => { ev.preventDefault(); sh.setPointerCapture(ev.pointerId); st.cup = true; sh.classList.add('on'); try { navigator.vibrate && navigator.vibrate(10) } catch (er) {} });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => sh.addEventListener(t, () => { st.cup = false; sh.classList.remove('on') }));

  // gyro look on/off
  const tb = $('tiltB');
  const showG = () => { tb.textContent = st.gyro ? 'Gyro look: on' : 'Gyro look: off'; tb.classList.toggle('on', st.gyro) };
  tb.addEventListener('click', () => { st.gyro = !st.gyro; localStorage.setItem('lr_gyro', st.gyro ? '1' : '0'); recentre(); showG() });
  showG();

  return {
    recentre,
    read() {
      let fwd = 0, lat = 0;
      if (st.stick) { fwd = st.stick.y; lat = st.stick.x; if (Math.abs(fwd) < 0.15) fwd = 0; if (Math.abs(lat) < 0.15) lat = 0 }
      // a full swipe across the screen turns you about half way round
      const w = innerWidth || 800, h = innerHeight || 400;
      const look = { dx: st.ldx / w * 3.4, dy: st.ldy / h * 1.6 }; st.ldx = st.ldy = 0;
      let gyaw = 0, gpitch = 0;
      if (st.gyro) { const f = facing(); if (f && !st.ref) st.ref = f; if (f && st.ref) { gyaw = -(f.yaw - st.ref.yaw); gpitch = f.pitch - st.ref.pitch; if (gyaw > Math.PI) gyaw -= 2 * Math.PI; if (gyaw < -Math.PI) gyaw += 2 * Math.PI } }
      return { fwd, lat, jolt: 0, cup: st.cup ? 1 : 0, look, gyaw, gpitch: clamp(gpitch, -1, 1), mot: !!st.ori };
    },
  };
}

export async function askMotion() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      await DeviceOrientationEvent.requestPermission();
      try { await DeviceMotionEvent.requestPermission() } catch (e) {}
    }
  } catch (e) {}
}
