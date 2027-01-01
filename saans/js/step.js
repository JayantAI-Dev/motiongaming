// Fixed steps for the rules, and a picture drawn in between two of them. The aim is never held back: what the hand moved is added at once.
import { STEP, MOST, JUMP } from './config/step.js?v=5';
const PI2 = Math.PI * 2, MAN = ['x', 'y', 'z', 'yaw', 'lean', 'ring'], CAR = ['x', 'y', 'z', 'dx', 'dz', 'yaw', 'pitch'], SELF = ['scope', 'kick', 'duck', 'trainX', 'train', 'eh', 'breath', 'v'], ONCE = ['fire', 'scope', 'low', 'prone', 'jump', 'use', 'reload', 'duck', 'swap', 'zero', 'toss', 'knife'];
const put = (o, F) => { const a = o._a || (o._a = {}); for (const k of F) a[k] = o[k] }, arr = (o, k) => { const a = o._a || (o._a = {}), v = o[k]; if (!v) { a[k] = null; return } const b = a[k] || (a[k] = []); b.length = v.length; for (let i = 0; i < v.length; i++) b[i] = v[i] };
export class Steps {
  constructor() { this.h = null; this.left = 0; this.dx = 0; this.dy = 0; this.I = {}; this.held = {}; this.undo = []; this.n = 0 }
  snap(h) { put(h, SELF); arr(h, 'eye'); arr(h, 'sway'); arr(h, 'rec'); if (h.p) put(h.p, ['x', 'y', 'z']); for (const m of h.men) put(m, MAN); for (const v of h.vehs || (h.veh ? [h.veh] : [])) put(v, CAR); for (const b of h.bul) if (!b.end) { arr(b, 'p'); put(b, ['l']) } }
  // i: what the hand does now. bot(step): a robot plays instead
  run(h, dt, i, bot) {
    if (this.h !== h) { this.h = h; this.left = STEP; this.dx = this.dy = 0; this.held = {} } this.left += dt; this.dx += i.dx || 0; this.dy += i.dy || 0; for (const k of ONCE) if (i[k]) this.held[k] = i[k]; let n = 0;
    while (this.left >= STEP - 1e-9 && n < MOST) {
      this.left -= STEP; n++; this.snap(h); const I = this.I; if (bot) Object.assign(I, bot(STEP)); else { Object.assign(I, i, this.held); I.dx = this.dx; I.dy = this.dy } this.dx = this.dy = 0; h.frame(STEP, I); this.held = {}; if (h.over && !this.was) { this.was = 1; break }
    } if (!h.over) this.was = 0; if (n === MOST) this.left = Math.min(this.left, STEP); this.n = n; return n
  }
  // put everything where it is between the last two steps, and take it back after the picture
  show() {
    const h = this.h, k = Math.max(0, Math.min(1, this.left / STEP)), U = this.undo; U.length = 0; if (!h) return; const mid = (o, F, ang) => { const a = o._a; if (!a) return; for (const f of F) { const p = a[f], q = o[f]; if (typeof p !== 'number' || typeof q !== 'number' || p === q) continue; let d = q - p; if (f === ang) d -= PI2 * Math.round(d / PI2); U.push(o, f, q); o[f] = q - d * (1 - k) } }, line = (o, f, far) => { const p = o._a?.[f], q = o[f]; if (!p || !q || p.length !== q.length) return; let d = 0; for (let i = 0; i < q.length; i++) d = Math.max(d, Math.abs(q[i] - p[i])); if (!d || d > far) return; for (let i = 0; i < q.length; i++) { U.push(q, i, q[i]); q[i] += (p[i] - q[i]) * (1 - k) } }, near = o => o._a && Math.abs(o.x - o._a.x) + Math.abs(o.y - o._a.y) + Math.abs(o.z - o._a.z) < JUMP;
    mid(h, SELF); line(h, 'eye', JUMP); line(h, 'sway', 9); line(h, 'rec', 9); if (h.p && near(h.p)) mid(h.p, ['x', 'y', 'z']); for (const m of h.men) if (near(m)) mid(m, MAN, 'yaw'); for (const v of h.vehs || (h.veh ? [h.veh] : [])) if (near(v)) mid(v, CAR, 'yaw'); for (const b of h.bul) if (!b.end) { line(b, 'p', 99); mid(b, ['l']) }
    if (!h.over && (this.dx || this.dy)) { const f = h.fr || 1; U.push(h, 'ay', h.ay, h, 'ap', h.ap); h.ay += this.dx * f; h.ap += this.dy * f }
  }
  back() { const U = this.undo; for (let i = U.length - 3; i >= 0; i -= 3) U[i][U[i + 1]] = U[i + 2]; U.length = 0 }
}
