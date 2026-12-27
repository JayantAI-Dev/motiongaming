// Fingers, tilt and keys on the device that shows the race. The ski drives itself forward; you steer, brake, fire the turbo and do tricks.
import { askMotion, leanSensor } from './motion.js?v=3';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function createInput(o) {   // o: { live(), stick, bT, bK, bB }
  const s = { tilt: false, lean: 0, keys: {}, drag: null, stop: null, turbo: false, brake: false, trick: 0, trick2: 0, v: 0 };
  // the left half is the steering thumb, wherever it lands
  o.stick.addEventListener('pointerdown', e => { if (!o.live() || s.tilt) return; e.preventDefault(); const b = o.knob.getBoundingClientRect(), x = b.left + b.width / 2, near = Math.abs(e.clientX - x) < b.width * .75; s.drag = { id: e.pointerId, x0: near ? x : e.clientX, r: b.width * .36 }; s.v = cl((e.clientX - s.drag.x0) / s.drag.r, -1, 1); try { o.stick.setPointerCapture(e.pointerId) } catch (e) { } });
  addEventListener('pointermove', e => { if (s.drag && s.drag.id === e.pointerId) s.v = cl((e.clientX - s.drag.x0) / s.drag.r, -1, 1) }); const up = e => { if (s.drag && s.drag.id === e.pointerId) { s.drag = null; s.v = 0 } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (e) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); off && off() }) };
  hold(o.bT, () => { s.turbo = true }, () => { s.turbo = false }); hold(o.bB, () => { s.brake = true }, () => { s.brake = false }); hold(o.bK, () => { s.trick = 1 });
  addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() }); const own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Tab'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; const c = e.code; if (own.includes(c) || c === 'Enter') e.preventDefault(); if (e.repeat) return; s.keys[c] = 1; if (c === 'Space') s.trick = 1; if (c === 'Enter' || c === 'Period') s.trick2 = 1 }); addEventListener('keyup', e => { delete s.keys[e.code] });
  addEventListener('blur', () => { s.keys = {}; s.drag = null; s.v = 0; s.turbo = s.brake = false });
  const K = (...a) => a.some(c => s.keys[c]);
  return {
    s, get tilt() { return s.tilt }, clear() { s.keys = {}; s.drag = null; s.v = 0; s.turbo = s.brake = false; s.trick = s.trick2 = 0 },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (s.stop) { s.stop(); s.stop = null } if (v) s.stop = leanSensor(d => { s.lean = d }); else s.lean = 0; return true },
    // who: 0 = everything on this device, 1 = left half of the keyboard, 2 = right half
    read(who, I) {
      const L = who < 2, Rr = who !== 1; let v = (L && K('KeyD') || Rr && K('ArrowRight') ? 1 : 0) - (L && K('KeyA') || Rr && K('ArrowLeft') ? 1 : 0); if (!who) { if (!v && s.drag) v = Math.sign(s.v) * Math.abs(s.v) ** 1.35; if (!v && s.tilt) v = Math.sign(s.lean) * cl((Math.abs(s.lean) - 2) / 20, 0, 1) ** 1.1 }
      I.steer = v; I.gas = 1; I.brake = L && K('KeyS') || Rr && K('ArrowDown') || !who && s.brake ? 1 : 0; I.turbo = !!(L && K('ShiftLeft', 'KeyW') || Rr && K('ShiftRight', 'ArrowUp') || !who && s.turbo); if (who < 2 && s.trick || who !== 1 && s.trick2) I.trick = 1; if (who < 2) s.trick = 0; if (who !== 1) s.trick2 = 0; return I;
    },
  };
}
