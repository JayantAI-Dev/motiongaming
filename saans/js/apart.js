// Nobody stands inside somebody else: the player, people and cars push each other out. Only numbers, no picture.
import { pushLoose } from './loose.js?v=5';
import { ROOM, HULL, BLOCK, FEET } from './config/crowd.js?v=5';
const hyp = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));
// out of a car. r: [x, z]. Gives the side one was pushed to, or null. to: where he wants to go, v: how far he may slide along the side to get round it
export function outOf(V, r, R, y0, y1, to, v = 0) {
  const H = HULL[V.k]; if (!H || y1 <= V.y + .2 || y0 >= V.y + H[2]) return null; const cx = V.x + V.dx * H[3], cz = V.z + V.dz * H[3], x = r[0] - cx, z = r[1] - cz, L = H[1] + R, W = H[0] + R; let f = x * V.dx + z * V.dz, s = x * V.dz - z * V.dx; if (Math.abs(f) >= L || Math.abs(s) >= W) return null;
  const end = L - Math.abs(f) < W - Math.abs(s); if (end) { f = Math.sign(f || 1) * L; if (v && to) { const q = (to[0] - cx) * V.dz - (to[1] - cz) * V.dx; s += (Math.abs(q) < W ? Math.sign(s || 1) : Math.sign(q)) * v } } else { s = Math.sign(s || 1) * W; if (v && to) { const q = (to[0] - cx) * V.dx + (to[1] - cz) * V.dz, across = (to[0] - cx) * V.dz - (to[1] - cz) * V.dx, same = across * s > 0; f += (same ? Math.sign(q - f) * Math.min(1, Math.abs(q - f)) : Math.sign(f || q || 1)) * v } }
  r[0] = cx + V.dx * f + V.dz * s; r[1] = cz + V.dz * f - V.dx * s; return end ? 'end' : 'side'
}
// does a car stand between a and b? An end that lies in the car itself does not count
export function between(h, a, b) {
  for (const C of h.vehs) { if (Math.min(hyp(C.x - a[0], C.z - a[2]), hyp(C.x - b[0], C.z - b[2])) > hyp(a[0] - b[0], a[2] - b[2]) + 5) continue;
    const q = p => { const x = p[0] - C.x, z = p[2] - C.z; return [x * C.dx + z * C.dz, p[1] - C.y, x * C.dz - z * C.dx] }, A = q(a), B = q(b);
    for (const [f0, f1, H, W] of BLOCK[C.k] || []) { let t0 = 0, t1 = 1; const lo = [f0, .25, -W], hi = [f1, H, W]; for (let i = 0; i < 3 && t0 < t1; i++) { const d = B[i] - A[i]; if (Math.abs(d) < 1e-6) { if (A[i] < lo[i] || A[i] > hi[i]) t1 = -1; continue } const u = (lo[i] - A[i]) / d, v = (hi[i] - A[i]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)) } if (t0 < t1 && t0 > 0 && t1 < 1) return true } }
  return false
}
const free = (V, x, z, y) => !V.push(x, z, .24, y + .6, y + 1.5)[2];
// the feet on the ground: out of walls, up no more than a step, never over an edge. m.g: the floor he stands on, m.y follows softly
export function feet(V, m, dt) {
  if (m.g == null || Math.abs(m.g - m.y) > 1.2) { m.g = V.floor(m.x, m.z, m.y, FEET.step); m.sx = m.x; m.sz = m.z } const g = m.g, [x, z] = pushLoose(V, V.push(m.x, m.z, FEET.wall, g + FEET.step, g + 1.65), FEET.wall, g + .3, g + 1.5), f = V.floor(x, z, g, FEET.step);
  const ox = m.sx ?? x, oz = m.sz ?? z; if (g - f > FEET.step + .05 && m.sx != null) { m.x = m.sx; m.z = m.sz } else { m.x = m.sx = x; m.z = m.sz = z; m.g = f } m.y += (m.g - m.y) * Math.min(1, dt * FEET.ease);
  // the legs go as fast as he really moves
  const s = hyp(m.x - ox, m.z - oz) / dt; m.rv = (m.rv || 0) + (Math.min(s, 7) - (m.rv || 0)) * Math.min(1, dt * 12); if (m.v > 0) m.v = m.rv < .12 ? 0 : Math.min(m.v, m.rv * 1.15)
}
// h: the game. Once every step, after everybody has walked
export function apart(h, dt) {
  const V = h.V, p = h.p, A = h.men.filter(m => m.st !== 'down' && !m.hid1), put = (m, x, z) => { if (m.still || !free(V, x, z, m.y)) return false; m.x = x; m.z = z; return true };
  // out of the way of a car that comes
  for (const C of h.vehs) if (C.v > .6) for (const m of A) { if (m.still) continue; const x = m.x - C.x, z = m.z - C.z, f = x * C.dx + z * C.dz, s = x * C.dz - z * C.dx, H = HULL[C.k]; if (f < 0 || f > H[1] + 7 || Math.abs(s) > H[0] + .55 || Math.abs(m.y - C.y) > 2) continue; const k = (Math.sign(s) || 1) * 2.4 * dt; if (put(m, m.x + C.dz * k, m.z - C.dx * k) || put(m, m.x - C.dz * k, m.z + C.dx * k)) { m.v = Math.max(m.v || 0, 1.6); m.mdx = C.dz * Math.sign(k); m.mdz = -C.dx * Math.sign(k) } }
  for (const m of A) { if (m.still) continue; for (const C of h.vehs) if (Math.abs(C.x - m.x) < 6 && Math.abs(C.z - m.z) < 6) { const r = [m.x, m.z]; if (outOf(C, r, ROOM.man, m.y, m.y + 1.7, m.path?.at(-1), (m.v || 0) * dt)) put(m, ...r) } }
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], x = b.x - a.x, z = b.z - a.z; if (x > ROOM.gap || x < -ROOM.gap || z > ROOM.gap || z < -ROOM.gap || Math.abs(a.y - b.y) > 1.2) continue; const d = hyp(x, z); if (d >= ROOM.gap) continue; const ux = d > .01 ? x / d : Math.cos(a.id), uz = d > .01 ? z / d : Math.sin(a.id), k = Math.min(ROOM.gap - d, dt * 2.4) / 2; put(a, a.x - ux * k, a.z - uz * k); put(b, b.x + ux * k, b.z + uz * k);
    // whoever walks goes round the other, on the side that is free; the one who stands makes room when there is none
    const q = dt * 1.5, m = (b.v || 0) > (a.v || 0) ? b : a, o = m === a ? b : a; m.rd = m.rd || 1; if (!put(m, m.x + uz * q * m.rd, m.z - ux * q * m.rd) || !free(V, m.x + uz * .2 * m.rd, m.z - ux * .2 * m.rd, m.y)) { m.rd = -m.rd; put(o, o.x + uz * q * m.rd, o.z - ux * q * m.rd) } }
  for (const m of A) if (!m.still && !m.duel) feet(V, m, dt);
  if (h.climb || h.vault) return;
  for (const m of A) { const x = m.x - p.x, z = m.z - p.z; if (Math.abs(x) > ROOM.arm || Math.abs(z) > ROOM.arm || Math.abs(m.y - p.y) > 1.3) continue; const d = hyp(x, z), calm = m.folk || m.mode === 'calm' ? .7 : ROOM.arm; if (d >= calm) continue; const ux = d > .01 ? x / d : 1, uz = d > .01 ? z / d : 0, k = calm - d, hard = .62 - d; if (!put(m, m.x + ux * Math.min(k, dt * 3.4), m.z + uz * Math.min(k, dt * 3.4)) || hard > 0) { const q = Math.min(Math.max(hard, 0), dt * 7); if (q > 0 && free(V, p.x - ux * q, p.z - uz * q, p.y)) { p.x -= ux * q; p.z -= uz * q } } }
  for (const C of h.vehs) { const r = [p.x, p.z]; if (!outOf(C, r, ROOM.you, p.y, p.y + 1.6)) continue; const d = hyp(r[0] - p.x, r[1] - p.z), k = Math.min(1, .25 / d), x = p.x + (r[0] - p.x) * k, z = p.z + (r[1] - p.z) * k; if (!V.push(x, z, .2, p.y + .6, p.y + 1.4)[2]) { p.x = x; p.z = z } }
}
// is somebody in the way of a car? then how much room is left, in metres
export function ahead(h, V) { const H = HULL[V.k], see = (x, z, y) => { const X = x - V.x, Z = z - V.z, f = (X * V.dx + Z * V.dz) - H[1] - H[3], s = X * V.dz - Z * V.dx; return Math.abs(y - V.y) < 2.5 && f > -1 && Math.abs(s) < H[0] + .5 ? Math.max(0, f) : 99 }; let d = see(h.p.x, h.p.z, h.p.y); for (const m of h.men) if (m.st !== 'down' && !m.hid1 && !m.still) { const q = see(m.x, m.z, m.y); if (q < .8) d = Math.min(d, q) } return d }
// a place behind the car for the i-th man who climbs out
export function door(h, V, i) { const H = HULL[V.k], s = (i % 2 ? 1 : -1) * .55, f = -(H[1] - H[3] + .6 + Math.floor(i / 2) * .9), x = V.x + V.dx * f + V.dz * s, z = V.z + V.dz * f - V.dx * s, side = [V.x + V.dx * (1 - i) + V.dz * (H[0] + .7), V.z + V.dz * (1 - i) - V.dx * (H[0] + .7)]; return h.V.ok(x, z) ? [x, z] : h.V.ok(...side) ? side : h.V.near(x, z, 6) }
// a step back from somebody who stands too near, still looking at him
export function stepBack(h, m, dt) { const x = m.x - h.p.x, z = m.z - h.p.z, d = hyp(x, z) || 1; for (const a of [0, .8, -.8, 1.5, -1.5]) { const c = Math.cos(a), s = Math.sin(a), ux = (x * c - z * s) / d, uz = (x * s + z * c) / d, q = ROOM.step * dt, nx = m.x + ux * q, nz = m.z + uz * q; if (!h.V.ok(m.x + ux * .5, m.z + uz * .5) || !free(h.V, nx, nz, m.y)) continue; m.x = nx; m.z = nz; m.mdx = ux; m.mdz = uz; m.v = ROOM.step; return true } return false }
