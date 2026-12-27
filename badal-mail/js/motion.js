// Phone sensors: tip the phone forward or back to move the lever, a swing for the shovel and the whistle, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// how far the phone is tipped away from you, in degrees, measured from how you held it at first; forward is plus
export function tipSensor(cb) {
  let lp = null, zero = null; const D = Math.PI / 180, f = e => {
    if (e.beta == null) return; const b = e.beta * D, g = e.gamma * D, gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), gz = -Math.cos(b) * Math.cos(g), a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * D; const sy = gx * Math.sin(a) + gy * Math.cos(a); const v = Math.atan2(-sy, -gz) / D;   // 0 = lying flat, 90 = upright
    if (zero == null) zero = Math.max(12, Math.min(72, v)); lp = lp == null ? v : lp + (v - lp) * .35; cb(zero - lp) };
  addEventListener('deviceorientation', f); const stop = () => removeEventListener('deviceorientation', f); stop.zero = () => { zero = null }; return stop;
}
// a quick swing of the phone
export function flickSensor(cb, cool_ = 550) {
  let cool = 0; const f = e => { const n = performance.now(), a = e.acceleration, r = e.rotationRate; if (n < cool) return; const m = a && a.x != null ? Math.hypot(a.x, a.y, a.z) : 0, w = r && r.beta != null ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) : 0; if (m > 13 || w > 380) { cool = n + cool_; cb() } };
  addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f);
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
