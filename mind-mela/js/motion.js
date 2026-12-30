// Motion sensors: asking for permission, how far the phone leans and tips, where it points, shakes, and the buzz.
const D = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v));

export async function askMotion() {
  let ok = true;
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { }
  return ok;
}

// how far the phone leans (right side down = +) and tips (more upright = +), however it is held
export function phoneTilt(e, ang = 0) {
  const b = (e.beta || 0) * D, g = (e.gamma || 0) * D, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g); const r = ang === 90 ? -y : ang === 270 || ang === -90 ? y : ang === 180 ? -x : x, u = ang === 90 ? x : ang === 270 || ang === -90 ? -x : ang === 180 ? -y : y; return { lean: Math.asin(cl(-r, -1, 1)) / D, tip: Math.atan2(u, z) / D };
}
export const screenAngle = () => (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
// the direction the top of the phone points: compass turn and height, in degrees
export function pointing(e) { const a = (e.alpha || 0) * D, b = (e.beta || 0) * D, g = (e.gamma || 0) * D; const x = -Math.sin(a) * Math.cos(b), y = Math.cos(a) * Math.cos(b), z = Math.sin(b); return { yaw: Math.atan2(x, y) / D, pitch: Math.asin(cl(z, -1, 1)) / D, roll: Math.atan2(Math.sin(g) * Math.cos(b), Math.cos(g) * Math.cos(b) || 1e-6) / D } }
// a shake: a hard jerk of the phone. Reported at once, then ignored for half a second
export function onShake(fn, limit = 15) { let cool = 0; const f = e => { const a = e.acceleration, g = e.accelerationIncludingGravity, t = performance.now(); let m = 0; if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z); else if (g && g.x != null) m = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.8); if (m > limit && t > cool) { cool = t + 500; fn(m) } }; addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f) }

// buzz on a hit. iOS Safari has no vibrate(); on iOS 18+ toggling a switch checkbox gives a haptic tick.
let sw = null;
export function buzz(ms = 40) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); return } catch (e) { } }
  try {
    if (!sw) {
      const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l;
    }
    sw.click(); if (ms > 60) setTimeout(() => sw.click(), 90);
  } catch (e) { }
}
