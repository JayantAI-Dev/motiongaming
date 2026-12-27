// Fingers, tilt and keys on the device that shows the game. One stick, one big button, two small ones.
import { askMotion, leanSensor } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (d, dead, full) => Math.sign(d) * cl((Math.abs(d) - dead) / full, 0, 1) ** 1.15;
export function createInput(o) {   // o: { live(), stick, knob, bT, bK, bB }
  const s = { tilt: false, lean: 0, rise: 0, zero: null, keys: {}, drag: null, stop: null, t: false, b: false, hop: 0, x: 0, y: 0 };
  const mv = e => { const d = s.drag; s.x = cl((e.clientX - d.x0) / d.r, -1, 1); s.y = cl((d.y0 - e.clientY) / d.r, -1, 1) };
  // the left part of the screen is the steering thumb, wherever it lands
  o.stick.addEventListener('pointerdown', e => { if (!o.live() || s.tilt) return; e.preventDefault(); const b = o.knob.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, near = Math.hypot(e.clientX - x, e.clientY - y) < b.width * .7; s.drag = { id: e.pointerId, x0: near ? x : e.clientX, y0: near ? y : e.clientY, r: b.width * .36 }; mv(e); try { o.stick.setPointerCapture(e.pointerId) } catch (e) { } });
  addEventListener('pointermove', e => { if (s.drag && s.drag.id === e.pointerId) mv(e) }); const up = e => { if (s.drag && s.drag.id === e.pointerId) { s.drag = null; s.x = s.y = 0 } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (e) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); off && off() }) };
  hold(o.bT, () => { s.t = true }, () => { s.t = false }); hold(o.bB, () => { s.b = true }, () => { s.b = false }); hold(o.bK, () => { s.hop = 1 });
  addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() }); const own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; const c = e.code; if (own.includes(c)) e.preventDefault(); if (e.repeat) return; s.keys[c] = 1; if (c === 'Space') s.hop = 1 }); addEventListener('keyup', e => { delete s.keys[e.code] });
  const clear = () => { s.keys = {}; s.drag = null; s.x = s.y = 0; s.t = s.b = false; s.hop = 0 }; addEventListener('blur', clear); const K = (...a) => a.some(c => s.keys[c]);
  return {
    s, get tilt() { return s.tilt }, clear, level() { s.zero = null },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (s.stop) { s.stop(); s.stop = null } s.zero = null; if (v) s.stop = leanSensor((d, p) => { s.lean = d; s.rise = p; if (s.zero == null) s.zero = cl(p, 10, 75) }); else { s.lean = s.rise = 0 } return true },
    // fly: the lander wants both directions; the rover drives itself forward unless you use keys
    read(I, fly, keys) {
      let x = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0), y = (K('KeyW', 'ArrowUp') ? 1 : 0) - (K('KeyS', 'ArrowDown') ? 1 : 0); const drove = x || y;
      if (!x && s.drag) x = Math.sign(s.x) * Math.abs(s.x) ** 1.35; if (!x && s.tilt) x = soft(s.lean, 2, 20); const b = s.b || !fly && K('KeyS', 'ArrowDown'), g = keys ? K('KeyW', 'ArrowUp') || s.t : !b;
      if (fly) { if (!y && s.drag) y = Math.sign(s.y) * Math.abs(s.y) ** 1.35; if (!y && s.tilt && s.zero != null) y = soft(s.zero - s.rise, 3, 20) } else y = 0;
      I.x = x; I.y = y; I.brake = b ? 1 : 0; I.gas = g ? 1 : 0; I.boost = !fly && (s.t && !keys || K('ShiftLeft', 'ShiftRight')) ? 1 : 0; I.thr = fly && (s.t || K('Space', 'ShiftLeft', 'ShiftRight')) ? 1 : 0; if (s.hop) { I.hop = fly ? 0 : 1; s.hop = 0 } return drove;
    },
  };
}
