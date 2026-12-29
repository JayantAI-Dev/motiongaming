// Phone sensors: on foot, moving the phone moves your head; in the jeep, the phone is the steering wheel. And the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// Reports how far the back of the phone has turned since the last reading: left is plus yaw, up is plus pitch (radians)
export function aimSensor(cb) {
  const D = Math.PI / 180; let ly = null, lp = 0, ay = 0, ap = 0;
  const f = e => {
    if (e.beta == null || e.alpha == null) return; const a = e.alpha * D, b = e.beta * D, g = e.gamma * D, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb_ = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
    // the third column of the phone's turn matrix is where its screen faces; the lens looks the other way
    const x = -(ca * sg + sa * sb * cg), y = -(sa * sg - ca * sb * cg), z = -(cb_ * cg), yaw = Math.atan2(-x, y), pitch = Math.asin(Math.max(-1, Math.min(1, z))); if (Math.abs(z) > .97) { ly = null; return }
    if (ly == null) { ly = yaw; lp = pitch; return } let d = yaw - ly; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; const p = pitch - lp; ly = yaw; lp = pitch; if (Math.abs(d) > .6 || Math.abs(p) > .6) return; ay += (d - ay) * .6; ap += (p - ap) * .6; cb(ay, ap);
  }; addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f);
}
// How far the phone is turned like a steering wheel, right is plus (radians), however it is held
export function wheelSensor(cb) {
  const D = Math.PI / 180; let v = 0; const f = e => { if (e.beta == null || e.gamma == null) return; const b = e.beta * D, g = e.gamma * D, ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b), a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * D, x = ux * Math.cos(a) - uy * Math.sin(a); v += (Math.asin(Math.max(-1, Math.min(1, -x))) - v) * .45; cb(v) }; addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f);
}
export const wheel = r => { const a = Math.abs(r); return a < .05 ? 0 : Math.sign(r) * Math.min(1, (a - .05) / .5) };
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
