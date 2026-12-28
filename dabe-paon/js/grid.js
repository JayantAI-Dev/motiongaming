// The museum as numbers: a 25 cm grid of heights. Walking, seeing, hearing, torch beams and path finding all read this one grid.
import { KINDS } from './places.js?v=3';
export const C = .25, WALL = 9;
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// how loud a step is on each floor: metres it carries when sneaking, when running
export const NOISE = { marble: [1.1, 7.5], inlay: [1.1, 7], terrazzo: [1.1, 7], wood: [2.3, 8.5], concrete: [1, 6.5], steel: [1.9, 9.5], rug: [.5, 2.6], water: [4.2, 9] };

export class Grid {
  // place = one of PLACES; opt.closed = ids of doors that stay shut; opt.boxes = extra solid things [{x,z,w,d,h}]
  constructor(place, opt = {}) {
    this.P = place; const [W, D] = place.size; this.W = W; this.D = D; const nx = this.nx = Math.round(W / C), nz = this.nz = Math.round(D / C); this.H = new Float32Array(nx * nz).fill(WALL); this.room = new Int8Array(nx * nz).fill(-1);
    this.rooms = place.rooms; this.closed = new Set(opt.closed || []); this.doors = place.doors;
    place.rooms.forEach((r, i) => this.fill(...r.r, 0, i));
    for (const d of place.doors) { if (this.closed.has(d.id) || d.out) continue; const [x0, z0, x1, z1] = doorBox(d); this.fill(x0, z0, x1, z1, 0) }
    this.solids = place.props.filter(p => !(opt.skip || []).includes(p)).map(p => { const k = KINDS[p.k], q = p.r % 2; return { ...p, w: q ? k.d : k.w, d: q ? k.w : k.d, h: k.h, round: k.round, stand: k.stand } }); if (opt.boxes) this.solids.push(...opt.boxes);
    for (const s of this.solids) this.stamp(s, s.h);
    this.clear();
  }
  open(d) { this.closed.delete(d.id); const [x0, z0, x1, z1] = doorBox(d); this.fill(x0, z0, x1, z1, 0); this.clear() }
  // where the middle of a body may be: everything solid grown by the body's radius
  clear() { const { nx, nz } = this, R = .3 / C, n = Math.ceil(R), out = this.no = new Uint8Array(nx * nz), H = this.H; for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) if (H[z * nx + x] > .1) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { if (Math.hypot(Math.max(0, Math.abs(i) - .5), Math.max(0, Math.abs(j) - .5)) >= R) continue; const a = x + i, b = z + j; if (a >= 0 && b >= 0 && a < nx && b < nz) out[b * nx + a] = 1 } this.cost = null }
  fill(x0, z0, x1, z1, h, room) { const { nx, nz } = this; for (let z = Math.max(0, Math.round(z0 / C)); z < Math.min(nz, Math.round(z1 / C)); z++) for (let x = Math.max(0, Math.round(x0 / C)); x < Math.min(nx, Math.round(x1 / C)); x++) { this.H[z * nx + x] = h; if (room != null) this.room[z * nx + x] = room } }
  stamp(s, h) { const { nx, nz } = this; for (let z = Math.floor((s.z - s.d / 2) / C); z < Math.ceil((s.z + s.d / 2) / C); z++) for (let x = Math.floor((s.x - s.w / 2) / C); x < Math.ceil((s.x + s.w / 2) / C); x++) { if (x < 0 || z < 0 || x >= nx || z >= nz) continue; const cx = (x + .5) * C - s.x, cz = (z + .5) * C - s.z; if (Math.abs(cx) > s.w / 2 || Math.abs(cz) > s.d / 2 || s.round && Math.hypot(cx, cz) > s.w / 2 + .05) continue; const i = z * nx + x; if (this.H[i] < WALL) this.H[i] = h } }
  i(x, z) { const a = Math.floor(x / C), b = Math.floor(z / C); return a < 0 || b < 0 || a >= this.nx || b >= this.nz ? -1 : b * this.nx + a }
  h(x, z) { const i = this.i(x, z); return i < 0 ? WALL : this.H[i] }
  free(x, z) { const i = this.i(x, z); return i >= 0 && !this.no[i] }
  roomAt(x, z) { const i = this.i(x, z); if (i < 0) return -1; if (this.room[i] >= 0) return this.room[i]; let b = -1, bd = 9; this.rooms.forEach((r, k) => { const [x0, z0, x1, z1] = r.r, d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); if (d < bd) { bd = d; b = k } }); return b }
  floor(x, z) { const p = this.P.pool; if (p && x > p[0] && x < p[2] && z > p[1] && z < p[3]) return 'water'; for (const g of this.P.rugs) if (x > g[0] && x < g[2] && z > g[1] && z < g[3]) return 'rug'; const r = this.rooms[this.roomAt(x, z)]; return r ? r.floor : 'marble' }
  // walk with sliding along walls; returns how far it really went
  move(o, dx, dz) {
    const d = Math.hypot(dx, dz), n = Math.ceil(d / .1) || 1; let went = 0; dx /= n; dz /= n;
    for (let k = 0; k < n; k++) { const x = o.x, z = o.z;
      const s = Math.hypot(dx, dz), wide = Math.abs(dx) > Math.abs(dz), side = Math.min(Math.abs(dx), Math.abs(dz)); if (this.free(x + dx, z + dz)) { o.x += dx; o.z += dz; went += s; continue }
      // nearly straight into a corner: slip round it instead of stopping dead
      if (side < s * .45) { let done = false; for (const r of [.1, .2, .3]) { for (const q of wide ? dz < 0 ? [-1, 1] : [1, -1] : dx < 0 ? [-1, 1] : [1, -1]) { const a = wide ? dx * 2 : q * r, b = wide ? q * r : dz * 2; if (!this.free(x + a, z + b)) continue; const c = wide ? 0 : q * s * .8, e = wide ? q * s * .8 : 0; if (this.free(x + c, z + e)) { o.x += c; o.z += e; done = true; break } } if (done) break } if (done) { went += s * .8; continue } }
      if (Math.abs(dx) > 1e-5 && this.free(x + dx, z)) o.x += dx; else if (Math.abs(dz) > 1e-5 && this.free(x, z + dz)) o.z += dz;
      went += Math.hypot(o.x - x, o.z - z) }
    return went;
  }
  // can an eye at height ha see a thing at height hb?
  sees(ax, az, ha, bx, bz, hb) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .14); for (let k = 1; k < n; k++) { const t = k / n, H = this.H[this.i(ax + (bx - ax) * t, az + (bz - az) * t)]; if (H === undefined || H > ha + (hb - ha) * t) return false } return true }
  // how far a level ray gets before something taller than h stops it
  ray(x, z, a, far, h = 1.25) { const sx = Math.sin(a), sz = Math.cos(a), H = this.H, nx = this.nx, nz = this.nz; let d = 0; while (d < far) { d += .11; const i = Math.floor((x + sx * d) / C), j = Math.floor((z + sz * d) / C); if (i < 0 || j < 0 || i >= nx || j >= nz || H[j * nx + i] > h) { for (let k = 0; k < 4; k++) { d -= .0275; const a = Math.floor((x + sx * d) / C), b = Math.floor((z + sz * d) / C); if (H[b * nx + a] <= h) break } return d } } return far }
  near(x, z) { if (this.free(x, z)) return [x, z]; for (let r = C; r < 4; r += C) for (let a = 0; a < 6.28; a += .3) { const p = x + Math.sin(a) * r, q = z + Math.cos(a) * r; if (this.free(p, q)) return [p, q] } return [x, z] }
  // A* that likes the middle of rooms better than walls
  path(ax, az, bx, bz) {
    [ax, az] = this.near(ax, az); [bx, bz] = this.near(bx, bz); const { nx, nz, no } = this, S = this.i(ax, az), T = this.i(bx, bz); if (S === T) return [[bx, bz]];
    if (!this.cost) { this.cost = new Float32Array(nx * nz); for (let z = 1; z < nz - 1; z++) for (let x = 1; x < nx - 1; x++) { let c = 0; for (const [i, j] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const k = (z + j) * nx + x + i; if (k < 0 || k >= no.length || no[k]) c += .35 } this.cost[z * nx + x] = c } }
    const g = new Float32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), heap = [], tx = T % nx, tz = Math.floor(T / nx), h = i => { const a = Math.abs(i % nx - tx), b = Math.abs(Math.floor(i / nx) - tz); return Math.max(a, b) + .41 * Math.min(a, b) };
    const push = (i, f) => { let k = heap.length; heap.push([f, i]); while (k) { const p = k - 1 >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c } } return t[1] };
    g[S] = 0; push(S, h(S)); let ok = false; const done = new Uint8Array(nx * nz);
    while (heap.length) { const i = pop(); if (i === T) { ok = true; break } if (done[i]) continue; done[i] = 1; const x = i % nx; for (const [a, b, l] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41]]) { if (x + a < 0 || x + a >= nx) continue; const j = i + b * nx + a; if (j < 0 || j >= no.length || no[j] || a && b && (no[i + a] || no[i + b * nx])) continue; const c = g[i] + l * (1 + this.cost[j]); if (c < g[j]) { g[j] = c; from[j] = i; push(j, c + h(j)) } } }
    if (!ok) return null; const q = []; for (let i = T; i >= 0; i = from[i]) q.push([(i % nx + .5) * C, (Math.floor(i / nx) + .5) * C]); return this.pull(q.reverse(), bx, bz);
  }
  // pull the string tight
  pull(q, bx, bz) {
    if (q.length < 2) return [[bx, bz]]; const out = []; let a = 0; while (a < q.length - 1) { let b = Math.min(q.length - 1, a + 40); while (b > a + 1 && !this.clearLine(q[a], q[b])) b--; out.push(q[b]); a = b } out[out.length - 1] = [bx, bz]; return out;
  }
  // the way to one spot from everywhere: next[cell] = the cell to step to. extra(room) = how much a room is worth going round
  flow(bx, bz, extra) {
    [bx, bz] = this.near(bx, bz); if (!this.cost) this.path(bx, bz, bx + 1, bz); const { nx, nz, no } = this, T = this.i(bx, bz), g = new Float32Array(nx * nz).fill(1e9), next = new Int32Array(nx * nz).fill(-1), B = []; g[T] = 0; B[0] = [T];
    for (let b = 0; b < B.length; b++) for (const i of B[b] || []) { if (Math.floor(g[i] * 2) !== b) continue; const x = i % nx; for (const [a, d, l] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41]]) { if (x + a < 0 || x + a >= nx) continue; const j = i + d * nx + a; if (j < 0 || j >= no.length || no[j] || a && d && (no[i + a] || no[i + d * nx])) continue; const c = g[i] + l * (1 + (this.cost ? this.cost[j] : 0) + extra(this.room[j])); if (c < g[j] - 1e-4) { g[j] = c; next[j] = i; const k = Math.floor(c * 2); (B[k] = B[k] || []).push(j) } } }
    return { next, T, bx, bz };
  }
  along(F, ax, az) { [ax, az] = this.near(ax, az); const { nx } = this, q = []; let i = this.i(ax, az); if (i !== F.T && F.next[i] < 0) return null; for (let n = 0; i >= 0 && n < 2000; n++) { q.push([(i % nx + .5) * C, (Math.floor(i / nx) + .5) * C]); if (i === F.T) break; i = F.next[i] } return this.pull(q, F.bx, F.bz) }
  clearLine(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .12); for (let k = 0; k <= n; k++) { const i = this.i(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (this.no[i] || this.cost && this.cost[i] > 1.1) return false } return true }
}
export const doorBox = d => d.a === 'x' ? [d.x - .5, d.z - d.w / 2, d.x + .5, d.z + d.w / 2] : [d.x - d.w / 2, d.z - .5, d.x + d.w / 2, d.z + .5];
