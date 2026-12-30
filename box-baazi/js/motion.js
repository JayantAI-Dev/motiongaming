// The phone as a bat (or a ball): swing detection from the gyroscope, lean (left/right tilt) for aiming,
// and the hit buzz: navigator.vibrate on Android, and the iOS 18 switch-tap haptic as a fallback.
// iPhones only give motion data after a tap asks for it (a page load or timer does not count)
export const motionNeedsTap = () => typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
export async function askMotion() {
  let ok = true;
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) ok = (await DeviceOrientationEvent.requestPermission()) === 'granted' } catch (e) { }
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission() } catch (e) { }
  return ok;
}

// the shot that a direction of travel stands for: three clear zones with a soft step between them. Shared with the camera.
export function shotOf(side, up, lift = .30) { const a = Math.abs(side), k = Math.max(0, Math.min(1, (a - .24) / .36)); return { aim: Math.sign(side) * k * k * (3 - 2 * k) * .95, loft: up > lift ? 1 : .12 } }
export const shotName = (aim, loft) => (aim < -.3 ? 'Leg side' : aim > .3 ? 'Off side' : 'Straight') + (loft > .6 ? ', lofted' : ', along the ground');

// onSwing(power 0..1, when, { aim, loft }) fires at the peak of a swing: that is when a real bat meets the ball.
// aim is where the tip of the phone was travelling: -1 to your left, 0 straight ahead, 1 to your right. loft is 1 when it was travelling upwards.
// onLean(x) gives -1 (phone leaned left) .. 1 (leaned right), measured from where it was at calibrate().
// onTilt(side, fore) gives degrees since calibrate(): side + = right edge down, fore + = top edge tipped away.
// It works from the direction of gravity, so it holds up at any grip and in landscape.
export function createSensor({ onSwing, onLean, onTilt, threshold = 300 } = {}) {
  let have = false, gyro = false, live = 0, g0 = 0, gNow = 0, lean = 0, sd = 0, fo = 0, s0 = 0, f0 = 0, fresh = true;
  // the phone in the world (rows: east, north, up), and which way the player faces
  let R = null, face = null, faceT = 0, quiet = 0, learn = true;
  function world(e) {
    const k = Math.PI / 180, a = (e.alpha || 0) * k, b = (e.beta || 0) * k, g = (e.gamma || 0) * k, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    R = [[ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg], [sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg], [-cb * sg, sb, cb * cg]];
    // held quietly the way you read a phone, its top points where the player faces. Not learned in the batting stance.
    const now = performance.now(), fx = R[0][1], fy = R[1][1], l = Math.hypot(fx, fy); if ((!learn && face) || l < .5 || quiet > 60 || R[2][2] < .2 || now - faceT < 100) return;
    faceT = now; const q = face ? .15 : 1, x = (face ? face[0] : 0) * (1 - q) + fx / l * q, y = (face ? face[1] : 0) * (1 - q) + fy / l * q, m = Math.hypot(x, y) || 1; face = [x / m, y / m];
  }
  // where the tip of the phone is travelling. A flat swing already rises a little when it is a touch late, so a
  // lofted one has to climb at about 30 degrees or more. Browsers report rotationRate alpha, beta, gamma around x, y, z.
  function travel(r) { if (!R) return shotOf(0, 0); const a = -(r.gamma || 0), b = r.alpha || 0, v = R.map(q => q[0] * a + q[2] * b), n = Math.hypot(...v) || 1, f = face || [0, 1]; return shotOf((v[0] * f[1] - v[1] * f[0]) / n, v[2] / n, .49) }
  function onOri(e) {
    if (e.gamma == null) return; world(e);
    have = true; live = performance.now();
    // gamma flips sign as the phone tips past vertical; use beta to keep it steady when held like a bat handle
    gNow = e.gamma || 0;
    lean = Math.max(-1, Math.min(1, (gNow - g0) / 32));
    onLean && onLean(lean);
    if (!onTilt) return; const k = Math.PI / 180, b = (e.beta || 0) * k, g = gNow * k; let x = -Math.cos(b) * Math.sin(g), y = Math.sin(b); const z = Math.cos(b) * Math.cos(g), a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) % 360;
    if (a === 90) [x, y] = [-y, x]; else if (a === 180) [x, y] = [-x, -y]; else if (a === 270 || a === -90) [x, y] = [y, -x];
    sd = Math.asin(Math.max(-1, Math.min(1, -x))) / k; fo = -Math.atan2(y, z) / k; if (fresh) { fresh = false; s0 = sd; f0 = fo } let d = fo - f0; if (d > 180) d -= 360; if (d < -180) d += 360; onTilt(sd - s0, d);
  }
  let mlive = 0, inSw = false, shot = null, peak = 0, t0 = 0, tp = 0, cool = 0;
  function onMot(e) {
    const r = e.rotationRate; const now = performance.now(); if (r || e.acceleration) mlive = now;
    let mag = 0;
    if (r && (r.alpha != null || r.beta != null)) { gyro = true; mag = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) }
    else if (!gyro) { const a = e.acceleration; if (a && a.x != null) mag = Math.hypot(a.x, a.y, a.z) * 22 }
    quiet += (mag - quiet) * .2; if (now < cool) return;
    if (!inSw) { if (mag > threshold) { inSw = true; peak = mag; t0 = tp = now; shot = r ? travel(r) : null } return }
    if (mag > peak) { peak = mag; tp = now; if (r) shot = travel(r) }
    if (mag < peak * 0.62 || now - t0 > 150) {
      inSw = false; cool = now + 200;
      onSwing && onSwing(Math.max(0, Math.min(1, (peak - threshold) / 900)), tp, shot || shotOf(0, 0));
    }
  }
  window.addEventListener('deviceorientation', onOri);
  window.addEventListener('devicemotion', onMot);
  return {
    get have() { return have && performance.now() - live < 1500 },
    get moving() { return performance.now() - mlive < 1500 },
    get lean() { return lean },
    set learn(v) { learn = v },
    calibrate() { g0 = gNow; lean = 0; s0 = sd; f0 = fo },
    stop() { window.removeEventListener('deviceorientation', onOri); window.removeEventListener('devicemotion', onMot) },
  };
}

// buzz on a hit. iOS Safari has no vibrate(); on iOS 18+ toggling a switch checkbox gives a haptic tick.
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
// a hit you can feel: a sharp knock, longer and double for a big one
export function hitBuzz(q = 1, big = false) {
  if (navigator.vibrate) { try { if (navigator.vibrate(big ? [70, 40, 50] : [Math.round(35 + 35 * q)])) return } catch (e) { } }
  buzz(big ? 130 : 70);
}
// the bowling meter while the button is held: slow to fast, back to slow, and round again until it is let go
export function sweep(ms, half = 950) { const u = (ms / half) % 2; return .12 + .88 * (u < 1 ? u : 2 - u) }
