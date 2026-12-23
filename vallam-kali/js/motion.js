// Phone sensors: lean to steer, swing to row, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
// lean: how far the top of the screen is tipped to one side, in degrees, whichever way up the phone is held
export function leanSensor(cb) {
  let lp = null; const f = e => { if (e.beta == null) return; const D = Math.PI / 180, b = e.beta * D, g = e.gamma * D, gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * D; const sx = gx * Math.cos(a) - gy * Math.sin(a); const v = Math.asin(Math.max(-1, Math.min(1, sx))) / D; lp = lp == null ? v : lp + (v - lp) * .35; cb(lp) };
  addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f);
}
// stroke: the fastest moment of a swing. Calls back with the time of that moment (performance.now based), and which way it went.
export function strokeSensor(cb) {
  let on = false, pk = 0, tp = 0, t0 = 0, cool = 0, dir = [0, 0, 0], gyro = false; const f = e => {
    const r = e.rotationRate, n = performance.now(); let m = 0, d = [0, 0, 0]; if (r && r.alpha != null) { gyro = true; d = [r.alpha, r.beta || 0, r.gamma || 0]; m = Math.hypot(...d) } const a = e.acceleration; if (a && a.x != null) { const k = Math.hypot(a.x, a.y, a.z) * 16; if (k > m) { m = k; if (!gyro) d = [a.x, a.y, a.z] } }
    if (n < cool) return; if (!on) { if (m > 150) { on = true; pk = m; tp = t0 = n; dir = d } return } if (m > pk) { pk = m; tp = n; dir = d } if (m < pk * .6 || n - t0 > 220) { on = false; cool = n + 150; cb(tp, Math.min(1, (pk - 150) / 500), dir) } };
  addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f);
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
