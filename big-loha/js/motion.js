// Phone sensors: tilt to steer (upright, or sideways like a handlebar), a flick for tricks, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// how far the phone is turned like a steering wheel, in degrees; right is plus. wheel: it is held sideways even if the screen stays upright (rotation lock)
export function leanSensor(cb, wheel = false) {
  let lp = null, sd = 0; const D = Math.PI / 180, f = e => {
    if (e.beta == null) return; const b = e.beta * D, g = e.gamma * D, gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * D; let sx = gx * Math.cos(a) - gy * Math.sin(a), sy = gx * Math.sin(a) + gy * Math.cos(a);
    if (wheel) { if (Math.abs(sx) > .72) sd = Math.sign(sx); else if (Math.abs(sx) < .3 && Math.abs(sy) > .75) sd = 0; if (sd) { const t = sx; sx = sd > 0 ? sy : -sy; sy = -Math.abs(t) } }   // the long side is down: measure against that side instead
    const v = Math.asin(Math.max(-1, Math.min(1, sx))) / D; lp = lp == null ? v : lp + (v - lp) * .4; cb(lp) };
  addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f);
}
// a quick jerk of the phone
export function flickSensor(cb) {
  let cool = 0; const f = e => { const n = performance.now(), a = e.acceleration, r = e.rotationRate; if (n < cool) return; const m = a && a.x != null ? Math.hypot(a.x, a.y, a.z) : 0, w = r && r.beta != null ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) : 0; if (m > 15 || w > 420) { cool = n + 550; cb() } };
  addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f);
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
// two ways at once: roll left-right and pitch up-down in degrees, measured from how the phone was held at the start. Lifting the far edge is up
export function tiltSensor(cb) {
  const D = Math.PI / 180; let x0 = null, y0 = 0, x = 0, y = 0, want = true; const f = e => {
    if (e.beta == null) return; const b = e.beta * D, g = e.gamma * D, gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), gz = -Math.cos(b) * Math.cos(g), a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * D, sx = gx * Math.cos(a) - gy * Math.sin(a), sy = gx * Math.sin(a) + gy * Math.cos(a);
    const r = Math.asin(Math.max(-1, Math.min(1, sx))) / D, p = Math.atan2(-sy, -gz) / D; if (want || x0 == null) { x0 = r; y0 = p; x = y = 0; want = false } let dy = p - y0; if (dy > 180) dy -= 360; if (dy < -180) dy += 360; x += (r - x0 - x) * .5; y += (dy - y) * .5; cb(x, y) };
  addEventListener('deviceorientation', f); return { stop() { removeEventListener('deviceorientation', f) }, zero() { want = true } };
}
// pointing with the phone like a torch: how far its top end has turned from the middle, in degrees (right and up are plus)
export function pointSensor(cb) {
  const D = Math.PI / 180; let w0 = null, p0 = 0, x = 0, y = 0; const f = e => { if (e.beta == null) return; const a = (e.alpha || 0) * D, b = e.beta * D, g = (e.gamma || 0) * D; const tx = -Math.cos(b) * Math.sin(a), ty = Math.cos(b) * Math.cos(a), tz = Math.sin(b); let w = Math.atan2(tx, ty) / D; const p = Math.asin(Math.max(-1, Math.min(1, tz))) / D; if (w0 == null) { w0 = w; p0 = p } let dw = w - w0; dw = ((dw + 540) % 360) - 180; x += (dw - x) * .55; y += (p - p0 - y) * .55; w0 += dw * .0006; cb(x, y) };
  addEventListener('deviceorientation', f); return { stop() { removeEventListener('deviceorientation', f) }, zero() { w0 = null; x = y = 0 } };
}
