// The fire: a grid of ground cells that catch, burn and go cold. No pictures here.
// Dry grass catches fast and is gone in seconds, a tree burns for half a minute. Heat moves to the neighbours, faster down the wind and up a slope, slower into wet ground. Strong wind also throws sparks far ahead.
import { PLAY } from './shared.js?v=2';
const GRASS = 6; // how much easier dry grass catches than its small flames suggest
export const GN = 160, CELL = PLAY / GN, HALF = PLAY / 2; const NB = [];
for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) { const d = Math.hypot(i, j); NB.push([i, j, i / d, j / d, d > 1 ? .62 : 1]) }
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
export class Fire {
  // o: fuel(x, z) 0..1, height(x, z), rnd(), zone(x, z) true for the forest that counts in this mission
  constructor(o) {
    const n = GN * GN; this.rnd = o.rnd || Math.random; this.fuel = new Float32Array(n); this.F = new Float32Array(n); this.B = new Float32Array(n); this.W = new Float32Array(n); this.H = new Float32Array(n); this.y = new Float32Array(n); this.dry = o.dry || 1;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = this.cx(i), z = this.cx(j); this.fuel[j * GN + i] = o.fuel(x, z); this.y[j * GN + i] = o.height(x, z) }
    this.list = []; this.on = new Uint8Array(n); this.wx = 0; this.wz = 0; this.t = 0; this.acc = 0; this.out = 0; this.lost = 0; this.lit = 0; this.total = 0; this.zone = new Uint8Array(n); for (let i = 0; i < n; i++) if (this.fuel[i] > .3 && (!o.zone || o.zone(this.cx(i % GN), this.cx(i / GN | 0)))) { this.zone[i] = 1; this.total++ }
    this.tex = new Uint8Array(n * 4); this.G = 40; this.glow = new Uint8Array(this.G * this.G); this.g0 = new Float32Array(this.G * this.G); this.sparks = []; this.dirty = true;
  }
  cx(i) { return (i + .5) * CELL - HALF }
  id(x, z) { const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL); return i < 1 || j < 1 || i >= GN - 1 || j >= GN - 1 ? -1 : j * GN + i }
  wind(deg, sp) { const a = deg * Math.PI / 180; this.wx = Math.sin(a) * sp; this.wz = -Math.cos(a) * sp; this.ws = sp }
  light(k, v = .25) { if (k < 0 || this.on[k] || this.fuel[k] < .08 || this.B[k] > .85) return false; this.on[k] = 1; this.list.push(k); this.F[k] = v; this.lit++; if (this.zone[k]) this.lost++; return true }
  // set a round patch alight
  start(x, z, r, v = .7) { let n = 0; for (let j = -r; j <= r; j += CELL * .8) for (let i = -r; i <= r; i += CELL * .8) if (i * i + j * j <= r * r) { const k = this.id(x + i, z + j); if (k >= 0) { if (this.fuel[k] < .5) this.fuel[k] = .5; if (this.light(k, v * (.6 + .4 * this.rnd()))) n++ } } return n }
  step(dt) { this.t += dt; this.acc += dt; while (this.acc >= .25) { this.acc -= .25; this.tick(.25) } }
  tick(dt) {
    const { F, B, W, H, fuel, y, list, rnd } = this, w2 = this.ws || 0; this.sparks.length = 0;
    for (let a = list.length - 1; a >= 0; a--) {
      const k = list[a], fu = fuel[k], left = 1 - B[k]; B[k] += dt * F[k] / (9 + 23 * fu); const goal = Math.min(1, .35 + fu * .75) * cl(left * 3.2, 0, 1) * (1 - W[k] * .8); F[k] += (goal - F[k]) * Math.min(1, dt * .28); W[k] = Math.max(0, W[k] - dt * F[k] * .10);
      if (F[k] < .05) { F[k] = 0; this.on[k] = 0; list[a] = list[list.length - 1]; list.pop(); continue }
      const i = k % GN, j = k / GN | 0; if (i < 2 || j < 2 || i > GN - 3 || j > GN - 3) continue;
      for (const [di, dj, ux, uz, q] of NB) { const m = k + di + dj * GN; if (this.on[m] || fuel[m] < .08 || B[m] > .6) continue; const wd = ux * this.wx + uz * this.wz, sl = cl((y[m] - y[k]) / CELL, -1, 1.2); H[m] += dt * F[k] * F[k] * q * (fuel[m] > .3 ? fuel[m] : fuel[m] * GRASS) * (1 - W[m]) * Math.exp(wd * 2.1 + sl * .7) * .066 * this.dry; if (H[m] > 1) { H[m] = 0; this.light(m, .15) } }
      if (w2 > .55 && F[k] > .6 && rnd() < dt * (w2 - .5) * .010 * this.dry) { const d = 60 + rnd() * 90, x = this.cx(i) + (this.wx + (rnd() - .5) * .5) / w2 * d, z = this.cx(j) + (this.wz + (rnd() - .5) * .5) / w2 * d, m = this.id(x, z); if (m >= 0 && fuel[m] > .35 && W[m] < .3 && B[m] < .3 && !this.on[m]) this.sparks.push([k, m]) }
    }
    for (const [, m] of this.sparks) this.light(m, .2);
    for (let i = 0; i < W.length; i++) { if (W[i] > 0) W[i] = Math.max(0, W[i] - dt / 120); if (H[i] > 0 && !this.on[i]) H[i] = Math.max(0, H[i] - dt * .006) }
    this.dirty = true;
  }
  // water lands: r metres wide, amount 1 = a good soaking. Returns how much fire it hit.
  water(x, z, r, amt, foam = 0) {
    let hit = 0; const n = Math.ceil(r / CELL) + 1, I = Math.floor((x + HALF) / CELL), J = Math.floor((z + HALF) / CELL);
    for (let j = J - n; j <= J + n; j++) for (let i = I - n; i <= I + n; i++) { if (i < 1 || j < 1 || i >= GN - 1 || j >= GN - 1) continue; const d = Math.hypot(this.cx(i) - x, this.cx(j) - z), k = cl(1.25 - d / r, 0, 1) * amt; if (k <= 0) continue; const m = j * GN + i; this.W[m] = Math.min(1 + foam, this.W[m] + k * .9); this.H[m] *= 1 - Math.min(1, k); if (this.on[m]) { const b = this.F[m]; this.F[m] -= k * 1.5; hit += Math.min(b, k * 1.5); if (this.F[m] < .06) { this.F[m] = 0; this.on[m] = 0; const a = this.list.indexOf(m); this.list[a] = this.list[this.list.length - 1]; this.list.pop(); this.out++ } } }
    this.dirty = true; return hit;
  }
  at(x, z) { const k = this.id(x, z); return k < 0 ? 0 : this.F[k] }
  // the strongest fire within r metres
  near(x, z, r) { let m = 0; const n = Math.ceil(r / CELL), I = Math.floor((x + HALF) / CELL), J = Math.floor((z + HALF) / CELL); for (let j = Math.max(0, J - n); j <= Math.min(GN - 1, J + n); j++) for (let i = Math.max(0, I - n); i <= Math.min(GN - 1, I + n); i++) { const f = this.F[j * GN + i]; if (f > m && Math.hypot(this.cx(i) - x, this.cx(j) - z) <= r + CELL * .5) m = f } return m }
  get saved() { return this.total ? 1 - this.lost / this.total : 1 }
  // pictures for the graphics card
  paint() {
    const { tex: T, F, B, W, H, fuel } = this, G = this.G, g = this.g0; for (let i = 0; i < F.length; i++) { T[i * 4] = F[i] * 255; T[i * 4 + 1] = Math.min(1, B[i] * 1.25) * 255; T[i * 4 + 2] = Math.min(1, W[i]) * 255; T[i * 4 + 3] = this.on[i] ? 0 : Math.min(1, H[i]) * 255 }
    g.fill(0); for (const k of this.list) { const i = k % GN >> 2, j = (k / GN | 0) >> 2; g[j * G + i] += F[k] * (.4 + .6 * fuel[k]) / 16 }
    const o = this.glow, K = [[0, 0, 1], [1, 0, .5], [-1, 0, .5], [0, 1, .5], [0, -1, .5], [1, 1, .3], [-1, 1, .3], [1, -1, .3], [-1, -1, .3], [2, 0, .14], [-2, 0, .14], [0, 2, .14], [0, -2, .14]]; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let s = 0; for (const [a, b, w] of K) { const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < G && z < G) s += g[z * G + x] * w } o[j * G + i] = Math.min(255, Math.sqrt(s) * 200) } this.dirty = false;
  }
}
