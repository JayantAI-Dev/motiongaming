// The phone as a racket: its orientation (turned into the player's own frame, so "forward" is
// wherever the phone pointed when you pressed Ready) and swing detection from the gyroscope.
// Also the hit buzz: navigator.vibrate on Android, and the iOS 18 switch-tap haptic as a fallback.
import * as THREE from 'three';

const zee = new THREE.Vector3(0, 0, 1), eu = new THREE.Euler(), q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const D = Math.PI / 180;

export async function askMotion() {
  let ok = true;
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { }
  return ok;
}

export function createRacketSensor({ onSwing, onTilt } = {}) {
  const world = new THREE.Quaternion(), off = new THREE.Quaternion(), local = new THREE.Quaternion();
  let have = false, calibrated = false, live = 0, gyro = false;
  const top = new THREE.Vector3();
  function onOri(e) {
    if (e.alpha == null && e.beta == null) return;
    eu.set((e.beta || 0) * D, (e.alpha || 0) * D, -(e.gamma || 0) * D, 'YXZ');
    world.setFromEuler(eu); world.multiply(q1); world.multiply(q0.setFromAxisAngle(zee, 0));
    have = true; live = performance.now();
    local.copy(off).multiply(world);
    onTilt && onTilt(local);
  }
  // swing: angular speed crosses a threshold, report at its peak (that's when a real racket meets the ball)
  let inSw = false, peak = 0, t0 = 0, cool = 0;
  function onMot(e) {
    const r = e.rotationRate; const now = performance.now();
    let mag = 0;
    if (r && (r.alpha != null || r.beta != null)) { gyro = true; mag = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) }
    else if (!gyro) { const a = e.acceleration; if (a && a.x != null) mag = Math.hypot(a.x, a.y, a.z) * 22 }
    if (now < cool) return;
    if (!inSw) { if (mag > 320) { inSw = true; peak = mag; t0 = now } return }
    if (mag > peak) peak = mag;
    if (mag < peak * 0.62 || now - t0 > 140) {
      inSw = false; cool = now + 380;
      onSwing && onSwing(Math.max(0, Math.min(1, (peak - 320) / 1200)));
    }
  }
  window.addEventListener('deviceorientation', onOri);
  window.addEventListener('devicemotion', onMot);
  return {
    get have() { return have && performance.now() - live < 1500 }, get calibrated() { return calibrated },
    get q() { return local },
    // make "where the phone points now" the forward direction (towards the screen)
    calibrate() {
      if (!have) return false;
      top.set(0, 1, 0).applyQuaternion(world); top.y = 0;
      if (top.lengthSq() < 0.09) { top.set(0, 0, -1).applyQuaternion(world); top.y = 0 }
      if (top.lengthSq() < 0.0001) return false;
      top.normalize(); off.setFromUnitVectors(top, new THREE.Vector3(0, 0, -1));
      calibrated = true; return true;
    },
    stop() { window.removeEventListener('deviceorientation', onOri); window.removeEventListener('devicemotion', onMot) },
  };
}

// buzz on a hit. iOS Safari has no vibrate(); on iOS 18+ toggling a switch checkbox gives a haptic tick.
let sw = null;
export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try {
    if (!sw) {
      const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l;
    }
    sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90);
  } catch (e) { }
}
