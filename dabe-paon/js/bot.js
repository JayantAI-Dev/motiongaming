// A careful thief: looks at where every guard will be, finds a way through time and space, and walks it. For tests and the picture behind the menu.
import { Heist } from './heist.js?v=2'; import { Dial, Pour } from './hands.js?v=2'; import { wrap, NOISE } from './grid.js?v=2';
const DT = .3, G5 = .5;
export function solve(P, L, lux, T = 420) {
  const h = new Heist(P, L, undefined, lux), g = h.grid, nx = Math.floor(h.W / G5) || Math.floor(P.size[0] / G5), nz = Math.floor(P.size[1] / G5), NT = Math.ceil(T / DT); h.quiet = 1; h.me.x = -50;
  // film the guards with nobody there
  const film = []; for (let k = 0; k < NT; k++) { film.push({ g: h.guards.map(q => ({ ...q })), c: h.cams.map(q => ({ ...q })), l: h.lasers.map(q => ({ a: q.a, b: q.b, ox: q.ox, oz: q.oz, live: q.live })) }); for (let i = 0; i < 6; i++) h.step(DT / 6, { x: 0, z: 0 }) }
  const probe = new Heist(P, L, undefined, lux), px = i => (i % nx + .5) * G5, pz = i => (Math.floor(i / nx) + .5) * G5, cache = new Map(), loudC = {}, loud = i => loudC[i] ?? (loudC[i] = NOISE[g.floor(px(i), pz(i))][0]);
  // the brightest spot within a hand's width, because nobody walks exactly on the line
  const litC = {}, lit = i => litC[i] ?? (litC[i] = Math.max(...[[0, 0], [.28, 0], [-.28, 0], [0, .28], [0, -.28]].map(([a, b]) => g.free(px(i) + a, pz(i) + b) ? probe.light(px(i) + a, pz(i) + b) : 0)));
  const risk = (i, k) => { const key = k * nx * nz + i; let v = cache.get(key); if (v != null) return v; v = 0; const m = probe.me, F = film[k]; if (!F) return 9; m.x = px(i); m.z = pz(i); m.run = false; m.st = null; probe.lamp = probe.base; m.lit = lit(i); for (const q of film[k + 1] ? [...F.g, ...film[k + 1].g] : F.g) { if (q.sleep) { if (Math.hypot(q.x - m.x, q.z - m.z) < loud(i) * .8 + .3) v = 9; continue } const wide = { ...q }; for (const o of [-.16, 0, .16]) { wide.look = q.look + o; v = Math.max(v, probe.eye(wide)); if (!v && Math.hypot(q.x - m.x, q.z - m.z) < 10) for (const [a, b] of [[.24, .24], [-.24, -.24], [.24, -.24], [-.24, .24]]) { m.x = px(i) + a; m.z = pz(i) + b; v = Math.max(v, probe.eye(wide)) } m.x = px(i); m.z = pz(i) } if (Math.hypot(q.x - m.x, q.z - m.z) < Math.max(1.5, loud(i) + .45)) v = 9 } for (const c of F.c) { const dx = m.x - c.x, dz = m.z - c.z; if (Math.hypot(dx, dz) < c.range + .3 && Math.abs(wrap(Math.atan2(dx, dz) - c.a)) < .55 && g.sees(c.x, c.z, 2.6, m.x, m.z, 1)) v = 9 } for (const l of F.l) if (l.live) { const ax = l.a[0] + l.ox, az = l.a[1] + l.oz, bx = l.b[0] - l.a[0], bz = l.b[1] - l.a[1], t = Math.max(0, Math.min(1, ((m.x - ax) * bx + (m.z - az) * bz) / (bx * bx + bz * bz))); if (Math.hypot(m.x - ax - bx * t, m.z - az - bz * t) < .62) v = 9 } cache.set(key, v); return v };
  const clear = (i, a, b) => { for (let n = 1; n < 5; n++) if (!g.free(px(i) + a * n * .1, pz(i) + b * n * .1)) return false; return true };
  const cell = (x, z) => { let b = -1, bd = 1e9; for (let i = 0; i < nx * nz; i++) if (ok(i)) { const d = Math.hypot(px(i) - x, pz(i) - z); if (d < bd) { bd = d; b = i } } return b }; const ok = i => g.free(px(i), pz(i));
  let cur = cell(L.start[0], L.start[1]), k0 = 0; const legs = [], goals = [...L.tasks.map(t => ({ x: t.x, z: t.z, t, w: t.k === 'take' ? .5 : t.k === 'swap' ? 5.5 : 6.5, n: t.k === 'safe' ? t.nums : t.k === 'swap' ? 2 : 1 })), { x: h.exit.x, z: h.exit.z, w: 0, n: 1 }];
  for (const q of goals) {
    if (q.t && q.t.alarm) { legs.push({ q, way: null }); const T1 = cell(q.x, q.z); legs.at(-1).to = [px(T1), pz(T1)]; return { ok: 1, legs, t: k0 * DT, half: 1 } }
    const goal = cell(q.x, q.z); for (let n = 0; n < q.n; n++) {
      const W = Math.ceil(q.w / DT), from = new Map(); let front = [cur], end = null; from.set(k0 * nx * nz + cur, -1); const free = (i, k) => { for (let j = 0; j <= W; j++) if (risk(i, k + j) > 0) return false; return true };
      for (let k = k0; k < NT - W - 2 && front.length && end == null; k++) { const next = new Set(); for (const i of front) { if (i === goal && free(i, k)) { end = k; break } const x = i % nx; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = i + b * nx + a; if (x + a < 0 || x + a >= nx || j < 0 || j >= nx * nz || !ok(j) || !clear(i, a, b)) continue; if (next.has(j) || risk(j, k + 1) > 0) continue; next.add(j); from.set((k + 1) * nx * nz + j, i) } } if (end == null) front = [...next] }
      if (end == null) return { ok: 0, at: (q.t ? q.t.t : 'the way out') + ` #${n + 1} after ${(k0 * DT).toFixed(0)} s` }; const way = []; let i = goal; for (let k = end; k >= k0; k--) { way.push([px(i), pz(i), k * DT]); i = from.get(k * nx * nz + i) } way.reverse(); legs.push({ q, n, way, end: end * DT }); cur = goal; k0 = end + W;
    }
    if (q.t && q.t.vault) { g.fill(24.25 - .5, 6 - 1.3, 24.25 + .5, 6 + 1.3, 0); g.clear() }
  }
  return { ok: 1, legs, t: k0 * DT };
}
// plays a plan step by step: call tick(dt) until it is over
export class Thief {
  constructor(h, plan, hide = 0) { this.hide = hide; this.h = h; this.legs = plan.legs; this.i = 0; this.hand = null; this.half = plan.half; this.in = { x: 0, z: 0 } }
  tick(dt) {
    const h = this.h, m = h.me, I = this.in; I.x = I.z = 0; I.run = false; const L = this.legs[this.i]; if (!L) { if (this.half && (this.hide -= dt) > 0) { this.free(I, 30, 3); return I } if (this.half && !this.ran) { this.ran = 1; this.way = null } this.free(I, h.exit.x, h.exit.z); if (!this.half) I.run = false; return I }
    if (!L.way) { if (h.task !== L.q.t && h.tasks.find(t => t.k === L.q.t.k && t.x === L.q.t.x).done) { this.i++; return I } this.free(I, ...L.to); if (h.act()?.task) h.use(); return I }
    const w = L.way; if (this.on !== L) { this.on = L; this.j = 0 } while (this.j < w.length - 1 && w[this.j][2] < h.t + .12 && Math.hypot(w[this.j][0] - m.x, w[this.j][1] - m.z) < .3) this.j++; const p = w[this.j], d = Math.hypot(p[0] - m.x, p[1] - m.z); if (d > .1) { const s = Math.min(1, d / .28); I.x = (p[0] - m.x) / d * s; I.z = (p[1] - m.z) / d * s }
    if (h.t >= L.end - .1 && d < .5) { const t = L.q.t; if (!t) this.i++; else if (t.done) this.i++; else if (t.k === 'take') { h.use(); this.i++ } else { // hands at work: the plan leaves room for it
      I.x = I.z = 0; h.busy = true; this.w = (this.w || 0) + dt; if (this.w > (t.k === 'swap' ? 5 : 5.5)) { this.w = 0; h.busy = false; this.i++; if (L.n === L.q.n - 1) h.finish(h.task) } } }
    return I;
  }
  free(I, x, z) { const m = this.h.me; if (!this.way || !this.way.length) this.way = this.h.grid.path(m.x, m.z, x, z) || []; while (this.way.length > 1 && Math.hypot(this.way[0][0] - m.x, this.way[0][1] - m.z) < .3) this.way.shift(); const p = this.way[0]; if (!p) return; const d = Math.hypot(p[0] - m.x, p[1] - m.z) || 1; I.x = (p[0] - m.x) / d; I.z = (p[1] - m.z) / d; I.run = true; if (d < .3) this.way.shift() }
}
export function play(P, L, plan, lux, hide) { let top = 0, first = ''; const h = new Heist(P, L, (e, g) => { if (!first && ['huh', 'spotted', 'alarm'].includes(e)) first = e + ' ' + (g && g.who || '') + ' t' + h.t.toFixed(1) + ' me ' + h.me.x.toFixed(1) + ',' + h.me.z.toFixed(1) + (g && g.x ? ' it ' + g.x.toFixed(1) + ',' + g.z.toFixed(1) + ' a' + g.a.toFixed(1) + ' m' + g.m.toFixed(2) : '') }, lux), b = new Thief(h, plan, hide); while (h.t < 500 && h.state === 'go') { h.step(.05, b.tick(.05)); if (!h.finale) top = Math.max(top, h.heat || 0) } return { h, b, state: h.state, t: h.t, spots: h.spots, top, first } }
export { Dial, Pour };
