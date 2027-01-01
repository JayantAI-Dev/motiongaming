// The flight of a bullet: gravity, air, wind, going through thin things and glancing off hard ones. No picture in here, so that it can be tested.
import { BULLET as B, STUFF, BOUNCES } from './config/ballistics.js?v=4';
const hyp = Math.hypot, D2 = Math.PI / 180;
// one piece of flight, with the pull of the middle of the piece, so that the size of the pieces hardly matters. Gives [way, new speed]
export function move(V, w, h, c = B) {
  const A = (x, y, z) => { const v = hyp(x, y, z), k = -c.drag * v; return [x * k + c.wind * w, y * k - c.g, z * k] }, a = A(...V), m = A(V[0] + a[0] * h / 2, V[1] + a[1] * h / 2, V[2] + a[2] * h / 2); return [[V[0] * h + a[0] * h * h / 2, V[1] * h + a[1] * h * h / 2, V[2] * h + a[2] * h * h / 2], [V[0] + m[0] * h, V[1] + m[1] * h, V[2] + m[2] * h]]
}
// how far up the barrel looks over the line of sight, so that the two meet at the zero
const Z = new Map(); export function rise(c = B) { const k = c.v0 + '|' + c.zero + '|' + c.drag + '|' + c.g; if (Z.has(k)) return Z.get(k); let V = [0, 0, -c.v0], y = 0, z = 0; while (-z < c.zero) { const [s, n] = move(V, 0, B.step, c); if (-z - s[2] > c.zero) { const u = (c.zero + z) / -s[2]; y += s[1] * u; break } y += s[1]; z += s[2]; V = n } const r = Math.atan2(-y, c.zero); Z.set(k, r); return r }
// d: the way the eye looks
export function fire(p, d, w, more = {}, c = B) { const a = rise(c), l = hyp(d[0], d[2]) || 1e-6, C = Math.cos(a), S = Math.sin(a), u = [d[0] * C - d[0] / l * d[1] * S, d[1] * C + l * S, d[2] * C - d[2] / l * d[1] * S]; return { p: p.slice(), d: d.slice(), u, V: u.map(x => x * c.v0), v: c.v0, w, t: 0, l: 0, skips: 0, c, ...more } }
// see(p, u, L): the first thing on this piece of the way, [distance, hit] or null. ray(o, d, max): solid things only. meet(b, hit): it hit something. max: how far it flies
export function fly(b, dt, { see, ray, meet, pass, max }) {
  for (let left = dt; left > 1e-7 && !b.end;) {
    const h = Math.min(left, b.c.step || B.step); left -= h; b.t += h; let [s, V] = move(b.V, b.w, h, b.c), L = hyp(...s), u = s.map(x => x / L), first = true; b.V = V; b.v = hyp(...V);
    while (L > 1e-6 && !b.end) {
      const r = see(b.p, u, L), go = r ? r[0] : L; for (let k = 0; k < 3; k++) b.p[k] += u[k] * go; b.l += go; b.u = u; L -= go; if (!r) break; const q = r[1], o = q.k === 'wall' ? through(b, q, u, ray) : null;
      if (!o) { b.end = 1; b.hit = q; meet(b, q); break } pass && pass(b, q, o); b.v *= o.keep; if (o.skip) { u = o.u; b.V = u.map(x => x * b.v); for (let k = 0; k < 3; k++) b.p[k] += q.n[k] * .01; L *= o.keep } else { b.V = b.V.map(x => x * o.keep); const g = o.thick + .004; for (let k = 0; k < 3; k++) b.p[k] += u[k] * g; b.l += g; L = Math.max(0, L - g) * o.keep } if (!first && b.v < B.min) b.end = 1; first = false
    }
    if (!b.end && (b.l > max || b.v < B.min)) { b.end = 1; b.far = 1; meet(b, null) }
  }
}
// does it go on after this wall? { skip, u, keep } glancing off, { thick, keep } through it, or null
export function through(b, q, u, ray) {
  const S = STUFF[q.m]; if (!S) return null; const c = -(u[0] * q.n[0] + u[1] * q.n[1] + u[2] * q.n[2]), a = Math.asin(Math.max(0, Math.min(1, c))) / D2, f = b.v / b.c.v0, ap = b.c.pierce || 1;
  if (S.skip && a < S.skip && c > 0 && b.skips < BOUNCES) { b.skips++; const o = [0, 1, 2].map(k => u[k] + q.n[k] * c * 1.7), l = hyp(...o); return { skip: 1, u: o.map(x => x / l), keep: 1 - S.lose } }
  const deep = S.deep * f * f * ap; if (deep < .003) return null; const e = deep + .02, r = ray([b.p[0] + u[0] * e, b.p[1] + u[1] * e, b.p[2] + u[2] * e], u.map(x => -x), e); if (!r) return null; const T = e - r[0]; if (T > deep || T < 0) return null; return { thick: T, keep: 1 - (1 - S.keep) * T / deep }
}
// the way without meeting anybody: where does it come to the distance d? Gives [how far off to x, y, z, time]
export function off(d, dist, w, c = B) { const b = fire([0, 0, 0], d, w, {}, c); let t = 0; for (let i = 0; i < 2000; i++) { const h = 1 / 120, [s, V] = move(b.V, w, h, c), a = b.p[0] * d[0] + b.p[1] * d[1] + b.p[2] * d[2], n = s[0] * d[0] + s[1] * d[1] + s[2] * d[2]; if (a + n >= dist) { const k = (dist - a) / n; return [0, 1, 2].map(j => b.p[j] + s[j] * k - d[j] * dist).concat(t + h * k) } for (let j = 0; j < 3; j++) b.p[j] += s[j]; b.V = V; t += h } return [0, 0, 0, t] }
// where to aim to hit p, which moves with v
export function lead(eye, p, w, v = [0, 0, 0], c = B) { let q = p.slice(); for (let i = 0; i < 3; i++) { const e = [q[0] - eye[0], q[1] - eye[1], q[2] - eye[2]], l = hyp(...e), o = off(e.map(x => x / l), hyp(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), w, c); q = [0, 1, 2].map(k => p[k] + v[k] * o[3] - o[k]) } return q }
// where the bullet would land now: walls and ground only
export function spot(eye, d, w, ray, max, c = B) { const b = fire(eye, d, w, {}, c), P = b.p; let l = 0, V = b.V; while (l < max) { const [s, n] = move(V, w, 1 / 60, c), L = hyp(...s), u = s.map(x => x / L), r = ray(P, u, L), g = r ? r[0] : L; for (let k = 0; k < 3; k++) P[k] += u[k] * g; l += g; V = n; if (r) return P } return null }
