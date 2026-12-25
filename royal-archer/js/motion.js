import * as THREE from 'three';
const eu = new THREE.Euler(), q1 = new THREE.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)), D = Math.PI / 180;
// Phone sensors: where the phone points, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}

// where the phone points, in radians: turning right is +yaw, tipping up is +pitch. Held upright like a bow the back of the phone
// is the front; held flat like a remote control it is the top edge. It only hands out changes, so it never needs lining up.
export function createAim(onMove) {
  const w = new THREE.Quaternion(), f = new THREE.Vector3(); let y0 = null, p0 = 0, flat = null, live = 0, sy = 0, sp = 0;
  const on = e => {
    if (e.alpha == null && e.beta == null) return; eu.set((e.beta || 0) * D, (e.alpha || 0) * D, -(e.gamma || 0) * D, 'YXZ'); w.setFromEuler(eu).multiply(q1); live = performance.now(); f.set(0, 0, -1).applyQuaternion(w); if (flat == null || Math.abs(f.y) > .92 && !flat || Math.abs(f.y) < .35 && flat) { flat = Math.abs(f.y) > .72; y0 = null } if (flat) f.set(0, 1, 0).applyQuaternion(w); const y = Math.atan2(f.x, -f.z), p = Math.asin(Math.max(-1, Math.min(1, f.y)));
    if (y0 == null) { y0 = y; p0 = p; sy = sp = 0; return } let dy = y - y0; if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI; const dp = p - p0; y0 = y; p0 = p; if (Math.abs(dy) > .6 || Math.abs(dp) > .6) return; sy = sy * .35 + dy * .65; sp = sp * .35 + dp * .65; onMove(sy, sp);
  };
  addEventListener('deviceorientation', on); return { get live() { return performance.now() - live < 1500 }, reset() { y0 = null }, stop() { removeEventListener('deviceorientation', on) } };
}
