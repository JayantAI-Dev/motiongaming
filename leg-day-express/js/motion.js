// Reads the phone's sensors while you hold it at your chest:
//  - steps: bounces in the accelerometer while you walk, jog or run on the spot (a pedometer)
//  - lane: lean / tilt the phone left or right
//  - jump: a real hop (the phone briefly falls freely) or tip the top of the phone toward you
//  - duck: tip the top of the phone away from you (a bow)
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();

function screenAngle() {
  const a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
  return a * Math.PI / 180;
}
function downFromOri(e) {
  if (e.beta == null || e.gamma == null) return null;
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  return [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
}
// roll: + when the phone's top leans right; pitch: + when the top tips away from you
function tiltFromDown(d) {
  const ang = screenAngle();
  const sx = d[0] * Math.cos(ang) - d[1] * Math.sin(ang);
  const sy = d[0] * Math.sin(ang) + d[1] * Math.cos(ang);
  return { roll: Math.asin(clamp(sx, -1, 1)) * 180 / Math.PI, pitch: Math.atan2(-d[2], -sy) * 180 / Math.PI };
}

export const motionPossible = () => typeof DeviceMotionEvent !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

export function createMotion(cb = {}) {
  const st = {
    on: false, perm: null, lastMot: 0, lastOri: 0, src: null,
    // pedometer
    lp: 9.81, base: 9.81, armed: true, lastStep: 0, peak: 0, thr: 1.3, peakAvg: 2.6, pending: 0, regular: 0, times: [], total: 0,
    // tilt
    roll: 0, pitch: 0, cal: { roll: 0, pitch: 0 }, laneArmed: true, laneT: 0, pitchArmed: true, pitchT: 0, flip: localStorage.getItem('b11-flip') === '1',
    // hop
    ffStart: 0, lastHop: 0, m: 9.81, sign: isIOS ? 1 : -1, signVotes: 0, gestures: localStorage.getItem('b11-gest') !== '0',
  };
  let lastOriD = null;
  const emit = (k, v) => { try { cb[k] && cb[k](v) } catch (e) { console.error(e) } };

  function step(t) {
    const dtS = t - st.lastStep;
    st.lastStep = t;
    // a step only counts once a steady rhythm is found (3 in a row), so single bumps and gestures are not steps
    if (dtS > 200 && dtS < 2000) st.regular++; else st.regular = 1;
    st.times.push(t); if (st.times.length > 8) st.times.shift();
    if (st.regular < 3) { st.pending++; return }
    const n = st.pending + 1; st.pending = 0; st.total += n;
    emit('step', n);
  }
  function feedTilt(d) {
    const tt = tiltFromDown(d);
    st.roll += (tt.roll - st.roll) * 0.3; st.pitch += (tt.pitch - st.pitch) * 0.3;
    if (!st.gestures) return;
    const t = now();
    const r = (st.roll - st.cal.roll) * (st.flip ? -1 : 1), p = st.pitch - st.cal.pitch;
    // lane: past 18 degrees fires once; holding the lean moves again after a moment
    if (Math.abs(r) > 18 && (st.laneArmed || t - st.laneT > 520)) { st.laneArmed = false; st.laneT = t; emit('lane', r > 0 ? 1 : -1) }
    else if (Math.abs(r) < 9) st.laneArmed = true;
    if (Math.abs(p) > 26 && st.pitchArmed && t - st.pitchT > 450) { st.pitchArmed = false; st.pitchT = t; emit(p > 0 ? 'duck' : 'jump') }
    else if (Math.abs(p) < 12) st.pitchArmed = true;
  }
  const onOri = e => { const d = downFromOri(e); if (!d) return; lastOriD = d; st.lastOri = now(); st.src = 'gyro'; feedTilt(d) };
  const onMot = e => {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
    const t = now(); st.lastMot = t; st.on = true;
    const m = Math.hypot(a.x, a.y, a.z); st.m = m;
    // pedometer on the magnitude, so it works however the phone is held (hand, pocket, armband)
    st.lp += (m - st.lp) * 0.4; st.base += (m - st.base) * 0.02;
    const v = st.lp - st.base;
    if (st.armed && v > st.thr && t - st.lastStep > 240) { st.armed = false; st.peak = v; step(t) }
    if (!st.armed) { st.peak = Math.max(st.peak, v); if (v < st.thr * 0.15) { st.armed = true; st.peakAvg += (clamp(st.peak, 1, 12) - st.peakAvg) * 0.25; st.thr = clamp(st.peakAvg * 0.42, 0.9, 4.5) } }
    if (t - st.lastStep > 2500) { st.regular = 0; st.pending = 0 }
    // hop: near free fall for a moment
    if (m < 3.6) { if (!st.ffStart) st.ffStart = t; if (t - st.ffStart > 110 && t - st.lastHop > 700) { st.lastHop = t; emit('jump', 'hop') } }
    else st.ffStart = 0;
    // tilt from gravity when there is no orientation sensor
    if (m > 3) {
      const g = [a.x / m, a.y / m, a.z / m];
      if (lastOriD && t - st.lastOri < 300) { const dot = g[0] * lastOriD[0] + g[1] * lastOriD[1] + g[2] * lastOriD[2]; if (Math.abs(dot) > 0.5) { st.signVotes = clamp(st.signVotes + Math.sign(dot), -20, 20); st.sign = st.signVotes >= 0 ? 1 : -1 } }
      if (t - st.lastOri > 500) { st.src = 'accel'; st.gq = st.gq || g.slice(); for (let i = 0; i < 3; i++) st.gq[i] += (g[i] - st.gq[i]) * 0.12; feedTilt(st.gq.map(x => x * st.sign)) }
    }
  };
  let started = false;
  return {
    st,
    async start() {
      try {
        const ps = [];
        if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') ps.push(DeviceMotionEvent.requestPermission());
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') ps.push(DeviceOrientationEvent.requestPermission());
        if (ps.length) { const r = await Promise.all(ps.map(p => p.catch(() => 'denied'))); st.perm = r.includes('granted') ? 'granted' : 'denied' }
      } catch (e) { st.perm = 'error' }
      if (!started) { addEventListener('devicemotion', onMot); addEventListener('deviceorientation', onOri); started = true }
      return true;
    },
    stop() { removeEventListener('devicemotion', onMot); removeEventListener('deviceorientation', onOri); started = false },
    live() { return st.on && now() - st.lastMot < 1000 },
    calibrate() { st.cal = { roll: st.roll, pitch: st.pitch }; st.laneArmed = st.pitchArmed = true },
    // steps per minute over the last few steps; falls to 0 when you stop
    cadence() {
      const t = now(), ts = st.times;
      if (st.regular < 3 || ts.length < 3 || t - st.lastStep > 1400) return 0;
      const n = Math.min(ts.length - 1, 6), span = ts[ts.length - 1] - ts[ts.length - 1 - n];
      const c = 60000 * n / Math.max(span, 1);
      // fade out if the next step is overdue
      const due = span / n, late = t - st.lastStep;
      return late > due * 1.6 ? c * clamp(1 - (late - due * 1.6) / 600, 0, 1) : c;
    },
    setFlip(v) { st.flip = v; localStorage.setItem('b11-flip', v ? '1' : '0') },
    setGestures(v) { st.gestures = v; localStorage.setItem('b11-gest', v ? '1' : '0') },
    // feed fake steps (keyboard testing)
    fakeStep() { step(now()) },
  };
}
