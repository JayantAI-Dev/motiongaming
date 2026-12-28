// Fingers, tilt, mouse and keys on the device that shows the museum.
import { askMotion, leanSensor, buzz } from './motion.js?v=3';
const cl = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
export function createInput(o) {   // o: { live(), mode(), stick, knob, bRun, bAct, bCoin, bGulal, gl, act(), toss(x,y) , aim(on), gulal() }
  const s = { tilt: false, lx: 0, ly: 0, keys: {}, drag: null, x: 0, y: 0, run: false, mouse: null }; let sen = null;
  // the left thumb: wherever it lands is the middle of the stick
  o.stick.addEventListener('pointerdown', e => { if (!o.live()) return; e.preventDefault(); s.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, r: 58 }; s.x = s.y = 0; o.knob.style.left = e.clientX + 'px'; o.knob.style.top = e.clientY + 'px'; o.knob.classList.add('on'); try { o.stick.setPointerCapture(e.pointerId) } catch (x) { } });
  addEventListener('pointermove', e => { const d = s.drag; if (d && d.id === e.pointerId) { let x = (e.clientX - d.x0) / d.r, y = (e.clientY - d.y0) / d.r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } s.x = x; s.y = y; o.knob.firstElementChild.style.transform = `translate(${x * 42}px,${y * 42}px)` } if (e.pointerType === 'mouse') s.mouse = [e.clientX, e.clientY] });
  const up = e => { if (s.drag && s.drag.id === e.pointerId) { s.drag = null; s.x = s.y = 0; o.knob.classList.remove('on'); o.knob.firstElementChild.style.transform = '' } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); if (!o.live()) return; try { el.setPointerCapture(e.pointerId) } catch (x) { } el.classList.add('dn'); on() }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { if (!el.classList.contains('dn')) return; el.classList.remove('dn'); off && off() }) };
  hold(o.bRun, () => { s.run = true }, () => { s.run = false }); hold(o.bAct, () => o.act()); hold(o.bCoin, () => o.aim(true), () => o.aim(false)); hold(o.bGulal, () => o.gulal());
  o.gl.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && o.live() && e.button === 0) { s.mouse = [e.clientX, e.clientY]; s.hold = true } });
  addEventListener('pointerup', e => { if (s.hold && e.pointerType === 'mouse' && e.button === 0) { s.hold = false; if (o.live()) o.toss(e.clientX, e.clientY) } });
  addEventListener('contextmenu', e => { if (o.live()) e.preventDefault() }); const own = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; const c = e.code; if (own.includes(c)) e.preventDefault(); if (e.repeat) return; s.keys[c] = 1; if (c === 'Space' || c === 'KeyE' || c === 'Enter') o.act(); if (c === 'KeyQ' || c === 'KeyC') o.aim(true); if (c === 'KeyG') o.gulal() });
  addEventListener('keyup', e => { if (s.keys[e.code] && (e.code === 'KeyQ' || e.code === 'KeyC')) o.aim(false); delete s.keys[e.code] }); addEventListener('blur', () => { s.keys = {}; s.drag = null; s.x = s.y = 0; s.run = s.hold = false });
  const K = (...a) => a.some(c => s.keys[c]) ? 1 : 0;
  return {
    s, get tilt() { return s.tilt }, clear() { s.hold = false; s.keys = {}; s.drag = null; s.x = s.y = 0; s.run = false; o.knob.classList.remove('on'); if (sen) sen.zero() }, zero() { sen && sen.zero() },
    async setTilt(v) { if (v && !(await askMotion())) return false; s.tilt = v; if (sen) { sen.stop(); sen = null } s.lx = s.ly = 0; if (v) sen = leanSensor((x, y) => { s.lx = x; s.ly = y }); return true },
    // walking wish, screen-aligned: x right, z down the screen
    read(I) {
      let x = K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'), z = K('KeyS', 'ArrowDown') - K('KeyW', 'ArrowUp'); I.run = !!K('ShiftLeft', 'ShiftRight') || s.run; if (!x && !z && s.drag) { x = s.x; z = s.y } if (!x && !z && s.tilt) { const f = v => Math.sign(v) * cl((Math.abs(v) - 4) / 15, 0, 1); x = f(s.lx); z = f(s.ly) } const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l } I.x = x; I.z = z; I.bal = x; return I;
    },
    // turning the dial or tipping the pouch with keys or by leaning
    twist() { const x = K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); if (x) return x * (K('ShiftLeft', 'ShiftRight') ? .3 : 1); if (s.tilt) return Math.sign(s.lx) * cl((Math.abs(s.lx) - 4) / 22, 0, 1) ** 1.3; return 0 },
    back() { return K('KeyS', 'ArrowDown', 'Escape') },
  };
}
export { buzz };
