// Phone sensors: the phone as a flight stick, and the buzz.
export async function askMotion() {
  let ok = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180;
// stick: x = how far the phone leans right or left, y = how far it is pulled back. The way you hold it at the start is the middle.
export function stickSensor() {
  const s = { x: 0, y: 0, seen: 0, mid: null, lx: null, ly: 0, ok: false }; let n = 0, sum = 0;
  const read = (gx, gy, gz) => { const a = (screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation || 0) * D, sx = gx * Math.cos(a) - gy * Math.sin(a), sy = gx * Math.sin(a) + gy * Math.cos(a), R = Math.asin(cl(sx, -1, 1)) / D, P = Math.atan2(-gz, -sy) / D; s.seen = performance.now(); s.ok = true; if (s.a0 !== a) { s.a0 = a; s.recenter() } if (s.mid == null) { sum += P; if (++n < 8) return; s.mid = cl(sum / n, 8, 82) } if (s.lx == null) { s.lx = R; s.ly = P } s.lx += (R - s.lx) * .4; s.ly += (P - s.ly) * .4; let d = s.mid - s.ly; if (d > 180) d -= 360; if (d < -180) d += 360; const z = (v, dead, full) => Math.sign(v) * cl((Math.abs(v) - dead) / (full - dead), 0, 1); s.x = z(s.lx, 2.5, 30); s.y = z(d, 2.5, 22); s.x = Math.sign(s.x) * Math.abs(s.x) ** 1.25; s.y = Math.sign(s.y) * Math.abs(s.y) ** 1.25 };
  s.recenter = () => { s.mid = null; n = 0; sum = 0; s.lx = null }; let ori = 0;
  const f = e => { if (e.beta == null || e.gamma == null) return; ori = performance.now(); const b = e.beta * D, g = e.gamma * D; read(Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)) };
  // some phones only report the pull of gravity
  let ios = /iPhone|iPad|Mac/.test(navigator.userAgent) ? 1 : -1; const m = e => { if (performance.now() - ori < 500) return; const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; const l = Math.hypot(a.x, a.y, a.z); if (l < 5 || l > 15) return; read(ios * a.x / l, ios * a.y / l, ios * a.z / l) };
  addEventListener('deviceorientation', f); addEventListener('devicemotion', m); s.stop = () => { removeEventListener('deviceorientation', f); removeEventListener('devicemotion', m) }; return s;
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
