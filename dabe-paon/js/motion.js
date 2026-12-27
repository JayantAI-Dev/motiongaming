// Phone sensors: leaning the phone to walk, twisting it to turn a safe dial, and the buzz.
const RAD = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v));
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// how far the phone leans from the way it was held when play began, in degrees: cb(right, towards you). zero() takes the present hold as level
export function leanSensor(cb) {
  let s0 = null, f0 = 0, a = 0, b = 0; const f = e => { if (e.gamma == null || e.beta == null) return; const B = e.beta * RAD, g = e.gamma * RAD, o = ((screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) + 360) % 360; let x = -Math.cos(B) * Math.sin(g), y = Math.sin(B); const z = Math.cos(B) * Math.cos(g); if (o === 90) [x, y] = [-y, x]; else if (o === 180) [x, y] = [-x, -y]; else if (o === 270) [x, y] = [y, -x];
    const sd = Math.asin(cl(-x, -1, 1)) / RAD, fo = Math.atan2(y, z) / RAD; if (s0 == null) { s0 = cl(sd, -12, 12); f0 = cl(fo, 0, 70) } let d = fo - f0; if (d > 180) d -= 360; if (d < -180) d += 360; a += (sd - s0 - a) * .5; b += (d - b) * .5; cb(a, b) };
  addEventListener('deviceorientation', f); return { stop() { removeEventListener('deviceorientation', f) }, zero() { s0 = null } };
}
// turning the phone like a dial, in degrees, clockwise is plus. Browsers report rotationRate alpha, beta, gamma around x, y, z of the phone.
export function twistSensor(cb) {
  let lt = 0, pa = null, gyro = false; const f = e => { const n = performance.now(), dt = Math.min(.1, (n - lt) / 1000); lt = n; const r = e.rotationRate; if (r && r.gamma != null && (r.alpha || r.beta || r.gamma)) { gyro = true; if (dt < .1) cb(-r.gamma * dt, -r.gamma); return } if (gyro) return; const g = e.accelerationIncludingGravity; if (!g || g.x == null || Math.hypot(g.x, g.y) < 4) { pa = null; return } const a = Math.atan2(g.x, g.y) / RAD; if (pa != null) { let d = a - pa; if (d > 180) d -= 360; if (d < -180) d += 360; cb(d, d / Math.max(dt, .01)) } pa = a };
  addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f);
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
