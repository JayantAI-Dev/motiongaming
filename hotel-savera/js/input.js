// Keys and mouse, thumbs, tilt, and pointers from outside (a phone in the hand, a hand in front of the webcam), all turned into the same wishes for the guard.
import { askMotion, pointSensor, shakeSensor } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function createInput(o) {   // o: { live(), gl, stick, knob, look, bW, bT }
  const s = { yaw: 0, pitch: 0, ay: 0, ap: 0, keys: {}, mv: null, mx: 0, mz: 0, lk: null, wind: false, wheel: 0, tog: 0, tilt: false, sens: null, shake: 0, jolt: 0, run: false, unshake: null, sensK: 1 };
  const turn = (dx, dy, k) => { s.yaw -= dx * k * s.sensK; s.pitch = cl(s.pitch - dy * k * s.sensK, -1.25, 1.1) };
  // left thumb walks, wherever it lands; pushing past the ring runs
  o.stick.addEventListener('pointerdown', e => { if (!o.live() || s.mv) return; e.preventDefault(); const b = o.knob.parentElement.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, near = Math.hypot(e.clientX - x, e.clientY - y) < b.width * .7; s.mv = { id: e.pointerId, x: near ? x : e.clientX, y: near ? y : e.clientY, r: b.width * .42 }; mv(e); try { o.stick.setPointerCapture(e.pointerId) } catch (x) { } });
  const mv = e => { let x = (e.clientX - s.mv.x) / s.mv.r, y = (e.clientY - s.mv.y) / s.mv.r; const l = Math.hypot(x, y); s.run = l > 1.45; if (l > 1) { x /= l; y /= l } const d = Math.hypot(x, y) < .16 ? 0 : 1; s.mx = x * d; s.mz = -y * d; o.knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; o.knob.classList.toggle('run', s.run) };
  // right thumb looks around
  o.look.addEventListener('pointerdown', e => { if (!o.live()) return; e.preventDefault(); s.lk = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { o.look.setPointerCapture(e.pointerId) } catch (x) { } });
  addEventListener('pointermove', e => { if (s.mv && s.mv.id === e.pointerId) mv(e); else if (s.lk && s.lk.id === e.pointerId) { turn(e.clientX - s.lk.x, e.clientY - s.lk.y, .0058); s.lk.x = e.clientX; s.lk.y = e.clientY } });
  const up = e => { if (s.mv && s.mv.id === e.pointerId) { s.mv = null; s.mx = s.mz = 0; s.run = false; o.knob.style.transform = ''; o.knob.classList.remove('run') } if (s.lk && s.lk.id === e.pointerId) s.lk = null }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (e) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); off && off() }) };
  hold(o.bW, () => { s.wind = true }, () => { s.wind = false }); hold(o.bT, () => { s.tog = 1 });
  // mouse: click once to hold the pointer; if the browser will not, drag
  o.gl.addEventListener('pointerdown', e => { if (!o.live() || e.pointerType === 'touch') return; if (document.pointerLockElement) return; let p; try { p = o.gl.requestPointerLock && o.gl.requestPointerLock() } catch (x) { } if (p && p.catch) p.catch(() => { }); s.drag = 1 });
  addEventListener('pointerup', () => { s.drag = 0 }); addEventListener('mousemove', e => { if (!o.live()) return; if (document.pointerLockElement || s.drag) turn(cl(e.movementX, -160, 160), cl(e.movementY, -160, 160), .0023) });
  addEventListener('wheel', e => { if (o.live()) s.wheel = Math.min(.9, s.wheel + .28) }, { passive: true }); addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() });
  const own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; if (own.includes(e.code)) e.preventDefault(); if (e.repeat) return; s.keys[e.code] = 1; if (e.code === 'KeyF' || e.code === 'Space') s.tog = 1 }); addEventListener('keyup', e => { delete s.keys[e.code] });
  const clear = () => { s.keys = {}; s.mv = s.lk = null; s.mx = s.mz = 0; s.wind = s.run = false; s.tog = 0; s.wheel = 0; s.shake = 0; o.knob.style.transform = '' }; addEventListener('blur', clear);
  const K = (...a) => a.some(c => s.keys[c]) ? 1 : 0;
  return {
    s, clear, face(y) { s.yaw = y; s.pitch = 0; s.ay = y; s.ap = 0; if (s.sens) s.sens.centre() },
    async setTilt(v) { if (v && !(await askMotion())) return false; if (s.sens) { s.sens.stop(); s.sens = null } if (s.unshake) { s.unshake(); s.unshake = null } s.tilt = v; if (v) { let py = null, pp = 0; s.sens = pointSensor(q => { if (py != null && o.live()) { const d = Math.atan2(Math.sin(q.yaw - py), Math.cos(q.yaw - py)); if (Math.abs(d) < .8) { s.yaw += d * 1.25; s.pitch = cl(s.pitch + (q.pitch - pp) * 1.1, -1.25, 1.1) } } py = q.yaw; pp = q.pitch }, true); s.unshake = shakeSensor((l, j) => { s.shake = l; s.jolt = j }) } return true },
    // P: a pointer { x, y (-1..1 on the screen), walk 0..1, side, wind 0..1, on (torch wanted on or off, null = no opinion), run, tog }
    read(I, dt, P, torchOn) {
      const kx = K('KeyD') - K('KeyA'), kz = K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'), kt = K('ArrowLeft', 'KeyQ') - K('ArrowRight', 'KeyE'); s.yaw += kt * dt * 2.1; I.mx = cl(kx + s.mx, -1, 1); I.mz = cl(kz + s.mz, -1, 1); I.run = !!K('ShiftLeft', 'ShiftRight') || s.run; s.wheel = Math.max(0, s.wheel - dt); I.wind = K('KeyR') || s.wind || s.wheel > 0 ? 1 : s.tilt && s.shake > .35 ? s.shake : 0; I.toggle = !!s.tog; s.tog = 0; I.shake = s.tilt ? s.jolt / 9 : 0;
      if (P) { const m = Math.sign(P.x) * Math.max(0, Math.abs(P.x) - .30); s.yaw -= m * dt * 2.7; const ap = P.y * .62; s.pitch += (ap * .62 - s.pitch) * Math.min(1, dt * 3); s.ay = s.yaw - cl(P.x, -1.15, 1.15) * .52; s.ap = ap; if (P.walk) I.mz = Math.max(I.mz, P.walk); if (P.mz) I.mz = P.mz; if (P.mx) I.mx = P.mx; if (P.run) I.run = true; if (P.wind > .2) I.wind = Math.max(I.wind, P.wind); if (P.tog) { I.toggle = true; P.tog = 0 } if (P.on != null && P.on !== torchOn) I.toggle = true }
      else { const k = 1 - Math.exp(-dt * 16); s.ay += (s.yaw - s.ay) * k; s.ap += (s.pitch - s.ap) * k }
      I.yaw = s.yaw; I.pitch = s.pitch; I.ay = s.ay; I.ap = s.ap; return I
    },
  };
}
