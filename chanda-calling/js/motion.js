// Phone sensors: tilt to steer (upright, or sideways like a handlebar), a flick for tricks, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// how far the phone is turned like a steering wheel, in degrees; right is plus. The second number is how far its top edge is raised: 0 lying flat, 90 upright. wheel: it is held sideways even if the screen stays upright (rotation lock)
export function leanSensor(cb, wheel = false) {
  let lp = null, pp = null, sd = 0; const D = Math.PI / 180, f = e => {
    if (e.beta == null) return; const b = e.beta * D, g = e.gamma * D, gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * D; let sx = gx * Math.cos(a) - gy * Math.sin(a), sy = gx * Math.sin(a) + gy * Math.cos(a); const gz = -Math.cos(b) * Math.cos(g);
    if (wheel) { if (Math.abs(sx) > .72) sd = Math.sign(sx); else if (Math.abs(sx) < .3 && Math.abs(sy) > .75) sd = 0; if (sd) { const t = sx; sx = sd > 0 ? sy : -sy; sy = -Math.abs(t) } }   // the long side is down: measure against that side instead
    const v = Math.asin(Math.max(-1, Math.min(1, sx))) / D; lp = lp == null ? v : lp + (v - lp) * .4; const q = Math.atan2(-sy, -gz) / D; pp = pp == null || Math.abs(q - pp) > 120 ? q : pp + (q - pp) * .4; cb(lp, pp) };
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
