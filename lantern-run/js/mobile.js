// Single-phone play: the phone shows the cave and is the candle.
// Left thumb: drag anywhere on the left half to walk and step (the stick appears under your thumb).
// Right thumb: hold Shield to cup your hand round the flame. Tilt steering is optional (off by default),
// and the motion sensors only count shakes when tilt is on, so holding the phone normally never hurts the flame.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);

export function makeMobileInput() {
  const st = { jolt: 0, mot: false, base: null, beta: 0, gamma: 0, stick: null, cup: false, tilt: localStorage.getItem('lr_tilt') === '1' };
  const angle = () => { const a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0); return ((a % 360) + 360) % 360 };
  // map the sensor angles to "roll" (left/right) and "pitch" (forward/back) for how the screen is turned
  const axes = () => {
    const a = angle();
    if (a === 90) return { lr: st.beta, fb: -st.gamma };
    if (a === 270) return { lr: -st.beta, fb: st.gamma };
    if (a === 180) return { lr: -st.gamma, fb: -st.beta };
    return { lr: st.gamma, fb: st.beta };
  };
  function onOri(e) { if (e.beta == null) return; st.beta = e.beta; st.gamma = e.gamma; st.mot = true; if (!st.base) recentre() }
  let lp = null;
  function onMot(e) {
    let a = 0;
    if (e.acceleration && e.acceleration.x != null) a = Math.hypot(e.acceleration.x, e.acceleration.y, e.acceleration.z);
    else if (e.accelerationIncludingGravity) { const g = e.accelerationIncludingGravity; if (!lp) lp = { x: g.x, y: g.y, z: g.z }; for (const k of ['x', 'y', 'z']) lp[k] += (g[k] - lp[k]) * 0.1; a = Math.hypot(g.x - lp.x, g.y - lp.y, g.z - lp.z) }
    const r = e.rotationRate ? Math.hypot(e.rotationRate.alpha || 0, e.rotationRate.beta || 0, e.rotationRate.gamma || 0) : 0;
    st.jolt = Math.max(st.jolt, a / 4 + r / 400);
  }
  function recentre() { const x = axes(); st.base = { lr: x.lr, fb: x.fb, ang: angle() } }
  addEventListener('deviceorientation', onOri); addEventListener('devicemotion', onMot);
  addEventListener('orientationchange', () => setTimeout(recentre, 400));

  // floating thumb stick: it appears wherever the left thumb lands
  const zone = $('stickZone'), stick = $('stick'), knob = $('knob'), R = 60;
  const home = () => { stick.style.left = ''; stick.style.top = ''; stick.classList.remove('on') };
  zone.addEventListener('pointerdown', e => {
    e.preventDefault(); if (st.stick) return; zone.setPointerCapture(e.pointerId);
    st.stick = { id: e.pointerId, cx: e.clientX, cy: e.clientY, x: 0, y: 0 };
    stick.style.left = (e.clientX - 70) + 'px'; stick.style.top = (e.clientY - 70) + 'px'; stick.classList.add('on'); move(e);
  });
  const move = e => {
    if (!st.stick || e.pointerId !== st.stick.id) return;
    let dx = (e.clientX - st.stick.cx) / R, dy = (e.clientY - st.stick.cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l }
    st.stick.x = dx; st.stick.y = -dy; knob.style.transform = `translate(${dx * 44}px,${dy * 44}px)`;
  };
  zone.addEventListener('pointermove', move);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => zone.addEventListener(t, e => { if (st.stick && e.pointerId === st.stick.id) { st.stick = null; knob.style.transform = ''; home() } }));

  // shield button (hold)
  const sh = $('shieldB');
  sh.addEventListener('pointerdown', e => { e.preventDefault(); sh.setPointerCapture(e.pointerId); st.cup = true; sh.classList.add('on'); try { navigator.vibrate && navigator.vibrate(10) } catch (er) {} });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => sh.addEventListener(t, () => { st.cup = false; sh.classList.remove('on') }));

  // tilt on/off
  const tb = $('tiltB');
  const showTilt = () => { tb.textContent = st.tilt ? 'Tilt: on' : 'Tilt: off'; tb.classList.toggle('on', st.tilt) };
  tb.addEventListener('click', () => { st.tilt = !st.tilt; localStorage.setItem('lr_tilt', st.tilt ? '1' : '0'); recentre(); showTilt() });
  showTilt();

  return {
    recentre,
    read() {
      let fwd = 0, lat = 0;
      if (st.stick) { fwd = st.stick.y; lat = st.stick.x; if (Math.abs(fwd) < 0.18) fwd = 0; if (Math.abs(lat) < 0.22) lat = 0 }
      else if (st.tilt && st.mot && st.base) {
        if (st.base.ang !== angle()) recentre();
        const x = axes(); let dl = x.lr - st.base.lr, df = x.fb - st.base.fb;
        if (df > 180) df -= 360; if (df < -180) df += 360;
        const dz = (v, z) => Math.sign(v) * Math.max(0, Math.abs(v) - z);
        fwd = clamp(-dz(df, 7) / 15, -1, 1); lat = clamp(dz(dl, 7) / 15, -1, 1);
      }
      const j = st.jolt; st.jolt *= 0.6;
      // shakes only count when tilt is on and no thumb is on the screen
      const jolt = st.tilt && !st.stick && !st.cup ? j : 0;
      return { fwd, lat, jolt, cup: st.cup ? 1 : 0, mot: st.mot };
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
