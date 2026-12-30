// Phone sensors: where the phone points, whether it is being shaken, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
const D = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Direction of a phone axis in the room as yaw (left is plus) and pitch (up is plus).
// back: true = the way the back camera looks (playing on the phone itself); false = the top edge, like a torch in the hand
export function pointing(e, back) {
  const a = (e.alpha || 0) * D, b = (e.beta || 0) * D, g = (e.gamma || 0) * D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  const v = back ? [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -(cb * cg)] : [-sa * cb, ca * cb, sb]; return { yaw: Math.atan2(-v[0], v[1]), pitch: Math.asin(Math.max(-1, Math.min(1, v[2]))) }
}
// cb({ yaw, pitch }) relative to where the phone pointed when it started or was centred
export function pointSensor(cb, back) {
  let y0 = null, p0 = 0, sy = 0, sp = 0; const f = e => { if (e.beta == null) return; const q = pointing(e, back); if (y0 == null) { y0 = q.yaw; p0 = back ? q.pitch : Math.max(-.5, Math.min(.6, q.pitch)); sy = 0; sp = 0 } const y = wrap(q.yaw - y0), p = q.pitch - p0, k = Math.min(1, .25 + Math.hypot(wrap(y - sy), p - sp) * 6); sy = wrap(sy + wrap(y - sy) * k); sp += (p - sp) * k; cb({ yaw: sy, pitch: sp }) };
  addEventListener('deviceorientation', f); return { stop() { removeEventListener('deviceorientation', f) }, centre() { y0 = null } }
}
// cb(level): 0 still .. 1 shaking hard enough to wind the torch; jolt: any sudden movement
export function shakeSensor(cb) {
  let l = 0, lx = 0, ly = 0, lz = 0, gx = null, gy = 0, gz = 0; const f = e => { let a = e.acceleration; if (!a || a.x == null) { const q = e.accelerationIncludingGravity; if (!q || q.x == null) return; if (gx == null) { gx = q.x; gy = q.y; gz = q.z } gx += (q.x - gx) * .1; gy += (q.y - gy) * .1; gz += (q.z - gz) * .1; a = { x: q.x - gx, y: q.y - gy, z: q.z - gz } } const m = Math.hypot(a.x, a.y, a.z), j = Math.hypot(a.x - lx, a.y - ly, a.z - lz); lx = a.x; ly = a.y; lz = a.z; const v = Math.min(1.6, Math.max(0, (m - 5) / 9)); l += (v - l) * (v > l ? .35 : .06); cb(Math.min(1, l * 1.5), j) };
  addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f)
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); const t = Array.isArray(ms) ? ms.length : ms > 60 ? 2 : 1; for (let k = 1; k < Math.min(4, t); k++) setTimeout(() => sw.click(), 90 * k) } catch (e) { }
}
