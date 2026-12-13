// Phone in your hand as the weight: its sensors turn your real reps into the athlete's reps.
//  - 'rot' exercises (curls, raises, pushdowns, flys, extensions): how far the phone has turned from
//    where it was at the start of the set
//  - 'lin' exercises (presses, pulls, squats, deadlifts): how far the phone has moved (from the
//    accelerometer, high-passed so it settles back when you are still)
//  - 'steps' (treadmill): a pedometer on the shake of each footstep
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const needPerm = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

function quatFromEuler(a, b, g) {
  const _x = b * Math.PI / 180, _y = g * Math.PI / 180, _z = a * Math.PI / 180;
  const c1 = Math.cos(_x / 2), c2 = Math.cos(_y / 2), c3 = Math.cos(_z / 2), s1 = Math.sin(_x / 2), s2 = Math.sin(_y / 2), s3 = Math.sin(_z / 2);
  // ZXY order (W3C device orientation)
  return [s1 * c2 * c3 - c1 * s2 * s3, c1 * s2 * c3 + s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}
const qAngle = (a, b) => 2 * Math.acos(clamp(Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]), 0, 1)) * 180 / Math.PI;

export function createMotion(cb = {}) {
  const st = { on: false, mode: 'rot', p: 0, last: 0, q: null, q0: null, range: 60, maxA: 0, d: [0, 0, 0], v: [0, 0, 0], g: [0, 0, 9.8], dRange: 0.25, dMax: 0, steps: 0 };
  const ped = { lp: 9.8, hi: 0, armed: true, lastT: 0 };
  const emit = (k, v) => { try { cb[k] && cb[k](v) } catch (e) { console.error(e) } };
  const onOri = e => {
    if (e.alpha == null && e.beta == null) return;
    st.q = quatFromEuler(e.alpha || 0, e.beta || 0, e.gamma || 0); st.last = performance.now(); st.on = true;
    if (!st.q0) st.q0 = st.q;
    if (st.mode === 'rot') {
      const a = qAngle(st.q, st.q0); st.maxA = Math.max(st.maxA * 0.9995, a);
      st.range = Math.max(40, st.maxA * 0.85);
      st.p += (clamp(a / st.range, 0, 1) - st.p) * 0.5;
    }
  };
  let lt = 0;
  const onMot = e => {
    const t = performance.now(), dt = lt ? clamp((t - lt) / 1000, 0.004, 0.05) : 0.016; lt = t;
    const ag = e.accelerationIncludingGravity; if (!ag || ag.x == null) return;
    st.on = true; st.last = t;
    // gravity by low-pass; linear acceleration = the rest (or the browser's own if it has one)
    for (let i = 0; i < 3; i++) st.g[i] += ([ag.x, ag.y, ag.z][i] - st.g[i]) * 0.08;
    const la = e.acceleration && e.acceleration.x != null ? [e.acceleration.x, e.acceleration.y, e.acceleration.z] : [ag.x - st.g[0], ag.y - st.g[1], ag.z - st.g[2]];
    if (st.mode === 'lin') {
      for (let i = 0; i < 3; i++) { st.v[i] = (st.v[i] + la[i] * dt) * 0.97; st.d[i] = (st.d[i] + st.v[i] * dt) * 0.985 }
      const m = Math.hypot(st.d[0], st.d[1], st.d[2]);
      st.dMax = Math.max(st.dMax * 0.999, m); st.dRange = Math.max(0.05, st.dMax * 0.8);
      st.p += (clamp(m / st.dRange, 0, 1) - st.p) * 0.4;
    }
    // pedometer
    const mag = Math.hypot(ag.x, ag.y, ag.z); ped.lp += (mag - ped.lp) * 0.1; const hp = mag - ped.lp;
    if (ped.armed && hp > 1.6 && t - ped.lastT > 230) { ped.armed = false; ped.lastT = t; st.steps++; emit('step', 1) }
    else if (!ped.armed && hp < 0.3) ped.armed = true;
  };
  let started = false;
  return {
    st,
    async start() {
      try {
        if (needPerm()) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return false }
        if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') { try { await DeviceMotionEvent.requestPermission() } catch (e) {} }
      } catch (e) { return false }
      if (!started) { addEventListener('deviceorientation', onOri); addEventListener('devicemotion', onMot); started = true }
      return true;
    },
    setMode(m) { st.mode = m; this.zero() },
    // the start position of a set: hold still here
    zero() { st.q0 = st.q; st.maxA = 0; st.p = 0; st.v = [0, 0, 0]; st.d = [0, 0, 0]; st.dMax = 0 },
    live() { return st.on && performance.now() - st.last < 800 },
  };
}
