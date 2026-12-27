// On-device control. Draw a rune anywhere with a finger or the mouse; a quick tap raises the ward. Keys cast plain runes.
// Wave mode (optional, phones): hold a thumb on the glass and move the phone itself like a wand.
// Lines are given in "hands": y runs from -1 at the bottom to 1 at the top, x uses the same unit.
import { askMotion, createRacketSensor } from './motion.js?v=1';
const now = () => performance.now();
export const RUNE_KEYS = ['fire', 'water', 'ice', 'bolt', 'stone', 'vine'];
// where the phone points, as a flat position: turn = left and right, lift = up and down
export function aimOf(sensor) { const q = sensor.q, x = 2 * (q.x * q.y - q.w * q.z), y = 1 - 2 * (q.x * q.x + q.z * q.z), z = 2 * (q.y * q.z + q.w * q.x); return [Math.atan2(x, -z), Math.asin(Math.max(-1, Math.min(1, y)))] }
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function createInput(el, act) {      // act: down(i,x,y) move(i,x,y) up(i) ward(i) super(i) key(i,el) two() playing()
  let id = null, t0 = 0, sx = 0, sy = 0, far = 0, wave = false, sensor = null, a0 = null, tm = null; const pt = (x, y) => [(x / innerWidth * 2 - 1) * innerWidth / innerHeight, 1 - y / innerHeight * 2];
  const waving = () => wave && sensor && sensor.have;
  el.addEventListener('pointerdown', e => { if (e.button > 0 || id != null) return; id = e.pointerId; try { el.setPointerCapture(id) } catch (x) { } t0 = now(); sx = e.clientX; sy = e.clientY; far = 0; if (waving()) { a0 = aimOf(sensor); act.down(0, 0, 0); clearInterval(tm); tm = setInterval(() => { const a = aimOf(sensor), x = wrap(a[0] - a0[0]) / .42, y = (a[1] - a0[1]) / .42; far = Math.max(far, Math.hypot(x, y)); act.move(0, x, y) }, 16) } else act.down(0, ...pt(e.clientX, e.clientY)) });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id || waving()) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const c of l.length ? l : [e]) act.move(0, ...pt(c.clientX, c.clientY)); far = Math.max(far, Math.hypot(e.clientX - sx, e.clientY - sy) / innerHeight * 2) });
  const up = e => { if (e.pointerId !== id) return; id = null; clearInterval(tm); const tap = far < .09 && now() - t0 < 320; act.up(0, tap || e.type === 'pointercancel'); if (tap && e.type === 'pointerup') act.ward(0) };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault());
  const A = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5 }, B = { KeyU: 0, KeyI: 1, KeyO: 2, KeyJ: 3, KeyK: 4, KeyL: 5 };
  addEventListener('keydown', e => {
    if (e.repeat || /INPUT/.test((e.target || {}).tagName) || !act.playing()) return; const c = e.code, two = act.two(), n = /^(Digit|Numpad)[1-6]$/.test(c) ? +c.slice(-1) - 1 : -1;
    if (two) { if (c in A) act.key(0, RUNE_KEYS[A[c]]); else if (c in B) act.key(1, RUNE_KEYS[B[c]]); else if (c === 'KeyF') act.ward(0); else if (c === 'KeyR') act.super(0); else if (c === 'Enter' || c === 'KeyH') act.ward(1); else if (c === 'KeyP') act.super(1); else return }
    else if (n >= 0) act.key(0, RUNE_KEYS[n]); else if (c in A) act.key(0, RUNE_KEYS[A[c]]); else if (c === 'Space') act.ward(0); else if (c === 'Enter') act.super(0); else return; e.preventDefault();
  });
  return { get wave() { return wave }, async setWave(v) { if (v && !(await askMotion())) return false; wave = v; if (v && !sensor) sensor = createRacketSensor(); return true }, clear() { id = null; clearInterval(tm) } };
}
