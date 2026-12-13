// Steering input. bank: -1 (left) .. 1 (right). pitch: -1 (dive) .. 1 (climb).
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
  const st = { on: false, roll: 0, pitch: 0, cal: null, last: 0, src: null, invert: localStorage.getItem('cd-invert') === '1', oriT: 0, motT: 0, sign: isIOS ? 1 : -1, signVotes: 0 };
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
    recenter() { if (st.on) st.cal = { pitch: st.pitch, roll: Math.abs(st.roll) < 25 ? st.roll : 0 } },
    live() { return st.on && performance.now() - st.last < 700 },
    read() {
      if (!this.live()) return { bank: 0, pitch: 0 };
      if (!st.cal) st.cal = { pitch: st.pitch, roll: 0 };
      const bank = clamp(dz((st.roll - (st.cal.roll || 0)) / 20, 0.06), -1, 1);
      let pitch = clamp(dz(-(st.pitch - st.cal.pitch) / 16, 0.08), -1, 1);
      if (st.invert) pitch = -pitch;
      return { bank, pitch };
    },
    setInvert(v) { st.invert = v; localStorage.setItem('cd-invert', v ? '1' : '0') },
  };
}

// Thumb drag anywhere on the screen: sideways banks, up climbs, down dives.
export function makeTouch(el, accept = () => true) {
  const st = { id: null, x0: 0, y0: 0, x: 0, y: 0, bank: 0, pitch: 0 };
  const R = () => Math.min(innerWidth, innerHeight) * 0.18;
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || st.id !== null || !accept(e)) return; st.id = e.pointerId; st.x0 = st.x = e.clientX; st.y0 = st.y = e.clientY }, { passive: true });
  el.addEventListener('pointermove', e => { if (e.pointerId !== st.id) return; st.x = e.clientX; st.y = e.clientY }, { passive: true });
  const up = e => { if (e.pointerId === st.id) { st.id = null } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  return {
    st,
    active() { return st.id !== null },
    read() {
      if (st.id === null) return { bank: 0, pitch: 0 };
      return { bank: clamp((st.x - st.x0) / R(), -1, 1), pitch: clamp(-(st.y - st.y0) / R(), -1, 1) };
    },
  };
}

export function makeKeys() {
  const k = new Set();
  const mouse = { on: false, x: 0, y: 0 };
  addEventListener('keydown', e => { k.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); mouse.on = false });
  addEventListener('keyup', e => k.delete(e.code));
  addEventListener('blur', () => k.clear());
  addEventListener('mousemove', e => {
    if (Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return;
    mouse.on = true; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1;
  });
  const sm = { bank: 0, pitch: 0 };
  return {
    keys: k, mouse,
    pressed() { return ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].some(c => k.has(c)) },
    read(dt, keysOnly) {
      let b = 0, p = 0;
      if (k.has('ArrowLeft') || k.has('KeyA')) b -= 1;
      if (k.has('ArrowRight') || k.has('KeyD')) b += 1;
      if (k.has('ArrowUp') || k.has('KeyW')) p += 1;
      if (k.has('ArrowDown') || k.has('KeyS')) p -= 1;
      const any = b || p || k.size;
      if (!any && mouse.on && !keysOnly) { b = clamp(dz(mouse.x, 0.05) * 1.6, -1, 1); p = clamp(-dz(mouse.y, 0.08) * 1.8, -1, 1); return { bank: b, pitch: p } }
      const a = 1 - Math.exp(-dt * 7);
      sm.bank += (b - sm.bank) * a; sm.pitch += (p - sm.pitch) * a;
      return { bank: sm.bank, pitch: sm.pitch };
    },
  };
}

// Swim stroke by moving the phone: a quick sweep (like pulling water with your hand) is one stroke.
// Uses rotation speed when the phone reports it, and the push of the hand (acceleration) otherwise.
export function makeSwing(onStroke) {
  const st = { peak: 0, inS: false, t0: 0, cool: 0, lvl: 0 };
  const onMot = e => {
    const t = performance.now();
    const r = e.rotationRate, a = e.acceleration;
    let v = 0;
    if (r && r.alpha != null) v = Math.max(v, Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) / 260);
    if (a && a.x != null) v = Math.max(v, Math.hypot(a.x || 0, a.y || 0, a.z || 0) / 11);
    st.lvl = v;
    if (t < st.cool) return;
    if (!st.inS) { if (v > 1) { st.inS = true; st.peak = v; st.t0 = t } }
    else {
      if (v > st.peak) st.peak = v;
      if (v < st.peak * 0.5 || t - st.t0 > 400) { st.inS = false; st.cool = t + 280; onStroke(clamp((st.peak - 1) / 1.6, 0.2, 1)) }
    }
  };
  return { st, start() { addEventListener('devicemotion', onMot) }, stop() { removeEventListener('devicemotion', onMot) } };
}
