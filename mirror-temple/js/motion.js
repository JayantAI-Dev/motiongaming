// Phone sensors: how far the phone has been turned since you took hold of a mirror, and the buzz.
export async function askMotion() { try { if (typeof DeviceOrientationEvent === 'undefined') return false; if (DeviceOrientationEvent.requestPermission) return (await DeviceOrientationEvent.requestPermission()) === 'granted'; return true } catch (e) { return false } }
const D = Math.PI / 180, mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const quat = e => { const h = (a, i) => { const q = [0, 0, 0, Math.cos(a * D / 2)]; q[i] = Math.sin(a * D / 2); return q }; return mul(mul(h(e.alpha || 0, 2), h(e.beta || 0, 0)), h(e.gamma || 0, 1)) };
export const screenAngle = () => (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
// Clockwise is: turning on the spot (round the vertical), turning the screen like a dial, or tipping its right side down. Returns radians since the last grip.
export function twister() {
  let q = null, prev = null, sum = 0, seen = 0; const f = e => { if (e.beta == null) return; seen = performance.now(); q = quat(e); if (!prev) { prev = q; return } const r = mul([-prev[0], -prev[1], -prev[2], prev[3]], q), s = r[3] < 0 ? -1 : 1, a = screenAngle() * D; prev = q; const x = r[0] * s * 2, y = r[1] * s * 2, z = r[2] * s * 2; if (Math.hypot(x, y, z) < 1.2) { const gx = 2 * (q[0] * q[2] - q[3] * q[1]), gy = 2 * (q[1] * q[2] + q[3] * q[0]), gz = 1 - 2 * (q[0] * q[0] + q[1] * q[1]), v = x * gx + y * gy + z * gz; sum += -v + 1.6 * (-(z - v * gz) + (x - v * gx) * Math.sin(a) + (y - v * gy) * Math.cos(a)) } };
  addEventListener('deviceorientation', f); return { grip() { sum = 0 }, get turn() { return sum }, get alive() { return performance.now() - seen < 1500 }, stop() { removeEventListener('deviceorientation', f) } };
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 20) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click() } catch (e) { }
}
