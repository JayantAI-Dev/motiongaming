// Single-phone play: the phone shows the cave and is also the candle.
// Tilt to walk (forward/back) and step (left/right); a thumb stick works too. Shakes are read from the motion sensors.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);

export function makeMobileInput() {
  const st = { fwd: 0, lat: 0, jolt: 0, mot: false, base: null, lastOri: 0, beta: 0, gamma: 0, stick: null };
  const angle = () => { const a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0); return ((a % 360) + 360) % 360 };
  // map the sensor angles to "roll" (left/right) and "pitch" (forward/back) for how the screen is turned
  const axes = () => {
    const a = angle();
    if (a === 90) return { lr: st.beta, fb: -st.gamma };
    if (a === 270) return { lr: -st.beta, fb: st.gamma };
    if (a === 180) return { lr: -st.gamma, fb: -st.beta };
    return { lr: st.gamma, fb: st.beta };
  };
  function onOri(e) { if (e.beta == null) return; st.beta = e.beta; st.gamma = e.gamma; st.lastOri = performance.now(); st.mot = true; if (!st.base) recentre() }
  let lp = null;
  function onMot(e) {
    let a = 0;
    if (e.acceleration && e.acceleration.x != null) a = Math.hypot(e.acceleration.x, e.acceleration.y, e.acceleration.z);
    else if (e.accelerationIncludingGravity) { const g = e.accelerationIncludingGravity; if (!lp) lp = { x: g.x, y: g.y, z: g.z }; for (const k of ['x', 'y', 'z']) lp[k] += (g[k] - lp[k]) * 0.1; a = Math.hypot(g.x - lp.x, g.y - lp.y, g.z - lp.z) }
    const r = e.rotationRate ? Math.hypot(e.rotationRate.alpha || 0, e.rotationRate.beta || 0, e.rotationRate.gamma || 0) : 0;
    // a touch on the screen jiggles the phone a little, so this is gentler than the controller
    st.jolt = Math.max(st.jolt, a / 3 + r / 300);
  }
  function recentre() { const x = axes(); st.base = { lr: x.lr, fb: x.fb, ang: angle() } }
  addEventListener('deviceorientation', onOri); addEventListener('devicemotion', onMot);
  addEventListener('orientationchange', () => setTimeout(recentre, 400));

  // thumb stick
  const stick = $('stick'), knob = $('knob');
  stick.addEventListener('pointerdown', e => { e.preventDefault(); stick.setPointerCapture(e.pointerId); const r = stick.getBoundingClientRect(); st.stick = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2 }; move(e) });
  const move = e => { if (!st.stick || e.pointerId !== st.stick.id) return; const dx = clamp((e.clientX - st.stick.cx) / st.stick.R, -1, 1), dy = clamp((e.clientY - st.stick.cy) / st.stick.R, -1, 1); st.stick.x = dx; st.stick.y = -dy; knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)` };
  stick.addEventListener('pointermove', move);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => stick.addEventListener(t, () => { st.stick = null; knob.style.transform = '' }));
  $('cenM').addEventListener('click', () => { recentre(); try { navigator.vibrate && navigator.vibrate(15) } catch (e) {} });

  return {
    recentre,
    read() {
      let fwd = 0, lat = 0;
      if (st.stick) { fwd = st.stick.y; lat = st.stick.x; if (Math.abs(fwd) < 0.15) fwd = 0; if (Math.abs(lat) < 0.15) lat = 0 }
      else if (st.mot && st.base) {
        if (st.base.ang !== angle()) recentre();
        const x = axes(); let dl = x.lr - st.base.lr, df = x.fb - st.base.fb;
        if (df > 180) df -= 360; if (df < -180) df += 360;
        const dz = (v, z) => Math.sign(v) * Math.max(0, Math.abs(v) - z);
        fwd = clamp(-dz(df, 5) / 15, -1, 1); lat = clamp(dz(dl, 5) / 15, -1, 1);
      }
      const j = st.jolt; st.jolt *= 0.6;
      // while the thumb is on the stick the screen takes small knocks: ignore those
      return { fwd, lat, jolt: st.stick ? Math.max(0, j - 0.6) : j, mot: st.mot };
    },
  };
}

export async function askMotion() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      await DeviceOrientationEvent.requestPermission();
      try { await DeviceMotionEvent.requestPermission() } catch (e) {}
    }
  } catch (e) {}
}
