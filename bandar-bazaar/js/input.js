// Knives from every kind of hand: mouse and fingers, the phone's tilt (phone alone), the phone
// waved like a sword at a big screen (gyro), and buzzes.
import { makeTilt, needPerm } from './tilt.js?v=1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// iOS Safari has no vibrate(); on iOS 18+ toggling a switch checkbox gives a haptic tick.
let sw = null;
export function buzz(ms = 40) {
  if (navigator.vibrate) { try { if (navigator.vibrate(ms)) return } catch (e) { } }
  try {
    if (!sw) {
      const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l;
    }
    sw.click(); if (ms > 60) setTimeout(() => sw.click(), 80); if (ms > 120) setTimeout(() => sw.click(), 160);
  } catch (e) { }
}
export function buzzPattern(p) { if (navigator.vibrate) { try { if (navigator.vibrate(p)) return } catch (e) { } } buzz(p.reduce((a, b) => a + b, 0)) }

// mouse (cuts while the button is held) and touch (every finger is a knife)
export function makePointer(el, game) {
  const live = new Set();
  el.addEventListener('pointerdown', e => { live.add(e.pointerId); try { el.setPointerCapture(e.pointerId) } catch (er) { } game.bladeMove('p' + e.pointerId, e.clientX, e.clientY) });
  el.addEventListener('pointermove', e => {
    if (!live.has(e.pointerId)) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const c of (evs.length ? evs : [e])) game.bladeMove('p' + e.pointerId, c.clientX, c.clientY);
  });
  const up = e => { live.delete(e.pointerId); game.bladeEnd('p' + e.pointerId) };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  return { live, reset() { live.forEach(id => game.bladeEnd('p' + id)); live.clear() } };
}

// "down" in device coordinates from deviceorientation (standard across browsers)
function downFromOri(e) {
  if (e.beta == null || e.gamma == null) return null;
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  return [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b, k) => [a[0] - b[0] * k, a[1] - b[1] * k, a[2] - b[2] * k];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The phone as a sword pointed at a big screen. The gyro tells how fast the phone turns; we take
// the turn around "up" (left/right) and around the sideways axis (up/down), whichever way you hold
// it, and move a pointer. Swing hard and the pointer flies across: that is a cut.
export function makeAirPointer() {
  const st = { x: 0.5, y: 0.5, up: [0, 1, 0], live: 0, perm: '' , gain: 1 };
  let started = false;
  const onOri = e => { const d = downFromOri(e); if (d) st.up = [-d[0], -d[1], -d[2]] };
  const onMot = e => {
    const r = e.rotationRate; if (!r || r.alpha == null) return;
    const dt = Math.min(0.05, (e.interval > 1 ? e.interval / 1000 : e.interval) || 0.016);
    const w = [r.beta || 0, r.gamma || 0, r.alpha || 0]; // deg/s around device x, y, z
    const up = norm(st.up);
    // pointing direction: top edge or the back, whichever is more level
    const p = norm([...sub([0, 1, 0], up, up[1])].map((v, i) => v + sub([0, 0, -1], up, -up[2])[i]));
    const right = norm(cross(p, up));
    const yaw = dot(w, up), pitch = dot(w, right);
    const k = st.gain / 55; // 55 degrees of turn across the whole screen
    st.x = clamp(st.x - yaw * dt * k, -0.08, 1.08); st.y = clamp(st.y - pitch * dt * k * 1.25, -0.08, 1.08);
    st.live = performance.now();
  };
  return {
    st,
    async start() {
      try {
        if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') st.perm = await DeviceMotionEvent.requestPermission().catch(() => 'denied');
        if (needPerm()) await DeviceOrientationEvent.requestPermission().catch(() => 'denied');
      } catch (e) { }
      if (!started) { addEventListener('devicemotion', onMot); addEventListener('deviceorientation', onOri); started = true }
      return true;
    },
    centre() { st.x = 0.5; st.y = 0.5 },
    live() { return performance.now() - st.live < 500 },
    needPerm: () => needPerm() || (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function'),
  };
}

// Phone alone, tilt on: tip the phone to move the knife around its own screen (like a marble).
// A quick flick of the wrist moves it fast enough to cut.
export function makeTiltKnife() {
  const tilt = makeTilt();
  const st = { x: 0.5, y: 0.5 };
  return {
    tilt, st, needPerm,
    start() { return tilt.start() },
    recenter() { tilt.recenter() },
    live() { return tilt.live() },
    read() {
      const s = tilt.st; if (!tilt.live()) return null;
      if (!s.cal) s.cal = { pitch: s.pitch };
      const x = clamp(0.5 + s.roll / 50, -0.05, 1.05), y = clamp(0.5 - (s.pitch - s.cal.pitch) / 40 * (s.invert ? -1 : 1), -0.05, 1.05);
      st.x += (x - st.x) * 0.6; st.y += (y - st.y) * 0.6;
      return st;
    },
  };
}
