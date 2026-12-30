// On-device control. Finger: press a glass's column to pour there, slide across to sweep, slide up to lift the kettle.
// Mouse: the kettle follows, hold the button to pour. Tilt (optional, phones): lean sideways to move, tip forward to pour.
import { askMotion } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now();
// counts real shakes: quick changes of direction, not one bump
export function shakeSensor(cb) {
  let last = 0, sx = 0, sy = 0, sz = 0; const f = e => { const a = e.acceleration && e.acceleration.x != null ? e.acceleration : null; let x, y, z; if (a) { x = a.x; y = a.y; z = a.z } else { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; sx += (g.x - sx) * .1; sy += (g.y - sy) * .1; sz += (g.z - sz) * .1; x = g.x - sx; y = g.y - sy; z = g.z - sz } const m = Math.hypot(x, y, z), t = now(); if (m > 13 && t - last > 150) { last = t; cb(Math.min(1, m / 24)) } };
  addEventListener('devicemotion', f); return () => removeEventListener('devicemotion', f);
}
export function createInput(el, C) {      // C: {toX(px, py), xs(): glasses to jump between, range(): half width, on(), shake(p), touch()}
  const I = { x: 0, pour: false, h: 0, snap: .15, mode: 'direct' }; let down = false, y0 = 0, tiltOn = false, g0 = null, off = null, kx = null; const key = {}; let mouseX = false;
  const H = () => innerHeight; const lift = y => cl((y0 - y) / (H() * .20), 0, 1);
  el.addEventListener('pointerdown', e => { C.touch && C.touch(); if (!C.on()) return; if (e.pointerType === 'mouse' && e.button) return; down = true; kx = null; y0 = e.clientY; I.h = 0; if (!tiltOn || e.pointerType === 'mouse') I.x = C.toX(e.clientX, e.clientY); I.snap = e.pointerType === 'mouse' ? .075 : .20; I.pour = true; try { el.setPointerCapture(e.pointerId) } catch (x) { } });
  el.addEventListener('pointermove', e => { if (!C.on() || I.mode !== 'direct') return; if (e.pointerType === 'mouse') { I.x = C.toX(e.clientX, e.clientY); kx = null; mouseX = true; I.snap = .075 } else if (down && !tiltOn) { I.x = C.toX(e.clientX, e.clientY); I.snap = .075 } if (down) { if (e.clientY > y0) y0 = e.clientY; I.h = lift(e.clientY) } });
  const up = () => { if (!down) return; down = false; I.pour = !!key.Space; I.h = 0 }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); addEventListener('blur', () => { up(); for (const k in key) key[k] = 0; I.pour = false });
  addEventListener('keydown', e => {
    if (!C.on()) return; const c = e.code; if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(c)) e.preventDefault(); if (e.repeat) return; key[c] = 1; if (c === 'KeyS' || c === 'ShiftLeft' || c === 'ShiftRight' || c === 'Enter') C.shake(1); if (c === 'Space') I.pour = true;
    if (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'KeyA' || c === 'KeyD') { const d = c === 'ArrowRight' || c === 'KeyD' ? 1 : -1, xs = C.xs().sort((a, b) => a - b), at = kx ?? I.x; const n = d > 0 ? xs.find(x => x > at + .02) : xs.reverse().find(x => x < at - .02); if (n != null) { kx = I.x = n; I.snap = .06 } }
  });
  addEventListener('keyup', e => { key[e.code] = 0; if (e.code === 'Space') I.pour = down });
  // tilt: the way you hold the phone when it starts is "straight"
  const ori = e => { if (e.gamma == null) return; const land = Math.abs((screen.orientation && screen.orientation.angle) || window.orientation || 0) === 90, sg = ((screen.orientation && screen.orientation.angle) ?? window.orientation) === 90 ? 1 : -1; let side = land ? e.beta * sg : e.gamma, fwd = land ? -Math.abs(e.gamma) : e.beta; if (!g0) { g0 = { side, fwd, t: now() }; return } if (now() - g0.t < 500) { g0.side += (side - g0.side) * .1; g0.fwd += (fwd - g0.fwd) * .1; return } if (!C.on()) return; const a = cl((side - g0.side) / 20, -1.15, 1.15); I.x += (a * C.range() - I.x) * .35; I.snap = .085; const p = land ? fwd - g0.fwd : g0.fwd - fwd; if (!down) { const was = I.pour; I.pour = p > (was ? 11 : 15); I.h = cl((p - 24) / 18, 0, 1) } };
  I.tilt = () => tiltOn; I.recentre = () => { g0 = null };
  I.setTilt = async v => { if (v === tiltOn) return true; if (v) { if (!(await askMotion())) return false; addEventListener('deviceorientation', ori); off = off || shakeSensor(p => C.on() && C.shake(p > .7 ? 1.3 : 1)); g0 = null } else { removeEventListener('deviceorientation', ori); I.pour = false; I.h = 0 } tiltOn = v; return true };
  I.update = dt => { if (key.ArrowUp || key.KeyW) I.h = cl(I.h + dt * 2.6, 0, 1); else if (!down && !tiltOn && I.mode === 'direct') I.h = cl(I.h - dt * 3, 0, 1) }; I.stop = () => { down = false; I.pour = false; I.h = 0; for (const k in key) key[k] = 0 }; return I;
}
