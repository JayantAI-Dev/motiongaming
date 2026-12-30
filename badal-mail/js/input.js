// Fingers, tilt and keys. The lever stays where you leave it, like the real one: up is steam, the middle lets her roll, down is the brake.
import { askMotion, tipSensor, buzz } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function createInput(o) {   // o: { live(), zone, bW, bS, notch(k) }
  const s = { v: 0, tilt: false, tip: 0, keys: {}, drag: null, stop: null, blow: false, sand: 0, n: 0 };
  const from = e => { const b = o.zone.getBoundingClientRect(), h = b.height * .5 - 34; const y = cl((b.top + b.height / 2 - e.clientY) / h, -1, 1); return Math.abs(y) < .10 ? 0 : (Math.abs(y) - .10) / .90 * Math.sign(y) };
  o.zone.addEventListener('pointerdown', e => { if (!o.live()) return; e.preventDefault(); s.drag = e.pointerId; s.v = from(e); try { o.zone.setPointerCapture(e.pointerId) } catch (e) { } }); addEventListener('pointermove', e => { if (s.drag === e.pointerId) s.v = from(e) }); const up = e => { if (s.drag === e.pointerId) s.drag = null }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (e) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); off && off() }) };
  hold(o.bW, () => { s.blow = true }, () => { s.blow = false }); hold(o.bS, () => { s.sand = 1 }); addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() }); const own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Tab'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; const c = e.code; if (own.includes(c)) e.preventDefault(); if (e.repeat) return; s.keys[c] = 1; if (c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyF') s.sand = 1; if (c === 'KeyX' || c === 'Digit0') s.v = 0 }); addEventListener('keyup', e => { delete s.keys[e.code] });
  addEventListener('blur', () => { s.keys = {}; s.drag = null; s.blow = false }); const K = (...a) => a.some(c => s.keys[c]);
  return {
    s, get tilt() { return s.tilt }, clear() { s.keys = {}; s.drag = null; s.v = 0; s.zk = 0; s.blow = false; s.sand = 0; if (s.stop && s.stop.zero) s.stop.zero() },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (s.stop) { s.stop(); s.stop = null } s.tip = 0; if (v) s.stop = tipSensor(d => { s.tip = d }); return true },
    read(I, dt) {
      const u = (K('ArrowUp', 'KeyW') ? 1 : 0) - (K('ArrowDown', 'KeyS') ? 1 : 0); if (u) { const b = s.v; if (!s.zk) s.v = cl(s.v + u * dt * 1.7, -1, 1); if (b && Math.sign(b) !== Math.sign(s.v) && !s.zk) { s.v = 0; s.zk = .16 } } if (s.zk > 0) s.zk = Math.max(0, u ? s.zk - dt : 0);   // the keys rest a moment at the middle
      if (s.tilt && s.drag == null) { const a = Math.abs(s.tip); s.v = a < 4 ? 0 : cl((a - 4) / 20, 0, 1) * Math.sign(s.tip) } I.lever = s.v; I.whistle = s.blow || K('Space') ? 1 : 0; if (s.sand) { I.sand = 1; s.sand = 0 } const n = Math.round(s.v * 5); if (n !== s.n) { s.n = n; o.notch && o.notch(n / 5) } return I;
    },
  };
}
export { buzz };
