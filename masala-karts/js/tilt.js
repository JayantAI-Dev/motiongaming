// Phone tilt steering (from Monsoon Glide). Hold the phone sideways like a wheel: roll = steering.
// Tilt works like a steering wheel: hold the phone sideways, turn it to bank, tip the top away to dive.

export const needPerm = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);

function screenAngle() {
  const a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
  return a * Math.PI / 180;
}
// "down" in device coordinates from a deviceorientation reading
function downFromOri(e) {
  if (e.beta == null || e.gamma == null) return null;
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  return [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
}
// roll/pitch (degrees) in the screen's frame from a device "down" vector, whichever way the phone is turned
function tiltFromDown(d) {
  const ang = screenAngle();
  const sx = d[0] * Math.cos(ang) - d[1] * Math.sin(ang);
  const sy = d[0] * Math.sin(ang) + d[1] * Math.cos(ang);
  return { roll: Math.asin(clamp(sx, -1, 1)) * 180 / Math.PI, pitch: Math.atan2(-d[2], -sy) * 180 / Math.PI };
}
export function screenTilt(e) { const d = downFromOri(e); return d && tiltFromDown(d) }

// Steering from the phone's sensors. Uses the gyro-fused orientation when the phone has one,
// and falls back to the plain accelerometer (every phone has one) when it does not.
export function makeTilt() {
  const st = { on: false, roll: 0, pitch: 0, cal: null, last: 0, src: null, invert: localStorage.getItem('mk-invert') === '1', oriT: 0, motT: 0, sign: isIOS ? 1 : -1, signVotes: 0 };
  let lastOri = null;
  const feed = d => {
    const t = tiltFromDown(d);
    if (!st.on) { st.roll = t.roll; st.pitch = t.pitch }
    st.roll += (t.roll - st.roll) * 0.35; st.pitch += (t.pitch - st.pitch) * 0.35;
    if (!st.cal) st.cal = { pitch: st.pitch };
    st.last = performance.now(); st.on = true;
  };
  const onOri = e => {
    const d = downFromOri(e); if (!d) return;
    lastOri = d; st.oriT = performance.now(); st.src = 'gyro';
    feed(d);
  };
  const onMot = e => {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null || a.y == null || a.z == null) return;
    const m = Math.hypot(a.x, a.y, a.z); if (m < 3) return;
    const g = [a.x / m, a.y / m, a.z / m];
    // learn which way this browser reports gravity by comparing with orientation when both exist
    if (lastOri && performance.now() - st.oriT < 300) {
      const dot = g[0] * lastOri[0] + g[1] * lastOri[1] + g[2] * lastOri[2];
      if (Math.abs(dot) > 0.5) { st.signVotes = clamp(st.signVotes + Math.sign(dot), -20, 20); st.sign = st.signVotes >= 0 ? 1 : -1 }
    }
    st.motT = performance.now();
    if (performance.now() - st.oriT < 500) return; // orientation is working, prefer it
    st.src = 'accel';
    feed([g[0] * st.sign, g[1] * st.sign, g[2] * st.sign]);
  };
  let started = false;
  return {
    st,
    // must be called from a tap: iPhones ask for permission here
    async start() {
      if (needPerm() || (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function')) {
        try {
          const ps = [];
          if (needPerm()) ps.push(DeviceOrientationEvent.requestPermission());
          if (typeof DeviceMotionEvent.requestPermission === 'function') ps.push(DeviceMotionEvent.requestPermission());
          const r = await Promise.all(ps.map(p => p.catch(() => 'denied')));
          st.perm = r.includes('granted') ? 'granted' : 'denied';
        } catch (e) { st.perm = 'error' }
      }
      if (typeof DeviceOrientationEvent === 'undefined' && typeof DeviceMotionEvent === 'undefined') return false;
      // listen anyway: some browsers answer "denied" here yet still send motion data
      if (!started) { addEventListener('deviceorientation', onOri); addEventListener('devicemotion', onMot); started = true }
      return true;
    },
    stop() { removeEventListener('deviceorientation', onOri); removeEventListener('devicemotion', onMot); started = false },
    recenter() { if (st.on) st.cal = { pitch: st.pitch } },
    live() { return st.on && performance.now() - st.last < 700 },
    read() {
      if (!this.live()) return { bank: 0, pitch: 0 };
      if (!st.cal) st.cal = { pitch: st.pitch };
      const bank = clamp(dz(st.roll / 28, 0.07), -1, 1);
      let pitch = clamp(dz(-(st.pitch - st.cal.pitch) / 22, 0.1), -1, 1);
      if (st.invert) pitch = -pitch;
      return { bank, pitch };
    },
    setInvert(v) { st.invert = v; localStorage.setItem('mk-invert', v ? '1' : '0') },
  };
}

