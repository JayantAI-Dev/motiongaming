// Fingers, keys, mouse and tilt on the device that shows the race.
import { askMotion, leanSensor } from './motion.js?v=2';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function createInput(el, o) {   // o: { row(), aarpo(), stick(el), touch }
  const s = { steer: 0, tilt: false, lean: 0, keys: {}, drag: null, stop: null }; const pts = new Map();
  el.addEventListener('pointerdown', e => {
    if (e.target.closest && e.target.closest('button')) return; if (!o.live()) return; e.preventDefault(); if (e.pointerType === 'mouse') { if (e.button === 0) o.row(); return } const side = e.clientX < innerWidth * .46 && !s.tilt; pts.set(e.pointerId, { side, x: e.clientX, y: e.clientY }); if (side) { const k = o.knob(); s.drag = { id: e.pointerId, x0: k ? k.x : e.clientX, v: 0 }; s.drag.v = cl((e.clientX - s.drag.x0) / (k ? k.r : 60), -1, 1) } else { o.row(); }
  });
  const mv = e => { const p = pts.get(e.pointerId); if (!p || !s.drag || s.drag.id !== e.pointerId) return; const k = o.knob(); s.drag.v = cl((e.clientX - s.drag.x0) / (k ? k.r : 60), -1, 1) }; const up = e => { pts.delete(e.pointerId); if (s.drag && s.drag.id === e.pointerId) s.drag = null }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const c = e.code; if (!o.live()) return; if (['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(c)) { e.preventDefault(); if (!e.repeat) o.row() } if (['Enter', 'ShiftLeft', 'ShiftRight', 'KeyE'].includes(c) && !e.repeat) { e.preventDefault(); o.aarpo() } if (['ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault(); s.keys[c] = 1 }); addEventListener('keyup', e => { delete s.keys[e.code] }); addEventListener('blur', () => { s.keys = {}; s.drag = null; pts.clear() });
  return {
    s, get tilt() { return s.tilt },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (s.stop) { s.stop(); s.stop = null } if (v) s.stop = leanSensor(d => { s.lean = d }); return true },
    read() { const k = s.keys; let v = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0); if (!v && s.drag) v = Math.sign(s.drag.v) * Math.abs(s.drag.v) ** 1.25; if (!v && s.tilt) { const a = Math.abs(s.lean); v = Math.sign(s.lean) * cl((a - 2.5) / 17, 0, 1) } return s.steer = v },
  };
}
