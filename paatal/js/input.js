// Fingers, tilt and keys on the device that shows the temple. sx, sy: where to (right, forward), jump and roll: pressed, hold: jump still held.
import { askMotion, leanSensor } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function createInput(o) { // o: { live(), stick, base, knob, jump, roll }
  const s = { tilt: false, lean: 0, keys: {}, drag: null, stop: null, x: 0, y: 0, jump: 0, roll: 0, held: false };
  const set = e => { const d = s.drag, x = (e.clientX - d.x0) / d.r, y = -(e.clientY - d.y0) / d.r, l = Math.hypot(x, y); s.x = x / Math.max(1, l); s.y = y / Math.max(1, l); o.knob.style.transform = `translate(${s.x * 34}px,${-s.y * 34}px)` };
  o.stick.addEventListener('pointerdown', e => { if (!o.live()) return; e.preventDefault(); if (s.tilt) { s.wait = true; s.drag = { id: e.pointerId }; o.stick.setPointerCapture(e.pointerId); return } const b = o.base.getBoundingClientRect(), X = b.left + b.width / 2, Y = b.top + b.height / 2, near = Math.hypot(e.clientX - X, e.clientY - Y) < b.width * .8; s.drag = { id: e.pointerId, x0: near ? X : e.clientX, y0: near ? Y : e.clientY, r: b.width * .36 }; if (!near) { o.base.style.left = e.clientX - b.width / 2 + 'px'; o.base.style.top = e.clientY - b.height / 2 + 'px'; o.base.style.bottom = 'auto' } set(e); try { o.stick.setPointerCapture(e.pointerId) } catch (x) { } });
  addEventListener('pointermove', e => { if (s.drag && s.drag.id === e.pointerId && s.drag.r) set(e) }); const up = e => { if (s.drag && s.drag.id === e.pointerId) { s.drag = null; s.x = s.y = 0; s.wait = false; o.knob.style.transform = ''; o.base.style.cssText = '' } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (x) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); off() }) };
  hold(o.jump, () => { s.jump = 1; s.held = true }, () => { s.held = false }); hold(o.roll, () => { s.roll = 1 }, () => { });
  addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() }); const J = ['Space', 'KeyJ', 'KeyZ'], Ro = ['ShiftLeft', 'ShiftRight', 'KeyC', 'KeyK', 'KeyX', 'ControlLeft'], own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Tab'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; const c = e.code; if (own.includes(c)) e.preventDefault(); if (e.repeat) return; s.keys[c] = 1; if (J.includes(c)) s.jump = 1; if (Ro.includes(c)) s.roll = 1 }); addEventListener('keyup', e => { delete s.keys[e.code] });
  const clear = () => { s.keys = {}; s.drag = null; s.x = s.y = 0; s.jump = s.roll = 0; s.held = s.wait = false; o.knob.style.transform = '' }; addEventListener('blur', clear); const K = (...a) => a.some(c => s.keys[c]);
  return {
    s, clear, get tilt() { return s.tilt },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (s.stop) { s.stop(); s.stop = null } if (v) s.stop = leanSensor(d => { s.lean = d }); else s.lean = 0; return true },
    read(I) {
      let x = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0), y = (K('KeyW', 'ArrowUp') ? 1 : 0) - (K('KeyS', 'ArrowDown') ? 1 : 0); if (x && y) { x *= .7071; y *= .7071 } if (!x && !y) { x = s.x; y = s.y; const l = Math.hypot(x, y); if (l < .16) x = y = 0; else if (l > .8) { x /= l; y /= l } }
      if (s.tilt && !x && !y && !s.wait) { x = Math.sign(s.lean) * cl((Math.abs(s.lean) - 3) / 20, 0, 1) * .85; y = 1; const l = Math.hypot(x, y); x /= l; y /= l } // with tilt he runs on by himself, a thumb on the left makes him wait
      I.sx = x; I.sy = y; I.jump = s.jump; I.roll = s.roll; I.hold = s.held || K(...J); s.jump = s.roll = 0; return I;
    },
  };
}
