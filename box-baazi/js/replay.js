// Slow motion replays. While a ball is live every body, the ball and the stumps are written down;
// afterwards the same moment is shown again from the side, then from where the ball went.
import * as THREE from 'three';
import { BONES } from './player.js?v=11';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NB = BONES.length, PP = 1 + 3 + NB * 4 + 7, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };
const GAP = 1 / 50, MAX = 700;

export class Replay {
  constructor(M) { this.M = M; this.f = []; this.n = 0; this.t = 0; this.last = -1; this.marks = []; this.on = false; this.speed = 1; this.sts = [...M.st1.parts, ...M.st2.parts]; this.size = 1 + 4 + M.all.length * PP + this.sts.length * 7; this.c = V() }
  clear() { this.n = 0; this.t = 0; this.last = -1; this.marks.length = 0 }
  mark(k, p, x) { this.marks.push({ k, t: this.t, p: p.clone(), x }) }
  find(...k) { return this.marks.find(m => k.includes(m.k)) }
  // write down one moment
  take(dt) {
    const M = this.M; if (M.scn || M.auto && !this.force || !['runup', 'flight', 'play', 'result', 'hold'].includes(M.state)) return; this.t += dt; if (this.t - this.last < GAP || this.n >= MAX) return; this.last = this.t; const a = this.f[this.n] = this.f[this.n] || new Float32Array(this.size); this.n++; let i = 0; a[i++] = this.t; const b = M.ball; a[i++] = b.visible ? 1 : 0; a[i++] = b.position.x; a[i++] = b.position.y; a[i++] = b.position.z;
    for (const p of M.all) { const B = p.B; a[i] = p.bat ? 1 : 0; let k = i + 1; const h = B.hips.position; a[k++] = h.x; a[k++] = h.y; a[k++] = h.z; for (const n of BONES) { const q = B[n].quaternion; a[k++] = q.x; a[k++] = q.y; a[k++] = q.z; a[k++] = q.w } if (p.bat) { const c = p.bat.position, q = p.bat.quaternion; a[k] = c.x; a[k + 1] = c.y; a[k + 2] = c.z; a[k + 3] = q.x; a[k + 4] = q.y; a[k + 5] = q.z; a[k + 6] = q.w } i += PP }
    for (const s of this.sts) { const c = s.position, q = s.quaternion; a[i++] = c.x; a[i++] = c.y; a[i++] = c.z; a[i++] = q.x; a[i++] = q.y; a[i++] = q.z; a[i++] = q.w }
  }
  // put everybody back where they were at time t
  show(t) {
    const M = this.M, F = this.f; let lo = 0, hi = this.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (F[m][0] <= t) lo = m; else hi = m } const a = F[lo], b = F[hi], u = clamp((t - a[0]) / Math.max(1e-4, b[0] - a[0]), 0, 1), L = k => a[k] + (b[k] - a[k]) * u, qs = (q, k) => { const d = a[k] * b[k] + a[k + 1] * b[k + 1] + a[k + 2] * b[k + 2] + a[k + 3] * b[k + 3] < 0 ? -1 : 1; q.set(a[k] + (b[k] * d - a[k]) * u, a[k + 1] + (b[k + 1] * d - a[k + 1]) * u, a[k + 2] + (b[k + 2] * d - a[k + 2]) * u, a[k + 3] + (b[k + 3] * d - a[k + 3]) * u).normalize() };
    const ball = M.ball; ball.visible = !!a[1]; ball.position.set(L(2), L(3), L(4)); let i = 5; for (const p of M.all) { p.B.hips.position.set(L(i + 1), L(i + 2), L(i + 3)); let k = i + 4; for (const n of BONES) { qs(p.B[n].quaternion, k); k += 4 } if (p.bat && a[i]) { p.bat.position.set(L(k), L(k + 1), L(k + 2)); qs(p.bat.quaternion, k + 3) } i += PP } for (const s of this.sts) { s.position.set(L(i), L(i + 1), L(i + 2)); qs(s.quaternion, i + 3); i += 7 }
  }
  at(t, out) { let k = 0; while (k < this.n - 1 && this.f[k][0] < t) k++; const a = this.f[k]; return out.set(a[2], a[3], a[4]) }
  // worth another look: boundaries by the batting player, and every wicket
  wants(r) { const M = this.M; if ((M.auto && !this.force) || this.n < 20 || r.void || r.wide) return false; if (r.out) return !!this.find('hit', 'stumps', 'catch'); return !!((r.six || r.four) && M.hb && this.find('hit')) }
  play(r, done) {
    const M = this.M, hit = this.find('hit'), end = this.find('runout', 'catch') || (r.out ? this.find('stumps') : this.marks.filter(m => m.k === 'net').at(-1)), tEnd = Math.min(this.f[this.n - 1][0], (end ? end.t : this.last - .8) + .55), shots = [], tr = M.trail; M.ring.visible = M.arrow.visible = false; for (const k of ['dotM', 'path', 'bands']) M[k].visible = false; this.on = true; tr.clear(); let from = -1;
    // one shot of the replay: game time a..b shown at a given speed
    const shot = (a, b, sp, cam) => { const d = (b - a) / sp; shots.push({ d, cam: cam(0), on: () => { this.speed = sp; from = a; tr.clear(); if (cam.first) cam.first() }, up: t => { const T = Math.min(b, a + t * sp); this.show(T); for (const m of this.marks) if (m.t > from && m.t <= T) this.again(m); from = T; if (hit && T > hit.t && M.ball.visible) tr.push(M.ball.position, M.cam); shots[M.scn.i].cam = cam(clamp(t / d, 0, 1)) } }) };
    if (r.out === 'runout') { const z = r.end ? -19.1 : 1, k = r.end ? 1 : -1; shot(end.t - 1.0, end.t + .4, .34, u => [[-1.1 + u * .2, 1.5, z - k * 3.6], [-.25, .75, z + k * 2.6], 42]) }
    else if (!hit && end) { const e = end.t, st = r.out === 'stumped'; shot(e - (st ? .8 : .55), Math.min(this.f[this.n - 1][0], e + .6), .24, u => st ? [[lerp(5.9, 5.5, u), 1.3, -.2], [-.1, .85, .5], 42] : [[lerp(2.5, 2.1, u), .85, -1.6], [-.05, .62, .7], 40]) }
    else if (hit) {
      const h = hit.t, s = hit.p; shot(Math.max(this.f[0][0], h - .42), h + .34, .22, u => { const a = lerp(.95, .55, u), d = 3.0; return [[s.x - .1 + Math.sin(a) * d, 1.15, s.z - Math.cos(a) * d], [s.x - .30, .98, s.z - .1], 38] });
      const a = h + .34; if (tEnd - a > .25) { const p = this.at(tEnd - .45, V()), look = V(); let set = false; const l = Math.hypot(p.x, p.z + 9) || 1, cx = p.x + (0 - p.x) / l * 6.2, cz = p.z + (-9 - p.z) / l * 6.2; const chase = u => { // behind the ball all the way to the net
          this.at(lerp(a, tEnd, u), this.c); if (!set) { look.copy(this.c); set = true } look.lerp(this.c, .3); const k = lerp(.2, .78, ss(u)); return [[lerp(s.x, this.c.x, k) + 1.1, clamp(lerp(1.9, this.c.y, .55 * u) + .5, 1.7, 5.2), lerp(s.z + 2.6, this.c.z, k)], [look.x, Math.max(.6, look.y - .5), look.z], 46] };
        const cam = r.six || r.four ? chase : u => { this.at(lerp(a, tEnd, u), this.c); if (!set) { look.copy(this.c); set = true } look.lerp(this.c, .16); return [[cx, 1.75, cz], [look.x, Math.max(.5, look.y), look.z], lerp(46, 40, u)] }; shot(a, tEnd, clamp((tEnd - a) / 2.6, .34, .9), cam) }
    }
    if (!shots.length) { this.on = false; return done() } M.ev('replay', { on: true, r }); M.play(shots, () => { this.on = false; this.speed = 1; tr.clear(); M.ev('replay', { on: false }); done() });
  }
  again(m) { const M = this.M; if (m.k === 'net') { M.W.netHit(m.p); M.bits.burst(m.p, 12, { v: 2.5, c: '#fff6c2', d: .35, s: .05 }) } else if (m.k === 'hit') M.flash(m.p, m.x), M.bits.burst(m.p, 26, { v: 3.5, c: m.x ? ['#ff8a1f', '#ffd34d', '#ff3d3d'] : ['#fff6c2', '#d6ff3d'], s: .06, d: .35 }); else if (m.k === 'stumps' || m.k === 'runout') M.bits.burst(m.p, 22, { v: 3.5, c: ['#ff3d3d', '#ffd34d'], d: .5 }); M.ev('again', { k: m.k }) }
}
