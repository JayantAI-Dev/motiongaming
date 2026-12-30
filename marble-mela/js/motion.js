// The phone as the board: how far it is tipped away from the way you were holding it when you started, on two axes.
export const canTilt = typeof DeviceOrientationEvent !== 'undefined';
export async function askMotion() {
  let ok = canTilt; try { if (ok && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { ok = false }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { } return ok;
}
const D = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v));
export class Tilt {
  constructor() { this.x = this.z = 0; this.seen = 0; this.n = null; this.want = true; this.full = 17 * D; this.f = this.f.bind(this); this.g = this.g.bind(this); this.onShake = null; this.st = 0 }
  start() { if (this.on) return; this.on = true; addEventListener('deviceorientation', this.f); addEventListener('devicemotion', this.g) }
  stop() { this.on = false; removeEventListener('deviceorientation', this.f); removeEventListener('devicemotion', this.g); this.x = this.z = 0 }
  // the way the phone is held right now becomes flat
  center() { this.want = true; this.x = this.z = 0 }
  f(e) {
    if (e.beta == null || e.gamma == null) return; const b = e.beta * D, g = e.gamma * D, X = Math.cos(b) * Math.sin(g), Y = -Math.sin(b), Z = -Math.cos(b) * Math.cos(g);      // gravity in the phone's own frame
    const a = ((screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : window.orientation) || 0) * D, sx = X * Math.cos(a) - Y * Math.sin(a), sy = X * Math.sin(a) + Y * Math.cos(a); const n = performance.now();
    if (this.a !== a) { this.a = a; this.want = true } if (this.want || n - this.seen > 1500) { this.want = false; this.c = 0; this.n = null } this.seen = n;
    // neutral = mean of the first readings; everything is measured as an angle from it, so lying back on a sofa works as well as sitting up
    if (!this.n) { this.n = [sx, sy, Z] } else if (this.c < 6) { this.c++; const k = 1 / (this.c + 1); this.n = this.n.map((v, i) => v + ([sx, sy, Z][i] - v) * k) }
    const p0 = Math.atan2(-this.n[1], -this.n[2]), p = Math.atan2(-sy, -Z); let dp = p - p0; dp = Math.atan2(Math.sin(dp), Math.cos(dp)); const dr = Math.asin(cl(sx, -1, 1)) - Math.asin(cl(this.n[0], -1, 1)); const sh = v => { const s = cl(v / this.full, -1.25, 1.25), m = Math.abs(s); return m < .035 ? 0 : Math.sign(s) * (m - .035) * 1.036 };
    const tx = sh(dr), tz = sh(dp); this.x += (tx - this.x) * .6; this.z += (tz - this.z) * .6;
  }
  g(e) { const a = e.acceleration; if (!a || a.x == null) return; const m = Math.hypot(a.x, a.y, a.z), n = performance.now(); if (m > 15 && n - this.st > 700) { this.st = n; this.onShake && this.onShake() } }
  get live() { return this.on && performance.now() - this.seen < 1200 }
}
// iOS Safari has no vibrate(); on iOS 18+ flipping a switch gives a haptic tick
let sw = null; export function buzz(ms = 20) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l } sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90) } catch (e) { }
}
// dragging anywhere is the other way to tip the board: the further from where the finger landed, the steeper
export function dragPad(el, onChange, ok = () => true) {
  let id = null, x0 = 0, y0 = 0; const rad = 74, down = e => { if (id != null || e.target.closest('button') || !ok()) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; try { el.setPointerCapture(id) } catch (q) { } onChange(0, 0, x0, y0, true) }, move = e => { if (e.pointerId !== id) return; let dx = e.clientX - x0, dy = e.clientY - y0; const m = Math.hypot(dx, dy); if (m > rad * 1.25) { const k = m - rad * 1.25; x0 += dx / m * k; y0 += dy / m * k; dx = e.clientX - x0; dy = e.clientY - y0 } onChange(cl(dx / rad, -1.25, 1.25), cl(dy / rad, -1.25, 1.25), x0, y0, true) }, up = e => { if (e.pointerId !== id) return; id = null; onChange(0, 0, 0, 0, false) };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
