// Where one can stand, see and walk: a fine grid baked with each floor. No pictures here, so the rules can be tested without a screen.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Grid {
  // nav: {x, z, step, w, h}; px: rgba bytes (red = distance to the nearest solid thing / 2 m, green = wall, blue = room number * 12)
  constructor(nav, px, doors, rooms) {
    Object.assign(this, nav); const n = this.n = nav.w * nav.h; this.d = new Float32Array(n); this.wall = new Uint8Array(n); this.rm = new Uint8Array(n); this.tall = new Float32Array(n); for (let i = 0; i < n; i++) { this.d[i] = px[i * 4] / 255 * 2; this.wall[i] = px[i * 4 + 1] > 220 ? 1 : 0; this.tall[i] = this.wall[i] ? 9 : px[i * 4 + 1] / 200 * 2.4; this.rm[i] = Math.round(px[i * 4 + 2] / 12) } this.names = Object.keys(rooms);
    this.doors = doors.map(([x, z, ax, kind], i) => ({ i, x, z, ax, kind, open: 0, want: 0, side: 1, lock: kind === 'D' || kind === 'S', w: kind === 'S' ? .95 : .5 })).filter(d => d.kind === 'd' || d.kind === 'D' || d.kind === 'S');
    // coarse grid for finding a way: half the resolution, only where a body fits
    this.cw = nav.w >> 1; this.ch = nav.h >> 1; this.ok = new Uint8Array(this.cw * this.ch); for (let j = 0; j < this.ch; j++) for (let i = 0; i < this.cw; i++) { const k = (j * 2) * nav.w + i * 2; this.ok[j * this.cw + i] = Math.max(this.d[k], this.d[k + 1], this.d[k + nav.w], this.d[k + nav.w + 1]) > .25 ? 1 : 0 } this.q = new Int32Array(this.cw * this.ch);
    { const n = this.ok.length, c = new Int32Array(n), w = this.cw, q = this.q; let id = 0; const big = new Set(); for (let k = 0; k < n; k++) if (this.ok[k] && !c[k]) { let a = 0, b = 0; q[b++] = k; c[k] = ++id; while (a < b) { const o = q[a++]; for (const e of [o - 1, o + 1, o - w, o + w]) if (e >= 0 && e < n && this.ok[e] && !c[e]) { c[e] = id; q[b++] = e } } if (b > 500) big.add(id) } for (let k = 0; k < n; k++) if (!big.has(c[k])) this.ok[k] = 0 } // only the parts one can walk about in
  }
  // fire, rubble, a locked door: solid for a while. clear0 takes everything away again
  block(x, z, r) { if (!this.d0) { this.d0 = this.d.slice(); this.ok0 = this.ok.slice() } const R = r + 1.2; for (let j = Math.max(0, Math.floor((z - R - this.z) / this.step)); j < Math.min(this.h, (z + R - this.z) / this.step); j++) for (let i = Math.max(0, Math.floor((x - R - this.x) / this.step)); i < Math.min(this.w, (x + R - this.x) / this.step); i++) { const k = j * this.w + i, e = Math.hypot(this.x + (i + .5) * this.step - x, this.z + (j + .5) * this.step - z) - r; if (e < this.d[k]) this.d[k] = Math.max(0, e); const c = (j >> 1) * this.cw + (i >> 1); if (e < .25 && c < this.ok.length) this.ok[c] = 0 } }
  clear0() { if (!this.d0) return; this.d.set(this.d0); this.ok.set(this.ok0) }
  at(x, z) { const i = Math.floor((x - this.x) / this.step), j = Math.floor((z - this.z) / this.step); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i }
  // smooth distance to the nearest solid thing
  sdf(x, z) { const u = (x - this.x) / this.step - .5, v = (z - this.z) / this.step - .5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= this.w - 1 || j >= this.h - 1) return 0; const a = u - i, b = v - j, k = j * this.w + i, d = this.d; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.w] * (1 - a) + d[k + this.w + 1] * a) * b }
  room(x, z) { const k = this.at(x, z); return k < 0 || !this.rm[k] ? '' : this.names[this.rm[k] - 1] }
  // keep a round body of radius r out of everything; returns the corrected spot
  slide(p, r) { for (let n = 0; n < 4; n++) { const d = this.sdf(p.x, p.z); if (d >= r) break; const e = .07, gx = this.sdf(p.x + e, p.z) - this.sdf(p.x - e, p.z), gz = this.sdf(p.x, p.z + e) - this.sdf(p.x, p.z - e), l = Math.hypot(gx, gz) || 1; p.x += gx / l * (r - d); p.z += gz / l * (r - d) }
    for (const d of this.doors) if (d.open < .45) { const al = d.ax === 'x' ? p.x - d.x : p.z - d.z, ac = d.ax === 'x' ? p.z - d.z : p.x - d.x; if (Math.abs(al) < d.w + .12 && Math.abs(ac) < r + .04) { const t = (ac < 0 ? -1 : 1) * (r + .04); if (d.ax === 'x') p.z = d.z + t; else p.x = d.x + t } } return p }
  // can a see b? walls and shut doors are in the way
  los(ax, az, bx, bz) { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .1); for (let i = 1; i < n; i++) { const k = this.at(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (k < 0 || this.wall[k]) return false }
    for (const d of this.doors) if (d.open < .3) { const a = d.ax === 'x', sa = a ? az - d.z : ax - d.x, sb = a ? bz - d.z : bx - d.x; if (sa * sb < 0) { const t = sa / (sa - sb), m = a ? ax + (bx - ax) * t - d.x : az + (bz - az) * t - d.z; if (Math.abs(m) < d.w) return false } } return true }
  // the same with heights: does a straight line from (ax, ay, az) to (bx, by, bz) pass over the furniture? Returns how far it gets, 0..1
  shot(ax, ay, az, bx, by, bz) { const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / .06)); let e = 1; for (const d of this.doors) if (d.open < .3) { const a = d.ax === 'x', sa = a ? az - d.z : ax - d.x, sb = a ? bz - d.z : bx - d.x; if (sa * sb < 0) { const t = sa / (sa - sb), m = a ? ax + (bx - ax) * t - d.x : az + (bz - az) * t - d.z; if (Math.abs(m) < d.w && ay + (by - ay) * t < 2.14) e = Math.min(e, t) } } for (let i = 1; i < n; i++) { const t = i / n; if (t >= e) return e; const x = ax + (bx - ax) * t, z = az + (bz - az) * t, k = this.at(x, z); if (k < 0 || (this.tall[k] > ay + (by - ay) * t)) return t } return e }
  // how far a ray gets before it meets a wall or door
  ray(x, z, dx, dz, max = 14) { let t = 0; while (t < max) { const k = this.at(x + dx * t, z + dz * t); if (k < 0 || this.wall[k]) return t; t += Math.max(.06, this.sdf(x + dx * t, z + dz * t) * .8) } return max }
  // walking distance from everywhere to (x, z); locked doors are walls
  field(x, z, out) {
    const w = this.cw, h = this.ch, F = out || new Float32Array(w * h), q = this.q; F.fill(1e9); let i = Math.floor((x - this.x) / this.step / 2), j = Math.floor((z - this.z) / this.step / 2), s = j * w + i;
    if (!this.ok[s]) { let b = 1e9; for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const k = (j + dj) * w + i + di, d = di * di + dj * dj; if (i + di > 0 && i + di < w && j + dj > 0 && j + dj < h && this.ok[k] && d < b) { b = d; s = k } } } let a = 0, b = 0; q[b++] = s; F[s] = 0;
    while (a < b) { const k = q[a++], f = F[k] + 1; for (const e of [k - 1, k + 1, k - w, k + w]) if (e >= 0 && e < F.length && this.ok[e] && F[e] > f) { F[e] = f; q[b++] = e } } return F
  }
  dist(F, x, z) { const i = Math.floor((x - this.x) / this.step / 2), j = Math.floor((z - this.z) / this.step / 2), v = F[j * this.cw + i]; return v === undefined || v > 1e8 ? 99 : v * this.step * 2 }
  // next step from (x, z) down a field: looks a few cells ahead so that the walk is smooth
  step1(F, x, z, o) { const w = this.cw; let i = Math.floor((x - this.x) / this.step / 2), j = Math.floor((z - this.z) / this.step / 2), k = j * w + i; if (F[k] > 1e8) { let b = 1e9, c = k; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const e = k + dj * w + di; if (F[e] < b && this.clear(x, z, this.x + (i + di + .5) * this.step * 2, this.z + (j + dj + .5) * this.step * 2, 0)) { b = F[e]; c = e } } k = c } for (let n = 0; n < 5; n++) { let b = F[k], c = k; for (const e of [k - 1, k + 1, k - w, k + w, k - w - 1, k - w + 1, k + w - 1, k + w + 1]) if (F[e] < b && this.ok[e]) { b = F[e]; c = e } if (c === k) break; const X = this.x + ((c % w) + .5) * this.step * 2, Z = this.z + (Math.floor(c / w) + .5) * this.step * 2; if (n && !this.clear(x, z, X, Z, .23)) break; k = c } o.x = this.x + ((k % w) + .5) * this.step * 2; o.z = this.z + (Math.floor(k / w) + .5) * this.step * 2; return o }
  // the way down a field as a line with as few corners as possible: [[x, z], ...], at most max metres long
  way(F, x, z, max) {
    const w = this.cw, st = this.step * 2, C = k => [this.x + ((k % w) + .5) * st, this.z + (Math.floor(k / w) + .5) * st]; let k = Math.floor((z - this.z) / st) * w + Math.floor((x - this.x) / st); if (!(F[k] < 1e8)) { let b = 1e9, c = -1; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const e = k + j * w + i; if (F[e] < b && this.clear(x, z, ...C(e), 0)) { b = F[e]; c = e } } if (c < 0) return [[x, z]]; k = c }
    const L = [[x, z]]; for (let n = 0; n < max / st * 1.5 && F[k] > 0; n++) { let b = F[k], c = k; for (const e of [k - 1, k + 1, k - w, k + w]) if (F[e] < b) { b = F[e]; c = e } for (const [e, p, q] of [[k - w - 1, k - 1, k - w], [k - w + 1, k + 1, k - w], [k + w - 1, k - 1, k + w], [k + w + 1, k + 1, k + w]]) if (this.ok[p] && this.ok[q] && F[e] < b) { b = F[e]; c = e } if (c === k) break; k = c; L.push(C(k)) }
    const o = [L[0]]; let i = 0; while (i < L.length - 1) { let j = L.length - 1; while (j > i + 1 && !this.clear(...L[i], ...L[j], .27)) j -= j - i > 12 ? 3 : 1; o.push(L[j]); i = j } return o
  }
  // is the straight way open for a body that needs r of room?
  clear(x, z, X, Z, r) { const n = Math.ceil(Math.hypot(X - x, Z - z) / .07); for (let i = 1; i <= n; i++) { const u = x + (X - x) * i / n, v = z + (Z - z) * i / n, k = this.at(u, v); if (k < 0 || this.wall[k] || r && this.sdf(u, v) < r) return false } return true }
  free(x, z) { return this.sdf(x, z) > .3 }
  // a standing place about d metres (on foot) from where F leads
  spot(F, lo, hi, R = Math.random, test) { for (let n = 0; n < 400; n++) { const x = this.x + R() * this.w * this.step, z = this.z + R() * this.h * this.step; if (this.sdf(x, z) < .4) continue; const d = this.dist(F, x, z); if (d > lo && d < hi && (!test || test(x, z))) return { x, z } } return null }
}
