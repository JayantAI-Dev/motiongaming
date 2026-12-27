// Fingers, keys and tilt on the device that shows the forest.
import { askMotion, stickSensor } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), $ = id => document.getElementById(id);
export function createInput(el, o) {   // o.live(): is the helicopter ours right now
  const s = { keys: {}, low: 0, drop: 0, tilt: null, drag: null }, btn = new Map(), knob = $('stk');
  const at = e => { const d = s.drag, r = d.r; let x = (e.clientX - d.x) / r, y = (e.clientY - d.y) / r; const l = Math.hypot(x, y); if (l > 1) { d.x += (x - x / l) * r * .5; d.y += (y - y / l) * r * .5; x /= l; y /= l } d.vx = x; d.vy = y; knob.style.left = d.x + 'px'; knob.style.top = d.y + 'px'; knob.firstElementChild.style.transform = `translate(${x * r * .62}px,${y * r * .62}px)` };
  el.addEventListener('pointerdown', e => { if (!o.live() || e.pointerType === 'mouse' || s.tilt || s.drag || e.clientX > innerWidth * .6) return; e.preventDefault(); const r = Math.min(74, innerWidth * .17); s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, r, vx: 0, vy: 0 }; knob.classList.add('on'); at(e) });
  addEventListener('pointermove', e => { if (s.drag && s.drag.id === e.pointerId) at(e) });
  const up = e => { if (s.drag && s.drag.id === e.pointerId) { s.drag = null; knob.classList.remove('on'); knob.style.left = knob.style.top = ''; knob.firstElementChild.style.transform = '' } const b = btn.get(e.pointerId); if (b) { btn.delete(e.pointerId); b.classList.remove('dn'); s[b.dataset.b] = 0 } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
  for (const b of document.querySelectorAll('#tb [data-b]')) { b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.releasePointerCapture(e.pointerId) } catch (x) { } if (!o.live()) return; btn.set(e.pointerId, b); b.classList.add('dn'); s[b.dataset.b] = 1 }) }
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !o.live()) return; if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code.startsWith('Shift')) e.preventDefault(); s.keys[e.code] = 1 }); addEventListener('keyup', e => { delete s.keys[e.code] });
  const clear = () => { s.keys = {}; s.low = s.drop = 0; if (s.drag) { s.drag = null; knob.classList.remove('on') } btn.forEach(b => b.classList.remove('dn')); btn.clear() }; addEventListener('blur', clear);
  return {
    s, clear, get tilt() { return !!s.tilt }, async setTilt(v) { if (!v) { if (s.tilt) s.tilt.stop(); s.tilt = null; return true } const ok = await askMotion(); if (s.tilt) return true; const t = stickSensor(); await new Promise(r => setTimeout(r, 700)); if (!t.seen) { t.stop(); return false } s.tilt = t; return true }, recenter() { if (s.tilt) s.tilt.recenter() },
    // forward on the stick, or the top of the phone tipped away from you, is forward in the air
    read() { const k = s.keys; let x = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), y = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0); if (!x && !y) { if (s.drag) { x = Math.sign(s.drag.vx) * Math.abs(s.drag.vx) ** 1.3; y = -Math.sign(s.drag.vy) * Math.abs(s.drag.vy) ** 1.2 } else if (s.tilt) { x = s.tilt.x; y = -s.tilt.y } } return { x: cl(x, -1, 1), y: cl(y, -1, 1), low: s.low || k.ShiftLeft || k.ShiftRight || k.KeyX ? 1 : 0, drop: s.drop || k.Space ? 1 : 0 } },
  };
}
