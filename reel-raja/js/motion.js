// Phone sensors: how the rod is held, a flick to cast and strike, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// how the phone is held: up = where its top end points (degrees above level), side = how far it leans to the right
export function rodSensor(cb) {
  let u = null, s = 0; const D = Math.PI / 180, f = e => { if (e.beta == null) return; const b = e.beta * D, g = e.gamma * D, a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * D, gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), sx = gx * Math.cos(a) - gy * Math.sin(a), sy = gx * Math.sin(a) + gy * Math.cos(a), up = Math.asin(Math.max(-1, Math.min(1, -sy))) / D, sd = Math.asin(Math.max(-1, Math.min(1, sx))) / D; if (u == null) { u = up; s = sd } u += (up - u) * .35; s += (sd - s) * .35; cb(u, s) };
  addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f);
}
// a flick of the phone; cb gets how hard it was, 0..1
export function flickSensor(cb) {
  let cool = 0, pk = 0, t0 = 0; const f = e => { const n = performance.now(), a = e.acceleration, r = e.rotationRate; if (n < cool) return; const m = a && a.x != null ? Math.hypot(a.x, a.y, a.z) / 34 : 0, w = r && r.beta != null ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) / 900 : 0, v = Math.max(m, w); if (v > .36 || t0) { if (!t0) t0 = n; pk = Math.max(pk, v); if (n - t0 > 90) { cool = n + 420; t0 = 0; const p = Math.min(1, pk); pk = 0; cb(p) } } };
  addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f);
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
