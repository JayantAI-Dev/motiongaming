// Touch, mouse, keys and tilt. Drag sideways to move, pull down to swing back, flick up to throw. A bent flick hooks.
import { askMotion } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now();
export function phoneLean(e) { const D = Math.PI / 180, b = (e.beta || 0) * D, g = (e.gamma || 0) * D, a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * D, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b); return Math.asin(cl(-(x * Math.cos(a) + y * Math.sin(a) * -1), -1, 1)) / D }
// from the path of a flick (x, y, ms, y up) to a throw. S = the short side of the screen
export function readFlick(path, S) {
  if (path.length < 3) return null; const e = path[path.length - 1]; let i0 = 0; for (let i = 0; i < path.length; i++) if (path[i][1] <= path[i0][1]) i0 = i; const p = path.slice(i0), a = p[0], dx = e[0] - a[0], dy = e[1] - a[1], l = Math.hypot(dx, dy), ms = Math.max(16, e[2] - a[2]); if (dy < S * .10 || p.length < 2) return null;
  // direction from the first half of the flick, bend from how far the middle bows out
  let bow = 0; for (const q of p) { const k = ((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l; if (Math.abs(k) > Math.abs(bow)) bow = k } const bend = bow / l, sp = l / S / ms * 1000; return { v: cl(4.9 + sp * .95, 5, 9.8), turn: Math.atan2(dx, dy), hook: Math.abs(bend) < .045 ? 0 : cl((bend - Math.sign(bend) * .045) * 6.2, -.8, .8), sp };
}
export function createInput(el, G) {
  let id = null, path = [], sx = 0, x0 = 0, tilt = false, zero = null, lean = 0; const S = () => Math.min(innerWidth, innerHeight), K = {};
  el.addEventListener('pointerdown', e => { if (id != null || !G.canThrow()) { if (G.onTap) G.onTap(); return } id = e.pointerId; try { el.setPointerCapture(id) } catch (q) { } sx = e.clientX; x0 = G.getX(); path = [[e.clientX, -e.clientY, now()]] });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; if (!G.canThrow()) { id = null; return } for (const q of e.getCoalescedEvents ? e.getCoalescedEvents().concat(e) : [e]) path.push([q.clientX, -q.clientY, q === e ? now() : now() - 1]); const a = path[0], y = -e.clientY, low = Math.min(...path.map(p => p[1])), pull = cl((a[1] - low) / (S() * .30), 0, 1), rise = y - low;
    if (pull < .12 && rise < S() * .05) { G.setX(x0 + (e.clientX - sx) / S() * 1.5) } if (rise < S() * .06) G.setPull(cl((a[1] - y) / (S() * .30), 0, 1)); while (path.length > 90) path.splice(1, 1);
  });
  const up = e => { if (e.pointerId !== id) return; id = null; path.push([e.clientX, -e.clientY, now()]); if (!G.canThrow()) return; const t = now(); let q = path.filter(p => t - p[2] < 700); const f = readFlick(q, S()); if (f) G.throwFlick(f); else { G.setPull(0) } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { id = null; G.setPull(0) }); el.addEventListener('contextmenu', e => e.preventDefault());
  const code = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'a', KeyD: 'e', Space: 's', Enter: 's' }; let pw = 0, dirP = 1, holding = false;
  addEventListener('keydown', e => { const k = code[e.code]; if (!k || /INPUT/.test(document.activeElement.tagName)) return; if (G.canThrow() || k !== 's') { if (G.playing()) e.preventDefault() } if (!e.repeat && k === 's' && G.playing()) { if (G.canThrow()) { holding = true; pw = 0; dirP = 1 } else if (G.onTap) G.onTap() } K[k] = true });
  addEventListener('keyup', e => { const k = code[e.code]; if (!k) return; K[k] = false; if (k === 's' && holding) { holding = false; G.keyPower(null); if (G.canThrow()) G.throwKeys(pw) } });
  addEventListener('deviceorientation', e => { if (!tilt || e.beta == null) return; const l = phoneLean(e); if (zero == null) zero = l; lean += (l - zero - lean) * .3 });
  return {
    async setTilt(v) { if (v && !(await askMotion())) return false; tilt = v; zero = null; lean = 0; return true }, get tilt() { return tilt }, recentre() { zero = null; lean = 0 }, get lean() { return tilt ? cl(lean / 24, -1, 1) : 0 }, set lean(v) { lean = v * 24 },
    update(dt) { if (!G.canThrow()) { holding = false; return } if (K.l || K.r) G.setX(G.getX() + ((K.r ? 1 : 0) - (K.l ? 1 : 0)) * dt * .55); if (K.u || K.d) G.setAim(((K.u ? 1 : 0) - (K.d ? 1 : 0)) * dt); if (K.a || K.e) G.setHook(((K.a ? 1 : 0) - (K.e ? 1 : 0)) * dt); if (holding) { pw += dirP * dt * 1.05; if (pw > 1) { pw = 1; dirP = -1 } if (pw < 0) { pw = 0; dirP = 1 } G.keyPower(pw); G.setPull(Math.min(1, pw * 1.6 + .2)) } if (tilt && id == null) G.setX(lean / 24 * .40) },
  };
}
