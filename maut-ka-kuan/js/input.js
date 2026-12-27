// Fingers, tilt and keys on the device that shows the well: steer up or down the wall, gas, brake, hold a stunt, grab a note.
import { askMotion, leanSensor } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function createInput(o) {   // o: { live(), stick, knob, bG, bS, bN }
  const s = { tilt: false, lean: 0, keys: {}, drag: null, stop: null, gas: false, stunt: false, grab: 0, hold: false, v: 0 };
  // the left half is the steering thumb, wherever it lands
  o.stick.addEventListener('pointerdown', e => { if (!o.live() || s.tilt) return; e.preventDefault(); const b = o.knob.getBoundingClientRect(), x = b.left + b.width / 2, near = Math.abs(e.clientX - x) < b.width * .75; s.drag = { id: e.pointerId, x0: near ? x : e.clientX, r: b.width * .36 }; s.v = cl((e.clientX - s.drag.x0) / s.drag.r, -1, 1); try { o.stick.setPointerCapture(e.pointerId) } catch (e) { } });
  addEventListener('pointermove', e => { if (s.drag && s.drag.id === e.pointerId) s.v = cl((e.clientX - s.drag.x0) / s.drag.r, -1, 1) }); const up = e => { if (s.drag && s.drag.id === e.pointerId) { s.drag = null; s.v = 0 } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (e) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); off() }) };
  hold(o.bG, () => { s.gas = true }, () => { s.gas = false }); hold(o.bS, () => { s.stunt = true }, () => { s.stunt = false }); hold(o.bN, () => { s.grab = 1; s.hold = true }, () => { s.hold = false });
  addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() }); const own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Enter', 'Tab'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; const c = e.code; if (own.includes(c)) e.preventDefault(); if (e.repeat) return; s.keys[c] = 1; if (c === 'Enter' || c.startsWith('Shift') || c === 'KeyF') s.grab = 1 }); addEventListener('keyup', e => { delete s.keys[e.code] });
  const clear = () => { s.keys = {}; s.drag = null; s.v = 0; s.gas = s.stunt = s.hold = false; s.grab = 0 }; addEventListener('blur', clear);
  const K = (...a) => a.some(c => s.keys[c]);
  return {
    s, clear, get tilt() { return s.tilt },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (s.stop) { s.stop(); s.stop = null } if (v) s.stop = leanSensor(d => { s.lean = d }); else s.lean = 0; return true },
    read(I) {
      let v = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0); if (!v && s.drag) v = s.v; if (!v && s.tilt) v = Math.sign(s.lean) * cl((Math.abs(s.lean) - 2) / 20, 0, 1) ** 1.1;
      I.steer = v; I.gas = K('KeyW', 'ArrowUp') || s.gas ? 1 : 0; I.brake = K('KeyS', 'ArrowDown') ? 1 : 0; I.stunt = K('Space') || s.stunt ? 1 : 0; I.hold = K('Enter', 'ShiftLeft', 'ShiftRight', 'KeyF') || s.hold ? 1 : 0; if (s.grab) { I.grab = 1; s.grab = 0 } return I;
    },
  };
}
