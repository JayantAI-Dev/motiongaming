// Fingers, tilt and keys on the device that shows the road: steer, brake, turbo, hit, kick. The bike pulls by itself.
import { askMotion, leanSensor } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function createInput(o) {   // o: { live(), stick, knob, hit, kick, brake, turbo }
  const s = { tilt: false, lean: 0, keys: {}, drag: null, stop: null, brake: false, turbo: false, hit: 0, kick: 0, v: 0 };
  // the left half is the steering thumb, wherever it lands
  o.stick.addEventListener('pointerdown', e => { if (!o.live() || s.tilt) return; e.preventDefault(); const b = o.knob.getBoundingClientRect(), x = b.left + b.width / 2, near = Math.abs(e.clientX - x) < b.width * .75; s.drag = { id: e.pointerId, x0: near ? x : e.clientX, r: b.width * .38 }; s.v = cl((e.clientX - s.drag.x0) / s.drag.r, -1, 1); try { o.stick.setPointerCapture(e.pointerId) } catch (e) { } });
  addEventListener('pointermove', e => { if (s.drag && s.drag.id === e.pointerId) s.v = cl((e.clientX - s.drag.x0) / s.drag.r, -1, 1) }); const up = e => { if (s.drag && s.drag.id === e.pointerId) { s.drag = null; s.v = 0 } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (e) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); off() }) }, no = () => { };
  hold(o.hit, () => { s.hit = 1 }, no); hold(o.kick, () => { s.kick = 1 }, no); hold(o.brake, () => { s.brake = true }, () => { s.brake = false }); hold(o.turbo, () => { s.turbo = true }, () => { s.turbo = false });
  addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() }); const own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Enter', 'Tab'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; const c = e.code; if (own.includes(c)) e.preventDefault(); if (e.repeat) return; s.keys[c] = 1; if (c === 'Space' || c === 'KeyF' || c === 'KeyJ') s.hit = 1; if (c === 'KeyX' || c === 'KeyK' || c === 'Enter') s.kick = 1; if (c === 'KeyC') o.look() }); addEventListener('keyup', e => { delete s.keys[e.code] });
  const clear = () => { s.keys = {}; s.drag = null; s.v = 0; s.brake = s.turbo = false; s.hit = s.kick = 0 }; addEventListener('blur', clear); const K = (...a) => a.some(c => s.keys[c]);
  return {
    s, clear, get tilt() { return s.tilt },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (s.stop) { s.stop(); s.stop = null } if (v) s.stop = leanSensor(d => { s.lean = d }); else s.lean = 0; return true },
    read(I) {
      let v = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0); if (!v && s.drag) v = Math.sign(s.v) * Math.abs(s.v) ** 1.25; if (!v && s.tilt) v = Math.sign(s.lean) * cl((Math.abs(s.lean) - 1.5) / 21, 0, 1) ** 1.1;
      I.steer = v; I.brake = K('KeyS', 'ArrowDown') || s.brake ? 1 : 0; I.gas = I.brake ? 0 : 1; I.turbo = K('ShiftLeft', 'ShiftRight', 'KeyT') || s.turbo ? 1 : 0; I.hit = s.hit; I.kick = s.kick; s.hit = s.kick = 0; return I;
    },
  };
}
