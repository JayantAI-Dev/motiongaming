// On-device control. Every finger is its own glove: tap, swipe or hold. Mouse and keys do the same things, and on a phone
// you can lean to slip.
import { askMotion } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now(), D = Math.PI / 180;
export function phoneTilt(e, ang = 0) {   // how far the phone leans (right side down = +) and tips (more upright = +), however it is held
  const b = (e.beta || 0) * D, g = (e.gamma || 0) * D, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g); const r = ang === 90 ? -y : ang === 270 || ang === -90 ? y : ang === 180 ? -x : x, u = ang === 90 ? x : ang === 270 || ang === -90 ? -x : ang === 180 ? -y : y; return { lean: Math.asin(cl(-r, -1, 1)) / D, tip: Math.atan2(u, z) / D };
}
export const screenAngle = () => (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;

// G: {live(), act: {punch(type, hand, speed), slip(dir, hold), duck(hold), release(kind), block(on)}}
export function createInput(el, G) {
  const A = G.act, F = new Map(), keys = {}; let tilt = false, t0 = null, lean = 0, dip = 0; const HOLD = 150;
  el.addEventListener('pointerdown', e => { if (G.onDown) G.onDown(); if (!G.live()) return; const f = { x: e.clientX, y: e.clientY, t: now(), q: e.clientX < innerWidth / 2 ? 1 : -1, did: '' }; f.tm = setTimeout(() => { if (!f.did && F.has(e.pointerId)) { f.did = 'block'; A.block(true) } }, HOLD); F.set(e.pointerId, f); try { el.setPointerCapture(e.pointerId) } catch (x) { } });
  el.addEventListener('pointermove', e => {
    const f = F.get(e.pointerId); if (!f || (f.did && f.did !== 'block')) return; const S = Math.min(innerWidth, innerHeight), dx = e.clientX - f.x, dy = e.clientY - f.y, l = Math.hypot(dx, dy); if (l < S * .062 || !G.live()) return; const dt = Math.max(16, now() - f.t), sp = cl(l / S / dt * 1000 / 2.4, .3, 1); if (f.did === 'block' && ![...F.values()].some(o => o !== f && o.did === 'block')) A.block(false); clearTimeout(f.tm);
    // it goes the moment the finger has clearly moved, not when it is lifted
    if (Math.abs(dy) > Math.abs(dx) * 1.05) { if (dy < 0) { f.did = 'p'; A.punch('upper', f.q, sp) } else { f.did = 'duck'; A.duck(true) } } else if (Math.sign(dx) === f.q) { f.did = 'p'; A.punch('hook', f.q, sp) } else { f.did = 'slip'; A.slip(Math.sign(dx), true) }
  });
  const up = e => { const f = F.get(e.pointerId); if (!f) return; F.delete(e.pointerId); clearTimeout(f.tm); if (f.did === 'block') { if (![...F.values()].some(o => o.did === 'block')) A.block(false) } else if (f.did === 'slip' || f.did === 'duck') A.release(f.did); else if (!f.did && G.live()) A.punch(f.q > 0 ? 'jab' : 'cross', f.q, .7) }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { const f = F.get(e.pointerId); if (f) { f.did = f.did || 'x'; up(e) } });
  el.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault());
  const K = { KeyA: ['jab', 1], KeyD: ['cross', -1], KeyJ: ['jab', 1], KeyL: ['cross', -1], KeyQ: ['hook', 1], KeyE: ['hook', -1], KeyZ: ['upper', 1], KeyC: ['upper', -1] };
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey || !G.live()) { if (/^Arrow|Space/.test(e.code) && G.live()) e.preventDefault(); return } keys[e.code] = 1; if (/^Arrow|Space/.test(e.code)) e.preventDefault(); const k = K[e.code]; if (k) A.punch(k[0], k[1], .75); else if (e.code === 'ArrowLeft') A.slip(-1, true); else if (e.code === 'ArrowRight') A.slip(1, true); else if (e.code === 'ArrowDown' || e.code === 'KeyS') A.duck(true); else if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyW') A.block(true) });
  addEventListener('keyup', e => { if (!keys[e.code]) return; keys[e.code] = 0; if (/ArrowLeft|ArrowRight/.test(e.code)) A.release('slip'); else if (/ArrowDown|KeyS/.test(e.code)) A.release('duck'); else if (/ArrowUp|Space|KeyW/.test(e.code) && !(keys.ArrowUp || keys.Space || keys.KeyW)) A.block(false) });
  addEventListener('deviceorientation', e => { if (!tilt || e.gamma == null) return; const a = phoneTilt(e, screenAngle()); if (t0 == null) t0 = a.tip; const d = a.tip - t0; t0 += cl(d, -20, 20) * .01; if (!G.live()) return; const L = Math.abs(a.lean) > 15 ? Math.sign(a.lean) : Math.abs(a.lean) < 9 ? 0 : lean; if (L !== lean) { if (L) A.slip(L, true); else A.release('slip'); lean = L } const u = d < -17 ? 1 : d > -9 ? 0 : dip; if (u !== dip) { if (u) A.duck(true); else A.release('duck'); dip = u } });
  return { get tilt() { return tilt }, async setTilt(v) { if (v && !(await askMotion())) return false; tilt = v; t0 = null; lean = dip = 0; return true }, recentre() { t0 = null }, clear() { for (const f of F.values()) clearTimeout(f.tm); F.clear(); for (const k in keys) keys[k] = 0 } };
}
