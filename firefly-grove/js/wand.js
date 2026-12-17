// A wand: a point on the screen (x,y in -1..1, y up) that a swarm follows, plus two gestures:
// a flick (a quick fast movement) scatters moths, a shake (back and forth fast, three times) flashes.
// Fed by the mouse or a finger, the phone's tilt, a hand on the webcam, or a phone over the network.
export function makeWand() {
  const w = {
    x: 0, y: -0.1, tx: 0, ty: -0.1, vx: 0, vy: 0, speed: 0, flicks: 0, flashes: 0,
    smooth: 18, lastFlick: -9, lastFlash: -9, revs: [], lastSign: 0, t: 0, onFlick: null, onFlash: null,
    // raw target from a source
    aim(x, y) { w.tx = Math.max(-1.1, Math.min(1.1, x)); w.ty = Math.max(-1.1, Math.min(1.1, y)) },
    update(dt) {
      w.t += dt;
      const k = 1 - Math.exp(-dt * w.smooth), ox = w.x, oy = w.y;
      w.x += (w.tx - w.x) * k; w.y += (w.ty - w.y) * k;
      const vx = (w.x - ox) / Math.max(dt, 1e-3), vy = (w.y - oy) / Math.max(dt, 1e-3);
      w.vx += (vx - w.vx) * 0.5; w.vy += (vy - w.vy) * 0.5; w.speed = Math.hypot(w.vx, w.vy);
      // flick: a burst of speed
      if (w.speed > 5.2 && w.t - w.lastFlick > 0.35) w.flick();
      // shake: the sideways (or up-down) direction flips fast several times
      const main = Math.abs(w.vx) > Math.abs(w.vy) ? w.vx : w.vy;
      if (Math.abs(main) > 3.2) { const s = Math.sign(main); if (s !== w.lastSign) { w.lastSign = s; w.revs.push(w.t) } }
      while (w.revs.length && w.t - w.revs[0] > 1.1) w.revs.shift();
      if (w.revs.length >= 5) { w.revs.length = 0; w.flash() }
    },
    flick() { if (w.t - w.lastFlick < 0.3) return; w.lastFlick = w.t; w.flicks++; w.onFlick && w.onFlick() },
    flash() { if (w.t - w.lastFlash < 3) return; w.lastFlash = w.t; w.flashes++; w.onFlash && w.onFlash() },
  };
  return w;
}

// Phone motion: a sharp jolt = flick, a hard shake = flash. Uses acceleration without gravity when the
// phone gives it, else high-passes the raw accelerometer.
export function makeShake(onFlick, onFlash) {
  let gx = 0, gy = 0, gz = 0, last = 0, lastFlick = 0, peaks = [], on = false;
  const h = e => {
    const t = performance.now() / 1000;
    let a = e.acceleration, x, y, z;
    if (a && a.x != null) { x = a.x; y = a.y; z = a.z }
    else { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; gx += (g.x - gx) * 0.1; gy += (g.y - gy) * 0.1; gz += (g.z - gz) * 0.1; x = g.x - gx; y = g.y - gy; z = g.z - gz }
    const m = Math.hypot(x, y, z);
    if (m > 13) { if (t - last > 0.12) { peaks.push(t); last = t } if (m > 15 && t - lastFlick > 0.4) { lastFlick = t; onFlick() } }
    while (peaks.length && t - peaks[0] > 1.2) peaks.shift();
    if (peaks.length >= 4) { peaks.length = 0; onFlash() }
  };
  return {
    start() { if (!on) { addEventListener('devicemotion', h); on = true } },
    stop() { removeEventListener('devicemotion', h); on = false },
  };
}

// Tilt as a pointer: hold the phone comfortably, tip it left/right and toward/away from you.
export function tiltAim(tilt) {
  const st = tilt.st;
  if (!tilt.live()) return null;
  if (!st.cal) st.cal = { pitch: st.pitch };
  const x = st.roll / 24, y = -(st.pitch - st.cal.pitch) / 18 * (st.invert ? -1 : 1);
  // the centre slowly follows where you hold it, so arms don't tire
  if (Math.abs(y) < 0.25) st.cal.pitch += (st.pitch - st.cal.pitch) * 0.002;
  return { x: Math.max(-1.1, Math.min(1.1, x)), y: Math.max(-1.1, Math.min(1.1, y)) };
}
